/* KM riot - giao diện: xem PDF, chỉnh tỉ lệ, đo, vẽ zone, markup, lưu PDF */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const K = window.KMRiot, Dm = K.dimension, Cal = K.calibration, Shp = K.shapes, Lab = K.labels, Snap = K.snapping, Vs = K.vsnap, Model = K.model, W = K.pdfwrite, Zn = K.zones;
  const NS = 'http://www.w3.org/2000/svg', LONG_PRESS_MS = 1000;
  const S = { pdf: null, bytes: null, name: '', page: 1, num: 0, zoom: 1.25, vp: null, doc: new Model.RiotDoc(), tool: 'select', msel: [], zsel: [], box: null, draft: null, edge: 'seg', zmode: 'rect', anchor: null, press: null, sel: null, cursor: null, drag: null, task: null, undo: [], calPts: null, license: null };

  const TOOLS = [
    ['select', 'V', 'Chọn', 'Chọn / sửa điểm. Kéo điểm để chỉnh; nhấp đúp lên cạnh để thêm điểm; Alt+nhấp điểm để xóa; chuột phải lên vùng/đường để mở menu: Thêm điểm / Xóa điểm / Chuyển cung; Delete để xóa.'],
    ['calib', 'K', 'Tỉ lệ', 'Chỉnh tỉ lệ: bấm 2 điểm của một kích thước đã biết (con trỏ tự hút vào đầu mút/nét của bản vẽ; giữ Alt để tắt hút), rồi nhập số thật.'],
    null,
    ['length', 'L', 'Đường line', 'Vẽ đường line (đơn hoặc nối tiếp): bấm từng điểm, mỗi đường tự đặt tên Line 1, 2… và vào bảng thống kê chiều dài; bấm Esc để kết thúc đường đang vẽ (Esc lần nữa để thoát lệnh); phím A bật/tắt cung (bấm điểm giữa cung rồi điểm cuối); Enter hoặc nhấp đúp để kết thúc; Shift giữ thẳng góc; Backspace lùi một điểm.'],
    ['count', 'N', 'Điểm', 'Điểm đếm: bấm để đặt (cỡ không đổi khi zoom). Dùng lệnh Chọn: quét khung hoặc Shift+bấm để chọn nhiều điểm, rồi đổi màu hoặc đặt vào nhóm có tên để thống kê số lượng.'],
    null,
    ['wall', 'W', 'Tường', 'Vẽ tường: bấm từng điểm như đường line (Esc kết thúc). Chọn nhóm tường ở cột phải; mỗi nhóm có độ dày và chiều cao, diện tích tường = chiều dài × chiều cao.'],
    ['opening', 'O', 'Lỗ mở tường', 'Lỗ mở tường (cửa đi / cửa sổ): chọn Cửa đi hoặc Cửa sổ ở cột phải, rồi bấm vào nét tường để gắn (tự trừ diện tích tường). Chọn cửa rồi kéo để trượt dọc tường.'],
    null,
    ['zone', 'Z', 'Zone', 'Vẽ Zone: mặc định kéo chuột để được hình chữ nhật. Giữ chuột trái khoảng 2 giây để chọn Zigzag hoặc Tròn. Khi đang bo zigzag, giữ Ctrl để chọn cạnh thẳng / cung. Enter hoặc bấm lại điểm đầu để khép kín.'],
    ['hole', 'H', 'Lỗ', 'Khoét lỗ: vẽ phần cần trừ ngay trong Zone (tự nhận Zone chứa nó) (cách vẽ giống Zone: kéo chữ nhật, giữ 2 giây để chọn Zigzag/Tròn, giữ Ctrl để đổi cạnh).'],
    null,
    ['dim', 'D', 'Kích thước', 'Thước kích thước: bấm điểm đầu, điểm cuối (giữ Shift để khoá góc 0/45/90/135/180°), rồi bấm vị trí đặt đường kích thước. Có số mm và tích 2 đầu.'],
    null,
    ['rect', '', '▭', 'Khung chữ nhật: bấm góc đầu rồi bấm góc đối diện.'], ['ellipse', '', '◯', 'Elip: bấm góc đầu rồi bấm góc đối diện.'], ['cloud', '', '☁', 'Khung mây: bấm góc đầu rồi góc đối diện (giữ Ctrl để đảo chiều mây).'],
    ['arrow', '', '↗', 'Mũi tên: bấm điểm đuôi rồi bấm điểm đầu mũi tên.'], ['ink', '', '✎', 'Vẽ tay: giữ chuột và vẽ.'], ['text', '', 'T', 'Chữ: bấm vào vị trí rồi gõ chữ ngay tại đó (nhấp đúp vào chữ để sửa).'], ['textbox', '', '▤', 'Textbox: bấm góc đầu, bấm góc đối diện của khung rồi gõ chữ ngay trong khung (Ctrl+Enter, Esc hoặc bấm ra ngoài để xong).'], ['callout', '', '💬', 'Callout: bấm 3 điểm — đầu mũi tên, điểm gãy, nơi đặt khung chữ — rồi gõ chữ ngay trong khung.'],
  ];

  /* ---------- tiện ích ---------- */
  function toast(msg, kind) {
    const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const fmtM = (mm) => (mm / 1000).toFixed(2).replace('.', ',') + ' m';
  const fmtM2 = (v) => v.toFixed(2).replace('.', ',') + ' m²';
  const toScr = (p) => S.vp.convertToViewportPoint(p[0], p[1]);
  const toPdf = (x, y) => S.vp.convertToPdfPoint(x, y);
  const pxToUnits = (px) => px / S.vp.scale;
  const pageCal = () => S.doc.getCal(S.page);

  function mutate(fn) {
    S.undo.push(JSON.stringify(S.doc.toJSON())); if (S.undo.length > 60) S.undo.shift();
    fn(); refresh();
  }
  function undo() {
    if (!S.undo.length) return;
    S.doc = Model.RiotDoc.fromJSON(JSON.parse(S.undo.pop()));
    S.msel = S.msel.filter((id) => S.doc.findItem(id)); S.zsel = S.zsel.filter((id) => S.doc.zones.zones.some((z) => z.id === id));
    if (S.sel && !(S.sel.kind === 'wtable' ? S.doc.wtable[S.page] : S.sel.kind === 'otable' ? S.doc.otable[S.page] : S.sel.kind === 'ltable' ? S.doc.ltable[S.page] : S.sel.kind === 'ptable' ? S.doc.ptable[S.page] : S.sel.kind === 'table' ? S.doc.table[S.page] : S.sel.kind === 'zone' ? S.doc.zones.zones.some((z) => z.id === S.sel.id) : S.doc.findItem(S.sel.id))) S.sel = null;
    refresh();
  }

  /* ---------- nhóm ---------- */
  function ensureGroup() { if (!S.doc.groups.length) S.doc.setGroup('Nhóm 1', '#185FA5'); }
  const isLn = (t) => t === 'length' || t === 'wall';
  /* ---------- lỗ mở tường (cửa đi / cửa sổ) ---------- */
  const opSelIds = () => curSet().filter((k) => k.kind === 'item' && (S.doc.findItem(k.id) || {}).kind === 'opening').map((k) => k.id);
  S.opCur = {};
  function curOpenGroup(t) { const o = t === 'window' ? 'window' : 'door'; let g = S.doc.openGroup(S.opCur[o]); if (!g || g.otype !== o) { g = S.doc.ensureOpenGroup(o); S.opCur[o] = g.id; } return g; }
  function renderOpenings() {
    const f2 = (v) => v.toFixed(2).replace('.', ','), act = document.activeElement, typing = act && act.closest && act.closest('#opSec') && act.tagName === 'INPUT';
    const ot = S.opType || 'door', cg = curOpenGroup(ot), groups = S.doc.openGroupsOf(ot), tys = S.doc.openTypes();
    if (!typing) {
      const cs = $('#opCurSel'); cs.innerHTML = ''; for (const g of groups) { const o = document.createElement('option'); o.value = g.id; o.textContent = g.name + ' — ' + g.wMm + '×' + g.hMm; cs.appendChild(o); } cs.value = String(cg.id);
      const list = $('#opGrpList'); list.innerHTML = '';
      for (const g of groups) {
        const row = document.createElement('div'), t = tys.find((x) => x.id === g.id); row.className = 'wrow' + (g.id === cg.id ? ' on' : ''); row.dataset.id = g.id;
        row.innerHTML = '<div class="wr1"><input type="text" class="on_" title="Tên nhóm cửa"><button class="wx" type="button" title="Xóa nhóm (chỉ khi chưa có cửa nào)">✕</button></div><div class="wr2"><label>Rộng <input type="number" class="ow" min="1" step="10"> mm</label><label>Cao <input type="number" class="oh" min="1" step="10"> mm</label></div><div class="wr3"></div>';
        row.querySelector('.on_').value = g.name; row.querySelector('.ow').value = g.wMm; row.querySelector('.oh').value = g.hMm; row.querySelector('.wr3').textContent = (t ? t.code : '') + ' · ' + (t ? t.count : 0) + ' bộ';
        list.appendChild(row);
      }
    }
    const wt = S.doc.wallTable(), d = wt.groups.reduce((a, r) => a + r.doorCount, 0), w = wt.groups.reduce((a, r) => a + r.winCount, 0);
    { const showD = $('#opShowDoor').checked, showW = $('#opShowWin').checked, vt = tys.filter((t) => (t.otype === 'window' ? showW : showD) && t.count > 0), box = $('#opStat'); box.innerHTML = '';
      if (vt.length) { const tb = document.createElement('table'); tb.className = 'optb'; tb.innerHTML = '<thead><tr><th>STT</th><th>Loại cửa</th><th>Kích thước</th><th>SL</th></tr></thead><tbody></tbody>';
        vt.forEach((t, i) => { const tr = document.createElement('tr'); for (const v of [String(i + 1), t.name + ' (' + t.code + ')', t.wMm + ' × ' + t.hMm, String(t.count)]) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); } tb.tBodies[0].appendChild(tr); }); box.appendChild(tb); }
      else box.innerHTML = '<div class="hint">' + (showD || showW ? 'Chưa có cửa nào.' : 'Hãy tick Cửa đi hoặc Cửa sổ để xem thống kê.') + '</div>'; }
    $('#opTot').textContent = d || w ? (d + w) + ' cửa' : '';
    $('#opTblInfo').textContent = Object.keys(S.doc.otable).length ? 'Bảng cửa đặt ở trang ' + Object.keys(S.doc.otable).join(', ') + ', mỗi bảng chỉ tính trang của nó (ghi vào PDF khi Lưu).' : 'Chưa đặt bảng thống kê cửa.';
    { const sd = $('#opShowDoor').checked, sw = $('#opShowWin').checked, part = [sd ? d + ' cửa đi' : '', sw ? w + ' cửa sổ' : ''].filter(Boolean); $('#opInfo').textContent = part.length && (d || w) ? 'Tổng: ' + part.join(' · ') : ''; }
    const ids = opSelIds(), ed = $('#opEdit'); ed.hidden = !ids.length;
    if (ids.length && !typing) {
      const a = S.doc.findItem(ids[0]), ty = ids.length === 1 ? S.doc.openType(a) : null; $('#opEditT').textContent = ids.length > 1 ? ids.length + ' cửa' : (ty ? ty.code : '');
      const sel = $('#opGrp'); sel.innerHTML = ''; const mixed = new Set(ids.map((id) => (S.doc.findItem(id) || {}).ogrp)).size > 1; if (mixed) { const o0 = document.createElement('option'); o0.value = ''; o0.textContent = '— nhiều nhóm, chọn để gộp —'; sel.appendChild(o0); } for (const g of S.doc.openGroupsOf(a.otype)) { const o = document.createElement('option'); o.value = g.id; o.textContent = g.name + ' — ' + g.wMm + '×' + g.hMm; sel.appendChild(o); } sel.value = mixed ? '' : String(a.ogrp);
    }
  }
  function setOpType(t) { S.opType = t; document.querySelectorAll('#opType button').forEach((b) => b.classList.toggle('on', b.dataset.ot === t)); renderOpenings(); if (S.tool === 'opening') drawOverlay(); }
  function initOpenings() {
    $('#opShowDoor').onchange = $('#opShowWin').onchange = () => renderOpenings();
    document.querySelectorAll('#opType button').forEach((b) => { b.onclick = () => setOpType(b.dataset.ot); }); S.opType = 'door';
    $('#opCurSel').onchange = (e) => { S.opCur[S.opType || 'door'] = +e.target.value; renderOpenings(); };
    $('#opGrpAdd').onclick = () => { const o = S.opType || 'door', c = curOpenGroup(o); mutate(() => { const g = S.doc.addOpenGroup({ otype: o, wMm: c.wMm, hMm: c.hMm }); S.opCur[o] = g.id; }); };
    const list = $('#opGrpList'), gid = (e) => +e.target.closest('.wrow').dataset.id;
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.wrow'); if (!row) return;
      if (e.target.classList.contains('wx')) { const id = gid(e), g = S.doc.openGroup(id); if (!g) return; if (S.doc.openGroupsOf(g.otype).length <= 1) return toast('Cần giữ ít nhất một nhóm cho mỗi loại cửa', 'err'); if (S.doc.allOpenings().some((it) => it.ogrp === id)) return toast('Nhóm này còn cửa, hãy chuyển cửa sang nhóm khác trước khi xóa', 'err'); mutate(() => S.doc.removeOpenGroup(id)); return; }
      if (!e.target.closest('input')) { S.opCur[S.opType || 'door'] = +row.dataset.id; renderOpenings(); }
    });
    list.addEventListener('focusin', (e) => { const row = e.target.closest('.wrow'); if (row) { S.opCur[S.opType || 'door'] = +row.dataset.id; list.querySelectorAll('.wrow').forEach((r) => r.classList.toggle('on', r === row)); } });
    list.addEventListener('change', (e) => {
      const t = e.target, id = gid(e), g = S.doc.openGroup(id); if (!g) return;
      if (t.classList.contains('on_')) { const v = t.value.trim(); if (!v) { t.value = g.name; return; } mutate(() => S.doc.setOpenGroup(id, { name: v })); }
      else { const v = parseFloat(String(t.value).replace(',', '.')); const f = t.classList.contains('ow') ? 'wMm' : 'hMm'; if (!(v > 0)) { t.value = g[f]; return; } mutate(() => { S.doc.setOpenGroup(id, { [f]: v }); for (const it of S.doc.allOpenings()) if (it.ogrp === id) snapOpening(it, it.pos); }); }
      list.contains(document.activeElement) && document.activeElement.blur(); renderOpenings();
    });
    $('#opGrp').onchange = (e) => { const to = +e.target.value, ids = opSelIds().filter((id) => (S.doc.findItem(id) || {}).otype === (S.doc.openGroup(to) || {}).otype), g = S.doc.openGroup(to); if (!g || !ids.length) return; mutate(() => { for (const id of ids) { const it = S.doc.findItem(id); if (it) { it.ogrp = to; S.doc.refreshOpenings(); it.color = g.otype === 'window' ? '#2aa1d8' : '#e08a1e'; snapOpening(it, it.pos); } } }); };
  }
  /* ---------- nhóm tường ---------- */
  function ensureWall() { if (!S.doc.wallGroups.length) S.doc.addWallGroup({ name: 'Tường 220', thickMm: 220, heightMm: 3000, nameCustom: false }); }
  function curWall() { ensureWall(); const v = +$('#wallSel').value; return S.doc.wallGroup(v) || S.doc.wallGroups[0]; }
  const wallSelIds = () => curSet().filter((k) => k.kind === 'item' && (S.doc.findItem(k.id) || {}).kind === 'wall').map((k) => k.id);
  function renderWalls() {
    { const v = S.doc.wallOpacity == null ? 60 : S.doc.wallOpacity; if (document.activeElement !== $('#wallOp')) { $('#wallOp').value = v; $('#wallOpLbl').textContent = v + '%'; } S.wallOpPrev = v; }
    ensureWall(); const f2 = (v) => v.toFixed(2).replace('.', ','), sel = $('#wallSel'), keep = sel.value, wt = S.doc.wallTable(), list = $('#wallList');
    // không vẽ lại khi người dùng đang gõ trong ô nhập (tránh mất con trỏ)
    const act = document.activeElement; if (act && list.contains(act) && act.tagName === 'INPUT') { $('#wallTot').textContent = wt.totalLengthMm || wt.totalAreaM2 ? f2(wt.totalNetAreaM2) + ' m²' : ''; return; }
    sel.innerHTML = ''; for (const g of S.doc.wallGroups) { const o = document.createElement('option'); o.value = g.id; o.textContent = g.name; sel.appendChild(o); }
    sel.value = S.doc.wallGroups.some((g) => String(g.id) === keep) ? keep : String(S.doc.wallGroups[0].id);
    $('#wallTblInfo').textContent = Object.keys(S.doc.wtable).length ? 'Bảng tường đặt ở trang ' + Object.keys(S.doc.wtable).join(', ') + ', mỗi bảng chỉ tính trang của nó (ghi vào PDF khi Lưu).' : 'Chưa đặt bảng thống kê tường.';
    $('#wallTot').textContent = wt.totalLengthMm ? f2(wt.totalLengthMm / 1000) + ' m · ' + f2(wt.totalNetAreaM2) + ' m²' : '';
    list.innerHTML = '';
    for (const r of wt.groups) {
      const row = document.createElement('div'); row.className = 'wrow' + (String(r.id) === sel.value ? ' on' : ''); row.dataset.id = r.id;
      row.innerHTML = '<div class="wr1"><input type="color" class="wc" title="Màu nhóm tường"><input type="text" class="wn" title="Tên nhóm tường"><button class="wx" type="button" title="Xóa nhóm tường (chỉ khi chưa có tường nào)">✕</button></div>'
        + '<div class="wr2"><label>Dày <input type="number" class="wt" min="1" step="10"> mm</label><label>Cao <input type="number" class="wh" min="1" step="50"> mm</label></div><div class="wr3"></div>';
      row.querySelector('.wc').value = r.color; row.querySelector('.wn').value = r.name; row.querySelector('.wt').value = r.thickMm; row.querySelector('.wh').value = r.heightMm;
      row.querySelector('.wr3').innerHTML = r.count ? f2(r.lengthMm / 1000) + ' m × ' + f2(r.heightMm / 1000) + ' m = ' + f2(r.areaM2) + ' m² · ' + r.count + ' đoạn'
        + (r.doorCount || r.winCount ? '<br>− cửa đi ' + r.doorCount + ' (' + f2(r.doorAreaM2) + ' m²) − cửa sổ ' + r.winCount + ' (' + f2(r.winAreaM2) + ' m²)' : '') + '<br><b>Diện tích thực: ' + f2(r.netAreaM2) + ' m²</b> · ' + f2(r.volM3) + ' m³' : 'Chưa có tường nào trong nhóm này';
      list.appendChild(row);
    }
    if (wt.uncalibratedPages.length) { const w = document.createElement('div'); w.className = 'hint'; w.textContent = 'Chưa tính trang ' + wt.uncalibratedPages.join(', ') + ' (chưa chỉnh tỉ lệ).'; list.appendChild(w); }
    const ids = wallSelIds(), as = $('#wallAssign'); as.hidden = !ids.length;
    if (ids.length) { $('#wallAsInfo').textContent = ids.length + ' tường đang chọn →'; const asel = $('#wallAsSel'), k2 = asel.value; asel.innerHTML = ''; for (const g of S.doc.wallGroups) { const o = document.createElement('option'); o.value = g.id; o.textContent = g.name; asel.appendChild(o); } if (k2) asel.value = k2; }
  }
  function dupWallName(id) {
    const g = S.doc.wallGroup(id); if (!g) return;
    const key = (x) => String(x).trim().toLowerCase();
    if (S.doc.wallGroups.some((o) => o.id !== id && key(o.name) === key(g.name))) toast('Tên nhóm "' + g.name + '" trùng với nhóm khác. Hãy đặt tên khác (vd. Tường gạch, Tường bê tông) để dễ phân biệt.', 'err');
  }
  function initWalls() {
    $('#wallOp').oninput = (e) => { S.doc.wallOpacity = +e.target.value; $('#wallOpLbl').textContent = e.target.value + '%'; drawOverlay(); };
    $('#wallOp').onchange = (e) => { const v = +e.target.value; S.undo.push(JSON.stringify(Object.assign(S.doc.toJSON(), { wallOpacity: S.wallOpPrev == null ? 60 : S.wallOpPrev }))); S.doc.wallOpacity = v; S.wallOpPrev = v; };
    const list = $('#wallList'), gid = (e) => +e.target.closest('.wrow').dataset.id;
    $('#wallAdd').onclick = () => { const c = curWall(), n = S.doc.wallGroups.length; mutate(() => { const g = S.doc.addWallGroup({ name: 'Tường ' + (c.thickMm) + ' (' + (n + 1) + ')', nameCustom: false, thickMm: c.thickMm, heightMm: c.heightMm, color: ['#8e5a2b', '#2f7d6d', '#7a4fb3', '#c2603a', '#3b6fb6'][n % 5] }); setTimeout(() => { $('#wallSel').value = String(g.id); renderWalls(); }, 0); }); };
    $('#wallSel').onchange = () => renderWalls();
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.wrow'); if (!row) return;
      if (e.target.classList.contains('wx')) { if (S.doc.wallGroups.length <= 1) return toast('Cần giữ ít nhất một nhóm tường', 'err'); const id = gid(e); if (S.doc.wallItemsOf(id).length) return toast('Nhóm này còn tường, hãy gán tường sang nhóm khác trước khi xóa', 'err'); mutate(() => S.doc.removeWallGroup(id)); return; }
      if (!e.target.closest('input')) { $('#wallSel').value = row.dataset.id; renderWalls(); }
    });
    list.addEventListener('focusin', (e) => { const row = e.target.closest('.wrow'); if (row && $('#wallSel').value !== row.dataset.id) { $('#wallSel').value = row.dataset.id; list.querySelectorAll('.wrow').forEach((r) => r.classList.toggle('on', r === row)); } });
    list.addEventListener('change', (e) => {
      const t = e.target, id = gid(e), g = S.doc.wallGroup(id); if (!g) return;
      if (t.classList.contains('wc')) mutate(() => S.doc.setWallGroup(id, { color: t.value }));
      else if (t.classList.contains('wn')) { const v = t.value.trim(); if (!v) { t.value = g.name; return; } mutate(() => S.doc.setWallGroup(id, { name: v })); dupWallName(id); }
      else if (t.classList.contains('wt') || t.classList.contains('wh')) { const v = parseFloat(String(t.value).replace(',', '.')); if (!(v > 0)) { t.value = t.classList.contains('wt') ? g.thickMm : g.heightMm; return; } mutate(() => S.doc.setWallGroup(id, t.classList.contains('wt') ? { thickMm: v } : { heightMm: v })); dupWallName(id); }
      list.contains(document.activeElement) && document.activeElement.blur(); renderWalls();
    });
    $('#wallAsGo').onclick = () => { const to = +$('#wallAsSel').value, g = S.doc.wallGroup(to), ids = wallSelIds(); if (!g || !ids.length) return; mutate(() => { for (const id of ids) { const it = S.doc.findItem(id); if (it) { it.wall = to; it.color = g.color; } } }); };
  }
  function curGroup() { ensureGroup(); const n = $('#grpSel').value; return S.doc.groups.find((g) => g.name === n) || S.doc.groups[0]; }

  /* ---------- mở / lưu ---------- */
  async function loadBytes(bytes, name, keepDoc) {
    if (window.__pdfReady) await window.__pdfReady;
    const task = pdfjsLib.getDocument({ data: bytes.slice(), cMapUrl: 'vendor/cmaps/', cMapPacked: true, standardFontDataUrl: 'vendor/standard_fonts/' });
    const pdf = await task.promise;
    S.pdf = pdf; S.bytes = bytes; S.num = pdf.numPages; S.snapCache = {}; S.vidx = null; if (name) S.name = name;
    if (!keepDoc) { S.doc = (await W.readRiot(PDFLib, bytes)) || new Model.RiotDoc(); S.undo = []; S.page = 1; S.sel = null; }
    S.page = Math.min(S.page, S.num);
    S.cleanAt = keepDoc ? S.cleanAt : S.undo.length; $('#fileName').textContent = S.name; $('#drop').hidden = true; $('#pageWrap').hidden = false; $('#btnClose').hidden = false; $('#slotR').classList.add('has');
    ensureGroup(); if (keepDoc) await render(); else await fitWidth(); refresh();
  }
  // đóng file đang mở, trả giao diện về trạng thái trống (hỏi lại nếu còn thay đổi chưa lưu)
  function closeFile(force) {
    if (!S.pdf) return;
    if (!force && S.undo.length !== (S.cleanAt || 0) && !window.confirm('File "' + S.name + '" có thay đổi chưa lưu. Vẫn đóng và bỏ các thay đổi này?')) return;
    if (S.press) clearTimeout(S.press.timer); clearZoomFx();
    try { S.pdf.destroy(); } catch (e) { /* bỏ qua */ }
    Object.assign(S, { pdf: null, bytes: null, name: '', page: 1, num: 0, vp: null, vidx: null, snapCache: {}, doc: new Model.RiotDoc(), undo: [], cleanAt: 0, sel: null, msel: [], zsel: [], box: null, draft: null, calPts: null, dim: null, mark: null, mv: null, ih: null, drag: null, press: null, anchor: null, focus: null, hint: null });
    S.want = (S.want || 0) + 1; S.rendered = S.want; // bỏ mọi lần vẽ lại đang chờ
    $('#fileName').textContent = 'Chưa mở file'; $('#drop').hidden = false; $('#pageWrap').hidden = true; $('#btnClose').hidden = true; $('#slotR').classList.remove('has'); $('#zoomLbl').textContent = '';
    $('#ov').innerHTML = ''; setTool('select'); refresh(); toast('Đã đóng file', 'ok');
  }
  async function openFile(file) {
    if (!file) return;
    try { await loadBytes(new Uint8Array(await file.arrayBuffer()), file.name, false); toast('Đã mở ' + file.name, 'ok'); }
    catch (e) { toast('Không mở được file: ' + (e && e.message ? e.message : e), 'err'); }
  }
  async function fitWidth(skipRender) {
    const page = await S.pdf.getPage(S.page), v = page.getViewport({ scale: 1 });
    S.zoom = Math.max(0.2, Math.min(6, ($('#stage').clientWidth - 60) / v.width)); S.recenter = true; S.focus = null; dropGesture();
    if (!skipRender) await render();
  }

  async function renderText(text, o) {
    const size = o.sizePt || 9, k = 4, c = document.createElement('canvas'), g = c.getContext('2d'), lines = String(text).split('\n');
    const font = (o.bold ? 'bold ' : '') + size * k + 'px "Segoe UI",Arial,sans-serif'; g.font = font;
    const pad = 2 * k, lh = size * k * 1.35, w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2), h = Math.ceil(lh * lines.length);
    c.width = w; c.height = h; g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round';
    lines.forEach((ln, i) => { const y = lh * (i + 0.5); if (o.halo) { g.lineWidth = k * 1.6; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(ln, pad, y); } g.fillStyle = o.color || '#000'; g.fillText(ln, pad, y); });
    // toDataURL chạy đồng bộ: toBlob có thể treo (không gọi lại) khi trình duyệt đang bận vẽ con trỏ/hiệu ứng rê chuột, làm treo lúc Lưu PDF
    const bin = atob(c.toDataURL('image/png').split(',')[1]), png = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
    return { png, wPt: w / k, hPt: h / k };
  }
  // kích thước khung chữ (đơn vị PDF) = ảnh chữ (chữ + lề 2pt hai bên) + lề khung 1pt mỗi phía: ôm sát chữ cả chiều ngang lẫn dọc; dùng chung cho màn hình và file PDF
  const BOX_M = 1;
  function boxSize(text, sizePt) {
    const g = document.createElement('canvas').getContext('2d'), k = 4, lines = String(text).split('\n'); g.font = (sizePt * k) + 'px "Segoe UI",Arial,sans-serif';
    return { w: Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) + 8) / k + 2 * BOX_M, h: Math.ceil(sizePt * k * 1.35 * lines.length) / k + 2 * BOX_M };
  }
  function download(bytes, name, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  // hộp thoại "Lưu thành…" để người dùng chọn nơi lưu; trả về false nếu bấm Hủy. Không có hộp thoại thì tải xuống như cũ.
  async function saveAs(bytes, name, type, desc, ext) {
    if (typeof window.showSaveFilePicker === 'function') {
      let h;
      try { h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept: { [type.split(';')[0]]: [ext] } }] }); }
      catch (e) { if (e && e.name === 'AbortError') return false; throw e; }
      const w = await h.createWritable(); await w.write(new Blob([bytes], { type })); await w.close(); return h.name || name;
    }
    download(bytes, name, type); return name;
  }
  // "Xuất như đang xem": bản sao PDF có lớp PDF nền mờ đúng mức thanh trượt (0% = nền trắng chỉ còn nét đo/markup); không đổi file đang mở
  // thêm trang bảng cùng kích thước và cùng chiều xoay với trang 1; trả về điểm neo (góc trên-trái theo chiều nhìn, lùi 40pt) ở toạ độ trang
  function addTablePage(d, p1) {
    const R = (((d.getPage(0).getRotation().angle % 360) + 360) % 360), pg = d.addPage([p1.width, p1.height]); if (R) pg.setRotation(PDFLib.degrees(R));
    const Wu = p1.width, Hu = p1.height, sw = R === 90 || R === 270, Hd = sw ? Wu : Hu, xd = 40, yd = Hd - 40;
    return R === 90 ? [Wu - yd, xd] : R === 180 ? [Wu - xd, Hu - yd] : R === 270 ? [yd, Hu - xd] : [xd, yd];
  }
  async function exportView() {
    if (!S.pdf) return toast('Chưa mở file PDF', 'err');
    const v = Math.max(0, Math.min(100, +$('#bgOpacity').value || 0));
    try {
      let bytes = S.bytes; const doc = Model.RiotDoc.fromJSON(JSON.parse(JSON.stringify(S.doc.toJSON())));
      if (doc.table.new) { const d = await PDFLib.PDFDocument.load(bytes), p1 = d.getPage(0).getSize(); const an = addTablePage(d, p1); bytes = await d.save(); delete doc.table.new; const np = d.getPageCount(); doc.table[np] = { page: np, x: an[0], y: an[1], all: true }; }
      const out = await W.writeRiot(PDFLib, bytes, doc, { renderText, author: 'PDF Tabulation', bgOpacity: v / 100 });
      const where = await saveAs(out, S.name.replace(/\.pdf$/i, '') + '_xem-' + v + '.pdf', 'application/pdf', 'File PDF', '.pdf');
      toast(where ? 'Đã xuất PDF như đang xem (PDF nền ' + v + '%): ' + where + ' — nên giữ file gốc để chỉnh sửa tiếp' : 'Đã hủy xuất', where ? 'ok' : '');
    } catch (e) { console.error(e); toast('Xuất thất bại: ' + (e && e.message ? e.message : e), 'err'); }
  }
  async function savePdf() {
    if (!S.pdf) return toast('Chưa mở file PDF', 'err');
    try {
      let bytes = S.bytes; const doc = Model.RiotDoc.fromJSON(JSON.parse(JSON.stringify(S.doc.toJSON()))); // ghi bằng bản sao: Hủy thì không đổi gì
      if (doc.table.new) {
        const d = await PDFLib.PDFDocument.load(bytes), p1 = d.getPage(0).getSize();
        const an = addTablePage(d, p1); bytes = await d.save();
        delete doc.table.new; const np = d.getPageCount(); doc.table[np] = { page: np, x: an[0], y: an[1], all: true };
      }
      const out = await W.writeRiot(PDFLib, bytes, doc, { renderText, author: 'PDF Tabulation' });
      const where = await saveAs(out, S.name.replace(/\.pdf$/i, '') + '_riot.pdf', 'application/pdf', 'File PDF', '.pdf');
      if (!where) return toast('Đã hủy lưu', '');
      S.doc.table = doc.table;
      await loadBytes(out, S.name, true);
      S.cleanAt = S.undo.length; toast('Đã lưu PDF: ' + where + ' (markup, số đo và bảng Zone được ghi vào file)', 'ok');
    } catch (e) { console.error(e); toast('Lưu thất bại: ' + (e && e.message ? e.message : e), 'err'); }
  }
  function exportCsv() {
    const num = (v, d) => v.toFixed(d).replace('.', ',');
    const rows = [['Loại', 'Tên', 'Chiều dài (mm)', 'Diện tích (m²)', 'Số lượng']];
    const gs = S.doc.groupSummary();
    for (const [n, t] of Object.entries(gs.groups)) rows.push(['Nhóm đo', n, num(t.lengthMm, 0), num(t.areaM2, 2), String(t.count)]);
    const wt = S.doc.wallTable();
    for (const r of wt.groups) rows.push(['Tường (dày ' + r.thickMm + ' mm, cao ' + r.heightMm + ' mm)', r.name, num(r.lengthMm, 0), num(r.areaM2, 2), String(r.count)]);
    for (const t of S.doc.openTypes().filter((x) => x.count)) rows.push([t.name + ' (' + t.code + ') ' + t.wMm + 'x' + t.hMm + ' mm', '', '', '', String(t.count)]);
    for (const r of wt.groups) { if (r.doorCount) rows.push(['Cửa đi (trừ khỏi ' + r.name + ')', r.name, '', num(-r.doorAreaM2, 2), String(r.doorCount)]); if (r.winCount) rows.push(['Cửa sổ (trừ khỏi ' + r.name + ')', r.name, '', num(-r.winAreaM2, 2), String(r.winCount)]); if (r.doorCount || r.winCount) rows.push(['Diện tích tường thực', r.name, '', num(r.netAreaM2, 2), '']); }
    if (wt.groups.length) rows.push(['Tổng tường (đã trừ cửa)', '', num(wt.totalLengthMm, 0), num(wt.totalNetAreaM2, 2), '']);
    const zt = S.doc.zoneTable();
    for (const r of zt.rows) rows.push(['Zone', r.name, '', num(r.areaM2, 2), '']);
    if (zt.rows.length) rows.push(['Tổng Zone', '', '', num(zt.total, 2), '']);
    const csv = '﻿' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    saveAs(csv, (S.name.replace(/\.pdf$/i, '') || 'km-riot') + '_thong-ke.csv', 'text/csv', 'File CSV', '.csv').catch((e) => toast('Lưu thất bại: ' + e.message, 'err'));
    if (gs.uncalibratedPages.length) toast('Trang chưa chỉnh tỉ lệ (bỏ qua khi tính): ' + gs.uncalibratedPages.join(', '), 'err');
  }

  /* ---------- hiển thị ---------- */
  function render() {
    S.want = (S.want || 0) + 1;
    if (S.task) { try { S.task.cancel(); } catch (e) { /* bỏ qua */ } }
    S.chain = (S.chain || Promise.resolve()).then(doRender, doRender); return S.chain;
  }
  // chừa lề quanh trang để kéo được mọi điểm của bản vẽ vào giữa màn hình
  function layoutPad() {
    const st = $('#stage'), w = $('#pageWrap'), cw = st.clientWidth, ch = st.clientHeight, ww = S.vp.width, wh = S.vp.height;
    w.style.margin = Math.max(18, (ch - wh) / 2) + ch * 0.45 + 'px ' + (Math.max(0, (cw - ww) / 2) + cw * 0.45) + 'px';
  }
  function centerPage() {
    const st = $('#stage'), w = $('#pageWrap'), cw = st.clientWidth, ch = st.clientHeight, ww = S.vp.width, wh = S.vp.height;
    st.scrollLeft = w.offsetLeft - (cw - ww) / 2; st.scrollTop = w.offsetTop - Math.max(18, (ch - wh) / 2);
  }
  // Thu/phóng (con lăn và nút +/-): phóng tức thì bằng CSS (translate + scale, gốc 0 0) quanh con trỏ.
  // Hiệu ứng CSS được GIỮ NGUYÊN tới khi bản vẽ mới ở độ phân giải mới vẽ xong và hoán đổi cùng lúc,
  // nên trang không bao giờ nhảy lùi về cỡ cũ; chỉ vẽ lại PDF một lần khi ngừng thao tác ~120ms.
  const gestureOn = () => !!(S.zg && S.zg.timer);
  function dropGesture() { if (S.zg) { clearTimeout(S.zg.timer); S.zg.timer = 0; } }
  function clearZoomFx() { if (S.zg) clearTimeout(S.zg.timer); S.zg = null; const w = $('#pageWrap'); w.style.transform = ''; w.style.transformOrigin = ''; }
  function wheelZoom(f, cx, cy) {
    if (!S.vp) return;
    const w = $('#pageWrap'), g = S.zg || (S.zg = { k: 1, tx: 0, ty: 0, z0: S.vp.scale, z: S.vp.scale, timer: 0, focus: null });
    const nz = Math.max(0.1, Math.min(12, g.z * f)); if (nz === g.z) return;
    const wr = w.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect();
    const W0x = wr.left - g.tx, W0y = wr.top - g.ty;                 // góc trái-trên khi chưa biến đổi
    const px = (cx - wr.left) / g.k, py = (cy - wr.top) / g.k;        // điểm dưới con trỏ, toạ độ cục bộ của canvas hiện tại
    const r = nz / g.z;
    g.tx = (cx - W0x) * (1 - r) + r * g.tx; g.ty = (cy - W0y) * (1 - r) + r * g.ty; g.k *= r; g.z = nz;
    g.focus = { ux: px / g.z0, uy: py / g.z0, tx: cx - sr.left, ty: cy - sr.top };
    w.style.transformOrigin = '0 0'; w.style.transform = 'translate(' + g.tx + 'px,' + g.ty + 'px) scale(' + g.k + ')';
    $('#zoomLbl').textContent = Math.round(nz * 100) + '%'; clearTimeout(g.timer); g.timer = setTimeout(commitZoom, 120);
  }
  function commitZoom() {
    const g = S.zg; if (!g) return; clearTimeout(g.timer); g.timer = 0;
    if (!S.vp || g.z === S.vp.scale) { clearZoomFx(); return; }
    S.focus = g.focus; S.zoom = g.z; render();
  }
  function zoomAt(f, cx, cy) {
    if (!S.vp) return;
    const st = $('#stage'), sr = st.getBoundingClientRect();
    if (cx == null) { cx = sr.left + st.clientWidth / 2; cy = sr.top + st.clientHeight / 2; }
    wheelZoom(f, cx, cy);
  }
  async function doRender() {
    if (!S.pdf || (S.rendered || 0) >= S.want) return;
    if (gestureOn()) return; // đang lăn chuột: bản vẽ mới sẽ chạy khi dừng
    const target = S.want, page = await S.pdf.getPage(S.page), vp = page.getViewport({ scale: S.zoom });
    // độ phân giải canvas = màn hình, nhưng không vượt giới hạn trình duyệt (khổ lớn + zoom cao): vượt thì hạ xuống thay vì trắng/giật
    let dpr = window.devicePixelRatio || 1; const side = Math.max(vp.width, vp.height), area = vp.width * vp.height;
    if (side * dpr > 16000) dpr = 16000 / side; if (area * dpr * dpr > 4e7) dpr = Math.sqrt(4e7 / area);
    const oc = document.createElement('canvas'); oc.width = Math.max(1, Math.floor(vp.width * dpr)); oc.height = Math.max(1, Math.floor(vp.height * dpr));
    const ctx = oc.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, oc.width, oc.height);
    // annotation đã ghi do KM riot vẽ lại bằng lớp phủ nên tắt annotation của pdf.js để khỏi chồng 2 lần
    S.task = page.render({ canvasContext: ctx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null, annotationMode: 0 });
    try { await S.task.promise; } catch (e) { if (e && e.name === 'RenderingCancelledException') return; console.error(e); }
    if (gestureOn()) return;
    // hoán đổi một lần để không bị nháy trắng khi thu/phóng liên tục
    const cv = $('#cv'), ov = $('#ov'), st = $('#stage'), w = $('#pageWrap');
    cv.width = oc.width; cv.height = oc.height; cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px'; w.style.width = vp.width + 'px'; w.style.height = vp.height + 'px'; /* khung giấy phải có đúng cỡ trang để nền trắng phía dưới phủ kín */ cv.getContext('2d').drawImage(oc, 0, 0);
    ov.setAttribute('width', vp.width); ov.setAttribute('height', vp.height); ov.style.width = vp.width + 'px'; ov.style.height = vp.height + 'px';
    clearZoomFx(); S.vp = vp; S.rendered = target; layoutPad();
    if (S.focus) {
      const f = S.focus; S.focus = null, S.recenter = false;
      const wr = w.getBoundingClientRect(), sr = st.getBoundingClientRect();
      st.scrollLeft = f.ux * vp.scale + (wr.left - sr.left + st.scrollLeft) - f.tx; st.scrollTop = f.uy * vp.scale + (wr.top - sr.top + st.scrollTop) - f.ty;
    } else if (S.recenter) { S.recenter = false; centerPage(); }
    $('#zoomLbl').textContent = Math.round(S.zoom * 100) + '%'; drawOverlay();
    loadSnapIndex(page);
  }
  async function loadSnapIndex(page) {
    const n = S.page; S.vidx = S.snapCache && S.snapCache[n] || null; if (S.vidx || !S.pdf) return;
    try {
      const ol = await page.getOperatorList(), segs = Vs.segmentsFromOps(pdfjsLib.OPS, ol.fnArray, ol.argsArray);
      S.snapCache = S.snapCache || {}; S.snapCache[n] = Vs.buildIndex(segs); if (S.page === n) S.vidx = S.snapCache[n];
    } catch (e) { console.warn('Không đọc được nét vector để bắt điểm', e); }
  }
  function refresh() { updatePanels(); drawOverlay(); updateStatus(); }

  const pathD = (P) => W.points(P, 48).map((p, i) => { const s = toScr(p); return (i ? 'L' : 'M') + s[0].toFixed(1) + ' ' + s[1].toFixed(1); }).join(' ') + (P.closed ? ' Z' : '');
  const holesD = (outer, holes) => [outer].concat(holes || []).map((P) => pathD(P)).join(' ');

  // dy: dịch theo MÀN HÌNH (px) để 2 dòng luôn tách nhau đúng cả khi trang PDF bị xoay; angleDeg 'up' = chữ nằm ngang theo chiều nhìn
  function label(g, text, p, angleDeg, px, color, bold, dy) {
    const R = (S.vp && S.vp.rotation || 0) % 360;
    if (angleDeg === 'up' || angleDeg === 0) angleDeg = 0; else if (R) { let d = ((angleDeg - R) % 360 + 360) % 360; if (d > 180) d -= 360; if (d > 90) d -= 180; if (d <= -90) d += 180; angleDeg = d; }
    const s = toScr(p); if (dy) s[1] += dy; const t = el('text', { x: s[0], y: s[1], 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': px, fill: color, 'font-weight': bold ? 700 : 400, transform: `rotate(${-angleDeg} ${s[0]} ${s[1]})` }, g);
    t.textContent = text;
  }
  // thước kích thước: đường gióng, đường kích thước, tích nghiêng 2 đầu và số mm
  function drawDim(g, it, cal, preview) {
    const gm = Dm.geometry(it.a, it.b, it.off || 0), col = it.color || '#185FA5', sc = (q) => toScr(q), seg = (q, extra) => { const a = sc(q[0]), b = sc(q[1]); return el('path', Object.assign({ d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, stroke: col, 'stroke-width': preview ? 1 : 1.4, 'stroke-linecap': 'round' }, extra || {}), g); };
    seg([gm.p1, gm.p2]); gm.ext.forEach((e) => seg(e, { 'stroke-width': 0.9 })); gm.ticks.forEach((t) => seg(t, { 'stroke-width': 2, 'data-dim': 'tick' }));
    if (!preview) { const a = sc(gm.p1), b = sc(gm.p2); el('path', { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, 'stroke-width': 12, class: 'hit' }, g); gm.ext.forEach((e) => { const x = sc(e[0]), y = sc(e[1]); el('path', { d: `M${x[0]} ${x[1]}L${y[0]} ${y[1]}`, 'stroke-width': 10, class: 'hit' }, g); }); }
    if (cal && it.showLabels !== false) label(g, Lab.formatLengthMm(Cal.toMm(cal, gm.len)), gm.text, gm.angleDeg, 10 * S.zoom, col, true);
  }
  // tường: nét dày đúng độ dày thật của nhóm (bán trong suốt) + đường tim; ghi chiều dài từng đoạn
  // điểm gần nhất trên đường tim các nét tường (hoặc chỉ tường hostId): {d, q, ang, it}
  function wallNearest(p, tol, hostId) {
    let best = null;
    for (const it of S.doc.items(S.page)) {
      if (it.type !== 'measure' || it.kind !== 'wall' || (hostId && it.id !== hostId)) continue;
      const pts = W.points(it.path, 48); let cum = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, sl = Math.sqrt(L2); if (!L2) continue;
        const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q = [a[0] + u * dx, a[1] + u * dy], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d <= tol && (!best || d < best.d)) best = { d, q, ang: Math.atan2(dy, dx), it, s: cum + u * sl, pts };
        cum += sl;
      }
      if (best && best.it === it) best.L = cum;
    }
    return best;
  }
  // điểm trên đường tim tại độ dài s (từ đầu nét tường)
  function pointAtLen(pts, s) {
    let cum = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], sl = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!sl) continue;
      if (s <= cum + sl || i === pts.length - 2) { const u = Math.max(0, Math.min(1, (s - cum) / sl)); return { q: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
      cum += sl;
    }
    return null;
  }
  // khóa cửa trong biên tường: tâm cách hai đầu tường ít nhất nửa chiều rộng cửa
  function clampOnWall(b, wMm, mpu) {
    const hw = wMm / 2 / (mpu || 1), L = b.L || 0, sc = L <= 2 * hw ? L / 2 : Math.max(hw, Math.min(L - hw, b.s)), r = pointAtLen(b.pts, sc);
    return r ? { ...b, q: r.q, ang: r.ang, s: sc } : b;
  }
  // cửa dính vào tường: giữ khoảng cách (dọc tường) tính từ đầu tường, nên tường dời / kéo đỉnh / sửa điểm thì cửa đi theo
  function syncOpenings() {
    S.doc.refreshOpenings();
    for (const it of S.doc.items(S.page)) {
      if (it.type !== 'measure' || it.kind !== 'opening') continue;
      const host = S.doc.findItem(it.host); if (!host || !host.path) continue;
      const pts = W.points(host.path, 48); let L = 0; for (let i = 0; i + 1 < pts.length; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (it.sd == null) { const b = wallNearest(it.pos, Infinity, host.id); if (!b) continue; it.sd = b.s; }
      const hw = it.wMm / 2 / (it.mpu || 1), sc = L <= 2 * hw ? L / 2 : Math.max(hw, Math.min(L - hw, it.sd)), r = pointAtLen(pts, sc); if (!r) continue;
      it.pos = r.q; it.ang = r.ang; S.doc.rebuildOpening(it);
    }
  }
  function snapOpening(it, p, tol) { // đặt lại pos/ang của cửa theo tường chủ, trong biên tường
    const host = S.doc.findItem(it.host); if (!host) return false; const b0 = wallNearest(p, tol == null ? Infinity : tol, host.id); if (!b0) return false;
    const b = clampOnWall(b0, it.wMm, it.mpu); it.pos = b.q; it.ang = b.ang; it.sd = b.s; S.doc.rebuildOpening(it); return true;
  }
  // gắn cửa như một block: rộng đúng bằng kích thước nhập, nằm trên tường, che đoạn tường tương ứng; kéo trượt dọc tường được
  function placeOpening(t, p) {
    const cal = pageCal(); if (!cal) return toast('Chưa set tỉ lệ trang nên chưa gắn cửa được', 'err');
    const best = wallNearest(p, 16 / S.vp.scale); if (!best) return toast('Bấm vào nét tường để gắn cửa', 'err');
    const og = curOpenGroup(t), bc = clampOnWall(best, og.wMm, cal.mmPerUnit);
    mutate(() => { const o = S.doc.addItem(S.page, { type: 'measure', kind: 'opening', otype: og.otype, ogrp: og.id, wall: best.it.wall, host: best.it.id, pos: bc.q, ang: bc.ang, sd: bc.s, wMm: og.wMm, hMm: og.hMm, mpu: cal.mmPerUnit, color: og.otype === 'window' ? '#2aa1d8' : '#e08a1e' }); S.doc.rebuildOpening(o); });
  }
  function drawOpening(g, it, ghost) {
    if (!it.path) return; const col = it.color || '#e08a1e', on = !ghost && (S.msel.includes(it.id) || (S.sel && S.sel.kind === 'item' && S.sel.id === it.id));
    const q = it.path.segments.map((sg) => toScr(sg.a)), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ml = mid(q[0], q[3]), mr = mid(q[1], q[2]);
    const poly = 'M' + q.map((v) => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L') + 'Z', o = ghost ? { opacity: 0.6, style: 'pointer-events:none' } : {};
    // lớp che đoạn tường phía dưới + tô màu loại cửa
    el('path', { d: poly, fill: '#fff', 'fill-opacity': 0.96, stroke: 'none', ...o }, g);
    el('path', { d: poly, stroke: col, 'stroke-width': on ? 2.6 : 1.6, fill: col, 'fill-opacity': 0.22, class: ghost ? '' : 'hitf', ...o }, g);
    const ln = (a, b, w) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: col, 'stroke-width': w || 1.2, style: 'pointer-events:none' }, g);
    if (it.otype === 'window') { ln(ml, mr, 1.4); const l = (f) => [q[0][0] + (q[3][0] - q[0][0]) * f, q[0][1] + (q[3][1] - q[0][1]) * f], r = (f) => [q[1][0] + (q[2][0] - q[1][0]) * f, q[1][1] + (q[2][1] - q[1][1]) * f]; ln(l(0.3), r(0.3), 0.9); ln(l(0.7), r(0.7), 0.9); }
    else { // cửa đi: bản lề ở đầu trái, cánh vuông góc, cung mở 90°
      const vx = mr[0] - ml[0], vy = mr[1] - ml[1], L = Math.hypot(vx, vy) || 1, nx = -vy / L, ny = vx / L, tip = [ml[0] + nx * L, ml[1] + ny * L], cr = (tip[0] - ml[0]) * (mr[1] - ml[1]) - (tip[1] - ml[1]) * (mr[0] - ml[0]);
      ln(ml, tip, 1.5); el('path', { d: `M${tip[0].toFixed(1)} ${tip[1].toFixed(1)}A${L.toFixed(1)} ${L.toFixed(1)} 0 0 ${cr > 0 ? 1 : 0} ${mr[0].toFixed(1)} ${mr[1].toFixed(1)}`, stroke: col, 'stroke-width': 0.9, 'stroke-dasharray': '3 2', fill: 'none', style: 'pointer-events:none;fill:none' }, g);
    }
    const c = toScr(it.pos), px = 7 * S.zoom, t = el('text', { x: c[0], y: c[1] - 9 * S.zoom, 'text-anchor': 'middle', 'font-size': px, 'font-weight': 700, fill: col, style: 'stroke:#000;stroke-width:2.5px;paint-order:stroke;pointer-events:none' }, g);
    const ot = ghost ? null : S.doc.openType(it); t.textContent = ot ? ot.code : (it.otype === 'window' ? 'CS' : 'CĐ') + ' ' + it.wMm + '×' + it.hMm;
  }
  function drawWall(g, it, cal) {
    const wg = S.doc.wallGroup(it.wall), col = (wg && wg.color) || it.color || '#8e5a2b';
    if (wg && cal) el('path', { d: pathD(it.path), stroke: col, 'stroke-width': Math.max(3, wg.thickMm / cal.mmPerUnit * S.vp.scale), fill: 'none', opacity: Math.max(0, Math.min(100, S.doc.wallOpacity == null ? 60 : S.doc.wallOpacity)) / 100, 'stroke-linejoin': 'miter', 'stroke-linecap': 'butt', style: 'pointer-events:none' }, g);
    drawPathItem(g, it.path, col, false, cal, it.showLabels, false, 1.6);
  }
  function drawPathItem(g, P, color, fill, cal, showLabels, area, lw) {
    el('path', { d: pathD(P), stroke: color, 'stroke-width': lw || 2, fill: fill ? color : 'none', 'fill-opacity': fill ? 0.15 : 0, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    el('path', { d: pathD(P), 'stroke-width': 12, class: area ? 'hit hitf' : 'hit' }, g);
    if (cal && showLabels !== false) {
      const px = 8 * S.zoom;
      for (const l of Lab.edgeLabels(P, cal)) label(g, l.text, [l.x, l.y], l.angleDeg, px, color);
      if (area) { const l = Lab.areaLabel(P, cal); label(g, l.text, [l.x, l.y], 0, px * 1.15, color, true); }
    }
  }
  function drawMarkup(g, it) {
    const c = it.color || '#ff0000', w = Math.max(1, (it.width || 1.5) * S.zoom), fa = Math.max(0, Math.min(1, Number(it.fill) || 0)), FILL = fa > 0 ? { fill: c, 'fill-opacity': fa, class: 'hitf' } : {}; // độ tô 0–100%
    const R = it.rect && [Math.min(it.rect[0], it.rect[2]), Math.min(it.rect[1], it.rect[3]), Math.max(it.rect[0], it.rect[2]), Math.max(it.rect[1], it.rect[3])];
    const box = R && (() => { const a = toScr([R[0], R[3]]), b = toScr([R[2], R[1]]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; })();
    const hit = (d) => el('path', { d, 'stroke-width': 12, class: 'hit' }, g);
    switch (it.tool) {
      case 'rect': { el('rect', { x: box[0], y: box[1], width: box[2], height: box[3], stroke: c, 'stroke-width': w, ...FILL }, g); hit(`M${box[0]} ${box[1]}h${box[2]}v${box[3]}h${-box[2]}z`); break; }
      case 'ellipse': { el('ellipse', { cx: box[0] + box[2] / 2, cy: box[1] + box[3] / 2, rx: box[2] / 2, ry: box[3] / 2, stroke: c, 'stroke-width': w, ...FILL }, g); hit(`M${box[0]} ${box[1]}h${box[2]}v${box[3]}h${-box[2]}z`); break; }
      case 'cloud': {
        const pts = [[box[0], box[1]], [box[0] + box[2], box[1]], [box[0] + box[2], box[1] + box[3]], [box[0], box[1] + box[3]]]; let d = `M${pts[0][0]} ${pts[0][1]}`;
        for (let i = 0; i < 4; i++) {
          const a = pts[i], b = pts[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(L / (14 * S.zoom))), nx = (it.inv ? -dy : dy) / L, ny = (it.inv ? dx : -dx) / L, h = (L / n) * 0.5; /* mặc định phình ra ngoài; it.inv (giữ Ctrl khi vẽ) = lõm vào trong */
          for (let j = 0; j < n; j++) { const p = [a[0] + dx * j / n, a[1] + dy * j / n], q = [a[0] + dx * (j + 1) / n, a[1] + dy * (j + 1) / n]; d += `C${p[0] + nx * h} ${p[1] + ny * h} ${q[0] + nx * h} ${q[1] + ny * h} ${q[0]} ${q[1]}`; }
        }
        el('path', { d: d + 'Z', stroke: c, 'stroke-width': w, ...FILL }, g); hit(d + 'Z'); break;
      }
      case 'arrow': {
        const a = toScr(it.a), b = toScr(it.b), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = (8 + 3 * (it.width || 1.5)) * S.zoom, sp = Math.PI / 7;
        const d = `M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${b[0] - hl * Math.cos(ang - sp)} ${b[1] - hl * Math.sin(ang - sp)}L${b[0]} ${b[1]}L${b[0] - hl * Math.cos(ang + sp)} ${b[1] - hl * Math.sin(ang + sp)}`;
        el('path', { d, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }, g); hit(d); break;
      }
      case 'textbox': case 'callout': {
        if (it.stage === 1) { const a = toScr(it.a), b = toScr(it.b); el('path', { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, stroke: c, 'stroke-width': w, 'stroke-dasharray': '5 3' }, g); break; } // callout: đang chọn điểm gãy
        if (!it.pos) { if (box) el('rect', { x: box[0], y: box[1], width: box[2], height: box[3], stroke: c, 'stroke-width': w, 'stroke-dasharray': '5 3', fill: 'rgba(255,255,255,.6)' }, g); break; } // Textbox: xem trước khung đang vạch
        const sz = it.sizePt || 11, z = S.zoom, p0 = toScr(it.pos), bw = it.w * z, bh = it.h * z, lines = String(it.text || '').split('\n');
        const L = it.tool === 'callout' ? Shp.calloutLeader(it) : null;
        if (L) {
          const sp = L.map(toScr), a = sp[sp.length - 1], pv = sp[sp.length - 2], ang = Math.atan2(a[1] - pv[1], a[0] - pv[0]), hl = (8 + 3 * (it.width || 1.5)) * z, sa = Math.PI / 7;
          const d = sp.map((q, k) => (k ? 'L' : 'M') + q[0] + ' ' + q[1]).join('') + `M${a[0] - hl * Math.cos(ang - sa)} ${a[1] - hl * Math.sin(ang - sa)}L${a[0]} ${a[1]}L${a[0] - hl * Math.cos(ang + sa)} ${a[1] - hl * Math.sin(ang + sa)}`;
          el('path', { d, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); hit(d);
        }
        el('rect', { x: p0[0], y: p0[1], width: bw, height: bh, fill: '#fff', stroke: c, 'stroke-width': w, class: 'hitf' }, g);
        lines.forEach((ln, i) => { const t = el('text', { x: p0[0] + (BOX_M + 2) * z, y: p0[1] + (BOX_M + (i + 0.5) * sz * 1.35) * z, 'dominant-baseline': 'central', 'font-size': sz * z, fill: c, style: 'pointer-events:none;stroke:none' }, g); t.textContent = ln; });
        break;
      }
      case 'highlight': { el('rect', { x: box[0], y: box[1], width: box[2], height: box[3], fill: c, 'fill-opacity': 0.4, class: 'hitf' }, g); break; }
      case 'ink': { const d = it.points.map((p, i) => { const s = toScr(p); return (i ? 'L' : 'M') + s[0] + ' ' + s[1]; }).join(''); el('path', { d, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); hit(d); break; }
      case 'text': { const s = toScr(it.pos), sz = (it.sizePt || 11) * S.zoom; String(it.text || '').split('\n').forEach((ln, k) => { const t = el('text', { x: s[0] + 2 * S.zoom, y: s[1] + k * sz * 1.35, 'dominant-baseline': 'hanging', 'font-size': sz, fill: c, class: 'hitf', style: 'pointer-events:all;stroke:none' }, g); t.textContent = ln; }); break; }
      default: break;
    }
  }
  // bảng thống kê trên màn hình, giống bảng ghi vào PDF: 2 cột, dòng tô cùng màu, nền trắng đặc che nét bản vẽ
  function drawStatTable(root, kind, pos, headers, rows, totalText, spec) {
    const z = S.zoom, cols = (spec && spec.cols) || [110, 100], alg = (spec && spec.align) || ['l', 'r'], Wd = cols.reduce((a, b) => a + b, 0) * z, rh = 18 * z, hh = 20 * z, x0 = toScr([pos.x, pos.y]), g = el('g', { 'data-kind': kind }, root), hasTot = totalText != null;
    let y = x0[1];
    const tx = (str, col, yy, h, bold, right) => { const cx = x0[0] + cols.slice(0, col).reduce((a, b) => a + b, 0) * z; const t = el('text', { x: right ? cx + cols[col] * z - 5 * z : cx + 5 * z, y: yy + h / 2, 'dominant-baseline': 'central', 'text-anchor': right ? 'end' : 'start', 'font-size': 9 * z, 'font-weight': bold ? 700 : 400, fill: '#000', style: 'pointer-events:none;stroke:none' }, g); t.textContent = str; };
    el('rect', { x: x0[0], y, width: Wd, height: hh + rh * (rows.length + (hasTot ? 1 : 0)), fill: '#fff', stroke: '#8c8c8c', 'stroke-width': 0.6, class: 'hitf' }, g);
    headers.forEach((h, c) => tx(h, c, y, hh, true, alg[c] === 'r')); y += hh;
    for (const r of rows) { el('rect', { x: x0[0], y, width: Wd, height: rh, fill: r.color || 'none', 'fill-opacity': r.header ? 0.6 : 0.35, stroke: '#8c8c8c', 'stroke-width': 0.6, style: 'pointer-events:none' }, g); const cs = r.cells || [r.name, r.value]; cs.forEach((c, k) => tx(c, k, y, rh, !!r.header, alg[k] === 'r')); y += rh; }
    if (hasTot) { el('rect', { x: x0[0], y, width: Wd, height: rh, fill: 'none', stroke: '#8c8c8c', 'stroke-width': 0.6, style: 'pointer-events:none' }, g); const tc = Array.isArray(totalText) ? totalText : ['Tổng', totalText]; tc.forEach((c, k) => { if (c !== '') tx(c, k, y, rh, true, alg[k] === 'r'); }); }
    for (let c = 1, cx = 0; c < cols.length; c++) { cx += cols[c - 1]; el('line', { x1: x0[0] + cx * z, y1: x0[1], x2: x0[0] + cx * z, y2: y + (hasTot ? rh : 0), stroke: '#8c8c8c', 'stroke-width': 0.6, style: 'pointer-events:none' }, g); }
  }
  function drawTable(root) {
    const tab = S.doc.table[S.page];
    if (tab) { const zt = S.doc.zoneTable(tab.all ? null : S.page); if (zt.rows.length) { const o = S.doc.tblOpt; drawStatTable(root, 'table', tab, ['Zone', o.area ? 'Diện tích (m²)' : o.points ? 'Chiều dài (m)' : ''], Model.zoneFlat(zt, (v) => fmtM2(v).replace(' m²', ''), (m) => fmtM(m * 1000), o), o.area && o.total ? fmtM2(zt.total).replace(' m²', '') : null); } }
    const lt = S.doc.ltable[S.page];
    if (lt) { const t = S.doc.lineTable(lt.all ? null : S.page); drawStatTable(root, 'ltable', lt, ['Đường line', 'Chiều dài (m)'], t.rows.length ? t.flat.map((r) => ({ header: r.header, name: r.name, color: r.color, value: fmtM(r.mm).replace(' m', '') })) : [{ name: '(chưa có đường line nào)', color: '#9aa0a6', value: '0,00' }], fmtM(t.totalMm).replace(' m', '')); }
    const wtb = S.doc.wtable[S.page];
    if (wtb) { const sp = Model.wallSpec(S.doc.wallTable(wtb.all ? null : S.page), (v) => v.toFixed(2).replace('.', ',')); drawStatTable(root, 'wtable', wtb, sp.headers, sp.rows.length ? sp.rows : [{ cells: ['(chưa có tường nào)', '', '', '', ''] }], sp.total, sp); }
    const otb = S.doc.otable[S.page];
    if (otb) { const sp = Model.openSpec(S.doc.openTypes(otb.all ? null : S.page)); drawStatTable(root, 'otable', otb, sp.headers, sp.rows.length ? sp.rows : [{ cells: ['', '(chưa có cửa nào)', '', ''] }], sp.total, sp); }
    const pt = S.doc.ptable[S.page];
    if (pt) { const t = S.doc.pointTable(pt.all ? null : S.page); drawStatTable(root, 'ptable', pt, ['Nhóm điểm', 'Số lượng'], t.rows.length ? t.flat.map((r) => ({ header: r.header, name: r.name, color: r.color, value: String(r.count) })) : [{ name: '(chưa có điểm nào)', color: '#9aa0a6', value: '0' }], String(t.total)); }
  }

  function drawOverlay() {
    const ov = $('#ov'); ov.innerHTML = ''; if (!S.vp) return;
    ov.setAttribute('class', S.tool === 'select' ? '' : 'drawing' + (pickIdle() ? ' pick' : '')); // pick: công cụ vẽ đang rảnh nên bấm vào đối tượng có sẵn là chọn nó
    const cal = pageCal(), root = el('g', {}, ov);
    for (const z of S.doc.zones.zones) {
      if (z.page !== S.page) continue;
      const g = el('g', { 'data-kind': 'zone', 'data-id': z.id }, root);
      el('path', { d: holesD(z.outer, z.holes), fill: z.color, 'fill-opacity': 0.35, 'fill-rule': 'evenodd', stroke: z.color, 'stroke-width': 1.6, class: 'hitf' }, g);
      if (cal) {
        const px = 8 * S.zoom, a = Shp.labelAnchor(z.outer);
        for (const l of Lab.edgeLabels(z.outer, cal)) label(g, l.text, [l.x, l.y], l.angleDeg, px, '#222');
        label(g, z.name, a, 0, 9 * S.zoom, '#000', true, -7.5 * S.zoom);
        label(g, fmtM2(Cal.toM2(cal, Shp.regionArea(z.outer, z.holes))), a, 0, 9 * S.zoom, '#000', true, 7.5 * S.zoom);
      } else label(g, z.name, Shp.labelAnchor(z.outer), 0, 9 * S.zoom, '#000', true);
      for (const pt of S.doc.zonePoints(z).points) { // điểm đánh số 1, 2, 3… (viền ngoài rồi tới các lỗ) để gọi cạnh "điểm 1–2"
        const q = toScr(pt.p), r = (pt.n > 9 ? 8 : 7) * Math.max(0.8, Math.min(S.zoom, 1.6)), c = el('g', { style: 'pointer-events:none', class: 'zpt' }, g);
        el('circle', { cx: q[0], cy: q[1], r, fill: '#fff', stroke: z.color, 'stroke-width': 1.4 }, c);
        const t = el('text', { x: q[0], y: q[1], 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': r * 1.15, 'font-weight': 700, fill: '#000', style: 'stroke:none' }, c); t.textContent = String(pt.n);
      }
    }
    const ops = []; // cửa vẽ sau cùng để nằm trên tường và che đoạn tường tương ứng
    for (const it of S.doc.items(S.page)) {
      if (it.type === 'measure' && it.kind === 'opening') { ops.push(it); continue; }
      const g = el('g', { 'data-kind': 'item', 'data-id': it.id }, root);
      if (it.type === 'measure') {
        if (it.kind === 'count') {
          const s = toScr(it.pos), on = S.msel.includes(it.id) || (S.sel && S.sel.kind === 'item' && S.sel.id === it.id), pr = Math.max(0.8, 5 * S.vp.scale), hr = Math.max(7, pr + 4); // bán kính 5 đơn vị PDF: phóng/thu theo bản vẽ, đúng như khi ghi vào PDF
          el('circle', { cx: s[0], cy: s[1], r: hr, fill: 'transparent', class: 'hitf' }, g);
          el('circle', { cx: s[0], cy: s[1], r: pr, fill: it.color, stroke: '#fff', 'stroke-width': Math.max(0.5, Math.min(1.2, pr * 0.24)), 'data-pt': it.id, style: 'pointer-events:none' }, g);
          if (on) el('circle', { cx: s[0], cy: s[1], r: hr + 2, fill: 'none', stroke: '#1f6fff', 'stroke-width': 1.6, 'stroke-dasharray': '3 2', class: 'selbox', style: 'pointer-events:none' }, g);
        }
        else if (it.kind === 'dim') drawDim(g, it, cal);
        else if (it.kind === 'wall') drawWall(g, it, cal);
        else drawPathItem(g, it.path, it.color, it.kind === 'area', cal, it.showLabels, it.kind === 'area');
      } else drawMarkup(g, it);
    }
    drawTable(root);
    // chọn + tay cầm
    const sel = selTarget(), selOp = S.sel && S.sel.kind === 'item' ? S.doc.findItem(S.sel.id) : null;
    if (selOp && selOp.kind === 'opening' && selOp.path) { // cửa: chỉ viền chọn đúng khối cửa (bằng độ dày tường), không tay cầm góc
      el('path', { d: pathD(selOp.path), stroke: '#1f6fff', 'stroke-width': 1.2, 'stroke-dasharray': '4 3', fill: 'none', class: 'selbox', style: 'pointer-events:none;fill:none' }, root);
    } else if (sel && sel.path) {
      el('path', { d: pathD(sel.path), stroke: '#1f6fff', 'stroke-width': 1, 'stroke-dasharray': '5 4', fill: 'none', class: 'selbox', style: 'pointer-events:none' }, root);
      if (S.tool === 'select') handles(root, sel.path);
    } else if (S.sel) {
      // đối tượng không có đường bao riêng (hình markup, chữ, điểm đếm, bảng): khung chọn theo kích thước thực của nó
      const gg = Array.from(root.querySelectorAll('g[data-kind]')).find((x) => isTbl(S.sel.kind) ? x.dataset.kind === S.sel.kind : x.dataset.kind === S.sel.kind && +x.dataset.id === S.sel.id);
      let bb = null; try { bb = gg && gg.getBBox(); } catch (x) { bb = null; }
      if (bb) el('rect', { x: bb.x - 3, y: bb.y - 3, width: bb.width + 6, height: bb.height + 6, stroke: '#1f6fff', 'stroke-dasharray': '5 4', fill: 'none', class: 'selbox', style: 'pointer-events:none' }, root);
      if (S.tool === 'select') itemHandles(root);
    }
    { const cs = curSet(); if (cs.length > 1) for (const k of cs) { if (k.kind === 'item' && (S.doc.findItem(k.id) || {}).kind === 'count') continue; const bb = groupBox(k.kind, k.id); if (bb) el('rect', { x: bb.x - 3, y: bb.y - 3, width: bb.width + 6, height: bb.height + 6, stroke: '#1f6fff', 'stroke-dasharray': '5 4', fill: 'none', class: 'selbox', style: 'pointer-events:none' }, root); } }
    if (S.box) { const a = toScr(S.box.a), b = toScr(S.box.b); el('rect', { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), height: Math.abs(b[1] - a[1]), fill: b[0] < a[0] ? 'rgba(46,160,67,.12)' : 'rgba(31,111,255,.10)', stroke: b[0] < a[0] ? '#2ea043' : '#1f6fff', 'stroke-width': 1, 'stroke-dasharray': b[0] < a[0] ? '4 3' : 'none', style: 'pointer-events:none' }, root); }
    // cửa vẽ sau cùng (trên cả tay cầm của tường) để luôn bấm chọn / kéo được cửa nằm trên tường đang chọn
    syncOpenings();
    for (const it of ops) S.doc.rebuildOpening(it); // luôn khớp độ dày tường và tỉ lệ hiện tại
    for (const it of ops) drawOpening(el('g', { 'data-kind': 'item', 'data-id': it.id }, root), it);
    if (S.tool === 'opening' && S.cursor && cal) { // bản xem trước: block cửa bám theo tường gần con trỏ
      const b = wallNearest(S.cursor, 16 / S.vp.scale), ot = S.opType || 'door', df = curOpenGroup(ot);
      if (b) { const bc = clampOnWall(b, df.wMm, cal.mmPerUnit), gh = { pos: bc.q, ang: bc.ang, wall: b.it.wall, wMm: df.wMm, hMm: df.hMm, mpu: cal.mmPerUnit, otype: ot, color: ot === 'window' ? '#2aa1d8' : '#e08a1e' }; S.doc.rebuildOpening(gh); drawOpening(el('g', {}, root), gh, true); }
    }
    drawDraft(root);
  }
  function selTarget() {
    if (!S.sel) return null;
    if (S.sel.kind === 'zone') { const z = S.doc.zones.zones.find((x) => x.id === S.sel.id); return z ? { path: z.outer } : null; }
    if (isTbl(S.sel.kind)) return null;
    const it = S.doc.findItem(S.sel.id); if (!it) return null;
    if (it.kind === 'opening') return null; // cửa là block khóa cạnh: không có tay cầm góc, chỉ trượt dọc tường; đổi rộng/cao ở panel
    return it.path ? { path: it.path } : null;
  }
  /* ---------- sửa đối tượng đã đặt: tay cầm đổi kích thước / đầu mút, kéo để di chuyển ---------- */
  const RECT_TOOLS = ['rect', 'ellipse', 'cloud', 'highlight'], CORNERS = [[0, 3], [2, 3], [2, 1], [0, 1]];
  function normRect(it) { const r = it.rect; it.rect = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]; }
  function itemHandles(root) {
    if (S.sel.kind !== 'item') return;
    const it = S.doc.findItem(S.sel.id); if (!it) return;
    if (it.kind === 'dim') { const gm = Dm.geometry(it.a, it.b, it.off || 0), mk2 = (pt, key) => { const q = toScr(pt), h = el('circle', { cx: q[0], cy: q[1], r: 5, class: 'h', 'data-sel': key }, root); h.addEventListener('pointerdown', (e) => startItemHandle(e, it, key)); }; mk2(it.a, 'a'); mk2(it.b, 'b'); mk2(gm.mid, 'off'); return; }
    if (it.type !== 'markup') return;
    const mk = (pt, key) => { const q = toScr(pt), h = el('circle', { cx: q[0], cy: q[1], r: 5, class: 'h', 'data-sel': key }, root); h.addEventListener('pointerdown', (e) => startItemHandle(e, it, key)); if (/^[rc]\d$/.test(key)) h.style.cursor = +key[1] % 2 ? 'nesw-resize' : 'nwse-resize'; /* góc TL/BR: mũi tên chéo ↘, góc TR/BL: ↗ */ };
    if (RECT_TOOLS.includes(it.tool) && it.rect) { normRect(it); CORNERS.forEach((c, i) => mk([it.rect[c[0]], it.rect[c[1]]], 'c' + i)); }
    else if (it.tool === 'arrow') { mk(it.a, 'a'); mk(it.b, 'b'); }
    else if (it.tool === 'textbox') boxCorners(it).forEach((c, i) => mk(c, 'r' + i));
    else if (it.tool === 'callout' && it.a) {
      mk(it.a, 'a'); if (it.k) mk(it.k, 'k'); boxCorners(it).forEach((c, i) => mk(c, 'r' + i)); // 4 góc hộp: kéo để đổi cỡ
      const L = Shp.calloutLeader(it); // nút nối giữa đường dẫn và hộp chữ: kéo dọc viền hộp để đổi vị trí nối
      if (L) { const q = toScr(L[0]), h = el('rect', { x: q[0] - 5, y: q[1] - 5, width: 10, height: 10, class: 'hm', 'data-sel': 'cn' }, root); h.addEventListener('pointerdown', (e) => startItemHandle(e, it, 'cn')); h.appendChild(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'title'), { textContent: 'Điểm nối với hộp chữ: kéo dọc viền hộp để đổi chỗ nối' })); }
    }
  }
  // 4 góc hộp chữ theo thứ tự TL, TR, BR, BL (toạ độ PDF); kéo một góc: góc đối diện đứng yên, hộp luôn là hình chữ nhật vuông góc
  const boxCorners = (it) => [[it.pos[0], it.pos[1]], [it.pos[0] + it.w, it.pos[1]], [it.pos[0] + it.w, it.pos[1] - it.h], [it.pos[0], it.pos[1] - it.h]];
  function resizeBox(it, i, p) {
    const f = boxCorners(it)[(i + 2) % 4], mn = boxSize(it.text || ' ', it.sizePt || 11); // không nhỏ hơn cỡ chữ
    let dx = p[0] - f[0], dy = p[1] - f[1]; dx = (dx < 0 ? -1 : 1) * Math.max(Math.abs(dx), mn.w); dy = (dy < 0 ? -1 : 1) * Math.max(Math.abs(dy), mn.h);
    const x0 = Math.min(f[0], f[0] + dx), x1 = Math.max(f[0], f[0] + dx), y0 = Math.min(f[1], f[1] + dy), y1 = Math.max(f[1], f[1] + dy);
    it.pos = [x0, y1]; it.w = x1 - x0; it.h = y1 - y0; it.mw = it.w; it.mh = it.h; it.sized = true; // người dùng tự chỉnh cỡ: giữ làm cỡ tối thiểu
  }
  function startItemHandle(e, it, key) {
    e.stopPropagation(); e.preventDefault(); S.undo.push(JSON.stringify(S.doc.toJSON())); S.ih = { it, key };
    $('#ov').setPointerCapture(e.pointerId);
  }
  function moveHandle(p) {
    const { it, key } = S.ih;
    if ((it.tool === 'callout' || it.tool === 'textbox') && key[0] === 'r') resizeBox(it, +key[1], p);
    else if (it.tool === 'callout') { if (key === 'cn') it.cn = Shp.boxEdgeFrac([it.pos[0], it.pos[1] - it.h, it.pos[0] + it.w, it.pos[1]], p); else it[key] = p; }
    else if (key[0] === 'c' && it.tool) { const c = CORNERS[+key[1]]; it.rect[c[0]] = p[0]; it.rect[c[1]] = p[1]; }
    else if (it.kind === 'dim') { if (key === 'off') it.off = Dm.offsetFrom(it.a, it.b, p); else it[key] = p; }
    else { it[key] = p; it.rect = [it.a[0], it.a[1], it.b[0], it.b[1]]; }
  }
  /* ---------- chọn nhiều đối tượng kiểu AutoCAD ---------- */
  const isTbl = (k) => k === 'table' || k === 'ptable' || k === 'ltable' || k === 'wtable' || k === 'otable';
  function curSet() {
    if (S.sel && (S.msel.length || S.zsel.length) && !(S.sel.kind === 'item' ? S.msel.includes(S.sel.id) : S.sel.kind === 'zone' && S.zsel.includes(S.sel.id))) { S.msel = []; S.zsel = []; } // S.sel bị đặt từ nơi khác
    const L = S.msel.map((id) => ({ kind: 'item', id })).concat(S.zsel.map((id) => ({ kind: 'zone', id })));
    if (!L.length && S.sel && (S.sel.kind === 'item' || S.sel.kind === 'zone')) L.push({ kind: S.sel.kind, id: S.sel.id });
    return L;
  }
  function setSelection(L) {
    S.msel = L.filter((k) => k.kind === 'item').map((k) => k.id); S.zsel = L.filter((k) => k.kind === 'zone').map((k) => k.id);
    S.sel = L.length === 1 ? { kind: L[0].kind, id: L[0].id } : null;
  }
  const inSet = (L, k) => L.some((x) => x.kind === k.kind && x.id === k.id);
  function copySelection() {
    const out = [], idMap = {};
    for (const k of curSet()) {
      if (k.kind === 'item') { const it = S.doc.findItem(k.id); if (!it) continue; const c = JSON.parse(JSON.stringify(it)); delete c.id; delete c.page; if (c.kind === 'length') delete c.name; const nit = S.doc.addItem(S.page, c); idMap[k.id] = nit.id; out.push({ kind: 'item', id: nit.id }); }
      else { const z = S.doc.zones.zones.find((x) => x.id === k.id); if (!z) continue; out.push({ kind: 'zone', id: S.doc.addZone(S.page, JSON.parse(JSON.stringify(z.outer)), JSON.parse(JSON.stringify(z.holes || []))).id }); }
    }
    for (const o of out) { const n = o.kind === 'item' ? S.doc.findItem(o.id) : null; if (n && n.kind === 'opening' && idMap[n.host]) n.host = idMap[n.host]; } // cửa sao chép theo tường sao chép
    setSelection(out);
  }
  function groupBox(kind, id) {
    const g = Array.from($('#ov').querySelectorAll('g[data-kind]')).find((x) => x.dataset.kind === kind && +x.dataset.id === id);
    if (!g) return null; try { return g.getBBox(); } catch (e) { return null; }
  }
  const shiftPath = (P, dx, dy) => { for (const sg of P.segments) { sg.a = [sg.a[0] + dx, sg.a[1] + dy]; sg.b = [sg.b[0] + dx, sg.b[1] + dy]; if (sg.mid) sg.mid = [sg.mid[0] + dx, sg.mid[1] + dy]; } };
  function moveWallItem(it, dx, dy) { shiftPath(it.path, dx, dy); /* cửa trên tường tự đi theo ở lần vẽ lại (syncOpenings) */ }
  function moveObj(k, dx, dy) {
    if (k.kind === 'zone') { const z = S.doc.zones.zones.find((x) => x.id === k.id); if (z) { shiftPath(z.outer, dx, dy); (z.holes || []).forEach((h) => shiftPath(h, dx, dy)); } return; }
    const it = S.doc.findItem(k.id); if (!it) return;
    if (it.kind === 'opening') { // cửa chỉ trượt dọc tường chủ; nếu tường chủ cũng đang được chọn thì cửa đi theo tường (syncOpenings)
      const host = S.doc.findItem(it.host);
      if (host) { if (!curSet().some((x) => x.kind === 'item' && x.id === host.id)) snapOpening(it, [it.pos[0] + dx, it.pos[1] + dy]); return; }
    }
    if (it.kind === 'wall') return moveWallItem(it, dx, dy);
    if (it.path) shiftPath(it.path, dx, dy);
    for (const f of ['pos', 'a', 'b', 'k']) if (it[f]) it[f] = [it[f][0] + dx, it[f][1] + dy];
    if (it.rect) it.rect = [it.rect[0] + dx, it.rect[1] + dy, it.rect[2] + dx, it.rect[3] + dy];
    if (it.points) it.points = it.points.map((q) => [q[0] + dx, q[1] + dy]);
  }
  function moveSelected(dx, dy) {
    const L = curSet();
    if (L.length > 1 || (L.length === 1 && !(S.sel && isTbl(S.sel.kind)))) { for (const k of L) moveObj(k, dx, dy); return; }
    const sl = S.sel; if (!sl) return;
    if (sl.kind === 'wtable') { const t = S.doc.wtable[S.page]; if (t) { t.x += dx; t.y += dy; } return; }
    if (sl.kind === 'otable') { const t = S.doc.otable[S.page]; if (t) { t.x += dx; t.y += dy; } return; }
    if (sl.kind === 'ltable') { const t = S.doc.ltable[S.page]; if (t) { t.x += dx; t.y += dy; } return; }
    if (sl.kind === 'ptable') { const t = S.doc.ptable[S.page]; if (t) { t.x += dx; t.y += dy; } return; }
    if (sl.kind === 'table') { const t = S.doc.table[S.page]; if (t) { t.x += dx; t.y += dy; } return; }
    if (sl.kind === 'zone') { const z = S.doc.zones.zones.find((x) => x.id === sl.id); if (z) { shiftPath(z.outer, dx, dy); (z.holes || []).forEach((h) => shiftPath(h, dx, dy)); } return; }
    const it = S.doc.findItem(sl.id); if (!it) return;
    if (it.path) shiftPath(it.path, dx, dy);
    for (const k of ['pos', 'a', 'b']) if (it[k]) it[k] = [it[k][0] + dx, it[k][1] + dy];
    if (it.rect) it.rect = [it.rect[0] + dx, it.rect[1] + dy, it.rect[2] + dx, it.rect[3] + dy];
    if (it.points) it.points = it.points.map((q) => [q[0] + dx, q[1] + dy]);
  }
  function handles(root, P) {
    // cạnh thẳng: kéo cả cạnh (2 đỉnh cùng lúc); mặc định chỉ trượt vuông góc với cạnh, giữ Shift để kéo tự do
    P.segments.forEach((s, i) => {
      if (s.type === 'arc') return; const a = toScr(s.a), b = toScr(s.b);
      const h = el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'he', 'data-seg': i, stroke: 'transparent', 'stroke-width': 12, style: 'pointer-events:stroke;cursor:move' }, root);
      h.addEventListener('pointerdown', (e) => startEdgeDrag(e, P, i));
    });
    P.segments.forEach((s, i) => {
      const a = toScr(s.a); const h = el('circle', { cx: a[0], cy: a[1], r: 5, class: 'h', 'data-seg': i, 'data-key': 'a' }, root);
      h.addEventListener('pointerdown', (e) => startDrag(e, P, i, 'a'));
      h.addEventListener('click', (e) => { if (e.altKey) removeVertex(P, i); });
      if (s.type === 'arc') { const m = toScr(s.mid); const hm = el('rect', { x: m[0] - 5, y: m[1] - 5, width: 10, height: 10, class: 'hm', 'data-seg': i, 'data-key': 'mid' }, root); hm.addEventListener('pointerdown', (e) => startDrag(e, P, i, 'mid')); }
    });
    if (!P.closed) { const last = P.segments[P.segments.length - 1], b = toScr(last.b); const h = el('circle', { cx: b[0], cy: b[1], r: 5, class: 'h', 'data-seg': P.segments.length - 1, 'data-key': 'b' }, root); h.addEventListener('pointerdown', (e) => startDrag(e, P, P.segments.length - 1, 'b')); }
  }

  /* ---------- hình học chỉnh sửa ---------- */
  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;
  function moveVertex(P, old, np) {
    for (const s of P.segments) { if (same(s.a, old)) s.a = np.slice(); if (same(s.b, old)) s.b = np.slice(); }
  }
  function startDrag(e, P, i, key) {
    if (e.button !== 0) return; // chuột phải dành cho menu sửa điểm
    e.stopPropagation(); e.preventDefault();
    S.undo.push(JSON.stringify(S.doc.toJSON()));
    const s = P.segments[i]; S.drag = { P, i, key, old: key === 'mid' ? null : (key === 'b' ? s.b.slice() : s.a.slice()) };
    $('#ov').setPointerCapture(e.pointerId);
  }
  function startEdgeDrag(e, P, i) {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const now = performance.now(), ld = S.lastDown; S.lastDown = { t: now, x: e.clientX, y: e.clientY };
    if (ld && now - ld.t < 380 && Math.hypot(e.clientX - ld.x, e.clientY - ld.y) < 6) { S.lastDown = null; return onDbl(e); }
    const s = P.segments[i], raw = eventPt(e); S.undo.push(JSON.stringify(S.doc.toJSON()));
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy) || 1;
    S.drag = { P, edge: true, a: s.a.slice(), b: s.b.slice(), start: raw, n: [-dy / L, dx / L], moved: false };
    $('#ov').setPointerCapture(e.pointerId);
  }
  function arcBetween(a, m, b) { return safeArc(a, m, b); }
  function safeArc(a, m, b) {
    const s = Shp.arc(a, m, b);
    try { Shp.sweep(s); return s; } catch (e) { toast('Ba điểm thẳng hàng nên không tạo được cung, chuyển thành đoạn thẳng', 'err'); return Shp.seg(a, b); }
  }
  function arcPoint(s, u) { const { c, r, ta, delta } = Shp.sweep(s), t = ta + delta * u; return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]; }
  function nearestEdge(P, px, py) {
    let best = null;
    P.segments.forEach((s, i) => {
      const pts = s.type === 'arc' ? Array.from({ length: 49 }, (_, k) => arcPoint(s, k / 48)) : [s.a, s.b];
      for (let k = 0; k < pts.length - 1; k++) {
        const a = toScr(pts[k]), b = toScr(pts[k + 1]), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L2)), qx = a[0] + dx * t, qy = a[1] + dy * t, d = Math.hypot(px - qx, py - qy);
        if (!best || d < best.d) best = { d, i, q: toPdf(qx, qy) };
      }
    });
    return best && best.d <= 10 ? best : null;
  }
  function insertVertex(P, hit) { 
    const s = P.segments[hit.i];
    if (s.type === 'seg') { P.segments.splice(hit.i, 1, Shp.seg(s.a, hit.q), Shp.seg(hit.q, s.b)); return; }
    const { c, ta, delta } = Shp.sweep(s); let d = Math.atan2(hit.q[1] - c[1], hit.q[0] - c[0]) - ta;
    while (delta > 0 && d < 0) d += 2 * Math.PI; while (delta < 0 && d > 0) d -= 2 * Math.PI;
    const u = Math.max(0.05, Math.min(0.95, d / delta)), q = arcPoint(s, u);
    P.segments.splice(hit.i, 1, arcBetween(s.a, arcPoint(s, u / 2), q), arcBetween(q, arcPoint(s, (1 + u) / 2), s.b));
  }
  function removeVertex(P, i) {
    const segs = P.segments; if (segs.length <= 1 || (P.closed && segs.length <= 3)) return toast('Không xóa thêm điểm được: hình chỉ còn ' + (P.closed ? '3 điểm' : 'một cạnh'), 'err');
    mutate(() => {
      const prev = i > 0 ? i - 1 : (P.closed ? segs.length - 1 : -1);
      if (prev < 0) segs.splice(0, 1); else { const a = segs[prev].a, b = segs[i].b; segs.splice(Math.max(prev, i), 1); segs[Math.min(prev, i)] = Shp.seg(a, b); }
    });
  }
  function toggleArc(P, hit) {
    mutate(() => {
      const s = P.segments[hit.i];
      if (s.type === 'arc') P.segments[hit.i] = Shp.seg(s.a, s.b);
      else {
        // vùng kín: phồng ra ngoài; đường hở: phồng sang trái
        const mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2, dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
        let side = 1; if (P.closed) { const pts = W.points(P, 8); let a2 = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a2 += p[0] * q[1] - q[0] * p[1]; } side = a2 > 0 ? -1 : 1; }
        P.segments[hit.i] = Shp.arc(s.a, [mx - dy * 0.25 * side, my + dx * 0.25 * side], s.b);
      }
    });
  }

  /* ---------- vẽ ---------- */
  // bắt điểm: đỉnh các hình đã vẽ → đầu mút nét của bản vẽ → điểm gần nhất trên nét. Giữ Alt để tắt.
  /* Tường: bắt vào các tường đã vẽ (và các đoạn đang vẽ) để hai nét chạm nhau khớp đúng, không thiếu không thừa */
  function wallSegs() {
    const out = [], add = (pts) => { for (let i = 0; i + 1 < pts.length; i++) out.push([pts[i], pts[i + 1]]); };
    for (const it of S.doc.items(S.page)) if (it.type === 'measure' && it.kind === 'wall' && it.path) add(W.points(it.path, 12));
    if (S.draft && S.draft.tool === 'wall') for (const sg of S.draft.segs) add(sg.type === 'arc' ? W.points({ segments: [sg] }, 12).concat([sg.b]) : [sg.a, sg.b]);
    return out;
  }
  function nearestOnSegs(p, segs, r) {
    let best = null, bd = r;
    for (const [a, b] of segs) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-12) continue;
      const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q = [a[0] + dx * u, a[1] + dy * u], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d <= bd) { bd = d; best = q; }
    }
    return best;
  }
  function rayHitSegs(o, d, p, segs, r) { // giao của tia khoá góc với các đoạn tường, gần con trỏ nhất
    const tP = (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1]; let best = null, bd = r;
    for (const [a, b] of segs) {
      const vx = b[0] - a[0], vy = b[1] - a[1], den = d[0] * vy - d[1] * vx; if (Math.abs(den) < 1e-9) continue;
      const wx = a[0] - o[0], wy = a[1] - o[1], u = (wx * d[1] - wy * d[0]) / den, t = (wx * vy - wy * vx) / den;
      if (u < -1e-9 || u > 1 + 1e-9 || t < pxToUnits(3)) continue; const dt = Math.abs(t - tP); if (dt <= bd) { bd = dt; best = [o[0] + d[0] * t, o[1] + d[1] * t]; }
    }
    return best;
  }
  function snapPoint(p, near, off) {
    S.hint = null; if (off) return p;
    const r = pxToUnits(10), q = Snap.snap(p, near, r);
    if (q !== p) { S.hint = { p: q, kind: 'end' }; return q; }
    if (S.tool === 'wall') { const w = nearestOnSegs(p, wallSegs(), r); if (w) { S.hint = { p: w, kind: 'line' }; return w; } }
    const v = S.vidx && Vs.query(S.vidx, p, r);
    if (v) { S.hint = v; return v.p; }
    return p;
  }
  function eventPt(e) {
    const r = $('#ov').getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    let p = toPdf(x, y), ortho = false;
    const near = [];
    for (const it of S.doc.items(S.page)) if (it.path) for (const s of it.path.segments) { near.push(s.a, s.b); }
    for (const z of S.doc.zones.zones) if (z.page === S.page) for (const s of z.outer.segments) near.push(s.a, s.b);
    // giữ Shift: khoá hướng đường thẳng theo bội số 45° (0, 45, 90, 135, 180°) tính từ điểm trước đó
    const ref = S.draft && S.draft.last ? S.draft.last : S.calPts && S.calPts.length === 1 ? S.calPts[0] : S.dim && S.dim.a && !S.dim.b ? S.dim.a : null;
    if (ref && S.tool === 'wall') { if (!e.shiftKey) { ortho = true; p = Dm.lockAngle(ref, p, 90); } } // Tường: mặc định ngang/dọc 0°/90°; giữ Shift để vẽ tự do mọi góc (tường cong)
    else if (ref && e.shiftKey) { ortho = true; p = Dm.lockAngle(ref, p, 45); }
    else if (ref && S.tool === 'calib' && !S.calFree) { ortho = true; p = Dm.lockAngle(ref, p, 90); } // Tỉ lệ: mặc định kéo thẳng 0°/90°; Ctrl để đo tự do
    if (S.draft && S.draft.last) near.push(...S.draft.vertices());
    if (ortho) {
      // khoá góc nhưng vẫn bắt điểm: chỉ nhận đầu mút / giao điểm nằm đúng trên tia khoá, để không bị lệch góc
      S.hint = null; const dx = p[0] - ref[0], dy = p[1] - ref[1], L = Math.hypot(dx, dy);
      if (!e.altKey && L > 1e-9) {
        const dir = [dx / L, dy / L], q = Vs.queryRay(S.vidx, ref, dir, p, pxToUnits(10), pxToUnits(6), near);
        if (q && q.kind === 'end') { S.hint = q; return q.p; }
        if (S.tool === 'wall') { const w = rayHitSegs(ref, dir, p, wallSegs(), pxToUnits(10)); if (w) { S.hint = { p: w, kind: 'line' }; return w; } } // chạm vào thân tường khác: dừng đúng tại đường tim của nó
        if (q) { S.hint = q; return q.p; }
      }
      return p;
    }
    return snapPoint(p, near, e.altKey);
  }
  function newDraft(tool) {
    const d = { tool, segs: [], last: null, first: null, mid: null, vertices() { const v = []; if (this.first) v.push(this.first); for (const s of this.segs) v.push(s.b); return v; } };
    return d;
  }
  function addPoint(p) {
    const d = S.draft;
    if (!d.last) { d.last = p; d.first = p; return; }
    if (S.edge === 'arc') {
      if (!d.mid) { d.mid = p; return; }
      d.segs.push(safeArc(d.last, d.mid, p)); d.mid = null; d.last = p;
    } else if (S.edge === 'tan' && d.segs.length) {
      const ta = Shp.tangentArc(d.last, Shp.endTangent(d.segs[d.segs.length - 1]), p);
      d.segs.push(ta || Shp.seg(d.last, p)); d.last = p;
    } else { d.segs.push(Shp.seg(d.last, p)); d.last = p; }
  }
  function finishDraft(closed) {
    const d = S.draft; if (!d) return;
    if (d.mid) d.mid = null;
    S.edge = 'seg'; S.zmode = 'rect'; updateStatus();
    const enough = closed ? (d.segs.length >= 2 || d.segs.some((x) => x.type === 'arc')) : d.segs.length >= 1;
    if (!enough) { S.draft = null; drawOverlay(); return closed && d.segs.length ? toast('Cần ít nhất 3 đỉnh để tạo vùng kín', 'err') : undefined; }
    const P = Shp.path(closed ? Shp.withClosing(Shp.path(d.segs, true)) : d.segs, !!closed); S.draft = null; // vùng kín có đủ cạnh khép: mọi đỉnh đều có tay cầm và nhãn
    commitPath(d.tool, P);
  }
  // tự nhận diện Zone chứa lỗ: zone trên trang hiện tại có đường bao chứa điểm đặt nhãn của lỗ (ưu tiên zone nhỏ nhất nếu lồng nhau)
  function zoneForHole(P) {
    const pts = [Shp.labelAnchor(P)].concat(W.points(P, 8).slice(0, 3)).filter(Boolean);
    const cands = S.doc.zones.zones.filter((z) => z.page === S.page && pts.some((q) => Shp.pointInside(z.outer, q) && !z.holes.some((h) => Shp.pointInside(h, q))));
    cands.sort((x, y) => Shp.pathArea(x.outer) - Shp.pathArea(y.outer));
    return cands[0] || null;
  }
  function commitPath(tool, P) {
    const g = curGroup();
    mutate(() => {
      if (tool === 'wall') { const wg = curWall(); S.doc.addItem(S.page, { type: 'measure', kind: 'wall', wall: wg.id, color: wg.color, path: P }); }
      else if (tool === 'length') S.doc.addItem(S.page, { type: 'measure', kind: 'length', group: g.name, color: g.color, path: P });
      else if (tool === 'area') S.doc.addItem(S.page, { type: 'measure', kind: 'area', group: g.name, color: g.color, path: P });
      else if (tool === 'zone') { const z = S.doc.addZone(S.page, P); S.sel = { kind: 'zone', id: z.id }; }
      else if (tool === 'hole') {
        const z = zoneForHole(P);
        if (z) { z.holes.push(P); S.sel = { kind: 'zone', id: z.id }; } else toast('Lỗ phải nằm trong một Zone trên trang này', 'err');
      }
    });
    if (!pageCal() && tool !== 'hole') toast('Trang này chưa chỉnh tỉ lệ nên chưa hiện số đo. Dùng công cụ Tỉ lệ (K).', 'err');
  }

  /* ---------- Zone: chữ nhật mặc định, giữ chuột ~2 giây → Zigzag / Tròn; giữ Ctrl khi bo → chọn cạnh ---------- */
  const ZM_NAME = { rect: 'Chữ nhật', zig: 'Zigzag', circle: 'Tròn' };
  const isZoneTool = () => S.tool === 'zone' || S.tool === 'hole';
  function shapePath(mode, a, b) {
    if (mode === 'circle') { const r = Math.hypot(b[0] - a[0], b[1] - a[1]); return r > 0 ? Shp.circlePath(a, r) : null; }
    const c = [b[0], a[1]], d = [a[0], b[1]];
    return Shp.path([Shp.seg(a, c), Shp.seg(c, b), Shp.seg(b, d), Shp.seg(d, a)], true);
  }
  function completeShape(tool, a, b) {
    S.anchor = null; const mode = S.zmode; S.zmode = 'rect'; S.edge = 'seg';
    const sa = toScr(a), sb = toScr(b), big = mode === 'circle' ? Math.hypot(sb[0] - sa[0], sb[1] - sa[1]) > 6 : Math.abs(sb[0] - sa[0]) > 6 && Math.abs(sb[1] - sa[1]) > 6;
    updateStatus(); if (!big) { drawOverlay(); return; }
    commitPath(tool, shapePath(mode, a, b));
  }
  function zonePress(e, p, tool) {
    if (S.anchor) return completeShape(tool, S.anchor, p);
    S.press = { p, cx: e.clientX, cy: e.clientY, moved: false, tool, timer: setTimeout(longPress, LONG_PRESS_MS) };
    $('#ov').setPointerCapture(e.pointerId);
  }
  function longPress() {
    const pr = S.press; if (!pr || pr.moved) return; S.press = null;
    showMenu('Kiểu bo vùng', [
      ['Zigzag — bấm từng đỉnh', () => { S.zmode = 'zig'; S.anchor = null; S.draft = newDraft(pr.tool); addPoint(pr.p); updateStatus(); drawOverlay(); }],
      ['Tròn — tâm ở đây, bấm điểm bán kính', () => { S.zmode = 'circle'; S.anchor = pr.p; updateStatus(); drawOverlay(); }],
      ['Chữ nhật — góc ở đây, bấm góc đối diện', () => { S.zmode = 'rect'; S.anchor = pr.p; updateStatus(); drawOverlay(); }],
    ], pr.cx, pr.cy);
  }
  function openEdgeMenu() {
    if (!S.draft || !S.lastClient) return;
    showMenu('Cạnh tiếp theo', [
      ['Đoạn thẳng', () => { S.edge = 'seg'; if (S.draft) S.draft.mid = null; updateStatus(); drawOverlay(); }],
      ['Cung 3 điểm — bấm điểm giữa rồi điểm cuối', () => { S.edge = 'arc'; if (S.draft) S.draft.mid = null; updateStatus(); drawOverlay(); }],
      ['Cung tiếp tuyến — bo mượt từ cạnh trước', () => { S.edge = 'tan'; if (S.draft) S.draft.mid = null; updateStatus(); drawOverlay(); }],
      ['Khép kín vùng', () => finishDraft(S.draft && !isLn(S.draft.tool))],
    ], S.lastClient.x + 12, S.lastClient.y + 12);
  }
  function hideMenu() { const m = $('#shapeMenu'); if (m) m.remove(); }
  function showMenu(title, items, x, y) {
    hideMenu(); const m = document.createElement('div'); m.id = 'shapeMenu'; m.className = 'shape-menu';
    const h = document.createElement('div'); h.className = 'sm-title'; h.textContent = title; m.appendChild(h);
    for (const [label, fn] of items) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { hideMenu(); fn(); }; m.appendChild(b); }
    document.body.appendChild(m);
    const w = m.offsetWidth, hgt = m.offsetHeight; m.style.left = Math.max(4, Math.min(innerWidth - w - 4, x + 10)) + 'px'; m.style.top = Math.max(4, Math.min(innerHeight - hgt - 4, y + 10)) + 'px';
  }
  function setZoneMode(m) {
    if (!isZoneTool()) setTool('zone'); S.zmode = m; S.anchor = null; S.draft = null; S.press = null; S.edge = 'seg'; updateStatus(); drawOverlay();
  }
  function drawDraft(root) {
    const d = S.draft, c = S.cursor; const col = '#1f6fff';
    if (S.hint && S.tool !== 'select' && !S.drag) {
      const h = toScr(S.hint.p), on = S.hint.kind === 'end';
      if (on) el('rect', { x: h[0] - 6, y: h[1] - 6, width: 12, height: 12, stroke: '#00b050', 'stroke-width': 2, fill: 'none', style: 'pointer-events:none' }, root);
      else { el('circle', { cx: h[0], cy: h[1], r: 6, stroke: '#00b050', 'stroke-width': 2, fill: 'none', style: 'pointer-events:none' }, root); el('path', { d: `M${h[0] - 9} ${h[1]}H${h[0] + 9}M${h[0]} ${h[1] - 9}V${h[1] + 9}`, stroke: '#00b050', 'stroke-width': 1, style: 'pointer-events:none' }, root); }
    }
    if (S.dim && c) {
      const d = S.dim, cal = pageCal(), col2 = curGroup().color || '#185FA5';
      if (!d.b) drawDim(root, { a: d.a, b: c, off: 0, color: col2 }, cal, true);
      else drawDim(root, { a: d.a, b: d.b, off: Dm.offsetFrom(d.a, d.b, c), color: col2 }, cal, true);
    }
    if (S.calPts) { const pts = S.calPts.concat(c && S.calPts.length === 1 ? [c] : []); pts.forEach((p) => { const s = toScr(p); el('circle', { cx: s[0], cy: s[1], r: 4, fill: '#e5383b' }, root); }); if (pts.length === 2) { const a = toScr(pts[0]), b = toScr(pts[1]); el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#e5383b', 'stroke-width': 1.6, 'stroke-dasharray': '5 3' }, root); } }
    if (S.mark) {
      const m = S.mark, tmp = Object.assign({}, m.item); const g = el('g', { style: 'opacity:.8' }, root); drawMarkup(g, tmp);
    }
    if (S.pendItem) { const g = el('g', { style: 'pointer-events:none' }, root); drawMarkup(g, S.pendItem); }
    const pa = S.press && S.press.moved ? S.press.p : S.anchor;
    if (pa && c && isZoneTool()) {
      const P = shapePath(S.zmode, pa, c);
      if (P) {
        el('path', { d: pathD(P), stroke: col, 'stroke-width': 2, 'stroke-dasharray': '6 3', fill: col, 'fill-opacity': 0.1, style: 'pointer-events:none' }, root);
        const cal = pageCal(); if (cal) { const px = 9 * S.zoom; if (S.zmode === 'rect') for (const l of Lab.edgeLabels(P, cal)) label(root, l.text, [l.x, l.y], l.angleDeg, px, col, true); const l = Lab.areaLabel(P, cal); label(root, l.text, [l.x, l.y], 0, px * 1.15, col, true); }
      }
    }
    if (!d || !d.last) return;
    let segs = d.segs.slice();
    if (c) {
      if (d.mid) { const pv = Shp.arc(d.last, d.mid, c); try { Shp.sweep(pv); segs.push(pv); } catch (e) { segs.push(Shp.seg(d.last, c)); } }
      else if (S.edge === 'tan' && d.segs.length) segs.push(Shp.tangentArc(d.last, Shp.endTangent(d.segs[d.segs.length - 1]), c) || Shp.seg(d.last, c));
      else if (S.edge !== 'arc') segs.push(Shp.seg(d.last, c));
      else el('circle', { cx: toScr(c)[0], cy: toScr(c)[1], r: 3, fill: col }, root);
    }
    if (segs.length) el('path', { d: pathD(Shp.path(segs, false)), stroke: col, 'stroke-width': 2, 'stroke-dasharray': '6 3', fill: 'none', style: 'pointer-events:none' }, root);
    if (d.mid) { const m = toScr(d.mid); el('circle', { cx: m[0], cy: m[1], r: 3.5, fill: '#e5383b' }, root); }
    d.vertices().forEach((v, i) => { const s = toScr(v); el('circle', { cx: s[0], cy: s[1], r: i === 0 ? 6 : 3.5, fill: i === 0 ? '#fff' : col, stroke: col, 'stroke-width': 1.5 }, root); });
    if (c) { const a = d.mid || d.last, ln = Math.hypot(c[0] - a[0], c[1] - a[1]); const cal = pageCal(); if (cal && ln) label(root, Lab.formatLengthMm(Cal.toMm(cal, ln)), [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], 0, 10 * S.zoom, col, true); }
  }

  /* ---------- sự kiện chuột ---------- */
  /* ---------- markup: bấm điểm đầu, bấm điểm cuối (callout: điểm đầu → điểm gãy → hộp chữ); vẽ tay giữ chuột kéo ---------- */
  const MARK_MIN = { textbox: [36, 16], callout: [40, 16] };
  function fitGeom(it, text) { // kích thước khung theo chữ (không nhỏ hơn khung người dùng vạch); callout giữ tâm khung khi khung giãn ra
    const b = boxSize(text || ' ', it.sizePt || 11), mn = boxSize('MM', it.sizePt || 11), w = Math.max(it.sized ? it.mw || 0 : 0, b.w, mn.w), h = Math.max(it.sized ? it.mh || 0 : 0, b.h);
    const pos = it.tool === 'callout' ? [it.pos[0] - (w - it.w) / 2, it.pos[1] + (h - it.h) / 2] : it.pos.slice();
    return { w, h, pos };
  }
  function markClick(e, p) {
    const t = S.tool;
    if (!S.mark) {
      const shape = ['rect', 'ellipse', 'cloud'].includes(t), item = { type: 'markup', tool: t, color: shape ? (S.shapeColor || '#e5383b') : '#e5383b', ...(shape ? { fill: S.shapeFill || 0 } : {}), width: 1.5, rect: [p[0], p[1], p[0], p[1]], a: p, b: p };
      if (t === 'textbox' || t === 'callout') { item.sizePt = 11; item.text = ''; }
      S.mark = { item, start: p, stage: 1, down: [e.clientX, e.clientY], pressed: true, moved: false };
      if (t === 'callout') item.stage = 1;
      try { $('#ov').setPointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ }
      return drawOverlay();
    }
    markNext(p, e); // bấm điểm kế tiếp
  }
  function markMove(m, p, e) {
    const it = m.item; if (it.tool === 'ink') { it.points.push(p); return; } if (m.pressed && !m.moved && Math.hypot(e.clientX - m.down[0], e.clientY - m.down[1]) > 6) m.moved = true;
    if (it.tool === 'callout') {
      it.b = p; if (m.stage >= 2) { it.pos = [p[0] - it.w / 2, p[1] + it.h / 2]; }
    } else { it.rect = [m.start[0], m.start[1], p[0], p[1]]; it.b = p; if (it.tool === 'textbox') { /* khung vạch tay */ } }
    if (it.tool === 'cloud') it.inv = e.ctrlKey || undefined; // giữ Ctrl: đảo chiều mây
  }
  function markUp(e) {
    const m = S.mark; if (!m) return;
    if (m.item.tool === 'ink') { S.mark = null; if (m.item.points.length > 2) mutate(() => S.doc.addItem(S.page, m.item)); else drawOverlay(); return; }
    if (!m.pressed) return; m.pressed = false;
    if (m.moved && m.item.tool !== 'callout') { m.moved = false; return markNext(eventPt(e), e); } // kéo thả: thả chuột là điểm cuối
    if (m.moved && m.item.tool === 'callout' && m.stage === 1) { m.moved = false; return markNext(eventPt(e), e); }
    m.moved = false;
  }
  function markNext(p, e) {
    const m = S.mark, it = m.item, t = it.tool, px = (a, b) => Math.hypot((a[0] - b[0]) * S.vp.scale, (a[1] - b[1]) * S.vp.scale);
    if (t === 'callout') {
      if (m.stage === 1) { if (px(it.a, p) < 6) return; it.k = p; it.stage = 0; delete it.stage; m.stage = 2; it.mw = MARK_MIN.callout[0]; it.mh = MARK_MIN.callout[1]; const f = fitGeom({ ...it, pos: p, w: 0, h: 0, tool: 'callout' }, ''); it.w = f.w; it.h = f.h; it.pos = [p[0] - f.w / 2, p[1] + f.h / 2]; return drawOverlay(); }
      // điểm thứ ba: đặt hộp chữ (tâm hộp tại điểm bấm), rồi gõ chữ ngay trong hộp
      it.pos = [p[0] - it.w / 2, p[1] + it.h / 2]; S.mark = null; delete it.rect; delete it.b; return openNewBox(it);
    }
    S.mark = null; if (t === 'cloud') it.inv = e.ctrlKey || undefined;
    if (t === 'textbox') {
      const x0 = Math.min(m.start[0], p[0]), y1 = Math.max(m.start[1], p[1]), vw = Math.abs(p[0] - m.start[0]), vh = Math.abs(p[1] - m.start[1]);
      const small = px(m.start, p) < 8; it.mw = small ? MARK_MIN.textbox[0] * 3 : vw; it.mh = small ? MARK_MIN.textbox[1] * 1.5 : vh; it.pos = [x0, y1]; it.w = it.mw; it.h = it.mh; delete it.rect; delete it.a; delete it.b; return openNewBox(it);
    }
    if (px(m.start, p) > 4) mutate(() => S.doc.addItem(S.page, it)); else drawOverlay();
  }
  function openNewBox(it) { if (it.tool === 'text') { S.pendItem = it; drawOverlay(); setTimeout(() => editBoxText(it, true), 60); return; } const f = fitGeom({ ...it, pos: it.pos, w: it.w, h: it.h }, ''); it.w = Math.max(it.w, f.w); it.h = Math.max(it.h, f.h); S.pendItem = it; drawOverlay(); setTimeout(() => editBoxText(it, true), 60); }

  // công cụ vẽ đang rảnh (chưa bấm điểm đầu): bấm vào đối tượng có sẵn thì chọn nó (giữ Alt để vẫn vẽ)
  const pickIdle = () => S.tool !== 'select' && !['zone', 'hole', 'opening', 'wall', 'calib', 'table', 'ptable', 'ltable', 'wtable', 'otable'].includes(S.tool) && !S.draft && !S.mark && !S.anchor && !S.dim && !(S.calPts && S.calPts.length) && !S.press && !S.pendItem && !S.box && !document.querySelector('textarea.boxedit');
  function onDown(e) {
    if (!S.pdf || e.button !== 0) return;
    if (!e.altKey && pickIdle() && e.target.closest) { // chuyển sang Chọn rồi xử lý như bấm chọn bình thường
      const g = e.target.closest('g[data-kind=item]'), it = g && S.doc.findItem(+g.dataset.id), textLike = (x) => x && x.type === 'markup' && ['text', 'textbox', 'callout'].includes(x.tool);
      if (g && (!['text', 'textbox', 'callout'].includes(S.tool) || textLike(it))) setTool('select'); // công cụ chữ/callout: chỉ chọn khi bấm vào chữ có sẵn (còn lại là đặt chữ/mũi tên lên hình)
    }
    const t = S.tool;
    // tự nhận diện nhấp đúp (lớp phủ vẽ lại sau mỗi lần bấm nên sự kiện dblclick của trình duyệt không đáng tin)
    const now = performance.now(), ld = S.lastDown; S.lastDown = { t: now, x: e.clientX, y: e.clientY };
    if (ld && now - ld.t < 380 && Math.hypot(e.clientX - ld.x, e.clientY - ld.y) < 6 && (t === 'select' || S.draft)) { S.lastDown = null; return onDbl(e); }
    if (t === 'select') {
      const g = e.target.closest && e.target.closest('g[data-kind]'), raw = (() => { const r = $('#ov').getBoundingClientRect(); return toPdf(e.clientX - r.left, e.clientY - r.top); })();
      const startMove = (copy) => { S.mv = { last: eventPt(e), start: [e.clientX, e.clientY], pushed: false, copy }; try { $('#ov').setPointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ } };
      const key = g && (g.dataset.kind === 'item' || g.dataset.kind === 'zone') ? { kind: g.dataset.kind, id: +g.dataset.id } : null;
      if (key) {
        const L = curSet();
        if (e.shiftKey || ((e.ctrlKey || e.metaKey) && !inSet(L, key))) setSelection(inSet(L, key) ? L.filter((x) => !(x.kind === key.kind && x.id === key.id)) : L.concat(key)); // Shift hoặc Ctrl+bấm: thêm/bớt đối tượng vào vùng chọn (Ctrl+kéo đối tượng đã chọn vẫn là sao chép)
        else { if (!inSet(L, key)) setSelection([key]); startMove(e.ctrlKey); }
      } else if (g) { // bảng thống kê
        S.msel = []; S.zsel = []; S.sel = { kind: g.dataset.kind }; startMove(false);
      } else {
        S.sel = null; if (!e.shiftKey) { S.msel = []; S.zsel = []; } S.box = { a: raw, b: raw, add: e.shiftKey }; try { $('#ov').setPointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ }
      }
      refresh(); return;
    }
    const p = eventPt(e);
    if (t === 'calib') {
      if (!S.calPts) S.calPts = [];
      S.calPts.push(p);
      if (S.calPts.length === 2) askCalibration(S.calPts[0], S.calPts[1]);
      drawOverlay(); return;
    }
    if (t === 'dim') {
      if (!pageCal()) toast('Trang này chưa chỉnh tỉ lệ nên thước chưa hiện số. Dùng công cụ Tỉ lệ (K).', 'err');
      if (!S.dim) S.dim = { a: p };
      else if (!S.dim.b) { if (Math.hypot(p[0] - S.dim.a[0], p[1] - S.dim.a[1]) < 1e-6) return; S.dim.b = p; }
      else { const d = S.dim, off = Dm.offsetFrom(d.a, d.b, p), g = curGroup(); S.dim = null; mutate(() => { const it = S.doc.addItem(S.page, { type: 'measure', kind: 'dim', group: g.name, color: g.color, a: d.a, b: d.b, off }); S.sel = { kind: 'item', id: it.id }; }); setTool('select'); return; }
      drawOverlay(); return;
    }
    if (t === 'opening') { placeOpening(S.opType || 'door', p); return; }
    if (t === 'count') { const g = curGroup(); mutate(() => S.doc.addItem(S.page, { type: 'measure', kind: 'count', group: g.name, color: g.color, pos: p, count: 1 })); return; }
    if (t === 'wtable') { mutate(() => { S.doc.wtable[S.page] = { page: S.page, x: p[0], y: p[1] }; }); toast('Đã đặt bảng thống kê tường ở trang ' + S.page + ' (chỉ tính trang này)', 'ok'); setTool('select'); return; }
    if (t === 'otable') { mutate(() => { S.doc.otable[S.page] = { page: S.page, x: p[0], y: p[1] }; }); toast('Đã đặt bảng thống kê cửa ở trang ' + S.page + ' (chỉ tính trang này)', 'ok'); setTool('select'); return; }
    if (t === 'ltable') { mutate(() => { S.doc.ltable[S.page] = { page: S.page, x: p[0], y: p[1] }; }); toast('Đã đặt bảng thống kê đường line ở trang ' + S.page + ' (chỉ tính trang này)', 'ok'); setTool('select'); return; }
    if (t === 'ptable') { mutate(() => { S.doc.ptable[S.page] = { page: S.page, x: p[0], y: p[1] }; }); toast('Đã đặt bảng thống kê điểm ở trang ' + S.page + ' (chỉ tính trang này)', 'ok'); setTool('select'); return; }
    if (t === 'table') { mutate(() => { S.doc.table[S.page] = { page: S.page, x: p[0], y: p[1] }; }); toast('Đã đặt bảng thống kê Zone ở trang ' + S.page + ' (chỉ tính trang này)', 'ok'); setTool('select'); return; }
    if ((t === 'zone' || t === 'hole') && !S.draft && S.zmode !== 'zig') return zonePress(e, p, t);
    if (isLn(t) || t === 'area' || t === 'zone' || t === 'hole') {
      if (!S.draft) S.draft = newDraft(t);
      const d = S.draft;
      if (!isLn(t) && d.first) {
        const fs = toScr(d.first), cs = toScr(p), nearFirst = Math.hypot(fs[0] - cs[0], fs[1] - cs[1]) < 10;
        if (nearFirst && d.mid) { d.segs.push(safeArc(d.last, d.mid, d.first)); d.mid = null; return finishDraft(true); }
        if (nearFirst && S.edge === 'tan' && d.segs.length >= 1) { const ta = Shp.tangentArc(d.last, Shp.endTangent(d.segs[d.segs.length - 1]), d.first); if (ta) d.segs.push(ta); return finishDraft(true); }
        if (nearFirst && !d.mid && d.segs.length >= 1) return finishDraft(true);
      }
      addPoint(p); drawOverlay(); return;
    }
    // markup kéo thả
    if (['rect', 'ellipse', 'cloud', 'arrow', 'textbox', 'callout'].includes(t)) return markClick(e, p); // bấm điểm đầu, bấm điểm cuối (callout: 3 điểm)
    if (t === 'text') { return openNewBox({ type: 'markup', tool: 'text', pos: p, text: '', sizePt: 11, color: curGroup().color }); } // gõ chữ ngay tại chỗ bấm
    S.mark = { item: { type: 'markup', tool: t, color: ['rect', 'ellipse', 'cloud'].includes(t) ? (S.shapeColor || '#e5383b') : '#e5383b', ...(['rect', 'ellipse', 'cloud'].includes(t) ? { fill: S.shapeFill || 0 } : {}), width: 1.5, rect: [p[0], p[1], p[0], p[1]], a: p, b: p, points: [p] }, start: p };
    $('#ov').setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!S.pdf) return;
    const r = $('#ov').getBoundingClientRect(); const raw = toPdf(e.clientX - r.left, e.clientY - r.top);
    if (S.box) { S.box.b = raw; return drawOverlay(); }
    if (S.ih) { moveHandle(S.ih.key === 'cn' || S.ih.key[0] === 'r' ? raw : snapPoint(raw, [], e.altKey)); return drawOverlay(); }
    if (S.mv) {
      const m = S.mv;
      if (!m.pushed) { if (Math.hypot(e.clientX - m.start[0], e.clientY - m.start[1]) < 4) return; S.undo.push(JSON.stringify(S.doc.toJSON())); m.pushed = true; if (m.copy) copySelection(); }
      const q = eventPt(e); moveSelected(q[0] - m.last[0], q[1] - m.last[1]); m.last = q; return drawOverlay();
    }
    if (S.drag && S.drag.edge) {
      const dr = S.drag, q = eventPt(e); let d = [q[0] - dr.start[0], q[1] - dr.start[1]];
      if (!e.shiftKey) { const t = d[0] * dr.n[0] + d[1] * dr.n[1]; d = [dr.n[0] * t, dr.n[1] * t]; }
      const na = [dr.a[0] + d[0], dr.a[1] + d[1]], nb = [dr.b[0] + d[0], dr.b[1] + d[1]];
      moveVertex(dr.P, dr.a, na); moveVertex(dr.P, dr.b, nb); dr.a = na; dr.b = nb; dr.start = [dr.start[0] + d[0], dr.start[1] + d[1]];
      return drawOverlay();
    }
    if (S.drag) {
      const dr = S.drag;
      const others = []; for (const it of S.doc.items(S.page)) if (it.path && it.path !== dr.P) for (const s of it.path.segments) others.push(s.a, s.b);
      const p = snapPoint(raw, others, e.altKey);
      const s = dr.P.segments[dr.i];
      if (dr.key === 'mid') s.mid = p; else { moveVertex(dr.P, dr.old, p); dr.old = p.slice(); }
      return drawOverlay();
    }
    if (S.mark) {
      const m = S.mark, p = eventPt(e), it = m.item;
      markMove(m, p, e);
      return drawOverlay();
    }
    S.lastClient = { x: e.clientX, y: e.clientY };
    if (S.press && !S.press.moved && Math.hypot(e.clientX - S.press.cx, e.clientY - S.press.cy) > 4) { S.press.moved = true; clearTimeout(S.press.timer); }
    const prevHint = S.hint ? S.hint.p.join() + S.hint.kind : '';
    S.cursor = eventPt(e);
    const hintChanged = (S.hint ? S.hint.p.join() + S.hint.kind : '') !== prevHint;
    const cal = pageCal(); $('#stScale').textContent = cal ? 'Tỉ lệ 1:' + Math.round(cal.mmPerUnit / (25.4 / 72)) : 'Chưa chỉnh tỉ lệ';
    if (S.draft || S.calPts || S.dim || S.press || S.anchor || (hintChanged && S.tool !== 'select') || S.tool === 'opening') drawOverlay();
  }
  function onUp(e) {
    if (S.box) {
      const b = S.box; S.box = null; const x0 = Math.min(b.a[0], b.b[0]), x1 = Math.max(b.a[0], b.b[0]), y0 = Math.min(b.a[1], b.b[1]), y1 = Math.max(b.a[1], b.b[1]);
      if (Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) * S.vp.scale > 4) {
        // trái→phải = khung cửa sổ (đối tượng nằm trọn trong khung); phải→trái = khung cắt (chỉ cần chạm vào khung) — như AutoCAD
        const sa = toScr(b.a), sb = toScr(b.b), cross = sb[0] < sa[0], X0 = Math.min(sa[0], sb[0]), X1 = Math.max(sa[0], sb[0]), Y0 = Math.min(sa[1], sb[1]), Y1 = Math.max(sa[1], sb[1]), hit = [];
        for (const g of $('#ov').querySelectorAll('g[data-kind=item], g[data-kind=zone]')) {
          const kind = g.dataset.kind, id = +g.dataset.id, it = kind === 'item' ? S.doc.findItem(id) : null; let ok = false;
          if (it && it.kind === 'count') { const c = toScr(it.pos); ok = c[0] >= X0 && c[0] <= X1 && c[1] >= Y0 && c[1] <= Y1; }
          else { let bb = null; try { bb = g.getBBox(); } catch (x) { bb = null; } if (!bb) continue; ok = cross ? bb.x <= X1 && bb.x + bb.width >= X0 && bb.y <= Y1 && bb.y + bb.height >= Y0 : bb.x >= X0 && bb.x + bb.width <= X1 && bb.y >= Y0 && bb.y + bb.height <= Y1; }
          if (ok) hit.push({ kind, id });
        }
        const L = b.add ? curSet() : []; for (const k of hit) if (!inSet(L, k)) L.push(k); setSelection(L);
      }
      refresh(); return;
    }
    if (S.ih) { S.ih = null; refresh(); return; }
    if (S.mv) { S.mv = null; refresh(); return; }
    if (S.drag) { S.drag = null; refresh(); return; }
    if (S.press) {
      const pr = S.press; clearTimeout(pr.timer); S.press = null;
      if (pr.moved) completeShape(pr.tool, pr.p, S.cursor || pr.p); else { S.anchor = pr.p; drawOverlay(); }
      return;
    }
    if (S.mark) return markUp(e);
  }
  function onDbl(e) {
    if (S.draft && isLn(S.tool)) { // nhấp đúp tạo thêm một điểm trùng: bỏ đoạn rỗng
      const d = S.draft; const l = d.segs[d.segs.length - 1]; if (l && l.type === 'seg' && same(l.a, l.b)) d.segs.pop();
      return finishDraft(false);
    }
    if (S.draft) return finishDraft(true);
    if (S.tool !== 'select') return;
    { // nhấp đúp vào Textbox / Callout: chọn và sửa chữ trực tiếp ngay trên khung
      const g = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest && x.closest('g[data-kind=item]')).find(Boolean), it = g && S.doc.findItem(+g.dataset.id);
      if (it && it.type === 'markup' && (it.tool === 'textbox' || it.tool === 'callout' || it.tool === 'text')) { S.sel = { kind: 'item', id: it.id }; S.msel = []; S.zsel = []; refresh(); setTimeout(() => editBoxText(it.id, false), 120); return; }
    }
    const t = selTarget(); if (!t || !t.path) return;
    const r = $('#ov').getBoundingClientRect(), hit = nearestEdge(t.path, e.clientX - r.left, e.clientY - r.top);
    if (hit) mutate(() => insertVertex(t.path, hit));
  }
  // gõ chữ ngay trên khung (khung mới vẽ hoặc nhấp đúp khung có sẵn): ô nhập chồng lên đúng vị trí khung, giãn theo chữ;
  // bấm ra ngoài, Ctrl+Enter hoặc Esc để kết thúc gõ chữ (giữ chữ đã gõ; ô trống thì không tạo khung); muốn bỏ thì Ctrl+Z
  function editBoxText(target, isNew) {
    const it = isNew ? target : S.doc.findItem(target); if (!it || !S.pdf) return; const sz = it.sizePt || 11, z = S.zoom;
    document.querySelectorAll('.boxedit').forEach((x) => x.remove());
    const ta = document.createElement('textarea'); ta.className = 'boxedit'; ta.value = it.text || ''; ta.spellcheck = false; $('#pageWrap').appendChild(ta);
    const col = it.color || '#e5383b', isTxt = it.tool === 'text';
    Object.assign(ta.style, isTxt ? { position: 'absolute', boxSizing: 'border-box', padding: '0 ' + (2 * z) + 'px', margin: '0', font: sz * z + 'px/' + (sz * 1.35 * z) + 'px "Segoe UI",Arial,sans-serif', color: col, background: 'rgba(255,255,255,.9)', border: '0', outline: '2px solid #1f6fff', resize: 'none', overflow: 'hidden', whiteSpace: 'pre', zIndex: 5 } : { position: 'absolute', boxSizing: 'border-box', padding: (BOX_M * z) + 'px ' + ((BOX_M + 2) * z) + 'px', margin: '0', font: sz * z + 'px/' + (sz * 1.35 * z) + 'px "Segoe UI",Arial,sans-serif', color: col, background: '#fff', border: '0', boxShadow: 'inset 0 0 0 ' + (it.width || 1.5) * z + 'px ' + col, outline: '2px solid #1f6fff', resize: 'none', overflow: 'hidden', whiteSpace: 'pre', zIndex: 5 });
    const fit = () => { const f = fitGeom(it, ta.value), p0 = toScr(f.pos); ta.style.left = p0[0] + 'px'; ta.style.top = p0[1] + 'px'; ta.style.width = f.w * z + 'px'; ta.style.height = f.h * z + 'px'; };
    fit(); ta.oninput = fit; let done = false;
    const finish = (save) => {
      if (done) return; done = true; const v = ta.value.replace(/\s+$/, ''); ta.remove();
      if (isNew) { S.pendItem = null; if (save && v) { const f = fitGeom(it, v); it.text = v; if (!isTxt) { it.w = f.w; it.h = f.h; it.pos = f.pos; } mutate(() => S.doc.addItem(S.page, it)); } else drawOverlay(); return; }
      if (save && v) { const f = fitGeom(it, v), changed = v !== it.text || (!isTxt && (Math.abs(f.w - it.w) > 1e-6 || Math.abs(f.h - it.h) > 1e-6)); // kết thúc gõ: khung luôn co/giãn vừa chữ
        if (changed) mutate(() => { const cur = S.doc.findItem(target); if (!cur) return; cur.text = v; if (!isTxt) { cur.w = f.w; cur.h = f.h; cur.pos = f.pos; } }); else drawOverlay(); } else drawOverlay();
    };
    ta.onblur = () => finish(true);
    ta.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') { ev.preventDefault(); finish(true); } /* Esc: kết thúc gõ chữ, giữ chữ đã gõ (không hủy) */ else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); finish(true); } };
    ta.focus(); ta.select();
  }
  /* ---------- sửa điểm của vùng/đường: chuột phải → menu 3 lựa chọn (Thêm điểm / Xóa điểm / Chuyển cung) ---------- */
  const PE_TXT = { add: ['Thêm điểm', 'Thêm điểm: rê chuột vào cạnh muốn thêm điểm rồi bấm. Bấm nhiều lần để thêm nhiều điểm; Esc để thoát.'], remove: ['Xóa điểm', 'Xóa điểm: bấm vào điểm muốn xóa, 2 điểm kề bên sẽ nối thành đoạn thẳng. Esc để thoát.'], arc: ['Chuyển thành cung', 'Chuyển thành cung: bấm vào cạnh muốn uốn cong (bấm lại vào cạnh cong để trả về thẳng). Esc để thoát.'] };
  function closeCtxMenu() { const m = document.getElementById('peMenu'); if (m) m.remove(); }
  function exitPe() { S.pe = null; const b = document.getElementById('peBar'); if (b) b.remove(); const h = document.getElementById('peHover'); if (h) h.remove(); $('#ov').style.cursor = ''; }
  function startPe(mode) {
    closeCtxMenu(); S.pe = mode; $('#ov').style.cursor = 'crosshair';
    let b = document.getElementById('peBar'); if (!b) { b = document.createElement('div'); b.id = 'peBar'; $('#pageWrap').parentNode.appendChild(b); }
    b.innerHTML = '<b></b><span></span><button type="button">Xong (Esc)</button>'; b.firstChild.textContent = PE_TXT[mode][0]; b.children[1].textContent = PE_TXT[mode][1]; b.lastChild.onclick = exitPe;
  }
  function nearestVertex(P, px, py) {
    let best = null;
    P.segments.forEach((sg, i) => { const q = toScr(sg.a), d = Math.hypot(px - q[0], py - q[1]); if (!best || d < best.d) best = { d, i, q }; });
    if (!P.closed && P.segments.length) { const sg = P.segments[P.segments.length - 1], q = toScr(sg.b), d = Math.hypot(px - q[0], py - q[1]); if (!best || d < best.d) best = { d, i: P.segments.length, q, last: true }; }
    return best && best.d <= 13 ? best : null;
  }
  function peHit(e) {
    const t = selTarget(); if (!t || !t.path) return null; const r = $('#ov').getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    return S.pe === 'remove' ? { P: t.path, v: nearestVertex(t.path, px, py) } : { P: t.path, h: nearestEdge(t.path, px, py) };
  }
  function peHover(e) {
    const old = document.getElementById('peHover'); if (old) old.remove(); if (!S.pe) return;
    const k = peHit(e); if (!k) return; const g = el('g', { id: 'peHover', style: 'pointer-events:none' }, $('#ov'));
    if (S.pe === 'remove') { if (k.v) { el('circle', { cx: k.v.q[0], cy: k.v.q[1], r: 9, fill: 'rgba(229,56,59,.25)', stroke: '#e5383b', 'stroke-width': 2 }, g); } return; }
    if (!k.h) return; const sg = k.P.segments[k.h.i], pts = sg.type === 'arc' ? Array.from({ length: 49 }, (_, j) => arcPoint(sg, j / 48)) : [sg.a, sg.b];
    el('path', { d: pts.map((q, j) => { const c = toScr(q); return (j ? 'L' : 'M') + c[0] + ' ' + c[1]; }).join(' '), fill: 'none', stroke: S.pe === 'add' ? '#1fb36b' : '#ff9f1c', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.85 }, g);
    if (S.pe === 'add') { const c = toScr(k.h.q); el('circle', { cx: c[0], cy: c[1], r: 6, fill: '#fff', stroke: '#1fb36b', 'stroke-width': 2.5 }, g); }
  }
  function peApply(e) { 
    const k = peHit(e); if (!k) return toast('Hãy chọn một vùng / đường trước (bấm vào nó) rồi bấm chuột phải', 'err');
    if (S.pe === 'add') { if (k.h) mutate(() => insertVertex(k.P, k.h)); }
    else if (S.pe === 'arc') { if (k.h) toggleArc(k.P, k.h); }
    else if (k.v) {
      const P = k.P, segs = P.segments, n = segs.length;
      if (k.v.last) { if (n <= 1) return toast('Đường chỉ còn một cạnh', 'err'); mutate(() => { segs.pop(); }); }
      else if (P.closed && n <= 3) toast('Vùng kín cần ít nhất 3 điểm, không xóa thêm được', 'err');
      else removeVertex(P, k.v.i);
    }
    peHover(e);
  }
  function onCtx(e) {
    e.preventDefault(); closeCtxMenu();
    if (S.draft && isLn(S.draft.tool)) { // đang vẽ tường / line: chuột phải = kết thúc lệnh (giống Esc), giữ phần đã vẽ
      const d = S.draft, l = d.segs[d.segs.length - 1]; if (l && l.type === 'seg' && same(l.a, l.b)) d.segs.pop();
      if (d.segs.length) finishDraft(false); else { S.draft = null; drawOverlay(); }
      return;
    }
    if (S.tool !== 'select' || !S.pdf) return;
    if (S.pe) return exitPe();
    const els = document.elementsFromPoint(e.clientX, e.clientY), gz = els.map((x) => x.closest && x.closest('g[data-kind=zone]')).find(Boolean), gi = els.map((x) => x.closest && x.closest('g[data-kind=item]')).find(Boolean);
    if (gz) { const id = +gz.dataset.id; if (!(S.sel && S.sel.kind === 'zone' && S.sel.id === id)) { S.msel = []; S.zsel = []; S.sel = { kind: 'zone', id }; refresh(); } }
    else if (gi) { const id = +gi.dataset.id, it = S.doc.findItem(id); if (it && it.path) { if (!(S.sel && S.sel.kind === 'item' && S.sel.id === id)) { S.msel = []; S.zsel = []; S.sel = { kind: 'item', id }; refresh(); } } }
    const t = selTarget(); if (!t || !t.path) return;
    const m = document.createElement('div'); m.id = 'peMenu'; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
    [['add', '＋', 'Add point', 'Thêm điểm lên cạnh'], ['remove', '−', 'Remove point', 'Xóa điểm'], ['arc', '⌒', 'Convert to arc', 'Chuyển cạnh thành cung']].forEach(([k, ic, en, vi]) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i>' + ic + '</i><span>' + en + '</span><small>' + vi + '</small>'; b.onclick = () => startPe(k); m.appendChild(b);
    });
    document.body.appendChild(m);
    const off = (ev) => { if (!m.contains(ev.target)) { closeCtxMenu(); document.removeEventListener('pointerdown', off, true); } }; setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (S.pe) { exitPe(); e.stopImmediatePropagation(); } closeCtxMenu(); } }, true);

  /* ---------- hộp thoại ---------- */
  function parseLen(str) {
    const m = String(str).trim().replace(',', '.').match(/^([\d.]+)\s*(mm|cm|m)?$/i); if (!m) return NaN;
    const v = parseFloat(m[1]); const u = (m[2] || 'mm').toLowerCase(); return u === 'm' ? v * 1000 : u === 'cm' ? v * 10 : v;
  }
  function askCalibration(p1, p2) {
    const m = $('#modalCal'), err = $('#calErr'); err.hidden = true; $('#calVal').value = ''; $('#calAll').checked = false; m.hidden = false; setTimeout(() => $('#calVal').focus(), 30);
    const close = () => { m.hidden = true; S.calPts = null; $('#calForm').onsubmit = null; drawOverlay(); };
    $('#calCancel').onclick = close;
    $('#calForm').onsubmit = (ev) => {
      ev.preventDefault(); const real = parseLen($('#calVal').value);
      try {
        const cal = Cal.calibrateTwoPoints(p1, p2, real), old = pageCal();
        if (old && !$('#calForm').dataset.force) { const dev = Cal.crossCheck(old, p1, p2, real); if (dev > 0.01) { err.textContent = 'Lệch ' + (dev * 100).toFixed(1) + '% so với tỉ lệ hiện tại. Bấm “Áp dụng” lần nữa để thay tỉ lệ mới.'; err.hidden = false; $('#calForm').dataset.force = '1'; return; } }
        delete $('#calForm').dataset.force;
        mutate(() => { S.doc.setCal(S.page, cal); if ($('#calAll').checked) S.doc.copyCalToAll(S.num, S.page); });
        close(); setTool('select'); toast('Đã chỉnh tỉ lệ trang ' + S.page + (S.doc.getCal(S.page) ? ' (1:' + Math.round(cal.mmPerUnit / (25.4 / 72)) + ')' : ''), 'ok');
      } catch (x) { err.textContent = x.message || 'Giá trị không hợp lệ'; err.hidden = false; }
    };
  }
  function askText() {
    return new Promise((resolve) => {
      const m = $('#modalText'); $('#txtVal').value = ''; m.hidden = false; setTimeout(() => $('#txtVal').focus(), 30);
      const done = (v) => { m.hidden = true; $('#txtForm').onsubmit = null; resolve(v); };
      $('#txtCancel').onclick = () => done(null); $('#txtForm').onsubmit = (e) => { e.preventDefault(); done($('#txtVal').value.trim()); };
    });
  }

  /* Không yêu cầu key kích hoạt */

  /* ---------- bảng điều khiển ---------- */
  const pointSel = () => curSet().filter((k) => k.kind === 'item' && ['count', 'length'].includes((S.doc.findItem(k.id) || {}).kind)).map((k) => k.id); // điểm và đường line: cùng gán nhóm/màu
  // đổi tên ngay trong danh sách: bấm ✎, gõ tên mới, Enter để lưu, Esc để huỷ
  function inlineRename(host, nmSpan, current, apply) {
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = current; inp.className = 'rn'; inp.style.cssText = 'flex:1;min-width:0;font:inherit;padding:1px 4px'; nmSpan.replaceWith(inp); inp.focus(); inp.select();
    let done = false; const finish = (ok) => { if (done) return; done = true; if (ok && inp.value.trim() !== current) { const err = apply(inp.value.trim()); if (err) { toast(err, 'err'); refresh(); } } else refresh(); };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); }; inp.onblur = () => finish(true); inp.onclick = (e) => e.stopPropagation();
  }
  const penBtn = (title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pen'; b.textContent = '✎'; b.title = title; b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
  // mỗi chức năng một phần cài đặt riêng: chỉ hiện phần của công cụ đang dùng hoặc của đối tượng đang chọn
  function applyFeatureVis() {
    const f = new Set(), T = { length: ['line', 'grp'], wall: ['wall'], opening: ['opening'], zone: ['zone'], hole: ['zone'], count: ['pt', 'grp'] };
    (T[S.tool] || []).forEach((x) => f.add(x));
    for (const k of (S.tool === 'select' ? curSet() : [])) { // đang dùng công cụ vẽ nào thì chỉ hiện cài đặt của công cụ đó; đối tượng đang chọn chỉ quyết định khi ở lệnh Chọn
      if (k.kind === 'zone') { f.add('zone'); continue; }
      const it = S.doc.findItem(k.id); if (!it || it.type !== 'measure') continue;
      if (it.kind === 'length') { f.add('line'); f.add('grp'); } else if (it.kind === 'count') { f.add('pt'); f.add('grp'); }
      else if (it.kind === 'wall') f.add('wall'); else if (it.kind === 'opening') f.add('opening'); else if (it.kind === 'area') f.add('zone');
    }
    let any = false;
    document.querySelectorAll('#side > section[data-for]').forEach((sec) => { const on = f.has(sec.dataset.for); sec.classList.toggle('fh', !on); any = any || on; });
    const vis = (id) => { const e = $(id); return e && !e.hidden; };
    $('#sideEmpty').hidden = any || vis('#ptSel') || vis('#shSec');
  }
  function updatePanels() {
    applyFeatureVis(); renderOpenings();
    ensureGroup(); renderWalls();
    const sel = $('#grpSel'), cur = sel.value; sel.innerHTML = '';
    for (const g of S.doc.groups) { const o = document.createElement('option'); o.value = g.name; o.textContent = g.name; sel.appendChild(o); }
    sel.value = S.doc.groups.some((g) => g.name === cur) ? cur : S.doc.groups[0].name; $('#grpColor').value = curGroup().color;
    const sum = S.doc.groupSummary(), list = $('#grpList'); list.innerHTML = '';
    for (const g of S.doc.groups) {
      const t = sum.groups[g.name] || { lengthMm: 0, areaM2: 0, count: 0 }, r = document.createElement('div'); r.className = 'gr' + (g.name === curGroup().name ? ' cur' : '');
      const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = g.color; const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = g.name;
      const v = document.createElement('span'); v.className = 'val'; v.textContent = [t.lengthMm ? fmtM(t.lengthMm) : '', t.areaM2 ? fmtM2(t.areaM2) : '', t.count ? t.count + ' cái' : ''].filter(Boolean).join(' · ') || '—';
      const pen = penBtn('Đổi tên nhóm', () => inlineRename(r, nm, g.name, (nw) => { const old = g.name; let err = null; mutate(() => { err = S.doc.renameGroup(old, nw); if (!err && sel.value === old) { const o = document.createElement('option'); o.value = o.textContent = nw; sel.appendChild(o); sel.value = nw; } }); if (err) S.undo.pop(); return err; }));
      r.append(sw, nm, v, pen); r.onclick = () => { sel.value = g.name; updatePanels(); }; list.appendChild(r);
    }
    // shape (chữ nhật / elip / mây): độ tô 0–100% và màu; 0% = chỉ viền, 100% = tô đặc
    { const SH = ['rect', 'ellipse', 'cloud'], shs = curSet().filter((k) => k.kind === 'item').map((k) => S.doc.findItem(k.id)).filter((i) => i && i.type === 'markup' && SH.includes(i.tool));
      $('#shSec').hidden = !(shs.length || SH.includes(S.tool));
      const f0 = shs.length ? Math.round((Number(shs[0].fill) || 0) * 100) : Math.round((S.shapeFill || 0) * 100);
      $('#shFill').value = f0; $('#shFillLbl').textContent = f0 + '%'; $('#shColor').value = (shs.length ? shs[0].color : S.shapeColor || '#e5383b').toLowerCase(); }
    // điểm đã chọn: đổi màu / gán nhóm; thống kê số điểm theo nhóm
    const psel = pointSel();
    $('#ptSel').hidden = !psel.length;
    if (psel.length) {
      { const its = psel.map((id) => S.doc.findItem(id)), np = its.filter((i) => i.kind === 'count').length, nl = its.length - np; $('#ptSelInfo').textContent = [np ? np + ' điểm' : '', nl ? nl + ' đường' : ''].filter(Boolean).join(' + '); } $('#ptColor').value = S.doc.findItem(psel[0]).color || '#185fa5';
      const ps = $('#ptGroup'); ps.innerHTML = '<option value="">— đặt vào nhóm có sẵn —</option>'; for (const g of S.doc.groups) { const o = document.createElement('option'); o.value = g.name; o.textContent = g.name; ps.appendChild(o); }
    }
    { const ptt = S.doc.pointTable(), pl = $('#ptList'); pl.innerHTML = '';
      // điểm xếp theo nhóm; ▾ chuyển cả cụm điểm cùng tên sang nhóm khác; ✎ đổi tên cụm đó
      const names = S.doc.groups.map((g) => g.name); for (const e of ptt.entries) if (!names.includes(e.group)) names.push(e.group);
      for (const gname of names) {
        const es = ptt.entries.filter((e) => e.group === gname); if (!es.length) continue; const grp = S.doc.groups.find((g) => g.name === gname);
        const h = document.createElement('div'); h.className = 'gh'; const hs = document.createElement('span'); hs.className = 'sw'; hs.style.background = grp ? grp.color : es[0].color; const hn = document.createElement('span'); hn.className = 'nm'; hn.textContent = gname; const hv = document.createElement('span'); hv.className = 'val'; hv.textContent = es.reduce((t, e) => t + e.count, 0); h.append(hs, hn, hv); pl.appendChild(h);
        for (const e of es) {
          const d = document.createElement('div'); d.className = 'pr'; const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = e.color; const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name || '(chưa đặt tên)'; const v = document.createElement('span'); v.className = 'val'; v.textContent = e.count;
          const pick = document.createElement('span'); pick.className = 'gpick'; pick.title = 'Chuyển các điểm này sang nhóm khác'; pick.innerHTML = '<b>▾</b>'; const sl = document.createElement('select'); sl.className = 'gsel';
          for (const g of S.doc.groups) { const o = document.createElement('option'); o.value = g.name; o.textContent = g.name; sl.appendChild(o); } sl.value = e.group; sl.onclick = (ev) => ev.stopPropagation();
          sl.onchange = () => mutate(() => { const g = S.doc.groups.find((x) => x.name === sl.value); if (g) S.doc.setItemsGroup(e.ids, g.name, g.color); }); pick.appendChild(sl);
          d.append(sw, nm, v, pick, penBtn('Đổi tên các điểm này', () => inlineRename(d, nm, e.name, (nw) => { let err = null; mutate(() => { err = S.doc.setItemsName(e.ids, nw); }); if (err) S.undo.pop(); return err; }))); pl.appendChild(d);
        }
      }
      if (ptt.entries.length) { const d = document.createElement('div'); d.className = 'pr tot'; d.innerHTML = '<span class="nm">Tổng</span><span class="val">' + ptt.total + '</span>'; pl.appendChild(d); } else pl.innerHTML = '<p class="hint">Chưa có điểm nào. Dùng công cụ Điểm (N).</p>'; }
    { const lt = S.doc.lineTable(), ll = $('#lnList'); ll.innerHTML = '';
      // đường line xếp theo nhóm (A, B…); mũi tên ▾ cạnh mỗi đường để chuyển sang nhóm khác
      const names = S.doc.groups.map((g) => g.name); for (const r of lt.rows) if (!names.includes(r.group)) names.push(r.group);
      for (const gname of names) {
        const rows = lt.rows.filter((r) => r.group === gname); if (!rows.length) continue; const grp = S.doc.groups.find((g) => g.name === gname);
        const h = document.createElement('div'); h.className = 'gh'; const hs = document.createElement('span'); hs.className = 'sw'; hs.style.background = grp ? grp.color : rows[0].color; const hn = document.createElement('span'); hn.className = 'nm'; hn.textContent = gname; const hv = document.createElement('span'); hv.className = 'val'; hv.textContent = fmtM(rows.reduce((t, r) => t + r.mm, 0)); h.append(hs, hn, hv); ll.appendChild(h);
        for (const r of rows) {
          const d = document.createElement('div'); d.className = 'pr'; const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = r.color; const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.name; const v = document.createElement('span'); v.className = 'val'; v.textContent = fmtM(r.mm);
          const pick = document.createElement('span'); pick.className = 'gpick'; pick.title = 'Chuyển đường này sang nhóm khác'; pick.innerHTML = '<b>▾</b>'; const sl = document.createElement('select'); sl.className = 'gsel';
          for (const g of S.doc.groups) { const o = document.createElement('option'); o.value = g.name; o.textContent = g.name; sl.appendChild(o); } sl.value = r.group; sl.onclick = (e) => e.stopPropagation();
          sl.onchange = () => mutate(() => { const g = S.doc.groups.find((x) => x.name === sl.value); if (g) S.doc.setItemsGroup([r.id], g.name, g.color); }); pick.appendChild(sl);
          d.append(sw, nm, v, pick, penBtn('Đổi tên đường line', () => inlineRename(d, nm, r.name, (nw) => { let err = null; mutate(() => { err = S.doc.renameLine(r.id, nw); }); if (err) S.undo.pop(); return err; }))); ll.appendChild(d);
        }
      }
      if (lt.rows.length) { const d = document.createElement('div'); d.className = 'pr tot'; d.innerHTML = '<span class="nm">Tổng</span><span class="val">' + fmtM(lt.totalMm) + '</span>'; ll.appendChild(d); }
      $('#lnInfo').textContent = (Object.keys(S.doc.ltable).length ? 'Bảng đường line đặt ở trang ' + Object.keys(S.doc.ltable).join(', ') + ', mỗi bảng chỉ tính trang của nó (ghi vào PDF khi Lưu).' : 'Chưa đặt bảng thống kê đường line.') + (lt.uncalibratedLines.length ? ' Chưa tính: ' + lt.uncalibratedLines.join(', ') + ' (trang chưa có tỉ lệ).' : ''); }
    $('#ptInfo').textContent = Object.keys(S.doc.ptable).length ? 'Bảng điểm đặt ở trang ' + Object.keys(S.doc.ptable).join(', ') + ', mỗi bảng chỉ tính trang của nó (ghi vào PDF khi Lưu).' : 'Chưa đặt bảng thống kê điểm.';
    const zl = $('#zoneList'); zl.innerHTML = '';
    const zt = S.doc.zoneTable(), byName = {}; for (const r of zt.rows) byName[r.name] = r;
    for (const z of S.doc.zones.zones) {
      const r = document.createElement('div'); r.className = 'zrow' + (S.sel && S.sel.kind === 'zone' && S.sel.id === z.id ? ' sel' : '');
      const col = document.createElement('input'); col.type = 'color'; col.value = z.color.toLowerCase();
      col.onchange = () => { try { mutate(() => S.doc.zones.recolor(z, col.value.toUpperCase())); } catch (e) { toast(e.message, 'err'); col.value = z.color.toLowerCase(); } };
      const nm = document.createElement('input'); nm.type = 'text'; nm.value = z.name;
      nm.onchange = () => { try { mutate(() => S.doc.zones.rename(z, nm.value.trim() || z.name)); } catch (e) { toast(e.message, 'err'); nm.value = z.name; } };
      const ar = document.createElement('span'); ar.className = 'ar'; ar.textContent = byName[z.name] ? fmtM2(byName[z.name].areaM2) : 'chưa có tỉ lệ';
      const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = 'Xóa Zone'; x.onclick = () => mutate(() => { S.doc.removeZone(z.id); if (S.sel && S.sel.id === z.id) S.sel = null; });
      r.append(col, nm, ar, x); r.onclick = (ev) => { if (ev.target === r || ev.target === ar) { S.sel = { kind: 'zone', id: z.id }; if (z.page !== S.page) gotoPage(z.page); else refresh(); } }; zl.appendChild(r);
    }
    $('#zoneTotal').textContent = zt.rows.length ? 'Tổng ' + fmtM2(zt.total) : ''; $('#zoneTotal').className = 'pill' + (zt.rows.length ? ' ok' : '');
    [['tblArea', 'area'], ['tblPts', 'points'], ['tblTot', 'total']].forEach(([id, k]) => { const c = $('#' + id); if (c.checked !== !!S.doc.tblOpt[k]) c.checked = !!S.doc.tblOpt[k]; });
    const tks = Object.keys(S.doc.table); $('#tblInfo').textContent = !tks.length ? 'Chưa đặt bảng thống kê. Bảng sẽ được ghi vào PDF khi Lưu.' : 'Bảng Zone đặt ở trang ' + tks.filter((k) => k !== 'new').join(', ') + (S.doc.table.new ? ' + trang mới cuối file (tổng toàn file)' : '') + '. Mỗi bảng chỉ thống kê trang của nó; cập nhật tự thay thế, không bị nhân đôi.';
    if (zt.uncalibratedZones.length) $('#tblInfo').textContent += ' Chưa tính: ' + zt.uncalibratedZones.join(', ') + ' (trang chưa có tỉ lệ).';
    const cal = pageCal(); $('#calInfo').textContent = cal ? '1:' + Math.round(cal.mmPerUnit / (25.4 / 72)) : 'Chưa set tỉ lệ'; $('#calInfo').className = 'pill' + (cal ? ' ok' : ' warn');
    $('#pgNum').value = S.page; $('#pgTotal').textContent = '/ ' + S.num;
  }
  // biểu tượng nút Zone/Lỗ đổi theo kiểu đang chọn (như nút nhóm của Photoshop)
  function updateZoneIcons() {
    const ZICON = { rect: '<rect x="4" y="6" width="16" height="12" fill="currentColor" fill-opacity=".22"/>', zig: ICONS.zone, circle: '<circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity=".22"/>' };
    const m = S.tool === 'zone' || S.tool === 'hole' ? S.zmode : 'rect';
    for (const t of ['zone', 'hole']) { const sv = document.querySelector('[data-tool=' + t + '] svg'); if (!sv) continue; sv.innerHTML = t === 'zone' ? ZICON[m] : ICONS.hole.replace(/<path d="M9 9h6v6H9z"[^>]*>/, m === 'circle' ? '<circle cx="12" cy="12" r="3.5" fill="#171c26"/>' : '<path d="M9 9h6v6H9z" fill="#171c26"/>'); }
  }
  function updateStatus() { updateZoneIcons(); { const n = curSet().length; $('#stHint').textContent = n > 1 ? 'Đã chọn ' + n + ' đối tượng — Delete để xoá, giữ Ctrl và kéo để sao chép' : ''; } const t = TOOLS.find((x) => x && x[0] === S.tool); $('#stTool').textContent = t ? t[2] + (isZoneTool() ? ' · ' + ZM_NAME[S.zmode] : '') + (S.edge === 'arc' ? ' · CẠNH CUNG' : S.edge === 'tan' ? ' · CUNG TIẾP TUYẾN' : '') : ''; $('#stHint').textContent = t ? t[3] : ''; }
  function setTool(t) {
    if (S.press) clearTimeout(S.press.timer); hideMenu(); S.tool = t; S.calFree = false; S.draft = null; S.calPts = null; S.dim = null; S.box = null; S.mark = null; S.edge = 'seg'; S.zmode = 'rect'; S.anchor = null; S.press = null; document.querySelectorAll('#tools .tb, #ribbon .tb').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); applyFeatureVis(); drawOverlay(); updateStatus();
  }
  async function gotoPage(n) {
    if (!S.pdf) return; n = Math.max(1, Math.min(S.num, n | 0 || 1)); if (n === S.page) return; S.page = n; S.draft = null; S.calPts = null; S.dim = null; S.recenter = true; S.focus = null; dropGesture(); await render(); refresh();
  }
  // biểu tượng tự vẽ (SVG nét, kế thừa màu chữ)
  const ICONS = {
    select: '<path d="M5 3v16l4.5-4.5L13 21l2.5-1.2-3.5-6.5h6.5z"/>',
    calib: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    opening: '<path stroke-width="1.5" d="M1 8H3M10 8H14M21 8H23M1 14H3M10 14H14M21 14H23M3 8V14M10 8V14M14 8V14M21 8V14M3 11H10"/><path stroke-width="1.5" d="M14 14V21M14 21A7 7 0 0 0 21 14"/>',
    wall: '<path d="M3 20V8l9-4 9 4v12"/><path d="M3 12h18M3 16h18M9 8v4M15 12v4M9 16v4"/>',
    length: '<path d="M3 18l5-8 5 6 8-11"/><circle cx="3" cy="18" r="1.5"/><circle cx="21" cy="5" r="1.5"/>',
    zone: '<path d="M4 8l8-4 8 5-2 10-10 1z" fill="currentColor" fill-opacity=".22"/>',
    hole: '<path d="M3 4h18v16H3z" fill="currentColor" fill-opacity=".22"/><path d="M9 9h6v6H9z" fill="#171c26" stroke-dasharray="2 2"/>',
    dim: '<path d="M4 6v12M20 6v12M4 12h16"/><path d="M2 14l4-4M18 14l4-4"/>',
    count: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="9" ry="6"/>',
    cloud: '<path d="M7 18a3.2 3.2 0 0 1-.6-6.3 4.6 4.6 0 0 1 8.8-1.3A3.7 3.7 0 0 1 17.5 18z"/>',
    arrow: '<path d="M4 20L20 4M20 4h-7.5M20 4v7.5"/>',
    highlight: '<path d="M9 11l4 4M14 3.5l6.5 6.5-9 9H7l-2-2v-4.5z"/><path d="M3 21h8"/>',
    ink: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    textbox: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 10h10M7 14h6"/>',
    callout: '<rect x="10" y="3" width="11" height="8" rx="1"/><path d="M12.5 7h6M10 9L4 20M4 20h4.5M4 20v-4.5"/>',
    ptable: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M12 10v9"/><circle cx="7.5" cy="14.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="14.5" r="1.4" fill="currentColor"/>',
    table: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 14.5h18M12 10v9"/>',
  };
  const TOOL_LABEL = { zone: 'Diện tích', hole: 'Lỗ mở sàn', length: 'Đường line', ltable: 'Bảng đường line', wtable: 'Bảng tường', otable: 'Bảng cửa', dim: 'Kích thước', count: 'Điểm', ptable: 'Bảng điểm', table: 'Bảng Zone', rect: 'Chữ nhật', ellipse: 'Elip', cloud: 'Mây', arrow: 'Mũi tên', highlight: 'Tô sáng', ink: 'Vẽ tay', text: 'Chữ', textbox: 'Textbox', callout: 'Callout', table: 'Bảng' };
  // nút nhóm kiểu Photoshop: bấm = chữ nhật mặc định; giữ ~2 giây = menu Zigzag / Tròn / Chữ nhật
  function groupButton(b, tool) {
    b.classList.add('grp'); let timer = null, held = false;
    const clear = () => { clearTimeout(timer); timer = null; };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return; held = false; clear();
      timer = setTimeout(() => {
        timer = null; held = true; const r = b.getBoundingClientRect(); const pick = (m) => () => { setTool(tool); setZoneMode(m); };
        showMenu(tool === 'hole' ? 'Kiểu vẽ lỗ' : 'Kiểu bo Zone', [['Chữ nhật', pick('rect')], ['Zigzag — bấm từng đỉnh', pick('zig')], ['Tròn — tâm rồi bán kính', pick('circle')]], r.right, r.top);
      }, LONG_PRESS_MS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, clear));
    b.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); return; } setTool(tool); });
  }
  // công cụ vẽ markup nằm trên thanh ribbon phía trên khung làm việc; công cụ đo vẫn ở thanh bên trái
  const RIBBON = [['Hình vẽ', ['rect', 'ellipse', 'cloud', 'arrow', 'ink']], ['Ghi chú', ['text', 'textbox', 'callout']]];
  function buildTools() {
    const mkBtn = (t) => {
      const b = document.createElement('button'); b.className = 'tb'; b.dataset.tool = t[0]; b.title = (TOOL_LABEL[t[0]] || t[2]) + (t[1] ? ' (' + t[1] + ')' : '') + ' — ' + t[3];
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + (ICONS[t[0]] || '') + '</svg><span>' + (TOOL_LABEL[t[0]] || t[2]) + '</span>';
      if (t[0] === 'zone' || t[0] === 'hole') groupButton(b, t[0]); else b.onclick = () => setTool(t[0]);
      return b;
    };
    const box = $('#tools'), rib = ['rect', 'ellipse', 'cloud', 'arrow', 'ink', 'text', 'textbox', 'callout'];
    // nhóm công cụ bổ trợ nhau, ngăn cách bằng vạch: Chọn+Tỉ lệ | Line+Điểm | Tường+Lỗ mở tường | Diện tích+Lỗ mở sàn | Kích thước
    for (const t of TOOLS) { if (!t) { if (box.lastChild && !box.lastChild.classList.contains('sep')) { const sp = document.createElement('div'); sp.className = 'sep'; box.appendChild(sp); } continue; } if (!rib.includes(t[0])) box.appendChild(mkBtn(t)); }
    if (box.lastChild && box.lastChild.classList.contains('sep')) box.lastChild.remove();
    const rb = $('#ribbon');
    for (const [label, ids] of RIBBON) {
      const g = document.createElement('div'); g.className = 'rg'; const row = document.createElement('div'); row.className = 'rb';
      for (const id of ids) { const t = TOOLS.find((x) => x && x[0] === id); if (t) row.appendChild(mkBtn(t)); }
      const l = document.createElement('div'); l.className = 'rl'; l.textContent = label; g.append(row, l); rb.appendChild(g);
    }
  }

  /* ---------- khởi tạo ---------- */
  /* thu gọn / mở rộng từng mục ở cột phải: nút + (đang thu gọn) / − (đang mở) */
  function initCollapse() {
    let st = {}; try { st = JSON.parse(localStorage.getItem('km-riot-col') || '{}') || {}; } catch (e) { st = {}; }
    const save = () => { try { localStorage.setItem('km-riot-col', JSON.stringify(st)); } catch (e) { /* bỏ qua */ } };
    const secs = Array.from(document.querySelectorAll('#side > section')), all = [];
    secs.forEach((sec, i) => {
      const h = sec.querySelector(':scope > h4'); if (!h || sec.hasAttribute('data-nocol')) return;
      const key = (h.firstChild && h.firstChild.textContent || 'm' + i).trim() || 'm' + i, b = document.createElement('button');
      b.type = 'button'; b.className = 'colBtn'; h.insertBefore(b, h.firstChild); h.classList.add('colH');
      const set = (c) => { sec.classList.toggle('collapsed', c); b.textContent = c ? '+' : '−'; b.title = c ? 'Mở rộng mục này' : 'Thu gọn mục này'; b.setAttribute('aria-expanded', String(!c)); };
      set(!!st[key]); all.push(set);
      b.onclick = (e) => { e.stopPropagation(); const c = !sec.classList.contains('collapsed'); set(c); st[key] = c; save(); };
      h.onclick = (e) => { if (e.target === h) b.click(); };
    });
    const bar = document.createElement('div'); bar.className = 'colBar';
    bar.innerHTML = '<button type="button" id="colAll">− Thu gọn tất cả</button><button type="button" id="colNone">+ Mở tất cả</button>';
    $('#side').insertBefore(bar, $('#side').firstChild);
    const setAll = (c) => { secs.forEach((sec) => { const h = sec.querySelector(':scope > h4'); if (!h) return; const key = (h.querySelector('.colBtn') && h.childNodes[1] ? h.childNodes[1].textContent : '').trim(); sec.classList.toggle('collapsed', c); const b = h.querySelector('.colBtn'); b.textContent = c ? '+' : '−'; if (key) st[key] = c; }); save(); };
    $('#colAll').onclick = () => setAll(true); $('#colNone').onclick = () => setAll(false);
  }
  function init() {
    if (window.pdfjsLib && !pdfjsLib.GlobalWorkerOptions.workerSrc) pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    buildTools(); setTool('select'); initCollapse(); initWalls(); initOpenings();
    const ov = $('#ov');
    ov.addEventListener('pointerdown', (e) => { if (S.pe) { e.stopImmediatePropagation(); e.preventDefault(); if (e.button === 0) peApply(e); } }, true); ov.addEventListener('pointermove', (e) => { if (S.pe) peHover(e); }); ov.addEventListener('pointerdown', onDown); ov.addEventListener('pointermove', onMove); ov.addEventListener('pointerup', onUp); ov.addEventListener('contextmenu', onCtx);
    $('#btnClose').onclick = () => closeFile(false); $('#btnOpen').onclick = () => $('#fileIn').click(); $('#fileIn').onchange = (e) => { openFile(e.target.files[0]); e.target.value = ''; };
    $('#btnSave').onclick = savePdf; $('#btnCsv').onclick = exportCsv; $('#btnUndo').onclick = undo;
    $('#pgPrev').onclick = () => gotoPage(S.page - 1); $('#pgNext').onclick = () => gotoPage(S.page + 1); $('#pgNum').onchange = (e) => gotoPage(+e.target.value);
    $('#btnExportView').onclick = exportView; $('#bgOpacity').oninput = (e) => { const v = Math.max(0, Math.min(100, +e.target.value || 0)); $('#cv').style.opacity = v / 100; $('#bgOpLbl').textContent = v + '%'; };
    $('#zoomIn').onclick = () => zoomAt(1.25); $('#zoomOut').onclick = () => zoomAt(1 / 1.25); $('#zoomFit').onclick = () => fitWidth();
    // con lăn chuột: thu/phóng quanh đúng vị trí con trỏ (điểm dưới con trỏ đứng yên khi phóng to lẫn thu nhỏ)
    $('#stage').addEventListener('wheel', (e) => {
      e.preventDefault(); const f = Math.max(0.5, Math.min(2, Math.pow(1.0016, -e.deltaY * (e.deltaMode === 1 ? 33 : 1))));
      wheelZoom(f, e.clientX, e.clientY);
    }, { passive: false });
    // giữ nút giữa (con lăn) và kéo để di chuyển bản vẽ
    const stg = $('#stage');
    stg.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    stg.addEventListener('pointerdown', (e) => { if (e.button !== 1) return; e.preventDefault(); S.pan = { x: e.clientX, y: e.clientY, l: stg.scrollLeft, t: stg.scrollTop }; stg.setPointerCapture(e.pointerId); stg.style.cursor = 'grabbing'; });
    stg.addEventListener('pointermove', (e) => { if (S.pan) { stg.scrollLeft = S.pan.l - (e.clientX - S.pan.x); stg.scrollTop = S.pan.t - (e.clientY - S.pan.y); } });
    const endPan = () => { S.pan = null; stg.style.cursor = ''; }; stg.addEventListener('pointerup', endPan); stg.addEventListener('pointercancel', endPan);
    $('#grpSel').onchange = () => updatePanels(); $('#grpColor').onchange = () => { const g = curGroup(); mutate(() => S.doc.setGroup(g.name, $('#grpColor').value.toUpperCase())); };
    $('#grpAdd').onclick = () => { const name = 'Nhóm ' + (S.doc.groups.length + 1); mutate(() => S.doc.setGroup(name, ['#185FA5', '#0F6E56', '#B5651D', '#8E44AD', '#C0392B', '#16807A'][S.doc.groups.length % 6])); $('#grpSel').value = name; updatePanels(); };
    document.querySelectorAll('[data-zm]').forEach((b) => { b.onclick = () => setZoneMode(b.dataset.zm); });
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('#shapeMenu')) hideMenu(); }, true);
    { let snap = false; const shapesSel = () => curSet().filter((k) => k.kind === 'item').map((k) => S.doc.findItem(k.id)).filter((i) => i && i.type === 'markup' && ['rect', 'ellipse', 'cloud'].includes(i.tool));
      const apply = (fn) => { const shs = shapesSel(); if (shs.length && !snap) { S.undo.push(JSON.stringify(S.doc.toJSON())); if (S.undo.length > 60) S.undo.shift(); snap = true; } shs.forEach(fn); if (shs.length) drawOverlay(); };
      $('#shFill').oninput = (e) => { const v = +e.target.value; $('#shFillLbl').textContent = v + '%'; S.shapeFill = v / 100; apply((i) => { i.fill = v / 100; }); };
      $('#shFill').onchange = () => { snap = false; refresh(); };
      $('#shColor').oninput = (e) => { const c = e.target.value; S.shapeColor = c; apply((i) => { i.color = c; }); };
      $('#shColor').onchange = () => { snap = false; refresh(); }; }
    $('#ptColor').onchange = (e) => { const ids = pointSel(), c = e.target.value; if (ids.length) mutate(() => S.doc.setItemsColor(ids, c)); };
    $('#ptGroup').onchange = (e) => { const ids = pointSel(), n = e.target.value; if (ids.length && n) mutate(() => S.doc.setItemsGroup(ids, n)); };
    $('#ptNameGo').onclick = () => { const ids = pointSel(), n = $('#ptName').value.trim(); if (!ids.length) return toast('Hãy chọn các điểm hoặc đường trước', 'err'); if (!n) return toast('Nhập tên cần đặt', 'err'); mutate(() => { S.doc.setItemsName(ids, n); }); $('#ptName').value = ''; };
    $('#ptNewGo').onclick = () => { const ids = pointSel(), n = $('#ptNewName').value.trim(); if (!ids.length) return toast('Hãy chọn các điểm hoặc đường trước (quét khung hoặc Shift+bấm)', 'err'); if (!n) return toast('Nhập tên nhóm', 'err'); mutate(() => S.doc.setItemsGroup(ids, n, $('#ptColor').value)); $('#ptNewName').value = ''; };
    $('#wallTblPlace').onclick = () => setTool('wtable'); $('#wallTblOff').onclick = () => mutate(() => { delete S.doc.wtable[S.page]; });
    $('#opTblPlace').onclick = () => setTool('otable'); $('#opTblOff').onclick = () => mutate(() => { delete S.doc.otable[S.page]; });
    $('#lnTblPlace').onclick = () => setTool('ltable'); $('#lnTblOff').onclick = () => mutate(() => { delete S.doc.ltable[S.page]; });
    $('#ptTblPlace').onclick = () => setTool('ptable'); $('#ptTblOff').onclick = () => mutate(() => { delete S.doc.ptable[S.page]; });
    [['tblArea', 'area'], ['tblPts', 'points'], ['tblTot', 'total']].forEach(([id, k]) => { const c = $('#' + id); c.checked = !!S.doc.tblOpt[k]; c.onchange = () => mutate(() => { S.doc.tblOpt[k] = c.checked; }); });
    $('#tblPlace').onclick = () => setTool('table'); $('#tblNew').onclick = () => mutate(() => { S.doc.table.new = { newPage: true, page: null, x: 40, y: 0, all: true }; }); $('#tblOff').onclick = () => mutate(() => { delete S.doc.table[S.page]; delete S.doc.table.new; });
    const stage = $('#stage');
    ['dragover', 'dragenter'].forEach((n) => stage.addEventListener(n, (e) => { e.preventDefault(); $('#drop').classList.add('over'); }));
    ['dragleave', 'drop'].forEach((n) => stage.addEventListener(n, () => $('#drop').classList.remove('over')));
    $('#dropBox').onclick = () => $('#fileIn').click();
    stage.addEventListener('drop', (e) => { e.preventDefault(); const f = Array.from(e.dataTransfer.files).find((x) => /\.pdf$/i.test(x.name)); if (f) openFile(f); });
    document.addEventListener('keydown', (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')) || !$('#modalCal').hidden || !$('#modalText').hidden ) return;
      const k = e.key;
      if (k !== 'Control') hideMenu();
      if (k === 'Control' && !e.repeat) { if (S.tool === 'calib') { S.calFree = !S.calFree; toast(S.calFree ? 'Tỉ lệ: đo tự do mọi góc (Ctrl để về 0°/90°)' : 'Tỉ lệ: khoá 0°/90° (Ctrl để đo tự do)', ''); drawOverlay(); return; } if (S.draft) openEdgeMenu(); return; }
      if (e.ctrlKey && (k === 'z' || k === 'Z')) { e.preventDefault(); return undo(); }
      if (e.ctrlKey && (k === 's' || k === 'S')) { e.preventDefault(); return savePdf(); }
      if (k === 'Escape' && S.draft && isLn(S.draft.tool)) { const d = S.draft, l = d.segs[d.segs.length - 1]; if (l && l.type === 'seg' && same(l.a, l.b)) d.segs.pop(); if (d.segs.length) finishDraft(false); else { S.draft = null; drawOverlay(); } return; }
      if (k === 'Escape') { S.sel = null; S.msel = []; S.zsel = []; S.box = null; setTool('select'); refresh(); return; }
      if (k === 'Enter' && S.draft) return finishDraft(!isLn(S.draft.tool));
      if (k === 'Backspace' && S.draft) { e.preventDefault(); const d = S.draft; if (d.mid) d.mid = null; else if (d.segs.length) { const s = d.segs.pop(); d.last = s.a; } else S.draft = null; return drawOverlay(); }
      if (k === 'Delete' && curSet().length > 1) { const L = curSet(); mutate(() => { for (const x of L) { if (x.kind === 'zone') S.doc.removeZone(x.id); else S.doc.removeItem(x.id); } S.msel = []; S.zsel = []; S.sel = null; }); return; }
      if ((k === 'Delete') && S.sel) { const s = S.sel; mutate(() => { if (s.kind === 'wtable') delete S.doc.wtable[S.page]; else if (s.kind === 'otable') delete S.doc.otable[S.page]; else if (s.kind === 'ltable') delete S.doc.ltable[S.page]; else if (s.kind === 'ptable') delete S.doc.ptable[S.page]; else if (s.kind === 'table') delete S.doc.table[S.page]; else if (s.kind === 'zone') S.doc.removeZone(s.id); else S.doc.removeItem(s.id); S.sel = null; }); return; }
      if (k === 'PageDown') return gotoPage(S.page + 1); if (k === 'PageUp') return gotoPage(S.page - 1);
      const t = TOOLS.find((x) => x && x[1] && x[1].toLowerCase() === k.toLowerCase() && !e.ctrlKey);
      if (t) return setTool(t[0]);
      if (k === 'a' || k === 'A') { S.edge = S.edge === 'arc' ? 'seg' : 'arc'; if (S.draft) S.draft.mid = null; toast(S.edge === 'arc' ? 'Cạnh tiếp theo: CUNG (bấm điểm giữa, rồi điểm cuối)' : 'Cạnh tiếp theo: THẲNG'); updateStatus(); drawOverlay(); }
    });
    window.addEventListener('resize', () => { if (S.pdf) render(); });
    if (window.api && typeof window.api.onOpenFiles === 'function') window.api.onOpenFiles((files) => { const inActive = (() => { try { return window.parent === window || !window.parent.KMShell || window.parent.KMShell.isActive(window); } catch (e) { return true; } })(); const f = inActive && files && files[0]; if (f) openFile(new File([f.data], f.name)); });
    window.KMRiotApp = { S, refresh, closeFile, exportView, setZoneMode, setTool, openFile, loadBytes, render, savePdf, finishDraft, gotoPage };
  }
  init();
})();
