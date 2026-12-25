/* PDF feng shui — mặt bằng PDF: thêm file, chọn 2 điểm Nam–Bắc để tự quay, hoa gió, đặt la bàn Bát Trạch vào tâm nhà. */
(function () {
'use strict';
const $ = (id) => document.getElementById(id);
const stage = $('pStage'), wrap = $('pWrap'), cv = $('pCanvas'), over = $('pOver'), rose = $('pRose');
const SVGNS = 'http://www.w3.org/2000/svg';
const S = { doc: null, W: 0, H: 0, s: 1, tx: 0, ty: 0, rot: 0, theta: 0, calibrated: false, pS: null, pN: null, center: null, mode: 'idle', needFit: false, token: 0, anim: 0 };
const hist = [];
const snap = () => ({ pS: S.pS, pN: S.pN, theta: S.theta, calibrated: S.calibrated, center: S.center, rot: S.rot });
function pushHist() { hist.push(snap()); if (hist.length > 50) hist.shift(); $('pUndo').disabled = false; }
function undo() {
  const h = hist.pop(); if (!h) return; Object.assign(S, { pS: h.pS, pN: h.pN, theta: h.theta, calibrated: h.calibrated, center: h.center });
  setMode('idle'); rotateTo(h.rot, 400); $('pNorthUp').disabled = !S.calibrated; $('pUndo').disabled = !hist.length; redraw(); $('pHint').textContent = 'Đã hoàn tác.';
}
const norm = (a) => ((a % 360) + 360) % 360;
const rad = (d) => d * Math.PI / 180;

/* ---------- hệ toạ độ ---------- */
function toScreen(p) { const x = (p.x - S.W / 2) * S.s, y = (p.y - S.H / 2) * S.s, c = Math.cos(rad(S.rot)), n = Math.sin(rad(S.rot)); return { x: S.tx + x * c - y * n, y: S.ty + x * n + y * c }; }
function toPlan(sx, sy) { const x = sx - S.tx, y = sy - S.ty, c = Math.cos(rad(-S.rot)), n = Math.sin(rad(-S.rot)); return { x: (x * c - y * n) / S.s + S.W / 2, y: (x * n + y * c) / S.s + S.H / 2 }; }
let userView = false;
function applyView() {
  wrap.style.transform = 'translate(' + S.tx + 'px,' + S.ty + 'px) rotate(' + S.rot + 'deg) scale(' + S.s + ')';
  $('pRot').value = norm(S.rot); $('pRotV').textContent = Math.round(norm(S.rot) * 10) / 10 + '°';
  drawRose(); placeCompass();
  $('pZoomLbl').textContent = Math.round(S.s * (S.sc || 1) * 100) + '%';
}
function stageSize() { const r = stage.getBoundingClientRect(); return { w: r.width, h: r.height }; }
function fitScale(rot) { const z = stageSize(), c = Math.abs(Math.cos(rad(rot))), n = Math.abs(Math.sin(rad(rot))); const bw = S.W * c + S.H * n, bh = S.W * n + S.H * c; return Math.min(z.w / bw, z.h / bh) * 0.94; }
function fit() { if (!S.doc) return; const z = stageSize(); if (z.w < 10) { S.needFit = true; return; } S.needFit = false; userView = false; S.s = fitScale(S.rot); S.tx = z.w / 2; S.ty = z.h / 2; applyView(); }

/* quay mượt tới góc mới (đi đường ngắn nhất) và vừa khung */
function rotateTo(target, ms) {
  cancelAnimationFrame(S.anim);
  const z = stageSize(); if (z.w < 10) { S.rot = target; S.needFit = true; applyView(); return; }
  const r0 = S.rot, d = ((norm(target) - norm(r0) + 540) % 360) - 180, s0 = S.s, s1 = fitScale(r0 + d), tx0 = S.tx, ty0 = S.ty, t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, (t - t0) / (ms || 700)), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    S.rot = r0 + d * e; S.s = s0 + (s1 - s0) * e; S.tx = tx0 + (z.w / 2 - tx0) * e; S.ty = ty0 + (z.h / 2 - ty0) * e; applyView();
    if (k < 1) S.anim = requestAnimationFrame(step); else { S.rot = norm(r0 + d); userView = false; applyView(); }
  })(t0);
}

/* ---------- hoa gió ---------- */
function drawRose() {
  // Hoa gió Nam–Bắc cố định ở góc phải trên: Bắc luôn ở trên, không quay theo mặt bằng
  const P = (r, d) => [r * Math.sin(rad(d)), -r * Math.cos(rad(d))];
  const star = (r, w, fill, d) => { const [x, y] = P(r, d), [lx, ly] = P(w, d - 45), [rx, ry] = P(w, d + 45); return '<path d="M' + x + ' ' + y + 'L' + rx + ' ' + ry + 'L0 0L' + lx + ' ' + ly + 'Z" fill="' + fill + '"/>'; };
  const T = (txt, r, d, size, fill) => { const [x, y] = P(r, d); return '<text x="' + x + '" y="' + y + '" text-anchor="middle" dominant-baseline="central" font-size="' + size + '" font-weight="700" fill="' + fill + '" stroke="#0e1116" stroke-width="2.4" paint-order="stroke">' + txt + '</text>'; };
  let h = '<circle r="58" fill="#0e1116" fill-opacity=".72" stroke="#364154"/><circle r="40" fill="none" stroke="#2a3342"/>';
  [45, 135, 225, 315].forEach((d) => { h += star(30, 10, '#5b6b86', d); });
  h += star(46, 9, '#e5483b', 0) + star(46, 9, '#cdd8f1', 180) + star(46, 9, '#4c8dff', 90) + star(46, 9, '#4c8dff', 270);
  h += '<circle r="3" fill="#e6eaf2"/>';
  h += T('BẮC', 52, 0, 10, '#ff8f91') + T('NAM', 52, 180, 10, '#e6eaf2') + T('ĐÔNG', 51, 90, 9, '#8fb6ff') + T('TÂY', 51, 270, 9, '#8fb6ff');
  h += T('ĐB', 38, 45, 6, '#8b97ab') + T('ĐN', 38, 135, 6, '#8b97ab') + T('TN', 38, 225, 6, '#8b97ab') + T('TB', 38, 315, 6, '#8b97ab');
  rose.innerHTML = h;
  rose.setAttribute('aria-label', 'Hoa gió Nam – Bắc cố định, Bắc ở trên');
}

/* ---------- lớp phủ: ghim Nam/Bắc + la bàn Bát Trạch ---------- */
function el(tag, attrs, html) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.textContent = html; return e; }
function drawOverlay() {
  over.innerHTML = '';
  if (!S.doc) return;
  const u = Math.max(S.W, S.H) / 1000; // đơn vị theo kích thước mặt bằng
  if (S.pS) { const g = el('g', {}); g.appendChild(el('circle', { cx: S.pS.x, cy: S.pS.y, r: 7 * u, fill: '#cdd8f1', stroke: '#0e1116', 'stroke-width': 2 * u })); g.appendChild(el('text', { x: S.pS.x + 11 * u, y: S.pS.y - 9 * u, fill: '#cdd8f1', 'font-size': 18 * u, 'font-weight': 700 }, '1 · Nam')); over.appendChild(g); }
  if (S.pN) { const g = el('g', {}); g.appendChild(el('circle', { cx: S.pN.x, cy: S.pN.y, r: 7 * u, fill: '#ff8f91', stroke: '#0e1116', 'stroke-width': 2 * u })); g.appendChild(el('text', { x: S.pN.x + 11 * u, y: S.pN.y - 9 * u, fill: '#ff8f91', 'font-size': 18 * u, 'font-weight': 700 }, '2 · Bắc')); over.appendChild(g); }
  if (S.pS && S.pN) over.insertBefore(el('line', { x1: S.pS.x, y1: S.pS.y, x2: S.pN.x, y2: S.pN.y, stroke: '#f5c26b', 'stroke-width': 2.5 * u, 'stroke-dasharray': (10 * u) + ' ' + (6 * u) }), over.firstChild);
}
/* La bàn Bát Trạch nằm trên lớp riêng của khung nhìn: neo vào điểm tâm trên mặt bằng (đi theo khi kéo, zoom, xoay mặt bằng)
   nhưng bản thân la bàn đứng yên, luôn Bắc ở trên. */
const comp = $('pCompass'); let compG = null;
function buildCompass() {
  comp.innerHTML = ''; compG = null;
  if (!S.doc || !S.center || !$('pShow').checked) return;
  const R = 100, a = parseInt($('pAlpha').value) / 100, st = window.FS_STATE;
  const g = el('g', {});
  /* Cấu tạo giống la bàn Bát Trạch mẫu (Bắc ở trên): tâm = cung phi · vòng 1 = quái–hướng · vòng 2 = 8 sao du niên ·
     vòng 3 = 24 sơn (mỗi quái 3 sơn, 15°) · vòng 4 = vành chia độ 0–360° (0° = Bắc) */
  const TRI = [['Khảm', 0, 'Bắc', ['Nhâm', 'Tý', 'Quý']], ['Cấn', 45, 'Đông Bắc', ['Sửu', 'Cấn', 'Dần']], ['Chấn', 90, 'Đông', ['Giáp', 'Mão', 'Ất']], ['Tốn', 135, 'Đông Nam', ['Thìn', 'Tốn', 'Tỵ']], ['Ly', 180, 'Nam', ['Bính', 'Ngọ', 'Đinh']], ['Khôn', 225, 'Tây Nam', ['Mùi', 'Khôn', 'Thân']], ['Đoài', 270, 'Tây', ['Canh', 'Dậu', 'Tân']], ['Càn', 315, 'Tây Bắc', ['Tuất', 'Càn', 'Hợi']]];
  const P = (r, d) => [r * Math.sin(rad(d)), -r * Math.cos(rad(d))];
  const ring = (r0, r1, d0, d1) => { const [ax, ay] = P(r1, d0), [bx, by] = P(r1, d1), [cx, cy] = P(r0, d1), [dx, dy] = P(r0, d0), big = (d1 - d0) > 180 ? 1 : 0; return 'M' + ax + ' ' + ay + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + bx + ' ' + by + 'L' + cx + ' ' + cy + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + dx + ' ' + dy + 'Z'; };
  const halo = (sz) => ({ stroke: '#0e1116', 'stroke-width': sz * 0.14, 'paint-order': 'stroke' });
  // chữ nằm dọc theo bán kính (vòng sao) hoặc theo tiếp tuyến (vòng quái, sơn, độ), luôn đọc xuôi
  const label = (txt, r, d, size, fill, weight, mode) => {
    const [x, y] = P(r, d); let ang = mode === 'radial' ? d - 90 : d; ang = ((ang % 360) + 360) % 360;
    if (mode === 'radial' ? (ang > 90 && ang < 270) : (ang > 90 && ang < 270)) ang += 180;
    const t = el('text', Object.assign({ x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size, 'font-weight': weight || 600, fill, transform: 'translate(' + x + ' ' + y + ') rotate(' + ang + ')' }, halo(size)), txt);
    g.appendChild(t);
  };
  const R0 = 18, R1 = 38, R2 = 63, R3 = 83;
  TRI.forEach(([tri, d, name, sons]) => {
    const star = st ? st.dirStar[tri] : null, good = star ? st.GOOD_KEYS.includes(star) : null, isDoor = st && st.door === tri;
    const tone = good === null ? '#4c5a73' : good ? '#2e7d6b' : '#b23a3a';
    // vòng 1: quái – hướng
    g.appendChild(el('path', { d: ring(R0, R1, d - 22.5, d + 22.5), fill: '#171c26', 'fill-opacity': Math.min(0.9, a + 0.2), stroke: '#0e1116', 'stroke-width': 0.4 }));
    label(tri + ' – ' + name, (R0 + R1) / 2, d, 4.6, '#e6eaf2', 600, 'tangent');
    // vòng 2: sao du niên (tô xanh = tốt, đỏ = xấu)
    g.appendChild(el('path', { d: ring(R1, R2, d - 22.5, d + 22.5), fill: tone, 'fill-opacity': a, stroke: '#0e1116', 'stroke-width': 0.5 }));
    label(star ? st.BT_NAME[star].toUpperCase() : name.toUpperCase(), (R1 + R2) / 2, d, 6.2, '#fff', 800, 'radial');
    // vòng 3: 24 sơn
    sons.forEach((son, i) => {
      const sd = d - 15 + i * 15;
      g.appendChild(el('path', { d: ring(R2, R3, sd - 7.5, sd + 7.5), fill: '#2a3342', 'fill-opacity': a * 0.8, stroke: '#0e1116', 'stroke-width': 0.35 }));
      label(son.toUpperCase(), (R2 + R3) / 2, sd, 4.2, '#fff', 700, 'tangent');
    });
    if (isDoor) g.appendChild(el('path', { d: ring(R0, R3, d - 22.5, d + 22.5), fill: 'none', stroke: '#f5c26b', 'stroke-width': 1.6 }));
  });
  // vòng 4: vành chia độ
  g.appendChild(el('circle', { r: R3 + 9, fill: '#0e1116', 'fill-opacity': a * 0.7, stroke: '#364154', 'stroke-width': 0.5 }));
  g.appendChild(el('circle', { r: R3, fill: 'none', stroke: '#364154', 'stroke-width': 0.4 }));
  for (let deg = 0; deg < 360; deg += 5) {
    const [x1, y1] = P(R3 + 9, deg), [x2, y2] = P(R3 + 9 - (deg % 10 === 0 ? 3 : 1.8), deg);
    g.appendChild(el('line', { x1, y1, x2, y2, stroke: '#cdd8f1', 'stroke-width': deg % 10 === 0 ? 0.35 : 0.2 }));
  }
  for (let deg = 0; deg < 360; deg += 30) label(String(deg), R3 + 4.2, deg, 3.4, '#cdd8f1', 600, 'tangent');
  // tâm: cung phi
  g.appendChild(el('circle', { r: R0, fill: '#171c26', 'fill-opacity': Math.min(0.95, a + 0.35), stroke: '#f5c26b', 'stroke-width': 0.6 }));
  g.appendChild(el('text', Object.assign({ x: 0, y: st ? -1 : 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': st ? 8.5 : 4.5, 'font-weight': 800, fill: '#e6eaf2' }, halo(8)), st ? st.tri.toUpperCase() : 'BÁT TRẠCH'));
  if (st) g.appendChild(el('text', Object.assign({ x: 0, y: 6.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 3.4, fill: '#8b97ab' }, halo(3)), 'Kua ' + st.k));
  g.appendChild(el('path', { d: 'M0 -112L5 -102L-5 -102Z', fill: '#e5483b' }));
  g.appendChild(el('text', { x: 0, y: -117, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, fill: '#ff8f91', stroke: '#0e1116', 'stroke-width': 1.2, 'paint-order': 'stroke' }, 'BẮC'));
  comp.appendChild(g); compG = g; placeCompass();
}
function placeCompass() {
  if (!compG || !S.center) return;
  const q = toScreen(S.center), Rpx = Math.min(S.W, S.H) * parseInt($('pSize').value) / 100 * 0.5 * S.s;
  compG.setAttribute('transform', 'translate(' + q.x + ' ' + q.y + ') scale(' + (Rpx / 100) + ')');
}
function drawLegend() {
  const st = window.FS_STATE, lg = $('pLegend');
  if (!S.doc) { lg.style.display = 'none'; return; }
  lg.style.display = '';
  let h = st ? 'Cung phi <b>' + st.tri + '</b> (Kua ' + st.k + ') · ' + (st.dong ? 'Đông' : 'Tây') + ' tứ mệnh<br><span style="color:#5fd493">■</span> 4 hướng tốt &nbsp; <span style="color:#ff8f91">■</span> 4 hướng xấu' + (st.door ? ' &nbsp; <span style="color:#f5c26b">▭</span> cửa chính' : '') : 'Nhập ngày sinh ở mục 1 để tô hướng tốt / xấu theo cung phi.';
  h += '<br>' + (S.calibrated ? 'Bắc lệch ' + Math.round(norm(S.theta) * 10) / 10 + '° so với mặt bằng gốc. La bàn và hoa gió đứng yên (Bắc ở trên), chỉ mặt bằng quay.' : 'Chưa chọn Nam – Bắc: tạm coi phía trên mặt bằng là Bắc.');
  lg.innerHTML = h;
}
function redraw() { drawOverlay(); buildCompass(); drawLegend(); drawRose(); }

/* ---------- chế độ chấm điểm ---------- */
const HINT = {
  idle: '', pickS: '<b>Điểm 1:</b> bấm vào phía <b>NAM</b> của mặt bằng (Esc để huỷ).', pickN: '<b>Điểm 2:</b> bấm vào phía <b>BẮC</b>, hai điểm càng xa nhau càng chính xác (Esc để huỷ).', pickC: 'Bấm vào <b>tâm ngôi nhà</b> để gắn la bàn Bát Trạch vào đó (Esc để huỷ).'
};
function setMode(m) {
  S.mode = m; stage.classList.toggle('pick', m !== 'idle');
  $('pCalib').classList.toggle('on', m === 'pickS' || m === 'pickN'); $('pCenter').classList.toggle('on', m === 'pickC');
  if (HINT[m]) $('pHint').innerHTML = HINT[m];
}
function enableTools(on) { ['pCalib', 'pCenter', 'pL90', 'pR90', 'pPrev', 'pNext', 'pZoomIn', 'pZoomOut', 'pFit', 'pExport', 'pRot'].forEach((i) => { $(i).disabled = !on; }); $('pNorthUp').disabled = !(on && S.calibrated); $('pUndo').disabled = !(on && hist.length); }
function handlePick(p) {
  if (S.mode === 'pickS') { S.pS = p; S.pN = null; S.calibrated = false; $('pNorthUp').disabled = true; setMode('pickN'); redraw(); }
  else if (S.mode === 'pickN') {
    const dx = p.x - S.pS.x, dy = p.y - S.pS.y;
    if (Math.hypot(dx, dy) < 5) { $('pHint').innerHTML = 'Hai điểm quá gần nhau, hãy chọn điểm Bắc xa hơn.'; return; }
    pushHist(); S.pN = p; S.theta = Math.atan2(dx, -dy) * 180 / Math.PI; S.calibrated = true; $('pNorthUp').disabled = false;
    rotateTo(-S.theta, 800);
    $('pHint').innerHTML = 'Đã quay mặt bằng, Bắc nằm phía trên; Bát Trạch đứng yên. Nếu tâm chưa đúng, bấm "Chọn lại tâm Bát Trạch".';
    setMode('idle'); redraw();
  } else if (S.mode === 'pickC') { pushHist(); S.center = p; setMode('idle'); $('pHint').innerHTML = 'Đã đặt la bàn Bát Trạch vào tâm nhà. Chỉnh cỡ và độ mờ bằng thanh trượt; muốn dời thì bấm "Chọn lại tâm Bát Trạch".'; redraw(); }
}

/* ---------- nạp PDF ---------- */
async function renderPage(n) {
  const my = ++S.token, page = await S.doc.getPage(n), v0 = page.getViewport({ scale: 1 }), sc = Math.min(4, 3200 / Math.max(v0.width, v0.height)), vp = page.getViewport({ scale: sc }); S.sc = sc; S.page = n;
  cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
  await page.render({ canvasContext: cv.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
  if (my !== S.token) return;
  S.W = cv.width; S.H = cv.height;
  cv.style.left = (-S.W / 2) + 'px'; cv.style.top = (-S.H / 2) + 'px'; cv.style.width = S.W + 'px'; cv.style.height = S.H + 'px';
  over.setAttribute('viewBox', '0 0 ' + S.W + ' ' + S.H); over.setAttribute('width', S.W); over.setAttribute('height', S.H);
  over.style.left = (-S.W / 2) + 'px'; over.style.top = (-S.H / 2) + 'px';
  wrap.style.display = 'block'; $('pEmpty').style.display = 'none'; rose.style.display = '';
}
function resetPlan() { S.pS = S.pN = S.center = null; S.calibrated = false; S.theta = 0; S.rot = 0; setMode('idle'); }
async function loadFile(file) {
  if (!file) return;
  if (window.__pdfReady) { try { await window.__pdfReady; } catch (e) { /* báo lỗi bên dưới */ } }
  const lib = window.pdfjsLib;
  if (!lib) { $('pHint').textContent = 'Không nạp được thư viện đọc PDF (pdf.js).'; return; }
  try {
    if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    $('pHint').textContent = 'Đang đọc ' + file.name + '…';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await lib.getDocument({ data: bytes, cMapUrl: 'vendor/cmaps/', cMapPacked: true, standardFontDataUrl: 'vendor/standard_fonts/' }).promise;
    S.doc = doc; resetPlan();
    $('pName').textContent = file.name; $('pName').title = file.name;
    $('pPages').textContent = '/ ' + doc.numPages; $('pPage').max = doc.numPages; $('pPage').value = 1; $('slotR').classList.add('has'); $('pClose').hidden = false; hist.length = 0;
    await renderPage(1); S.center = { x: S.W / 2, y: S.H / 2 }; enableTools(true); fit(); redraw();
    $('pHint').innerHTML = 'Bát Trạch đã đặt giữa mặt bằng: bấm "Chọn lại tâm Bát Trạch" rồi chấm vào giữa ngôi nhà, nhập ngày sinh chủ nhà ở cột bên phải để biết cung số. Bấm "<b>Chọn hướng Nam – Bắc</b>": chấm điểm 1 phía Nam, điểm 2 phía Bắc, mặt bằng sẽ tự quay cho Bắc lên trên. Có thể kéo để di chuyển, lăn chuột để phóng to.';
  } catch (e) { $('pHint').textContent = 'Không mở được file PDF: ' + (e && e.message || e); }
}
$('pAdd').addEventListener('click', () => $('pFile').click());
$('pEmpty').addEventListener('click', () => $('pFile').click());
$('pEmpty').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') $('pFile').click(); });
$('pFile').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
const pickPdf = (e) => [...(e.dataTransfer && e.dataTransfer.files || [])].find((x) => /\.pdf$/i.test(x.name) || x.type === 'application/pdf');
// thả ở bất cứ đâu trong trang cũng nạp (tránh trình duyệt tự mở PDF ra khỏi ứng dụng)
document.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('drag'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) stage.classList.remove('drag'); });
document.addEventListener('drop', (e) => { e.preventDefault(); stage.classList.remove('drag'); const f = pickPdf(e); if (f) loadFile(f); else if (e.dataTransfer && e.dataTransfer.files.length) $('pHint').textContent = 'Chỉ nhận file PDF.'; });
$('pPage').addEventListener('change', async () => {
  if (!S.doc) return; const n = Math.max(1, Math.min(S.doc.numPages, parseInt($('pPage').value) || 1)); $('pPage').value = n;
  resetPlan(); await renderPage(n); S.center = { x: S.W / 2, y: S.H / 2 }; enableTools(true); fit(); redraw();
});

/* ---------- thao tác chuột: kéo, zoom, chấm điểm ---------- */
let drag = null;
function compHit(e) {
  if (!S.doc || !S.center || !compG || !$('pShow').checked || S.mode !== 'idle') return false;
  const r = stage.getBoundingClientRect(), q = toScreen(S.center), Rpx = Math.min(S.W, S.H) * parseInt($('pSize').value) / 100 * 0.5 * S.s;
  return Math.hypot(e.clientX - r.left - q.x, e.clientY - r.top - q.y) <= Rpx;
}
stage.addEventListener('pointerdown', (e) => {
  if (!S.doc || e.button !== 0) return; stage.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, tx: S.tx, ty: S.ty, moved: false };
  if (compHit(e)) { const r = stage.getBoundingClientRect(), q = toScreen(S.center), pp = toPlan(e.clientX - r.left, e.clientY - r.top); drag.comp = { ox: S.center.x - pp.x, oy: S.center.y - pp.y, hist: false }; }
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) { stage.style.cursor = compHit(e) ? 'move' : ''; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 4) drag.moved = true;
  if (drag.comp && drag.moved) {
    if (!drag.comp.hist) { pushHist(); drag.comp.hist = true; }
    const r = stage.getBoundingClientRect(), pp = toPlan(e.clientX - r.left, e.clientY - r.top);
    S.center = { x: pp.x + drag.comp.ox, y: pp.y + drag.comp.oy }; placeCompass(); stage.style.cursor = 'move'; return;
  }
  if (drag.moved && S.mode === 'idle') { S.tx = drag.tx + dx; S.ty = drag.ty + dy; userView = true; applyView(); stage.style.cursor = 'grabbing'; }
});
stage.addEventListener('pointerup', (e) => {
  if (!drag) return; const d = drag; drag = null; stage.style.cursor = '';
  if (!d.moved && S.mode !== 'idle') { const r = stage.getBoundingClientRect(); handlePick(toPlan(e.clientX - r.left, e.clientY - r.top)); }
});
stage.addEventListener('wheel', (e) => {
  if (!S.doc) return; e.preventDefault();
  const r = stage.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, p = toPlan(mx, my);
  const k = Math.exp(-e.deltaY * 0.0015), s1 = Math.max(0.02, Math.min(40, S.s * k));
  S.s = s1; const c = Math.cos(rad(S.rot)), n = Math.sin(rad(S.rot)), x = (p.x - S.W / 2) * s1, y = (p.y - S.H / 2) * s1;
  S.tx = mx - (x * c - y * n); S.ty = my - (x * n + y * c); userView = true; applyView();
}, { passive: false });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.mode !== 'idle') { setMode('idle'); $('pHint').textContent = 'Đã huỷ chọn điểm.'; } });

/* ---------- nút điều khiển ---------- */
$('pCalib').addEventListener('click', () => { if (S.doc) { S.pS = S.pN = null; S.calibrated = false; $('pNorthUp').disabled = true; setMode('pickS'); redraw(); } });
$('pCenter').title = 'Bấm vào tâm ngôi nhà để gắn lại la bàn Bát Trạch vào mặt bằng';
$('pCenter').addEventListener('click', () => { if (S.doc) setMode(S.mode === 'pickC' ? 'idle' : 'pickC'); });
$('pNorthUp').addEventListener('click', () => { if (S.calibrated) rotateTo(-S.theta, 600); });
$('pFit').addEventListener('click', () => { if (!S.doc) return; cancelAnimationFrame(S.anim); fit(); });
$('pL90').addEventListener('click', () => { if (S.doc) rotateTo(S.rot - 90, 400); });
$('pR90').addEventListener('click', () => { if (S.doc) rotateTo(S.rot + 90, 400); });
$('pRot').addEventListener('input', (e) => { if (!S.doc) return; cancelAnimationFrame(S.anim); S.rot = parseFloat(e.target.value); applyView(); });
['pShow', 'pAlpha'].forEach((i) => $(i).addEventListener('input', buildCompass));
$('pSize').addEventListener('input', placeCompass);
window.FS_onChange = () => { if (S.doc) { buildCompass(); drawLegend(); } };
window.FS_onShow = (tab) => { if (tab === 't1' && S.doc) requestAnimationFrame(() => { if (S.needFit) fit(); }); };
if (window.ResizeObserver) new ResizeObserver(() => { if (S.doc && (S.needFit || !userView) && stageSize().w > 10) { cancelAnimationFrame(S.anim); fit(); } }).observe(stage);

$('pSelect').addEventListener('click', () => { setMode('idle'); $('pHint').textContent = 'Kéo vào la bàn Bát Trạch để dời tới vị trí mong muốn; kéo chỗ khác để di chuyển mặt bằng, lăn chuột để phóng to.'; });
$('pShowBtn').addEventListener('click', () => { $('pShow').checked = !$('pShow').checked; $('pShowBtn').classList.toggle('on', $('pShow').checked); buildCompass(); });
$('pUndo').addEventListener('click', undo);
document.addEventListener('keydown', (e) => { if (e.ctrlKey && (e.key === 'z' || e.key === 'Z') && S.doc && !/input|textarea|select/i.test((e.target.tagName || ''))) { e.preventDefault(); undo(); } });
function gotoPage(n) { if (!S.doc) return; n = Math.max(1, Math.min(S.doc.numPages, n | 0)); $('pPage').value = n; $('pPage').dispatchEvent(new Event('change')); }
$('pPrev').addEventListener('click', () => gotoPage((parseInt($('pPage').value) || 1) - 1));
$('pNext').addEventListener('click', () => gotoPage((parseInt($('pPage').value) || 1) + 1));
function zoomBy(k) { if (!S.doc) return; const z = stageSize(), p = toPlan(z.w / 2, z.h / 2); S.s = Math.max(0.02, Math.min(40, S.s * k)); const c = Math.cos(rad(S.rot)), n = Math.sin(rad(S.rot)), x = (p.x - S.W / 2) * S.s, y = (p.y - S.H / 2) * S.s; S.tx = z.w / 2 - (x * c - y * n); S.ty = z.h / 2 - (x * n + y * c); userView = true; applyView(); }
$('pZoomIn').addEventListener('click', () => zoomBy(1.25));
$('pZoomOut').addEventListener('click', () => zoomBy(0.8));
$('pBgOp').addEventListener('input', (e) => { cv.style.opacity = e.target.value / 100; $('pBgLbl').textContent = e.target.value + '%'; });
$('pClose').addEventListener('click', () => {
  cancelAnimationFrame(S.anim); S.token++; S.doc = null; resetPlan(); hist.length = 0; wrap.style.display = 'none'; $('pEmpty').style.display = ''; rose.style.display = 'none';
  comp.innerHTML = ''; compG = null; over.innerHTML = ''; $('pName').textContent = 'Chưa mở file'; $('pName').title = ''; $('slotR').classList.remove('has'); $('pClose').hidden = true;
  $('pPages').textContent = '/ 0'; $('pPage').value = 1; $('pZoomLbl').textContent = '100%'; enableTools(false); drawLegend(); applyView();
  $('pHint').textContent = 'Kéo thả file PDF mặt bằng vào khung. Sau đó Bát Trạch sẽ hiện trên mặt bằng; nhập ngày sinh chủ nhà ở cột bên phải để biết cung số.';
});
/* xuất PNG như đang xem: mặt bằng đã quay + ghim Nam/Bắc + la bàn + hoa gió */
async function svgToImg(svgEl, w, h, vb) {
  const c = svgEl.cloneNode(true); c.setAttribute('xmlns', SVGNS); c.setAttribute('width', w); c.setAttribute('height', h); if (vb) c.setAttribute('viewBox', vb); c.removeAttribute('style'); c.removeAttribute('class');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: 'image/svg+xml;charset=utf-8' }));
  try { const im = new Image(); im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}
$('pExport').addEventListener('click', async () => {
  if (!S.doc) return; const z = stageSize(), K = 2, out = document.createElement('canvas'); out.width = Math.round(z.w * K); out.height = Math.round(z.h * K);
  const x = out.getContext('2d'); x.fillStyle = '#0b0e13'; x.fillRect(0, 0, out.width, out.height);
  try {
    x.save(); x.scale(K, K); x.translate(S.tx, S.ty); x.rotate(rad(S.rot)); x.scale(S.s, S.s);
    x.globalAlpha = parseInt($('pBgOp').value) / 100; x.drawImage(cv, -S.W / 2, -S.H / 2); x.globalAlpha = 1;
    x.drawImage(await svgToImg(over, S.W, S.H, '0 0 ' + S.W + ' ' + S.H), -S.W / 2, -S.H / 2, S.W, S.H); x.restore();
    if (compG) x.drawImage(await svgToImg(comp, z.w, z.h, '0 0 ' + z.w + ' ' + z.h), 0, 0, out.width, out.height);
    x.drawImage(await svgToImg(rose, 132, 132, '-64 -64 128 128'), out.width - (12 + 132) * K, 12 * K, 132 * K, 132 * K);
    out.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ($('pName').textContent || 'mat-bang').replace(/\.pdf$/i, '') + '-bat-trach.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); $('pHint').textContent = 'Đã xuất ảnh PNG giống như đang xem.'; }, 'image/png');
  } catch (e) { $('pHint').textContent = 'Không xuất được ảnh: ' + (e && e.message || e); }
});
drawRose(); rose.style.display = 'none'; enableTools(false); applyView();
})();
