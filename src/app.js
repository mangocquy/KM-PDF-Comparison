/* KM PDF Comparison — giao diện & điều phối */
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const Engine = window.PDFCompareEngine;
  const MAX_PX = 30e6;
  const LS_KEY = 'pdfcompare.settings.v1';

  const DEFAULTS = { dpi: 100, preset: 'cad', fit: 'auto', auto: true, sens: 55, tol: 2, cluster: 28, minpx: 6, margin: 1,
    rot: 0, scale: 100, dx: 0, dy: 0, colA: '#e5383b', colB: '#1b9e57', boxes: true };
  const PRESETS = {
    cad:   { label: 'Bản vẽ CAD',  sub: 'PDF vector',  dpi: 100, sens: 55, tol: 2, cluster: 28, minpx: 6,  margin: 1 },
    print: { label: 'In khác máy', sub: 'lệch nhẹ',    dpi: 100, sens: 50, tol: 3, cluster: 32, minpx: 12, margin: 2 },
    scan:  { label: 'Bản scan',    sub: 'nhiều nhiễu', dpi: 100, sens: 38, tol: 5, cluster: 44, minpx: 40, margin: 3 }
  };
  const TYPE_LABEL = { added: 'Thêm mới', removed: 'Đã xoá', changed: 'Thay đổi' };
  const CHG_COLOR = '#f5a524';

  /* ================== trạng thái ================== */
  const S = {
    docs: { A: null, B: null }, pages: { A: 1, B: 1 }, sync: true,
    mode: 'overlay', view: { z: 1, x: 0, y: 0 }, autoFit: true,
    settings: loadSettings(), render: { A: null, B: null }, result: null,
    cv: { A: null, B: null, R: null }, panes: [], sel: 0, filter: 'all',
    reviewed: new Map(), runId: 0, docSeq: 0, cache: new Map(), split: 0.5, blinkTimer: null, blinkShowB: false,
    scan: null, scanRes: [], crispTok: 0, crispTasks: [], crispEls: {}, crispReg: null, compose: null
  };

  function loadSettings() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS_KEY) || '{}') }; } catch (e) { return { ...DEFAULTS }; }
  }
  function saveSettings() { try { localStorage.setItem(LS_KEY, JSON.stringify(S.settings)); } catch (e) { /* bỏ qua */ } }

  /* ================== worker ================== */
  class WorkerClient {
    constructor(url) { this.url = url; this.spawn(); }
    spawn() {
      this.w = new Worker(this.url); this.p = new Map(); this.n = 0;
      this.w.onmessage = (e) => {
        const { id, error, result } = e.data; const h = this.p.get(id); if (!h) return; this.p.delete(id);
        error ? h.rej(new Error(error)) : h.res(result);
      };
      this.w.onerror = (e) => { for (const h of this.p.values()) h.rej(new Error(e.message || 'Lỗi worker')); this.p.clear(); };
    }
    run(msg, transfer) { return new Promise((res, rej) => { const id = ++this.n; this.p.set(id, { res, rej }); this.w.postMessage({ ...msg, id }, transfer || []); }); }
    cancel() { if (this.p.size) { for (const h of this.p.values()) h.rej(new Error('cancelled')); this.w.terminate(); this.spawn(); } }
  }
  const mainWorker = new WorkerClient('worker.js');
  const scanWorker = new WorkerClient('worker.js');

  /* ================== tiện ích ================== */
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mmPerPx = () => { const r = S.render.A || S.render.B; return r ? 25.4 / (72 * r.scale) : 0.25; };
  const fmtMM = (px) => { const v = px * mmPerPx(); return v >= 100 ? v.toFixed(0) : v.toFixed(1); };
  const toast = (msg, kind) => { const t = el('div', 'toast ' + (kind || ''), msg); $('#toasts').append(t); setTimeout(() => t.remove(), kind === 'err' ? 7000 : 3500); };
  const showBusy = (msg) => { $('#busyText').textContent = msg || 'Đang xử lý…'; $('#busy').hidden = false; };
  const hideBusy = () => { $('#busy').hidden = true; };
  const pageKey = () => `${S.docs.A ? S.docs.A.id : 0}:${S.pages.A}|${S.docs.B ? S.docs.B.id : 0}:${S.pages.B}`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ================== mở file ================== */
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

  function askPassword(wrong) {
    return new Promise((resolve) => {
      const m = $('#modalPwd'), inp = $('#pwdInput');
      $('#pwdMsg').textContent = wrong ? 'Mật khẩu chưa đúng, thử lại.' : 'Nhập mật khẩu để mở file.';
      inp.value = ''; m.hidden = false; inp.focus();
      const done = (v) => { m.hidden = true; $('#pwdForm').onsubmit = null; $('#pwdCancel').onclick = null; resolve(v); };
      $('#pwdForm').onsubmit = (e) => { e.preventDefault(); done(inp.value); };
      $('#pwdCancel').onclick = () => done(null);
    });
  }

  /* ================== bản quyền ================== */
  const LIC_KEY = 'km.license.v1';
  const maskPhone = (p) => (p.includes('@') ? p.replace(/^(.).*(@.*)$/, '$1***$2') : p.length > 6 ? p.slice(0, 3) + '*'.repeat(p.length - 6) + p.slice(-3) : p);
  function loadLicense() { try { return JSON.parse(localStorage.getItem(LIC_KEY) || 'null'); } catch (e) { return null; } }
  async function initLicense() { S.license = null; updateLicenseUI(); return true; } // đã bỏ yêu cầu key kích hoạt
  function updateLicenseUI() {
    const el = $('#aboutLic'); if (!el) return;
    if (!S.license) { el.textContent = ''; return; }
    const L = S.license;
    el.innerHTML = '';
    const t = document.createElement('span');
    t.textContent = 'Đã kích hoạt cho ' + (L.n ? L.n + ' · ' : '') + maskPhone(L.p) + (L.e ? ' · hạn dùng đến ' + L.e : ' · không giới hạn thời gian');
    const b = document.createElement('button'); b.className = 'btn ghost'; b.id = 'licChange'; b.type = 'button'; b.textContent = 'Đổi key';
    b.onclick = () => { $('#modalAbout').hidden = true; askLicense(false); };
    el.append(t, b);
  }
  function askLicense(required) {
    return new Promise((resolve) => {
      const m = $('#modalLicense'), err = $('#licErr');
      $('#licContact').textContent = (window.KM_LICENSE_CONFIG && KM_LICENSE_CONFIG.contact) || '';
      $('#licTitle').textContent = required ? 'Kích hoạt KM PDF Comparison' : 'Đổi key kích hoạt';
      $('#licCancel').hidden = required; err.hidden = true;
      $('#licPhone').value = ''; $('#licKey').value = ''; m.hidden = false; m.dataset.required = required ? '1' : '';
      setTimeout(() => $('#licPhone').focus(), 30);
      const close = (v) => { m.hidden = true; m.dataset.required = ''; $('#licForm').onsubmit = null; $('#licCancel').onclick = null; resolve(v); };
      $('#licCancel').onclick = () => close(false);
      $('#licForm').onsubmit = async (e) => {
        e.preventDefault();
        const phone = KMLicense.normalizeId($('#licPhone').value), token = $('#licKey').value.replace(/\s+/g, '');
        const r = await KMLicense.verify(token, phone);
        if (!r.ok) { err.textContent = r.message; err.hidden = false; return; }
        try { localStorage.setItem(LIC_KEY, JSON.stringify({ phone, token })); } catch (x) { /* vẫn dùng được trong phiên này */ }
        S.license = r.payload; updateLicenseUI(); close(true);
        toast('Kích hoạt thành công. Cảm ơn bạn đã sử dụng KM PDF Comparison!', 'ok');
      };
    });
  }

  async function openPdf(side, file) {
    if (!file) return;
    if (!S.license) { const ok = await (S.licensePromise || Promise.resolve(false)); if (!ok && !S.license) return; }
    showBusy('Đang mở ' + file.name + '…');
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const bytes = buf.slice(); let locked = false;
      const task = pdfjsLib.getDocument({ data: buf, cMapUrl: 'vendor/cmaps/', cMapPacked: true, standardFontDataUrl: 'vendor/standard_fonts/' });
      task.onPassword = (cb, reason) => { locked = true; askPassword(reason === 2).then((pw) => (pw === null ? task.destroy() : cb(pw))); };
      const pdf = await task.promise;
      S.docs[side] = { id: ++S.docSeq, name: file.name, pdf, numPages: pdf.numPages, bytes, locked };
      S.pages[side] = 1; if (S.sync) S.pages.A = S.pages.B = 1;
      S.scanRes = []; S.scan = null;
      S.cache.clear();
      updateChrome();
      await refresh({ fit: true });
    } catch (e) {
      hideBusy();
      if (e && e.name !== 'PasswordException' && !/destroy/i.test(String(e.message))) toast('Không mở được file: ' + (e.message || e), 'err');
    }
  }

  /* ================== dựng trang ================== */
  async function renderPageRaw(doc, pn, dpi) {
    const page = await doc.pdf.getPage(pn);
    let scale = dpi / 72;
    let vp = page.getViewport({ scale });
    if (vp.width * vp.height > MAX_PX) { scale *= Math.sqrt(MAX_PX / (vp.width * vp.height)); vp = page.getViewport({ scale }); }
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;
    return { canvas, scale, ptW: vp.width / scale, ptH: vp.height / scale, view: page.view || [0, 0, vp.width / scale, vp.height / scale], rotate: page.rotate || 0 };
  }
  async function renderPage(side) {
    const doc = S.docs[side], pn = S.pages[side], dpi = S.settings.dpi;
    const key = `${doc.id}:${pn}:${dpi}`;
    if (S.cache.has(key)) return S.cache.get(key);
    const r = await renderPageRaw(doc, pn, dpi);
    S.cache.set(key, r);
    while (S.cache.size > 4) S.cache.delete(S.cache.keys().next().value);
    return r;
  }

  function composeB(rA, rB, k = 1) {
    const st = S.settings, W = rA.canvas.width, H = rA.canvas.height, bw = rB.canvas.width, bh = rB.canvas.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const same = Math.abs(rB.ptW / rA.ptW - 1) < 0.01 && Math.abs(rB.ptH / rA.ptH - 1) < 0.01;
    const sFit = (st.fit === 'contain' || (st.fit === 'auto' && !same)) ? Math.min(W / bw, H / bh) : rA.scale / rB.scale;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.translate(W / 2 + st.dx * k, H / 2 + st.dy * k);
    g.rotate(st.rot * Math.PI / 180);
    const s = sFit * st.scale / 100; g.scale(s, s);
    g.drawImage(rB.canvas, -bw / 2, -bh / 2);
    return { canvas: c, same, s };
  }

  function diffParams(W, H, k = 1) {
    const s = S.settings;
    return { threshold: Math.round(200 - 1.7 * s.sens), tol: Math.max(0, Math.round(s.tol * k)), marginPx: Math.round(s.margin / 100 * Math.max(W, H)),
      cluster: Math.max(8, Math.round(s.cluster * k)), minPixels: Math.round(s.minpx * k * k), auto: s.auto };
  }

  /* ================== chu trình so sánh ================== */
  async function refresh(opts = {}) {
    const run = ++S.runId;
    mainWorker.cancel();
    const { A, B } = S.docs;
    if (!A && !B) { resetToEmpty(); hideBusy(); return; }
    showEmpty(false);
    showBusy('Đang dựng trang…');
    try {
      const [rA, rB] = await Promise.all([A ? renderPage('A') : null, B ? renderPage('B') : null]);
      if (run !== S.runId) return;
      S.render = { A: rA, B: rB };
      if (!(rA && rB)) {
        S.result = null; S.cv = { A: rA ? rA.canvas : null, B: rB ? rB.canvas : null, R: null };
        notice(`Đã mở ${A ? 'bản cũ (A)' : 'bản mới (B)'}. Mở thêm file ${A ? 'B' : 'A'} để so sánh.`);
      } else {
        showBusy('Đang so sánh…');
        const { canvas: cB, same, s: sB } = composeB(rA, rB);
        const W = rA.canvas.width, H = rA.canvas.height;
        S.compose = { s: sB, rot: S.settings.rot, dx: S.settings.dx, dy: S.settings.dy, W, H, bw: rB.canvas.width, bh: rB.canvas.height };
        const dA = rA.canvas.getContext('2d').getImageData(0, 0, W, H).data;
        const dB = cB.getContext('2d').getImageData(0, 0, W, H).data;
        const res = await mainWorker.run({ rgbaA: dA.buffer, rgbaB: dB.buffer, w: W, h: H, params: diffParams(W, H) }, [dA.buffer, dB.buffer]);
        if (run !== S.runId) return;
        S.result = res;
        const dispB = document.createElement('canvas'); dispB.width = W; dispB.height = H;
        const g = dispB.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(cB, res.shift.dx, res.shift.dy);
        S.cv = { A: rA.canvas, B: dispB, R: null };
        const msgs = [];
        if (!same && S.settings.fit !== 'physical') msgs.push('Khổ giấy A và B khác nhau — B đã được co cho vừa khổ A.');
        if (A.numPages !== B.numPages) msgs.push(`A có ${A.numPages} trang, B có ${B.numPages} trang.`);
        notice(msgs.join(' '));
        if (opts.settings) S.reviewed.delete(pageKey());
        if (!S.sel || !res.regions.some((r) => r.id === S.sel)) S.sel = 0;
      }
      paintResult();
      buildStage({ fit: opts.fit });
      renderRegions(); updateKpi(); updateStatus(); markPages();
    } catch (e) {
      if (run === S.runId && String(e.message) !== 'cancelled') { console.error(e); toast('Lỗi khi so sánh: ' + (e.message || e), 'err'); }
    } finally {
      if (run === S.runId) hideBusy();
    }
  }

  function resetToEmpty() {
    stopBlink(); cancelCrisp(); S.crispEls = {}; S.crispReg = null; $('#stCrisp').textContent = '';
    S.result = null; S.render = { A: null, B: null }; S.cv = { A: null, B: null, R: null }; S.panes = []; S.sel = 0; S.compose = null;
    $('#stage').innerHTML = ''; $('#hud').hidden = true; $('#stCursor').textContent = '';
    notice(''); renderRegions(); updateKpi(); updateStatus(); renderPageList(); showEmpty(true);
  }
  function clearDoc(side) {
    const d = S.docs[side]; if (!d) return;
    try { d.pdf.destroy(); } catch (e) { /* bỏ qua */ }
    S.docs[side] = null; S.pages[side] = 1; if (S.sync) S.pages.A = S.pages.B = Math.min(S.pages.A, S.pages.B, 1);
    S.cache.clear(); S.scanRes = []; S.scan = null; S.sel = 0; $('#file' + side).value = '';
    updateChrome();
    refresh({ fit: true });
    toast(`Đã bỏ file ${side === 'A' ? 'cũ (A)' : 'mới (B)'}.`);
  }

  /* ================== vẽ kết quả ================== */
  function paintOverlayRaw(res, cA, cB) {
    const { w, h, inkA, inkB } = res;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h); const u = new Uint32Array(img.data.buffer);
    const lut = (col) => [0, 1, 2].map((k) => { const t = new Float32Array(256); const f = col[k] / 255; for (let v = 0; v < 256; v++) t[v] = 1 - (v / 255) * (1 - f); return t; });
    const [ar, ag, ab] = lut(cA), [br, bg, bb] = lut(cB);
    for (let i = 0, n = w * h; i < n; i++) {
      const a = inkA[i], b = inkB[i];
      if (a < 6 && b < 6) { u[i] = 0xffffffff; continue; }
      u[i] = (0xff000000 | (((255 * ab[a] * bb[b]) + 0.5) | 0) << 16 | (((255 * ag[a] * bg[b]) + 0.5) | 0) << 8 | (((255 * ar[a] * br[b]) + 0.5) | 0)) >>> 0;
    }
    g.putImageData(img, 0, 0); return c;
  }
  function paintDiffClean(res, cA, cB, strength) {
    const { w, h, inkA, inkB, flags } = res;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h); const u = new Uint32Array(img.data.buffer);
    const ca = (0xff000000 | cA[2] << 16 | cA[1] << 8 | cA[0]) >>> 0, cb = (0xff000000 | cB[2] << 16 | cB[1] << 8 | cB[0]) >>> 0;
    const gray = new Uint32Array(256);
    for (let v = 0; v < 256; v++) { const q = Math.round(255 - v * strength); gray[v] = (0xff000000 | q << 16 | q << 8 | q) >>> 0; }
    for (let i = 0, n = w * h; i < n; i++) {
      const f = flags[i];
      if (f & 4) u[i] = ca; else if (f & 8) u[i] = cb;
      else { const m = inkA[i] > inkB[i] ? inkA[i] : inkB[i]; u[i] = m < 6 ? 0xffffffff : gray[m]; }
    }
    g.putImageData(img, 0, 0); return c;
  }
  function paintResult() {
    if (!S.result) { S.cv.R = null; return; }
    const cA = hex2rgb(S.settings.colA), cB = hex2rgb(S.settings.colB);
    S.cv.R = S.mode === 'diff' ? paintDiffClean(S.result, cA, cB, 0.3) : paintOverlayRaw(S.result, cA, cB);
  }
  const regionColor = (t) => (t === 'added' ? S.settings.colB : t === 'removed' ? S.settings.colA : CHG_COLOR);

  /* ================== sân khấu & khung nhìn ================== */
  function showEmpty(v) { $('#empty').hidden = !v; $('#stage').style.visibility = v ? 'hidden' : 'visible'; $('#pager').hidden = v; }
  function notice(msg) { const n = $('#notice'); n.hidden = !msg; n.textContent = msg || ''; }

  function stopBlink() { clearInterval(S.blinkTimer); S.blinkTimer = null; }

  function buildBoxes() {
    const { w, h, regions } = S.result;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'boxes'); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.style.display = S.settings.boxes ? '' : 'none';
    const done = S.reviewed.get(pageKey()) || new Set();
    regions.slice(0, 800).forEach((r) => {
      const col = regionColor(r.type);
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', r.x); rect.setAttribute('y', r.y); rect.setAttribute('width', r.w); rect.setAttribute('height', r.h);
      rect.setAttribute('stroke', col); rect.dataset.rid = r.id;
      if (done.has(r.id)) rect.classList.add('done');
      if (r.id === S.sel) rect.classList.add('sel');
      svg.append(rect);
      const t = document.createElementNS(NS, 'text'); t.textContent = r.id; t.setAttribute('fill', col);
      t.dataset.x = r.x; t.dataset.y = r.y; svg.append(t);
    });
    svg.addEventListener('click', (e) => { const id = e.target.dataset && e.target.dataset.rid; if (id) select(+id, { center: false }); });
    return svg;
  }

  function buildStage(opts = {}) {
    stopBlink(); cancelCrisp(); S.crispEls = {}; S.crispReg = null;
    const st = $('#stage'); st.innerHTML = ''; S.panes = [];
    const hud = $('#hud'); hud.hidden = true;
    const mkPane = () => {
      const p = el('div', 'pane'), w = el('div', 'world'); p.append(w); st.append(p);
      if (S.result) { w.style.width = S.result.w + 'px'; w.style.height = S.result.h + 'px'; }
      else { const c = S.cv.A || S.cv.B; w.style.width = c.width + 'px'; w.style.height = c.height + 'px'; }
      attachPane(p); const o = { el: p, world: w }; S.panes.push(o); return o;
    };
    const cv = (c) => { if (c) { c.style.width = c.width + 'px'; c.style.height = c.height + 'px'; c.style.visibility = ''; c.style.clipPath = ''; } return c; };
    if (!S.result) {
      const c = S.cv.A || S.cv.B; if (!c) return;
      const p = mkPane(); p.world.append(cv(c));
    } else {
      const m = S.mode;
      if (m === 'overlay' || m === 'diff') {
        const p = mkPane(); p.world.append(cv(S.cv.R), buildBoxes());
        hud.innerHTML = `<span><i class="sw" style="background:${S.settings.colA}"></i>Chỉ có ở bản cũ (xoá)</span><span><i class="sw" style="background:${S.settings.colB}"></i>Chỉ có ở bản mới (thêm)</span><span><i class="sw dark"></i>${m === 'overlay' ? 'Giữ nguyên (hai màu chồng = đen)' : 'Giữ nguyên (xám nhạt)'}</span>`;
        hud.hidden = false;
      } else if (m === 'side') {
        const p1 = mkPane(), p2 = mkPane();
        p1.world.append(cv(S.cv.A), buildBoxes()); p2.world.append(cv(S.cv.B), buildBoxes());
        p1.el.append(el('div', 'pane-label a', 'A · Bản cũ')); p2.el.append(el('div', 'pane-label b', 'B · Bản mới'));
      } else if (m === 'swipe') {
        const p = mkPane(); const cb = cv(S.cv.B); cb.style.clipPath = `inset(0 0 0 ${S.split * 100}%)`;
        p.world.append(cv(S.cv.A), cb, buildBoxes());
        p.el.append(el('div', 'pane-label a', 'A · Bản cũ (trái)'));
        const lb = el('div', 'pane-label b', 'B · Bản mới (phải)'); lb.style.left = 'auto'; lb.style.right = '12px'; p.el.append(lb);
        const hd = el('div', 'swipe-handle', '<i></i>'); p.el.append(hd); p.handle = hd; attachHandle(p);
      } else if (m === 'blink') {
        const p = mkPane(); const ca = cv(S.cv.A), cb = cv(S.cv.B);
        p.world.append(ca, cb, buildBoxes());
        const lab = el('div', 'pane-label a', 'A · Bản cũ'); p.el.append(lab);
        S.blinkShowB = false; cb.style.visibility = 'hidden';
        S.blinkTimer = setInterval(() => {
          S.blinkShowB = !S.blinkShowB; cb.style.visibility = S.blinkShowB ? 'visible' : 'hidden';
          if (S.crispEls.B) S.crispEls.B.style.visibility = cb.style.visibility;
          lab.className = 'pane-label ' + (S.blinkShowB ? 'b' : 'a'); lab.textContent = S.blinkShowB ? 'B · Bản mới' : 'A · Bản cũ';
        }, 750);
      }
    }
    if (opts.fit) S.autoFit = true;
    requestAnimationFrame(() => { if (S.autoFit) fit(); else applyView(); });
  }

  function setSwipeClip() {
    if (!S.result) return;
    if (S.cv.B) S.cv.B.style.clipPath = `inset(0 0 0 ${S.split * 100}%)`;
    const r = S.crispReg, e = S.crispEls.B;
    if (r && e && S.mode === 'swipe') e.style.clipPath = `inset(0 0 0 ${clamp((S.split * S.result.w - r.x) / r.w, 0, 1) * 100}%)`;
  }

  function fit() {
    const p = S.panes[0]; if (!p) return;
    const w = parseFloat(p.world.style.width), h = parseFloat(p.world.style.height);
    const pw = p.el.clientWidth, ph = p.el.clientHeight; if (!pw || !ph) return;
    const z = Math.min(pw / w, ph / h) * 0.96;
    S.view = { z, x: (pw - w * z) / 2, y: (ph - h * z) / 2 };
    S.autoFit = true; applyView();
  }
  function applyView(animate) {
    const { z, x, y } = S.view;
    S.panes.forEach((p) => {
      if (animate) { p.world.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)'; setTimeout(() => { p.world.style.transition = ''; }, 320); }
      p.world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
      $$('svg.boxes text', p.world).forEach((t) => {
        t.setAttribute('font-size', 13 / z); t.setAttribute('x', t.dataset.x); t.setAttribute('y', +t.dataset.y - 4 / z);
      });
      if (p.handle) { const w = parseFloat(p.world.style.width); p.handle.style.left = (x + z * w * S.split) + 'px'; }
    });
    $('#stage').classList.toggle('pix', z >= 3);
    $('#zVal').textContent = Math.round(z * 100) + '%';
    scheduleCrisp();
  }
  function zoomAt(f, px, py) {
    const v = S.view, z2 = clamp(v.z * f, 0.03, 32);
    S.view = { z: z2, x: px - (px - v.x) * (z2 / v.z), y: py - (py - v.y) * (z2 / v.z) };
    S.autoFit = false; applyView();
  }
  function zoomCenter(f) { const p = S.panes[0]; if (p) zoomAt(f, p.el.clientWidth / 2, p.el.clientHeight / 2); }

  function attachPane(pane) {
    let drag = null;
    pane.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = pane.getBoundingClientRect();
      if (e.shiftKey) { S.view.x -= e.deltaY; S.autoFit = false; applyView(); return; }
      zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    pane.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.swipe-handle') || e.button > 1) return;
      drag = { x: e.clientX, y: e.clientY, vx: S.view.x, vy: S.view.y, moved: false, id: e.pointerId };
    });
    pane.addEventListener('pointermove', (e) => {
      const r = pane.getBoundingClientRect();
      const wx = (e.clientX - r.left - S.view.x) / S.view.z, wy = (e.clientY - r.top - S.view.y) / S.view.z;
      $('#stCursor').textContent = `x ${fmtMM(wx)} mm · y ${fmtMM(wy)} mm`;
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; pane.setPointerCapture(drag.id); pane.classList.add('dragging'); }
      if (drag.moved) { S.view.x = drag.vx + dx; S.view.y = drag.vy + dy; S.autoFit = false; applyView(); }
    });
    const end = () => { drag = null; pane.classList.remove('dragging'); };
    pane.addEventListener('pointerup', end); pane.addEventListener('pointercancel', end);
    pane.addEventListener('dblclick', (e) => { if (!e.target.dataset.rid) fit(); });
  }
  function attachHandle(p) {
    const h = p.handle;
    h.addEventListener('pointerdown', (e) => { h.setPointerCapture(e.pointerId); h.dataset.drag = 1; e.stopPropagation(); });
    h.addEventListener('pointermove', (e) => {
      if (!h.dataset.drag) return;
      const r = p.el.getBoundingClientRect(), w = parseFloat(p.world.style.width);
      S.split = clamp((e.clientX - r.left - S.view.x) / (S.view.z * w), 0, 1);
      setSwipeClip();
      applyView();
    });
    h.addEventListener('pointerup', () => { delete h.dataset.drag; });
  }

  /* ================== làm nét khi zoom (dựng lại vùng đang xem) ================== */
  const scheduleCrisp = debounce(() => updateCrisp(), 170);
  function cancelCrisp() { S.crispTok++; (S.crispTasks || []).forEach((t) => { try { t.cancel(); } catch (e) { /* bỏ qua */ } }); S.crispTasks = []; }
  function removeCrisp() { $$('canvas.crisp').forEach((c) => c.remove()); S.crispEls = {}; S.crispReg = null; $('#stCrisp').textContent = ''; }

  function bMatrix(F, reg) { // toạ độ ảnh B gốc -> điểm ảnh vùng làm nét
    const c = S.compose, sh = S.result.shift, cs = Math.cos(c.rot * Math.PI / 180), sn = Math.sin(c.rot * Math.PI / 180);
    const tx = c.W / 2 + c.dx + sh.dx - c.s * (cs * c.bw / 2 - sn * c.bh / 2);
    const ty = c.H / 2 + c.dy + sh.dy - c.s * (sn * c.bw / 2 + cs * c.bh / 2);
    return [F * c.s * cs, F * c.s * sn, -F * c.s * sn, F * c.s * cs, F * (tx - reg.x), F * (ty - reg.y)];
  }
  async function renderRegionCanvas(side, reg, F, track = true) {
    const r = S.render[side], page = await S.docs[side].pdf.getPage(S.pages[side]);
    const cw = Math.ceil(reg.w * F), ch = Math.ceil(reg.h * F);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);
    const vp = page.getViewport({ scale: r.scale });
    const m = (side === 'B' && S.result) ? bMatrix(F, reg) : [F, 0, 0, F, -reg.x * F, -reg.y * F];
    const task = page.render({ canvasContext: g, viewport: vp, transform: m, background: '#ffffff' });
    if (track) S.crispTasks.push(task);
    await task.promise; return c;
  }
  const inkOf = (c, paper) => Engine.rgbaToInk(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width * c.height, paper);

  async function renderPair(reg, Fc, needInk, tok, track = true) {
    // Fc = số điểm ảnh đầu ra trên mỗi điểm ảnh nền; tinh chỉnh chỉ cho phép lệch ~1.6 điểm ảnh nền
    let [cA, cB] = await Promise.all([renderRegionCanvas('A', reg, Fc, track), renderRegionCanvas('B', reg, Fc, track)]);
    if (tok != null && tok !== S.crispTok) return null;
    const w = cA.width, h = cA.height; let inkA = null, inkB = null;
    if (needInk || S.settings.auto) {
      inkA = inkOf(cA, S.result.paperA); inkB = inkOf(cB, S.result.paperB);
      if (S.settings.auto) { // tinh chỉnh căn chỉnh dưới 1 px của ảnh nền
        const al = Engine.alignTranslation(inkA, inkB, w, h, Math.max(2, Math.ceil(1.6 * Fc)));
        if (al.confident && (al.dx || al.dy)) {
          const nb = document.createElement('canvas'); nb.width = w; nb.height = h;
          const g = nb.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(cB, al.dx, al.dy);
          cB = nb; inkB = Engine.shiftArray(inkB, w, h, al.dx, al.dy);
        }
      }
    }
    return { cA, cB, inkA, inkB, w, h };
  }
  function diffCanvas(pr, reg, Fc, strength) { // ảnh "Khác biệt" sạch ở độ phân giải cao, chỉ giữ vùng đã qua lọc
    const { w, h, inkA, inkB } = pr;
    const d = Engine.computeDiff(inkA, inkB, w, h, { threshold: Math.round(200 - 1.7 * S.settings.sens), tol: Math.round(S.settings.tol * Fc), marginPx: 0, cluster: 16, minPixels: 0 });
    const keep = new Uint8Array(w * h);
    S.result.regions.forEach((r) => {
      const rx0 = Math.max(0, Math.floor((r.x - reg.x) * Fc)), ry0 = Math.max(0, Math.floor((r.y - reg.y) * Fc));
      const rx1 = Math.min(w, Math.ceil((r.x + r.w - reg.x) * Fc)), ry1 = Math.min(h, Math.ceil((r.y + r.h - reg.y) * Fc));
      for (let y = ry0; y < ry1; y++) keep.fill(1, y * w + rx0, y * w + rx1);
    });
    for (let i = 0; i < d.flags.length; i++) if (!keep[i]) d.flags[i] &= 3;
    return paintDiffClean({ w, h, inkA, inkB, flags: d.flags }, hex2rgb(S.settings.colA), hex2rgb(S.settings.colB), strength);
  }

  async function updateCrisp() {
    cancelCrisp(); const tok = S.crispTok;
    const p = S.panes[0]; if (!p || (!S.render.A && !S.render.B)) return;
    const dpr = window.devicePixelRatio || 1, F = S.view.z * dpr;
    if (F <= 1.15) { removeCrisp(); return; }
    const W = parseFloat(p.world.style.width), H = parseFloat(p.world.style.height), z = S.view.z;
    const vx0 = -S.view.x / z, vy0 = -S.view.y / z, vw = p.el.clientWidth / z, vh = p.el.clientHeight / z;
    const x0 = Math.max(0, Math.floor(vx0 - vw * 0.1)), y0 = Math.max(0, Math.floor(vy0 - vh * 0.1));
    const x1 = Math.min(W, Math.ceil(vx0 + vw * 1.1)), y1 = Math.min(H, Math.ceil(vy0 + vh * 1.1));
    if (x1 <= x0 || y1 <= y0) return;
    const reg = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const Fc = Math.min(F, 4096 / reg.w, 4096 / reg.h, Math.sqrt(8e6 / (reg.w * reg.h)));
    if (Fc <= 1.08) return;
    $('#stCrisp').textContent = 'Đang làm nét…';
    try {
      const out = {};
      if (!S.result) {
        const side = S.docs.A ? 'A' : 'B'; out.single = await renderRegionCanvas(side, reg, Fc);
      } else if (S.mode === 'overlay' || S.mode === 'diff') {
        const pr = await renderPair(reg, Fc, true, tok); if (!pr) return;
        if (S.mode === 'overlay') out.R = paintOverlayRaw({ w: pr.w, h: pr.h, inkA: pr.inkA, inkB: pr.inkB }, hex2rgb(S.settings.colA), hex2rgb(S.settings.colB));
        else out.R = diffCanvas(pr, reg, Fc, 0.3);
      } else {
        const pr = await renderPair(reg, Fc, false, tok); if (!pr) return;
        out.A = pr.cA; out.B = pr.cB;
      }
      if (tok !== S.crispTok) return;
      removeCrisp();
      const place = (c, pi) => {
        const w = S.panes[pi] && S.panes[pi].world; if (!w) return;
        c.className = 'crisp'; c.style.left = reg.x + 'px'; c.style.top = reg.y + 'px';
        c.style.width = (c.width / Fc) + 'px'; c.style.height = (c.height / Fc) + 'px';
        w.insertBefore(c, w.querySelector('svg.boxes'));
      };
      S.crispReg = reg;
      if (out.single) { place(out.single, 0); S.crispEls.A = out.single; }
      else if (out.R) { place(out.R, 0); S.crispEls.R = out.R; }
      else if (S.mode === 'side') { place(out.A, 0); place(out.B, 1); S.crispEls = { A: out.A, B: out.B }; }
      else {
        place(out.A, 0); place(out.B, 0); S.crispEls = { A: out.A, B: out.B };
        if (S.mode === 'blink') out.B.style.visibility = S.blinkShowB ? 'visible' : 'hidden';
        if (S.mode === 'swipe') setSwipeClip();
      }
      $('#stCrisp').textContent = 'Nét tối đa';
    } catch (e) {
      if (tok === S.crispTok && !/cancel/i.test(String(e && (e.name || e.message)))) { console.warn('crisp:', e); $('#stCrisp').textContent = ''; }
    }
  }

  /* ================== danh sách vùng thay đổi ================== */
  function currentRegions() { return S.result ? S.result.regions : []; }
  function doneSet() { const k = pageKey(); if (!S.reviewed.has(k)) S.reviewed.set(k, new Set()); return S.reviewed.get(k); }

  function renderRegions() {
    const regs = currentRegions(), done = doneSet();
    const cnt = { all: regs.length, added: 0, removed: 0, changed: 0 };
    regs.forEach((r) => cnt[r.type]++);
    $$('#filters button').forEach((b) => { b.querySelector('em').textContent = cnt[b.dataset.f]; b.classList.toggle('on', b.dataset.f === S.filter); });
    $('#tabCount').textContent = regs.length;
    const list = $('#rlist'); list.innerHTML = '';
    const shown = regs.filter((r) => S.filter === 'all' || r.type === S.filter);
    shown.forEach((r) => {
      const li = el('li', 'ritem' + (r.id === S.sel ? ' sel' : '') + (done.has(r.id) ? ' done' : ''));
      li.dataset.rid = r.id;
      li.innerHTML = `<span class="num ${r.type}">${r.id}</span><div class="info"><div class="rt">${TYPE_LABEL[r.type]}</div><div class="rs">${fmtMM(r.w)} × ${fmtMM(r.h)} mm · tại (${fmtMM(r.x)}, ${fmtMM(r.y)})</div></div><input type="checkbox" title="Đã duyệt" ${done.has(r.id) ? 'checked' : ''}>`;
      li.addEventListener('click', (e) => { if (e.target.tagName === 'INPUT') return; select(r.id, { center: true }); });
      li.querySelector('input').addEventListener('change', (e) => { toggleDone(r.id, e.target.checked); });
      list.append(li);
    });
    const hint = $('#rhint');
    if (!S.result) { hint.hidden = false; hint.textContent = 'Chưa có kết quả. Mở đủ hai file để bắt đầu.'; }
    else if (!regs.length) { hint.hidden = false; hint.innerHTML = '<b style="color:#6ee0a0">Không phát hiện khác biệt</b><br>Hai trang giống nhau ở mức độ nhạy hiện tại. Có thể tăng “Độ nhạy” trong Cài đặt.'; }
    else if (!shown.length) { hint.hidden = false; hint.textContent = 'Không có vùng thuộc loại này.'; }
    else hint.hidden = true;
    const d = regs.filter((r) => done.has(r.id)).length;
    $('#reviewFill').style.width = regs.length ? (100 * d / regs.length) + '%' : '0';
    $('#reviewText').textContent = `Đã duyệt ${d}/${regs.length}`;
  }
  function toggleDone(id, v) {
    const d = doneSet(); v ? d.add(id) : d.delete(id);
    $$('rect[data-rid]').forEach((r) => r.classList.toggle('done', d.has(+r.dataset.rid)));
    renderRegions();
  }
  function select(id, opts = {}) {
    S.sel = id;
    $$('rect[data-rid]').forEach((r) => r.classList.toggle('sel', +r.dataset.rid === id));
    $$('.ritem').forEach((li) => li.classList.toggle('sel', +li.dataset.rid === id));
    const li = $(`.ritem[data-rid="${id}"]`); if (li) li.scrollIntoView({ block: 'nearest' });
    if (opts.center) centerOn(currentRegions().find((r) => r.id === id));
  }
  function centerOn(r) {
    const p = S.panes[0]; if (!r || !p) return;
    const pw = p.el.clientWidth, ph = p.el.clientHeight;
    let z = S.view.z;
    if (r.w * z > pw * 0.7 || r.h * z > ph * 0.7 || z < 0.15) z = clamp(Math.min(pw / (r.w * 2.5), ph / (r.h * 2.5)), 0.2, 5);
    S.view = { z, x: pw / 2 - (r.x + r.w / 2) * z, y: ph / 2 - (r.y + r.h / 2) * z };
    S.autoFit = false; applyView(true);
  }
  function stepRegion(dir) {
    const shown = currentRegions().filter((r) => S.filter === 'all' || r.type === S.filter); if (!shown.length) return;
    let i = shown.findIndex((r) => r.id === S.sel);
    i = i < 0 ? (dir > 0 ? 0 : shown.length - 1) : (i + dir + shown.length) % shown.length;
    select(shown[i].id, { center: true });
  }

  function updateKpi() {
    const k = $('#kpi'); if (!S.result) { k.hidden = true; return; }
    const rg = S.result.regions; k.hidden = false;
    $('#kpiSim').textContent = S.result.stats.similarity.toFixed(1) + '%';
    $('#kpiAdd').textContent = rg.filter((r) => r.type === 'added').length;
    $('#kpiRem').textContent = rg.filter((r) => r.type === 'removed').length;
    $('#kpiChg').textContent = rg.filter((r) => r.type === 'changed').length;
  }
  function updateStatus() {
    const { A, B } = S.docs, r = S.render.A || S.render.B;
    const parts = [];
    if (A) parts.push(`A: ${A.name} (tr. ${S.pages.A}/${A.numPages})`);
    if (B) parts.push(`B: ${B.name} (tr. ${S.pages.B}/${B.numPages})`);
    if (r) parts.push(`${(r.ptW * 25.4 / 72).toFixed(0)} × ${(r.ptH * 25.4 / 72).toFixed(0)} mm`);
    $('#stInfo').textContent = parts.join('  ·  ') || 'Sẵn sàng';
    const sh = S.result && S.result.shift;
    $('#stShift').textContent = !S.result ? '' : !S.settings.auto ? 'Tự căn chỉnh: tắt' : (sh.dx || sh.dy)
      ? `Đã tự căn chỉnh: B dịch (${sh.dx > 0 ? '+' : ''}${sh.dx}, ${sh.dy > 0 ? '+' : ''}${sh.dy}) px` : 'Hai bản đã khớp, không cần dịch';
  }

  /* ================== giao diện chung ================== */
  function updateChrome() {
    const { A, B } = S.docs;
    ['A', 'B'].forEach((s) => {
      const d = S.docs[s], n = $('#name' + s);
      n.textContent = d ? d.name : 'Chưa chọn file'; n.title = d ? d.name : ''; $('#slot' + s).classList.toggle('has', !!d);
      $('#drop' + s).classList.toggle('has', !!d); $('#clear' + s).hidden = !d;
      $('#drop' + s).querySelector('span').textContent = d ? d.name : 'Thả PDF vào đây';
    });
    $('#pgA').max = A ? A.numPages : 1; $('#pgB').max = B ? B.numPages : 1;
    $('#pgA').value = S.pages.A; $('#pgB').value = S.pages.B;
    $('#pgTotA').textContent = '/ ' + (A ? A.numPages : 1); $('#pgTotB').textContent = '/ ' + (B ? B.numPages : 1);
    $('#pgBWrap').hidden = S.sync; $('#pgSync').checked = S.sync;
    const lbl = $('#pgA').parentElement.firstChild; lbl.textContent = S.sync ? 'Trang ' : 'A ';
  }
  function setPage(n, which) {
    const { A, B } = S.docs;
    if (S.sync) {
      if (A) S.pages.A = clamp(n, 1, A.numPages); if (B) S.pages.B = clamp(n, 1, B.numPages);
    } else {
      const d = S.docs[which]; if (d) S.pages[which] = clamp(n, 1, d.numPages);
    }
    S.sel = 0; updateChrome(); refresh({ fit: true });
  }
  function setMode(m) {
    S.mode = m; $$('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    if (S.result) { if (m === 'diff' || m === 'overlay') paintResult(); buildStage({}); }
  }

  /* ================== cài đặt ================== */
  const applySettings = debounce(() => { saveSettings(); refresh({ settings: true }); }, 280);
  function applyColors() {
    document.documentElement.style.setProperty('--colA', S.settings.colA); document.documentElement.style.setProperty('--colB', S.settings.colB);
    if (S.result) { paintResult(); buildStage({}); }
    saveSettings();
  }
  function buildSettings() {
    const P = $('#panel-settings'); P.innerHTML = ''; const s = S.settings;
    const group = (t) => { const g = el('div', 'sgroup', `<h4>${t}</h4>`); P.append(g); return g; };
    const slider = (g, key, label, min, max, step, unit, desc) => {
      const r = el('div', 'srow', `<div class="lab"><span>${label}</span><b>${s[key]}${unit}</b></div><input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}"><small>${desc}</small>`);
      const inp = r.querySelector('input'), b = r.querySelector('b');
      inp.addEventListener('input', () => { s[key] = +inp.value; b.textContent = s[key] + unit; if (S.settings.preset) { S.settings.preset = ''; markPreset(); } applySettings(); });
      g.append(r); return r;
    };
    // mẫu
    let g = group('Mẫu bản vẽ'); const pr = el('div', 'preset');
    Object.entries(PRESETS).forEach(([k, v]) => { const b = el('button', '', `${v.label}<small>${v.sub}</small>`); b.dataset.p = k; b.onclick = () => { const { label, sub, ...vals } = v; Object.assign(s, vals, { preset: k }); buildSettings(); applySettings(); }; pr.append(b); });
    g.append(pr);
    // căn chỉnh
    g = group('Căn chỉnh hai bản');
    const auto = el('label', 'chk', `<input type="checkbox" ${s.auto ? 'checked' : ''}><span>Tự căn chỉnh (khuyên dùng)</span>`);
    auto.querySelector('input').onchange = (e) => { s.auto = e.target.checked; applySettings(); }; g.append(auto);
    const fit = el('div', 'srow', `<div class="lab" style="margin-top:12px"><span>Khi hai khổ giấy khác nhau</span></div><select><option value="auto">Tự động (co B vừa khổ A nếu khác)</option><option value="contain">Luôn co B vừa khổ A</option><option value="physical">Giữ đúng kích thước thật</option></select>`);
    const sel = fit.querySelector('select'); sel.value = s.fit; sel.onchange = () => { s.fit = sel.value; applySettings(); }; g.append(fit);
    const nud = el('div', 'srow', `<div class="lab"><span>Dịch tay bản B</span><b id="nudVal">${s.dx}, ${s.dy} px</b></div>`);
    const pad = el('div', 'nudge'); const mk = (txt, dx, dy, cls) => { const b = el('button', cls || '', txt); if (dx || dy) b.onclick = (e) => { const st = e.shiftKey ? 10 : 1; s.dx += dx * st; s.dy += dy * st; $('#nudVal').textContent = `${s.dx}, ${s.dy} px`; applySettings(); }; return b; };
    pad.append(mk('', 0, 0), mk('↑', 0, -1), mk('', 0, 0), mk('←', -1, 0), mk('0', 0, 0, 'mid'), mk('→', 1, 0), mk('', 0, 0), mk('↓', 0, 1), mk('', 0, 0));
    pad.children[4].onclick = () => { s.dx = 0; s.dy = 0; $('#nudVal').textContent = '0, 0 px'; applySettings(); };
    nud.append(pad, el('small', '', 'Giữ Shift để dịch 10 px. Nút giữa = về 0. Chỉ cần khi tự căn chỉnh chưa đủ.')); g.append(nud);
    const two = el('div', 'two', `<div class="srow"><div class="lab"><span>Xoay B (°)</span></div><input type="number" step="0.1" value="${s.rot}" id="rotIn"></div><div class="srow"><div class="lab"><span>Tỉ lệ B (%)</span></div><input type="number" step="0.1" min="10" max="500" value="${s.scale}" id="scIn"></div>`);
    two.querySelector('#rotIn').onchange = (e) => { s.rot = +e.target.value || 0; applySettings(); };
    two.querySelector('#scIn').onchange = (e) => { s.scale = clamp(+e.target.value || 100, 10, 500); applySettings(); };
    g.append(two);
    const reset = el('button', 'btn sm', 'Đặt lại căn chỉnh tay'); reset.onclick = () => { Object.assign(s, { dx: 0, dy: 0, rot: 0, scale: 100 }); buildSettings(); applySettings(); }; g.append(reset);
    // độ nhạy
    g = group('Độ nhạy phát hiện');
    slider(g, 'sens', 'Độ nhạy', 0, 100, 1, '', 'Cao hơn = bắt cả nét mờ, mảnh. Thấp hơn = chỉ nét đậm.');
    slider(g, 'tol', 'Dung sai lệch nét', 0, 10, 1, ' px', 'Nét lệch trong khoảng này không bị coi là khác biệt. Tăng cho bản scan.');
    slider(g, 'minpx', 'Bỏ qua nhiễu nhỏ', 0, 200, 1, ' px', 'Loại bỏ các vùng quá nhỏ (bụi, đốm scan).');
    slider(g, 'cluster', 'Gom vùng gần nhau', 8, 120, 2, ' px', 'Các thay đổi cách nhau dưới mức này được gộp thành một vùng.');
    slider(g, 'margin', 'Bỏ qua lề trang', 0, 15, 1, ' %', 'Bỏ qua viền khung, mép giấy (tránh báo sai).');
    // chất lượng
    g = group('Chất lượng dựng ảnh');
    const q = el('div', 'srow', `<select id="dpiSel"><option value="72">72 DPI — Nhanh</option><option value="100">100 DPI — Cân bằng</option><option value="150">150 DPI — Chi tiết</option><option value="200">200 DPI — Rất chi tiết (chậm)</option></select><small>Bản vẽ khổ lớn nên dùng 72–100 DPI. Chương trình tự giới hạn để không hết bộ nhớ.</small>`);
    const dsel = q.querySelector('select'); dsel.value = s.dpi; dsel.onchange = () => { s.dpi = +dsel.value; s.preset = ''; markPreset(); applySettings(); }; g.append(q);
    // màu
    g = group('Màu hiển thị');
    const col = el('div', 'colors', `<label>Cũ (A)<input type="color" id="cA" value="${s.colA}"></label><label>Mới (B)<input type="color" id="cB" value="${s.colB}"></label>`);
    col.querySelector('#cA').oninput = (e) => { s.colA = e.target.value; applyColors(); };
    col.querySelector('#cB').oninput = (e) => { s.colB = e.target.value; applyColors(); };
    g.append(col);
    const pal = el('div', 'rowbtn'); pal.style.marginTop = '10px';
    [['Đỏ / Xanh lá', '#e5383b', '#1b9e57'], ['Cam / Xanh dương', '#f26a00', '#1a73e8'], ['Tím / Vàng đậm', '#8e44ad', '#c79100']].forEach(([n, a, b]) => {
      const bt = el('button', 'btn sm', n); bt.onclick = () => { s.colA = a; s.colB = b; buildSettings(); applyColors(); }; pal.append(bt);
    });
    g.append(pal, el('small', 'muted', '<div style="margin-top:8px">“Cam / Xanh dương” dễ phân biệt hơn nếu bạn khó phân biệt đỏ–xanh.</div>'));
    markPreset();
  }
  function markPreset() { $$('.preset button').forEach((b) => b.classList.toggle('on', b.dataset.p === S.settings.preset)); }

  /* ================== quét tất cả trang ================== */
  async function scanAll() {
    const { A, B } = S.docs;
    if (!(A && B)) { toast('Cần mở đủ hai file để quét.', 'err'); return; }
    if (S.scan && S.scan.running) { S.scan.cancel = true; return; }
    const n = Math.min(A.numPages, B.numPages), scan = (S.scan = { running: true, cancel: false });
    S.scanRes = []; renderPageList();
    $('#btnScan').textContent = 'Dừng quét'; $('#scanBarWrap').hidden = false;
    const dpi = Math.min(S.settings.dpi, 100), k = dpi / S.settings.dpi;
    try {
      for (let i = 1; i <= n && !scan.cancel; i++) {
        $('#scanInfo').textContent = `Đang so sánh trang ${i}/${n}…`; $('#scanBar').style.width = (100 * (i - 1) / n) + '%';
        const [rA, rB] = await Promise.all([renderPageRaw(A, i, dpi), renderPageRaw(B, i, dpi)]);
        const { canvas: cB } = composeB(rA, rB, k);
        const W = rA.canvas.width, H = rA.canvas.height;
        const dA = rA.canvas.getContext('2d').getImageData(0, 0, W, H).data, dB = cB.getContext('2d').getImageData(0, 0, W, H).data;
        const res = await scanWorker.run({ rgbaA: dA.buffer, rgbaB: dB.buffer, w: W, h: H, params: diffParams(W, H, k) }, [dA.buffer, dB.buffer]);
        S.scanRes.push({ page: i, sim: res.stats.similarity, count: res.regions.length });
        renderPageList();
      }
      $('#scanInfo').textContent = scan.cancel ? 'Đã dừng.' : `Hoàn tất ${n} trang.`;
    } catch (e) { toast('Lỗi khi quét: ' + e.message, 'err'); }
    scan.running = false; $('#btnScan').textContent = 'Quét tất cả trang'; $('#scanBar').style.width = '100%';
    setTimeout(() => { $('#scanBarWrap').hidden = true; }, 700);
  }
  function renderPageList() {
    const ul = $('#plist'); ul.innerHTML = '';
    S.scanRes.forEach((r) => {
      const cls = r.count === 0 && r.sim > 99.5 ? 'same' : r.sim > 90 ? 'diff' : 'bad';
      const li = el('li', 'pitem ' + cls + (S.pages.A === r.page ? ' sel' : ''));
      li.innerHTML = `<span class="pn">${r.page}</span><div class="pbar"><div class="bar"><i style="width:${r.sim}%"></i></div></div><div class="pv"><b>${r.sim.toFixed(1)}%</b><small>${r.count ? r.count + ' vùng' : 'giống'}</small></div>`;
      li.onclick = () => { S.sync = true; setPage(r.page); setTab('changes'); };
      ul.append(li);
    });
    if (!S.scanRes.length) ul.append(el('div', 'hint', 'Nhấn “Quét tất cả trang” để xem trang nào có thay đổi — tiện cho bộ bản vẽ nhiều sheet.'));
  }
  function markPages() { $$('.pitem').forEach((li, i) => li.classList.toggle('sel', S.scanRes[i] && S.scanRes[i].page === S.pages.A)); }

  /* ================== xuất kết quả ================== */
  function download(blob, name) { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  const baseName = () => ((S.docs.A ? S.docs.A.name : 'A').replace(/\.pdf$/i, '') + '_vs_' + (S.docs.B ? S.docs.B.name : 'B').replace(/\.pdf$/i, '')).replace(/[\\/:*?"<>|]/g, '_');

  function exportCanvas() { // ảnh chồng hình sạch + khung + số
    const cA = hex2rgb(S.settings.colA), cB = hex2rgb(S.settings.colB);
    const base = paintDiffClean(S.result, cA, cB, 0.55);
    const g = base.getContext('2d');
    drawBoxes(g, S.result.regions, 1, Math.max(2, Math.round(base.width / 700)));
    return base;
  }
  function drawBoxes(g, regions, scale, lw, ox = 0, oy = 0, only) {
    g.save(); g.lineWidth = lw; g.font = `700 ${Math.max(12, lw * 6)}px "Segoe UI",Arial`; g.textBaseline = 'bottom';
    const done = doneSet();
    regions.forEach((r) => {
      if (only && r.id !== only) return;
      const col = regionColor(r.type); g.strokeStyle = col; g.fillStyle = col; g.setLineDash(done.has(r.id) ? [lw * 3, lw * 2] : []);
      g.strokeRect((r.x - ox) * scale, (r.y - oy) * scale, r.w * scale, r.h * scale);
      if (!only) { g.lineWidth = lw * 2.5; g.strokeStyle = '#ffffffcc'; g.strokeText(String(r.id), (r.x - ox) * scale + 2, (r.y - oy) * scale - 2); g.lineWidth = lw; g.fillText(String(r.id), (r.x - ox) * scale + 2, (r.y - oy) * scale - 2); }
    });
    g.restore();
  }

  function exportPNG() {
    const body = exportCanvas(), W = body.width, strip = Math.round(Math.max(90, W / 18)), fs = Math.round(strip / 4);
    const c = document.createElement('canvas'); c.width = W; c.height = body.height + strip;
    const g = c.getContext('2d'); g.fillStyle = '#0e1116'; g.fillRect(0, 0, W, strip);
    g.fillStyle = '#e6eaf2'; g.font = `600 ${fs}px "Segoe UI",Arial`; g.textBaseline = 'middle';
    g.fillText(`A (cũ): ${S.docs.A.name} · tr.${S.pages.A}     B (mới): ${S.docs.B.name} · tr.${S.pages.B}`, 20, strip * 0.32);
    g.font = `${Math.round(fs * 0.85)}px "Segoe UI",Arial`; g.fillStyle = '#aab4c6';
    const rg = S.result.regions;
    g.fillText(`Giống nhau ${S.result.stats.similarity.toFixed(1)}%  ·  ${rg.length} vùng thay đổi (đỏ = chỉ có ở bản cũ, xanh = chỉ có ở bản mới)`, 20, strip * 0.72);
    g.drawImage(body, 0, strip);
    c.toBlob((b) => { download(b, baseName() + `_tr${S.pages.A}.png`); }, 'image/png');
  }
  function exportCSV() {
    const done = doneSet(); const rows = [['STT', 'Loại', 'Trang A', 'Trang B', 'X (mm)', 'Y (mm)', 'Rộng (mm)', 'Cao (mm)', 'Đã duyệt']];
    S.result.regions.forEach((r) => rows.push([r.id, TYPE_LABEL[r.type], S.pages.A, S.pages.B, fmtMM(r.x), fmtMM(r.y), fmtMM(r.w), fmtMM(r.h), done.has(r.id) ? 'x' : '']));
    const csv = '﻿' + rows.map((r) => r.join(',')).join('\r\n');
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), baseName() + `_tr${S.pages.A}.csv`);
  }

  function exportPDFRaster() {
    if (!window.jspdf) { toast('Thiếu thư viện jsPDF — chạy lại “npm run prepare-vendor”.', 'err'); return; }
    showBusy('Đang tạo báo cáo PDF…');
    setTimeout(() => {
      try {
        const pagesC = buildReport();
        const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
        pagesC.forEach((c, i) => { if (i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 595.28, 841.89); });
        download(pdf.output('blob'), baseName() + `_tr${S.pages.A}_bao-cao.pdf`);
        toast('Đã tạo báo cáo ' + pagesC.length + ' trang.', 'ok');
      } catch (e) { console.error(e); toast('Lỗi tạo PDF: ' + e.message, 'err'); }
      hideBusy();
    }, 30);
  }
  function buildReport() {
    const PW = 1240, PH = 1754, M = 70, F = '"Segoe UI",Arial,sans-serif';
    const res = S.result, rg = res.regions, done = doneSet();
    const cA = hex2rgb(S.settings.colA), cB = hex2rgb(S.settings.colB);
    const overlay = paintOverlayRaw(res, cA, cB), clean = paintDiffClean(res, cA, cB, 0.55);
    const pages = [];
    const newPage = () => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); pages.push(c); return g; };
    const txt = (g, s, x, y, size, col, weight = 400, align = 'left') => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    const fitImg = (g, img, x, y, w, h, sx = 0, sy = 0, sw = img.width, sh = img.height) => {
      const k = Math.min(w / sw, h / sh), dw = sw * k, dh = sh * k, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
      g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); return { k, dx, dy };
    };
    // ----- trang 1
    let g = newPage();
    g.fillStyle = '#10151e'; g.fillRect(0, 0, PW, 150);
    txt(g, 'Báo cáo so sánh bản vẽ', M, 78, 46, '#fff', 700);
    txt(g, new Date().toLocaleString('vi-VN'), M, 118, 22, '#9fabbf');
    let y = 205;
    txt(g, 'A · Bản cũ', M, y, 22, '#' + 'c0392b', 700); txt(g, `${S.docs.A.name}  (trang ${S.pages.A}/${S.docs.A.numPages})`, M + 150, y, 22, '#222');
    y += 38; txt(g, 'B · Bản mới', M, y, 22, '#1b7a47', 700); txt(g, `${S.docs.B.name}  (trang ${S.pages.B}/${S.docs.B.numPages})`, M + 150, y, 22, '#222');
    y += 60;
    const kp = [['Giống nhau', res.stats.similarity.toFixed(1) + '%', '#222'], ['Thêm mới', rg.filter((r) => r.type === 'added').length, S.settings.colB], ['Đã xoá', rg.filter((r) => r.type === 'removed').length, S.settings.colA], ['Thay đổi', rg.filter((r) => r.type === 'changed').length, '#b9770e']];
    const bw = (PW - 2 * M - 3 * 20) / 4;
    kp.forEach((k, i) => { const x = M + i * (bw + 20); g.fillStyle = '#f3f5f9'; g.beginPath(); g.roundRect(x, y, bw, 110, 14); g.fill(); txt(g, String(k[1]), x + bw / 2, y + 62, 48, k[2], 700, 'center'); txt(g, k[0], x + bw / 2, y + 94, 20, '#667', 400, 'center'); });
    y += 140;
    const ih = PH - y - 200;
    g.fillStyle = '#fff'; g.strokeStyle = '#d5dae3'; g.lineWidth = 2; g.strokeRect(M, y, PW - 2 * M, ih);
    const f = fitImg(g, clean, M + 6, y + 6, PW - 2 * M - 12, ih - 12);
    g.save(); g.translate(f.dx, f.dy); drawBoxes(g, rg, f.k, 3); g.restore();
    y += ih + 36;
    txt(g, `Đỏ = chỉ có ở bản cũ (đã xoá) · Xanh = chỉ có ở bản mới (thêm) · Cam = thay đổi · Xám = giữ nguyên`, M, y, 20, '#445');
    y += 34; const s = S.settings;
    txt(g, `Cài đặt: ${s.dpi} DPI · độ nhạy ${s.sens} · dung sai ${s.tol}px · gom vùng ${s.cluster}px · bỏ nhiễu <${s.minpx}px · tự căn chỉnh ${s.auto ? 'bật' : 'tắt'}`, M, y, 18, '#778');
    // ----- các trang chi tiết
    const maxR = Math.min(rg.length, 60), perPage = 5, rowH = 300, top = 150;
    for (let i = 0; i < maxR; i++) {
      if (i % perPage === 0) {
        g = newPage(); txt(g, 'Chi tiết các vùng thay đổi', M, 80, 34, '#111', 700);
        txt(g, 'Cũ (A)', M + 250 + 132, 125, 18, '#c0392b', 700, 'center'); txt(g, 'Mới (B)', M + 250 + 132 + 278, 125, 18, '#1b7a47', 700, 'center'); txt(g, 'Chồng hình', M + 250 + 132 + 556, 125, 18, '#444', 700, 'center');
      }
      const r = rg[i], ry = top + (i % perPage) * rowH;
      g.fillStyle = '#f6f7fa'; g.beginPath(); g.roundRect(M, ry, PW - 2 * M, rowH - 14, 12); g.fill();
      g.fillStyle = regionColor(r.type); g.beginPath(); g.roundRect(M + 16, ry + 18, 48, 40, 9); g.fill();
      txt(g, String(r.id), M + 40, ry + 47, 24, '#fff', 700, 'center');
      txt(g, TYPE_LABEL[r.type], M + 78, ry + 46, 24, '#111', 700);
      txt(g, `${fmtMM(r.w)} × ${fmtMM(r.h)} mm`, M + 16, ry + 100, 20, '#445');
      txt(g, `Tại (${fmtMM(r.x)}, ${fmtMM(r.y)}) mm`, M + 16, ry + 130, 20, '#445');
      txt(g, done.has(r.id) ? '✔ Đã duyệt' : '☐ Chưa duyệt', M + 16, ry + 170, 20, done.has(r.id) ? '#1b7a47' : '#889');
      const pad = Math.max(30, Math.round(Math.max(r.w, r.h) * 0.4));
      const sx = Math.max(0, r.x - pad), sy = Math.max(0, r.y - pad), ex = Math.min(res.w, r.x + r.w + pad), ey = Math.min(res.h, r.y + r.h + pad);
      [S.cv.A, S.cv.B, overlay].forEach((img, j) => {
        const bx = M + 250 + j * 278, byy = ry + 10, bwid = 264, bh = rowH - 34;
        g.fillStyle = '#fff'; g.fillRect(bx, byy, bwid, bh); g.strokeStyle = '#d5dae3'; g.lineWidth = 1.5; g.strokeRect(bx, byy, bwid, bh);
        const ff = fitImg(g, img, bx + 3, byy + 3, bwid - 6, bh - 6, sx, sy, ex - sx, ey - sy);
        g.save(); g.translate(ff.dx, ff.dy); drawBoxes(g, [r], ff.k, 2, sx, sy, r.id); g.restore();
      });
    }
    if (rg.length > maxR) txt(g, `… và ${rg.length - maxR} vùng khác (xem file CSV).`, M, PH - 50, 20, '#778');
    return pages;
  }

  /* ================== xuất PDF VECTOR ================== */
  const canvasPng = (c) => new Promise((res) => c.toBlob((b) => b.arrayBuffer().then((x) => res(new Uint8Array(x))), 'image/png'));
  const w2A = (x, y) => { const r = S.render.A; return [r.view[0] + x / r.scale, r.view[3] - y / r.scale]; };
  function w2B(x, y) { // toạ độ ảnh A (đã căn chỉnh) -> điểm PDF của trang B
    const [a, b, c, d, e, f] = bMatrix(1, { x: 0, y: 0 }), det = a * d - b * c, dx = x - e, dy = y - f;
    const bx = (d * dx - c * dy) / det, by = (-b * dx + a * dy) / det, r = S.render.B;
    return [r.view[0] + bx / r.scale, r.view[3] - by / r.scale];
  }
  const ptBox = (fn, x0, y0, x1, y1) => { // hộp bao (điểm PDF, trục y hướng lên) của chữ nhật toạ độ nền
    const q = [fn(x0, y0), fn(x1, y0), fn(x0, y1), fn(x1, y1)];
    return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  };
  const rgbHex = (L, hex) => { const [r, g, b] = hex2rgb(hex); return L.rgb(r / 255, g / 255, b / 255); };

  async function buildVectorReport() {
    const L = window.PDFLib; if (!L) throw new Error('Thiếu thư viện pdf-lib');
    const { PDFDocument, rgb, StandardFonts, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } = L;
    const res = S.result, rg = res.regions, done = doneSet(), WW = res.w, HH = res.h;
    const out = await PDFDocument.create();
    const fontB = await out.embedFont(StandardFonts.HelveticaBold), fontR = await out.embedFont(StandardFonts.Helvetica);
    const PW = 841.89, PH = 595.28, M = 34;
    const colOf = (t) => rgbHex(L, regionColor(t));

    // nguồn vector (nhúng một lần mỗi bản, dùng lại cho mọi vùng nên file không phình)
    const src = {};
    for (const side of ['A', 'B']) {
      const d = S.docs[side], r = S.render[side];
      src[side] = null;
      if (!d || !d.bytes || d.locked || !r || r.rotate) continue;
      try {
        const doc = await PDFDocument.load(d.bytes); const v = r.view;
        const emb = (await out.embedPdf(doc, [S.pages[side] - 1], [{ left: v[0], bottom: v[1], right: v[2], top: v[3] }]))[0];
        src[side] = { emb, view: v };
      } catch (e) { console.warn('Không nhúng vector được', side, e); }
    }
    const vecOK = !!(src.A && src.B);

    // chữ tiếng Việt: dựng thành ảnh độ phân giải cao (4x), số/ASCII dùng font vector
    const tcache = new Map();
    async function textImg(str, size, color, bold) {
      const key = `${str}|${size}|${color}|${bold}`; if (tcache.has(key)) return tcache.get(key);
      const sc = 4, c = document.createElement('canvas'), g = c.getContext('2d'), font = `${bold ? 700 : 400} ${size * sc}px "Segoe UI",Arial,sans-serif`;
      g.font = font; c.width = Math.ceil(g.measureText(str).width) + 6; c.height = Math.ceil(size * sc * 1.4);
      g.font = font; g.fillStyle = color; g.textBaseline = 'alphabetic'; g.fillText(str, 3, size * sc);
      const t = { img: await out.embedPng(await canvasPng(c)), w: c.width / sc, h: c.height / sc }; tcache.set(key, t); return t;
    }
    async function text(page, str, x, y, size, color, bold = false, align = 'left') {
      const t = await textImg(str, size, color, bold); const px = align === 'center' ? x - t.w / 2 : align === 'right' ? x - t.w : x;
      page.drawImage(t.img, { x: px - 0.75, y: y - size * 0.35, width: t.w, height: t.h });
    }
    const roundRect = (page, x, y, w, h, color) => page.drawRectangle({ x, y, width: w, height: h, color: rgbHex(L, color) });

    // vẽ một vùng của trang PDF gốc (vector) vào ô đích, cắt đúng vùng; trả hàm đổi điểm PDF -> toạ độ trang báo cáo
    function drawVec(page, sd, crop, dest) {
      const cw = crop[2] - crop[0], ch = crop[3] - crop[1], k = Math.min(dest[2] / cw, dest[3] / ch);
      const ox = dest[0] + (dest[2] - cw * k) / 2, oy = dest[1] + (dest[3] - ch * k) / 2;
      page.pushOperators(pushGraphicsState(), rectangle(ox, oy, cw * k, ch * k), clip(), endPath());
      page.drawPage(sd.emb, { x: ox + (sd.view[0] - crop[0]) * k, y: oy + (sd.view[1] - crop[1]) * k, xScale: k, yScale: k });
      page.pushOperators(popGraphicsState());
      page.drawRectangle({ x: ox, y: oy, width: cw * k, height: ch * k, borderColor: rgb(0.78, 0.8, 0.85), borderWidth: 0.6 });
      return (px, py) => [ox + (px - crop[0]) * k, oy + (py - crop[1]) * k];
    }
    const outline = (page, tf, box, r, lw) => {
      const p0 = tf(box[0], box[1]), p1 = tf(box[2], box[3]);
      page.drawRectangle({ x: Math.min(p0[0], p1[0]), y: Math.min(p0[1], p1[1]), width: Math.abs(p1[0] - p0[0]), height: Math.abs(p1[1] - p0[1]), borderColor: colOf(r.type), borderWidth: lw });
    };
    const footer = (page, n) => page.drawText(`KM PDF Comparison  -  ${n}`, { x: PW - M - 70, y: 16, size: 8, font: fontR, color: rgb(0.5, 0.52, 0.58) });

    // ---------- trang 1: tổng quan (bản B dạng vector + khung đánh dấu)
    let page = out.addPage([PW, PH]);
    page.drawRectangle({ x: 0, y: PH - 62, width: PW, height: 62, color: rgb(0.063, 0.082, 0.118) });
    await text(page, 'Báo cáo so sánh bản vẽ', M, PH - 40, 22, '#ffffff', true);
    await text(page, new Date().toLocaleString('vi-VN'), PW - M, PH - 38, 10, '#9fabbf', false, 'right');
    await text(page, 'A · Bản cũ', M, PH - 84, 11, S.settings.colA, true);
    await text(page, `${S.docs.A.name}  (trang ${S.pages.A}/${S.docs.A.numPages})`, M + 80, PH - 84, 11, '#222222');
    await text(page, 'B · Bản mới', M + 430, PH - 84, 11, S.settings.colB, true);
    await text(page, `${S.docs.B.name}  (trang ${S.pages.B}/${S.docs.B.numPages})`, M + 510, PH - 84, 11, '#222222');
    const kp = [['Giống nhau', res.stats.similarity.toFixed(1) + '%', '#222222'], ['Thêm mới', String(rg.filter((r) => r.type === 'added').length), S.settings.colB], ['Đã xoá', String(rg.filter((r) => r.type === 'removed').length), S.settings.colA], ['Thay đổi', String(rg.filter((r) => r.type === 'changed').length), '#b9770e']];
    const kw = (PW - 2 * M - 3 * 10) / 4;
    for (let i = 0; i < 4; i++) {
      const x = M + i * (kw + 10); roundRect(page, x, PH - 150, kw, 50, '#f1f3f8');
      await text(page, kp[i][1], x + kw / 2, PH - 128, 20, kp[i][2], true, 'center'); await text(page, kp[i][0], x + kw / 2, PH - 144, 9, '#667085', false, 'center');
    }
    const areaT = [M, 30, PW - 2 * M, PH - 150 - 18 - 30];
    const ov = src.B || src.A;
    if (ov) {
      const fn = ov === src.B ? w2B : w2A, vw = ov.view;
      const tf = drawVec(page, ov, [vw[0], vw[1], vw[2], vw[3]], areaT);
      const lw = 1.3;
      rg.forEach((r) => { outline(page, tf, ptBox(fn, r.x, r.y, r.x + r.w, r.y + r.h), r, lw); });
      rg.slice(0, 400).forEach((r) => { const b = ptBox(fn, r.x, r.y, r.x + r.w, r.y + r.h), p = tf(b[0], b[3]); page.drawText(String(r.id), { x: p[0] + 1, y: p[1] + 2, size: 8, font: fontB, color: colOf(r.type) }); });
    }
    await text(page, 'Khung đỏ = chỉ có ở bản cũ (xoá)  ·  khung xanh = chỉ có ở bản mới (thêm)  ·  khung cam = thay đổi', M, 18, 8.5, '#445');
    footer(page, 1);

    // ---------- trang 2: chồng hình toàn trang (ảnh độ phân giải cao + khung vector)
    showBusy('Đang dựng ảnh chồng hình toàn trang…');
    const FW = Math.max(1, Math.min(8192 / WW, 8192 / HH, Math.sqrt(12e6 / (WW * HH))));
    const full = { x: 0, y: 0, w: WW, h: HH };
    const prF = await renderPair(full, FW, true, null, false);
    const fc = diffCanvas(prF, full, FW, 0.5);
    const fimg = await out.embedPng(await canvasPng(fc));
    page = out.addPage([PW, PH]);
    await text(page, 'Chồng hình toàn trang', M, PH - 34, 18, '#111111', true);
    await text(page, 'Đỏ: chỉ có ở bản cũ · Xanh: chỉ có ở bản mới · Xám: giữ nguyên', M, PH - 54, 10, '#667085');
    const aw = PW - 2 * M, ah = PH - 68 - 30, kk = Math.min(aw / WW, ah / HH), ix = M + (aw - WW * kk) / 2, iy = 30 + (ah - HH * kk) / 2;
    page.drawImage(fimg, { x: ix, y: iy, width: WW * kk, height: HH * kk });
    rg.forEach((r) => {
      page.drawRectangle({ x: ix + r.x * kk, y: iy + (HH - r.y - r.h) * kk, width: r.w * kk, height: r.h * kk, borderColor: colOf(r.type), borderWidth: 1 });
      if (r.id <= 400) page.drawText(String(r.id), { x: ix + r.x * kk + 1, y: iy + (HH - r.y) * kk + 2, size: 8, font: fontB, color: colOf(r.type) });
    });
    footer(page, 2);

    // ---------- trang 3+: chi tiết từng vùng (cũ vector | mới vector | chồng hình)
    const maxR = Math.min(rg.length, 90), perPage = 3, topY = PH - 66, rowH = (topY - 30) / perPage;
    const infoW = 150, gap = 8, cellW = (PW - 2 * M - infoW - 3 * gap) / 3, cellH = rowH - 16;
    let pageNo = 2;
    for (let i = 0; i < maxR; i++) {
      if (i % perPage === 0) {
        page = out.addPage([PW, PH]); pageNo++;
        await text(page, 'Chi tiết các vùng thay đổi', M, PH - 36, 18, '#111111', true);
        const hx = M + infoW + gap;
        await text(page, 'Bản cũ (A) — vector', hx + cellW / 2, PH - 56, 9.5, S.settings.colA, true, 'center');
        await text(page, 'Bản mới (B) — vector', hx + cellW * 1.5 + gap, PH - 56, 9.5, S.settings.colB, true, 'center');
        await text(page, 'Chồng hình', hx + cellW * 2.5 + gap * 2, PH - 56, 9.5, '#444444', true, 'center');
        footer(page, pageNo);
      }
      showBusy(`Đang tạo báo cáo vector… vùng ${i + 1}/${maxR}`);
      await new Promise((r) => setTimeout(r, 0));
      const r = rg[i], row = i % perPage, y0 = topY - (row + 1) * rowH + 8;
      roundRect(page, M, y0 - 4, PW - 2 * M, rowH - 4, '#f6f7fa');
      roundRect(page, M + 8, y0 + cellH - 24, 30, 22, regionColor(r.type));
      page.drawText(String(r.id), { x: M + 23 - (String(r.id).length * 3.4), y: y0 + cellH - 17, size: 11, font: fontB, color: rgb(1, 1, 1) });
      await text(page, TYPE_LABEL[r.type], M + 46, y0 + cellH - 16, 11, '#111111', true);
      await text(page, `${fmtMM(r.w)} × ${fmtMM(r.h)} mm`, M + 8, y0 + cellH - 46, 9.5, '#445');
      await text(page, `Tại (${fmtMM(r.x)}, ${fmtMM(r.y)}) mm`, M + 8, y0 + cellH - 62, 9.5, '#445');
      await text(page, done.has(r.id) ? '✔ Đã duyệt' : '☐ Chưa duyệt', M + 8, y0 + cellH - 82, 9.5, done.has(r.id) ? '#1b7a47' : '#889');
      const pad = Math.max(30, Math.round(Math.max(r.w, r.h) * 0.4));
      const cx0 = Math.max(0, r.x - pad), cy0 = Math.max(0, r.y - pad), cx1 = Math.min(WW, r.x + r.w + pad), cy1 = Math.min(HH, r.y + r.h + pad);
      const hx = M + infoW + gap, cellD = (j) => [hx + j * (cellW + gap), y0, cellW, cellH];
      const drawSide = async (side, j) => {
        const fn = side === 'A' ? w2A : w2B;
        if (vecOK) {
          const tf = drawVec(page, src[side], ptBox(fn, cx0, cy0, cx1, cy1), cellD(j));
          outline(page, tf, ptBox(fn, r.x, r.y, r.x + r.w, r.y + r.h), r, 1.1);
        } else { // dự phòng: ảnh độ phân giải cao
          const d = cellD(j), kpt = Math.min(d[2] / (cx1 - cx0), d[3] / (cy1 - cy0)), Fx = Math.max(1, Math.min(kpt * 4, 2400 / (cx1 - cx0)));
          const cv = await renderRegionCanvas(side, { x: cx0, y: cy0, w: cx1 - cx0, h: cy1 - cy0 }, Fx, false);
          const im = await out.embedPng(await canvasPng(cv)), w = (cx1 - cx0) * kpt, h = (cy1 - cy0) * kpt;
          page.drawImage(im, { x: d[0] + (d[2] - w) / 2, y: d[1] + (d[3] - h) / 2, width: w, height: h });
        }
      };
      await drawSide('A', 0); await drawSide('B', 1);
      { // chồng hình (ảnh độ phân giải cao quanh vùng)
        const d = cellD(2), cw = cx1 - cx0, ch = cy1 - cy0, kpt = Math.min(d[2] / cw, d[3] / ch), Fx = Math.max(1, Math.min(kpt * 4, 2400 / cw, 2400 / ch));
        const reg = { x: cx0, y: cy0, w: cw, h: ch }, pr = await renderPair(reg, Fx, true, null, false);
        const im = await out.embedPng(await canvasPng(diffCanvas(pr, reg, Fx, 0.5)));
        const w = cw * kpt, h = ch * kpt, ox = d[0] + (d[2] - w) / 2, oy = d[1] + (d[3] - h) / 2;
        page.drawRectangle({ x: ox, y: oy, width: w, height: h, color: rgb(1, 1, 1) });
        page.drawImage(im, { x: ox, y: oy, width: w, height: h });
        page.drawRectangle({ x: ox, y: oy, width: w, height: h, borderColor: rgb(0.78, 0.8, 0.85), borderWidth: 0.6 });
        page.drawRectangle({ x: ox + (r.x - cx0) * kpt, y: oy + (cy1 - r.y - r.h) * kpt, width: r.w * kpt, height: r.h * kpt, borderColor: colOf(r.type), borderWidth: 1.1 });
      }
    }
    if (rg.length > maxR) { page.drawText(`... va ${rg.length - maxR} vung khac (xem file CSV).`, { x: M, y: 18, size: 8, font: fontR, color: rgb(0.45, 0.47, 0.53) }); }
    out.setTitle('Bao cao so sanh ban ve'); out.setCreator('KM PDF Comparison - Karma');
    return { bytes: await out.save(), vector: vecOK };
  }

  async function exportPDF() {
    showBusy('Đang tạo báo cáo PDF vector…');
    try {
      const { bytes, vector } = await buildVectorReport();
      download(new Blob([bytes], { type: 'application/pdf' }), baseName() + `_tr${S.pages.A}_bao-cao.pdf`);
      toast(vector ? 'Đã tạo báo cáo PDF (nét bản vẽ giữ nguyên dạng vector).' : 'Đã tạo báo cáo PDF (ảnh độ phân giải cao — file nguồn không hỗ trợ vector).', 'ok');
      hideBusy();
    } catch (e) {
      console.error(e); hideBusy(); toast('Không tạo được PDF vector (' + (e.message || e) + '), chuyển sang bản ảnh.', 'err');
      exportPDFRaster();
    }
  }

  async function exportMarkedPDF() {
    const L = window.PDFLib, d = S.docs.B, r = S.render.B;
    if (!L) { toast('Thiếu thư viện pdf-lib.', 'err'); return; }
    if (!d || !d.bytes || d.locked || r.rotate) { toast('Bản B có mật khẩu hoặc trang bị xoay — không thể đánh dấu dạng vector.', 'err'); return; }
    showBusy('Đang đánh dấu lên bản vẽ B…');
    try {
      const src = await L.PDFDocument.load(d.bytes), out = await L.PDFDocument.create();
      const [pg] = await out.copyPages(src, [S.pages.B - 1]); out.addPage(pg);
      const font = await out.embedFont(L.StandardFonts.HelveticaBold);
      const pw = r.view[2] - r.view[0], lw = Math.max(0.8, pw / 1000), fs = Math.max(8, pw / 80);
      S.result.regions.forEach((g) => {
        const b = ptBox(w2B, g.x, g.y, g.x + g.w, g.y + g.h), col = rgbHex(L, regionColor(g.type));
        pg.drawRectangle({ x: b[0], y: b[1], width: b[2] - b[0], height: b[3] - b[1], borderColor: col, borderWidth: lw });
        pg.drawText(String(g.id), { x: b[0], y: b[3] + lw * 2, size: fs, font, color: col });
      });
      download(new Blob([await out.save()], { type: 'application/pdf' }), baseName() + `_B_danh-dau_tr${S.pages.B}.pdf`);
      toast('Đã tạo PDF bản vẽ B có khung đánh dấu (vector, giữ nguyên khổ giấy).', 'ok');
    } catch (e) { console.error(e); toast('Lỗi tạo PDF đánh dấu: ' + (e.message || e), 'err'); }
    hideBusy();
  }

  /* ================== sự kiện ================== */
  function setTab(t) {
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    ['changes', 'pages', 'settings'].forEach((n) => { $('#panel-' + n).hidden = n !== t; });
    if (t === 'pages') renderPageList();
  }
  function pickFile(side) { const i = $('#file' + side); i.value = ''; i.click(); }

  function bind() {
    $('#btnOpenA').onclick = () => pickFile('A'); $('#btnOpenB').onclick = () => pickFile('B');
    $('#dropA').onclick = () => pickFile('A'); $('#dropB').onclick = () => pickFile('B');
    $('#dropA').dataset.side = 'A'; $('#dropB').dataset.side = 'B';
    $('#fileA').onchange = (e) => openPdf('A', e.target.files[0]); $('#fileB').onchange = (e) => openPdf('B', e.target.files[0]);
    $('#clearA').onclick = () => clearDoc('A'); $('#clearB').onclick = () => clearDoc('B');
    $('#btnAbout').onclick = () => { $('#modalAbout').hidden = false; };
    ['aboutClose', 'aboutOk'].forEach((id) => { $('#' + id).onclick = () => { $('#modalAbout').hidden = true; }; });
    $('#modalAbout').onclick = (e) => { if (e.target.id === 'modalAbout') e.target.hidden = true; };
    $('#btnSwap').onclick = () => {
      [S.docs.A, S.docs.B] = [S.docs.B, S.docs.A]; [S.pages.A, S.pages.B] = [S.pages.B, S.pages.A]; S.cache.clear(); S.scanRes = []; updateChrome(); refresh({ fit: true });
    };
    $$('#modeSeg button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    $('#zIn').onclick = () => zoomCenter(1.25); $('#zOut').onclick = () => zoomCenter(0.8); $('#zFit').onclick = fit;
    $('#zVal').onclick = () => { const p = S.panes[0]; if (p) zoomAt(1 / S.view.z, p.el.clientWidth / 2, p.el.clientHeight / 2); };
    $('#optBoxes').checked = S.settings.boxes;
    $('#optBoxes').onchange = (e) => { S.settings.boxes = e.target.checked; $$('svg.boxes').forEach((s) => { s.style.display = e.target.checked ? '' : 'none'; }); saveSettings(); };
    $('#pgPrev').onclick = () => setPage(S.pages.A - 1, 'A'); $('#pgNext').onclick = () => setPage(S.pages.A + 1, 'A');
    $('#pgA').onchange = (e) => setPage(+e.target.value || 1, 'A'); $('#pgB').onchange = (e) => setPage(+e.target.value || 1, 'B');
    $('#pgSync').onchange = (e) => { S.sync = e.target.checked; if (S.sync) { S.pages.B = clamp(S.pages.A, 1, S.docs.B ? S.docs.B.numPages : 1); S.pages.A = clamp(S.pages.A, 1, S.docs.A ? S.docs.A.numPages : 1); refresh({ fit: true }); } updateChrome(); };
    $$('#tabs button').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
    $$('#filters button').forEach((b) => (b.onclick = () => { S.filter = b.dataset.f; renderRegions(); }));
    $('#btnScan').onclick = scanAll;
    // xuất
    const menu = $('#exportMenu');
    $('#btnExport').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
    document.addEventListener('click', () => { menu.hidden = true; });
    menu.onclick = (e) => {
      const t = e.target.dataset.exp; if (!t) return;
      if (!S.result) { toast('Chưa có kết quả để xuất — hãy mở đủ hai file.', 'err'); return; }
      ({ png: exportPNG, pdf: exportPDF, pdfmark: exportMarkedPDF, csv: exportCSV })[t]();
    };
    // trợ giúp
    $('#btnHelp').onclick = () => { $('#modalHelp').hidden = false; }; $('#helpClose').onclick = () => { $('#modalHelp').hidden = true; };
    $('#modalHelp').onclick = (e) => { if (e.target.id === 'modalHelp') e.target.hidden = true; };
    // kéo thả
    let dragN = 0;
    const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
    window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragN++; $('#dropOverlay').hidden = false; });
    window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dragN <= 0) { dragN = 0; $('#dropOverlay').hidden = true; } });
    window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); $$('[data-side]').forEach((n) => n.classList.toggle('over', n.contains(e.target))); });
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return; e.preventDefault(); dragN = 0; $('#dropOverlay').hidden = true; $$('[data-side]').forEach((n) => n.classList.remove('over'));
      const files = [...e.dataTransfer.files].filter((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
      if (!files.length) { toast('Chỉ hỗ trợ file PDF.', 'err'); return; }
      const tgt = e.target.closest && e.target.closest('[data-side]');
      openFiles(files, tgt ? tgt.dataset.side : null);
    });
    // phím tắt
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input:not([type=checkbox]),textarea,select')) return;
      if (!$('#modalLicense').hidden) return;
      if (e.key === 'Escape') { if ($('#modalLicense').dataset.required !== '1') $('#modalLicense').hidden = true; $('#modalHelp').hidden = true; $('#modalAbout').hidden = true; menu.hidden = true; return; }
      if (!$('#modalPwd').hidden) return;
      const k = e.key.toLowerCase();
      if (k === 'f1') { e.preventDefault(); $('#modalHelp').hidden = false; }
      else if ('12345'.includes(k) && k) setMode(['overlay', 'diff', 'side', 'swipe', 'blink'][+k - 1]);
      else if (k === 'n') stepRegion(1); else if (k === 'p') stepRegion(-1);
      else if (k === 'f') fit(); else if (k === '+' || k === '=') zoomCenter(1.25); else if (k === '-') zoomCenter(0.8);
      else if (k === 'b') { $('#optBoxes').click(); }
      else if (k === 'pagedown') setPage(S.pages.A + 1, 'A'); else if (k === 'pageup') setPage(S.pages.A - 1, 'A');
      else if (k === ' ' && S.sel) { e.preventDefault(); toggleDone(S.sel, !doneSet().has(S.sel)); }
    });
    new ResizeObserver(() => { if (S.autoFit) fit(); }).observe($('#viewer'));
  }

  function openFiles(files, side) {
    if (files.length >= 2) { openPdf('A', files[0]).then(() => openPdf('B', files[1])); return; }
    const s = side || (!S.docs.A ? 'A' : !S.docs.B ? 'B' : 'A');
    openPdf(s, files[0]);
  }

  /* ================== khởi động ================== */
  document.documentElement.style.setProperty('--colA', S.settings.colA);
  document.documentElement.style.setProperty('--colB', S.settings.colB);
  buildSettings(); bind(); updateChrome(); renderPageList(); showEmpty(true);
  S.licensePromise = initLicense();
  window.__PDFCompare = { S, askLicense, refresh, setMode, openPdf, updateCrisp, applyView, renderPair, renderRegionCanvas, diffCanvas, bMatrix };

  if (window.api) {
    const inActiveTab = () => { try { return window.parent === window || !window.parent.KMShell || window.parent.KMShell.isActive(window); } catch (e) { return true; } }; // chỉ tab đang hiện mới nhận file mở từ ngoài
    const toFiles = (arr) => arr.map((f) => new File([f.data], f.name, { type: 'application/pdf' }));
    window.api.getInitialFiles().then((arr) => { if (inActiveTab() && arr && arr.length) openFiles(toFiles(arr)); });
    window.api.onOpenFiles((arr) => { if (inActiveTab() && arr && arr.length) openFiles(toFiles(arr)); });
    window.api.onDownloaded((d) => inActiveTab() && toast(d.state === 'completed' ? 'Đã lưu: ' + d.path : 'Lưu file không thành công', d.state === 'completed' ? 'ok' : 'err'));
  }
})();
