/* BIM tool 3D - giao diện ribbon + khung nhìn 3D (three.js) + công cụ Tường. Đơn vị mm, mặt bằng (x, y); 3D: x → x, y → -z, cao → y */
(function () {
  'use strict';
  const T = window.THREE, MD = window.KMBim.model, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtM = (mm) => (mm / 1000).toFixed(2).replace('.', ',') + ' m', f2 = (v) => v.toFixed(2).replace('.', ',');
  const MM = 0.001;
  const ICONS = {
    brush: '<path d="M4 20c3 0 4-1 4-3l9-11 3 3-11 9c-2 1-3 2-5 2zM15 5l3 3"/>',
    align: '<path d="M4 3v18"/><path d="M8 6h12v4H8zM8 14h7v4H8z"/>', split: '<path d="M3 12h6M15 12h6"/><path d="M12 4v16M9 9l3 3-3 3" stroke-dasharray="2 2"/>',
    cut: '<circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/><path d="M8.5 15L16 4M15.5 15L8 4"/>', pin: '<path d="M9 3h6l-1 6 3 3H7l3-3zM12 12v9"/>', scale: '<path d="M4 20V9h11v11zM15 9l5-5M15 4h5v5"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', ruler: '<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2"/>', match: '<path d="M4 5h8v6H4zM12 13h8v6h-8zM8 11v3h4"/>', similar: '<rect x="4" y="4" width="9" height="9"/><path d="M16 10h4v10H10v-4"/>', attach: '<path d="M4 20h16M7 20V10M17 20V10M5 10h14M12 3v7M9 6l3-3 3 3"/>', detach: '<path d="M4 20h16M7 20V10M17 20V10M5 10h14M12 3v7M9 7l3 3 3-3"/>', profile: '<path d="M4 18V8l5-4 6 3 5 3v8zM4 8l5 3 6-4M9 11v7"/>', cope: '<path d="M3 8h12v8H3zM15 5h6v14h-6zM9 8v8"/>', activate: '<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="3"/>',
    join: '<path d="M4 8h9v9H4zM11 5h9v9h-9z"/><path d="M11 8v6"/>', unjoin: '<path d="M3 9h8v8H3zM13 5h8v8h-8z"/><path d="M10 4l4 16"/>', switch: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    select: '<path d="M6 3l12 9-5 1 3 6-3 1.5-3-6-4 3z"/>', wall: '<path d="M3 17l9-5 9 5-9 5z"/><path d="M3 17V9l9-5 9 5v8"/><path d="M12 12v10"/>', door: '<path d="M6 21V4h9v17"/><path d="M4 21h16"/><circle cx="12.5" cy="13" r=".8"/><path d="M15 4l4 2v15"/>',
    window: '<rect x="5" y="4" width="14" height="16" rx="1"/><path d="M12 4v16M5 12h14"/>', column: '<rect x="8" y="3" width="8" height="18" rx="1"/><path d="M6 21h12M6 3h12"/>', beam: '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M7 9v6M17 9v6"/>',
    floor: '<path d="M3 15l9-5 9 5-9 5z"/><path d="M3 18l9 5 9-5"/>', roof: '<path d="M3 14l9-9 9 9"/><path d="M6 12v8h12v-8"/>', stair: '<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M4 20h16"/>',
    paste: '<rect x="6" y="5" width="12" height="16" rx="1"/><path d="M9 5V3h6v2M9 11h6M9 15h6"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>', move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', rotate: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v4h-4"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>', plan: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 12h8V4M12 16v4M16 12h4"/>', elev: '<path d="M4 20V10l8-6 8 6v10z"/><path d="M9 20v-6h6v6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6"/>', grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>', edges: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4" stroke-dasharray="2 2"/>', wire: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
    snapgrid: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>', snapwall: '<path d="M3 20h18M3 20V9h8v11"/><rect x="14" y="14" width="6" height="6"/><circle cx="14" cy="14" r="2" fill="currentColor"/>', ortho: '<path d="M5 5v14h14"/><path d="M5 19l5-5"/><path d="M5 5l3 3M19 19l-3-3" stroke-dasharray="2 2"/>',
    new: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v6M9 14h6"/>', open: '<path d="M3 7h6l2 2h10v10H3z"/>', save: '<path d="M5 3h12l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>', image: '<rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="M3 17l5-4 4 3 4-5 5 5"/>',
    thin: '<path d="M4 6h16" stroke-width="1"/><path d="M4 11h16" stroke-width="2"/><path d="M4 17h16" stroke-width="3.4"/>',
    undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-3" transform="translate(0 -4)"/>', redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10h3" transform="translate(0 -4)"/>'
  };
  Object.assign(ICONS, {
    component: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><circle cx="12" cy="12" r="2.5"/>', ceiling: '<path d="M3 6h18v3H3z"/><path d="M6 9v4M12 9v4M18 9v4M4 13h16" stroke-dasharray="2 2"/>', curtain: '<path d="M4 4h16v16H4zM9 4v16M14 4v16M4 9h16M4 14h16"/>', curtgrid: '<path d="M4 4h16v16H4z"/><path d="M12 4v16M4 12h16" stroke-dasharray="3 2"/>', mullion: '<path d="M9 3v18M15 3v18"/><path d="M5 12h14"/>',
    railing: '<path d="M3 8h18M3 13h18M5 8v12M12 8v12M19 8v12"/>', ramp: '<path d="M3 19h18L3 8z"/><path d="M8 14l3 0"/>', text3d: '<path d="M5 6h10M10 6v12"/><path d="M15 9l5 0M17.5 9v9" opacity=".6"/>', mline: '<path d="M4 18L20 6"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/><circle cx="20" cy="6" r="1.6" fill="currentColor"/>', group: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2"/><rect x="8" y="8" width="8" height="8"/>',
    room: '<rect x="4" y="5" width="16" height="14"/><path d="M9 12h6M12 9v6"/>', roomsep: '<rect x="4" y="5" width="16" height="14"/><path d="M12 5v14" stroke-dasharray="3 2"/>', tag: '<path d="M4 12l8-8h8v8l-8 8z"/><circle cx="16" cy="8" r="1.4"/>', area: '<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 2"/><path d="M8 15l4-6 4 6z"/>', areabnd: '<path d="M4 18V6h16" stroke-dasharray="3 2"/><path d="M4 18h16V6"/>',
    byface: '<path d="M4 8l8-4 8 4v10l-8 3-8-3z"/><rect x="9" y="10" width="6" height="6"/>', shaft: '<path d="M6 4h12v16H6z"/><path d="M6 4l12 16M18 4L6 20"/>', wallop: '<path d="M3 20h18M5 20V6h14v14"/><rect x="9" y="10" width="6" height="10"/>', vertical: '<path d="M5 4h14v16H5z"/><path d="M9 8h6v8H9z"/>', dormer: '<path d="M3 20l9-14 9 14z"/><rect x="9" y="12" width="6" height="8"/>',
    level: '<path d="M3 12h18"/><path d="M3 12l-1 -3M21 12l1 -3" opacity=".0"/><circle cx="6" cy="8" r="2.5"/><path d="M3 15h18" stroke-dasharray="4 2"/>', axis: '<path d="M8 3v18M3 8h18"/><circle cx="8" cy="3" r="0.1"/><circle cx="12" cy="12" r="0.1"/>', wp: '<path d="M4 15l8-4 8 4-8 4z"/><path d="M12 11V4"/>', wpshow: '<path d="M4 15l8-4 8 4-8 4z"/><circle cx="12" cy="7" r="2.5"/>', refplane: '<path d="M4 15l8-4 8 4-8 4z" stroke-dasharray="3 2"/><path d="M12 3v8"/>', viewer: '<rect x="4" y="6" width="16" height="12" rx="1"/><circle cx="12" cy="12" r="3"/>',
    line: '<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.5" fill="currentColor"/><circle cx="20" cy="5" r="1.5" fill="currentColor"/>', rect: '<rect x="4" y="6" width="16" height="12"/>', polygon: '<path d="M12 3l8 6-3 11H7L4 9z"/>', circle: '<circle cx="12" cy="12" r="8"/>', arc: '<path d="M4 18A10 10 0 0 1 20 18"/>', lock: '<rect x="6" y="11" width="12" height="9" rx="1"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>', mirror: '<path d="M12 3v18" stroke-dasharray="3 2"/><path d="M8 7L3 12l5 5zM16 7l5 5-5 5z"/>', trim: '<path d="M4 20V10h10"/><path d="M20 4v10H10" />',
    pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>', dim: '<path d="M4 8v8M20 8v8M4 12h16"/><path d="M7 10l-3 2 3 2M17 10l3 2-3 2"/>', textn: '<path d="M6 6h12M12 6v13"/>'
  });
  function injectIcons(root) { for (const b of $$('[data-ico]', root)) { if (b.querySelector('svg')) continue; const k = b.dataset.ico; if (ICONS[k]) b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>'); } }
  injectIcons();

  /* ---------- trạng thái ---------- */
  let doc = new MD.BimDoc();
  const S = { hk: [], hst: 0, iso: null, sgap: 500, mirCopy: true, tk: null, msr: null, esel: null, hoverE: null, fshape: 'rect', fp: null, og: null, odef: { door: { w: 900, h: 2100, sill: 0 }, window: { w: 1200, h: 1200, sill: 900 } }, fdef: { thick: 150, off: 0 }, fsub: null, sdef: { w: 1100, riser: 170, h: 3000, form: 'straight', flip: 0 }, stp: null, rdef: { h: 900, t: 50 }, rp: null, sp: null, rprev: null, np: null, mp: null, cmp: { kind: 'bed', rot: 0 }, t3: { text: 'Chữ 3D', size: 400, thick: 80 }, mlp: null, rfp: null, showRefs: true, gp: null, mgs: null, jp: null, fhp: null, shname: 'Giếng', gdx: 3000, gdy: 0, shp: null, cup: null, owallop: false, offd: 500, arr: { mode: 'lin', n: 3, dx: 1000, dy: 0, ang: 90, cx: 0, cy: 0 }, cdef: { w: 400, d: 400, shape: 'rect', h: 3000 }, planLevel: 1, clip: null, dkind: 'aligned', dr: null, dsel: null, dhover: null, curRaw: null, persp3d: false, hoverW: null, hoverG: null, gshape: 'line', gp: null, gsel: null, shape: 'line', sides: 6, sp: null, chain: true, tool: 'select', sel: [], draft: null, view: '3d', thin: true, snapGrid: true, snapWall: true, ortho: true, showGrid: true, showEdges: true, wire: false, gridMm: 500, cur: null, undo: [], redo: [], num: '', curP: null, snap: null };
  S.cur = doc.groups[0].id;
  const snapshot = () => JSON.stringify(doc.toJSON());
  function pushUndo() { S.undo.push(snapshot()); if (S.undo.length > 80) S.undo.shift(); S.redo = []; }
  function syncDefs() {
    S.otype = S.otype || { door: 1, window: 1 }; S.ctype = S.ctype || 1; S.ftype = S.ftype || 1;
    for (const k of ['door', 'window']) { if (!doc.typeOf(k, S.otype[k])) S.otype[k] = doc.typesOf(k)[0].id; const p = doc.typeOf(k, S.otype[k]).p; S.odef[k].w = p.w; S.odef[k].h = p.h; }
    if (!doc.typeOf('column', S.ctype)) S.ctype = doc.typesOf('column')[0].id; const cp = doc.typeOf('column', S.ctype).p; S.cdef.shape = cp.shape; S.cdef.w = cp.w; S.cdef.d = cp.d;
    if (!doc.typeOf('floor', S.ftype)) S.ftype = doc.typesOf('floor')[0].id; S.fdef.thick = doc.typeOf('floor', S.ftype).p.thick;
  }
  function restore(json) { doc = MD.BimDoc.fromJSON(JSON.parse(json)); syncDefs(); S.sel = S.sel.filter((id) => doc.wall(id)); if (!doc.group(S.cur)) S.cur = doc.groups[0].id; if (S.gsel && !doc.grid(S.gsel)) S.gsel = null; if (!doc.levels.some((l) => l.id === S.planLevel)) S.planLevel = doc.levels[0].id; if (S.lsel && !doc.levels.some((l) => l.id === S.lsel)) S.lsel = null; if ((/^sec:/.test(S.view) && !doc.section(+S.view.slice(4))) || (/^sheet:/.test(S.view) && !doc.sheet(+S.view.slice(6)))) { S.view = 'plan'; vecSync(); } if (S.vpSel && !(curSheet() && curSheet().views.some((v) => v.id === S.vpSel))) S.vpSel = null; if (S.esel && !elemOf(S.esel)) S.esel = null; }
  function undo() { endDraft(); if (!S.undo.length) return; S.redo.push(snapshot()); restore(S.undo.pop()); changed(); }
  function redo() { endDraft(); if (!S.redo.length) return; S.undo.push(snapshot()); restore(S.redo.pop()); changed(); }
  function commit(fn) {
    const pins = doc.pinKeys().length ? doc.pinState() : null, pre = pins ? snapshot() : null; pushUndo(); fn();
    if (pins) { const bad = doc.pinViolations(pins); if (bad.length) { restore(pre); S.undo.pop(); changed(); toast('Đối tượng đang được ghim, không sửa/xóa/dời được. Bỏ ghim trước (Sửa đổi ▸ Bỏ ghim).', 'err'); return; } }
    changed();
  }
  function changed() { rebuild(); renderAll(); }
  function toast(msg, kind) { const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 4200); }

  /* ---------- three.js ---------- */
  const vp = $('#vp'), canvas = $('#gl');
  let renderer = null;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); } catch (e) { renderer = null; }
  if (!renderer) { $('#noGl').hidden = false; }
  const scene = new T.Scene(); scene.background = new T.Color(0x1a2130);
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x3a4252, 0.85)); const sun = new T.DirectionalLight(0xffffff, 0.85); sun.position.set(6, 12, 8); scene.add(sun);
  const persp = new T.PerspectiveCamera(45, 1, 0.1, 3000), ortho = new T.OrthographicCamera(-1, 1, 1, -1, -500, 1500);
  let cam = persp;
  const gridGroup = new T.Group(); { const g1 = new T.GridHelper(400, 400, 0x33405a, 0x283246), g2 = new T.GridHelper(400, 40, 0x4a5a7c, 0x4a5a7c); g2.position.y = 0.001; gridGroup.add(g1, g2);
    const ax = new T.Group(), mk = (c, a, b) => { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(...a), new T.Vector3(...b)]); return new T.Line(g, new T.LineBasicMaterial({ color: c })); };
    ax.add(mk(0xe5484d, [0, 0.002, 0], [3, 0.002, 0]), mk(0x46c37b, [0, 0.002, 0], [0, 0.002, -3]), mk(0x4c8dff, [0, 0, 0], [0, 3, 0])); gridGroup.add(ax); }
  scene.add(gridGroup);
  const wallsGroup = new T.Group(), ghostGroup = new T.Group(), gridsGroup = new T.Group(), knifeGroup = new T.Group(); scene.add(wallsGroup, ghostGroup, gridsGroup, knifeGroup);
  const V = { tx: 0, ty: 0, tz: 0, yaw: -0.65, pitch: 0.55, dist: 16, half: 7 };
  const VIEWS = new Proxy({ '3d': '3D', plan: 'Mặt bằng', front: 'Mặt đứng trước', right: 'Mặt đứng phải', back: 'Mặt đứng sau', left: 'Mặt đứng trái' }, { get: (t, k) => (k in t ? t[k] : /^sec:/.test(k) ? (doc.section(+k.slice(4)) || {}).name : /^sheet:/.test(k) ? (doc.sheet(+k.slice(6)) || {}).name : /^sch:/.test(k) ? (doc.schedule(+k.slice(4)) || {}).name : undefined) });
  const ODIR = { plan: [[0, 100, 0], [0, 0, -1]], front: [[0, 0, 100], [0, 1, 0]], back: [[0, 0, -100], [0, 1, 0]], right: [[100, 0, 0], [0, 1, 0]], left: [[-100, 0, 0], [0, 1, 0]] };
  let dirty = true; const redraw = () => { dirty = true; };
  function size() { return [Math.max(1, vp.clientWidth), Math.max(1, vp.clientHeight)]; }
  function placeCamera() {
    if (isVec()) return;
    const [w, h] = size(), asp = w / h;
    if (S.view === '3d') {
      const cp = Math.cos(V.pitch), px = V.tx + V.dist * cp * Math.sin(V.yaw), py = V.ty + V.dist * Math.sin(V.pitch), pz = V.tz + V.dist * cp * Math.cos(V.yaw);
      if (S.persp3d) { persp.aspect = asp; persp.up.set(0, 1, 0); persp.position.set(px, py, pz); persp.lookAt(V.tx, V.ty, V.tz); persp.updateProjectionMatrix(); persp.updateMatrixWorld(); cam = persp; }
      else { // 3D trực giao (mặc định, như Revit): cùng khung nhìn với phối cảnh tại tâm, không có điểm tụ
        const half = V.dist * Math.tan((persp.fov * Math.PI / 180) / 2); ortho.left = -half * asp; ortho.right = half * asp; ortho.top = half; ortho.bottom = -half; ortho.near = -3000; ortho.far = 6000; ortho.up.set(0, 1, 0);
        ortho.position.set(px, py, pz); ortho.lookAt(V.tx, V.ty, V.tz); ortho.updateProjectionMatrix(); ortho.updateMatrixWorld(); cam = ortho;
      }
    } else {
      const [off, up] = ODIR[S.view]; ortho.near = -500; ortho.far = 1500; ortho.left = -V.half * asp; ortho.right = V.half * asp; ortho.top = V.half; ortho.bottom = -V.half; ortho.up.set(up[0], up[1], up[2]);
      ortho.position.set(V.tx + off[0], V.ty + off[1], V.tz + off[2]); ortho.lookAt(V.tx, V.ty, V.tz); ortho.updateProjectionMatrix(); ortho.updateMatrixWorld(); cam = ortho;
    }
  }
  function resize() { if (!renderer) return; const [w, h] = size(); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); redraw(); }
  function loop() { requestAnimationFrame(loop); if (!renderer || !dirty) return; dirty = false; placeCamera(); renderer.render(scene, cam); updateOverlay(); }
  new ResizeObserver(resize).observe(vp);

  function bbox() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, hmax = 0, any = false; const add = (q) => { if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return; any = true; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); };
    for (const w of doc.walls.filter(ph)) { add(w.a); add(w.b); hmax = Math.max(hmax, doc.wallZ(w).z1); }
    for (const f of doc.floors) { f.pts.forEach(add); hmax = Math.max(hmax, doc.floorZ(f).z1); } for (const c of doc.columns) { add(c.p); hmax = Math.max(hmax, doc.columnZ(c).z1); }
    for (const t of doc.curtains) { add(t.a); add(t.b); hmax = Math.max(hmax, doc.curtainZ(t).z1); } for (const c of doc.comps) add(c.p); for (const s2 of doc.stairs) { add(s2.a); add(s2.b); } for (const r of doc.railings) { add(r.a); add(r.b); }
    for (const u of doc.unders) { if (u.kind === 'img') { add(u.p); add([u.p[0] + u.w, u.p[1] + u.h]); } else if (u.bb) { add([u.bb[0] + u.p[0], u.bb[1] + u.p[1]]); add([u.bb[2] + u.p[0], u.bb[3] + u.p[1]]); } }
    return any ? { x0, y0, x1, y1, hmax: hmax || 3000 } : { x0: -5000, y0: -5000, x1: 5000, y1: 5000, hmax: 3000 };
  }
  function fit() {
    if (isVec()) { vecRender(true); return; }
    const b = bbox(), cx = (b.x0 + b.x1) / 2 * MM, cy = (b.y0 + b.y1) / 2 * MM, ex = Math.max((b.x1 - b.x0) * MM, 3), ey = Math.max((b.y1 - b.y0) * MM, 3), hh = b.hmax * MM, [w, h] = size(), asp = w / h;
    V.tx = cx; V.tz = -cy; V.ty = S.view === '3d' || S.view === 'plan' ? 0 : hh / 2;
    if (S.view === '3d') V.dist = Math.max(ex, ey, hh) * 1.9 + 4;
    else { const ww = S.view === 'plan' ? ex : (S.view === 'front' || S.view === 'back' ? ex : ey), hh2 = S.view === 'plan' ? ey : hh; V.half = Math.max(hh2 / 2, ww / 2 / asp) * 1.25 + 0.5; }
    redraw();
  }
  let hidC = null; const hidSet = () => { if (hidC && hidC.doc === doc && hidC.st === S.hst) return hidC; const set = new Set(), walls = new Set(); for (const k of (S.iso || S.hk || [])) { const e = doc.elemOf(k); if (e) { set.add(e); if (k[0] === 'w') walls.add(e.id); } } for (const o of doc.openings) if (walls.has(o.wall)) set.add(o); hidC = { doc, st: S.hst, set }; return hidC; };
  const hidOk = (e) => { if (!S.iso && !(S.hk && S.hk.length)) return true; const h = hidSet().set.has(e); return S.iso ? h : !h; };
  const ph = (e) => doc.phaseOk(e, doc.viewProp(vkey()).phaseFilter) && hidOk(e);
  const isSec = () => /^sec:/.test(S.view), curSec = () => (isSec() ? doc.section(+S.view.slice(4)) : null), isSheet = () => /^sheet:/.test(S.view), curSheet = () => (isSheet() ? doc.sheet(+S.view.slice(6)) : null), isSch = () => /^sch:/.test(S.view), curSch = () => (isSch() ? doc.schedule(+S.view.slice(4)) : null), isVec = () => isSec() || isSheet() || isSch();
  const DR = (typeof KMBim !== 'undefined' && KMBim.draw) || null;
  function sheetRender(fitIt) {
    const box = $('#vec'), sh = curSheet(); if (!sh || !DR) return; const r = DR.sheetSvg(doc, sh, { sel: S.vpSel });
    if (fitIt || !S.vv || S.vv.id !== S.view) S.vv = { id: S.view, x: -10, y: -10, w: r.W + 20, h: r.H + 20 };
    box.style.background = '#6b7078';
    box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + S.vv.x.toFixed(2) + ' ' + S.vv.y.toFixed(2) + ' ' + S.vv.w.toFixed(2) + ' ' + S.vv.h.toFixed(2) + '" preserveAspectRatio="xMidYMid meet"><defs>' + r.defs + '</defs><rect x="0" y="0" width="' + r.W + '" height="' + r.H + '" fill="#fff"/>' + r.g + '</svg>';
  }
  const CSV = (rows) => rows.map((r) => r.map((c) => '"' + String(c === undefined ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  function schedRender() {
    const box = $('#vec'), sc = curSch(); box.style.background = '#fff'; box.style.overflow = 'auto'; S.vv = null; if (!sc) { box.innerHTML = ''; return; }
    const d = doc.scheduleData(sc.cat), num = (v) => typeof v === 'number';
    box.innerHTML = '<div class="schw"><div class="schh"><b>' + esc(sc.name) + '</b><span class="sp"></span><button class="btn" data-schact="csv">Xuất CSV</button><button class="btn" data-schact="print">In</button><button class="btn" data-schact="del">Xóa bảng</button></div><table class="sch"><thead><tr>' + d.cols.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + (d.rows.length ? d.rows.map((r) => '<tr>' + r.map((c) => '<td' + (num(c) ? ' class="n"' : '') + '>' + esc(c === undefined ? '' : String(c).replace('.', ',')) + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + d.cols.length + '" class="emp">Chưa có đối tượng nào thuộc loại này.</td></tr>') + '</tbody>' + (d.tot && d.rows.length ? '<tfoot><tr>' + d.tot.map((c) => '<td class="n"><b>' + esc(String(c).replace('.', ',')) + '</b></td>').join('') + '</tr></tfoot>' : '') + '</table></div>';
  }
  function vecRender(fitIt) {
    if (isSch()) return schedRender();
    $('#vec').style.overflow = 'hidden';
    if (isSheet()) return sheetRender(fitIt);
    $('#vec').style.background = '#fff';
    const box = $('#vec'), sec = curSec(); if (!sec || !DR) return;
    const N = doc.viewProp(vkey()).scale || 100, sc = DR.render(doc, { kind: 'section', section: sec, flip: sec.flip }, { viewProp: doc.viewProp(vkey()), scale: N }), o = DR.toSvgGroup(sc, N);
    if (fitIt || !S.vv || S.vv.id !== S.view) S.vv = { id: S.view, x: -12, y: -12, w: o.w + 24, h: o.h + 24 };
    S.vecSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + S.vv.x.toFixed(2) + ' ' + S.vv.y.toFixed(2) + ' ' + S.vv.w.toFixed(2) + ' ' + S.vv.h.toFixed(2) + '" preserveAspectRatio="xMidYMid meet"><defs>' + o.defs + '</defs><g>' + o.g + '</g><text x="0" y="' + (o.h + 8).toFixed(1) + '" font-size="4" font-family="Arial,sans-serif" font-weight="bold">' + esc(sec.name) + '</text><text x="0" y="' + (o.h + 12.5).toFixed(1) + '" font-size="2.6" font-family="Arial,sans-serif">Tỷ lệ 1 : ' + N + '</text></svg>';
    box.innerHTML = S.vecSvg;
  }
  function vecSync() {
    const on = isVec(), box = $('#vec'); box.hidden = !on; for (const id of ['#gl', '#planSvg', '#bubbles', '#dimSvg']) $(id).style.visibility = on ? 'hidden' : '';
    if (on) { S.esel = null; S.sel = []; if (!isSheet()) S.vpSel = null; vecRender(false); } else $('#vec').style.overflow = 'hidden';
  }
  (function vecEvents() {
    const box = $('#vec'); let pan = null;
    const svg = () => box.querySelector('svg'), vb = () => S.vv, apply = () => { const s = svg(); if (s && S.vv) s.setAttribute('viewBox', S.vv.x + ' ' + S.vv.y + ' ' + S.vv.w + ' ' + S.vv.h); };
    const toDoc = (e) => { const s = svg(), r = s.getBoundingClientRect(), v = vb(), k = Math.min(r.width / v.w, r.height / v.h), ox = (r.width - v.w * k) / 2, oy = (r.height - v.h * k) / 2; return { k, x: v.x + (e.clientX - r.left - ox) / k, y: v.y + (e.clientY - r.top - oy) / k }; };
    box.addEventListener('wheel', (e) => { if (!S.vv) return; e.preventDefault(); const p = toDoc(e), f = e.deltaY < 0 ? 0.85 : 1 / 0.85; S.vv.x = p.x - (p.x - S.vv.x) * f; S.vv.y = p.y - (p.y - S.vv.y) * f; S.vv.w *= f; S.vv.h *= f; apply(); }, { passive: false });
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (!S.vv || e.button !== 0 && e.button !== 1) return;
      if (isSheet() && e.button === 0 && S.tool === 'select') {
        const el = e.target.closest('[data-vp]'), id = el ? +el.dataset.vp : null; if (id !== S.vpSel) { S.vpSel = id; sheetRender(false); renderProps(); }
        if (el) { const vp = curSheet().views.find((v) => v.id === id), p = toDoc(e); drag = { id, ox: vp.x, oy: vp.y, sx: p.x, sy: p.y, nx: vp.x, ny: vp.y, moved: false }; box.setPointerCapture(e.pointerId); return; }
      }
      pan = { x: e.clientX, y: e.clientY, v: Object.assign({}, S.vv), k: toDoc(e).k }; box.classList.add('pan'); box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', (e) => { if (drag) { const p = toDoc(e); drag.nx = Math.round((drag.ox + p.x - drag.sx) * 2) / 2; drag.ny = Math.round((drag.oy + p.y - drag.sy) * 2) / 2; drag.moved = true; const g = box.querySelector('[data-vp="' + drag.id + '"]'); if (g) g.setAttribute('transform', 'translate(' + drag.nx + ',' + drag.ny + ')'); return; } if (!pan) return; S.vv.x = pan.v.x - (e.clientX - pan.x) / pan.k; S.vv.y = pan.v.y - (e.clientY - pan.y) / pan.k; apply(); });
    box.addEventListener('pointerup', () => { if (drag) { const d = drag; drag = null; if (d.moved) commit(() => doc.setViewport(curSheet().id, d.id, { x: d.nx, y: d.ny })); return; } pan = null; box.classList.remove('pan'); });
  })();
  /* ---------- tab view (kiểu Revit): mỗi view mở là một tab, nhớ camera ---------- */
  S.tabs = []; S.tab = 0;
  const tabKeyEq = (t, v, lv) => t.view === v && (v !== 'plan' || t.lv === lv);
  const viewOk = (v) => !((/^sec:/.test(v) && !doc.section(+v.slice(4))) || (/^sheet:/.test(v) && !doc.sheet(+v.slice(6))) || (/^sch:/.test(v) && !doc.schedule(+v.slice(4))));
  function tabSave() { const t = S.tabs[S.tab]; if (!t || t.view !== S.view) return; t.cam = Object.assign({}, V); t.vv = S.vv ? Object.assign({}, S.vv) : null; if (S.view === 'plan') t.lv = S.planLevel; }
  function pruneTabs() {
    const act = S.tabs[S.tab]; if (act && act.view === S.view && S.view === 'plan') act.lv = S.planLevel;
    const seen = [], list = (act ? [act] : []).concat(S.tabs.filter((t) => t !== act));
    for (const t of list) { if (!viewOk(t.view)) continue; if (!doc.levels.some((l) => l.id === t.lv)) t.lv = doc.levels[0].id; if (seen.some((q) => tabKeyEq(q, t.view, t.lv))) continue; seen.push(t); }
    S.tabs = S.tabs.filter((t) => seen.includes(t)); let i = S.tabs.findIndex((t) => tabKeyEq(t, S.view, S.planLevel));
    if (i < 0) { S.tabs.push({ view: S.view, lv: S.planLevel, cam: null, vv: null }); i = S.tabs.length - 1; } S.tab = i;
  }
  function tabLabel(t) { const base = VIEWS[t.view] || t.view; if (t.view !== 'plan') return base; const l = doc.levels.find((q) => q.id === t.lv); return base + (l ? ' – ' + l.name : ''); }
  function renderTabs() {
    const el = $('#vtabs'); if (!el) return;
    el.innerHTML = S.tabs.map((t, i) => '<div class="vt' + (i === S.tab ? ' on' : '') + '" data-vt="' + i + '" title="' + esc(tabLabel(t)) + '"><span class="vtl">' + esc(tabLabel(t)) + '</span><span class="vtx" data-vtx="' + i + '" title="Đóng tab">×</span></div>').join('');
    const on = el.querySelector('.vt.on'); if (on && on.scrollIntoView) { const l = on.offsetLeft, r = l + on.offsetWidth; if (l < el.scrollLeft) el.scrollLeft = l; else if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth; }
  }
  function closeTab(i) {
    if (S.tabs.length <= 1) return toast('Phải giữ lại ít nhất một tab.', 'err'); tabSave(); const wasAct = i === S.tab, t = S.tabs[i]; S.tabs.splice(i, 1);
    if (!wasAct) { S.tab = S.tabs.indexOf(S.tabs.find((q) => q.view === S.view && (S.view !== 'plan' || q.lv === S.planLevel))); renderTabs(); return; }
    const n = S.tabs[Math.min(i, S.tabs.length - 1)]; S.tab = -1; setView(n.view, false, n.view === 'plan' ? n.lv : 0);
  }
  function setView(v, noFit, lv) {
    if (!viewOk(v)) v = 'plan'; const lvl = lv || S.planLevel; tabSave(); const same = S.view === v && (v !== 'plan' || S.planLevel === lvl) && S.tabs[S.tab] && S.tabs[S.tab].view === v;
    let idx = S.tabs.findIndex((t) => tabKeyEq(t, v, lvl)), fresh = false; if (idx < 0) { S.tabs.push({ view: v, lv: lvl, cam: null, vv: null }); idx = S.tabs.length - 1; fresh = true; }
    S.tab = idx; const t = S.tabs[idx]; S.view = v; if (lv) S.planLevel = lv; else if (v === 'plan' && !fresh) S.planLevel = t.lv;
    if (!fresh && !same && t.cam) { Object.assign(V, t.cam); S.vv = t.vv; noFit = true; }
    vecSync(); if (!noFit) fit(); rebuild(); syncView(); renderBrowser(); renderProps(); renderTabs(); redraw();
  }

  /* ---------- dựng khối tường ---------- */
  function disposeGroup(g) { for (const c of g.children.slice()) { g.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } }
  function prism(poly, hMm, color, opts) {
    const sh = new T.Shape(poly.map((p) => new T.Vector2(p[0] * MM, p[1] * MM))), geo = new T.ExtrudeGeometry(sh, { depth: hMm * MM, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const mat = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0, wireframe: S.wire }, opts || {}));
    return { geo, mesh: new T.Mesh(geo, mat) };
  }
  /* ---------- lưới trục: đường nét đứt + bong bóng tên ở hai đầu ---------- */
  let bubs = [];
  function rebuildGrids() {
    disposeGroup(gridsGroup); for (const b of bubs) b.el.remove(); bubs = []; const host = $('#bubbles');
    if (vis('grids')) for (const g of doc.grids) {
      const on = S.gsel === g.id, pts = doc.gridPoints(g).map((q) => new T.Vector3(q[0] * MM, 0.004, -q[1] * MM)), ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: on ? 0x6aa6ff : 0xe0566e, dashSize: 0.5, gapSize: 0.12 }));
      ln.computeLineDistances(); ln.userData.gid = g.id; ln.userData.on = on; gridsGroup.add(ln);
      [['a', g.bub[0]], ['b', g.bub[1]]].forEach(([end, vis]) => { if (!vis) return; const el = document.createElement('div'); el.className = 'bub' + (on ? ' on' : ''); el.textContent = g.name; el.dataset.gid = g.id; host.appendChild(el); bubs.push({ el, g, end }); });
    }
  }
  function updateBubbles() {
    for (const b of bubs) {
      const pts = doc.gridPoints(b.g), P = b.end === 'a' ? pts[0] : pts[pts.length - 1], Q = b.end === 'a' ? pts[1] : pts[pts.length - 2], sp = proj3(P[0], P[1], 0), sq = proj3(Q[0], Q[1], 0);
      let dx = sp[0] - sq[0], dy = sp[1] - sq[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const off = (S.ann ? S.ann.bub : 22) * 0.75; b.el.style.left = sp[0] + dx * off + 'px'; b.el.style.top = sp[1] + dy * off + 'px';
    }
  }
  function hitGrid(e) { // chọn lưới trục bằng cách bấm gần đường (≤7px)
    placeCamera(); const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 7;
    for (const g of doc.grids) { const pts = doc.gridPoints(g).map((q) => proj3(q[0], q[1], 0)); for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(x - (a[0] + dx * u), y - (a[1] + dy * u)); if (d < bd) { bd = d; best = g.id; } } }
    return best;
  }
  /* ---------- rê chuột vào vật thể: sáng các cạnh để báo đang trỏ vào vật thể đó ---------- */
  const HOVER_EDGE = 0x22c7ff, HOVER_GRID = 0x22c7ff;
  function applyHover() {
    for (const c of wallsGroup.children) {
      if (c.isMesh) { const hv = c.userData.key ? S.hoverE === c.userData.key : S.hoverW !== null && c.userData.id === S.hoverW; if (!c.userData.on && c.material.emissive) c.material.emissive.setHex(hv ? 0x0a3a55 : 0x000000); continue; }
      let hv, on; if (c.userData.ekey) { hv = S.hoverE === c.userData.ekey; on = S.esel === c.userData.ekey; } else if (c.userData.wid !== undefined) { hv = S.hoverW === c.userData.wid; on = S.sel.includes(c.userData.wid); } else continue;
      c.material.color.setHex(hv ? HOVER_EDGE : on ? 0x6aa6ff : edgeBase()); c.visible = S.showEdges || hv || S.view !== '3d';
    }
    for (const c of gridsGroup.children) { const hv = S.hoverG !== null && c.userData.gid === S.hoverG; c.material.color.setHex(hv ? HOVER_GRID : c.userData.on ? 0x6aa6ff : 0xe0566e); }
    for (const b of bubs) b.el.classList.toggle('hv', S.hoverG === b.g.id);
    redraw();
  }
  /* trong mặt bằng, cửa đi / cửa sổ chọn bằng hình 2D (vì khối cửa nằm dưới đoạn tường phía trên cửa) */
  const pinPoly = (p, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function hit2d(e) {
    if (S.view !== 'plan') return null; const raw = groundAt(e); if (!raw) return null; placeCamera();
    for (const o of doc.openings.filter(ph)) { if (!vis(o.kind === 'door' ? 'doors' : 'windows')) continue; const g = doc.openingGeom(o); if (!g) continue; const dx = (raw[0] - g.c[0]) * g.u[0] + (raw[1] - g.c[1]) * g.u[1], dy = (raw[0] - g.c[0]) * g.n[0] + (raw[1] - g.c[1]) * g.n[1], hi = Math.max(g.eL, g.eR) + 60, lo = Math.min(g.eL, g.eR) - 60; if (Math.abs(dx) <= o.w / 2 + 30 && dy >= (o.kind === 'door' ? lo - o.w : lo) && dy <= (o.kind === 'door' ? hi + o.w : hi)) { if (o.kind === 'door' || (dy >= lo && dy <= hi)) return 'o' + o.id; } }
    if (vis('sections')) { const tol = mmPerPx(raw) * 7; for (const s of doc.sections) { const ab = [s.b[0] - s.a[0], s.b[1] - s.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1], t = Math.max(0, Math.min(1, ((raw[0] - s.a[0]) * ab[0] + (raw[1] - s.a[1]) * ab[1]) / (L2 || 1))), d = Math.hypot(raw[0] - s.a[0] - ab[0] * t, raw[1] - s.a[1] - ab[1] * t); if (d <= tol) return 's' + s.id; } }
    const pin = (p, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    { const tol = mmPerPx(raw) * 7, seg = (a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1], t = Math.max(0, Math.min(1, ((raw[0] - a[0]) * ab[0] + (raw[1] - a[1]) * ab[1]) / (L2 || 1))); return Math.hypot(raw[0] - a[0] - ab[0] * t, raw[1] - a[1] - ab[1] * t); };
      if (vis('unders')) for (const u of doc.unders) if (u.base === S.planLevel) { const bb = u.kind === 'img' ? [u.p[0], u.p[1], u.p[0] + u.w, u.p[1] + u.h] : u.bb; if (bb && raw[0] >= bb[0] + u.p[0] * (u.kind === 'img' ? 0 : 1) && raw[0] <= bb[2] + u.p[0] * (u.kind === 'img' ? 0 : 1) && raw[1] >= bb[1] + u.p[1] * (u.kind === 'img' ? 0 : 1) && raw[1] <= bb[3] + u.p[1] * (u.kind === 'img' ? 0 : 1)) return 'u' + u.id; }
      if (vis('curtains')) for (const t of doc.curtains) if (t.base === S.planLevel && seg(t.a, t.b) <= tol) return 'v' + t.id;
      if (vis('shafts')) for (const s of doc.shafts) { const a = doc.level(s.base).elev, b = doc.level(s.top).elev, z = doc.level(S.planLevel).elev; if (z >= Math.min(a, b) - 1 && z <= Math.max(a, b) + 1 && pinPoly(raw, s.pts)) return 'g' + s.id; }
      if (vis('mlines')) for (const m of doc.mlines) if (m.base === S.planLevel && seg(m.a, m.b) <= tol) return 'l' + m.id;
      if (S.showRefs) for (const r of doc.refs) if (r.base === S.planLevel && seg(r.a, r.b) <= tol) return 'p' + r.id;
      if (vis('t3d')) for (const t of doc.texts3d) if (t.base === S.planLevel && pinPoly(raw, t3dOutline(t))) return 'x' + t.id;
      if (vis('comps')) for (const c of doc.comps) if (c.base === S.planLevel && pinPoly(raw, doc.compOutline(c))) return 'k' + c.id; }
    if (vis('notes')) { const tol = mmPerPx(raw) * 12; for (const n of doc.notes) { if (n.base !== S.planLevel) continue; const ps = n.pts.length ? n.pts : [n.p]; if (ps.some((q) => Math.hypot(q[0] - raw[0], q[1] - raw[1]) <= tol) || (n.kind === 'tag' && Math.hypot(n.p[0] - raw[0], n.p[1] - raw[1]) <= tol * 4)) return 'n' + n.id; } }
    if (vis('rooms')) for (const r of doc.rooms.filter(rmOn)) if (pin(raw, r.pts)) return 'm' + r.id;
    if (vis('areas')) for (const r of doc.areas.filter(rmOn)) if (pin(raw, r.pts)) return 'a' + r.id;
    { const tol = mmPerPx(raw) * 6; for (const s of doc.seps) { if (s.base !== S.planLevel) continue; const ab = [s.b[0] - s.a[0], s.b[1] - s.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1], t = Math.max(0, Math.min(1, ((raw[0] - s.a[0]) * ab[0] + (raw[1] - s.a[1]) * ab[1]) / (L2 || 1))); if (Math.hypot(raw[0] - s.a[0] - ab[0] * t, raw[1] - s.a[1] - ab[1] * t) <= tol) return 'q' + s.id; } }
    return null;
  }
  const KNIFE = 'url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2732%27 height=%2732%27 viewBox=%270 0 32 32%27><path d=%27M2 30 L6 18 L22 4 L28 10 L14 26 Z%27 fill=%27%23e8eef9%27 stroke=%27%23101722%27 stroke-width=%271.6%27 stroke-linejoin=%27round%27/><path d=%27M6 18 L14 26%27 stroke=%27%23101722%27 stroke-width=%271.6%27/><path d=%27M20 6 L26 12 L30 8 L24 2 Z%27 fill=%27%23c77d3a%27 stroke=%27%23101722%27 stroke-width=%271.4%27/></svg>") 3 29, crosshair';
  /* 3D: khung đường cắt vuông góc trên tiết diện tường tại điểm chuột (công cụ Tách) */
  function knife3d() {
    disposeGroup(knifeGroup); if (S.view !== '3d' || !(S.tool === 'split' || S.tool === 'splitg') || S.hoverW === null || !S.pvP) { redraw(); return; }
    const w = doc.wall(S.hoverW); if (!w) { redraw(); return; } const L = doc.length(w), t = doc.tOnWall(w, S.pvP), g = S.tool === 'splitg' ? S.sgap / 2 : 0, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], E = doc.edges(w), z = doc.wallZ(w);
    const bad = t - g < 50 || t + g > L - 50 || doc.openingsOf(w.id).some((o) => o.t + o.w / 2 > t - g && o.t - o.w / 2 < t + g), col = bad ? 0xff6b6b : 0x22c7ff, ext = 60;
    const P = (tt, d, zz) => new T.Vector3((w.a[0] + u[0] * tt + n[0] * d) * MM, zz * MM + 0.002, -(w.a[1] + u[1] * tt + n[1] * d) * MM);
    for (const tt of g ? [t - g, t + g] : [t]) { const pts = [P(tt, -E.eR - ext, z.z0), P(tt, E.eL + ext, z.z0), P(tt, E.eL + ext, z.z1), P(tt, -E.eR - ext, z.z1), P(tt, -E.eR - ext, z.z0)]; const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: col, depthTest: false })); ln.renderOrder = 10; knifeGroup.add(ln); }
    redraw();
  }
  function updateHover(e) {
    let w = null, g = null, el = null;
    if (e && !nav && !selBox && !zd && !gd) {
      placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0];
      if (hit) { if (hit.object.userData.key) el = hit.object.userData.key; else w = hit.object.userData.id; } else g = hitGrid(e);
      { const k2 = S.view === 'plan' ? hit2d(e) : null; if (k2) { el = k2; w = null; g = null; } }
    }
    if (w === S.hoverW && g === S.hoverG && el === S.hoverE) return; S.hoverW = w; S.hoverG = g; S.hoverE = el; applyHover();
    canvas.style.cursor = ((S.tool === 'split' || S.tool === 'splitg') && w !== null) ? KNIFE : (w !== null || g !== null || el !== null) ? 'pointer' : (S.tool === 'wall' || S.tool === 'grid' ? 'crosshair' : 'default');
  }
  canvas.addEventListener('pointerleave', () => { if (S.hoverW !== null || S.hoverG !== null || S.hoverE) { S.hoverW = null; S.hoverG = null; S.hoverE = null; applyHover(); } });
  $('#bubbles').addEventListener('pointerover', (e) => { const b = e.target.closest('.bub'); if (b && S.tool === 'select') { S.hoverW = null; S.hoverG = +b.dataset.gid; applyHover(); } });
  $('#bubbles').addEventListener('pointerout', (e) => { if (e.target.closest('.bub') && S.hoverG !== null) { S.hoverG = null; applyHover(); } });
  function selectDim(id) { S.esel = null; S.lsel = null; S.sel = []; S.gsel = null; S.dsel = id; rebuild(); renderAll(); }
  /* ---------- kích thước (annotate): chọn cạnh tham chiếu — rê chuột vào cạnh nào cạnh đó sáng lên ---------- */
  const sameRef = (a, b) => a && b && a.t === b.t && a.id === b.id && (a.e || 0) === (b.e || 0);
  function dimCands() {
    const out = []; for (const w of doc.walls.filter(ph)) { const P = doc.wallPolygon(w); for (let i = 0; i < 4; i++) out.push({ ref: { t: 'w', id: w.id, e: i }, a: P[i], b: P[(i + 1) % 4] }); }
    for (const g of doc.grids) if (g.kind === 'line') out.push({ ref: { t: 'g', id: g.id }, a: g.a, b: g.b }); return out;
  }
  function updateDimHover(e) {
    placeCamera(); const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 9;
    for (const c of dimCands()) { const a = proj3(c.a[0], c.a[1], 0), b = proj3(c.b[0], c.b[1], 0), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(x - (a[0] + dx * u), y - (a[1] + dy * u)); if (d < bd) { bd = d; best = c.ref; } }
    if (!sameRef(best, S.dhover) || (best === null) !== (S.dhover === null)) { S.dhover = best; redraw(); }
  }
  const sp2 = (q) => proj3(q[0], q[1], 0);
  /* Tỷ lệ view kiểu Revit: chữ và nét ghi chú có kích thước cố định trên giấy (mm), nên khi tỷ lệ đổi (1:50 → 1:200) hay thu phóng thì chữ / nét đổi theo */
  const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function annot() {
    let a = { fs: 12, lwc: 1, lwp: 1.1, lwd: 1, lwt: 1.6, bub: 22 };
    if (S.view !== '3d') { placeCamera(); const ppm = doc.viewProp(vkey()).scale / mmPerPx([0, 0]); a = { fs: clampN(ppm * 3, 7, 72), lwc: S.thin ? 1 : clampN(ppm * 0.5, 1.2, 10), lwp: clampN(ppm * 0.18, 0.7, 4), lwd: clampN(ppm * 0.13, 0.7, 2), lwt: clampN(ppm * 0.3, 1.2, 4), bub: clampN(ppm * 6, 16, 110) }; }
    const r = document.documentElement.style, o = S.ann || {}; for (const k of Object.keys(a)) if (o[k] !== a[k]) r.setProperty('--' + k, a[k].toFixed(2) + (k === 'fs' || k === 'bub' ? 'px' : '')); S.ann = a; return a;
  }
  function dimSvg(d, cls) {
    const g = doc.dimGeom(d); if (!g) return ''; const s1 = sp2(g.q1), s2 = sp2(g.q2), x1 = sp2(g.e1), x2 = sp2(g.e2), L = Math.hypot(s2[0] - s1[0], s2[1] - s1[1]) || 1, u = [(s2[0] - s1[0]) / L, (s2[1] - s1[1]) / L], n = [-u[1], u[0]], K = S.ann.fs / 12, tk = [(u[0] + n[0]) * 5 * K, (u[1] + n[1]) * 5 * K];
    const f = (v) => v.toFixed(1), ln = (a, b, c) => '<line' + (c ? ' class="' + c + '"' : '') + ' x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '"/>';
    let ang = Math.atan2(u[1], u[0]) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180; const mx = (s1[0] + s2[0]) / 2 + n[0] * -9 * K, my = (s1[1] + s2[1]) / 2 + n[1] * -9 * K;
    return '<g class="dim ' + (cls || '') + '"' + (d.id ? ' data-did="' + d.id + '"' : '') + '>' + ln(s1, s2, 'hit') + ln(x1, s1, 'ext') + ln(x2, s2, 'ext') + ln(s1, s2, 'dl') + ln([s1[0] - tk[0], s1[1] - tk[1]], [s1[0] + tk[0], s1[1] + tk[1]], 'tk') + ln([s2[0] - tk[0], s2[1] - tk[1]], [s2[0] + tk[0], s2[1] + tk[1]], 'tk')
      + '<text transform="translate(' + f(mx) + ' ' + f(my) + ') rotate(' + f(ang) + ')" text-anchor="middle">' + Math.round(g.value) + '</text></g>';
  }
  /* ---------- bản vẽ 2D: mặt bằng vẽ bằng nét trắng theo View Range (nét đậm ở chỗ bị cắt), mặt đứng có ẩn nét khuất + đường mức ---------- */
  let planHtmlLast = '';
  const fx = (q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1);
  const elemOf = (k) => (!k ? null : k[0] === 'f' ? doc.floor(+k.slice(1)) : k[0] === 'c' ? doc.column(+k.slice(1)) : k[0] === 't' ? doc.stair(+k.slice(1)) : k[0] === 'r' ? doc.railing(+k.slice(1)) : k[0] === 'm' ? doc.room(+k.slice(1)) : k[0] === 'a' ? doc.area(+k.slice(1)) : k[0] === 'q' ? doc.sep(+k.slice(1)) : k[0] === 'n' ? doc.note(+k.slice(1)) : k[0] === 'k' ? doc.comp(+k.slice(1)) : k[0] === 'g' ? doc.shaft(+k.slice(1)) : k[0] === 'u' ? doc.under(+k.slice(1)) : k[0] === 'v' ? doc.curtain(+k.slice(1)) : k[0] === 'l' ? doc.mline(+k.slice(1)) : k[0] === 'p' ? doc.refplane(+k.slice(1)) : k[0] === 'x' ? doc.t3d(+k.slice(1)) : k[0] === 'o' ? doc.opening(+k.slice(1)) : k[0] === 's' ? doc.section(+k.slice(1)) : null);
  const eCls = (k) => (S.esel === k ? ' sel' : '') + (S.hoverE === k ? ' hv' : '') + (() => { const E = elemOf(k); return E && doc.demolished(E) ? ' dem' : ''; })();
  const NOTE_T = { ntext: ['text', 1], ntag: ['tag', 1], nelev: ['elev', 1], ncoord: ['coord', 1], nslope: ['slope', 1], nrad: ['rad', 2], ndia: ['dia', 2], nang: ['ang', 3], narc: ['arc', 3] };
  function noteSvg(n, cls) {
    const K = S.ann.fs / 12, f1 = (v) => v.toFixed(1), Pq = (p) => sp2(p), txt = (q, s, dx, dy, anc) => '<text class="nt" x="' + f1(q[0] + (dx || 0) * K) + '" y="' + f1(q[1] + (dy || 0) * K) + '" text-anchor="' + (anc || 'start') + '" style="font-size:' + f1(S.ann.fs * 0.5) + 'px">' + esc(s) + '</text>', ln = (a, b, c) => '<path class="' + (c || 'nl') + '" d="M' + fx(a) + 'L' + fx(b) + '"/>';
    const T = doc.noteText(n); let h = '';
    const arc = (c, r, a0, d) => { const pts = []; for (let i = 0; i <= 28; i++) { const a = a0 + d * i / 28; pts.push(Pq([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)])); } return '<path class="nl" d="M' + pts.map(fx).join('L') + '"/>'; };
    if (n.kind === 'text') h = txt(Pq(n.p), T, 0, 4, 'start');
    else if (n.kind === 'tag') { const c = doc.elemCenter(n.target); if (!c) return ''; h = ln(Pq(c), Pq(n.p)) + '<circle class="nd" cx="' + f1(Pq(c)[0]) + '" cy="' + f1(Pq(c)[1]) + '" r="' + f1(2.5 * K) + '"/>' + txt(Pq(n.p), T, 3, -3, 'start'); }
    else if (n.kind === 'elev' || n.kind === 'coord' || n.kind === 'slope') { const q = Pq(n.p), r = 4 * K; h = '<circle class="nl" cx="' + f1(q[0]) + '" cy="' + f1(q[1]) + '" r="' + f1(r) + '"/>' + ln([q[0] - r * 1.6, q[1]], [q[0] + r * 1.6, q[1]]) + ln([q[0], q[1] - r * 1.6], [q[0], q[1] + r * 1.6]) + txt(q, T, 8, -6, 'start'); }
    else if (n.kind === 'rad' || n.kind === 'dia') { const c = n.pts[0], a = n.pts[1]; if (!a) return ''; const q0 = Pq(n.kind === 'dia' ? [2 * c[0] - a[0], 2 * c[1] - a[1]] : c), q1 = Pq(a), L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1, u = [(q1[0] - q0[0]) / L, (q1[1] - q0[1]) / L], hd = (e, sg) => ln(e, [e[0] - sg * u[0] * 7 * K + u[1] * 3 * K, e[1] - sg * u[1] * 7 * K - u[0] * 3 * K]) + ln(e, [e[0] - sg * u[0] * 7 * K - u[1] * 3 * K, e[1] - sg * u[1] * 7 * K + u[0] * 3 * K]); h = ln(q0, q1) + hd(q1, 1) + (n.kind === 'dia' ? hd(q0, -1) : '<circle class="nd" cx="' + f1(q0[0]) + '" cy="' + f1(q0[1]) + '" r="' + f1(2 * K) + '"/>') + txt([(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], T, 4, -5, 'start'); }
    else if (n.kind === 'ang' || n.kind === 'arc') {
      const c = n.pts[0], a = n.pts[1], b = n.pts[2]; if (!a) return ''; if (!b) return ln(Pq(c), Pq(a), 'nl dash');
      const a0 = Math.atan2(a[1] - c[1], a[0] - c[0]), a1 = Math.atan2(b[1] - c[1], b[0] - c[0]), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, ra = Math.hypot(a[0] - c[0], a[1] - c[1]), rb = Math.hypot(b[0] - c[0], b[1] - c[1]), r = n.kind === 'arc' ? ra : Math.min(ra, rb) * 0.6, mid = a0 + d / 2;
      h = ln(Pq(c), Pq(a), 'nl dash') + ln(Pq(c), Pq(b), 'nl dash') + arc(c, r, a0, d) + txt(Pq([c[0] + r * 1.12 * Math.cos(mid), c[1] + r * 1.12 * Math.sin(mid)]), T, 0, 4, 'middle');
    }
    return '<g class="nte' + (cls || '') + '">' + h + '</g>';
  }
  function notesSvg() {
    let h = ''; if (vis('notes')) for (const n of doc.notes) if (n.base === S.planLevel) h += noteSvg(n, eCls('n' + n.id));
    const NT = NOTE_T[S.tool]; if (NT && S.np && S.np.length && S.curP && NT[0] !== 'tag') { const need = NT[1], pts = S.np.concat([S.curP]); h += noteSvg({ kind: pts.length < need ? 'rad' : NT[0], base: S.planLevel, pts, p: S.curP, text: '' }, ' ghostn'); }
    return h;
  }
  const T3C = new Map();
  function t3dRects(t) {
    const key = t.text + '|' + t.size; if (T3C.has(key)) return T3C.get(key); const R = 28, cv = document.createElement('canvas'), cx = cv.getContext('2d'); cx.font = 'bold ' + R + 'px Arial,sans-serif'; const wpx = Math.max(4, Math.ceil(cx.measureText(t.text).width) + 4); cv.width = wpx; cv.height = Math.ceil(R * 1.4);
    cx.font = 'bold ' + R + 'px Arial,sans-serif'; cx.fillStyle = '#000'; cx.textBaseline = 'alphabetic'; cx.fillText(t.text, 2, R); const dt = cx.getImageData(0, 0, cv.width, cv.height).data, sc = t.size / R, rects = [];
    for (let y = 0; y < cv.height; y++) { let x = 0; while (x < cv.width) { if (dt[(y * cv.width + x) * 4 + 3] > 110) { let x1 = x; while (x1 < cv.width && dt[(y * cv.width + x1) * 4 + 3] > 110) x1++; rects.push({ x0: x * sc, x1: x1 * sc, z0: (R - y - 1) * sc, z1: (R - y) * sc }); x = x1; } else x++; } }
    const r = { rects, w: wpx * sc, h: cv.height * sc }; T3C.set(key, r); return r;
  }
  const t3dFrame = (t) => { const a = (t.rot || 0) * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]]; return { u, n, W: (p, x, y) => [p[0] + u[0] * x + n[0] * y, p[1] + u[1] * x + n[1] * y] }; };
  const t3dOutline = (t) => { const r = t3dRects(t), F = t3dFrame(t); return [F.W(t.p, 0, -t.thick / 2), F.W(t.p, r.w, -t.thick / 2), F.W(t.p, r.w, t.thick / 2 + 60), F.W(t.p, 0, t.thick / 2 + 60)]; };
  function mergedBoxGeo(list) { const pos = []; for (const b of list) { const g = new T.BoxGeometry(b.sx * MM, b.sy * MM, b.sz * MM); g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(b.cx * MM, b.cy * MM, b.cz * MM), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), b.ry || 0), new T.Vector3(1, 1, 1))); const ng = g.toNonIndexed(); for (const v of ng.attributes.position.array) pos.push(v); g.dispose(); ng.dispose(); } const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.computeVertexNormals(); return out; }
  function modelPlanSvg(under) {
    let h = ''; const on = (e) => e.base === S.planLevel && ph(e);
    if (under) {
      for (const u of doc.unders) { if (u.base !== S.planLevel || !vis('unders')) continue; const k = 'u' + u.id, p0 = sp2(u.p), p1 = sp2([u.p[0] + u.w, u.p[1]]), p2 = sp2([u.p[0], u.p[1] + u.h]);
        if (u.kind === 'img') h += '<g class="und' + eCls(k) + '" opacity="' + u.opacity + '"><image href="' + u.data + '" width="1" height="1" preserveAspectRatio="none" transform="matrix(' + [p1[0] - p0[0], p1[1] - p0[1], p0[0] - p2[0], p0[1] - p2[1], p2[0], p2[1]].map((v) => v.toFixed(3)).join(' ') + ')"/><path class="ufr" d="M' + [p0, p1, [p1[0] + p2[0] - p0[0], p1[1] + p2[1] - p0[1]], p2].map(fx).join('L') + 'Z"/></g>';
        else h += '<g class="und cad' + eCls(k) + '" opacity="' + u.opacity + '"><path d="' + u.lines.map((pl) => 'M' + pl.map((q) => fx(sp2([q[0] + u.p[0], q[1] + u.p[1]]))).join('L')).join('') + '"/></g>'; }
      if (S.showRefs) for (const r of doc.refs) if (r.base === S.planLevel) h += '<g class="refl' + eCls('p' + r.id) + '"><path d="M' + fx(sp2(r.a)) + 'L' + fx(sp2(r.b)) + '"/><text x="' + sp2(r.a)[0].toFixed(1) + '" y="' + (sp2(r.a)[1] - 4).toFixed(1) + '">' + esc(r.name) + '</text></g>'; return h; }
    if (S.tool === 'mgroup' || (S.tool === 'select' && S.mgs)) { const keys = S.tool === 'mgroup' ? (S.gp || []) : (doc.mgroup(S.mgs) || { members: [] }).members; for (const k of keys) { if (k[0] === 'w') { const w = doc.wall(+k.slice(1)); if (w) { const a = sp2(w.a), b = sp2(w.b); h += '<g class="gpl"><path d="M' + fx(a) + 'L' + fx(b) + '"/></g>'; } } else { const c = doc.elemCenter(k); if (c) { const q = sp2(c); h += '<g class="gpl"><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (S.ann.fs * 0.6).toFixed(1) + '"/></g>'; } } } }
    if (vis('shafts')) for (const s of doc.shafts) { const a = doc.level(s.base).elev, b = doc.level(s.top).elev, z = doc.level(S.planLevel).elev; if (z < Math.min(a, b) - 1 || z > Math.max(a, b) + 1) continue; const P = s.pts.map(sp2), q = P.map(fx).join('L'); h += '<g class="shf' + eCls('g' + s.id) + '"><path d="M' + q + 'Z' + P.map((p, i) => (i < 2 ? 'M' + fx(p) + 'L' + fx(P[(i + 2) % P.length]) : '')).join('') + '"/></g>'; }
    if (vis('curtains')) for (const t of doc.curtains.filter(on)) { const cb = doc.curtainBoxes(t), n = [-cb.u[1], cb.u[0]], pp = (s, d) => sp2([t.a[0] + cb.u[0] * s + n[0] * d, t.a[1] + cb.u[1] * s + n[1] * d]); let d = 'M' + fx(pp(0, -50)) + 'L' + fx(pp(cb.L, -50)) + 'M' + fx(pp(0, 50)) + 'L' + fx(pp(cb.L, 50)); if (t.mull) for (const b of cb.boxes) if (!b.glass && b.s1 - b.s0 < cb.L) { const s = (b.s0 + b.s1) / 2; d += 'M' + fx(pp(s, -50)) + 'L' + fx(pp(s, 50)); } h += '<g class="cur' + eCls('v' + t.id) + '"><path d="' + d + '"/></g>'; }
    if ((S.tool === 'face' || S.tool === 'dormer') && S.fhp && S.curP) { const a = S.fhp.p, b = S.curP; h += '<g class="shf"><path d="M' + [a, [b[0], a[1]], b, [a[0], b[1]]].map(sp2).map(fx).join('L') + 'Z"/></g>'; }
    if (S.tool === 'shaft' && S.shp && S.curP) { const a = S.shp, b = S.curP; h += '<g class="shf"><path d="M' + [a, [b[0], a[1]], b, [a[0], b[1]]].map(sp2).map(fx).join('L') + 'Z"/></g>'; }
    if (S.tool === 'curtain' && S.cup && S.curP) h += '<g class="cur"><path d="M' + fx(sp2(S.cup)) + 'L' + fx(sp2(S.curP)) + '"/></g>';
    if (vis('comps')) for (const c of doc.comps.filter(on)) h += '<g class="cmp' + eCls('k' + c.id) + '"><path class="pl" style="' + (styleOf() === 'shaded' ? 'fill:' + c.color + ';fill-opacity:.35' : 'fill:none') + '" d="M' + doc.compOutline(c).map(sp2).map(fx).join('L') + 'Z' + doc.compParts(c).map((q) => 'M' + q.poly.map(sp2).map(fx).join('L') + 'Z').join('') + '"/></g>';
    if (vis('mlines')) for (const m of doc.mlines.filter(on)) h += '<g class="mln' + eCls('l' + m.id) + '"><path d="M' + fx(sp2(m.a)) + 'L' + fx(sp2(m.b)) + '" style="stroke:' + m.color + '"/></g>';
    if (vis('t3d')) for (const t of doc.texts3d.filter(on)) { const o = t3dOutline(t), q = sp2(t.p), K = S.ann.fs * 0.9; h += '<g class="t3d' + eCls('x' + t.id) + '"><path d="M' + o.map(sp2).map(fx).join('L') + 'Z"/><text transform="translate(' + q[0].toFixed(1) + ' ' + (q[1] - 3).toFixed(1) + ') rotate(' + (-(t.rot || 0)).toFixed(1) + ')" style="font-size:' + K.toFixed(1) + 'px">' + esc(t.text) + '</text></g>'; }
    if (S.tool === 'comp' && S.curP) { const g = { p: S.curP, rot: S.cmp.rot, w: doc.COMP_DEF(S.cmp.kind).w, d: doc.COMP_DEF(S.cmp.kind).d }; h += '<g class="cmp ghostok"><path class="pl" d="M' + doc.compOutline(g).map(sp2).map(fx).join('L') + 'Z"/></g>'; }
    if (S.tool === 'mline' && S.mlp && S.curP) h += '<g class="mln"><path d="M' + fx(sp2(S.mlp)) + 'L' + fx(sp2(S.curP)) + '"/></g>';
    if (S.tool === 'ref' && S.rfp && S.curP) h += '<g class="refl"><path d="M' + fx(sp2(S.rfp)) + 'L' + fx(sp2(S.curP)) + '"/></g>';
    return h;
  }
  const rmOn = (r) => r.base === S.planLevel && ph(r);
  function roomsFill() {
    let h = '';
    if (vis('rooms')) for (const r of doc.rooms.filter(rmOn)) h += '<g class="rm' + eCls('m' + r.id) + '"><path class="rmf" style="fill:' + r.color + '" d="M' + r.pts.map(sp2).map(fx).join('L') + 'Z"/></g>';
    if (vis('areas')) for (const r of doc.areas.filter(rmOn)) h += '<g class="ar' + eCls('a' + r.id) + '"><path class="arf" d="M' + r.pts.map(sp2).map(fx).join('L') + 'Z"/></g>';
    for (const s of doc.seps) if (s.base === S.planLevel) h += '<g class="sepl' + eCls('q' + s.id) + '"><path d="M' + fx(sp2(s.a)) + 'L' + fx(sp2(s.b)) + '"/></g>';
    return h;
  }
  function roomsText() {
    let h = ''; const tx = (p, lines) => { const q = sp2(p); return lines.map((t, i) => '<text class="' + t[1] + '" x="' + q[0].toFixed(1) + '" y="' + (q[1] + (i - (lines.length - 1) / 2) * 13 + 4).toFixed(1) + '" text-anchor="middle">' + esc(t[0]) + '</text>').join(''); };
    if (vis('rooms')) for (const r of doc.rooms.filter(rmOn)) if (r.tag) h += '<g class="rmt">' + tx(doc.labelPoint(r.pts), [[r.name, 'b'], ['(' + r.num + ')', ''], [f2(doc.polyArea(r.pts) / 1e6) + ' m²', '']]) + '</g>';
    if (vis('areas')) for (const r of doc.areas.filter(rmOn)) if (r.tag) h += '<g class="rmt art">' + tx(doc.labelPoint(r.pts), [[(r.name || r.scheme), 'b'], [f2(doc.polyArea(r.pts) / 1e6) + ' m²', '']]) + '</g>';
    if (S.rprev && (S.tool === 'room' || S.tool === 'area')) h += '<g class="pw proj ghostok"><path class="pl" d="M' + S.rprev.map(sp2).map(fx).join('L') + 'Z"/></g>';
    if (S.tool === 'sep' && S.sp && S.curP) h += '<g class="sepl"><path d="M' + fx(sp2(S.sp)) + 'L' + fx(sp2(S.curP)) + '"/></g>';
    return h + notesSvg();
  }
  function planUnder(z) {
    let h = ''; if (!vis('floors')) return h;
    for (const f of doc.floors.filter(ph)) { let c = doc.classZ(doc.floorZ(f), S.planLevel, z); if (c === 'beyond') c = 'proj'; if (c) h += '<g class="pw ' + c + eCls('f' + f.id) + '"><path class="pl" d="M' + f.pts.map(sp2).map(fx).join('L') + 'Z"/></g>'; }
    return h;
  }
  /* ký hiệu cửa trong mặt bằng: khoét nền chỗ cửa, hai mép cửa, cửa sổ có 4 nét, cửa đi có cánh và cung mở */
  function openSym(o, g, cls, extra) {
    const pt = (b, du, dn) => sp2([b[0] + g.u[0] * du + g.n[0] * dn, b[1] + g.u[1] * du + g.n[1] * dn]), hi = Math.max(g.eL, g.eR), lo = Math.min(g.eL, g.eR), pf = (q) => fx(q), ln = (p, q) => 'M' + pf(p) + 'L' + pf(q);
    const cov = '<path class="ocov" d="M' + [pt(g.p0, 0, hi + 3), pt(g.p1, 0, hi + 3), pt(g.p1, 0, lo - 3), pt(g.p0, 0, lo - 3)].map(pf).join('L') + 'Z"/>';
    let d = ln(pt(g.p0, 0, lo), pt(g.p0, 0, hi)) + ln(pt(g.p1, 0, lo), pt(g.p1, 0, hi)), arc = '';
    if (o.kind === 'window' && o.open) { /* lỗ mở: chỉ có má */ } else if (o.kind === 'window') { const t = hi - lo; for (const dn of (doc.viewProp(vkey()).detail === 'coarse' ? [lo, hi] : [lo, hi, (lo + hi) / 2 - t / 6, (lo + hi) / 2 + t / 6])) d += ln(pt(g.p0, 0, dn), pt(g.p1, 0, dn)); }
    else {
      const hg = o.hand >= 0 ? g.p0 : g.p1, ot = o.hand >= 0 ? g.p1 : g.p0, sd = o.swing >= 0 ? 1 : -1, H = pt(hg, 0, 0), Ee = pt(hg, 0, sd * o.w), O = pt(ot, 0, 0), r = Math.hypot(Ee[0] - H[0], Ee[1] - H[1]), cr = (Ee[0] - H[0]) * (O[1] - H[1]) - (Ee[1] - H[1]) * (O[0] - H[0]);
      d += ln(H, Ee); arc = '<path class="pl arc" d="M' + pf(Ee) + 'A' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 0 ' + (cr > 0 ? 1 : 0) + ' ' + pf(O) + '"/>';
    }
    return { cov, sym: '<g class="pw ' + cls + ' opn' + (extra || '') + '"><path class="pl" d="' + d + '"/>' + arc + '</g>' };
  }
  function planOver(z) {
    let h = '', cov = '', sym = '';
    if (vis('railings')) for (const r of doc.railings.filter(ph)) {
      const cls = doc.classZ(doc.railZ(r), S.planLevel, z); if (!cls || cls === 'beyond') continue; const P = doc.railPoly(r).map(sp2).map(fx).join('L');
      h += '<g class="pw ' + (cls === 'cut' ? 'cut' : cls) + eCls('r' + r.id) + (doc.demolished(r) ? ' dem' : '') + '"><path class="pf" style="fill:' + r.color + ';fill-opacity:.85" d="M' + P + 'Z"/><path class="pl" d="M' + P + 'Z"/></g>';
    }
    if (vis('stairs')) for (const s of doc.stairs.filter(ph)) {
      const cls = doc.classZ(doc.stairZ(s), S.planLevel, z); if (!cls || cls === 'beyond') continue; const g = doc.stairGeom(s), Q = (p) => fx(sp2(p));
      h += '<g class="pw ' + (cls === 'cut' ? 'proj' : cls) + eCls('t' + s.id) + (doc.demolished(s) ? ' dem' : '') + '"><path class="pf" style="fill:' + s.color + ';fill-opacity:' + (styleOf() === 'shaded' ? '.5' : '0') + '" d="' + g.steps.map((st) => 'M' + st.poly.map(Q).join('L') + 'Z').join('') + '"/><path class="pl" d="' + (g.form === 'ramp' ? 'M' + g.outline.map(Q).join('L') + 'Z' : g.steps.map((st) => 'M' + st.poly.map(Q).join('L') + 'Z').join('')) + 'M' + g.line.map(Q).join('L') + '"/></g>';
    }
    if (vis('columns')) for (const c of doc.columns.filter(ph)) {
      const cls = doc.classZ(doc.columnZ(c), S.planLevel, z); if (!cls) continue; const P = doc.columnPolygon(c).map(sp2).map(fx).join('L'), fill = styleOf() === 'shaded' ? ' style="fill:' + c.color + ';fill-opacity:.85"' : '';
      h += '<g class="pw ' + cls + eCls('c' + c.id) + '">' + (cls === 'cut' ? '<path class="pf"' + fill + ' d="M' + P + 'Z"/>' : '') + '<path class="pl" d="M' + P + 'Z"/></g>';
    }
    for (const o of doc.openings.filter(ph)) {
      if (!vis(o.kind === 'door' ? 'doors' : 'windows')) continue; const w = doc.wall(o.wall), g = doc.openingGeom(o), wc = w && doc.planClass(w, S.planLevel, z); if (!g || !wc) continue;
      const r = openSym(o, g, wc === 'beyond' ? 'beyond' : 'proj', eCls('o' + o.id)); cov += r.cov; sym += r.sym;
    }
    if ((S.tool === 'door' || S.tool === 'window') && S.og) {
      const k = S.tool, o = Object.assign({ id: 0, kind: k, wall: S.og.w.id, t: S.og.t, hand: S.ohand || 1, swing: S.og.swing }, S.odef[k]), L = doc.length(S.og.w); o.t = Math.max(o.w / 2, Math.min(L - o.w / 2, o.t));
      const g = doc.openingGeom(o), ok = doc._openFits(o, o.t, 0); if (g) { const r = openSym(o, g, 'proj', ok ? ' ghostok' : ' ghostbad'); cov += r.cov; sym += r.sym; }
    }
    if (S.tool === 'align' && S.view === 'plan') { const ln = (c, col, da) => '<path d="M' + fx(sp2(c.a)) + 'L' + fx(sp2(c.b)) + '" style="fill:none;stroke:' + col + ';stroke-width:3.5;stroke-dasharray:' + da + ';vector-effect:non-scaling-stroke"/>'; if (S.alr) h += '<g>' + ln(S.alr, '#ffb020', 'none') + '</g>'; if (S.alh && !(S.alr && alKey(S.alr) === alKey(S.alh))) h += '<g>' + ln(S.alh, '#4ade80', '8 5') + '</g>'; }
    if (S.tool === 'column' && S.curP) { const P = doc.columnPolygon(Object.assign({ p: S.curP, rot: 0 }, S.cdef)).map(sp2).map(fx).join('L'); h += '<g class="pw proj ghostok"><path class="pl" d="M' + P + 'Z"/></g>'; }
    if (S.tool === 'railing' && S.rp && S.curP) { const pv = doc.railPoly({ a: S.rp, b: S.curP, t: S.rdef.t }); h += '<g class="pw proj ghostok"><path class="pl" d="M' + pv.map(sp2).map(fx).join('L') + 'Z"/></g>'; }
    if (S.tool === 'stair' && S.stp && S.curP) { const a0 = S.stp, b0 = S.curP; if (Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) > 50) { const g = doc.stairGeom({ a: a0, b: b0, w: S.sdef.w, base: S.planLevel, baseOff: 0, top: 'unc', h: S.sdef.h, riser: S.sdef.riser, form: S.sdef.form, flip: S.sdef.flip }); h += '<g class="pw proj ghostok"><path class="pl" d="' + g.steps.map((st) => 'M' + st.poly.map(sp2).map(fx).join('L') + 'Z').join('') + '"/></g>'; } }
    if (S.tool === 'floor' && S.fp && S.fp.length && S.curP) {
      const pts = S.fshape === 'rect' ? (() => { const a0 = S.fp[0], b0 = S.curP; return [[a0[0], a0[1]], [b0[0], a0[1]], [b0[0], b0[1]], [a0[0], b0[1]]]; })() : S.fp.concat([S.curP]);
      h += '<g class="pw proj ghostok"><path class="pl" d="M' + pts.map(sp2).map(fx).join('L') + (S.fshape === 'rect' || pts.length > 2 ? 'Z' : '') + '"/></g>';
    }
    if ((S.tool === 'move' || S.tool === 'copy') && S.emv && S.curP) { const a = sp2(S.emv.base), b = sp2(S.curP); h += '<g class="sec ghostok"><path class="sl" d="M' + fx(a) + 'L' + fx(b) + '"/></g>'; }
    if (vis('sections')) {
      const arrow = mmPerPx([0, 0]) * 16, one = (s, cls) => {
        const a = s.flip ? s.b : s.a, b = s.flip ? s.a : s.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], f = [-r[1], r[0]], P = (p) => fx(sp2(p));
        const tri = (e) => 'M' + P(e) + 'L' + P([e[0] + f[0] * arrow - r[0] * arrow * 0.35, e[1] + f[1] * arrow - r[1] * arrow * 0.35]) + 'L' + P([e[0] + f[0] * arrow + r[0] * arrow * 0.35, e[1] + f[1] * arrow + r[1] * arrow * 0.35]) + 'Z';
        const m = sp2([(a[0] + b[0]) / 2 - f[0] * arrow * 0.9, (a[1] + b[1]) / 2 - f[1] * arrow * 0.9]);
        return '<g class="sec ' + cls + '"><path class="sl" d="M' + P(a) + 'L' + P(b) + '"/><path class="sa" d="' + tri(a) + tri(b) + '"/><path class="sl" style="stroke-dasharray:none" d="M' + P(a) + 'L' + P([a[0] + f[0] * arrow, a[1] + f[1] * arrow]) + 'M' + P(b) + 'L' + P([b[0] + f[0] * arrow, b[1] + f[1] * arrow]) + '"/><text x="' + m[0].toFixed(1) + '" y="' + m[1].toFixed(1) + '">' + esc(s.name) + '</text></g>';
      };
      for (const s of doc.sections) h += one(s, eCls('s' + s.id).trim());
      if (S.tool === 'section' && S.secp && S.curP) h += one({ a: S.secp, b: S.curP, name: '', flip: false }, 'ghostok');
    }
    if (S.view === 'plan' && (S.tool === 'split' || S.tool === 'splitg') && S.pvP && S.hoverW !== null) { /* xem trước đường cắt (dao) */
      const w = doc.wall(S.hoverW); if (w) { const L = doc.length(w), t = doc.tOnWall(w, S.pvP), g = S.tool === 'splitg' ? S.sgap / 2 : 0, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], E = doc.edges(w), ext = Math.max(Math.abs(E.eL), Math.abs(E.eR)) + 180;
        const bad = t - g < 50 || t + g > L - 50 || doc.openingsOf(w.id).some((o) => o.t + o.w / 2 > t - g && o.t - o.w / 2 < t + g), at = (tt, d) => sp2([w.a[0] + u[0] * tt + n[0] * d, w.a[1] + u[1] * tt + n[1] * d]);
        const ln = (tt) => 'M' + fx(at(tt, -ext)) + 'L' + fx(at(tt, ext)); h += '<g class="knife' + (bad ? ' bad' : '') + '"><path d="' + (g ? ln(t - g) + ln(t + g) : ln(t)) + '"/>' + (g ? '<path class="kg" d="M' + [at(t - g, -E.eR), at(t + g, -E.eR), at(t + g, E.eL), at(t - g, E.eL)].map(fx).join('L') + 'Z"/>' : '') + '</g>'; } }
    if (S.view === 'plan' && S.tool === 'trim' && S.mp && S.pvP && S.hoverW !== null && S.hoverW !== S.mp.id) { /* xem trước nối góc: hai tường sau khi cắt/kéo tới giao điểm */
      const A = doc.wall(S.mp.id), B = doc.wall(S.hoverW); if (A && B) { const bk = [A.a.slice(), A.b.slice(), B.a.slice(), B.b.slice()]; let ok = false, PA = null, PB = null; try { ok = doc.trimCorner(A.id, S.mp.p, B.id, S.pvP); if (ok) { PA = doc.wallPolygon(A).map(sp2); PB = doc.wallPolygon(B).map(sp2); } } finally { A.a = bk[0]; A.b = bk[1]; B.a = bk[2]; B.b = bk[3]; }
        if (ok) for (const P of [PA, PB]) h += '<g class="trpv"><path d="M' + P.map(fx).join('L') + 'Z"/></g>'; else h += '<g class="trpv bad"><path d="M' + doc.wallPolygon(B).map(sp2).map(fx).join('L') + 'Z"/></g>'; } }
    if (S.view === 'plan') { /* ghim 📌 và đường đo */
      for (const k of doc.pinKeys()) { const e = doc.elemOf(k); if (!e || (e.base != null && e.base !== S.planLevel) || !hidOk(e)) continue; const c = doc.elemCenter(k); if (!c) continue; const q = sp2(c); h += '<text class="pin" x="' + q[0].toFixed(1) + '" y="' + q[1].toFixed(1) + '" text-anchor="middle">📌</text>'; }
      if (S.msr || (S.tool === 'measure' && S.tk)) { const A = S.msr ? S.msr.a : S.tk, B = S.msr ? S.msr.b : (S.curP || A), qa = sp2(A), qb = sp2(B); h += '<g class="msr"><path d="M' + fx(qa) + 'L' + fx(qb) + '"/><circle cx="' + qa[0].toFixed(1) + '" cy="' + qa[1].toFixed(1) + '" r="3"/><circle cx="' + qb[0].toFixed(1) + '" cy="' + qb[1].toFixed(1) + '" r="3"/><text x="' + ((qa[0] + qb[0]) / 2).toFixed(1) + '" y="' + ((qa[1] + qb[1]) / 2 - 6).toFixed(1) + '" text-anchor="middle">' + Math.round(Math.hypot(B[0] - A[0], B[1] - A[1])) + '</text></g>'; }
    }
    return h + cov + sym;
  }
  function updatePlanSvg() {
    annot(); const el = $('#planSvg'); let h = '';
    if (S.view === 'plan') {
      placeCamera(); const z = doc.vrZ(S.planLevel), rank = { beyond: 0, proj: 1, cut: 2 }, items = [];
      if (vis('walls')) for (const w of doc.walls.filter(ph)) { const c = doc.planClass(w, S.planLevel, z); if (c) items.push([c, w]); }
      h += planUnder(z) + roomsFill() + modelPlanSvg(true);
      items.sort((a, b) => rank[a[0]] - rank[b[0]]);
      const cm = new Map(items.map(([c0, w0]) => [w0.id, c0]));
      for (const [c, w] of items) {
        const P = doc.wallPolygon(w).map(sp2), f = (q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1), cls = 'pw ' + c + (doc.demolished(w) ? ' dem' : '') + (S.sel.includes(w.id) ? ' sel' : '') + (S.hoverW === w.id ? ' hv' : '');
        const raw = doc.wallPolygon(w), sg = [[raw[0], raw[1]], [raw[3], raw[2]]]; if (!doc.isJoined(w, 'b')) sg.push([raw[1], raw[2]]); if (!doc.isJoined(w, 'a')) sg.push([raw[0], raw[3]]); // hai mặt tường + đầu tường (chỉ khi không nối góc)
        const pv = doc.joinsOf('w' + w.id).filter((o) => o.key[0] === 'w' && cm.get(+o.key.slice(1)) === c).map((o) => ({ poly: doc.wallPolygon(doc.wall(+o.key.slice(1))), z0: -1e9, z1: 1e9 }));
        const kept = pv.length ? MD.outsideSegs3(sg.map(([u, v]) => [[u[0], u[1], 0], [v[0], v[1], 0]]), pv).map(([u, v]) => [u, v]) : sg; // tường giao/chồng nhau: bỏ nét nằm trong tường kia
        const d = kept.map(([u, v]) => 'M' + f(sp2(u)) + 'L' + f(sp2(v))).join('');
        let lay = ''; const dl = doc.viewProp(vkey()).detail || 'medium'; if (c === 'cut' && dl !== 'coarse') { // các lớp của tường (lớp hoàn thiện, lõi...) theo đúng độ dày; Mịn: thêm mẫu gạch vật liệu
          const lg = doc.layerGeom(w, dl === 'fine'); if (lg.lines.length || lg.fills.length) {
            if (styleOf() === 'shaded') for (const q of lg.fills) lay += '<path style="fill:' + q.color + ';fill-opacity:1;stroke:none" d="M' + q.poly.map(sp2).map(f).join('L') + 'Z"/>';
            if (dl === 'fine') { const mpp = mmPerPx([w.a[0], w.a[1]]); let hd = ''; for (const q of lg.fills) { const hp = MD.HATCH[q.mat]; if (!hp || hp[1] / mpp < 4) continue; for (const [u, v] of MD.hatchLines(q.poly, hp[0], hp[1])) hd += 'M' + f(sp2(u)) + 'L' + f(sp2(v)); } if (hd) lay += '<path class="pl ly" style="stroke-width:.6;opacity:.55" d="' + hd + '"/>'; }
            const ls = pv.length ? MD.outsideSegs3(lg.lines.map(([u, v]) => [[u[0], u[1], 0], [v[0], v[1], 0]]), pv).map(([u, v]) => [u, v]) : lg.lines; lay += '<path class="pl ly" style="stroke-width:1" d="' + ls.map(([u, v]) => 'M' + f(sp2(u)) + 'L' + f(sp2(v))).join('') + '"/>'; } }
        const ovm = (doc.viewProp(vkey()).ov || {})['w' + w.id], ovs = ovm ? ' style="--ovc:' + esc(ovm.color) + (ovm.w > 0 ? ';--ovw:' + ovm.w : '') + '"' : '';
        h += '<g class="' + cls + (ovm ? ' ov' + (ovm.w > 0 ? ' ovw' : '') : '') + (w.pin ? ' pn' : '') + '"' + ovs + '>' + (c === 'cut' ? '<path class="pf"' + (styleOf() === 'shaded' ? ' style="fill:' + doc.group(w.grp).color + ';fill-opacity:1"' : '') + ' d="M' + P.map(f).join('L') + 'Z"/>' : '') + lay + '<path class="pl" d="' + d + '"/></g>';
      }
      h += modelPlanSvg(false) + roomsText() + planOver(z);
    } else if (S.view !== '3d') {
      placeCamera(); const [w] = size();
      if (vis('levels')) for (const l of doc.levels) { const y = proj3(0, 0, l.elev)[1]; h += '<g class="lv' + (S.lsel === l.id ? ' sel' : '') + '"><line x1="0" y1="' + y.toFixed(1) + '" x2="' + w + '" y2="' + y.toFixed(1) + '"/><text x="' + (w - 8) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="end">' + esc(l.name) + '  ' + (l.elev >= 0 ? '+' : '-') + (Math.abs(l.elev) / 1000).toFixed(3) + '</text></g>'; }
    }
    if (S.tool === 'level' && S.lghost != null && S.view !== 'plan' && S.view !== '3d') { const [w] = size(), y = proj3(0, 0, S.lghost)[1]; h += '<g class="lv ghost"><line x1="0" y1="' + y.toFixed(1) + '" x2="' + w + '" y2="' + y.toFixed(1) + '"/><text x="' + (w - 8) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="end">' + (S.lghost >= 0 ? '+' : '-') + (Math.abs(S.lghost) / 1000).toFixed(3) + '</text></g>'; }
    if (h !== planHtmlLast) { planHtmlLast = h; el.innerHTML = h; }
  }
  /* kích thước tạm (Temporary Dimensions): chọn 1 tường → hiện chiều dài + khoảng cách tới tường/lưới song song; bấm số để sửa, tường tự đổi theo; mũi tên đôi đảo mặt trong/ngoài */
  let tdLast = '';
  const tdFmt = (v) => (Math.round(v * 10) / 10).toFixed(1);
  function updateTemp() {
    const el = $('#tdim'); if (!el || S.tdEdit) return; let html = '';
    if (S.view === 'plan' && S.tool === 'select' && S.sel.length === 1 && !S.draft && !mv) {
      const w = doc.wall(S.sel[0]), z = doc.vrZ(S.planLevel), T = w && doc.planClass(w, S.planLevel, z) ? doc.tempDimsWall(w.id, S.planLevel, z) : null;
      if (T) {
        placeCamera(); const sp = (q) => proj3(q[0], q[1], 0), mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], px = mmPerPx(mid), th = doc.group(w.grp).thickMm, e = doc.edges(w), ln = (a, b, c) => '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '" class="' + (c || '') + '"/>', lab = (p, v, k, extra) => '<button class="tdv" data-td="' + k + '" ' + (extra || '') + ' style="left:' + p[0].toFixed(0) + 'px;top:' + p[1].toFixed(0) + 'px">' + tdFmt(v) + '</button>';
        let svg = '', btn = ''; const off = (T.n[0] * (e.eL + px * 34)), offy = (T.n[1] * (e.eL + px * 34)); // đường kích thước chiều dài nằm phía mặt ngoài (+pháp tuyến)
        const A = sp([w.a[0] + T.n[0] * e.eL, w.a[1] + T.n[1] * e.eL]), B = sp([w.b[0] + T.n[0] * e.eL, w.b[1] + T.n[1] * e.eL]), A2 = sp([w.a[0] + off, w.a[1] + offy]), B2 = sp([w.b[0] + off, w.b[1] + offy]);
        if (T.len) {
        svg += ln(A, A2, 'ext') + ln(B, B2, 'ext') + ln(A2, B2, 'dl') + '<circle cx="' + A2[0].toFixed(1) + '" cy="' + A2[1].toFixed(1) + '" r="3"/><circle cx="' + B2[0].toFixed(1) + '" cy="' + B2[1].toFixed(1) + '" r="3"/>';
        btn += lab([(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2], T.len.value, 'len');
        }
        for (const d of T.perp) { const q0 = sp(d.p0), q1 = sp(d.p1); svg += ln(q0, q1, 'dl') + '<circle cx="' + q0[0].toFixed(1) + '" cy="' + q0[1].toFixed(1) + '" r="3"/><circle cx="' + q1[0].toFixed(1) + '" cy="' + q1[1].toFixed(1) + '" r="3"/>'; btn += lab([(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], d.value, 'gap', 'data-side="' + d.side + '"'); }
        const F = sp([mid[0] + T.n[0] * (e.eL + px * 14), mid[1] + T.n[1] * (e.eL + px * 14)]), ang = Math.atan2(sp([mid[0] + T.n[0] * 100, mid[1] + T.n[1] * 100])[1] - sp(mid)[1], sp([mid[0] + T.n[0] * 100, mid[1] + T.n[1] * 100])[0] - sp(mid)[0]) * 180 / Math.PI;
        btn += '<button class="tdf" data-td="flip" title="Đảo mặt trong / mặt ngoài của tường (mặt ngoài là phía có mũi tên)" style="left:' + F[0].toFixed(0) + 'px;top:' + F[1].toFixed(0) + 'px"><svg viewBox="-10 -10 20 20" width="18" height="18" style="transform:rotate(' + ang.toFixed(0) + 'deg)"><path d="M0 -8V8M-4 -4L0 -8L4 -4M-4 4L0 8L4 4" fill="none" stroke="#6aa6ff" stroke-width="1.8"/></svg></button>';
        html = '<svg>' + svg + '</svg>' + btn;
      }
    }
    if ((S.tool === 'split' || S.tool === 'splitg') && S.hoverW !== null && S.pvP && (S.view === 'plan' || S.view === '3d') && !S.tdEdit) { /* kích thước tạm chạy theo đường cắt: từ đầu a và đến đầu b */
      const w = doc.wall(S.hoverW); if (w) { placeCamera(); const L = doc.length(w), t = doc.tOnWall(w, S.pvP), g = S.tool === 'splitg' ? S.sgap / 2 : 0, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], E = doc.edges(w), mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], px = mmPerPx(mid), z0 = S.view === '3d' ? doc.wallZ(w).z0 : 0, d0 = E.eL + px * 26;
        const P = (tt, d) => proj3(w.a[0] + u[0] * tt + n[0] * d, w.a[1] + u[1] * tt + n[1] * d, z0), ln = (p, q, c) => '<line x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" class="' + c + '"/>', dot = (p) => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3"/>';
        let svg = '', lb = ''; const seg = (t0, t1) => { if (t1 - t0 < 1) return; const A0 = P(t0, E.eL), B0 = P(t1, E.eL), A1 = P(t0, d0), B1 = P(t1, d0), m = [(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2]; svg += ln(A0, A1, 'ext') + ln(B0, B1, 'ext') + ln(A1, B1, 'dl') + dot(A1) + dot(B1); lb += '<span class="tdv ro" style="left:' + m[0].toFixed(0) + 'px;top:' + m[1].toFixed(0) + 'px">' + tdFmt(t1 - t0) + '</span>'; };
        seg(0, Math.max(0, t - g)); seg(Math.min(L, t + g), L);
        html = '<svg>' + svg + '</svg>' + lb; }
    }
    if (html !== tdLast) { tdLast = html; el.innerHTML = html; }
  }
  $('#tdim').addEventListener('click', (e) => {
    const b = e.target.closest('[data-td]'); if (!b || !S.sel.length) return; const k = b.dataset.td, id = S.sel[0];
    if (k === 'flip') { commit(() => doc.flipWall(id)); toast('Đã đảo mặt trong / ngoài của tường.'); return; }
    const old = b.textContent; S.tdEdit = true; b.outerHTML = '<span class="tdv ed" style="left:' + b.style.left + ';top:' + b.style.top + '"><input type="text" value="' + parseFloat(old) + '" data-k="' + k + '" data-side="' + (b.dataset.side || '') + '"></span>';
    const inp = $('#tdim input'); inp.focus(); inp.select();
    const end = (apply) => { if (!S.tdEdit) return; const v = parseFloat(String(inp.value).replace(',', '.')); S.tdEdit = false; tdLast = null; if (apply && v >= 0 && isFinite(v)) { const side = +inp.dataset.side, z = doc.vrZ(S.planLevel); let ok = false; const run = () => { ok = k === 'len' ? doc.setWallLength(id, v) : doc.setWallGap(id, side, v, S.planLevel, z); return ok; }; const snap = snapshot(); const t = run(); restore(snap); if (t) { commit(run); S.sel = []; renderAll(); } else toast('Không sửa được: tường sẽ co lại, cửa không còn đủ chỗ hoặc giá trị không hợp lệ.', 'err'); } redraw(); };
    inp.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); end(true); } else if (ev.key === 'Escape') { ev.preventDefault(); end(false); } });
    inp.addEventListener('blur', () => end(false));
  });
  let dimHtmlLast = '';
  function updateDims() {
    annot(); const el = $('#dimSvg'); let h = '';
    if (S.view === 'plan') {
      placeCamera(); if (vis('dims')) for (const d of doc.dims) h += dimSvg(d, S.dsel === d.id ? 'sel' : '');
      if (S.tool === 'dim') {
        const cands = dimCands(), seg = (ref, c) => { const k = cands.find((x) => sameRef(x.ref, ref)); if (!k) return ''; const a = sp2(k.a), b = sp2(k.b); return '<line class="' + c + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>'; };
        const refs = S.dr ? S.dr.refs : []; for (const r of refs) h += seg(r, 'pk'); if (S.dhover && refs.length < 2 && !refs.some((r) => sameRef(r, S.dhover))) h += seg(S.dhover, 'hv');
        if (refs.length === 2 && S.curRaw) h += dimSvg({ kind: S.dkind, refs, p: S.curRaw }, 'prev');
      }
    }
    if (h !== dimHtmlLast) { dimHtmlLast = h; el.innerHTML = h; }
  }
  $('#dimSvg').addEventListener('pointerdown', (e) => { const g = e.target.closest('[data-did]'); if (!g || e.button !== 0 || S.tool !== 'select') return; e.stopPropagation(); e.preventDefault(); selectDim(+g.dataset.did); });
  function selectGrid(id) { S.esel = null; S.lsel = null; S.sel = []; S.dsel = null; S.gsel = id; rebuild(); renderAll(); }
  const styleOf = () => (S.wire ? 'wire' : (doc.viewProp(vkey()).style || (S.view === '3d' ? 'shaded' : 'hidden')));
  const edgeBase = () => { const s = styleOf(); return s === 'shaded' || s === 'consistent' ? 0x1b1f27 : 0xeef2f8; };
  const CATS = [['walls', 'Tường'], ['floors', 'Sàn'], ['columns', 'Cột'], ['stairs', 'Cầu thang'], ['railings', 'Lan can'], ['rooms', 'Phòng'], ['areas', 'Diện tích'], ['notes', 'Chú thích'], ['comps', 'Cấu kiện'], ['shafts', 'Giếng'], ['unders', 'Nền ảnh/CAD'], ['curtains', 'Hệ vách kính'], ['mlines', 'Đường mô hình'], ['t3d', 'Chữ 3D'], ['doors', 'Cửa đi'], ['windows', 'Cửa sổ'], ['grids', 'Lưới trục'], ['dims', 'Kích thước'], ['levels', 'Cao độ (Tầng)'], ['sections', 'Mặt cắt']];
  const vis = (cat) => { const v = doc.viewProp(vkey()).vis; return !v || v[cat] !== false; };
  function bandGeo(shp, hMm, cuts) {
    if (!cuts || !cuts.length) { const g = new T.ExtrudeGeometry(shp, { depth: hMm * MM, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }
    const eds = [0].concat(cuts, [hMm]), P = [], N = [], U = [];
    for (let i = 0; i + 1 < eds.length; i++) { const g = new T.ExtrudeGeometry(shp, { depth: (eds[i + 1] - eds[i]) * MM, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, eds[i] * MM, 0); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); g.dispose(); }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return out;
  }
  function prismGeo(poly, hMm, rise, holes, cuts) { const shp = new T.Shape(poly.map((p) => new T.Vector2(p[0] * MM, p[1] * MM))); for (const h of holes || []) shp.holes.push(new T.Path(h.map((p) => new T.Vector2(p[0] * MM, p[1] * MM)))); const geo = bandGeo(shp, hMm, cuts); if (rise) { const ps = geo.attributes.position; for (let i = 0; i < ps.count; i++) ps.setY(i, ps.getY(i) + rise(ps.getX(i) / MM, -ps.getZ(i) / MM) * MM); geo.computeVertexNormals(); } return geo; }
  function solidMat(color) {
    const st = styleOf(), flat = S.view !== '3d';
    if (st === 'wire') return flat ? new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) : new T.MeshStandardMaterial({ color, wireframe: true });
    const m = st === 'hidden' ? new T.MeshBasicMaterial({ color: 0x1a2130 }) : new T.MeshStandardMaterial({ color: st === 'consistent' ? 0xaeb6c4 : color, roughness: 0.92, metalness: 0 });
    m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1; return m;
  }
  /* mỗi khối: một mesh (để chọn / che nét khuất) + các cạnh; mud / eud: userData của mesh và của cạnh */
  let joinVolCache = new Map();
  function joinEdges(eg, key, z0) {
    if (!key || !doc.joins.length) return eg; let vols = joinVolCache.get(key); if (!vols) { vols = doc.joinedVolumes(key); joinVolCache.set(key, vols); } if (!vols.length) return eg;
    const P = eg.attributes.position, segs = []; for (let i = 0; i + 1 < P.count; i += 2) segs.push([[P.getX(i) / MM, -P.getZ(i) / MM, P.getY(i) / MM + z0], [P.getX(i + 1) / MM, -P.getZ(i + 1) / MM, P.getY(i + 1) / MM + z0]]);
    const keep = MD.outsideSegs3(segs, vols), pos = []; for (const [a, b] of keep) pos.push(a[0] * MM, (a[2] - z0) * MM, -a[1] * MM, b[0] * MM, (b[2] - z0) * MM, -b[1] * MM);
    eg.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
  }
  /* đầu tường đã nối với tường khác (góc vát / chữ T): bỏ nét ngang trên mặt đầu tường (đường chéo ở mặt trên và mặt dưới) — giống Revit */
  function seamEdges(eg, wid, z0) {
    const w = doc.wall(wid); if (!w || !(doc.isJoined(w, 'a') || doc.isJoined(w, 'b'))) return eg;
    const P = doc.wallPolygon(w), ends = []; if (doc.isJoined(w, 'a')) ends.push([P[3], P[0]]); if (doc.isJoined(w, 'b')) ends.push([P[1], P[2]]);
    const near = (p, q) => Math.abs(p[0] - q[0]) < 1 && Math.abs(p[1] - q[1]) < 1, A = eg.attributes.position, pos = []; let cut = 0;
    for (let i = 0; i + 1 < A.count; i += 2) {
      const a = [A.getX(i) / MM, -A.getZ(i) / MM, A.getY(i) / MM + z0], b = [A.getX(i + 1) / MM, -A.getZ(i + 1) / MM, A.getY(i + 1) / MM + z0];
      if (Math.abs(a[2] - b[2]) < 0.5 && ends.some(([p, q]) => (near(a, p) && near(b, q)) || (near(a, q) && near(b, p)))) { cut++; continue; }
      pos.push(A.getX(i), A.getY(i), A.getZ(i), A.getX(i + 1), A.getY(i + 1), A.getZ(i + 1));
    }
    if (!cut) return eg; eg.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
  }
  function flatEdges(eg, fv, z0) {
    const P = eg.attributes.position, segs = []; for (let i = 0; i + 1 < P.count; i += 2) segs.push([[P.getX(i) / MM, -P.getZ(i) / MM, P.getY(i) / MM + z0], [P.getX(i + 1) / MM, -P.getZ(i + 1) / MM, P.getY(i + 1) / MM + z0]]);
    const keep = MD.flatFilterSegs(segs, fv.vols, fv.u), pos = []; for (const [a, b] of keep) pos.push(a[0] * MM, (a[2] - z0) * MM, -a[1] * MM, b[0] * MM, (b[2] - z0) * MM, -b[1] * MM);
    eg.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
  }
  function addSolid(poly, z0, z1, color, mud, eud, on, rise, holes, fv, cuts) {
    const geo = prismGeo(poly, z1 - z0, rise, holes, cuts), mesh = new T.Mesh(geo, solidMat(color)); mesh.position.y = z0 * MM; Object.assign(mesh.userData, mud, { on });
    if (on && mesh.material.emissive) mesh.material.emissive = new T.Color(0x1c4a9a); wallsGroup.add(mesh);
    const em = new T.LineBasicMaterial({ color: on ? 0x6aa6ff : edgeBase() }); if (styleOf() === 'wire' && S.view !== '3d') em.depthTest = false;
    let eg0 = new T.EdgesGeometry(geo, 25); if (fv) eg0 = flatEdges(eg0, fv, z0); let eg1 = joinEdges(eg0, eud && (eud.ekey || (eud.wid ? 'w' + eud.wid : null)), z0); if (eud && eud.wid) eg1 = seamEdges(eg1, eud.wid, z0); const ed = new T.LineSegments(eg1, em); ed.visible = S.showEdges || S.view !== '3d'; Object.assign(ed.userData, eud); ed.position.y = z0 * MM; wallsGroup.add(ed); return mesh;
  }
  function rebuild() {
    doc.syncFloors(); joinVolCache = new Map();
    disposeGroup(wallsGroup);
    if (vis('walls')) for (const w of doc.walls.filter(ph)) {
      const g = doc.group(w.grp), on = S.sel.includes(w.id);
      const pcs = doc.wallPieces(w), L0 = doc.length(w) || 1, fv = pcs.length > 1 ? { vols: pcs, u: [(w.b[0] - w.a[0]) / L0, (w.b[1] - w.a[1]) / L0] } : null;
      for (const sl of pcs) addSolid(sl.poly, sl.z0, sl.z1, g.color, { id: w.id }, { wid: w.id }, on, undefined, undefined, fv, fv ? [...new Set(pcs.flatMap((q) => [q.z0, q.z1]).filter((z) => z > sl.z0 + 0.5 && z < sl.z1 - 0.5))].sort((a, b) => a - b).map((z) => z - sl.z0) : null); // chỗ giao tường vát góc, phần nhô ngoài chỗ giao cắt vuông góc, có khoét cửa
    }
    if (vis('floors')) for (const f of doc.floors.filter(ph)) { const z = doc.floorZ(f), k = 'f' + f.id; addSolid(f.pts, z.z0, z.z1, f.color, { key: k }, { ekey: k }, S.esel === k, doc.roofRise(f), doc.holesFor(f)); }
    if (vis('railings')) for (const r of doc.railings.filter(ph)) { const z = doc.railZ(r), k = 'r' + r.id; addSolid(doc.railPoly(r), z.z0, z.z1, r.color, { key: k }, { ekey: k }, S.esel === k); }
    if (vis('curtains')) for (const t of doc.curtains.filter(ph)) {
      const k = 'v' + t.id, cb = doc.curtainBoxes(t), ry = Math.atan2(cb.u[1], cb.u[0]), mk = (b) => { const s = (b.s0 + b.s1) / 2; return { cx: t.a[0] + cb.u[0] * s, cy: (b.z0 + b.z1) / 2, cz: -(t.a[1] + cb.u[1] * s), sx: b.s1 - b.s0, sy: b.z1 - b.z0, sz: b.d, ry }; };
      const gl = cb.boxes.filter((b) => b.glass), ml = cb.boxes.filter((b) => !b.glass);
      if (gl.length) { const m = new T.Mesh(mergedBoxGeo(gl.map(mk)), solidMat(S.esel === k ? '#6aa6ff' : t.color)); if (m.material.color && styleOf() === 'shaded') { m.material.transparent = true; m.material.opacity = t.glaze; m.material.depthWrite = false; } m.userData.key = k; m.userData.on = S.esel === k; wallsGroup.add(m); }
      if (ml.length) { const m = new T.Mesh(mergedBoxGeo(ml.map(mk)), solidMat(S.esel === k ? '#6aa6ff' : t.mcolor)); m.userData.key = k; m.userData.on = S.esel === k; wallsGroup.add(m); }
    }
    if (vis('comps')) for (const c of doc.comps.filter(ph)) { const k = 'k' + c.id; for (const q of doc.compParts(c)) addSolid(q.poly, q.z0, q.z1, q.color, { key: k }, { ekey: k }, S.esel === k); }
    if (vis('mlines')) for (const m of doc.mlines.filter(ph)) { const k = 'l' + m.id, z = doc.mlineZ(m) * MM, g = new T.BufferGeometry().setFromPoints([new T.Vector3(m.a[0] * MM, z, -m.a[1] * MM), new T.Vector3(m.b[0] * MM, z, -m.b[1] * MM)]), ln = new T.Line(g, new T.LineBasicMaterial({ color: S.esel === k ? 0x6aa6ff : m.color })); ln.userData.ekey = k; wallsGroup.add(ln); }
    if (vis('t3d')) for (const t of doc.texts3d.filter(ph)) {
      const k = 'x' + t.id, r = t3dRects(t), F = t3dFrame(t), z0 = doc.level(t.base).elev + (t.baseOff || 0), ry = Math.atan2(F.u[1], F.u[0]), list = [];
      for (const q of r.rects) { const c = F.W(t.p, (q.x0 + q.x1) / 2, 0); list.push({ cx: c[0], cy: z0 + (q.z0 + q.z1) / 2, cz: -c[1], sx: q.x1 - q.x0, sy: q.z1 - q.z0, sz: t.thick, ry }); }
      if (!list.length) continue; const geo = mergedBoxGeo(list), mesh = new T.Mesh(geo, solidMat(S.esel === k ? '#6aa6ff' : t.color)); mesh.userData.key = k; mesh.userData.on = S.esel === k; wallsGroup.add(mesh);
    }
    if (vis('stairs')) for (const s of doc.stairs.filter(ph)) { const k = 't' + s.id; for (const st of doc.stairGeom(s).steps) addSolid(st.poly, st.z0, st.z1, s.color, { key: k }, { ekey: k }, S.esel === k, st.rise); }
    if (vis('columns')) for (const c of doc.columns.filter(ph)) { const z = doc.columnZ(c), k = 'c' + c.id; addSolid(doc.columnPolygon(c), z.z0, z.z1, c.color, { key: k }, { ekey: k }, S.esel === k); }
    for (const o of doc.openings.filter(ph)) {
      if (!vis(o.kind === 'door' ? 'doors' : 'windows')) continue; const g = doc.openingGeom(o); if (!g) continue; const k = 'o' + o.id, hw = o.kind === 'door' ? 22 : 12;
      if (o.open) continue;
      const poly = [[g.p0[0] + g.n[0] * hw, g.p0[1] + g.n[1] * hw], [g.p1[0] + g.n[0] * hw, g.p1[1] + g.n[1] * hw], [g.p1[0] - g.n[0] * hw, g.p1[1] - g.n[1] * hw], [g.p0[0] - g.n[0] * hw, g.p0[1] - g.n[1] * hw]];
      const m = addSolid(poly, g.z0, g.z1, o.color || (o.kind === 'door' ? '#8a6a4a' : '#8fb8d8'), { key: k }, { ekey: k }, S.esel === k); if (o.kind === 'window' && m.material.color && styleOf() === 'shaded') { m.material.transparent = true; m.material.opacity = o.glaze === undefined ? 0.5 : o.glaze; m.material.depthWrite = false; }
    }
    gridGroup.visible = S.showGrid; wallsGroup.visible = S.view !== 'plan'; rebuildGrids(); applyHover(); redraw(); if (isVec()) vecRender(false);
  }
  function ghostSegs(list, lines) {
    disposeGroup(ghostGroup);
    for (const q of lines || []) { const ln = new T.Line(new T.BufferGeometry().setFromPoints(q.map((c) => new T.Vector3(c[0] * MM, 0.006, -c[1] * MM))), new T.LineDashedMaterial({ color: 0xe0566e, dashSize: 0.5, gapSize: 0.12 })); ln.computeLineDistances(); ghostGroup.add(ln); }
    for (const [a, b, gid] of list || []) {
      const g = doc.group(gid || S.cur), h = g.thickMm / 2;
      const L = MD.dist(a, b); if (L < 1) continue; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
      const poly = [[a[0] + n[0] * h, a[1] + n[1] * h], [b[0] + n[0] * h, b[1] + n[1] * h], [b[0] - n[0] * h, b[1] - n[1] * h], [a[0] - n[0] * h, a[1] - n[1] * h]];
      ghostGroup.add(prism(poly, g.heightMm, g.color, { transparent: true, opacity: 0.55 }).mesh);
    }
    redraw();
  }
  function ghost(a, b) { ghostSegs(a && b ? [[a, b]] : []); }
  /* preview cửa đi / cửa sổ trong 3D & mặt đứng: khối bán trong suốt bám theo con trỏ trên tường */
  function ghostOpening() {
    disposeGroup(ghostGroup); const og = S.og; if (!og || S.view === 'plan' || isVec() || !(S.tool === 'door' || S.tool === 'window')) { redraw(); return; }
    const k = S.tool, o = Object.assign({ id: 0, kind: k, wall: og.w.id, t: og.t, hand: S.ohand || 1, swing: og.swing }, S.odef[k]), L = doc.length(og.w); o.t = Math.max(o.w / 2, Math.min(L - o.w / 2, o.t));
    const g = doc.openingGeom(o); if (!g) { redraw(); return; } const ok = doc._openFits(o, o.t, 0), hw = Math.max(Math.abs(g.eL), Math.abs(g.eR)) + 20, col = ok ? 0x46c37b : 0xe5484d;
    const poly = [[g.p0[0] + g.n[0] * hw, g.p0[1] + g.n[1] * hw], [g.p1[0] + g.n[0] * hw, g.p1[1] + g.n[1] * hw], [g.p1[0] - g.n[0] * hw, g.p1[1] - g.n[1] * hw], [g.p0[0] - g.n[0] * hw, g.p0[1] - g.n[1] * hw]];
    const m = prism(poly, g.z1 - g.z0, col, { transparent: true, opacity: 0.55, depthWrite: false, wireframe: false }).mesh; m.position.y = g.z0 * MM; m.renderOrder = 5; ghostGroup.add(m);
    const ed = new T.LineSegments(new T.EdgesGeometry(m.geometry), new T.LineBasicMaterial({ color: ok ? 0xbff5d3 : 0xffb3b6, depthTest: false })); ed.position.copy(m.position); ed.renderOrder = 6; ghostGroup.add(ed); redraw();
  }
  function previewGrid() {
    disposeGroup(ghostGroup); if (!S.gp || !S.curP) { redraw(); return; }
    const pts = S.gshape === 'arc' && S.gp.length >= 2 ? arcPts(S.gp[0], S.gp[1], S.curP).points : [S.gp[0], S.gp.length >= 2 ? S.gp[1] : S.curP];
    const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts.map((q) => new T.Vector3(q[0] * MM, 0.006, -q[1] * MM))), new T.LineDashedMaterial({ color: 0xe0566e, dashSize: 0.5, gapSize: 0.12 })); ln.computeLineDistances(); ghostGroup.add(ln); redraw();
  }
  /* ---------- hộp thoại Phạm vi nhìn (View Range) ---------- */
  function openViewRange() {
    if (S.view !== 'plan') { toast('Phạm vi nhìn chỉ dùng cho Mặt bằng.', 'err'); return; }
    const lv = S.planLevel, vr = doc.viewRange(lv), old = document.getElementById('vrModal'); if (old) old.remove();
    const opts = (sel) => '<option value="assoc"' + (sel === 'assoc' ? ' selected' : '') + '>Tầng liên kết (' + esc(doc.level(lv).name) + ')</option>' + doc.levels.map((l) => '<option value="' + l.id + '"' + (String(sel) === String(l.id) ? ' selected' : '') + '>' + esc(l.name) + ' (' + l.elev + ')</option>').join('');
    const m = document.createElement('div'); m.id = 'vrModal'; m.className = 'modal';
    m.innerHTML = '<div class="dlg"><div class="dh">Phạm vi nhìn — ' + esc(doc.level(lv).name) + '<button class="x" data-vr="cancel">✕</button></div><div class="db"><div class="vrsvg">' + vrSketch() + '</div><div class="vrf">'
      + '<h5>Phạm vi chính</h5><table>'
      + '<tr><td>Mặt trên:</td><td><select data-k="top.lv">' + opts(vr.top.lv) + '</select></td><td>Lệch:</td><td><input type="number" data-k="top.off" value="' + vr.top.off + '"></td></tr>'
      + '<tr><td>Mặt cắt:</td><td><select disabled><option>Tầng liên kết (' + esc(doc.level(lv).name) + ')</option></select></td><td>Lệch:</td><td><input type="number" data-k="cut.off" value="' + vr.cut.off + '"></td></tr>'
      + '<tr><td>Mặt dưới:</td><td><select data-k="bot.lv">' + opts(vr.bot.lv) + '</select></td><td>Lệch:</td><td><input type="number" data-k="bot.off" value="' + vr.bot.off + '"></td></tr></table>'
      + '<h5>Độ sâu nhìn</h5><table><tr><td>Tầng:</td><td><select data-k="depth.lv">' + opts(vr.depth.lv) + '</select></td><td>Lệch:</td><td><input type="number" data-k="depth.off" value="' + vr.depth.off + '"></td></tr></table>'
      + '<p class="vrerr" id="vrErr"></p></div></div><div class="df"><button class="btn" data-vr="ok">OK</button><button class="btn ghost" data-vr="cancel">Hủy</button><button class="btn ghost" data-vr="apply">Áp dụng</button></div></div>';
    document.body.appendChild(m);
    const read = () => { const o = JSON.parse(JSON.stringify(vr)); for (const el of $$('[data-k]', m)) { const [a, b] = el.dataset.k.split('.'); o[a][b] = b === 'off' ? (parseFloat(el.value) || 0) : (el.value === 'assoc' ? 'assoc' : +el.value); } return o; };
    const apply = () => { const o = read(), err = doc.vrError(lv, o); $('#vrErr', m).textContent = err; if (err) return false; pushUndo(); doc.setViewRange(lv, o); changed(); return true; };
    m.addEventListener('input', () => { $('#vrErr', m).textContent = doc.vrError(lv, read()); });
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-vr]'); if (!b) { if (e.target === m) m.remove(); return; } const a = b.dataset.vr; if (a === 'cancel') m.remove(); else if (a === 'apply') apply(); else if (a === 'ok' && apply()) m.remove(); });
  }
  function openVV() {
    const old = document.getElementById('vvModal'); if (old) old.remove(); const m = document.createElement('div'); m.id = 'vvModal'; m.className = 'modal';
    const body = () => CATS.map(([k, l]) => '<label class="vvrow"><input type="checkbox" data-cat="' + k + '"' + (vis(k) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('');
    m.innerHTML = '<div class="dlg"><div class="dh">Ẩn / hiện hạng mục — ' + esc(S.view === 'plan' ? 'Mặt bằng' : VIEWS[S.view]) + '<button class="x" data-vv="close">✕</button></div><div class="db" style="display:block"><div id="vvList">' + body() + '</div><p class="vrerr" style="color:#9aa7bd">Chỉ áp dụng cho view đang mở.</p></div><div class="df"><button class="btn" data-vv="close">Đóng</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener('change', (e) => { const c = e.target.closest('[data-cat]'); if (!c) return; commit(() => { const v = Object.assign({}, doc.viewProp(vkey()).vis); v[c.dataset.cat] = c.checked; doc.setViewProp(vkey(), { vis: v }); }); });
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-vv=close]')) m.remove(); });
  }
  function vrSketch() { return '<svg viewBox="0 0 200 150"><rect x="10" y="10" width="150" height="130" fill="none" stroke="#3a4560"/><g stroke-dasharray="4 3" stroke="#e0566e"><line x1="10" y1="22" x2="190" y2="22"/><line x1="10" y1="60" x2="190" y2="60"/><line x1="10" y1="108" x2="190" y2="108"/><line x1="10" y1="130" x2="190" y2="130"/></g><g fill="#c4cbe0" font-size="9"><text x="164" y="20">1 Trên</text><text x="164" y="58">2 Cắt</text><text x="164" y="106">3 Dưới</text><text x="164" y="128">4 Sâu</text></g><rect x="40" y="22" width="14" height="108" fill="#b8c4dd" opacity=".35"/><rect x="40" y="60" width="14" height="70" fill="#fff" opacity=".35"/></svg>'; }
  /* ---------- Di chuyển / Sao chép / Dán ---------- */
  let mv = null; const WPROPS = ['base', 'baseOff', 'top', 'topOff', 'h', 'loc', 'room', 'struct', 'comments', 'mark', 'phase', 'phaseDem'];
  const near2 = (p, q) => Math.abs(p[0] - q[0]) <= 2 && Math.abs(p[1] - q[1]) <= 2;
  function startMove(base, copy, mode) {
    const selW = new Set(S.sel), ends = [], pts = [], g = S.gsel ? doc.grid(S.gsel) : null;
    for (const w of doc.walls.filter(ph)) if (selW.has(w.id)) { ends.push([w, 'a'], [w, 'b']); pts.push(w.a.slice(), w.b.slice()); }
    if (!copy) for (const o of doc.walls.filter(ph)) if (!selW.has(o.id)) for (const e of ['a', 'b']) if (pts.some((q) => near2(q, o[e]))) ends.push([o, e]);
    const gends = g ? ['a', 'b'].concat(g.kind === 'arc' ? ['c'] : []).map((e) => [g, e]) : []; if (g) pts.push(g.a.slice(), g.b.slice());
    if (!ends.length && !gends.length) return null;
    const moving = new Set(ends.map((x) => x[0])), targets = []; for (const o of doc.walls.filter(ph)) if (!moving.has(o)) targets.push(o.a, o.b); for (const o of doc.grids) if (o !== g && o.kind === 'line') targets.push(o.a, o.b);
    let n = null, c0 = 0, cands = [];
    const single = S.sel.length === 1 && !g ? doc.wall(S.sel[0]) : (g && !S.sel.length && g.kind === 'line' ? g : null);
    if (single) { const L = MD.dist(single.a, single.b), u = [(single.b[0] - single.a[0]) / L, (single.b[1] - single.a[1]) / L]; n = [-u[1], u[0]]; c0 = single.a[0] * n[0] + single.a[1] * n[1]; cands = targets.map((q) => q[0] * n[0] + q[1] * n[1]); }
    if (!copy) pushUndo();
    mv = { mode, copy, base, ends, gends, orig: ends.concat(gends).map(([o, e]) => o[e].slice()), pts, targets, n, c0, cands, delta: [0, 0], moved: false, selW: S.sel.slice(), selG: S.gsel };
    return mv;
  }
  function moveConstrain(d, e, raw) {
    const m = mv, tol = 10 * mmPerPx(raw), g = S.gridMm, free = e.altKey;
    if (m.n && !e.shiftKey) {
      let t = d[0] * m.n[0] + d[1] * m.n[1];
      if (!free) { let best = null, bd = tol; for (const c of m.cands) { const dd = Math.abs(c - (m.c0 + t)); if (dd <= bd) { bd = dd; best = c; } } if (best !== null) t = best - m.c0; else if (S.snapGrid) t = Math.round((m.c0 + t) / g) * g - m.c0; }
      return [m.n[0] * t, m.n[1] * t];
    }
    if (e.shiftKey) { if (Math.abs(d[0]) >= Math.abs(d[1])) d = [d[0], 0]; else d = [0, d[1]]; }
    if (!free) {
      let best = null, bd = tol; for (const P of m.pts) for (const Q of m.targets) { const dd = Math.hypot(P[0] + d[0] - Q[0], P[1] + d[1] - Q[1]); if (dd <= bd) { bd = dd; best = [Q[0] - P[0], Q[1] - P[1]]; } }
      if (best) return best; if (S.snapGrid) return [Math.round(d[0] / g) * g, Math.round(d[1] / g) * g];
    }
    return d;
  }
  function applyMoveLive(d) {
    const m = mv, list = m.ends.concat(m.gends); const old = list.map(([o, e]) => o[e]);
    list.forEach(([o, e], i) => { o[e] = [m.orig[i][0] + d[0], m.orig[i][1] + d[1]]; });
    if (m.ends.some(([o]) => MD.dist(o.a, o.b) < 1)) { list.forEach(([o, e], i) => { o[e] = old[i]; }); return false; } // không cho tường co dưới 1 mm
    rebuild(); renderProps(); redraw(); return true;
  }
  function previewCopy(d, srcWalls, srcGrids) { ghostSegs(srcWalls.map((w) => [[w.a[0] + d[0], w.a[1] + d[1]], [w.b[0] + d[0], w.b[1] + d[1]], w.grp]), srcGrids.map((g) => doc.gridPoints(g).map((q) => [q[0] + d[0], q[1] + d[1]]))); }
  function updateMove(e) {
    const raw = groundAt(e); if (!raw || !mv) return; const m = mv; let d = moveConstrain([raw[0] - m.base[0], raw[1] - m.base[1]], e, raw);
    if (m.copy) { m.delta = d; previewCopy(d, m.selW.map((id) => doc.wall(id)).filter(Boolean), m.selG ? [doc.grid(m.selG)] : []); m.moved = Math.hypot(d[0], d[1]) >= 1; }
    else if (applyMoveLive(d)) { m.delta = d; m.moved = Math.hypot(d[0], d[1]) >= 1; }
    S.curP = [m.base[0] + m.delta[0], m.base[1] + m.delta[1]]; redraw();
  }
  function cancelMove() { if (!mv) return; const m = mv; mv = null; if (!m.copy) { m.ends.concat(m.gends).forEach(([o, e], i) => { o[e] = m.orig[i]; }); S.undo.pop(); } ghost(null); S.curP = null; rebuild(); renderAll(); }
  function cloneObjects(walls, grids, d) {
    const nw = [], ng = [];
    for (const w of walls) { const c = doc.addWall([w.a[0] + d[0], w.a[1] + d[1]], [w.b[0] + d[0], w.b[1] + d[1]], w.grp); if (c) { for (const k of WPROPS) c[k] = w[k]; nw.push(c.id); } }
    for (const g of grids) { const c = doc.addGrid({ kind: g.kind, a: [g.a[0] + d[0], g.a[1] + d[1]], b: [g.b[0] + d[0], g.b[1] + d[1]], c: g.c ? [g.c[0] + d[0], g.c[1] + d[1]] : null }); if (c) { c.bub = g.bub.slice(); ng.push(c.id); } }
    return { nw, ng };
  }
  function finishMove(select) {
    const m = mv; if (!m) return; mv = null; ghost(null); S.curP = null;
    if (!m.moved) { if (!m.copy) { m.ends.concat(m.gends).forEach(([o, e], i) => { o[e] = m.orig[i]; }); S.undo.pop(); } rebuild(); renderAll(); return; }
    if (m.copy) {
      pushUndo(); const r = cloneObjects(m.selW.map((id) => doc.wall(id)).filter(Boolean), m.selG ? [doc.grid(m.selG)] : [], m.delta);
      if (select !== false) { S.sel = r.nw; S.gsel = r.ng.length && !r.nw.length ? r.ng[0] : null; }
      changed(); return;
    }
    S.redo = []; changed();
  }
  function elemOp(rot) {
    const k = S.esel; if (!k) return; const E = elemOf(k), kind = k[0]; if (!E) return; if (rot && kind === 'o') return toast('Cửa luôn nằm theo tường, dùng Đối xứng để đổi bên bản lề.', 'err');
    const deg = parseFloat(($('#rotAng') || {}).value); commit(() => { if (rot) doc.rotateElem(kind, E, Number.isFinite(deg) ? deg : 90); else doc.mirrorElem(kind, E); });
  }
  function elemMoveRun(key, d, copy) {
    const k = key[0], id = +key.slice(1), sh = (p) => [p[0] + d[0], p[1] + d[1]], clone = (o) => { const c = JSON.parse(JSON.stringify(o)); for (const x of ['id', 'p', 'pts', 'wall', 't', 'kind']) delete c[x]; return c; };
    const run = () => {
      if (k === 'u') { const t = doc.under(id); if (!t) return false; if (copy) return doc.addUnder(t.kind, clone(t)); t.p = sh(t.p); return true; }
      if (k === 'v') { const t = doc.curtain(id); if (!t) return false; if (copy) return doc.addCurtain(sh(t.a), sh(t.b), clone(t)); t.a = sh(t.a); t.b = sh(t.b); return true; }
      if (k === 'g') { const t = doc.shaft(id); if (!t) return false; if (copy) return doc.addShaft(t.pts.map(sh), clone(t)); t.pts = t.pts.map(sh); return true; }
      if (k === 'k') { const c = doc.comp(id); if (!c) return false; if (copy) return doc.addComp(c.kind, sh(c.p), clone(c)); c.p = sh(c.p); return true; }
      if (k === 'x') { const t = doc.t3d(id); if (!t) return false; if (copy) return doc.addText3d(sh(t.p), t.text, clone(t)); t.p = sh(t.p); return true; }
      if (k === 'l') { const m = doc.mline(id); if (!m) return false; if (copy) return doc.addMLine(sh(m.a), sh(m.b), clone(m)); m.a = sh(m.a); m.b = sh(m.b); return true; }
      if (k === 'p') { const r = doc.refplane(id); if (!r) return false; if (copy) return doc.addRef(sh(r.a), sh(r.b), r.name); r.a = sh(r.a); r.b = sh(r.b); return true; }
      if (k === 'n') { const n = doc.note(id); if (!n) return false; if (copy) return doc.addNote(n.kind, { base: n.base, p: sh(n.p), pts: n.pts.map(sh), text: n.text, target: n.target }); n.p = sh(n.p); n.pts = n.pts.map(sh); return true; }
      if (k === 'r') { const r = doc.railing(id); if (!r) return false; if (copy) return doc.addRailing(sh(r.a), sh(r.b), clone(r)); r.a = sh(r.a); r.b = sh(r.b); return true; }
      if (k === 't') { const s = doc.stair(id); if (!s) return false; if (copy) return doc.addStair(sh(s.a), sh(s.b), clone(s)); s.a = sh(s.a); s.b = sh(s.b); return true; }
      if (k === 'c') { const c = doc.column(id); if (!c) return false; if (copy) return doc.addColumn(sh(c.p), clone(c)); c.p = sh(c.p); return true; }
      if (k === 'f') { const f = doc.floor(id); if (!f) return false; if (copy) return doc.addFloor(f.pts.map(sh), clone(f)); f.pts = f.pts.map(sh); return true; }
      if (k === 's') { const s = doc.section(id); if (!s) return false; if (copy) return doc.addSection(sh(s.a), sh(s.b), { depth: s.depth, flip: s.flip }); s.a = sh(s.a); s.b = sh(s.b); return true; }
      const o = doc.opening(id), g = o && doc.openingGeom(o); if (!g) return false; const c = sh(g.c); let best = null;
      for (const w of doc.walls) { const L = doc.length(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], t = (c[0] - w.a[0]) * u[0] + (c[1] - w.a[1]) * u[1], dn = Math.abs(-(c[0] - w.a[0]) * u[1] + (c[1] - w.a[1]) * u[0]); if (t > 0 && t < L && dn <= doc.group(w.grp).thickMm / 2 + 150 && (!best || dn < best.dn)) best = { w, t, dn }; }
      if (!best) return false; if (copy) return doc.addOpening(o.kind, best.w.id, best.t, clone(o)) && true; return doc.moveOpening(id, best.w.id, best.t);
    };
    return run;
  }
  function moveElemUI(key, d, copy) {
    const run = elemMoveRun(key, d, copy);
    const snap = snapshot(), ok = run(); restore(snap); if (!ok) { toast('Không thực hiện được (cửa phải nằm trên tường, đủ chỗ).', 'err'); S.emv = null; redraw(); return; }
    commit(run); setTool('select'); renderAll();
  }
  function hasSelection() { return S.sel.length > 0 || !!S.gsel; }
  function copyToClip() {
    if (!hasSelection()) return toast('Chọn vật thể trước khi sao chép (Ctrl+C).', 'err');
    const walls = S.sel.map((id) => doc.wall(id)).filter(Boolean).map((w) => JSON.parse(JSON.stringify(w))), grids = S.gsel ? [JSON.parse(JSON.stringify(doc.grid(S.gsel)))] : [], pts = [];
    for (const w of walls) pts.push(w.a, w.b); for (const g of grids) pts.push(g.a, g.b);
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); S.clip = { walls, grids, ref: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] };
    toast('Đã chép ' + (walls.length + grids.length) + ' vật thể vào bộ nhớ. Ctrl+V để dán.', 'ok');
  }
  function startPaste() { if (!S.clip) return toast('Bộ nhớ trống. Chọn vật thể rồi Ctrl+C.', 'err'); setTool('paste'); }
  function pasteAt(p) {
    const c = S.clip, d = [p[0] - c.ref[0], p[1] - c.ref[1]]; pushUndo(); const r = cloneObjects(c.walls, c.grids, d);
    S.sel = r.nw; S.gsel = r.ng.length && !r.nw.length ? r.ng[0] : null; ghost(null); changed();
  }
  function previewPaste(p) { const c = S.clip, d = [p[0] - c.ref[0], p[1] - c.ref[1]]; previewCopy(d, c.walls, c.grids); }
  /* ---------- dạng vẽ: chữ nhật, đa giác, hình tròn, cung (xấp xỉ bằng các đoạn tường thẳng) ---------- */
  const ang = (c, p) => Math.atan2(p[1] - c[1], p[0] - c[0]);
  function ringPts(c, r, a0, n) { const out = []; for (let i = 0; i < n; i++) { const t = a0 + 2 * Math.PI * i / n; out.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } return out; }
  const arcPts = (a, b, c) => MD.arcPoints(a, b, c);
  function shapePoints(shape, pts, cur) {
    const a = pts[0];
    if (shape === 'rect') return { points: [a, [cur[0], a[1]], cur, [a[0], cur[1]]], closed: true };
    if (shape === 'polygon' || shape === 'circle') { const r = MD.dist(a, cur); if (r < 1) return null; return { points: ringPts(a, r, ang(a, cur), shape === 'circle' ? 36 : S.sides), closed: true }; }
    if (shape === 'arc') return pts.length < 2 ? { points: [a, cur], closed: false } : arcPts(a, pts[1], cur);
    return null;
  }
  const shapeSegs = (sh) => { const out = [], n = sh.points.length; for (let i = 0; i < (sh.closed ? n : n - 1); i++) out.push([sh.points[i], sh.points[(i + 1) % n]]); return out; };
  function previewShape() { const sh = S.sp && S.curP ? shapePoints(S.shape, S.sp, S.curP) : null; ghostSegs(sh ? shapeSegs(sh) : []); }
  /* tạo tường mới theo các tùy chọn ở thanh Options: đường định vị, độ lệch, trạng thái nối */
  function newWall(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let A = a, B = b; if (S.woff && L > 1) { const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; A = [a[0] + n[0] * S.woff, a[1] + n[1] * S.woff]; B = [b[0] + n[0] * S.woff, b[1] + n[1] * S.woff]; }
    const w = doc.addWall(A, B, S.cur); if (w) { if (S.wloc && S.wloc !== 'center') w.loc = S.wloc; if (S.wjoin === 'no') w.noJoin = true; } return w;
  }
  function createShape(sh) { commit(() => { for (const [a, b] of shapeSegs(sh)) newWall(a, b); S.sel = []; }); }
  function shapeLabel() {
    if (mv && mv.moved) return 'Δ ' + fmtM(Math.hypot(mv.delta[0], mv.delta[1]));
    if (S.tool === 'grid' && S.gp && S.curP && S.gshape === 'line' && S.gp.length === 1) return fmtM(MD.dist(S.gp[0], S.curP));
    if (!S.sp || !S.curP) return ''; const a = S.sp[0];
    if (S.shape === 'rect') return fmtM(Math.abs(S.curP[0] - a[0])) + ' × ' + fmtM(Math.abs(S.curP[1] - a[1]));
    if (S.shape === 'polygon' || S.shape === 'circle') return 'R = ' + fmtM(MD.dist(a, S.curP));
    return '';
  }

  /* ---------- chọn điểm trên mặt phẳng ---------- */
  const raycaster = new T.Raycaster(), ndc = new T.Vector2(), PLANE = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function setNdc(ev) { const r = canvas.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); }
  function groundAt(ev) { placeCamera(); setNdc(ev); raycaster.setFromCamera(ndc, cam); const t = new T.Vector3(); if (!raycaster.ray.intersectPlane(PLANE, t)) return null; return [t.x / MM, -t.z / MM]; }
  /* điểm dưới con trỏ: Mặt bằng = giao mặt phẳng nền; 3D = điểm trúng vật thể (nếu có), không thì mặt phẳng nền */
  function pointAt(ev) { if (S.view === '3d') { placeCamera(); setNdc(ev); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0]; if (hit) return [hit.point.x / MM, -hit.point.z / MM]; } return groundAt(ev); }
  const view2or3 = () => S.view === 'plan' || S.view === '3d';
  function mmPerPx(p) { const [, h] = size(); if (cam === ortho) return (2 * V.half / h) / MM; const d = cam.position.distanceTo(new T.Vector3(p[0] * MM, 0, -p[1] * MM)); return (2 * d * Math.tan((persp.fov * Math.PI / 180) / 2) / h) / MM; }
  function toScreen(p) { placeCamera(); const v = new T.Vector3(p[0] * MM, 0, -p[1] * MM).project(cam), [w, h] = size(); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
  function snapPlan(ev, raw) {
    if (ev.altKey) return { p: raw, kind: 'none' };
    const tol = 10 * mmPerPx(raw), ref = S.draft ? S.draft.last : (S.gripRef || null), ex = S.exclude || [], free = ev.shiftKey || !S.ortho, g = S.gridMm;
    const segs = doc.walls.filter((w) => !ex.includes(w.id)).concat(doc.grids.filter((g) => g.kind === 'line')).concat(doc.refs.filter((r) => r.base === S.planLevel)), ends = []; for (const w of segs) ends.push(w.a, w.b); if (S.draft) ends.push(S.draft.first);
    let p = raw;
    if (ref && !free) {
      const dx = p[0] - ref[0], dy = p[1] - ref[1], horiz = Math.abs(dx) >= Math.abs(dy), dir = horiz ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
      p = horiz ? [p[0], ref[1]] : [ref[0], p[1]]; const tp = (p[0] - ref[0]) * dir[0] + (p[1] - ref[1]) * dir[1];
      if (S.snapWall) {
        let best = null, bd = tol * 1.2;
        for (const q of ends) { const ax = (q[0] - ref[0]) * dir[0] + (q[1] - ref[1]) * dir[1], pp = Math.abs((q[0] - ref[0]) * -dir[1] + (q[1] - ref[1]) * dir[0]); if (ax > tol * 0.3 && pp <= tol && Math.abs(ax - tp) <= bd) { bd = Math.abs(ax - tp); best = [ref[0] + dir[0] * ax, ref[1] + dir[1] * ax]; } }
        if (best) return { p: best, kind: 'end' };
        bd = tol * 1.2;
        for (const w of segs) { const h = MD.rayHitSeg(ref, dir, w.a, w.b); if (h && h.t > tol * 0.3 && Math.abs(h.t - tp) <= bd) { bd = Math.abs(h.t - tp); best = h.p; } }
        if (best) return { p: best, kind: 'line' };
      }
      if (S.snapGrid) { const q = horiz ? [Math.round(p[0] / g) * g, p[1]] : [p[0], Math.round(p[1] / g) * g]; if (MD.dist(q, ref) > 1) return { p: q, kind: 'grid' }; }
      return { p, kind: 'none' };
    }
    if (S.snapWall) {
      let best = null, bd = tol; for (const q of ends) { const d = MD.dist(q, p); if (d <= bd) { bd = d; best = q; } } if (best) return { p: best.slice(), kind: 'end' };
      bd = tol; for (const w of segs) { const q = MD.nearestOnSeg(p, w.a, w.b), d = MD.dist(q, p); if (d <= bd) { bd = d; best = q; } } if (best) return { p: best, kind: 'line' };
    }
    if (S.snapGrid) return { p: [Math.round(p[0] / g) * g, Math.round(p[1] / g) * g], kind: 'grid' };
    return { p, kind: 'none' };
  }

  /* ---------- vẽ tường ---------- */
  function startDraft(p) { pushUndo(); S.draft = { first: p, last: p, added: 0 }; S.num = ''; renderAll(); }
  function endDraft() {
    if (S.rp || S.stp || S.sp || S.np || S.mp || S.mlp || S.rfp || S.shp || S.cup || S.fhp || S.alr || S.tk || S.msr) { S.tk = null; S.msr = null; S.alr = null; S.alh = null; S.shp = null; S.cup = null; S.fhp = null; S.jp = null; S.mlp = null; S.rfp = null; S.shp = null; S.cup = null; S.fhp = null; if (S.tool !== 'mgroup') S.gp = null; S.rp = null; S.stp = null; S.sp = null; S.np = null; if (S.mp) { S.mp = null; S.sel = []; rebuild(); renderAll(); } redraw(); }
    if (S.sp) { S.sp = null; ghost(null); hideMarks(); renderAll(); }
    if (mv) { cancelMove(); }
    if (S.dr) { S.dr = null; S.dhover = null; renderAll(); redraw(); }
    if (S.gp) { S.gp = null; S.gripRef = null; ghost(null); hideMarks(); renderAll(); }
    if (S.fp) { S.fp = null; S.gripRef = null; hideMarks(); renderAll(); redraw(); }
    if (!S.draft) return; const d = S.draft; S.draft = null; S.num = ''; if (!d.added) S.undo.pop(); // chưa vẽ đoạn nào thì bỏ bước hoàn tác thừa
    ghost(null); hideMarks(); renderAll();
  }
  function addSeg(p) {
    const d = S.draft; if (!d || MD.dist(d.last, p) < 1) return;
    const w = newWall(d.last, p); if (!w) return; d.last = p; d.added++; S.sel = []; rebuild(); renderAll();
  }
  function placeTyped() {
    const d = S.draft, len = parseFloat(String(S.num).replace(',', '.')); if (!d || !(len > 0)) return;
    const c = S.curP || [d.last[0] + 1, d.last[1]], L = MD.dist(d.last, c), u = L > 1e-6 ? [(c[0] - d.last[0]) / L, (c[1] - d.last[1]) / L] : [1, 0];
    S.num = ''; addSeg([d.last[0] + u[0] * len, d.last[1] + u[1] * len]); if (!S.chain) endDraft(); else ghost(d.last, null);
  }

  /* ---------- lớp phủ: dấu bắt điểm, nhãn kích thước ---------- */
  function hideMarks() { $('#snapMark').hidden = true; $('#dimLbl').hidden = true; }
  function updateOverlay() {
    updatePlanSvg(); updateDims(); updateTemp(); const mk = $('#snapMark'), lb = $('#dimLbl');
    const one = S.tool === 'select' && S.sel.length === 1 ? doc.wall(S.sel[0]) : null;
    const zT = $('#zgripT'), zB = $('#zgripB'), zw = one && S.view !== 'plan' ? one : null; zT.hidden = zB.hidden = !zw;
    if (zw) { const z = doc.wallZ(zw), mx = (zw.a[0] + zw.b[0]) / 2, my = (zw.a[1] + zw.b[1]) / 2, t = proj3(mx, my, z.z1), b = proj3(mx, my, z.z0); zT.style.left = t[0] + 'px'; zT.style.top = (t[1] - 12) + 'px'; zB.style.left = b[0] + 'px'; zB.style.top = (b[1] + 12) + 'px'; }
    const gone = S.tool === 'select' && S.gsel ? doc.grid(S.gsel) : null, tgt = one || gone; updateBubbles();
    for (const [el, end] of [[gripA, 'a'], [gripB, 'b']]) { el.hidden = !tgt; if (tgt) { const c = proj3(tgt[end][0], tgt[end][1], one ? doc.wallZ(one).z0 : 0); el.style.left = c[0] + 'px'; el.style.top = c[1] + 'px'; } }
    if ((S.tool === 'wall' || S.tool === 'grid') && S.curP && S.snap) { const s = toScreen(S.curP); mk.hidden = false; mk.className = S.snap.kind === 'none' ? 'grid' : S.snap.kind; mk.style.left = s[0] + 'px'; mk.style.top = s[1] + 'px'; } else mk.hidden = true;
    const sl = shapeLabel(); if (sl) { const c = toScreen(S.curP); lb.hidden = false; lb.style.left = c[0] + 'px'; lb.style.top = (c[1] - 6) + 'px'; lb.textContent = sl; } else if (S.draft && S.curP) { const a = toScreen(S.draft.last), b = toScreen(S.curP); lb.hidden = false; lb.style.left = (a[0] + b[0]) / 2 + 'px'; lb.style.top = (a[1] + b[1]) / 2 + 'px'; lb.textContent = S.num ? 'Nhập: ' + S.num + ' mm' : fmtM(MD.dist(S.draft.last, S.curP)); } else lb.hidden = true;
  }

  /* ---------- chuột / bàn phím trên khung nhìn ---------- */
  let nav = null;
  const camBasis = () => { const e = cam.matrixWorld.elements; return { r: new T.Vector3(e[0], e[1], e[2]), u: new T.Vector3(e[4], e[5], e[6]) }; };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => { const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return; e.preventDefault(); }, true); // chặn menu chuột phải của trình duyệt trong toàn app (ô nhập liệu vẫn giữ để dán/chép)
  $('#vec').addEventListener('contextmenu', (e) => { e.preventDefault(); const its = []; if (isSheet() && S.vpSel) its.push({ label: 'Xóa khung nhìn khỏi tờ', hint: 'Del', fn: delSel }, '-'); its.push(...viewItems()); if (anyHidden()) its.push('-', { label: 'Hiện lại các hạng mục đã ẩn', fn: () => commit(() => doc.setViewProp(vkey(), { vis: {} })) }); showCtx(e.clientX, e.clientY, its); });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true }); const nb = e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey);
    if (nb) { nav = { x: e.clientX, y: e.clientY, moved: false, mode: S.view === '3d' && !(e.button === 1 || e.shiftKey) ? 'orbit' : 'pan', btn: e.button }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    if (e.button !== 0) return;
    if ((S.tool === 'move' || S.tool === 'copy') && S.esel && S.view === 'plan') {
      const raw = groundAt(e); if (!raw) return; S.gripRef = S.emv ? S.emv.base : null; const sn = snapPlan(e, raw);
      if (!S.emv) { S.emv = { base: sn.p }; redraw(); return; }
      const d = [sn.p[0] - S.emv.base[0], sn.p[1] - S.emv.base[1]], cp = S.tool === 'copy'; S.emv = null; moveElemUI(S.esel, d, cp); return;
    }
    if (S.tool === 'section') {
      const raw = groundAt(e); if (!raw) return; S.gripRef = S.secp || null; const sn = snapPlan(e, raw);
      if (!S.secp) { S.secp = sn.p; redraw(); return; }
      const a = S.secp; S.secp = null; if (MD.dist(a, sn.p) < 200) { redraw(); return toast('Đường cắt quá ngắn.', 'err'); }
      let ns; commit(() => { ns = doc.addSection(a, sn.p); }); setTool('select'); setE('s' + ns.id); toast('Đã tạo ' + ns.name + '. Bấm đúp đường cắt hoặc chọn trong Trình duyệt dự án để mở.', 'ok'); return;
    }
    if (S.tool === 'level') {
      if (S.view === 'plan' || S.view === '3d') return toast('Vẽ cao độ tầng trong Mặt đứng (Trước / Phải / Sau / Trái).', 'err');
      const z = levelZ(e); if (z === null) return; const ex = doc.levels.find((l) => Math.abs(l.elev - z) < 1);
      if (ex) return toast('Đã có cao độ ' + z + ' mm (' + ex.name + ').', 'err');
      let nl; commit(() => { nl = doc.addLevel(z); }); S.lsel = null; renderAll(); toast('Đã tạo ' + nl.name + ' tại +' + (z / 1000).toFixed(3) + ' m', 'ok'); return;
    }
    if (S.tool === 'door' || S.tool === 'window') {
      S.og = S.view === 'plan' ? (wallUnder(e) || S.og) : wallUnder(e); if (!S.og) return toast('Rê chuột vào một tường rồi bấm để đặt ' + (S.tool === 'door' ? 'cửa đi' : 'cửa sổ') + '.', 'err');
      const k = S.tool, og = S.og; pushUndo(); const o = doc.addOpening(k, og.w.id, og.t, Object.assign({ hand: S.ohand || 1, swing: og.swing }, S.odef[k], doc.typeProps(k, S.otype[k]), S.owallop && k === 'window' ? { open: true, sill: 0 } : {})); if (!o) { S.undo.pop(); return toast('Không đủ chỗ trên tường hoặc chồng lên cửa khác.', 'err'); } changed(); return;
    }
    if (S.tool === 'comp' || S.tool === 't3d') {
      if (S.view !== 'plan') return toast('Đặt trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw);
      commit(() => { if (S.tool === 'comp') { const D = doc.COMP_DEF(S.cmp.kind); doc.addComp(S.cmp.kind, sn.p, { base: S.planLevel, rot: S.cmp.rot }); } else doc.addText3d(sn.p, S.t3.text, { base: S.planLevel, size: S.t3.size, thick: S.t3.thick }); }); return;
    }
    if (S.tool === 'joingeo' || S.tool === 'unjoingeo' || S.tool === 'jswitch') { joinTool(e); return; }
    if (S.tool === 'cgrid' || S.tool === 'cmull') {
      if (S.view !== 'plan') return toast('Thao tác trong Mặt bằng.', 'err'); const key = hit2d(e), raw = groundAt(e); if (!key || key[0] !== 'v' || !raw) return toast('Bấm vào vách kính.', 'err');
      const t = doc.curtain(+key.slice(1)), L = MD.dist(t.a, t.b), s = ((raw[0] - t.a[0]) * (t.b[0] - t.a[0]) + (raw[1] - t.a[1]) * (t.b[1] - t.a[1])) / L; let ok = false;
      commit(() => { ok = S.tool === 'cgrid' ? doc.addCurtainCut(t.id, 'u', s) : doc.toggleCurtainMull(t.id, s); }); if (!ok) toast(S.tool === 'cgrid' ? 'Quá gần một nẹp đã có.' : 'Bấm gần một nẹp đứng (trong 400 mm).', 'err'); return;
    }
    if (S.tool === 'face' || S.tool === 'dormer') {
      if (S.view !== 'plan') return toast('Vẽ trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw);
      if (!S.fhp) { const fl = doc.floors.filter((f) => f.base === S.planLevel && ph(f) && pinPoly(raw, f.pts) && (S.tool === 'face' || f.sub === 'roof')); const f = fl.find((x) => x.sub === 'roof') || fl[0]; if (!f) return toast(S.tool === 'dormer' ? 'Điểm đầu phải nằm trên một mái.' : 'Điểm đầu phải nằm trên sàn/trần/mái.', 'err'); S.fhp = { fid: f.id, p: sn.p }; redraw(); return; }
      const a0 = S.fhp.p, f = doc.floor(S.fhp.fid); S.fhp = null; let ok = false; commit(() => { ok = !!doc.addShaft([a0, [sn.p[0], a0[1]], sn.p, [a0[0], sn.p[1]]], { floor: f.id, base: f.base, top: f.base, name: S.tool === 'dormer' ? 'Lỗ mái' : 'Lỗ theo mặt' }); }); if (!ok) toast('Quá nhỏ.', 'err'); return;
    }
    if (S.tool === 'mgroup') {
      if (S.view !== 'plan') return toast('Chọn đối tượng trong Mặt bằng.', 'err'); const wu = wallUnder(e), key = hit2d(e) || (wu ? 'w' + wu.w.id : null); if (!key) return;
      if (doc.mgroupOf(key)) return toast('Đối tượng đã thuộc một nhóm.', 'err'); S.gp = S.gp || []; S.gp = S.gp.includes(key) ? S.gp.filter((x) => x !== key) : S.gp.concat(key); redraw(); renderAll(); return;
    }
    if (S.tool === 'shaft' || S.tool === 'curtain') {
      if (S.view !== 'plan') return toast('Vẽ trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw), key = S.tool === 'shaft' ? 'shp' : 'cup';
      if (!S[key]) { S[key] = sn.p; redraw(); return; } const a0 = S[key]; S[key] = null; let ok = false;
      commit(() => { ok = S.tool === 'shaft' ? !!doc.addShaft([a0, [sn.p[0], a0[1]], sn.p, [a0[0], sn.p[1]]], { base: S.planLevel, top: S.planLevel, name: S.shname }) : !!doc.addCurtain(a0, sn.p, { base: S.planLevel }); }); if (!ok) toast('Quá nhỏ.', 'err'); return;
    }
    if (S.tool === 'mline' || S.tool === 'ref') {
      if (S.view !== 'plan') return toast('Vẽ trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw), key = S.tool === 'mline' ? 'mlp' : 'rfp';
      if (!S[key]) { S[key] = sn.p; redraw(); return; } const a0 = S[key]; let ok = false; commit(() => { ok = S.tool === 'mline' ? !!doc.addMLine(a0, sn.p, { base: S.planLevel }) : !!doc.addRef(a0, sn.p); }); if (S.tool === 'mline' && ok) S[key] = sn.p; else S[key] = null; return;
    }
    if (S.tool === 'align') {
      if (!view2or3()) return toast('Dùng công cụ này trong Mặt bằng.', 'err'); const c = alignPick(e); if (!c) return toast('Rê chuột sát một đường (mặt tường, lưới trục, cạnh sàn, cạnh cột...) rồi bấm. Tab: đổi đường khác.', 'err');
      if (!S.alr) { S.alr = c; S.alh = null; redraw(); toast('Đã chọn đường tham chiếu. Bấm đường cần dời cho trùng với nó.'); return; }
      let res = null; const ref = S.alr; commit(() => { res = doc.alignApply(ref, c); }); if (!S.alMulti) S.alr = null; S.alh = null;
      if (!res.ok) toast({ par: 'Hai đường phải song song.', same: 'Chọn đường của một phần tử khác.', fit: 'Không dời được: tường/sàn sẽ bị co hoặc cửa không còn đủ chỗ.', none: 'Không căn được.' }[res.err] || 'Không căn được.', 'err'); redraw(); return;
    }
    if (S.tool === 'offset' || S.tool === 'split' || S.tool === 'trim') {
      if (!view2or3()) return toast('Dùng công cụ này trong Mặt bằng hoặc 3D.', 'err'); const raw = pointAt(e); if (!raw) return; const og = wallUnder(e), w = og && og.w; if (!w) return toast('Rê chuột vào một tường rồi bấm.', 'err');
      if (S.tool === 'offset') { const L = doc.length(w), side = ((raw[0] - w.a[0]) * -(w.b[1] - w.a[1]) + (raw[1] - w.a[1]) * (w.b[0] - w.a[0])) / L >= 0 ? 1 : -1; commit(() => { doc.offsetWall(w.id, side * S.offd); }); return; }
      if (S.tool === 'split') { let ok = false; commit(() => { ok = !!doc.splitWall(w.id, raw); }); if (!ok) toast('Không tách được tại đây (sát đầu mút hoặc nằm trong cửa).', 'err'); return; }
      if (!S.mp) { S.mp = { id: w.id, p: raw }; S.sel = [w.id]; rebuild(); renderAll(); toast(S.tool === 'align' ? 'Bấm tường cần căn chỉnh theo tường vừa chọn.' : 'Bấm tường thứ hai (phía cần giữ).'); return; }
      const m = S.mp; S.mp = null; S.sel = []; let ok = false; commit(() => { ok = S.tool === 'align' ? doc.alignWall(m.id, w.id) : doc.trimCorner(m.id, m.p, w.id, raw); }); if (!ok) toast(S.tool === 'align' ? 'Hai tường phải song song.' : 'Hai tường song song hoặc không thể nối (cửa không còn đủ chỗ).', 'err'); else if (S.tool === 'trim') { S.pvP = null; setTool('select'); } return;
    }
    if (MT2.includes(S.tool)) { tool2Click(e); return; }
    if (NOTE_T[S.tool]) {
      if (S.view !== 'plan') return toast('Đặt chú thích trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw), [kind, need] = NOTE_T[S.tool];
      if (kind === 'tag') { const key = hit2d(e) || S.hoverE || (S.hoverW ? 'w' + S.hoverW : null); if (!key || key[0] === 'n' || !doc.elemCenter(key)) return toast('Rê chuột vào đối tượng cần gắn nhãn (cửa, tường, cột, sàn, phòng...).', 'err'); const off = mmPerPx(raw) * 36; commit(() => { doc.addNote('tag', { base: S.planLevel, target: key, p: [raw[0] + off, raw[1] - off] }); }); return; }
      S.np = (S.np || []).concat([sn.p]);
      if (S.np.length >= need) { const pts = S.np; S.np = null; let n; commit(() => { n = doc.addNote(kind, kind === 'text' || need === 1 ? { base: S.planLevel, p: pts[0] } : { base: S.planLevel, pts, p: pts[0] }); }); if (kind === 'text' && n) { const id = n.id; setTool('select'); S.esel = 'n' + id; renderAll(); renderProps(); } return; }
      redraw(); return;
    }
    if (S.tool === 'room' || S.tool === 'area') {
      if (S.view !== 'plan') return toast('Đặt trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; let r = null; commit(() => { r = S.tool === 'room' ? doc.addRoomAt(raw, S.planLevel) : doc.addAreaAt(raw, S.planLevel); }); if (!r) toast('Không tìm thấy vùng kín: kiểm tra tường có khép kín (hoặc dùng Phân chia phòng).', 'err'); return;
    }
    if (S.tool === 'sep') {
      if (S.view !== 'plan') return toast('Vẽ trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw);
      if (!S.sp) { S.sp = sn.p; redraw(); return; } const a0 = S.sp; S.sp = null; commit(() => { doc.addSep(a0, sn.p, S.planLevel); }); return;
    }
    if (S.tool === 'railing') {
      if (S.view !== 'plan') return toast('Vẽ lan can trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw);
      if (!S.rp) { S.rp = sn.p; redraw(); return; } const a0 = S.rp; let ok = false; commit(() => { ok = !!doc.addRailing(a0, sn.p, Object.assign({ base: S.planLevel }, S.rdef)); }); if (ok) S.rp = sn.p; else toast('Đoạn lan can quá ngắn.', 'err'); return;
    }
    if (S.tool === 'stair') {
      if (S.view !== 'plan') return toast('Vẽ cầu thang trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw);
      if (!S.stp) { S.stp = sn.p; redraw(); return; } const a0 = S.stp; S.stp = null; let ok = false; commit(() => { ok = !!doc.addStair(a0, sn.p, Object.assign({ base: S.planLevel }, S.sdef)); }); if (!ok) toast('Vế thang quá ngắn.', 'err'); return;
    }
    if (S.tool === 'column') { const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw), base = S.view === 'plan' ? S.planLevel : doc.levels[0].id; commit(() => { doc.addColumn(sn.p, Object.assign({}, S.cdef, doc.typeProps('column', S.ctype), { base })); }); return; }
    if (S.tool === 'floor') {
      if (S.view !== 'plan') return toast('Vẽ sàn trong Mặt bằng.', 'err'); const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw); S.curP = sn.p;
      if (S.fshape === 'rect') { if (!S.fp) { S.fp = [sn.p]; S.gripRef = null; syncTools(); redraw(); return; } const a0 = S.fp[0], b0 = sn.p; S.fp = null; S.gripRef = null; finishFloor([[a0[0], a0[1]], [b0[0], a0[1]], [b0[0], b0[1]], [a0[0], b0[1]]]); return; }
      const first = S.fp && S.fp[0]; if (S.fp && S.fp.length >= 3) { const s0 = toScreen(first), s1 = toScreen(sn.p); if (Math.hypot(s0[0] - s1[0], s0[1] - s1[1]) < 12) { const pts = S.fp; S.fp = null; S.gripRef = null; finishFloor(pts); return; } }
      S.fp = (S.fp || []).concat([sn.p]); S.gripRef = sn.p; syncTools(); redraw(); return;
    }
    if (S.tool === 'select' && S.view !== 'plan' && S.view !== '3d') { const lv = pickLevel(e); if (lv) { S.esel = null; S.sel = []; S.gsel = null; S.dsel = null; S.lsel = lv.id; rebuild(); renderAll(); return; } }
    if (S.tool === 'move' || S.tool === 'copy') {
      if (S.view === 'front' || S.view === 'back' || S.view === 'left' || S.view === 'right') return toast('Di chuyển / sao chép trong Mặt bằng hoặc 3D.', 'err');
      if (!hasSelection()) { pickWall(e); if (hasSelection()) syncTools(); return; }
      const raw = groundAt(e); if (!raw) return;
      if (!mv) { const sn = snapPlan(e, raw); S.curP = sn.p; if (!startMove(sn.p, S.tool === 'copy' || e.ctrlKey || e.metaKey, 'tool')) return toast('Chọn tường hoặc lưới trục để di chuyển.', 'err'); syncTools(); redraw(); return; }
      updateMove(e); const wasCopy = mv.copy; finishMove(S.tool === 'move'); if (S.tool === 'move') setTool('select'); else if (wasCopy) { renderAll(); } return;
    }
    if (S.tool === 'paste') { const raw = groundAt(e); if (!raw || !S.clip) return; pasteAt(snapPlan(e, raw).p); return; }
    if (S.tool === 'dim') {
      if (S.view !== 'plan') return; const refs = S.dr ? S.dr.refs : [];
      if (refs.length < 2) { updateDimHover(e); const h = S.dhover; if (!h || refs.some((r) => sameRef(r, h))) return; S.dr = { refs: refs.concat([h]) }; S.curRaw = groundAt(e); syncTools(); redraw(); return; }
      const raw = groundAt(e); if (!raw) return; const pts = refs; pushUndo(); const d = doc.addDim({ kind: S.dkind, refs: pts, p: raw });
      S.dr = null; S.dhover = null; if (!d) { S.undo.pop(); toast('Không đo được: hai cạnh trùng nhau hoặc khoảng cách bằng 0.', 'err'); renderAll(); redraw(); return; } changed(); redraw(); return;
    }
    if (S.tool === 'grid') {
      if (S.gshape === 'pick') { placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0]; if (!hit) return toast('Bấm vào một tường để lấy đường tim làm lưới trục.', 'err'); const w = doc.wall(hit.object.userData.id); commit(() => doc.addGrid({ a: w.a, b: w.b })); return; }
      const raw = groundAt(e); if (!raw) return toast('Vẽ lưới trục ở "Mặt bằng" hoặc "3D".', 'err');
      S.gripRef = S.gshape === 'line' && S.gp && S.gp.length === 1 ? S.gp[0] : null; const sn = snapPlan(e, raw), need = S.gshape === 'arc' ? 3 : 2; S.curP = sn.p; S.snap = sn; S.gp = S.gp || [];
      if (S.gp.length + 1 >= need) { const pts = S.gp.concat([sn.p]); S.gp = null; S.gripRef = null; ghost(null); commit(() => { doc.addGrid(need === 3 ? { kind: 'arc', a: pts[0], b: pts[1], c: pts[2] } : { a: pts[0], b: pts[1] }); }); }
      else { S.gp.push(sn.p); previewGrid(); syncTools(); }
      redraw(); return;
    }
    if (S.tool === 'wall') {
      const raw = groundAt(e); if (!raw) return toast('Vẽ tường ở "Mặt bằng" hoặc "3D" (không vẽ được trên mặt đứng).', 'err');
      if (S.shape !== 'line') {
        const sn = snapPlan(e, raw), need = S.shape === 'arc' ? 3 : 2; S.curP = sn.p; S.snap = sn; S.sp = S.sp || [];
        if (S.sp.length + 1 >= need) { const sh = shapePoints(S.shape, S.sp, sn.p); S.sp = null; ghost(null); if (sh) createShape(sh); else renderAll(); }
        else { S.sp.push(sn.p); previewShape(); syncTools(); }
        redraw(); return;
      }
      const sn = snapPlan(e, raw); if (!S.draft) startDraft(sn.p); else { addSeg(sn.p); if (!S.chain) { endDraft(); S.curP = sn.p; return; } }
      S.curP = sn.p; S.snap = sn; if (S.draft) ghost(S.draft.last, S.curP); redraw(); return;
    }
    placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hh = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0], hitW = hh ? hh.object.userData.id : null, hitG = hh ? null : hitGrid(e);
    selBox = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, moved: false, ev: e, hitW, hitG }; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ }
  });
  /* ---------- quét chọn: trái→phải = chỉ chọn vật nằm trọn trong ô; phải→trái = chọn mọi vật chạm ô ---------- */
  let selBox = null; const sbEl = $('#selBox');
  function proj3(x, y, z) { const v = new T.Vector3(x * MM, z * MM, -y * MM).project(cam), [w, h] = size(); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
  function segHitsRect(p, q, r) { // đoạn pq cắt hoặc nằm trong hình chữ nhật r = [x0,y0,x1,y1]
    const inR = (a) => a[0] >= r[0] && a[0] <= r[2] && a[1] >= r[1] && a[1] <= r[3]; if (inR(p) || inR(q)) return true;
    let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
    for (const [pp, qq] of [[-dx, p[0] - r[0]], [dx, r[2] - p[0]], [-dy, p[1] - r[1]], [dy, r[3] - p[1]]]) { if (pp === 0) { if (qq < 0) return false; } else { const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
    return true;
  }
  function boxSelect(r, window_) {
    placeCamera(); const out = [];
    for (const w of doc.walls.filter(ph)) {
      const poly = doc.wallPolygon(w), zz = doc.wallZ(w), pts = [];
      for (const z of [zz.z0, zz.z1]) for (const c of poly) pts.push(proj3(c[0], c[1], z));
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      if (window_) { if (Math.min(...xs) >= r[0] && Math.max(...xs) <= r[2] && Math.min(...ys) >= r[1] && Math.max(...ys) <= r[3]) out.push(w.id); continue; }
      const E = []; for (let i = 0; i < 4; i++) { E.push([pts[i], pts[(i + 1) % 4]], [pts[4 + i], pts[4 + (i + 1) % 4]], [pts[i], pts[4 + i]]); }
      if (E.some(([p, q]) => segHitsRect(p, q, r))) out.push(w.id);
    }
    return out;
  }
  /* ---------- kéo điểm đầu / điểm cuối của tường đang chọn (các tường nối chung điểm đó dời theo) ---------- */
  $('#bubbles').addEventListener('pointerdown', (e) => { const b = e.target.closest('.bub'); if (!b || e.button !== 0 || S.tool !== 'select') return; e.stopPropagation(); e.preventDefault(); selectGrid(+b.dataset.gid); });
  const gripA = $('#gripA'), gripB = $('#gripB'); let gd = null;
  for (const [el, end] of [[gripA, 'a'], [gripB, 'b']]) {
    el.addEventListener('pointerdown', (e) => {
      const isG = !!S.gsel; if (e.button !== 0 || (!isG && S.sel.length !== 1)) return; e.stopPropagation(); e.preventDefault(); el.setPointerCapture(e.pointerId);
      const list = isG ? [[doc.grid(S.gsel), end]] : doc.endpointGroup(S.sel[0], end), w = list[0][0]; gd = { end, id: w.id, moved: false, list, isG }; S.exclude = isG ? [] : list.map((x) => x[0].id); S.gripRef = w[end === 'a' ? 'b' : 'a'].slice(); pushUndo();
    });
    el.addEventListener('pointermove', (e) => {
      if (!gd || gd.end !== end) return; const raw = groundAt(e); if (!raw) return; const sn = snapPlan(e, raw), other = gd.list[0][0][end === 'a' ? 'b' : 'a'];
      if (MD.dist(other, sn.p) < 1) return; gd.moved = true; for (const [o, en] of gd.list) o[en] = sn.p.slice(); S.snap = sn; rebuild(); renderProps(); redraw();
      const lb = $('#dimLbl'), c = proj3(sn.p[0], sn.p[1], gd.isG ? 0 : doc.wallZ(gd.list[0][0]).z0); lb.hidden = false; lb.style.left = c[0] + 'px'; lb.style.top = (c[1] - 6) + 'px'; lb.textContent = fmtM(MD.dist(other, sn.p)); $('#stPos').textContent = 'X: ' + f2(sn.p[0] / 1000) + '  Y: ' + f2(sn.p[1] / 1000);
    });
    const done = (e) => { if (!gd) return; const g = gd; gd = null; S.exclude = null; S.gripRef = null; try { el.releasePointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ } $('#dimLbl').hidden = true; if (!g.moved) S.undo.pop(); else { S.redo = []; changed(); } };
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
  /* ---------- kéo mũi tên lên/xuống để đổi cao độ đỉnh (▲) hoặc chân (▼) của tường ---------- */
  let zd = null;
  const zPlane = new T.Plane(), zv = new T.Vector3(), zp = new T.Vector3();
  function zAt(e, mx, my) { // cao độ (mm) của tia chuột trên mặt phẳng đứng đi qua giữa tường, quay mặt về phía camera
    placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); cam.getWorldDirection(zv); zv.y = 0; if (zv.lengthSq() < 1e-9) return null; zv.normalize();
    zPlane.setFromNormalAndCoplanarPoint(zv, zp.set(mx * MM, 0, -my * MM)); const hit = new T.Vector3(); return raycaster.ray.intersectPlane(zPlane, hit) ? hit.y / MM : null;
  }
  function wallUnder(e) {
    let p = null;
    if (S.view === 'plan') p = groundAt(e); else { placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh && c.userData.id !== undefined), false)[0]; if (hit) p = [hit.point.x / MM, -hit.point.z / MM]; }
    if (!p) return null; let best = null, bd = 1e9;
    for (const w of doc.walls.filter(ph)) { const q = MD.nearestOnSeg(p, w.a, w.b), d = MD.dist(p, q), { eL, eR } = doc.edges(w), tol = Math.max(Math.abs(eL), Math.abs(eR)) + 120; if (d < tol && d < bd) { bd = d; best = w; } }
    if (!best) return null; const L = doc.length(best), n = [-(best.b[1] - best.a[1]) / L, (best.b[0] - best.a[0]) / L];
    return { w: best, t: doc.tOnWall(best, p), swing: ((p[0] - best.a[0]) * n[0] + (p[1] - best.a[1]) * n[1]) >= 0 ? 1 : -1 };
  }
  function finishFloor(pts, bound) { if (S.fsub === 'area') { commit(() => { doc.addArea(pts, { base: S.planLevel }); }); return; } let f; commit(() => { f = doc.addFloor(pts, Object.assign({ base: S.planLevel, off: S.fdef.off }, doc.typeProps('floor', S.ftype), S.fsub === 'ceiling' ? { sub: 'ceiling', thick: 20, off: 2700, color: '#e9e6df' } : S.fsub === 'roof' ? { sub: 'roof', thick: 150, off: 3000, color: '#b5654a' } : {}, bound ? { bound } : {})); }); if (!f) toast('Đường biên sàn không hợp lệ (cần ≥ 3 điểm, có diện tích).', 'err'); }
  function levelZ(e) { const z = zAt(e, 0, 0); return z === null ? null : Math.round(z / 50) * 50; }
  function pickLevel(e) { const r = canvas.getBoundingClientRect(), y = e.clientY - r.top; placeCamera(); return doc.levels.find((l) => Math.abs(proj3(0, 0, l.elev)[1] - y) < 6) || null; }
  function zSnap(v) { let best = Math.round(v / 10) * 10; for (const l of doc.levels) if (Math.abs(l.elev - v) < 80) best = l.elev; return best; }
  for (const [el, which] of [[$('#zgripT'), 'top'], [$('#zgripB'), 'bot']]) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || S.sel.length !== 1) return; e.stopPropagation(); e.preventDefault(); el.setPointerCapture(e.pointerId);
      const w = doc.wall(S.sel[0]), mx = (w.a[0] + w.b[0]) / 2, my = (w.a[1] + w.b[1]) / 2, zz = doc.wallZ(w), h0 = zAt(e, mx, my); if (h0 === null) return;
      zd = { id: w.id, which, mx, my, off: h0 - (which === 'top' ? zz.z1 : zz.z0), z1: zz.z1, moved: false }; pushUndo();
    });
    el.addEventListener('pointermove', (e) => {
      if (!zd || zd.which !== which) return; const w = doc.wall(zd.id), h = zAt(e, zd.mx, zd.my); if (h === null) return; const v = zSnap(h - zd.off), zz = doc.wallZ(w);
      if (which === 'top') { if (v - zz.z0 < 10) return; if (w.top === 'unc') w.h = v - zz.z0; else w.topOff = v - doc.level(w.top).elev; }
      else { if (zd.z1 - v < 10) return; w.baseOff = v - doc.level(w.base).elev; if (w.top === 'unc') w.h = zd.z1 - v; } // kéo chân: giữ nguyên cao độ đỉnh
      zd.moved = true; rebuild(); renderProps(); redraw();
      const lb = $('#dimLbl'), z = doc.wallZ(w), c = proj3(zd.mx, zd.my, which === 'top' ? z.z1 : z.z0); lb.hidden = false; lb.style.left = c[0] + 'px'; lb.style.top = (c[1] - (which === 'top' ? 30 : -6)) + 'px'; lb.textContent = (which === 'top' ? 'Đỉnh ' : 'Chân ') + Math.round(which === 'top' ? z.z1 : z.z0) + ' mm · cao ' + Math.round(z.z1 - z.z0) + ' mm';
    });
    const zdone = (e) => { if (!zd) return; const g = zd; zd = null; try { el.releasePointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ } $('#dimLbl').hidden = true; if (!g.moved) S.undo.pop(); else { S.redo = []; changed(); } };
    el.addEventListener('pointerup', zdone); el.addEventListener('pointercancel', zdone);
  }
  function boxEnd(e) {
    const b = selBox; selBox = null; sbEl.hidden = true; try { canvas.releasePointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ }
    if (!b) return false; if (!b.moved) { pickWall(b.ev); return true; }
    const cr = canvas.getBoundingClientRect(), x0 = Math.min(b.x0, b.x1) - cr.left, x1 = Math.max(b.x0, b.x1) - cr.left, y0 = Math.min(b.y0, b.y1) - cr.top, y1 = Math.max(b.y0, b.y1) - cr.top;
    const ids = boxSelect([x0, y0, x1, y1], b.x1 >= b.x0), add = e.ctrlKey || e.metaKey || e.shiftKey;
    setSel(add ? Array.from(new Set(S.sel.concat(ids))) : ids); return true;
  }
  /* các đường căn chỉnh gần con trỏ (gần nhất trước); Tab đổi sang đường kế tiếp */
  function alignList(e) {
    const raw = pointAt(e); if (!raw) return []; const tol = mmPerPx(raw) * 9, z = doc.vrZ(S.planLevel), list = [];
    for (const c of doc.alignCands(S.planLevel, z, S.alPref || 'face')) { const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((raw[0] - c.a[0]) * dx + (raw[1] - c.a[1]) * dy) / L2)), d = Math.hypot(raw[0] - c.a[0] - dx * t, raw[1] - c.a[1] - dy * t); if (d <= tol) list.push({ c, d }); }
    return list.sort((x, y) => x.d - y.d).map((x) => x.c);
  }
  const alKey = (c) => c.t + c.id + ':' + c.i;
  function alignPick(e) { const l = alignList(e); if (!l.length) return null; return l[(S.alTab || 0) % l.length]; }
  canvas.addEventListener('pointermove', (e) => {
    if (mv && !nav) { updateMove(e); return; }
    if (S.tool === 'align' && view2or3() && !nav) { const l = alignList(e), k = l.length ? alKey(l[0]) : ''; if (k !== S.alK) { S.alK = k; S.alTab = 0; } const h = l.length ? l[(S.alTab || 0) % l.length] : null; if ((h ? alKey(h) : '') !== (S.alh ? alKey(S.alh) : '')) { S.alh = h; redraw(); } }
    if (S.tool === 'paste' && S.clip && !nav) { const raw = groundAt(e); if (raw) { S.curP = snapPlan(e, raw).p; previewPaste(S.curP); } }
    if (selBox && !selBox.moved && Math.hypot(e.clientX - selBox.x0, e.clientY - selBox.y0) >= 5) selBox.moved = true;
    if (selBox && selBox.moved && (selBox.hitW !== null || selBox.hitG !== null) && !mv && !selBox.noDrag) { // kéo từ trên vật thể → di chuyển (giữ Ctrl: sao chép)
      const b = selBox, ev = b.ev; selBox = null; sbEl.hidden = true;
      if (b.hitW !== null && !S.sel.includes(b.hitW)) setSel([b.hitW]); else if (b.hitG !== null && S.gsel !== b.hitG) selectGrid(b.hitG);
      const rawB = groundAt(ev); if (rawB && startMove(rawB, ev.ctrlKey || ev.metaKey, 'drag')) { updateMove(e); return; }
    }
    if (selBox) {
      selBox.x1 = e.clientX; selBox.y1 = e.clientY; if (!selBox.moved && Math.hypot(selBox.x1 - selBox.x0, selBox.y1 - selBox.y0) < 5) return; selBox.moved = true;
      const cr = canvas.getBoundingClientRect(), wnd = selBox.x1 >= selBox.x0; sbEl.hidden = false; sbEl.className = wnd ? 'win' : 'cross';
      sbEl.style.left = Math.min(selBox.x0, selBox.x1) - cr.left + 'px'; sbEl.style.top = Math.min(selBox.y0, selBox.y1) - cr.top + 'px'; sbEl.style.width = Math.abs(selBox.x1 - selBox.x0) + 'px'; sbEl.style.height = Math.abs(selBox.y1 - selBox.y0) + 'px'; return;
    }
    if (nav) {
      const dx = e.clientX - nav.x, dy = e.clientY - nav.y; if (!nav.moved && Math.hypot(dx, dy) < 4) return; nav.moved = true; nav.x = e.clientX; nav.y = e.clientY;
      const [, h] = size();
      if (nav.mode === 'orbit') { V.yaw -= dx * 0.006; V.pitch = Math.max(0.03, Math.min(1.5, V.pitch + dy * 0.006)); }
      else if (S.view === '3d') { const s = 2 * V.dist * Math.tan((persp.fov * Math.PI / 180) / 2) / h, r = [Math.cos(V.yaw), -Math.sin(V.yaw)], f = [-Math.sin(V.yaw), -Math.cos(V.yaw)]; V.tx += -r[0] * dx * s + f[0] * dy * s; V.tz += -r[1] * dx * s + f[1] * dy * s; }
      else { placeCamera(); const b = camBasis(), s = 2 * V.half / h; V.tx += -b.r.x * dx * s + b.u.x * dy * s; V.ty += -b.r.y * dx * s + b.u.y * dy * s; V.tz += -b.r.z * dx * s + b.u.z * dy * s; if (S.view === 'plan') V.ty = 0; }
      redraw(); return;
    }
    if (S.tool === 'dim') { updateDimHover(e); if (S.dr && S.dr.refs.length === 2) { S.curRaw = groundAt(e); redraw(); } }
    updateHover(e); if ((S.tool === 'trim' && S.mp) || S.tool === 'split' || S.tool === 'splitg') { S.pvP = pointAt(e); redraw(); knife3d(); }
    if (S.tool === 'level' && S.view !== 'plan' && S.view !== '3d') { S.lghost = levelZ(e); redraw(); }
    if (S.tool === 'door' || S.tool === 'window') { S.og = wallUnder(e); const r = S.og; $('#stSnap').innerHTML = r ? '<b>Tường ' + r.w.id + '</b>' : ''; ghostOpening(); redraw(); }
    if ((S.tool === 'move' || S.tool === 'copy') && S.esel && S.view === 'plan') { const rw = groundAt(e); if (rw) { S.gripRef = S.emv ? S.emv.base : null; const sn = snapPlan(e, rw); S.curP = sn.p; S.snap = sn; redraw(); } }
    if (S.tool === 'section') { const rw = groundAt(e); if (rw) { S.gripRef = S.secp || null; const sn = snapPlan(e, rw); S.curP = sn.p; S.snap = sn; redraw(); } }
    if ((S.tool === 'column' || S.tool === 'floor' || S.tool === 'stair' || S.tool === 'railing' || S.tool === 'sep' || NOTE_T[S.tool] || ['comp', 't3d', 'mline', 'ref', 'shaft', 'curtain', 'mgroup', 'cgrid', 'cmull', 'face', 'dormer'].includes(S.tool)) && S.view !== 'level') { const rw = groundAt(e); if (rw) { if (S.tool === 'floor') S.gripRef = S.fp && S.fshape === 'poly' ? S.fp[S.fp.length - 1] : null; const sn = snapPlan(e, rw); S.curP = sn.p; S.snap = sn; redraw(); } }
    if ((S.tool === 'room' || S.tool === 'area') && S.view === 'plan') { const rw = groundAt(e); const pv = rw ? doc.faceAt(S.planLevel, rw, S.tool === 'room') : null; if (JSON.stringify(pv) !== JSON.stringify(S.rprev)) { S.rprev = pv; redraw(); } }
    const raw = groundAt(e); if (raw) $('#stPos').textContent = 'X: ' + f2(raw[0] / 1000) + '  Y: ' + f2(raw[1] / 1000);
    if (S.tool === 'grid' && raw) { S.gripRef = S.gshape === 'line' && S.gp && S.gp.length === 1 ? S.gp[0] : null; const sn = snapPlan(e, raw); S.curP = sn.p; S.snap = sn; if (S.gp) previewGrid(); redraw(); }
    if (S.tool === 'wall' && raw) { const sn = snapPlan(e, raw); S.curP = sn.p; S.snap = sn; $('#stSnap').innerHTML = sn.kind === 'end' ? '<b>Đầu mút</b>' : sn.kind === 'line' ? '<b>Thân tường</b>' : sn.kind === 'grid' ? 'Lưới' : ''; if (S.draft) ghost(S.draft.last, S.curP); else if (S.sp) previewShape(); redraw(); }
  });
  canvas.addEventListener('pointerup', (e) => { if (mv && mv.mode === 'drag') { try { canvas.releasePointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ } finishMove(true); return; } if (selBox) { boxEnd(e); return; } if (!nav) return; const n = nav; nav = null; try { canvas.releasePointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ } if (n.btn === 2 && !n.moved) { openCtx(e); return; } if (n.btn === 2 && !n.moved && (S.draft || S.sp || S.gp || S.dr || mv)) endDraft(); });
  canvas.addEventListener('dblclick', () => { if (S.draft) endDraft(); if (S.tool === 'select' && S.esel && S.esel[0] === 's') setView('sec:' + S.esel.slice(1)); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); const f = Math.exp(Math.max(-300, Math.min(300, e.deltaY)) * 0.0015); placeCamera();
    if (S.view === '3d') { const g = groundAt(e); V.dist = Math.max(0.5, Math.min(900, V.dist * f)); if (g) { V.tx += (g[0] * MM - V.tx) * (1 - f); V.tz += (-g[1] * MM - V.tz) * (1 - f); } }
    else { setNdc(e); const [w, h] = size(), b = camBasis(), ox = ndc.x * V.half * (w / h), oy = ndc.y * V.half; V.tx += (b.r.x * ox + b.u.x * oy) * (1 - f); V.ty += (b.r.y * ox + b.u.y * oy) * (1 - f); V.tz += (b.r.z * ox + b.u.z * oy) * (1 - f); if (S.view === 'plan') V.ty = 0; V.half = Math.max(0.2, Math.min(600, V.half * f)); }
    redraw();
  }, { passive: false });
  function pickWall(e) {
    placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0], add = e.ctrlKey || e.metaKey || e.shiftKey;
    const ek = hit2d(e) || (hit && hit.object.userData.key);
    if (e.altKey) { const key = ek || (hit && hit.object.userData.id ? 'w' + hit.object.userData.id : null), g = key && doc.mgroupOf(key); if (g) { selectMGroup(g.id); return; } }
    if (ek) { setE(ek); return; }
    if (!hit) { const gid = hitGrid(e); if (gid) { selectGrid(gid); return; } if (!add) setSel([]); return; }
    const id = hit.object.userData.id; setSel(add ? (S.sel.includes(id) ? S.sel.filter((x) => x !== id) : S.sel.concat(id)) : [id]);
  }
  const JNAME = { w: 'Tường', c: 'Cột', f: 'Sàn/Trần/Mái' };
  const jname = (k) => (JNAME[k[0]] || k[0]) + ' ' + k.slice(1);
  function pickJoinKey(e) {
    placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hits = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false);
    for (const h of hits) { const u = h.object.userData; if (u.key && 'cf'.includes(u.key[0])) return u.key; if (u.id && !u.key) return 'w' + u.id; } return null;
  }
  function joinMark(k) { if (k[0] === 'w') { S.esel = null; S.sel = [+k.slice(1)]; } else { S.sel = []; S.esel = k; } rebuild(); renderAll(); }
  function joinTool(e) {
    const k = pickJoinKey(e); if (!k) return toast('Bấm vào tường, cột hoặc sàn/trần/mái.', 'err');
    if (!S.jp) {
      if (S.tool === 'unjoingeo') { const js = doc.joinsOf(k); if (!js.length) return toast(jname(k) + ' chưa được nối với phần tử nào.', 'err'); if (js.length === 1) { commit(() => doc.removeJoin(k, js[0].key)); toast('Đã hủy nối ' + jname(k) + ' – ' + jname(js[0].key) + '.', 'ok'); return; } }
      S.jp = k; joinMark(k); toast(S.tool === 'joingeo' ? 'Chọn phần tử thứ hai để nối (phần thể tích chung thuộc phần tử đầu).' : S.tool === 'jswitch' ? 'Chọn phần tử đã nối với nó để đổi thứ tự.' : jname(k) + ' nối với nhiều phần tử – chọn phần tử cần hủy nối.', 'ok'); return;
    }
    const a = S.jp; if (k === a) return; S.jp = null; let ok = false, msg = '';
    commit(() => { if (S.tool === 'joingeo') { ok = !!doc.addJoin(a, k); msg = ok ? 'Đã nối ' + jname(a) + ' với ' + jname(k) + '.' : 'Không nối được: hai phần tử phải chồng hoặc chạm nhau (và chưa nối).'; } else if (S.tool === 'unjoingeo') { ok = doc.removeJoin(a, k); msg = ok ? 'Đã hủy nối.' : 'Hai phần tử này chưa được nối.'; } else { ok = doc.switchJoin(a, k); msg = ok ? 'Đã đổi thứ tự nối: ' + jname(k) + ' ưu tiên.' : 'Hai phần tử này chưa được nối.'; } });
    toast(msg, ok ? 'ok' : 'err'); S.sel = []; S.esel = null; rebuild(); renderAll();
  }
  function joinSec(key) {
    const js = doc.joinsOf(key); if (!js.length) return psec('Nối hình học', prow('Trạng thái', 'Chưa nối', 'ro') + '<tr><td colspan="2" class="pv" style="padding:4px 8px;opacity:.7">Dùng Sửa đổi ▸ Nối hình học để nối với tường/cột/sàn.</td></tr>');
    return psec('Nối hình học', js.map((j) => prow(jname(j.key), (j.dominant ? 'Ưu tiên' : 'Bị cắt') + ' <button class="btn" data-jact="switch" data-ja="' + key + '" data-jb="' + j.key + '">Đổi</button> <button class="btn" data-jact="unjoin" data-ja="' + key + '" data-jb="' + j.key + '">Hủy nối</button>', 'ro')).join(''));
  }
  /* ---------- menu chuột phải (kiểu Revit) ---------- */
  let ctxEl = null;
  function closeCtx() { if (ctxEl) { ctxEl.remove(); ctxEl = null; } }
  function showCtx(x, y, items) {
    closeCtx(); const el = document.createElement('div'); el.className = 'ctxm';
    const build = (its, host) => { for (const it of its) { if (it === '-') { const d = document.createElement('div'); d.className = 'cs'; host.appendChild(d); continue; }
      const d = document.createElement('div'); d.className = 'ci' + (it.off ? ' off' : '') + (it.sub ? ' hs' : ''); d.innerHTML = '<span class="cl">' + esc(it.label) + '</span>' + (it.hint ? '<span class="ch">' + esc(it.hint) + '</span>' : '') + (it.sub ? '<span class="ca">▸</span>' : '');
      if (it.sub) { const sm = document.createElement('div'); sm.className = 'ctxm sub'; build(it.sub, sm); d.appendChild(sm); } else if (!it.off) d.addEventListener('click', (ev) => { ev.stopPropagation(); closeCtx(); try { it.fn(); } catch (x2) { toast('Lỗi: ' + x2.message, 'err'); } });
      host.appendChild(d); } };
    build(items, el); document.body.appendChild(el); const r = el.getBoundingClientRect(); el.style.left = Math.max(2, Math.min(x, innerWidth - r.width - 4)) + 'px'; el.style.top = Math.max(2, Math.min(y, innerHeight - r.height - 4)) + 'px';
    if (x + r.width * 2 > innerWidth) el.classList.add('flip'); ctxEl = el;
  }
  document.addEventListener('pointerdown', (e) => { if (ctxEl && !e.target.closest('.ctxm')) closeCtx(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ctxEl) { closeCtx(); e.stopPropagation(); } }, true);
  window.addEventListener('blur', closeCtx); window.addEventListener('resize', closeCtx);
  const toolLabel = (t) => { for (const tab of RIB) for (const pn of tab.panels || []) for (const b of pn.btns || []) if (b.tool === t && b.label) return b.label; return ({ wall: 'Tường', door: 'Cửa đi', window: 'Cửa sổ', column: 'Cột', floor: 'Sàn' })[t] || t; };
  const CAT_OF = { w: 'walls', f: 'floors', c: 'columns', t: 'stairs', r: 'railings', m: 'rooms', a: 'areas', n: 'notes', k: 'comps', g: 'shafts', u: 'unders', v: 'curtains', l: 'mlines', x: 't3d', s: 'sections' };
  const catName = (c) => (CATS.find((q) => q[0] === c) || [c, c])[1];
  function zoomBy(f) { if (isVec()) { fit(); return; } if (S.view === '3d') V.dist = Math.max(0.5, Math.min(900, V.dist * f)); else V.half = Math.max(0.2, Math.min(600, V.half * f)); redraw(); }
  function zoomTo(cx, cy, ext) { if (isVec()) return; V.tx = cx * MM; V.tz = -cy * MM; if (S.view === '3d') V.dist = Math.max(3, ext * MM * 2.4); else { V.half = Math.max(1.5, ext * MM * 0.8); if (S.view === 'plan') V.ty = 0; } redraw(); }
  function zoomSel() { const pts = []; for (const id of S.sel) { const w = doc.wall(id); if (w) pts.push(w.a, w.b); } if (S.esel) { const c = doc.elemCenter(S.esel); if (c) pts.push(c); } if (S.gsel) { const g = doc.grid(S.gsel); if (g) pts.push(g.a, g.b); } if (!pts.length) return fit(); const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); zoomTo((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0, 3000)); }
  function hideCat(cat) { const vp = doc.viewProp(vkey()); commit(() => doc.setViewProp(vkey(), { vis: Object.assign({}, vp.vis, { [cat]: false }) })); }
  const anyHidden = () => { const v = doc.viewProp(vkey()).vis; return !!v && Object.values(v).some((x) => x === false); };
  const SIMILAR = { c: 'column', t: 'stair', r: 'railing', k: 'comp', v: 'curtain', x: 't3d', l: 'mline', g: 'shaft', m: 'room', f: 'floor' };
  function createSimilar(key) {
    if (!key) { const w = doc.wall(S.sel[0]); if (!w) return; S.cur = w.grp; setTool('wall'); return; }
    const k = key[0], E = elemOf(key); if (k === 'o') { setTool(E.kind === 'door' ? 'door' : 'window'); return; } const t = SIMILAR[k]; if (!t) return toast('Chưa hỗ trợ "Tạo tương tự" cho loại này.', 'err');
    const sub = k === 'f' ? E.sub : null; setTool(t); if (k === 'k') S.cmp.kind = E.kind; if (sub) S.fsub = sub; renderAll();
  }
  function pickAt(e) {
    placeCamera(); setNdc(e); raycaster.setFromCamera(ndc, cam); const hit = raycaster.intersectObjects(wallsGroup.children.filter((c) => c.isMesh), false)[0], ek = hit2d(e) || (hit && hit.object.userData.key);
    if (ek) return { k: ek }; if (hit && hit.object.userData.id) return { w: hit.object.userData.id }; const gid = hitGrid(e); return gid ? { g: gid } : null;
  }
  const hasSel = () => S.sel.length > 0 || !!S.esel || !!S.gsel;
  function viewItems() {
    const vs = [['plan', 'Mặt bằng'], ['3d', '3D'], ['front', 'Mặt đứng trước'], ['back', 'Mặt đứng sau'], ['left', 'Mặt đứng trái'], ['right', 'Mặt đứng phải']];
    return [{ label: 'Thu nhỏ (2×)', fn: () => zoomBy(2) }, { label: 'Phóng to (2×)', fn: () => zoomBy(0.5) }, { label: 'Vừa khung', hint: 'ZF', fn: fit }, '-', { label: 'Chuyển view', sub: vs.map(([v, l]) => ({ label: l, fn: () => { setView(v); } })) }];
  }
  function emptyItems() {
    const its = [], busy = S.tool !== 'select' || S.draft || S.fp || S.rp || S.stp || S.sp || S.np || S.mp || S.mlp || S.rfp || S.shp || S.cup || S.fhp || S.gp || S.jp;
    if (busy) { its.push({ label: 'Hoàn tất', hint: 'Enter', fn: () => { endDraft(); renderAll(); } }, { label: 'Hủy', hint: 'Esc', fn: () => { endDraft(); setTool('select'); renderAll(); } }, '-'); }
    if (S.lastTool && S.lastTool !== S.tool) its.push({ label: 'Lặp lại "' + toolLabel(S.lastTool) + '"', fn: () => setTool(S.lastTool) });
    const rec = (S.recent || []).filter((t) => t !== S.lastTool).slice(0, 7); if (rec.length) its.push({ label: 'Lệnh gần đây', sub: rec.map((t) => ({ label: toolLabel(t), fn: () => setTool(t) })) });
    if (its.length && its[its.length - 1] !== '-') its.push('-');
    its.push({ label: 'Hoàn tác', hint: 'Ctrl+Z', off: !S.undo.length, fn: undo }, { label: 'Làm lại', hint: 'Ctrl+Y', off: !S.redo.length, fn: redo }, { label: 'Dán', hint: 'Ctrl+V', off: !S.clip, fn: startPaste }, '-');
    its.push(...viewItems(), '-');
    its.push({ label: (S.showGrid ? 'Ẩn' : 'Hiện') + ' lưới nền', fn: () => { S.showGrid = !S.showGrid; rebuild(); renderAll(); } }, { label: (S.showEdges ? 'Ẩn' : 'Hiện') + ' viền cạnh', fn: () => { S.showEdges = !S.showEdges; rebuild(); renderAll(); } });
    if (anyHidden()) its.push({ label: 'Hiện lại các hạng mục đã ẩn', fn: () => commit(() => doc.setViewProp(vkey(), { vis: {} })) });
    its.push('-', { label: 'Thuộc tính view', fn: () => { S.esel = null; S.sel = []; S.gsel = null; S.dsel = null; S.mgs = null; rebuild(); renderAll(); } });
    return its;
  }
  function selItems() {
    const its = [], one = S.esel ? S.esel : null, key = one || (S.sel.length ? 'w' + S.sel[0] : S.gsel ? 'g#' : null), mg = one ? doc.mgroupOf(one) : S.sel.length === 1 ? doc.mgroupOf('w' + S.sel[0]) : null;
    if (S.gsel) { its.push({ label: 'Xóa lưới', hint: 'Del', fn: delSel }, { label: 'Thu phóng đến lưới', fn: zoomSel }, '-', ...viewItems()); return its; }
    const isW = S.sel.length > 0, tools = S.view === 'plan' || S.view === '3d';
    its.push({ label: 'Hủy chọn', hint: 'Esc', fn: () => { setSel([]); } }, '-');
    if (isW) {
      const w = doc.wall(S.sel[0]);
      its.push({ label: 'Chọn tất cả đối tượng cùng loại', sub: [{ label: 'Trong view hiện tại', fn: () => setSel(doc.walls.filter((q) => q.grp === w.grp && (S.view !== 'plan' || q.base === S.planLevel) && ph(q)).map((q) => q.id)) }, { label: 'Trong toàn dự án', fn: () => setSel(doc.walls.filter((q) => q.grp === w.grp).map((q) => q.id)) }] });
    }
    its.push({ label: 'Tạo tương tự', fn: () => createSimilar(isW ? null : one) });
    const cats = []; if (isW) cats.push('walls'); else if (one) cats.push(one[0] === 'o' ? (elemOf(one).kind === 'door' ? 'doors' : 'windows') : CAT_OF[one[0]]);
    if (cats[0]) its.push({ label: 'Ẩn trong view', sub: [{ label: 'Hạng mục "' + catName(cats[0]) + '"', fn: () => { const c = cats[0]; setSel([]); hideCat(c); } }] });
    if (mg) its.push({ label: 'Chọn nhóm "' + mg.name + '"', fn: () => selectMGroup(mg.id) }, { label: 'Tách nhóm', fn: () => commit(() => doc.removeMGroup(mg.id)) });
    its.push('-');
    if (tools) {
      its.push({ label: 'Di chuyển', hint: 'MV', fn: CMD.moveTool }, { label: 'Sao chép', hint: 'CO', fn: CMD.copyTool });
      if (isW || (one && one[0] !== 'o')) its.push({ label: 'Xoay', hint: 'RO', fn: CMD.wrot });
      if (isW || one) its.push({ label: 'Đối xứng', sub: [{ label: 'Theo trục dọc', fn: CMD.wmirv }, { label: 'Theo trục ngang', fn: CMD.wmirh }] });
      if (isW) its.push({ label: 'Sửa tường', sub: [{ label: 'Căn chỉnh', hint: 'AL', fn: CMD.aligntool }, { label: 'Offset', hint: 'OF', fn: CMD.offsettool }, { label: 'Tách tại điểm', hint: 'SL', fn: CMD.splittool }, { label: 'Cắt / nối góc', hint: 'TR', fn: CMD.trimtool }, { label: 'Mảng', fn: CMD.arraytool }] });
      if (isW || (one && 'cf'.includes(one[0]))) its.push({ label: 'Nối hình học', sub: [{ label: 'Nối', fn: CMD.joingeo }, { label: 'Hủy nối', fn: CMD.unjoingeo }, { label: 'Đổi thứ tự nối', fn: CMD.jswitch }] });
      its.push('-');
    }
    if (isW) its.push({ label: 'Sao chép vào bộ nhớ', hint: 'Ctrl+C', fn: copyToClip }); its.push({ label: 'Dán', hint: 'Ctrl+V', off: !S.clip, fn: startPaste });
    if (one && one[0] === 's') its.push({ label: 'Mở view mặt cắt', fn: () => setView('sec:' + one.slice(1)) });
    its.push('-', { label: 'Xóa', hint: 'Del', fn: delSel }, '-', { label: 'Thu phóng đến vùng chọn', fn: zoomSel });
    return its;
  }
  function openCtx(e) {
    const busy = S.tool !== 'select' || S.draft || S.fp || S.rp || S.stp || S.sp || S.np || S.mp || S.mlp || S.rfp || S.shp || S.cup || S.fhp || S.gp || S.jp;
    if (busy) { showCtx(e.clientX, e.clientY, emptyItems()); return; }
    const t = (S.view === 'plan' || S.view === '3d') ? pickAt(e) : null;
    if (t) { if (t.k) { if (S.esel !== t.k) setE(t.k); } else if (t.w) { if (!S.sel.includes(t.w) || S.esel) setSel(S.sel.includes(t.w) ? S.sel : [t.w]); } else if (t.g) { if (S.gsel !== t.g) selectGrid(t.g); } showCtx(e.clientX, e.clientY, selItems()); return; }
    showCtx(e.clientX, e.clientY, emptyItems());
  }
  (() => {
    const el = $('#vtabs'); if (!el) return;
    el.addEventListener('click', (e) => { const x = e.target.closest('[data-vtx]'); if (x) { closeTab(+x.dataset.vtx); return; } const t = e.target.closest('[data-vt]'); if (!t) return; const i = +t.dataset.vt; if (i === S.tab) return; const q = S.tabs[i]; if (q) setView(q.view, false, q.view === 'plan' ? q.lv : 0); });
    el.addEventListener('auxclick', (e) => { if (e.button !== 1) return; const t = e.target.closest('[data-vt]'); if (t) { e.preventDefault(); closeTab(+t.dataset.vt); } });
    el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    el.addEventListener('wheel', (e) => { el.scrollLeft += e.deltaY; });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); const t = e.target.closest('[data-vt]'); if (!t) return; const i = +t.dataset.vt;
      showCtx(e.clientX, e.clientY, [{ label: 'Đóng', fn: () => closeTab(i) }, { label: 'Đóng các tab khác', off: S.tabs.length < 2, fn: () => { const q = S.tabs[i]; tabSave(); S.tabs = [q]; S.tab = 0; setView(q.view, false, q.view === 'plan' ? q.lv : 0); } }, { label: 'Đóng các tab bên phải', off: i >= S.tabs.length - 1, fn: () => { const q = S.tabs[S.tab]; S.tabs.splice(i + 1); if (S.tab > i) { S.tab = i; setView(S.tabs[i].view, false, S.tabs[i].view === 'plan' ? S.tabs[i].lv : 0); } else renderTabs(); } }]); });
  })();
  function selectMGroup(id) { S.esel = null; S.lsel = null; S.sel = []; S.gsel = null; S.dsel = null; S.mgs = id; rebuild(); renderAll(); }
  const memberOk = (k) => k[0] === 'w' ? !!doc.wall(+k.slice(1)) : !!elemOf(k);
  function groupMove(gid, d, copy) {
    const g = doc.mgroup(gid); if (!g) return; const sh = (p) => [p[0] + d[0], p[1] + d[1]], mem = g.members.filter(memberOk), wids = mem.filter((k) => k[0] === 'w').map((k) => +k.slice(1)), wset = new Set(wids); let ng = null;
    commit(() => {
      const out = [];
      if (copy) { for (const w of doc.copyWallsXf(wids, sh)) out.push('w' + w.id); } else for (const id of wids) { const w = doc.wall(id); w.a = sh(w.a); w.b = sh(w.b); out.push('w' + id); }
      for (const k of mem) { if (k[0] === 'w') continue; if (k[0] === 'o') { const o = doc.opening(+k.slice(1)); if (o && wset.has(o.wall)) continue; } const r = elemMoveRun(k, d, copy)(); if (r) out.push(copy && r.id ? k[0] + r.id : k); }
      if (copy) { ng = doc.addMGroup(out, g.name + ' (bản sao)'); }
    });
    if (copy && ng) S.mgs = ng.id; renderAll();
  }
  function setE(k) { S.mgs = null; S.esel = k; S.lsel = null; S.sel = []; S.gsel = null; S.dsel = null; rebuild(); renderAll(); }
  function setSel(ids) { S.mgs = null; S.esel = null; S.lsel = null; S.sel = ids; S.gsel = null; S.dsel = null; rebuild(); renderAll(); }
  document.addEventListener('keydown', (e) => {
    const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (ctrl && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
    if (ctrl && (k === 'c' || k === 'C')) { e.preventDefault(); copyToClip(); return; }
    if (ctrl && (k === 'v' || k === 'V')) { e.preventDefault(); startPaste(); return; }
    if (ctrl) return;
    if (S.tool === 'mgroup' && k === 'Enter') { e.preventDefault(); CMD.mgmake(); return; }
    if (S.tool === 'floor' && S.fp && S.fshape === 'poly' && k === 'Enter') { e.preventDefault(); if (S.fp.length >= 3) { const pts = S.fp; S.fp = null; S.gripRef = null; finishFloor(pts); } return; }
    if (S.tool === 'align' && k === 'Tab') { e.preventDefault(); S.alTab = (S.alTab || 0) + 1; const l = S.alh ? [S.alh] : []; S.alK = null; redraw(); toast('Tab: rê chuột lại để chọn đường kế tiếp.'); return; }
    if ((S.tool === 'door' || S.tool === 'window') && k === ' ') { e.preventDefault(); S.ohand = -(S.ohand || 1); redraw(); return; }
    if ((S.sp || S.gp || S.dr || mv || S.fp || S.rp || S.stp || S.sp || S.np || S.mp || S.mlp || S.rfp || S.shp || S.cup || S.fhp || S.alr || S.tk || S.msr) && k === 'Escape') { e.preventDefault(); endDraft(); return; }
    if (S.draft) {
      if (/^[0-9.,]$/.test(k)) { S.num += k; redraw(); e.preventDefault(); return; }
      if (k === 'Backspace') { S.num = S.num.slice(0, -1); redraw(); e.preventDefault(); return; }
      if (k === 'Enter') { e.preventDefault(); if (S.num) placeTyped(); else endDraft(); return; }
      if (k === 'Escape') { e.preventDefault(); if (S.num) { S.num = ''; redraw(); } else endDraft(); return; }
    }
    if (k === 'Escape') { if (S.sel.length) setSel([]); else setTool('select'); return; }
    if (k === 'Delete') { delSel(); return; }
    if (k.length !== 1 || e.altKey) return; const lk = k.toLowerCase(), now = Date.now();
    /* phím tắt kiểu Revit: hai chữ bấm liền nhau (GR = lưới trục, WA = tường, ZF = vừa khung, SL = chọn); chữ đơn: V, W, F */
    const SEQ = { ma: () => CMD.mtypetool(), pn: () => CMD.pinsel(), up: () => CMD.unpinsel(), eh: () => CMD.hidesel(), hi: () => CMD.isosel(), hr: () => CMD.hidereset(), me: () => CMD.measuretool(), sc: () => CMD.scalesel(), tl: () => CMD.thin(), cm: () => CMD.comptool(), rp: () => CMD.reftool(), al: () => CMD.aligntool(), of: () => CMD.offsettool(), sl: () => CMD.splittool(), tr: () => CMD.trimtool(), ro: () => CMD.wrot(), tx: () => CMD.ntext(), tg: () => CMD.ntag(), rm: () => CMD.roomtool(), ar: () => CMD.areatool(), rl: () => CMD.railtool(), st: () => CMD.stairtool(), mv: () => CMD.moveTool(), co: () => CMD.copyTool(), di: () => { S.dkind = 'aligned'; setTool('dim'); }, gr: () => setTool('grid'), vv: () => openVV(), dr: () => setTool('door'), wn: () => setTool('window'), cl: () => setTool('column'), fl: () => setTool('floor'), ll: () => CMD.leveltool(), wa: () => setTool('wall'), zf: fit, sl: () => setTool('select') };
    if (seqKey && now - seqAt < 1200 && SEQ[seqKey + lk]) { const fn = SEQ[seqKey + lk]; seqKey = ''; e.preventDefault(); fn(); return; }
    seqKey = lk; seqAt = now;
    if (lk === 'v') setTool('select'); else if (lk === 'w') setTool('wall'); else if (lk === 'f') fit();
  });
  let seqKey = '', seqAt = 0;

  /* ---------- lệnh ---------- */
  async function loadPdfLib() {
    if (window.pdfjsLib) return window.pdfjsLib; let L = null; for (let i = 0; i < 200 && !(L = (parent && parent.__KMLIB)); i++) await new Promise((r) => setTimeout(r, 25)); if (!L) throw new Error('Không có thư viện đọc PDF (chỉ có trong bản web đầy đủ).');
    await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = L.pdf; sc.onload = res; sc.onerror = () => rej(new Error('Không nạp được pdf.js')); document.head.appendChild(sc); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = L.worker; return window.pdfjsLib;
  }
  function pickFile(accept, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { const f = i.files[0]; if (f) cb(f); }; i.click(); }
  function setTool(t) { disposeGroup(knifeGroup); if ((S.tool === 'door' || S.tool === 'window') && !(t === 'door' || t === 'window')) { S.og = null; disposeGroup(ghostGroup); } if (t !== 'select') { S.lastTool = t; S.recent = [t].concat((S.recent || []).filter((x) => x !== t)).slice(0, 8); } S.owallop = false; if (S.tool !== t) endDraft(); S.tool = t; S.emv = null; if (t !== 'select' && t !== 'move' && t !== 'copy') S.esel = null; if (t !== 'floor') S.fp = null; if (t !== 'floor') S.fsub = null; if (t !== 'sep') S.sp = null; S.np = null; S.mp = null; S.alr = null; S.alh = null; S.alTab = 0; S.mlp = null; S.rfp = null; S.rprev = null; if (t !== 'stair') S.stp = null; if (t !== 'railing') S.rp = null; S.og = null; S.cprev = null; if (t !== 'level') S.lghost = null; if (t !== 'wall' && t !== 'grid') { ghost(null); hideMarks(); S.snap = null; } if (S.tool !== 'paste' && t === 'paste') { S.curP = null; } if (t !== 'select' && t !== 'move' && t !== 'copy') { S.gsel = null; S.dsel = null; } if (t !== 'section') S.secp = null; if (t === 'section' && S.view !== 'plan') setView('plan'); canvas.style.cursor = ['wall', 'grid', 'dim', 'move', 'copy', 'paste', 'door', 'window', 'column', 'floor', 'section'].includes(t) ? 'crosshair' : 'default'; if (t === 'grid' || t === 'dim' || t === 'door' || t === 'window' || t === 'column') { S.sel = []; rebuild(); } if ((t === 'floor' || t === 'dim') && S.view !== 'plan') setView('plan'); syncTools(); renderAll(); }
  function createSimilarSel() {
    if (S.sel.length === 1 && doc.wall(S.sel[0])) { const w = doc.wall(S.sel[0]); S.cur = w.grp; setTool('wall'); toast('Tạo tương tự: vẽ tường cùng kiểu "' + doc.group(w.grp).name + '".'); return; }
    const k = S.esel; if (k && k[0] === 'o') { const o = doc.openings.find((q) => q.id === +k.slice(1)); if (o) { setTool(o.kind === 'door' ? 'door' : 'window'); toast('Tạo tương tự: đặt ' + (o.kind === 'door' ? 'cửa đi' : 'cửa sổ') + '.'); return; } }
    if (k && k[0] === 'f') { setTool('floor'); return; } if (k && k[0] === 'c') { setTool('column'); return; }
    toast('Chọn một tường, cửa, sàn hoặc cột rồi bấm Tạo tương tự.', 'err');
  }
  function delSel() { if (isSheet() && S.vpSel) { const id = S.vpSel; S.vpSel = null; commit(() => doc.removeViewport(curSheet().id, id)); return; } if (S.esel) { const k = S.esel, id = +k.slice(1); S.esel = null; commit(() => { if (k[0] === 'f') doc.removeFloor(id); else if (k[0] === 'c') doc.removeColumn(id); else if (k[0] === 't') doc.removeStair(id); else if (k[0] === 'r') doc.removeRailing(id); else if (k[0] === 'm') doc.removeRoom(id); else if (k[0] === 'a') doc.removeArea(id); else if (k[0] === 'q') doc.removeSep(id); else if (k[0] === 'n') doc.removeNote(id); else if (k[0] === 'k') doc.removeComp(id); else if (k[0] === 'g') doc.removeShaft(id); else if (k[0] === 'u') doc.removeUnder(id); else if (k[0] === 'v') doc.removeCurtain(id); else if (k[0] === 'l') doc.removeMLine(id); else if (k[0] === 'p') doc.removeRef(id); else if (k[0] === 'x') doc.removeText3d(id); else if (k[0] === 's') doc.removeSection(id); else doc.removeOpening(id); }); return; } if (S.lsel) { const id = S.lsel, l = doc.level(id); if (doc.levels.length <= 1) return toast('Cần giữ ít nhất một tầng.', 'err'); if (doc.levelUsed(id)) return toast(l.name + ' đang được tường sử dụng, hãy chuyển tường sang tầng khác trước khi xóa.', 'err'); S.lsel = null; commit(() => doc.removeLevel(id)); return; } if (S.dsel) { const id = S.dsel; S.dsel = null; commit(() => doc.removeDim(id)); return; } if (S.gsel) { const id = S.gsel; S.gsel = null; commit(() => doc.removeGrid(id)); return; } if (!S.sel.length) return; const ids = S.sel.slice(); S.sel = []; commit(() => doc.removeWalls(ids)); }
  function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function newGroupFrom(cur) { const n = doc.groups.length, c = doc.group(cur) || doc.groups[0]; return doc.addGroup({ thickMm: c.thickMm, heightMm: c.heightMm, name: 'Tường ' + c.thickMm + ' (' + (n + 1) + ')', layers: JSON.parse(JSON.stringify(c.layers)), core: c.core.slice(), wrapIns: c.wrapIns, wrapEnd: c.wrapEnd, func: c.func }); }
  /* ===== Sửa loại tường (Edit Type) + Cấu tạo lớp (Edit Assembly) kiểu Revit ===== */
  const WRAPI = [['none', 'Không bọc'], ['ext', 'Bọc phía ngoài'], ['int', 'Bọc phía trong'], ['both', 'Bọc cả hai phía']], WRAPE = [['none', 'Không'], ['ext', 'Phía ngoài'], ['int', 'Phía trong']];
  const optList = (list, cur) => list.map(([v, l]) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
  function openWallType(gid0) {
    const old = document.getElementById('wtModal'); if (old) old.remove(); let gid = gid0; const m = document.createElement('div'); m.id = 'wtModal'; m.className = 'modal';
    const mats = (g) => { const L = g.layers, c = g.core, st = L.find((l) => l.struct) || L.slice(c[0], c[1]).find((l) => l.thick > 0) || L[0]; return st ? st.mat : ''; };
    function draw() {
      if (m.contains(document.activeElement)) document.activeElement.blur();
      const g = doc.group(gid), tr = (l, v) => '<tr><td class="tl">' + l + '</td><td class="tv">' + v + '</td></tr>', hd = (t) => '<tr class="th"><td colspan="2">' + t + '</td></tr>';
      m.innerHTML = '<div class="dlg" style="width:560px;min-width:0"><div class="dh">Thuộc tính loại<button class="x" data-wt="close">✕</button></div><div class="db" style="display:block">'
        + '<table class="wtt"><tr><td class="tl">Họ (Family):</td><td><select disabled><option>Tường cơ bản (Basic Wall)</option></select></td><td></td></tr><tr><td class="tl">Loại (Type):</td><td><select data-wt="sel">' + doc.groups.map((x) => '<option value="' + x.id + '"' + (x.id === gid ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></td><td><button class="btn" data-wt="dup">Nhân đôi…</button> <button class="btn" data-wt="ren">Đổi tên…</button></td></tr></table>'
        + '<div class="wtbox"><table class="wtp">' + hd('Cấu tạo (Construction)') + tr('Cấu tạo lớp (Structure)', '<button class="btn" data-wt="edit">Sửa…</button> <span class="mut">' + g.layers.length + ' lớp</span>') + tr('Bọc tại cửa / ô trống', '<select data-wf="wrapIns">' + optList(WRAPI, g.wrapIns || 'none') + '</select>') + tr('Bọc tại đầu tường', '<select data-wf="wrapEnd">' + optList(WRAPE, g.wrapEnd || 'none') + '</select>') + tr('Độ dày (Width)', '<span class="ro">' + g.thickMm + '</span>') + tr('Công năng (Function)', '<select data-wf="func">' + optList(Object.entries(MD.WALL_FN), g.func || 'ext') + '</select>')
        + hd('Đồ họa (Graphics)') + tr('Màu tô ở mức thô', '<input type="color" data-wf="color" value="' + g.color + '">') + hd('Vật liệu (Materials and Finishes)') + tr('Vật liệu kết cấu', '<span class="ro">' + esc(mats(g)) + '</span>') + hd('Nhận dạng (Identity Data)') + tr('Tên loại', '<input type="text" data-wf="name" value="' + esc(g.name) + '">') + tr('Chiều cao mặc định (mm)', '<input type="number" data-wf="heightMm" min="1" step="50" value="' + g.heightMm + '">') + tr('Số tường đang dùng', doc.walls.filter((w) => w.grp === gid).length) + '</table></div>'
        + '<p class="vrerr" style="color:#9aa7bd">Đổi thông số loại cập nhật mọi tường cùng loại.</p></div><div class="df"><button class="btn" data-wt="close">Đóng</button></div></div>';
    }
    document.body.appendChild(m); draw();
    m.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.wt === 'sel') { gid = +t.value; draw(); return; } const k = t.dataset.wf; if (!k) return;
      if (k === 'name') { const v = t.value.trim(); if (!v) { draw(); return; } commit(() => doc.setGroup(gid, { name: v })); if (doc.duplicateName(gid)) toast('Tên loại trùng với loại khác, hãy đặt tên khác.', 'err'); }
      else if (k === 'heightMm') { const v = parseFloat(String(t.value).replace(',', '.')); if (!(v > 0)) { draw(); return; } commit(() => doc.setGroup(gid, { heightMm: v })); }
      else commit(() => doc.setGroup(gid, { [k]: t.value })); draw();
    });
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-wt=close]')) { m.remove(); renderAll(); return; } const a = e.target.closest('[data-wt]'); if (!a) return;
      if (a.dataset.wt === 'edit') openAssembly(gid, () => draw());
      if (a.dataset.wt === 'dup') { const nm = window.prompt('Tên loại tường mới:', doc.group(gid).name + ' (2)'); if (!nm || !nm.trim()) return; let g; commit(() => { g = newGroupFrom(gid); doc.setGroup(g.id, { name: nm.trim() }); }); if (doc.duplicateName(g.id)) toast('Tên loại trùng với loại khác, hãy đổi tên.', 'err'); gid = g.id; draw(); }
      if (a.dataset.wt === 'ren') { const nm = window.prompt('Đổi tên loại tường:', doc.group(gid).name); if (!nm || !nm.trim()) return; commit(() => doc.setGroup(gid, { name: nm.trim() })); draw(); }
    });
  }
  function openAssembly(gid, done) {
    const old = document.getElementById('asmModal'); if (old) old.remove(); const g0 = doc.group(gid), m = document.createElement('div'); m.id = 'asmModal'; m.className = 'modal'; m.style.zIndex = 60;
    const d = { layers: JSON.parse(JSON.stringify(g0.layers)), core: g0.core.slice(), wrapIns: g0.wrapIns || 'none', wrapEnd: g0.wrapEnd || 'none', sample: g0.heightMm, sel: -1, prev: true };
    const items = () => { const it = [], n = d.layers.length; let p0 = false, p1 = false; for (let i = 0; i < n; i++) { if (!p0 && i >= d.core[0]) { it.push({ b: 0 }); p0 = true; } if (!p1 && i >= d.core[1]) { it.push({ b: 1 }); p1 = true; } it.push({ i }); } if (!p0) it.push({ b: 0 }); if (!p1) it.push({ b: 1 }); return it; };
    const apply = (it) => { const L = [], c = [0, 0]; let seen = 0; for (const x of it) { if (x.b === 0) c[0] = L.length; else if (x.b === 1) c[1] = L.length; else L.push(d.layers[x.i]); } d.layers = L; d.core = c; };
    const total = () => d.layers.reduce((a, l) => a + (+l.thick || 0), 0), fmt = (v) => (Math.round(v * 100) / 100).toString();
    function preview() {
      const T = total(); if (!(T > 0)) return ''; const W = 240, k = Math.min(W / T, 1.2), H = 150; let x = 10, out = '<svg viewBox="0 0 ' + (W + 20) + ' ' + (H + 40) + '" width="100%"><text x="10" y="12" fill="#9aa7bd" font-size="10">Phía ngoài</text><text x="' + (W + 10) + '" y="12" fill="#9aa7bd" font-size="10" text-anchor="end">Phía trong</text>';
      d.layers.forEach((l, i) => { const w = l.thick * k; if (w <= 0) return; const inCore = i >= d.core[0] && i < d.core[1]; out += '<rect x="' + x.toFixed(1) + '" y="20" width="' + w.toFixed(1) + '" height="' + H + '" fill="' + (MD.WMATS[l.mat] || '#999') + '" stroke="#111" stroke-width="' + (inCore ? 1.6 : 0.8) + '"/>'; if (w > 14) out += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H + 34) + '" fill="#cdd6e6" font-size="9" text-anchor="middle">' + fmt(l.thick) + '</text>'; x += w; });
      return out + '</svg><p class="mut" style="margin:2px 0 0;font-size:11px">Mặt cắt ngang tường theo đúng tỷ lệ độ dày. Nét đậm = lõi.</p>';
    }
    function draw() {
      if (m.contains(document.activeElement)) document.activeElement.blur();
      const it = items(), matOpts = (cur) => Object.keys(MD.WMATS).map((n) => '<option' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>').join(''), core = (i) => i >= d.core[0] && i < d.core[1];
      let rows = '', no = 0; it.forEach((x, di) => {
        const on = di === d.sel ? ' on' : '';
        if (x.b !== undefined) { rows += '<tr class="bd' + on + '" data-row="' + di + '"><td></td><td colspan="2"><b>Ranh giới lõi</b></td><td class="r">' + (x.b === 0 ? 'Các lớp phía ngoài ↑' : 'Các lớp phía trong ↓') + '</td><td colspan="3">0</td></tr>'; return; }
        const l = d.layers[x.i], c = core(x.i), ro = '';
        rows += '<tr class="' + on + (c ? ' core' : '') + '" data-row="' + di + '"><td>' + (++no) + '</td><td><select data-lf="fn" data-li="' + x.i + '">' + optList(Object.entries(MD.LAYER_FN), l.fn) + '</select></td><td><select data-lf="mat" data-li="' + x.i + '">' + matOpts(l.mat) + '</select></td><td><input type="number" min="0" step="1" data-lf="thick" data-li="' + x.i + '" value="' + l.thick + '"></td>'
          + '<td class="c"><input type="checkbox" data-lf="wraps" data-li="' + x.i + '"' + (l.wraps ? ' checked' : '') + (c ? ' disabled' : '') + '></td><td class="c"><input type="checkbox" data-lf="struct" data-li="' + x.i + '"' + (l.struct ? ' checked' : '') + (c ? '' : ' disabled') + '></td><td class="c"><input type="checkbox" data-lf="variable" data-li="' + x.i + '"' + (l.variable ? ' checked' : '') + '></td></tr>';
      });
      const si = d.sel >= 0 ? it[d.sel] : null, isL = si && si.b === undefined, pos = d.sel;
      m.innerHTML = '<div class="dlg" style="width:' + (d.prev ? 900 : 700) + 'px;min-width:0"><div class="dh">Cấu tạo lớp (Edit Assembly) — ' + esc(g0.name) + '<button class="x" data-as="cancel">✕</button></div><div class="db" style="display:block"><div class="asw"><div class="asl">'
        + '<div class="ash"><span>Họ: Tường cơ bản</span><span>Độ dày tổng: <b>' + fmt(total()) + '</b> mm</span><label>Chiều cao mẫu <input type="number" data-as="sample" value="' + d.sample + '" style="width:70px"> mm</label></div>'
        + '<div class="mut cc">PHÍA NGOÀI</div><table class="asm"><tr><th></th><th>Chức năng</th><th>Vật liệu</th><th>Dày (mm)</th><th>Bọc</th><th>Vật liệu KC</th><th>Thay đổi</th></tr>' + rows + '</table><div class="mut cc">PHÍA TRONG</div>'
        + '<div class="asb"><button class="btn" data-as="ins">Thêm lớp</button><button class="btn" data-as="dupl"' + (isL ? '' : ' disabled') + '>Nhân đôi</button><button class="btn" data-as="del"' + (isL && d.layers.length > 1 ? '' : ' disabled') + '>Xóa</button><button class="btn" data-as="up"' + (isL && pos > 0 ? '' : ' disabled') + '>Lên</button><button class="btn" data-as="down"' + (isL && pos < it.length - 1 ? '' : ' disabled') + '>Xuống</button></div>'
        + '<div class="asd"><b>Bọc mặc định</b><label>Tại cửa: <select data-as="wi">' + optList(WRAPI, d.wrapIns) + '</select></label><label>Tại đầu tường: <select data-as="we">' + optList(WRAPE, d.wrapEnd) + '</select></label></div></div>'
        + (d.prev ? '<div class="asp">' + preview() + '</div>' : '') + '</div><p class="vrerr" id="asErr"></p></div><div class="df"><button class="btn ghost" data-as="prev">' + (d.prev ? '<< Ẩn xem trước' : 'Xem trước >>') + '</button><span style="flex:1"></span><button class="btn" data-as="ok">OK</button><button class="btn ghost" data-as="cancel">Hủy</button></div></div>';
    }
    document.body.appendChild(m); draw();
    m.addEventListener('change', (e) => {
      const t = e.target, k = t.dataset.lf;
      if (k) { const l = d.layers[+t.dataset.li]; if (k === 'thick') l.thick = parseFloat(String(t.value).replace(',', '.')) || 0; else if (k === 'fn' || k === 'mat') l[k] = t.value; else { l[k] = t.checked; if (k === 'struct' && t.checked) d.layers.forEach((o) => { if (o !== l) o.struct = false; }); } draw(); return; }
      if (t.dataset.as === 'sample') d.sample = parseFloat(t.value) || d.sample; else if (t.dataset.as === 'wi') d.wrapIns = t.value; else if (t.dataset.as === 'we') d.wrapEnd = t.value;
    });
    m.addEventListener('click', (e) => {
      const row = e.target.closest('[data-row]'); if (row && !e.target.closest('input,select')) { d.sel = +row.dataset.row; draw(); return; }
      const a = e.target.closest('[data-as]'); if (e.target === m) return; if (!a || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; const k = a.dataset.as, it = items(), si = d.sel >= 0 ? it[d.sel] : null, nl = () => ({ fn: 'struct', mat: 'Bê tông', thick: 10, wraps: false, struct: false, variable: false });
      if (k === 'cancel') { m.remove(); return; } if (k === 'prev') { d.prev = !d.prev; draw(); return; }
      if (k === 'ins') { let at, region; if (!si) { at = d.core[1]; region = 'core'; } else if (si.b === 0) { at = d.core[0]; region = 'above'; } else if (si.b === 1) { at = d.core[1]; region = 'below'; } else { at = si.i + 1; region = si.i < d.core[0] ? 'above' : si.i < d.core[1] ? 'core' : 'below'; } d.layers.splice(at, 0, nl()); if (region === 'above') { d.core[0]++; d.core[1]++; } else if (region === 'core') d.core[1]++; d.sel = items().findIndex((x) => x.i === at); draw(); return; }
      if (k === 'dupl' && si && si.b === undefined) { const i = si.i, region = i < d.core[0] ? 'above' : i < d.core[1] ? 'core' : 'below'; d.layers.splice(i + 1, 0, Object.assign(JSON.parse(JSON.stringify(d.layers[i])), { struct: false })); if (region === 'above') { d.core[0]++; d.core[1]++; } else if (region === 'core') d.core[1]++; d.sel = items().findIndex((x) => x.i === i + 1); draw(); return; }
      if (k === 'del' && si && si.b === undefined && d.layers.length > 1) { const i = si.i; d.layers.splice(i, 1); if (i < d.core[0]) { d.core[0]--; d.core[1]--; } else if (i < d.core[1]) d.core[1]--; d.sel = -1; draw(); return; }
      if ((k === 'up' || k === 'down') && si && si.b === undefined) { const j = d.sel + (k === 'up' ? -1 : 1); if (j < 0 || j >= it.length) return; const t = it[d.sel]; it[d.sel] = it[j]; it[j] = t; apply(it); d.sel = j; draw(); return; }
      if (k === 'ok') {
        const err = $('#asErr', m), core = d.core.slice(), L = d.layers; if (!L.some((l, i) => i >= core[0] && i < core[1] && l.thick > 0)) { err.textContent = 'Lõi phải có ít nhất một lớp có độ dày > 0.'; return; }
        const run = () => doc.setLayers(gid, L, core) && (doc.setGroup(gid, { wrapIns: d.wrapIns, wrapEnd: d.wrapEnd }), true), snap = snapshot(), ok = run(); restore(snap);
        if (!ok) { err.textContent = 'Cấu tạo không hợp lệ: lớp (trừ màng) phải dày > 0 và tổng độ dày ≥ 1 mm.'; return; }
        commit(run); m.remove(); if (done) done(); return;
      }
    });
  }
  const CMD = {
    select: () => setTool('select'), flipHand: () => { S.ohand = -(S.ohand || 1); redraw(); }, sectiontool: () => setTool('section'), erot: () => elemOp(true), railFloor: () => { const k = S.esel; if (!k || k[0] !== 'f') return toast('Chọn một sàn rồi bấm Lan can quanh sàn.', 'err'); const f = doc.floor(+k.slice(1)); commit(() => { doc.railsAroundFloor(f, S.rdef); }); }, stairL: () => { S.sdef.form = 'L'; setTool('stair'); }, stairU: () => { S.sdef.form = 'U'; setTool('stair'); }, rampTool: () => { S.sdef.form = 'ramp'; setTool('stair'); }, comptool: () => setTool('comp'), joingeo: () => setTool('joingeo'), unjoingeo: () => setTool('unjoingeo'), jswitch: () => setTool('jswitch'), inspdf: () => pickFile('.pdf,application/pdf', async (f) => { try { toast('Đang đọc PDF…', 'ok'); const lib = await loadPdfLib(), buf = await f.arrayBuffer(), pdf = await lib.getDocument({ data: buf }).promise, pg = await pdf.getPage(1), v1 = pg.getViewport({ scale: 1 }), sc = Math.min(3, 3000 / v1.width), vp = pg.getViewport({ scale: sc }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: cx, viewport: vp }).promise; const data = cv.toDataURL('image/jpeg', 0.88), w = v1.width * 25.4 / 72, h = v1.height * 25.4 / 72; commit(() => { const u = doc.addUnder('img', { name: f.name + ' (tr.1)', data, w, h, base: S.planLevel }); S.esel = 'u' + u.id; }); setView('plan'); toast('Đã chèn trang 1 của PDF theo khổ giấy (1:1). Nhân Rộng/Cao với tỷ lệ bản vẽ (vd 100 nếu 1:100) trong thuộc tính.', 'ok'); } catch (x) { toast('Không chèn được PDF: ' + x.message, 'err'); } }), cgridtool: () => setTool('cgrid'), cmulltool: () => setTool('cmull'), facetool: () => setTool('face'), dormertool: () => setTool('dormer'), verttool: () => { setTool('shaft'); S.shname = 'Lỗ đứng'; renderAll(); }, grouptool: () => { setTool('mgroup'); S.gp = []; renderAll(); }, mgmake: () => { const keys = (S.gp || []).filter(memberOk); if (keys.length < 2) return toast('Chọn ít nhất 2 đối tượng (bấm vào từng đối tượng), rồi Enter.', 'err'); let g; commit(() => { g = doc.addMGroup(keys); }); if (!g) return toast('Không tạo được nhóm.', 'err'); S.gp = null; setTool('select'); selectMGroup(g.id); toast('Đã tạo ' + g.name + ' (' + g.members.length + ' đối tượng). Alt+bấm vào thành viên để chọn lại nhóm.', 'ok'); }, insimg: () => pickFile('.png,.jpg,.jpeg,.gif,.webp,.bmp', (f) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const w = 10000, h = w * im.naturalHeight / im.naturalWidth; commit(() => { const u = doc.addUnder('img', { name: f.name, data: r.result, w, h, base: S.planLevel }); S.esel = 'u' + u.id; }); setView('plan'); toast('Đã chèn ảnh (rộng 10 m) — chỉnh Rộng/Cao trong thuộc tính cho đúng tỷ lệ.', 'ok'); }; im.onerror = () => toast('Không đọc được ảnh.', 'err'); im.src = r.result; }; r.readAsDataURL(f); }), inscad: () => pickFile('.dxf,.dwg', (f) => { if (/\.dwg$/i.test(f.name)) return toast('DWG là định dạng kín — hãy lưu sang DXF (văn bản) rồi chèn lại.', 'err'); const r = new FileReader(); r.onload = () => { const lines = MD.parseDxf(r.result); if (!lines.length) return toast('Không đọc được đối tượng nào (chỉ hỗ trợ LINE, POLYLINE, CIRCLE, ARC dạng DXF văn bản).', 'err'); commit(() => { const u = doc.addUnder('cad', { name: f.name, lines, base: S.planLevel }); S.esel = 'u' + u.id; }); setView('plan'); toast('Đã chèn CAD: ' + lines.length + ' đối tượng.', 'ok'); }; r.readAsText(f); }), shafttool: () => { setTool('shaft'); S.shname = 'Giếng'; renderAll(); }, curtaintool: () => setTool('curtain'), wallopen: () => { setTool('window'); S.owallop = true; redraw(); }, t3dtool: () => setTool('t3d'), mlinetool: () => setTool('mline'), reftool: () => setTool('ref'), wpshow: () => { S.showRefs = !S.showRefs; redraw(); }, aligntool: () => setTool('align'), offsettool: () => setTool('offset'), splittool: () => setTool('split'), trimtool: () => setTool('trim'), arraytool: () => setTool('array'),
    wrot: () => { const deg = parseFloat(($('#rotAng') || {}).value); if (S.sel.length) { commit(() => { doc.rotateWalls(S.sel, Number.isFinite(deg) ? deg : 90); }); } else if (S.esel) elemOp(true); else toast('Chọn tường hoặc đối tượng cần xoay.', 'err'); },
    wmirv: () => { if (S.sel.length) commit(() => { doc.mirrorWalls(S.sel, 'v'); }); else if (S.esel) elemOp(false); else toast('Chọn tường hoặc đối tượng cần đối xứng.', 'err'); },
    wmirh: () => { if (S.sel.length) commit(() => { doc.mirrorWalls(S.sel, 'h'); }); else toast('Chọn tường cần đối xứng ngang.', 'err'); },
    arrayApply: () => {
      const A = S.arr, n = Math.max(2, A.n | 0);
      if (S.sel.length) { const ids = S.sel.slice(), c = A.mode === 'rad' ? [A.cx, A.cy] : null; commit(() => { for (let i = 1; i < n; i++) { if (A.mode === 'lin') doc.copyWallsXf(ids, (p) => [p[0] + A.dx * i, p[1] + A.dy * i]); else { const a = A.ang * i * Math.PI / 180, co = Math.cos(a), si = Math.sin(a); doc.copyWallsXf(ids, (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]); } } }); }
      else if (S.esel) { if (A.mode !== 'lin') return toast('Mảng xoay chỉ áp dụng cho tường. Dùng Mảng tuyến tính cho cột, sàn, thang...', 'err'); const k = S.esel; commit(() => { for (let i = 1; i < n; i++) moveElemUI(k, [A.dx * i, A.dy * i], true); }); }
      else toast('Chọn tường hoặc đối tượng cần tạo mảng.', 'err');
    },
    roomtool: () => setTool('room'), ntext: () => setTool('ntext'), ntag: () => setTool('ntag'), nelev: () => setTool('nelev'), ncoord: () => setTool('ncoord'), nslope: () => setTool('nslope'), nrad: () => setTool('nrad'), ndia: () => setTool('ndia'), nang: () => setTool('nang'), narc: () => setTool('narc'), areatool: () => setTool('area'), septool: () => setTool('sep'), areabnd: () => { S.fsub = 'area'; setTool('floor'); syncTools(); renderProps(); }, tagrooms: () => { commit(() => { for (const r of doc.rooms) if (r.base === S.planLevel) r.tag = true; for (const r of doc.areas) if (r.base === S.planLevel) r.tag = true; }); }, stairtool: () => { S.sdef.form = 'straight'; setTool('stair'); }, railtool: () => setTool('railing'), roofTool: () => { S.fsub = 'roof'; setTool('floor'); syncTools(); renderProps(); }, ceilTool: () => { S.fsub = 'ceiling'; setTool('floor'); syncTools(); renderProps(); }, emir: () => elemOp(false), newsheet: () => { let sh; commit(() => { sh = doc.addSheet({ project: doc.name }); }); S.bTab = 'sheets'; setView('sheet:' + sh.id); toast('Đã tạo ' + sh.number + '. Chọn view ở bảng Thuộc tính rồi bấm Đặt lên tờ.', 'ok'); }, doortool: () => setTool('door'), windowtool: () => setTool('window'), columntool: () => setTool('column'), floortool: () => { S.fsub = null; setTool('floor'); }, floorFromWalls: () => { const lp = doc.loopFromWalls(S.sel); if (!lp) return toast('Chọn các tường tạo thành một vòng kín (nối đầu-cuối) rồi bấm Từ tường.', 'err'); S.fp = null; finishFloor(lp, S.sel.slice()); }, leveltool: () => { if (S.view === 'plan' || S.view === '3d') setView('front'); setTool('level'); }, moveTool: () => { if (!hasSelection() && !S.esel) toast('Chọn vật thể trước, rồi bấm Di chuyển (MV).', 'err'); setTool('move'); }, copyTool: () => { if (!hasSelection() && !S.esel) toast('Chọn vật thể trước, rồi bấm Sao chép (CO).', 'err'); setTool('copy'); }, paste: startPaste,
    mtypetool: () => { endDraft(); setTool('mtype'); toast('Khớp kiểu: bấm đối tượng nguồn, rồi các đối tượng cần đổi sang cùng kiểu.'); }, trimmtool: () => { endDraft(); setTool('trimm'); toast('Cắt nhiều: bấm tường biên, rồi bấm các tường cần cắt/kéo tới nó.'); }, splitgtool: () => { endDraft(); setTool('splitg'); }, measuretool: () => { endDraft(); setTool('measure'); toast('Đo: bấm điểm thứ nhất rồi điểm thứ hai.'); },
    mirpicktool: () => { if (!S.sel.length) return toast('Chọn tường cần đối xứng trước, rồi bấm lại nút này.', 'err'); setTool('mirpick'); toast('Bấm vào tường làm trục đối xứng.'); }, mirdrawtool: () => { if (!S.sel.length) return toast('Chọn tường cần đối xứng trước, rồi bấm lại nút này.', 'err'); setTool('mirdraw'); toast('Bấm hai điểm để vẽ trục đối xứng.'); },
    pinsel: () => { const k = selOrWarn('Chọn đối tượng cần ghim.'); if (!k) return; let n = 0; commit(() => { n = doc.setPin(k, true); }); toast(n ? 'Đã ghim ' + n + ' đối tượng: không dời/sửa/xóa được cho tới khi bỏ ghim.' : 'Đối tượng đã được ghim sẵn.', n ? 'ok' : ''); },
    unpinsel: () => { const k = selOrWarn('Chọn đối tượng cần bỏ ghim.'); if (!k) return; let n = 0; commit(() => { n = doc.setPin(k, false); }); toast(n ? 'Đã bỏ ghim ' + n + ' đối tượng.' : 'Đối tượng chưa ghim.', n ? 'ok' : ''); },
    hidesel: () => { const k = selOrWarn('Chọn đối tượng cần ẩn.'); if (!k) return; S.iso = null; S.hk = Array.from(new Set(S.hk.concat(k))); S.hst++; setSel([]); S.esel = null; rebuild(); renderAll(); toast('Đã ẩn tạm ' + k.length + ' đối tượng. Dùng "Khôi phục ẩn/cô lập" để hiện lại.'); },
    isosel: () => { const k = selOrWarn('Chọn đối tượng cần cô lập.'); if (!k) return; S.hk = []; S.iso = k.slice(); S.hst++; rebuild(); renderAll(); toast('Cô lập ' + k.length + ' đối tượng: các đối tượng khác bị ẩn tạm.'); },
    hidereset: () => { if (!S.iso && !S.hk.length) return toast('Không có gì đang bị ẩn tạm.'); S.hk = []; S.iso = null; S.hst++; rebuild(); renderAll(); toast('Đã hiện lại tất cả.', 'ok'); },
    scalesel: () => { const k = selOrWarn('Chọn tường/cột/cấu kiện cần đổi tỷ lệ.'); if (!k) return; if (!view2or3()) return toast('Đổi tỷ lệ trong Mặt bằng hoặc 3D.', 'err'); askForm('Tỷ lệ (Scale)', [{ k: 'f', label: 'Hệ số (1 = giữ nguyên; 2 = gấp đôi)', value: 1, step: 0.05 }, { k: 'o', label: 'Tâm tỷ lệ', type: 'select', value: 'c', options: [['c', 'Tâm vùng chọn'], ['z', 'Gốc tọa độ (0,0)']] }], (v) => { let c = [0, 0]; if (v.o === 'c') { const ps = k.map((q) => doc.elemCenter(q)).filter(Boolean); if (ps.length) c = [ps.reduce((a, q) => a + q[0], 0) / ps.length, ps.reduce((a, q) => a + q[1], 0) / ps.length]; } let ok = false; commit(() => { ok = doc.scaleElems(k, c, v.f); }); if (!ok) toast('Không đổi tỷ lệ được (hệ số không hợp lệ hoặc cửa không còn đủ chỗ).', 'err'); }); },
    attachtop: () => attachDlg('top'), attachbase: () => attachDlg('base'),
    detachwalls: () => { if (!S.sel.length) return toast('Chọn tường cần bỏ gắn.', 'err'); let n = 0; commit(() => { n = doc.attachWalls(S.sel, 'top', null) + doc.attachWalls(S.sel, 'base', null); }); toast(n ? 'Đã bỏ gắn đỉnh/đáy.' : 'Tường chưa gắn.', n ? 'ok' : ''); },
    overrides: () => { const k = selOrWarn('Chọn tường cần ghi đè đồ họa trong view này.'); if (!k) return; const vk = vkey(), cur = ((doc.viewProp(vk).ov || {})[k[0]]) || {}; askForm('Ghi đè đồ họa — ' + k.length + ' đối tượng (chỉ ở view này)', [{ k: 'color', label: 'Màu nét/nền', type: 'color', value: cur.color || '#ff8a3d' }, { k: 'w', label: 'Độ dày nét (px, 0 = giữ)', value: cur.w || 0, step: 0.5 }, { k: 'clear', label: 'Thao tác', type: 'select', value: 'set', options: [['set', 'Áp dụng ghi đè'], ['clear', 'Xóa ghi đè']] }], (v) => { commit(() => { doc.setOverride(vk, k, v.clear === 'clear' ? null : { color: v.color, w: v.w }); }); }); },
    clipcopy: copyToClip, clipcut: () => { if (!S.sel.length && !S.esel) return toast('Chọn đối tượng rồi bấm Cắt.', 'err'); copyToClip(); delSel(); }, createsimilar: createSimilarSel, wall: () => setTool('wall'), gridtool: () => setTool('grid'), delete: delSel, undo, redo, fit,
    thin: () => { S.thin = !S.thin; planHtmlLast = ''; syncTools(); redraw(); toast(S.thin ? 'Nét mảnh: tất cả nét cùng độ mảnh.' : 'Đã bật độ dày nét: tường cắt hiện nét đậm.'); },
    v3d: () => setView('3d'), vplan: () => setView('plan'), vfront: () => setView('front'), vright: () => setView('right'), vback: () => setView('back'), vleft: () => setView('left'),
    grid: () => toggle('showGrid'), edges: () => toggle('showEdges'), wire: () => toggle('wire'), persp: () => toggle('persp3d'), viewrange: openViewRange, vv: openVV, snapGrid: () => toggle('snapGrid'), snapWall: () => toggle('snapWall'), ortho: () => toggle('ortho'),
    open: () => $('#fileIn').click(),
    save: () => download((doc.name || 'bim') + '.bim.json', new Blob([JSON.stringify(doc.toJSON(), null, 1)], { type: 'application/json' })),
    png: () => { if (isSheet()) { exportSheet('svg'); return; } if (isSec()) { const sc = curSec(), o = DR.toSvg(DR.render(doc, { kind: 'section', section: sc, flip: sc.flip }, { viewProp: doc.viewProp(vkey()) }), doc.viewProp(vkey()).scale || 100); download(sc.name + '.svg', new Blob([o.svg], { type: 'image/svg+xml' })); return; } if (!renderer) return; dirty = true; placeCamera(); renderer.render(scene, cam); canvas.toBlob((b) => b && download((doc.name || 'bim') + '.png', b), 'image/png'); },
    new: () => { if (doc.walls.length && !window.confirm('Tạo dự án mới? Các tường chưa lưu sẽ mất.')) return; endDraft(); doc = new MD.BimDoc(); S.sel = []; S.tabs = []; S.cur = doc.groups[0].id; S.undo = []; S.redo = []; changed(); fit(); },
    addgroup: () => { let g; commit(() => { g = newGroupFrom(S.cur); }); S.cur = g.id; renderAll(); setTool('wall'); }
  };
  function toggle(k) { S[k] = !S[k]; if (k === 'wire' || k === 'showEdges' || k === 'showGrid') rebuild(); syncTools(); redraw(); }
  $('#fileIn').addEventListener('change', (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const r = new FileReader(); r.onload = () => { try { const d = MD.BimDoc.fromJSON(JSON.parse(r.result)); endDraft(); doc = d; S.sel = []; S.tabs = []; S.cur = doc.groups[0].id; S.undo = []; S.redo = []; changed(); fit(); toast('Đã mở ' + f.name, 'ok'); } catch (x) { toast('File không đọc được: ' + x.message, 'err'); } };
    r.readAsText(f);
  });
  document.addEventListener('click', (e) => { const jb = e.target.closest('[data-jact]'); if (jb) { const a = jb.dataset.ja, b = jb.dataset.jb; commit(() => { if (jb.dataset.jact === 'unjoin') doc.removeJoin(a, b); else doc.switchJoin(a, b); }); return; } if (e.target.closest('[data-cgreset]') && S.esel && S.esel[0] === 'v') { const id = +S.esel.slice(1); commit(() => doc.resetCurtainGrid(id)); return; } const ga = e.target.closest('[data-gact]'); if (ga) { const a = ga.dataset.gact, g = doc.mgroup(S.mgs); if (a === 'make') { CMD.mgmake(); return; } if (!g) return; if (a === 'move' || a === 'copy') groupMove(g.id, [S.gdx, S.gdy], a === 'copy'); else if (a === 'ungroup') { commit(() => doc.removeMGroup(g.id)); S.mgs = null; renderAll(); } else if (a === 'del') { const mem = g.members.filter(memberOk); commit(() => { for (const k of mem) doc.removeKey(k); doc.removeMGroup(g.id); }); S.mgs = null; S.esel = null; S.sel = []; renderAll(); } return; } const te = e.target.closest('[data-tyedit]'); if (te) { const c = te.dataset.tyedit; openTypeDlg(c, +te.dataset.tyid || (c === 'column' ? S.ctype : c === 'floor' ? S.ftype : S.otype[c])); return; } { if (e.target.closest('[data-arapply]')) { CMD.arrayApply(); return; } const ns = e.target.closest('[data-newsch]'); if (ns) { let sc; commit(() => { sc = doc.addSchedule(ns.dataset.newsch); }); setView('sch:' + sc.id); return; } const sa = e.target.closest('[data-schact]'); if (sa) { const sc = curSch(); if (!sc) return; const act = sa.dataset.schact; if (act === 'del') { commit(() => doc.removeSchedule(sc.id)); setView('plan'); } else if (act === 'csv') { const d = doc.scheduleData(sc.cat), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + CSV([d.cols].concat(d.rows, d.tot ? [d.tot] : []))], { type: 'text/csv' })); a.download = sc.name + '.csv'; a.click(); } else window.print(); return; } }
    if (e.target.closest('[data-newsheet]')) { CMD.newsheet(); return; } const sa = e.target.closest('[data-shact]'); if (sa) { shAct(sa.dataset.shact); return; } const so = e.target.closest('[data-secopen]'); if (so) { setView('sec:' + so.dataset.secopen); return; } const dk = e.target.closest('[data-dkind]'); if (dk && !dk.disabled) { endDraft(); S.dkind = dk.dataset.dkind; if (S.tool !== 'dim') setTool('dim'); else renderAll(); return; } const fs2 = e.target.closest('[data-fshape]'); if (fs2 && !fs2.disabled) { endDraft(); S.fshape = fs2.dataset.fshape; if (S.tool !== 'floor') setTool('floor'); else renderAll(); return; } const gs = e.target.closest('[data-gshape]'); if (gs && !gs.disabled) { endDraft(); S.gshape = gs.dataset.gshape; if (S.tool !== 'grid') setTool('grid'); else renderAll(); return; } const sh = e.target.closest('[data-shape]'); if (sh && !sh.disabled) { setShape(sh.dataset.shape); return; } const b = e.target.closest('[data-cmd]'); if (b && !b.disabled && CMD[b.dataset.cmd]) { CMD[b.dataset.cmd](); return; } const v = e.target.closest('.vctl [data-view]'); if (v) setView(v.dataset.view); });


  /* ===== Công cụ bổ sung của tab Sửa đổi: khớp kiểu, cắt nhiều, tách khe, đo, đối xứng theo trục, ghim, ẩn/cô lập, ghi đè, tỷ lệ, gắn đỉnh/đáy ===== */
  const MT2 = ['mtype', 'trimm', 'splitg', 'measure', 'mirpick', 'mirdraw'];
  const selKeys = () => S.sel.map((i) => 'w' + i).concat(S.esel && doc.elemOf(S.esel) ? [S.esel] : []);
  const pickKey = (e) => { const og = wallUnder(e); if (og && og.w) return 'w' + og.w.id; const k = hit2d(e) || S.hoverE; return k && doc.elemOf(k) ? k : null; };
  function askForm(title, rows, ok) {
    const old = document.getElementById('askModal'); if (old) old.remove(); const m = document.createElement('div'); m.id = 'askModal'; m.className = 'modal';
    const fld = (r) => r.type === 'select' ? '<select data-k="' + r.k + '">' + r.options.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(r.value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' : '<input data-k="' + r.k + '" type="' + (r.type || 'number') + '" value="' + esc(r.value) + '"' + (r.step ? ' step="' + r.step + '"' : '') + '>';
    m.innerHTML = '<div class="dlg" style="min-width:0;width:380px"><div class="dh">' + esc(title) + '<button class="x" data-ask="x">✕</button></div><div class="db" style="display:block"><table style="width:100%">' + rows.map((r) => '<tr><td style="padding:4px;font-size:12px;width:46%">' + esc(r.label) + '</td><td style="padding:4px">' + fld(r) + '</td></tr>').join('') + '</table></div><div class="df"><button class="btn" data-ask="ok">OK</button><button class="btn ghost" data-ask="x">Hủy</button></div></div>';
    document.body.appendChild(m); const first = m.querySelector('input,select'); if (first) first.focus();
    const done = (go) => { if (go) { const v = {}; for (const el of m.querySelectorAll('[data-k]')) v[el.dataset.k] = el.type === 'number' ? parseFloat(el.value) : el.value; m.remove(); ok(v); } else m.remove(); };
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-ask]'); if (b) done(b.dataset.ask === 'ok'); else if (e.target === m) done(false); });
    m.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(true); } else if (e.key === 'Escape') done(false); });
  }
  function tool2Click(e) {
    if (!view2or3()) return toast('Dùng công cụ này trong Mặt bằng hoặc 3D.', 'err'); const raw = pointAt(e); if (!raw) return; const t = S.tool;
    if (t === 'mtype') { const k = pickKey(e); if (!k) return toast('Rê vào một đối tượng rồi bấm.', 'err'); if (!S.tk) { S.tk = k; S.sel = k[0] === 'w' ? [+k.slice(1)] : []; rebuild(); renderAll(); return toast('Đã chọn đối tượng nguồn. Bấm các đối tượng cùng loại cần đổi sang kiểu này (Esc để kết thúc).'); } let ok = false; const src = S.tk; commit(() => { ok = doc.matchType(src, k); }); if (!ok && k !== src) toast('Hai đối tượng phải cùng loại (tường–tường, cửa đi–cửa đi, cột–cột...).', 'err'); return; }
    if (t === 'trimm' || t === 'splitg') { const og = wallUnder(e), w = og && og.w; if (!w) return toast('Rê chuột vào một tường rồi bấm.', 'err');
      if (t === 'splitg') { let ok = false; commit(() => { ok = !!doc.splitWallGap(w.id, raw, S.sgap); }); if (!ok) toast('Không tách khe được tại đây (sát đầu mút hoặc khe chạm cửa).', 'err'); return; }
      if (!S.tk) { S.tk = w.id; S.sel = [w.id]; rebuild(); renderAll(); return toast('Đã chọn tường biên. Bấm các tường cần cắt/kéo tới nó (phần phía điểm bấm được giữ). Esc để kết thúc.'); }
      let ok = false; const b = S.tk; commit(() => { ok = doc.trimToWall(b, w.id, raw); }); if (!ok) toast('Không cắt được: hai tường song song hoặc cửa không còn đủ chỗ.', 'err'); S.sel = [b]; return; }
    if (t === 'measure') { const sn = snapPlan(e, raw); if (!S.tk) { S.tk = sn.p; S.msr = null; redraw(); return; } const a = S.tk, b = sn.p; S.tk = null; S.msr = { a, b }; const dx = b[0] - a[0], dy = b[1] - a[1]; toast('Khoảng cách ' + Math.round(Math.hypot(dx, dy)) + ' mm  (ΔX ' + Math.round(dx) + ', ΔY ' + Math.round(dy) + ', góc ' + (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1) + '°)', 'ok'); redraw(); return; }
    if (t === 'mirpick' || t === 'mirdraw') { const ids = S.sel.slice(); if (!ids.length) return toast('Chọn tường cần đối xứng trước (Chỉnh sửa → chọn tường), rồi dùng công cụ này.', 'err'); let a, b;
      if (t === 'mirpick') { const og = wallUnder(e), w = og && og.w; if (!w) return toast('Bấm vào tường dùng làm trục đối xứng.', 'err'); a = w.a; b = w.b; } else { const sn = snapPlan(e, raw); if (!S.tk) { S.tk = sn.p; redraw(); return; } a = S.tk; b = sn.p; S.tk = null; }
      let ok = false; commit(() => { ok = !!doc.mirrorWallsAxis(ids, a, b, S.mirCopy !== false); }); if (!ok) toast('Không đối xứng được.', 'err'); else S.sel = []; renderAll(); }
  }
  function attachDlg(kind) {
    if (!S.sel.length) return toast('Chọn tường cần gắn ' + (kind === 'top' ? 'đỉnh' : 'đáy') + ' trước.', 'err');
    const fl = doc.floors; if (!fl.length) return toast('Chưa có sàn, trần hoặc mái để gắn. Hãy vẽ trước.', 'err');
    const nm = (f) => ({ roof: 'Mái', ceil: 'Trần', ceiling: 'Trần' }[f.sub] || 'Sàn') + ' #' + f.id + ' (đáy ' + Math.round(doc.floorZ(f).z0) + ' / mặt ' + Math.round(doc.floorZ(f).z1) + ' mm)';
    askForm('Gắn ' + (kind === 'top' ? 'đỉnh' : 'đáy') + ' tường vào…', [{ k: 'f', label: kind === 'top' ? 'Gắn vào mặt dưới của' : 'Gắn vào mặt trên của', type: 'select', value: fl[0].id, options: fl.map((f) => [f.id, nm(f)]) }], (v) => { let n = 0; commit(() => { n = doc.attachWalls(S.sel, kind, +v.f); }); toast(n ? 'Đã gắn ' + n + ' tường (mặt phẳng ngang; mái dốc coi như phẳng).' : 'Không gắn được.', n ? 'ok' : 'err'); });
  }
  const selOrWarn = (m) => { const k = selKeys(); if (!k.length) { toast(m || 'Chọn đối tượng trước.', 'err'); return null; } return k; };
  const props = $('#props');
  /* ---------- ribbon kiểu Revit ---------- */
  const so = (label, ico) => ({ label, ico, soon: true });
  /* các nút của ribbon dùng lại trong menu thả xuống */
  const I = {
    wall: { label: 'Tường', ico: 'wall', cmd: 'wall', tool: 'wall', title: 'Vẽ tường (WA hoặc W)' },
    door: { label: 'Cửa đi', ico: 'door', cmd: 'doortool', tool: 'door', title: 'Đặt cửa đi lên tường (DR). Space: đổi bên bản lề' },
    window: { label: 'Cửa sổ', ico: 'window', cmd: 'windowtool', tool: 'window', title: 'Đặt cửa sổ lên tường (WN)' },
    comp: { label: 'Cấu kiện', ico: 'component', cmd: 'comptool', tool: 'comp', title: 'Đặt cấu kiện: giường, sofa, bàn ghế, tủ, thiết bị vệ sinh... (CM)' },
    column: { label: 'Cột', ico: 'column', cmd: 'columntool', tool: 'column', title: 'Đặt cột (CL)' },
    roof: { label: 'Mái', ico: 'roof', cmd: 'roofTool', title: 'Mái phẳng (vẽ như sàn, mặc định cao 3000)' },
    ceil: { label: 'Trần', ico: 'ceiling', cmd: 'ceilTool', title: 'Trần (vẽ như sàn, mặc định cao 2700)' },
    floor: { label: 'Sàn', ico: 'floor', cmd: 'floortool', tool: 'floor', title: 'Vẽ sàn (FL)' },
    floorW: { label: 'Sàn từ tường', ico: 'wall', cmd: 'floorFromWalls', title: 'Tạo sàn theo vòng tường đang chọn' },
    curtain: { label: 'Hệ vách kính', ico: 'curtain', cmd: 'curtaintool', tool: 'curtain', title: 'Vách kính có lưới & nẹp' },
    cgrid: { label: 'Lưới vách', ico: 'curtgrid', cmd: 'cgridtool', tool: 'cgrid', title: 'Thêm nẹp đứng vào hệ vách kính' },
    cmull: { label: 'Nẹp đứng', ico: 'mullion', cmd: 'cmulltool', tool: 'cmull', title: 'Bỏ/khôi phục nẹp đứng' },
    rail: { label: 'Lan can', ico: 'railing', cmd: 'railtool', tool: 'railing', title: 'Vẽ lan can (RL): bấm các điểm liên tiếp, Esc để kết thúc' },
    railF: { label: 'Lan can theo sàn', ico: 'railing', cmd: 'railFloor', title: 'Chọn một sàn: tạo lan can quanh mép sàn' },
    ramp: { label: 'Dốc', ico: 'ramp', cmd: 'rampTool', title: 'Dốc (ramp): bấm chân dốc rồi đỉnh dốc' },
    stair: { label: 'Cầu thang thẳng', ico: 'stair', cmd: 'stairtool', tool: 'stair', title: 'Cầu thang thẳng (ST): bấm chân thang rồi cuối vế' },
    stairL: { label: 'Thang chữ L', ico: 'stair', cmd: 'stairL', title: 'Cầu thang chữ L có chiếu nghỉ' },
    stairU: { label: 'Thang chữ U', ico: 'stair', cmd: 'stairU', title: 'Cầu thang chữ U có chiếu nghỉ' },
    room: { label: 'Phòng', ico: 'room', cmd: 'roomtool', tool: 'room', title: 'Tạo phòng: bấm vào vùng kín giữa các tường (RM)' },
    roomSep: { label: 'Phân chia phòng', ico: 'roomsep', cmd: 'septool', tool: 'sep', title: 'Đường chia không gian khi phòng không có tường' },
    roomTag: { label: 'Nhãn phòng', ico: 'tag', cmd: 'tagrooms', title: 'Hiện nhãn cho mọi phòng/diện tích của tầng đang xem' },
    area: { label: 'Diện tích', ico: 'area', cmd: 'areatool', tool: 'area', title: 'Tạo diện tích theo tim tường: bấm vào vùng kín (AR)' },
    areaB: { label: 'Biên diện tích', ico: 'areabnd', cmd: 'areabnd', title: 'Vẽ biên diện tích tự do (đa giác)' },
    shaft: { label: 'Giếng', ico: 'shaft', cmd: 'shafttool', tool: 'shaft', title: 'Giếng: cắt lỗ qua sàn (giếng thang/kỹ thuật)' },
    byFace: { label: 'Theo mặt', ico: 'byface', cmd: 'facetool', tool: 'face', title: 'Lỗ cắt riêng một sàn/trần/mái' },
    wallOp: { label: 'Lỗ trên tường', ico: 'wallop', cmd: 'wallopen', title: 'Lỗ mở trên tường (không có cửa)' },
    vert: { label: 'Lỗ đứng', ico: 'vertical', cmd: 'verttool', title: 'Lỗ đứng một tầng' },
    dormer: { label: 'Lỗ mái dốc', ico: 'dormer', cmd: 'dormertool', tool: 'dormer', title: 'Lỗ cắt trên mái dốc' },
    ref: { label: 'Mặt phẳng tham chiếu', ico: 'refplane', cmd: 'reftool', tool: 'ref', title: 'Vẽ đường/mặt phẳng tham chiếu (RP)' },
    wpShow: { label: 'Hiện mặt phẳng', ico: 'wpshow', cmd: 'wpshow', title: 'Bật/tắt hiển thị mặt phẳng tham chiếu' },
    dimA: { label: 'Thẳng hàng', ico: 'dim', dkind: 'aligned', title: 'Kích thước thẳng hàng: bấm 2 cạnh (mặt tường, lưới trục) rồi bấm vị trí đặt (DI)' },
    dimL: { label: 'Tuyến tính', ico: 'dim', dkind: 'linear', title: 'Kích thước ngang / dọc giữa 2 cạnh, bấm vị trí đặt' },
    dimAng: { label: 'Góc', ico: 'dim', cmd: 'nang', tool: 'nang', title: 'Đo góc: đỉnh, rồi 2 điểm trên 2 cạnh' },
    dimR: { label: 'Bán kính', ico: 'dim', cmd: 'nrad', tool: 'nrad', title: 'Ghi bán kính: tâm rồi điểm trên đường tròn' },
    dimD: { label: 'Đường kính', ico: 'dim', cmd: 'ndia', tool: 'ndia', title: 'Ghi đường kính: tâm rồi điểm trên đường tròn' },
    dimArc: { label: 'Chiều dài cung', ico: 'dim', cmd: 'narc', tool: 'narc', title: 'Chiều dài cung: tâm, điểm đầu, điểm cuối' },
    elevP: { label: 'Cao độ điểm', ico: 'level', cmd: 'nelev', tool: 'nelev', title: 'Ghi cao độ tại điểm' },
    coordP: { label: 'Tọa độ điểm', ico: 'level', cmd: 'ncoord', tool: 'ncoord', title: 'Ghi tọa độ tại điểm' },
    slopeP: { label: 'Độ dốc điểm', ico: 'level', cmd: 'nslope', tool: 'nslope', title: 'Ghi độ dốc (mái dốc, thang, dốc)' },
    mirV: { label: 'Đối xứng dọc', ico: 'mirror', cmd: 'wmirv', title: 'Đối xứng qua trục dọc đi qua tâm vùng chọn' },
    mirH: { label: 'Đối xứng ngang', ico: 'mirror', cmd: 'wmirh', title: 'Đối xứng qua trục ngang đi qua tâm vùng chọn (tường)' },
    join: { label: 'Nối', ico: 'join', cmd: 'joingeo', tool: 'joingeo', title: 'Join Geometry: nối hai phần tử chồng/chạm nhau (tường, cột, sàn) để gộp nét và vật liệu' },
    unjoin: { label: 'Hủy nối', ico: 'unjoin', cmd: 'unjoingeo', tool: 'unjoingeo', title: 'Unjoin Geometry: hủy nối' },
    jsw: { label: 'Đổi thứ tự', ico: 'switch', cmd: 'jswitch', tool: 'jswitch', title: 'Switch Join Order: đổi phần tử được ưu tiên phần thể tích chung' },
    vFront: { label: 'Mặt đứng trước', ico: 'elev', cmd: 'vfront', view: 'front' }, vRight: { label: 'Mặt đứng phải', ico: 'elev', cmd: 'vright', view: 'right' }, vBack: { label: 'Mặt đứng sau', ico: 'elev', cmd: 'vback', view: 'back' }, vLeft: { label: 'Mặt đứng trái', ico: 'elev', cmd: 'vleft', view: 'left' },
    cpy: { label: 'Sao chép', ico: 'copy', cmd: 'copyTool', tool: 'copy', title: 'Sao chép (CO). Hoặc giữ Ctrl khi kéo' }, clip: { label: 'Chép vào bộ nhớ', ico: 'copy', cmd: 'clipcopy', title: 'Ctrl+C' }, paste: { label: 'Dán', ico: 'paste', cmd: 'paste', title: 'Ctrl+V' }
  };
  const SH = (label, ico, k, title) => ({ label, ico, shape: k, title });
  const MENUS = {
    wall: [SH('Tường theo đường', 'line', 'line', 'Vẽ tường theo đường thẳng, bấm từng điểm'), SH('Tường chữ nhật', 'rect', 'rect', 'Bấm hai góc đối diện'), SH('Tường đa giác', 'polygon', 'polygon', 'Bấm tâm rồi một đỉnh; số cạnh chỉnh ở thanh tùy chọn'), SH('Tường hình tròn', 'circle', 'circle', 'Bấm tâm rồi bán kính'), SH('Tường cung', 'arc', 'arc', 'Bấm điểm đầu, điểm cuối, rồi một điểm trên cung')],
    floor: [I.floor, I.floorW], curtain: [I.curtain, I.cgrid, I.cmull], rail: [I.rail, I.railF], stair: [I.stair, I.stairL, I.stairU],
    room: [I.room, I.roomSep, I.roomTag], area: [I.area, I.areaB], open: [I.shaft, I.byFace, I.wallOp, I.vert, I.dormer], ref: [I.ref, I.wpShow],
    dim: [I.dimA, I.dimL, I.dimAng, I.dimR, I.dimD, I.dimArc], pt: [I.elevP, I.coordP, I.slopeP], mir: [I.mirV, I.mirH, { label: 'Đối xứng — chọn trục', ico: 'mirror', cmd: 'mirpicktool', tool: 'mirpick', title: 'Chọn tường trước, rồi bấm tường làm trục đối xứng' }, { label: 'Đối xứng — vẽ trục', ico: 'mirror', cmd: 'mirdrawtool', tool: 'mirdraw', title: 'Chọn tường trước, rồi bấm 2 điểm vẽ trục' }], join: [I.join, I.unjoin, I.jsw], elev: [I.vFront, I.vRight, I.vBack, I.vLeft], cpy: [I.cpy, I.clip, I.paste]
  };
  const G = (b, menu) => Object.assign({}, b, { menu });
  const RIB = [
    { id: 'arch', label: 'Kiến trúc', panels: [
      { label: 'Chọn', btns: [{ label: 'Chỉnh sửa', ico: 'select', cmd: 'select', tool: 'select', big: true, title: 'Chỉnh sửa / chọn đối tượng (V)' }], foot: 'Chọn ▾' },
      { label: 'Bộ nhớ', btns: [{ label: 'Dán', ico: 'paste', cmd: 'paste', title: 'Dán (Ctrl+V)' }] },
      { label: 'Xây dựng', btns: [G(I.wall, 'wall'), I.door, I.window, I.comp, I.column, I.roof, I.ceil, G(I.floor, 'floor'), G(I.curtain, 'curtain')] },
      { label: 'Giao thông', btns: [G(I.rail, 'rail'), I.ramp, G(Object.assign({}, I.stair, { label: 'Cầu thang' }), 'stair')] },
      { label: 'Mô hình', btns: [{ label: 'Chữ 3D', ico: 'text3d', cmd: 't3dtool', tool: 't3d', title: 'Chữ nổi 3D' }, { label: 'Đường mô hình', ico: 'mline', cmd: 'mlinetool', tool: 'mline', title: 'Đường mô hình 3D' }, { label: 'Nhóm mô hình', ico: 'group', cmd: 'grouptool', tool: 'mgroup', title: 'Gộp các đối tượng thành nhóm (bấm từng đối tượng, Enter)' }] },
      { label: 'Phòng & Diện tích', btns: [G(I.room, 'room'), G(I.area, 'area')] },
      { label: 'Lỗ mở', btns: [G(Object.assign({}, I.shaft, { label: 'Lỗ mở' }), 'open')] },
      { label: 'Datum', btns: [{ label: 'Cao độ', ico: 'level', cmd: 'leveltool', tool: 'level', title: 'Vẽ cao độ tầng trong Mặt đứng (LL)' }, { label: 'Lưới trục', ico: 'axis', cmd: 'gridtool', tool: 'grid', title: 'Vẽ lưới trục (GR)' }] },
      { label: 'Mặt phẳng làm việc', btns: [G(Object.assign({}, I.ref, { label: 'Mặt phẳng' }), 'ref')] }
    ] },
    { id: 'struct', label: 'Kết cấu', panels: [
      { label: 'Chọn', btns: [{ label: 'Chỉnh sửa', ico: 'select', cmd: 'select', tool: 'select', big: true }] },
      { label: 'Kết cấu', btns: [so('Cột kết cấu', 'column'), so('Dầm', 'beam'), so('Giằng', 'mline'), so('Móng', 'floor'), so('Sàn kết cấu', 'floor'), so('Tường kết cấu', 'wall')] }
    ] },
    { id: 'insert', label: 'Chèn', panels: [{ label: 'Nhập', btns: [{ label: 'Liên kết PDF', ico: 'pdf', cmd: 'inspdf', title: 'Chèn trang 1 của PDF làm nền mặt bằng' }, { label: 'Liên kết CAD', ico: 'mline', cmd: 'inscad', title: 'Chèn nền CAD từ file DXF' }, { label: 'Hình ảnh', ico: 'image', cmd: 'insimg', title: 'Chèn ảnh nền (PNG/JPG) vào mặt bằng' }] }] },
    { id: 'annot', label: 'Chú thích', panels: [{ label: 'Chọn', btns: [{ label: 'Chỉnh sửa', ico: 'select', cmd: 'select', tool: 'select', big: true }] },
      { label: 'Kích thước', btns: [G(I.dimA, 'dim'), G(Object.assign({}, I.elevP, { label: 'Ghi điểm' }), 'pt')] }, { label: 'Chi tiết', btns: [{ label: 'Chữ', ico: 'textn', cmd: 'ntext', tool: 'ntext', title: 'Đặt chữ ghi chú (TX)' }, { label: 'Nhãn', ico: 'tag', cmd: 'ntag', tool: 'ntag', title: 'Gắn nhãn cho đối tượng (TG)' }] }] },
    { id: 'mod', label: 'Sửa đổi', panels: [
      { label: 'Chọn', btns: [{ label: 'Chỉnh sửa', ico: 'select', cmd: 'select', tool: 'select', big: true, title: 'Chỉnh sửa / chọn đối tượng (V)' }] },
      { label: 'Bộ nhớ', btns: [{ label: 'Dán', ico: 'paste', cmd: 'paste', title: 'Dán (Ctrl+V)' }, { label: 'Cắt', ico: 'cut', cmd: 'clipcut', title: 'Cắt: chép vào bộ nhớ rồi xóa (Ctrl+X)' }, { label: 'Sao chép bộ nhớ', ico: 'copy', cmd: 'clipcopy', title: 'Chép vào bộ nhớ (Ctrl+C)' }, { label: 'Khớp kiểu', ico: 'match', cmd: 'mtypetool', tool: 'mtype', title: 'Khớp kiểu (MA): bấm đối tượng nguồn rồi các đối tượng cùng loại để đổi sang cùng kiểu' }] },
      { label: 'Hình học', btns: [so('Cope (dầm/cột kết cấu)', 'cope'), so('Cắt hình học', 'cut'), G(I.join, 'join')] },
      { label: 'Điều khiển', btns: [so('Kích hoạt', 'activate')] },
      { label: 'Sửa đổi', btns: [{ label: 'Căn chỉnh', ico: 'align', cmd: 'aligntool', tool: 'align', title: 'Căn chỉnh (AL): mặt-mặt, tim-tim; dời tường, cột, sàn, lưới cho trùng đường tham chiếu' }, { label: 'Offset', ico: 'mline', cmd: 'offsettool', tool: 'offset', title: 'Offset (OF): tạo bản sao tường cách một khoảng' }, G(Object.assign({}, I.mirV, { label: 'Đối xứng' }), 'mir'), { label: 'Di chuyển', ico: 'move', cmd: 'moveTool', tool: 'move', title: 'Di chuyển (MV)' }, I.cpy, { label: 'Xoay', ico: 'rotate', cmd: 'wrot', title: 'Xoay đối tượng đang chọn theo góc ở ô bên cạnh (RO)' }, { html: '<div class="gsz"><label>Góc <input id="rotAng" type="number" value="90" step="15" style="width:52px">°</label></div>' }, { label: 'Cắt / nối góc', ico: 'trim', cmd: 'trimtool', tool: 'trim', title: 'Cắt/nối góc (TR): kéo hai tường tới điểm giao' }, { label: 'Cắt nhiều', ico: 'trim', cmd: 'trimmtool', tool: 'trimm', title: 'Cắt nhiều: chọn tường biên, rồi bấm nhiều tường để cắt/kéo tới nó' }, { label: 'Tách', ico: 'split', cmd: 'splittool', tool: 'split', title: 'Tách tường tại điểm (SL)' }, { label: 'Tách có khe', ico: 'split', cmd: 'splitgtool', tool: 'splitg', title: 'Tách tường có khe hở (khoảng cách ở ô bên trái)' }, { label: 'Mảng', ico: 'copy', cmd: 'arraytool', tool: 'array', title: 'Mảng tuyến tính hoặc xoay (AR)' }, { label: 'Tỷ lệ', ico: 'scale', cmd: 'scalesel', title: 'Đổi tỷ lệ vị trí các đối tượng đang chọn' }, { label: 'Ghim', ico: 'pin', cmd: 'pinsel', title: 'Ghim: không cho dời/sửa/xóa (PN)' }, { label: 'Bỏ ghim', ico: 'pin', cmd: 'unpinsel', title: 'Bỏ ghim (UP)' }, { label: 'Xóa', ico: 'trash', cmd: 'delete', title: 'Xóa (Delete)' }] },
      { label: 'Xem', btns: [{ label: 'Ẩn tạm', ico: 'eye', cmd: 'hidesel', title: 'Ẩn tạm đối tượng đang chọn (EH)' }, { label: 'Cô lập', ico: 'eye', cmd: 'isosel', title: 'Chỉ hiện đối tượng đang chọn (HI)' }, { label: 'Khôi phục ẩn/cô lập', ico: 'eye', cmd: 'hidereset', title: 'Hiện lại tất cả (HR)' }, { label: 'Ghi đè đồ họa', ico: 'brush', cmd: 'overrides', title: 'Đổi màu/độ dày nét của đối tượng đang chọn, chỉ trong view này' }] },
      { label: 'Đo', btns: [{ label: 'Đo khoảng cách', ico: 'ruler', cmd: 'measuretool', tool: 'measure', title: 'Đo khoảng cách giữa hai điểm (ME)' }, G(Object.assign({}, I.dimA, { label: 'Kích thước' }), 'dim')] },
      { label: 'Tạo', btns: [{ label: 'Tạo tương tự', ico: 'similar', cmd: 'createsimilar', title: 'Chọn một đối tượng rồi bấm: chuyển sang công cụ vẽ đúng loại/kiểu của nó' }, { label: 'Tạo nhóm', ico: 'group', cmd: 'grouptool', tool: 'mgroup', title: 'Gộp các đối tượng thành nhóm mô hình' }] },
      { label: 'Sửa tường', btns: [{ label: 'Lỗ trên tường', ico: 'wallop', cmd: 'wallopen', title: 'Lỗ mở trên tường (không có cửa)' }, { label: 'Gắn đỉnh', ico: 'attach', cmd: 'attachtop', title: 'Gắn đỉnh tường đang chọn vào mặt dưới của sàn/trần/mái' }, { label: 'Gắn đáy', ico: 'attach', cmd: 'attachbase', title: 'Gắn đáy tường vào mặt trên của sàn' }, { label: 'Bỏ gắn', ico: 'detach', cmd: 'detachwalls', title: 'Bỏ gắn đỉnh/đáy' }, so('Sửa biên dạng', 'profile')] }
    ] },
    { id: 'view', label: 'Xem', panels: [
      { label: 'Hướng nhìn', btns: [{ label: '3D', ico: 'cube', cmd: 'v3d', view: '3d' }, { label: 'Mặt bằng', ico: 'plan', cmd: 'vplan', view: 'plan' }, G(Object.assign({}, I.vFront, { label: 'Mặt đứng' }), 'elev')] },
      { label: 'Hiển thị', btns: [{ label: 'Vừa khung', ico: 'fit', cmd: 'fit', title: 'Thu phóng vừa toàn bộ (F)' }, { label: 'Lưới', ico: 'grid', cmd: 'grid', tg: 'showGrid' }, { label: 'Viền cạnh', ico: 'edges', cmd: 'edges', tg: 'showEdges' }, { label: 'Khung dây', ico: 'wire', cmd: 'wire', tg: 'wire' }, { label: 'Ẩn/hiện', ico: 'edges', cmd: 'vv', title: 'Ẩn / hiện hạng mục trong view (VV)' }, { label: 'Phạm vi nhìn', ico: 'plan', cmd: 'viewrange', title: 'Phạm vi nhìn (View Range) của mặt bằng' }, { label: 'Phối cảnh', ico: 'cube', cmd: 'persp', tg: 'persp3d', title: 'Bật: 3D phối cảnh. Tắt: 3D trực giao (mặc định)' }] },
      { label: 'Tạo', btns: [{ label: 'Tờ bản vẽ', ico: 'plan', cmd: 'newsheet', title: 'Tạo tờ bản vẽ mới (khung tên, đặt các view lên tờ)' }, { label: 'Mặt cắt', ico: 'elev', cmd: 'sectiontool', tool: 'section', title: 'Vẽ đường mặt cắt trong Mặt bằng (2 lần bấm). Bấm đúp đường cắt để mở view.' }] },
      { label: 'Bắt điểm', btns: [{ label: 'Bắt lưới', ico: 'snapgrid', cmd: 'snapGrid', tg: 'snapGrid' }, { label: 'Bắt tường', ico: 'snapwall', cmd: 'snapWall', tg: 'snapWall', title: 'Bắt vào đầu mút và thân tường đã vẽ' }, { label: 'Ngang/dọc', ico: 'ortho', cmd: 'ortho', tg: 'ortho', title: 'Khoá ngang/dọc khi vẽ (giữ Shift để vẽ tự do)' }, { html: '<div class="gsz"><label>Lưới <select id="gridSel"><option value="100">100 mm</option><option value="250">250 mm</option><option value="500" selected>500 mm</option><option value="1000">1000 mm</option></select></label></div>' }] }
    ] },
    { id: 'mng', label: 'Quản lý', panels: [
      { label: 'Dự án', btns: [{ label: 'Mới', ico: 'new', cmd: 'new' }, { label: 'Mở', ico: 'open', cmd: 'open' }, { label: 'Lưu', ico: 'save', cmd: 'save' }, { label: 'Xuất ảnh', ico: 'image', cmd: 'png', title: 'Xuất ảnh góc nhìn hiện tại (PNG)' }] },
      { label: 'Nhóm', btns: [{ label: 'Nhóm tường', ico: 'wall', cmd: 'addgroup', title: 'Thêm nhóm tường mới (dày, cao, màu)' }] }
    ] }
  ];
  function setShape(k) { if (S.shape === k && S.tool === 'wall') return; endDraft(); S.shape = k; if (S.tool !== 'wall') setTool('wall'); else renderAll(); }
  const CTX_SEL = { label: 'Chọn', btns: [{ label: 'Chỉnh sửa', ico: 'select', cmd: 'select', tool: 'select', big: true }] };
  const CTX = {
    place: { label: 'Chỉnh sửa | Đặt tường', panels: [CTX_SEL, { label: 'Vẽ', btns: [{ label: 'Đường', ico: 'line', shape: 'line', title: 'Vẽ tường theo đường thẳng, bấm từng điểm' }, { label: 'Chữ nhật', ico: 'rect', shape: 'rect', title: 'Bấm hai góc đối diện' }, { label: 'Đa giác', ico: 'polygon', shape: 'polygon', title: 'Bấm tâm rồi một đỉnh; số cạnh chỉnh ở thanh tùy chọn' }, { label: 'Hình tròn', ico: 'circle', shape: 'circle', title: 'Bấm tâm rồi bán kính (xấp xỉ bằng nhiều đoạn thẳng)' }, { label: 'Cung', ico: 'arc', shape: 'arc', title: 'Bấm điểm đầu, điểm cuối, rồi một điểm trên cung (xấp xỉ bằng nhiều đoạn thẳng)' }] }] },
    oplace: { label: 'Chỉnh sửa | Đặt cửa', panels: [CTX_SEL, { label: 'Đặt', btns: [{ label: 'Đổi bản lề', ico: 'door', cmd: 'flipHand', title: 'Đổi bên bản lề (Space)' }] }] },
    cplace: { label: 'Chỉnh sửa | Đặt cột', panels: [CTX_SEL] },
    fplace: { label: 'Chỉnh sửa | Vẽ sàn', panels: [CTX_SEL, { label: 'Vẽ', btns: [{ label: 'Chữ nhật', ico: 'rect', fshape: 'rect', title: 'Bấm hai góc đối diện' }, { label: 'Đa giác', ico: 'polygon', fshape: 'poly', title: 'Bấm từng đỉnh, Enter hoặc bấm lại đỉnh đầu để khép' }, { label: 'Từ tường', ico: 'wall', cmd: 'floorFromWalls', title: 'Tạo sàn theo vòng tường đang chọn' }] }] },
    esel: { label: 'Chỉnh sửa | Cấu kiện', panels: [CTX_SEL, { label: 'Sửa', btns: [{ label: 'Xóa', ico: 'trash', cmd: 'delete', title: 'Xóa (Delete)' }, { label: 'Di chuyển', ico: 'move', cmd: 'moveTool', tool: 'move', title: 'Di chuyển (MV): bấm điểm gốc rồi điểm đến (trong Mặt bằng)' }, { label: 'Sao chép', ico: 'copy', cmd: 'copyTool', tool: 'copy', title: 'Sao chép (CO): bấm điểm gốc rồi điểm đến' }, { label: 'Xoay 90°', ico: 'rotate', cmd: 'erot', title: 'Xoay 90° quanh tâm (cột, sàn, mặt cắt)' }, { label: 'Lan can sàn', ico: 'railing', cmd: 'railFloor', title: 'Chọn một sàn: tạo lan can quanh mép sàn' }, { label: 'Đối xứng', ico: 'mirror', cmd: 'emir', title: 'Đối xứng (đổi bên bản lề cửa, lật hướng nhìn mặt cắt, lật sàn/cột)' }] }] },
    dplace: { label: 'Chỉnh sửa | Đặt kích thước', panels: [CTX_SEL, { label: 'Kích thước', btns: [{ label: 'Thẳng hàng', ico: 'dim', dkind: 'aligned', title: 'Bấm 2 cạnh rồi bấm vị trí đặt' }, { label: 'Tuyến tính', ico: 'dim', dkind: 'linear', title: 'Ngang / dọc giữa 2 cạnh' }] }] },
    dsel: { label: 'Chỉnh sửa | Kích thước', panels: [CTX_SEL, { label: 'Sửa', btns: [{ label: 'Xóa', ico: 'trash', cmd: 'delete', title: 'Xóa kích thước (Delete)' }] }] },
    gplace: { label: 'Chỉnh sửa | Đặt lưới trục', panels: [CTX_SEL, { label: 'Vẽ', btns: [{ label: 'Đường', ico: 'line', gshape: 'line', title: 'Bấm điểm đầu rồi điểm cuối' }, { label: 'Cung', ico: 'arc', gshape: 'arc', title: 'Bấm điểm đầu, điểm cuối, rồi một điểm trên cung' }, { label: 'Chọn đường', ico: 'pick', gshape: 'pick', title: 'Bấm vào một tường để tạo lưới trục theo đường tim của nó' }, so('Nhiều đoạn', 'mline')] }] },
    gsel: { label: 'Chỉnh sửa | Lưới trục', panels: [CTX_SEL, { label: 'Sửa', btns: [{ label: 'Xóa', ico: 'trash', cmd: 'delete', title: 'Xóa lưới trục (Delete)' }, { label: 'Di chuyển', ico: 'move', cmd: 'moveTool', tool: 'move', title: 'Di chuyển (MV)' }, { label: 'Sao chép', ico: 'copy', cmd: 'copyTool', tool: 'copy', title: 'Sao chép (CO)' }, { label: 'Chép vào bộ nhớ', ico: 'copy', cmd: 'clipcopy', title: 'Ctrl+C' }, { label: 'Dán', ico: 'paste', cmd: 'paste', title: 'Ctrl+V' }] }] },
    sel: { label: 'Chỉnh sửa | Tường', panels: [CTX_SEL, { label: 'Sửa', btns: [{ label: 'Xóa', ico: 'trash', cmd: 'delete', title: 'Xóa tường đã chọn (Delete)' }, { label: 'Di chuyển', ico: 'move', cmd: 'moveTool', tool: 'move', title: 'Di chuyển (MV): bấm điểm gốc rồi điểm đến. Hoặc kéo trực tiếp vật thể' }, G(I.cpy, 'cpy'), { label: 'Xoay', ico: 'rotate', cmd: 'wrot', title: 'Xoay tường đang chọn theo góc trong thẻ Sửa đổi (mặc định 90°)' }, { label: 'Đối xứng', ico: 'mirror', cmd: 'wmirv', title: 'Đối xứng dọc' }, { label: 'Cắt / nối', ico: 'trim', cmd: 'trimtool', tool: 'trim', title: 'Cắt/nối góc' }, { label: 'Căn chỉnh', ico: 'align', cmd: 'aligntool', tool: 'align' }, { label: 'Mảng', ico: 'copy', cmd: 'arraytool', tool: 'array' }] }] }
  };
  function btnHtml(b) {
    if (b.html) return b.html;
    const at = [b.cmd ? 'data-cmd="' + b.cmd + '"' : '', b.tool ? 'data-tool="' + b.tool + '"' : '', b.tg ? 'data-tg="' + b.tg + '"' : '', b.view ? 'data-view="' + b.view + '"' : '', b.shape ? 'data-shape="' + b.shape + '"' : '', b.gshape ? 'data-gshape="' + b.gshape + '"' : '', b.dkind ? 'data-dkind="' + b.dkind + '"' : '', b.fshape ? 'data-fshape="' + b.fshape + '"' : '', 'data-ico="' + b.ico + '"', b.soon ? 'disabled' : ''].filter(Boolean).join(' ');
    return '<button class="bb' + (b.big ? ' big' : '') + (b.soon ? ' soon' : '') + (b.tg ? ' tg' : '') + '" ' + at + ' title="' + esc(b.soon ? b.label + ' — sắp có' : (b.title || b.label)) + '"' + (b.menu ? ' data-menu="' + b.menu + '"' : '') + '>' + esc(b.label) + (b.menu ? '<i class="ar" title="Xem thêm lựa chọn">▾</i>' : '') + '</button>';
  }
  let rmenu = null; const closeRMenu = () => { if (rmenu) { rmenu.remove(); rmenu = null; } };
  document.addEventListener('click', (e) => {
    const ar = e.target.closest('#ribbon .bb .ar'); if (ar) { e.stopPropagation(); e.preventDefault(); const bt = ar.closest('.bb'), key = bt.dataset.menu, was = rmenu && rmenu.dataset.k === key; closeRMenu(); if (was || !MENUS[key]) return;
      const m = document.createElement('div'); m.className = 'rmenu'; m.dataset.k = key; m.innerHTML = MENUS[key].map(btnHtml).join(''); document.body.appendChild(m); injectIcons(m); syncTools();
      const r = bt.getBoundingClientRect(); m.style.left = Math.max(2, Math.min(r.left, innerWidth - m.offsetWidth - 4)) + 'px'; m.style.top = (r.bottom + 2) + 'px'; rmenu = m; return; }
    if (rmenu && !e.target.closest('.rmenu')) closeRMenu();
  }, true);
  document.addEventListener('click', (e) => { if (rmenu && e.target.closest('.rmenu .bb')) setTimeout(closeRMenu, 0); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rmenu) { closeRMenu(); e.stopPropagation(); } }, true);
  window.addEventListener('blur', closeRMenu); window.addEventListener('resize', closeRMenu);
  const panelHtml = (p) => '<div class="rp"><div class="rb">' + p.btns.map(btnHtml).join('') + '</div><div class="rl">' + esc(p.label) + (p.foot ? '' : '') + '</div></div>';
  function buildRibbon() {
    $('#rtabs').innerHTML = RIB.map((t) => '<button class="rt" data-rt="' + t.id + '">' + esc(t.label) + '</button>').join('') + '<button class="rt ctx" data-rt="ctx" hidden></button>';
    $('#ribbon').innerHTML = RIB.map((t) => '<div class="rtab" data-rtab="' + t.id + '">' + t.panels.map(panelHtml).join('') + '</div>').join('') + '<div class="rtab" data-rtab="ctx"></div>';
    injectIcons($('#ribbon')); showTab('arch');
    $('#gridSel').addEventListener('change', (e) => { S.gridMm = +e.target.value; });
  }
  S.rt = 'arch'; S.prevRt = 'arch'; S.ctx = null;
  /* ribbon luôn nằm trọn trong chiều rộng màn hình: thu gọn dần từng panel (nút xếp 3 hàng có chữ → chỉ còn biểu tượng) */
  let fitQ = 0;
  function fitRibbon() {
    const rb = $('#ribbon'), pane = rb && rb.querySelector('.rtab.on'); if (!pane || !rb.clientWidth) return;
    const ps = [...pane.querySelectorAll('.rp')]; for (const q of ps) q.removeAttribute('data-pl');
    const over = () => pane.scrollWidth > rb.clientWidth + 1; if (!over()) return;
    const info = ps.map((q) => ({ q, w: q.offsetWidth, n: q.querySelectorAll('.bb').length })).sort((x, y) => y.w - x.w), top = info.reduce((m, i) => (i.n > m.n ? i : m), info[0]); // panel chính (nhiều nút nhất) giữ chữ lâu nhất
    const many = info.filter((i) => i.n >= 3 && i !== top).concat(top.n >= 3 ? [top] : []), few = info.filter((i) => i.n < 3);
    for (const [lv, grp] of [[1, many], [1, few], [2, many], [2, few]]) for (const i of grp) { i.q.dataset.pl = lv; if (!over()) return; }
  }
  const fitSoon = () => { if (fitQ) return; fitQ = requestAnimationFrame(() => { fitQ = 0; fitRibbon(); }); };
  (() => { const rb = $('#ribbon'); if (!rb) return; new MutationObserver(fitSoon).observe(rb, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); new ResizeObserver(fitSoon).observe(rb); window.addEventListener('resize', fitSoon); fitSoon(); })();
  function showTab(id) { S.rt = id; for (const x of $$('.rt')) x.classList.toggle('on', x.dataset.rt === id); for (const x of $$('.rtab')) x.classList.toggle('on', x.dataset.rtab === id); }
  $('#rtabs').addEventListener('click', (e) => { const t = e.target.closest('.rt'); if (t) showTab(t.dataset.rt); });
  function syncRibbon() {
    const mode = S.tool === 'wall' ? 'place' : S.tool === 'door' || S.tool === 'window' ? 'oplace' : S.tool === 'column' || S.tool === 'stair' || S.tool === 'railing' || S.tool === 'room' || S.tool === 'area' || S.tool === 'sep' || NOTE_T[S.tool] || ['align', 'offset', 'split', 'trim', 'mtype', 'trimm', 'splitg', 'measure', 'mirpick', 'mirdraw', 'array', 'comp', 't3d', 'mline', 'ref', 'shaft', 'curtain', 'mgroup', 'cgrid', 'cmull', 'face', 'dormer', 'joingeo', 'unjoingeo', 'jswitch'].includes(S.tool) ? 'cplace' : S.tool === 'floor' ? 'fplace' : S.esel ? 'esel' : S.tool === 'grid' ? 'gplace' : S.tool === 'dim' ? 'dplace' : S.dsel ? 'dsel' : S.gsel ? 'gsel' : (S.sel.length ? 'sel' : null), tab = $('.rt.ctx'), pane = $('.rtab[data-rtab=ctx]');
    if (mode !== S.ctx) {
      if (mode) { tab.hidden = false; tab.textContent = CTX[mode].label; pane.innerHTML = CTX[mode].panels.map(panelHtml).join(''); injectIcons(pane); if (!S.ctx && S.rt !== 'ctx') S.prevRt = S.rt; showTab('ctx'); }
      else { tab.hidden = true; if (S.rt === 'ctx') showTab(S.prevRt || 'arch'); }
      S.ctx = mode;
    }
    const ob = $('#optbar');
    if (mode) {
      const lab = '<b class="obl">' + esc(CTX[mode].label) + '</b>';
      if (S.tool === 'wall') {
        const g = doc.group(S.cur), opt = (v, l, cur) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + l + '</option>';
        ob.innerHTML = lab + '<label>Loại <select id="optGrp">' + doc.groups.map((x) => '<option value="' + x.id + '"' + (x.id === S.cur ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>'
          + '<label>Chiều cao <select disabled><option>Chưa nối</option></select><input id="optH" type="number" min="1" step="50" value="' + g.heightMm + '"> mm</label>'
          + '<label>Đường định vị <select id="optLoc">' + Object.keys(MD.LOC).map((k) => opt(k, esc(MD.LOC[k]), S.wloc || 'center')).join('') + '</select></label>'
          + (S.shape === 'line' ? '<label class="ck"><input type="checkbox" id="optChain"' + (S.chain ? ' checked' : '') + '> Vẽ liên tục</label>' : '') + (S.shape === 'polygon' ? '<label>Số cạnh <input id="optSides" type="number" min="3" max="64" step="1" value="' + S.sides + '"></label>' : '')
          + '<label>Lệch <input id="optOff" type="number" step="10" value="' + (S.woff || 0) + '"> mm</label><label>Bán kính <input disabled value="1000" size="5"></label>'
          + '<label>Trạng thái nối <select id="optJoin">' + opt('yes', 'Cho phép', S.wjoin || 'yes') + opt('no', 'Không cho phép', S.wjoin || 'yes') + '</select></label>';
      } else if (S.tool === 'align') ob.innerHTML = lab + '<label>Ưu tiên <select id="optAlPref"><option value="face"' + ((S.alPref || 'face') === 'face' ? ' selected' : '') + '>Mặt tường / cạnh cột</option><option value="center"' + (S.alPref === 'center' ? ' selected' : '') + '>Tim tường / tim cột</option></select></label><label class="ck"><input type="checkbox" id="optAlMulti"' + (S.alMulti ? ' checked' : '') + '> Căn nhiều (giữ đường tham chiếu)</label><span class="obh">' + 'Bấm đường tham chiếu, rồi đường cần dời (Tab: đổi đường · Esc: hủy)' + '</span>';
      else ob.innerHTML = lab;
      ob.hidden = false;
    } else { ob.hidden = false; ob.innerHTML = '<b class="obl idle">Chỉnh sửa</b>'; } // luôn giữ thanh Options để khung làm việc không bị nhảy
    resize();
  }
  $('#optbar').addEventListener('change', (e) => {
    const t = e.target; if (t.id === 'optGrp') { S.cur = +t.value; renderAll(); } else if (t.id === 'optChain') S.chain = t.checked; else if (t.id === 'optLoc') S.wloc = t.value; else if (t.id === 'optOff') S.woff = parseFloat(String(t.value).replace(',', '.')) || 0; else if (t.id === 'optJoin') S.wjoin = t.value; else if (t.id === 'optAlPref') { S.alPref = t.value; S.alr = null; S.alh = null; renderAll(); } else if (t.id === 'optAlMulti') S.alMulti = t.checked; else if (t.id === 'optSides') { S.sides = Math.max(3, Math.min(64, Math.round(+t.value) || 6)); t.value = S.sides; syncTools(); }
    else if (t.id === 'optH') { const v = parseFloat(String(t.value).replace(',', '.')); if (v > 0) commit(() => doc.setGroup(S.cur, { heightMm: v })); else t.value = doc.group(S.cur).heightMm; }
  });

  /* ---------- đồng bộ giao diện ---------- */
  function syncTools() {
    for (const b of $$('[data-tool]')) b.classList.toggle('on', b.dataset.tool === S.tool);
    for (const b of $$('[data-tg]')) b.classList.toggle('on', !!S[b.dataset.tg]);
    for (const b of $$('[data-cmd=thin]')) b.classList.toggle('on', !S.thin);
    for (const b of $$('[data-dkind]')) b.classList.toggle('on', S.tool === 'dim' && b.dataset.dkind === S.dkind);
    $('#dimSvg').classList.toggle('pick', S.tool === 'select');
    for (const b of $$('[data-gshape]')) b.classList.toggle('on', b.dataset.gshape === S.gshape);
    for (const b of $$('[data-shape]')) b.classList.toggle('on', b.dataset.shape === S.shape);
    for (const b of $$('[data-fshape]')) b.classList.toggle('on', b.dataset.fshape === S.fshape);
    $('#stHint').textContent = S.tool === 'wall' && S.shape !== 'line' ? ({ rect: S.sp ? 'Bấm góc đối diện' : 'Bấm góc thứ nhất của hình chữ nhật', polygon: S.sp ? 'Bấm một đỉnh (quyết định bán kính và hướng)' : 'Bấm tâm đa giác (' + S.sides + ' cạnh)', circle: S.sp ? 'Bấm để chọn bán kính' : 'Bấm tâm hình tròn', arc: S.sp ? (S.sp.length === 1 ? 'Bấm điểm cuối của cung' : 'Bấm một điểm nằm trên cung') : 'Bấm điểm đầu của cung' }[S.shape] + ' · Esc / chuột phải: hủy') : S.tool === 'wall' ? (S.draft ? 'Bấm điểm tiếp theo · gõ số (mm) + Enter đặt đúng chiều dài · Enter / chuột phải / Esc kết thúc · Shift: tự do góc' : 'Bấm để đặt điểm đầu của tường · Alt: tắt bắt điểm') : 'Bấm để chọn tường · Ctrl/Shift: chọn thêm · Delete: xóa · chuột phải kéo: xoay · chuột giữa kéo: dịch';
    $('#hint').textContent = S.tool === 'move' ? 'DI CHUYỂN' : S.tool === 'copy' ? 'SAO CHÉP' : S.tool === 'paste' ? 'DÁN' : S.tool === 'dim' ? 'ĐẶT KÍCH THƯỚC' : S.tool === 'wall' ? 'ĐẶT TƯỜNG' : S.tool === 'grid' ? 'ĐẶT LƯỚI TRỤC' : '';
    if (S.tool === 'move' || S.tool === 'copy') $('#stHint').textContent = (!hasSelection() ? 'Bấm chọn vật thể cần ' + (S.tool === 'move' ? 'di chuyển' : 'sao chép') : mv ? 'Bấm điểm đến · Shift: khóa trục · Alt: tắt bắt điểm' : 'Bấm điểm gốc') + ' · Esc / chuột phải: hủy';
    if (S.tool === 'paste') $('#stHint').textContent = 'Bấm để dán (có thể dán nhiều lần) · Esc: xong';
    if (S.tool === 'dim') $('#stHint').textContent = (S.dr ? (S.dr.refs.length === 1 ? 'Bấm cạnh thứ hai' : 'Bấm vị trí đặt đường kích thước') : 'Rê chuột vào cạnh (cạnh sáng lên) rồi bấm để chọn cạnh thứ nhất') + ' · Esc / chuột phải: hủy';
    if (S.tool === 'door' || S.tool === 'window') $('#stHint').textContent = 'Rê chuột vào tường (ký hiệu xanh = đặt được, đỏ = không đủ chỗ), bấm để đặt · Space: đổi bản lề · Esc: xong';
    if (S.tool === 'column') $('#stHint').textContent = 'Bấm để đặt cột (bắt điểm như vẽ tường) · Esc: xong';
    if (S.tool === 'floor') $('#stHint').textContent = (S.fshape === 'rect' ? (S.fp ? 'Bấm góc đối diện' : 'Bấm góc thứ nhất của sàn') : S.fp ? 'Bấm các đỉnh tiếp theo · Enter hoặc bấm lại đỉnh đầu để khép' : 'Bấm đỉnh đầu tiên của sàn') + ' · Esc: hủy';
    if (S.tool === 'level') $('#stHint').textContent = 'Rê chuột tới độ cao cần tạo rồi bấm để đặt tầng mới (bắt 50 mm) · Esc: xong';
    if (S.tool === 'grid') $('#stHint').textContent = (S.gshape === 'pick' ? 'Bấm vào một tường để tạo lưới trục theo đường tim' : S.gshape === 'arc' ? (S.gp ? (S.gp.length === 1 ? 'Bấm điểm cuối của cung' : 'Bấm một điểm nằm trên cung') : 'Bấm điểm đầu của cung') : S.gp ? 'Bấm điểm cuối của lưới trục' : 'Bấm điểm đầu của lưới trục') + ' · Esc / chuột phải: hủy';
    $('#docName').textContent = doc.name; $('[data-cmd=undo]').disabled = !S.undo.length; $('[data-cmd=redo]').disabled = !S.redo.length;
  }
  function syncView() { renderVcb(); for (const b of $$('[data-view]')) b.classList.toggle('on', b.dataset.view === S.view); $('#stView').textContent = isSheet() ? (curSheet() ? curSheet().number + ' – ' + curSheet().name : '') : isSec() ? (curSec() ? curSec().name : '') : S.view === 'plan' ? 'Mặt bằng — ' + doc.level(S.planLevel).name : VIEWS[S.view]; }
  const prow = (l, v, cls) => '<tr><td class="pl">' + l + '</td><td class="pv' + (cls ? ' ' + cls : '') + '">' + v + '</td></tr>';
  const psec = (title, rows, attr) => '<div class="psec"' + (attr || '') + '><div class="ph"><span>' + title + '</span><span class="car">▴</span></div><table class="pt">' + rows + '</table></div>';
  function typeBar(selId, curId, many) {
    return '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS.wall + '</svg></div><div class="psel"><div class="pk">Tường</div><select id="' + selId + '">' + (many ? '<option value="">— nhiều nhóm, chọn để gộp —</option>' : '') + doc.groups.map((g) => '<option value="' + g.id + '"' + (g.id === curId && !many ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') + '</select>' + (many ? '' : '<button class="btn" id="editType" data-gid="' + curId + '" title="Sửa loại tường: cấu tạo các lớp, vật liệu, độ dày">Sửa loại…</button>') + '</div></div>';
  }
  function typeRows(g) {
    return psec('Thông số loại (nhóm tường)', prow('Tên nhóm', '<input type="text" class="gn" value="' + esc(g.name) + '">') + prow('Độ dày (mm)', '<input type="number" class="gt" min="1" step="10" value="' + g.thickMm + '">') + prow('Chiều cao (mm)', '<input type="number" class="gh" min="1" step="50" value="' + g.heightMm + '">') + prow('Màu', '<input type="color" class="gc" value="' + g.color + '">'), ' data-g="' + g.id + '"');
  }
  const vkey = () => (S.view === 'plan' ? 'plan' : S.view);
  function applyViewProp(t) {
    const k = t.dataset.vp;
    if (k === 'showGrid' || k === 'showEdges') { S[k] = t.checked; rebuild(); syncTools(); redraw(); return; }
    if (k === 'style') { S.wire = false; commit(() => doc.setViewProp(vkey(), { style: t.value })); return; }
    if (k === 'model') { S.wire = t.value === 'wire'; rebuild(); syncTools(); redraw(); return; }
    if (k === 'gridMm') { const v = parseFloat(t.value); if (v >= 1) S.gridMm = v; else t.value = S.gridMm; return; }
    if (k === 'level') { S.planLevel = +t.value; rebuild(); renderAll(); redraw(); return; }
    if (k === 'name') { const nm = t.value.trim(); if (!nm || doc.levels.some((l) => l.id !== S.planLevel && l.name === nm)) { toast('Tên view trống hoặc trùng.', 'err'); return renderProps(); } commit(() => doc.renameLevel(S.planLevel, nm)); return; }
    commit(() => doc.setViewProp(vkey(), { [k]: k === 'scale' ? +t.value : t.value }));
  }
  const etype = (name, ico, sub) => '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + (ICONS[ico] || ICONS.wall) + '</svg></div><div class="psel"><div class="pk">' + name + '</div><b>' + esc(sub || name) + '</b></div></div>';
  function applyElemProp(t) {
    const k = S.esel; if (!k) return; const id = +k.slice(1), f = t.dataset.ep; let v = t.type === 'number' ? parseFloat(String(t.value).replace(',', '.')) : t.type === 'checkbox' ? t.checked : t.value; if (t.type === 'number' && !Number.isFinite(v)) return renderProps();
    const run = () => (f === 'type' ? doc.setElemType(k[0] === 'c' ? 'column' : k[0] === 'f' ? 'floor' : elemOf(k).kind, elemOf(k), +v) : k[0] === 's' ? doc.setSection(id, { [f]: v }) : k[0] === 'f' ? doc.setFloor(id, { [f]: v }) : k[0] === 't' ? doc.setStair(id, { [f]: v }) : k[0] === 'r' ? doc.setRailing(id, { [f]: v }) : k[0] === 'n' ? doc.setNote(id, { [f]: v }) : k[0] === 'k' ? doc.setComp(id, { [f]: v }) : k[0] === 'g' ? doc.setShaft(id, { [f]: v }) : k[0] === 'u' ? doc.setUnder(id, { [f]: v }) : k[0] === 'v' ? doc.setCurtain(id, { [f]: v }) : k[0] === 'l' ? doc.setMLine(id, { [f]: v }) : k[0] === 'p' ? doc.setRef(id, { [f]: v }) : k[0] === 'x' ? doc.setText3d(id, { [f]: v }) : k[0] === 'm' ? doc.setRoom(id, { [f]: v }) : k[0] === 'a' ? doc.setArea(id, { [f]: v }) : k[0] === 'c' ? doc.setColumn(id, { [f]: v }) : doc.setOpening(id, { [f]: v })), snap = snapshot(), ok = run(); restore(snap);
    if (!ok) { toast('Giá trị không hợp lệ hoặc không đủ chỗ trên tường.', 'err'); return renderProps(); } commit(run);
  }
  function extraSecs(E, k) {
    const pk = (f, v) => '<input type="checkbox" data-ep="' + f + '"' + (v ? ' checked' : '') + '>', ps = (f, opts, val) => '<select data-ep="' + f + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>', pt = (f, v) => '<input type="text" data-ep="' + f + '" value="' + esc(v || '') + '">';
    const mats = Object.keys(MD.MAT).map((m) => [m, m]), matSel = () => ps('mat', [['', '— tự chọn màu —']].concat(mats), E.mat || ''), m2 = (v) => f2(v / 1e6), m3 = (v) => f2(v / 1e9);
    let h = '';
    if (k === 'f') {
      const per = E.pts.reduce((s, p, i) => s + MD.dist(p, E.pts[(i + 1) % E.pts.length]), 0), z = doc.floorZ(E);
      h += psec('Vật liệu & Công năng', prow('Vật liệu', matSel()) + prow('Công năng', ps('fn', [['int', 'Nội thất'], ['ext', 'Ngoại thất']], E.fn || 'int')) + prow('Bao phòng', pk('room', E.room !== false)) + prow('Kết cấu', pk('struct', !!E.struct)))
        + psec('Kích thước (tự tính)', prow('Chu vi', fmtM(per), 'ro') + prow('Thể tích', m3(doc.floorArea(E) * E.thick) + ' m³', 'ro') + prow('Cao độ mặt trên (mm)', Math.round(z.z1), 'ro') + prow('Cao độ mặt dưới (mm)', Math.round(z.z0), 'ro'));
    } else if (k === 'c') {
      const z = doc.columnZ(E), ar = E.shape === 'round' ? Math.PI * E.w * E.w / 4 : E.w * E.d;
      h += psec('Vật liệu & Kết cấu', prow('Vật liệu', matSel()) + prow('Kết cấu', pk('struct', !!E.struct)))
        + psec('Kích thước (tự tính)', prow('Tiết diện', m2(ar) + ' m²', 'ro') + prow('Cao thực (mm)', Math.round(z.z1 - z.z0), 'ro') + prow('Thể tích', m3(ar * (z.z1 - z.z0)) + ' m³', 'ro') + prow('Cao độ chân / đỉnh (mm)', Math.round(z.z0) + ' / ' + Math.round(z.z1), 'ro'));
    } else if (k === 'o') {
      const w = doc.wall(E.wall), g = doc.openingGeom(E);
      h += psec('Vật liệu & Hoàn thiện', prow('Màu khung/cánh', '<input type="color" data-ep="color" value="' + (E.color || (E.kind === 'door' ? '#8a6a4a' : '#8fb8d8')) + '">') + prow('Loại khung', pt('frame', E.frame)) + (E.kind === 'door' ? prow('Chịu lửa', pt('fire', E.fire)) : prow('Độ trong kính (0.05–1)', '<input type="number" data-ep="glaze" step="0.05" min="0.05" max="1" value="' + (E.glaze === undefined ? 0.5 : E.glaze) + '">')))
        + psec('Kích thước (tự tính)', prow('Cao độ đỉnh cửa (mm)', g ? Math.round(g.z1) : '', 'ro') + prow('Diện tích', m2(E.w * E.h) + ' m²', 'ro') + prow('Cao độ ngưỡng tuyệt đối (mm)', g ? Math.round(g.z0) : '', 'ro') + prow('Độ dày tường chủ', w ? doc.group(w.grp).thickMm + ' mm' : '', 'ro'));
    }
    return h + psec('Dữ liệu nhận dạng (bổ sung)', prow('Ghi chú (Comments)', pt('comments', E.comments))) + psec('Giai đoạn', prow('Giai đoạn tạo', ps('phase', [['new', 'Xây mới'], ['exist', 'Hiện trạng']], E.phase || 'new')) + prow('Giai đoạn phá dỡ', ps('phaseDem', [['none', 'Không'], ['new', 'Xây mới'], ['exist', 'Hiện trạng']], E.phaseDem || 'none')));
  }
  const TYSUM = { door: (p) => p.w + ' × ' + p.h, window: (p) => p.w + ' × ' + p.h, column: (p) => (p.shape === 'round' ? 'Tròn Ø' + p.w : 'Chữ nhật ' + p.w + ' × ' + p.d), floor: (p) => 'Dày ' + p.thick };
  function tyRows(cat, id) {
    const T = doc.typeOf(cat, id); return prow('Kiểu (Type)', '<select data-typl="' + cat + '">' + doc.typesOf(cat).map((t) => '<option value="' + t.id + '"' + (t.id === id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select>') + prow('Kích thước Type', T ? TYSUM[cat](T.p) : '', 'ro') + '<tr><td colspan="2"><button class="btn" data-tyedit="' + cat + '" style="width:100%">Sửa Type…</button></td></tr>';
  }
  function tyElem(cat, E) {
    return psec('Kiểu (Type)', '<tr><td class="pl">Type</td><td class="pv"><select data-ep="type">' + (E.type ? '' : '<option value="" selected>— tùy chỉnh —</option>') + doc.typesOf(cat).map((t) => '<option value="' + t.id + '"' + (t.id === E.type ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></td></tr><tr><td colspan="2"><button class="btn" data-tyedit="' + cat + '" data-tyid="' + (E.type || '') + '" style="width:100%">Sửa Type…</button></td></tr><tr><td class="pl">Số đối tượng cùng Type</td><td class="pv ro">' + (E.type ? doc.typeUse(cat, E.type) : 1) + '</td></tr>');
  }
  function openTypeDlg(cat, id) {
    const old = document.getElementById('tyModal'); if (old) old.remove(); const m = document.createElement('div'); m.id = 'tyModal'; m.className = 'modal'; let cur = id || doc.typesOf(cat)[0].id;
    const nin = (k, v, st) => '<input type="number" data-tyf="' + k + '" step="' + (st || 10) + '" value="' + v + '">', tin = (k, v) => '<input type="text" data-tyf="' + k + '" value="' + esc(v || '') + '">', sel = (k, opts, v) => '<select data-tyf="' + k + '">' + opts.map(([a, b]) => '<option value="' + a + '"' + (String(a) === String(v) ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '</select>';
    const matOpts = [['', '— theo màu —']].concat(Object.keys(MD.MAT).map((x) => [x, x]));
    function rows(T) {
      const p = T.p;
      if (cat === 'door') return prow('Rộng (mm)', nin('w', p.w, 50)) + prow('Cao (mm)', nin('h', p.h, 50)) + prow('Màu khung/cánh', '<input type="color" data-tyf="color" value="' + p.color + '">') + prow('Loại khung', tin('frame', p.frame)) + prow('Chịu lửa', tin('fire', p.fire));
      if (cat === 'window') return prow('Rộng (mm)', nin('w', p.w, 50)) + prow('Cao (mm)', nin('h', p.h, 50)) + prow('Màu khung', '<input type="color" data-tyf="color" value="' + p.color + '">') + prow('Loại khung', tin('frame', p.frame)) + prow('Độ trong kính (0.05–1)', nin('glaze', p.glaze, 0.05));
      if (cat === 'column') return prow('Hình dạng', sel('shape', [['rect', 'Chữ nhật'], ['round', 'Tròn']], p.shape)) + prow(p.shape === 'round' ? 'Đường kính (mm)' : 'Rộng (mm)', nin('w', p.w, 50)) + prow('Sâu (mm)', nin('d', p.d, 50)) + prow('Vật liệu', sel('mat', matOpts, p.mat));
      return prow('Dày (mm)', nin('thick', p.thick)) + prow('Vật liệu', sel('mat', matOpts, p.mat)) + prow('Công năng', sel('fn', [['int', 'Nội thất'], ['ext', 'Ngoại thất']], p.fn));
    }
    function draw() {
      const T = doc.typeOf(cat, cur) || doc.typesOf(cat)[0]; cur = T.id;
      m.innerHTML = '<div class="dlg" style="width:470px"><div class="dh">Thông số Type — ' + MD.TYPE_LABEL[cat] + '<button class="x" data-ty="close">✕</button></div><div class="db" style="display:block"><table class="pt">' + prow('Type', sel('__sel', doc.typesOf(cat).map((t) => [t.id, t.name]), cur)) + prow('Tên', tin('__name', T.name)) + rows(T) + prow('Số đối tượng dùng', doc.typeUse(cat, cur), 'ro') + '</table><div style="padding:8px;display:flex;gap:6px"><button class="btn" data-ty="dup">Nhân đôi</button><button class="btn ghost" data-ty="del">Xóa Type</button></div><p class="vrerr" style="color:#9aa7bd">Đổi thông số Type cập nhật tất cả đối tượng cùng Type.</p></div><div class="df"><button class="btn" data-ty="close">Đóng</button></div></div>';
    }
    document.body.appendChild(m); draw();
    const attempt = (run) => { const snap = snapshot(), ok = run(); restore(snap); if (!ok) { toast('Giá trị không hợp lệ, bị trùng tên, hoặc cửa không còn vừa tường.', 'err'); draw(); return; } commit(run); draw(); };
    m.addEventListener('change', (e) => {
      const t = e.target, k = t.dataset.tyf; if (!k) return;
      if (k === '__sel') { cur = +t.value; draw(); return; }
      if (k === '__name') return attempt(() => doc.renameType(cat, cur, t.value));
      attempt(() => doc.setTypeParams(cat, cur, { [k]: t.value }));
    });
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-ty=close]')) { m.remove(); return; }
      const a = e.target.closest('[data-ty]'); if (!a) return;
      if (a.dataset.ty === 'dup') { const T = doc.typeOf(cat, cur); let n = 2, nm; do { nm = T.name + ' (' + n++ + ')'; } while (doc.typesOf(cat).some((x) => x.name === nm)); let nt; commit(() => { nt = doc.addType(cat, nm, cur); }); if (nt) cur = nt.id; draw(); }
      if (a.dataset.ty === 'del') { const id0 = cur; const snap = snapshot(), ok = doc.removeType(cat, id0); restore(snap); if (!ok) { toast('Không xóa được: Type đang được dùng hoặc là Type cuối cùng.', 'err'); return; } commit(() => doc.removeType(cat, id0)); cur = doc.typesOf(cat)[0].id; draw(); }
    });
    m.addEventListener('close', () => m.remove());
  }
  function shVpName(key) { const r = DR.sceneForView(doc, key); return r ? r.name : key; }
  function viewChoices() { const o = []; for (const l of doc.levels) o.push(['plan:' + l.id, 'Mặt bằng – ' + l.name]); for (const v of ['front', 'right', 'back', 'left']) o.push([v, VIEWS[v]]); for (const x of doc.sections) o.push(['sec:' + x.id, x.name]); return o; }
  function renderSheetProps() {
    const sh = curSheet(); if (!sh) return; const i = (k, v) => '<input type="text" data-sh="' + k + '" value="' + esc(v) + '">', sl = (k, opts, val) => '<select data-sh="' + k + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
    let h = etype('Tờ bản vẽ', 'plan', sh.number + ' – ' + sh.name) + psec('Nhận dạng', prow('Số hiệu', i('number', sh.number)) + prow('Tên tờ', i('name', sh.name)) + prow('Khổ giấy', sl('size', Object.keys(MD.SHEET_SIZES).map((k) => [k, k + ' (' + MD.SHEET_SIZES[k][0] + ' × ' + MD.SHEET_SIZES[k][1] + ')']), sh.size)) + prow('Hướng giấy', sl('orient', [['landscape', 'Ngang'], ['portrait', 'Dọc']], sh.orient)))
      + psec('Khung tên', prow('Dự án', i('project', sh.project)) + prow('Khách hàng', i('client', sh.client)) + prow('Người vẽ', i('drawnBy', sh.drawnBy)) + prow('Ngày', i('date', sh.date)));
    const ch = viewChoices(); h += psec('Đặt view lên tờ', '<tr><td colspan="2"><select id="shView" style="width:100%">' + ch.map(([v, l]) => '<option value="' + v + '">' + esc(l) + (doc.viewUsedOnSheet(v) ? ' (đã đặt)' : '') + '</option>').join('') + '</select></td></tr><tr><td colspan="2"><button class="btn" data-shact="addview" style="width:100%">Đặt lên tờ</button></td></tr>');
    h += psec('Các view trên tờ (' + sh.views.length + ')', sh.views.map((v, n) => '<tr><td class="pl">' + (n + 1) + '. ' + esc(shVpName(v.view)) + (S.vpSel === v.id ? ' ◀' : '') + '</td><td class="pv"><select data-vps="' + v.id + '.scale">' + [20, 50, 75, 100, 150, 200, 500].concat([20, 50, 75, 100, 150, 200, 500].includes(v.scale) ? [] : [v.scale]).map((x) => '<option value="' + x + '"' + (x === v.scale ? ' selected' : '') + '>1 : ' + x + '</option>').join('') + '</select> <button class="btn" data-shact="rmvp:' + v.id + '" title="Gỡ khỏi tờ">✕</button></td></tr>').join('') || '<tr><td colspan="2" class="bnote">Chưa có view nào. Kéo view trên tờ để di chuyển; Delete để gỡ view đang chọn.</td></tr>');
    h += psec('Xuất', '<tr><td colspan="2"><button class="btn" data-shact="print" style="width:100%">In / Lưu PDF</button></td></tr><tr><td><button class="btn" data-shact="svg" style="width:100%">SVG</button></td><td><button class="btn" data-shact="png" style="width:100%">PNG</button></td></tr><tr><td colspan="2"><button class="btn" data-shact="delsheet" style="width:100%">Xóa tờ bản vẽ</button></td></tr>');
    props.innerHTML = h;
  }
  function exportSheet(kind) {
    const sh = curSheet(); if (!sh) return; const svg = DR.sheetToSvg(doc, sh), [W, H] = doc.sheetSize(sh), name = (sh.number + ' ' + sh.name).replace(/[^\p{L}\p{N} ._-]/gu, '');
    if (kind === 'svg') { download(name + '.svg', new Blob([svg], { type: 'image/svg+xml' })); return; }
    if (kind === 'png') {
      const dpi = Math.max(W, H) > 700 ? 100 : 150, cw = Math.round(W / 25.4 * dpi), ch = Math.round(H / 25.4 * dpi), im = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      im.onload = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(im, 0, 0, cw, ch); URL.revokeObjectURL(url); c.toBlob((b) => b && download(name + '.png', b), 'image/png'); };
      im.onerror = () => toast('Không dựng được ảnh PNG, hãy xuất SVG.', 'err'); im.src = url; return;
    }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f); const d = f.contentDocument; d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(name) + '</title><style>@page{size:' + W + 'mm ' + H + 'mm;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>' + svg + '<\/body><\/html>'); d.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (x) { toast('Không mở được hộp thoại in, hãy xuất SVG.', 'err'); } setTimeout(() => f.remove(), 3000); }, 300);
  }
  function addViewportUI() {
    const sh = curSheet(), sel = $('#shView'); if (!sh || !sel) return; const key = sel.value, r = DR.sceneForView(doc, key); if (!r) return toast('View không còn tồn tại.', 'err');
    const q = DR.toSvgGroup(r.scene, r.scale), [W, H] = doc.sheetSize(sh), boxes = DR.sheetSvg(doc, sh, { clean: true }).boxes, w = Math.max(q.w, 40), h = q.h + 13; let pos = null;
    for (let y = 14; y + h <= H - 12 && !pos; y += 5) for (let x = 24; x + w <= W - 12 && !pos; x += 5) { if (!boxes.some((b) => x < b.x + b.w + 4 && x + w + 4 > b.x && y < b.y + b.h + 4 && y + h + 4 > b.y) && !(x + w > W - 10 - 184 && y + h > H - 10 - 60)) pos = [x, y]; }
    if (!pos) { pos = [25, 15]; toast('Tờ không còn chỗ trống, view đặt chồng lên — hãy kéo view hoặc đổi tỷ lệ / khổ giấy.', 'err'); }
    let vp; commit(() => { vp = doc.addViewport(sh.id, key, pos[0], pos[1], r.scale); }); S.vpSel = vp.id; renderAll(); vecRender(false);
  }
  function shAct(a) {
    const sh = curSheet(); if (!sh) return;
    if (a === 'addview') return addViewportUI(); if (a === 'print' || a === 'svg' || a === 'png') return exportSheet(a);
    if (a === 'delsheet') { const id = sh.id; commit(() => doc.removeSheet(id)); setView('plan'); return; }
    if (a.startsWith('rmvp:')) { const id = +a.slice(5); if (S.vpSel === id) S.vpSel = null; commit(() => doc.removeViewport(sh.id, id)); }
  }
  function renderProps() {
    syncDefs();
    if (isSheet()) { renderSheetProps(); return; }
    if (isSch()) { const sc = curSch(); $('#props').innerHTML = sc ? etype('Bảng thống kê', 'area', sc.name) + psec('Thông tin', prow('Loại', esc(doc.constructor.SCHED_NAME ? sc.cat : sc.cat), 'ro') + prow('Tên', '<input type="text" data-schname value="' + esc(sc.name) + '">')) : ''; return; }
    let h = '';
    const gx = S.tool === 'select' && S.gsel ? doc.grid(S.gsel) : null, gtype = (n) => '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS.axis + '</svg></div><div class="psel"><div class="pk">Lưới trục</div><b>' + n + '</b></div></div>';
    const dx2 = S.tool === 'select' && S.dsel ? doc.dim(S.dsel) : null, dtype = (n) => '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS.dim + '</svg></div><div class="psel"><div class="pk">Kích thước</div><b>' + n + '</b></div></div>';
    if (S.tool === 'mgroup') {
      h += etype('Nhóm mô hình', 'group', 'Đang tạo') + psec('Đã chọn', prow('Số đối tượng', String((S.gp || []).length), 'ro')) + '<p class="hintp">Bấm từng đối tượng (tường, cửa, cấu kiện, sàn…) trong Mặt bằng để thêm/bỏ. Enter hoặc nút dưới để tạo nhóm.</p><div style="padding:6px 10px"><button class="btn" data-gact="make">Tạo nhóm</button></div>';
    } else if (S.tool === 'select' && S.mgs && doc.mgroup(S.mgs) && !S.esel && !S.sel.length && !gx && !dx2) {
      const g = doc.mgroup(S.mgs), mem = g.members.filter(memberOk), cnt = {}; for (const k of mem) cnt[k[0]] = (cnt[k[0]] || 0) + 1;
      const NM = { w: 'Tường', o: 'Cửa', f: 'Sàn/Trần/Mái', c: 'Cột', t: 'Cầu thang', r: 'Lan can', m: 'Phòng', k: 'Cấu kiện', l: 'Đường mô hình', x: 'Chữ 3D', v: 'Vách kính', g: 'Giếng', n: 'Ghi chú', a: 'Diện tích', u: 'Nền', p: 'Mặt phẳng TC', q: 'Đường phân chia', s: 'Mặt cắt' };
      h += etype('Nhóm mô hình', 'group', esc(g.name)) + psec('Thông tin', prow('Tên', '<input type="text" data-gname value="' + esc(g.name) + '">') + prow('Số đối tượng', String(mem.length), 'ro') + Object.keys(cnt).map((c) => prow(NM[c] || c, String(cnt[c]), 'ro')).join(''))
        + psec('Di chuyển / Sao chép', prow('Δ X (mm)', '<input type="number" data-gd="gdx" step="100" value="' + S.gdx + '">') + prow('Δ Y (mm)', '<input type="number" data-gd="gdy" step="100" value="' + S.gdy + '">')) + '<div style="padding:6px 10px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-gact="move">Di chuyển</button><button class="btn" data-gact="copy">Sao chép</button><button class="btn" data-gact="ungroup">Tách nhóm</button><button class="btn" data-gact="del">Xóa cả nhóm</button></div><p class="hintp">Alt+bấm vào một thành viên để chọn cả nhóm.</p>';
    } else if (S.tool === 'dim') {
      h += dtype(S.dkind === 'linear' ? 'Tuyến tính' : 'Thẳng hàng') + psec('Đang đặt', prow('Loại', S.dkind === 'linear' ? 'Tuyến tính (ngang / dọc)' : 'Thẳng hàng', 'ro') + prow('Đã chọn', (S.dr ? S.dr.refs.length : 0) + ' / 2 cạnh', 'ro') + prow('Số kích thước', doc.dims.length, 'ro')) + '<p class="hintp">Chỉ đặt trong Mặt bằng. Tham chiếu là mặt tường, đầu tường hoặc lưới trục. Số đo tự cập nhật khi tường hoặc lưới trục dời.</p>';
    } else if (dx2) {
      const gm = doc.dimGeom(dx2);
      h += dtype(dx2.kind === 'linear' ? 'Tuyến tính' : 'Thẳng hàng') + psec('Kích thước', prow('Loại', dx2.kind === 'linear' ? 'Tuyến tính' : 'Thẳng hàng', 'ro') + prow('Giá trị (mm)', gm ? Math.round(gm.value) : '—', 'ro') + prow('Tham chiếu', dx2.refs.map((r) => (r.t === 'g' ? 'Lưới ' + esc((doc.grid(r.id) || {}).name || '?') : 'Tường ' + r.id)).join(' ↔ '), 'ro'));
    } else if (S.tool === 'level') {
      h += '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS.level + '</svg></div><div class="psel"><div class="pk">Cao độ tầng</div><b>Đang đặt</b></div></div>' + psec('Đang đặt', prow('Tên tiếp theo', esc(doc.nextLevelName()), 'ro') + prow('Số tầng hiện có', doc.levels.length, 'ro')) + '<p class="hintp">Chuyển sang Mặt đứng, rê chuột tới độ cao cần có rồi bấm. Tầng mới tự đặt tên Tầng 2, 3, 4… Chọn đường cao độ để đổi tên / cao độ; Delete để xóa.</p>';
    } else if (S.tool === 'select' && S.lsel && doc.levels.some((l) => l.id === S.lsel)) {
      const l = doc.level(S.lsel);
      h += '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS.level + '</svg></div><div class="psel"><div class="pk">Cao độ tầng</div><b>' + esc(l.name) + '</b></div></div>' + psec('Nhận dạng', prow('Tên', '<input type="text" data-lp="name" value="' + esc(l.name) + '">') + prow('Cao độ (mm)', '<input type="number" data-lp="elev" step="50" value="' + l.elev + '">') + prow('Số đối tượng dùng tầng này', doc.levelUsed(l.id), 'ro') + prow('Tầng công trình (Building story)', '<input type="checkbox" data-lp="story"' + (l.story !== false ? ' checked' : '') + '>') + prow('Ghi chú', '<input type="text" data-lp="comments" value="' + esc(l.comments || '') + '">') + prow('Chiều cao đến tầng kế (mm)', (() => { const i = doc.levels.indexOf(l), n = doc.levels[i + 1]; return n ? n.elev - l.elev : '—'; })(), 'ro')) + '<p class="hintp">Tường tham chiếu tầng này theo Tầng chân / Tầng đỉnh sẽ đi theo khi đổi cao độ. Xóa chỉ được khi không còn tường nào dùng.</p>';
    } else if (S.tool === 'door' || S.tool === 'window') {
      const k = S.tool, d = S.odef[k], inp = (f, v) => '<input type="number" data-od="' + k + '.' + f + '" step="50" min="1" value="' + v + '">';
      h += etype(k === 'door' ? 'Cửa đi' : 'Cửa sổ', k, 'Đang đặt') + psec('Đang đặt', tyRows(k, S.otype[k]) + prow('Cao độ ngưỡng (mm)', inp('sill', d.sill)) + prow('Bản lề', (S.ohand || 1) < 0 ? 'Bên phải' : 'Bên trái', 'ro')) + '<p class="hintp">Rê chuột vào tường: ký hiệu <b style="color:#6ee7a0">xanh</b> là đặt được, <b style="color:#ff6b6b">đỏ</b> là không đủ chỗ. Cửa đi mở về phía chuột đang nằm. Space đổi bên bản lề. Đặt xong, chọn cửa để sửa vị trí và kích thước.</p>';
    } else if (S.tool === 'face' || S.tool === 'dormer') {
      h += etype(S.tool === 'dormer' ? 'Lỗ mái' : 'Lỗ theo mặt', 'shaft', 'Đang vẽ') + psec('Đang vẽ', prow('Bước', S.fhp ? 'Chọn góc đối diện' : 'Chọn góc thứ nhất (trên ' + (S.tool === 'dormer' ? 'mái' : 'sàn/trần/mái') + ')', 'ro')) + '<p class="hintp">Lỗ chỉ cắt đúng tấm được chọn (không cắt các sàn khác).' + (S.tool === 'dormer' ? ' Mái dốc: chỉ cắt lỗ trên mái, chưa dựng thành/mái che phụ.' : '') + '</p>';
    } else if (S.tool === 'joingeo' || S.tool === 'unjoingeo' || S.tool === 'jswitch') {
      const T3 = { joingeo: ['Nối hình học', 'Bấm phần tử thứ nhất (được ưu tiên phần thể tích chung), rồi phần tử thứ hai (bị cắt). Hai phần tử phải chồng hoặc chạm nhau. Nét bên trong chỗ nối sẽ biến mất ở mặt bằng, mặt đứng, mặt cắt và 3D.'], unjoingeo: ['Hủy nối', 'Bấm một phần tử đã nối: nếu nối với một phần tử khác thì hủy ngay, nếu nối với nhiều thì bấm thêm phần tử cần hủy.'], jswitch: ['Đổi thứ tự nối', 'Bấm hai phần tử đã nối với nhau để đổi bên được ưu tiên.'] }[S.tool];
      h += etype(T3[0], 'join', S.jp ? 'Đã chọn ' + jname(S.jp) : 'Chọn phần tử') + '<p class="hintp">' + T3[1] + '</p>';
    } else if (S.tool === 'cgrid' || S.tool === 'cmull') {
      h += etype('Hệ vách kính', 'curtain', S.tool === 'cgrid' ? 'Lưới vách' : 'Nẹp đứng') + '<p class="hintp">' + (S.tool === 'cgrid' ? 'Bấm lên vách kính trong Mặt bằng để thêm một nẹp đứng tại vị trí đó.' : 'Bấm gần một nẹp đứng để bỏ/khôi phục nẹp đó.') + ' Lưới ngang thêm trong thuộc tính của vách.</p>';
    } else if (S.tool === 'shaft') {
      h += etype('Giếng', 'shaft', 'Đang vẽ') + psec('Đang vẽ', prow('Mức đáy', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">Bấm 2 điểm đối diện của hình chữ nhật giếng; giếng sẽ cắt sàn của tầng hiện tại. Đổi mức đỉnh trong thuộc tính để cắt qua nhiều tầng.</p>';
    } else if (S.tool === 'curtain') {
      h += etype('Hệ vách kính', 'curtain', 'Đang vẽ') + psec('Đang vẽ', prow('Tầng', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">Bấm 2 điểm để vẽ vách kính (cao 3000, bước lưới 1500×1000; sửa trong thuộc tính).</p>';
    } else if (S.tool === 'comp') {
      h += etype('Cấu kiện', 'component', 'Đang đặt') + psec('Đang đặt', prow('Loại', '<select data-cmp="kind">' + Object.keys(MD.COMP_LIB).map((k) => '<option value="' + k + '"' + (S.cmp.kind === k ? ' selected' : '') + '>' + esc(MD.COMP_LIB[k].name) + '</option>').join('') + '</select>') + prow('Xoay (độ)', '<input type="number" data-cmp="rot" step="15" value="' + S.cmp.rot + '">') + prow('Tầng', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">Bấm để đặt. Có thể đổi kích thước ở thuộc tính sau khi đặt. Esc để kết thúc.</p>';
    } else if (S.tool === 't3d') {
      h += etype('Chữ 3D', 'text3d', 'Đang đặt') + psec('Đang đặt', prow('Chữ', '<input type="text" data-t3="text" value="' + esc(S.t3.text) + '">') + prow('Cao chữ (mm)', '<input type="number" data-t3="size" step="50" value="' + S.t3.size + '">') + prow('Dày (mm)', '<input type="number" data-t3="thick" step="10" value="' + S.t3.thick + '">')) + '<p class="hintp">Bấm để đặt chữ nổi 3D (điểm bấm là đầu dòng chữ).</p>';
    } else if (S.tool === 'mline' || S.tool === 'ref') {
      h += etype(S.tool === 'ref' ? 'Mặt phẳng tham chiếu' : 'Đường mô hình', S.tool === 'ref' ? 'axis' : 'mline', 'Đang vẽ') + psec('Đang vẽ', prow('Tầng', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">' + (S.tool === 'ref' ? 'Bấm 2 điểm vẽ đường tham chiếu (dùng để căn dựng hình).' : 'Bấm các điểm liên tiếp để vẽ đường mô hình (nét 3D). Esc để kết thúc.') + '</p>';
    } else if (S.tool === 'array') {
      const A = S.arr, inp = (f, v, st) => '<input type="number" data-ar="' + f + '" step="' + (st || 10) + '" value="' + v + '">';
      h += etype('Mảng', 'copy', 'Sao chép hàng loạt') + psec('Kiểu', prow('Dạng', '<select data-ar="mode"><option value="lin"' + (A.mode === 'lin' ? ' selected' : '') + '>Tuyến tính</option><option value="rad"' + (A.mode === 'rad' ? ' selected' : '') + '>Xoay quanh tâm</option></select>') + prow('Tổng số (kể cả gốc)', inp('n', A.n, 1)))
        + (A.mode === 'lin' ? psec('Bước (mm)', prow('Theo X', inp('dx', A.dx)) + prow('Theo Y', inp('dy', A.dy))) : psec('Xoay', prow('Góc mỗi bước (độ)', inp('ang', A.ang, 5)) + prow('Tâm X (mm)', inp('cx', A.cx)) + prow('Tâm Y (mm)', inp('cy', A.cy)))) + '<div class="vvrow" style="padding:8px"><button class="btn" data-arapply="1">Áp dụng cho đối tượng đang chọn</button></div><p class="hintp">Chọn tường hoặc đối tượng trước, rồi bấm Áp dụng. Với xoay, tường/cửa được sao chép kèm theo.</p>';
    } else if (['mtype', 'trimm', 'splitg', 'measure', 'mirpick', 'mirdraw'].includes(S.tool)) {
      const HT2 = { mtype: 'Bấm đối tượng nguồn, rồi bấm các đối tượng cùng loại cần đổi sang cùng kiểu (tường đổi nhóm/kiểu; cửa, cột... chép thông số kiểu). Vị trí giữ nguyên.', trimm: 'Bấm tường biên một lần, rồi bấm nhiều tường: mỗi tường được cắt hoặc kéo dài tới đường tim của tường biên, giữ phần phía điểm bấm.', splitg: 'Bấm lên tường tại điểm cần tách; hai đầu tường lùi ra mỗi bên nửa khe.', measure: 'Bấm hai điểm (có bắt điểm) để đo khoảng cách, ΔX, ΔY và góc.', mirpick: 'Tường đã chọn được đối xứng qua tim của tường bạn bấm.', mirdraw: 'Tường đã chọn được đối xứng qua đường thẳng đi qua hai điểm bạn bấm.' };
      h += etype('Sửa đổi', 'trim', { mtype: 'Khớp kiểu', trimm: 'Cắt nhiều', splitg: 'Tách có khe', measure: 'Đo khoảng cách', mirpick: 'Đối xứng — chọn trục', mirdraw: 'Đối xứng — vẽ trục' }[S.tool]) + (S.tool === 'splitg' ? psec('Tách có khe', prow('Khe hở (mm)', '<input type="number" data-sgap="1" step="10" value="' + S.sgap + '">')) : '') + ((S.tool === 'mirpick' || S.tool === 'mirdraw') ? psec('Đối xứng', prow('Giữ bản gốc (sao chép)', '<input type="checkbox" data-mircopy="1"' + (S.mirCopy !== false ? ' checked' : '') + '>')) : '') + '<p class="hintp">' + HT2[S.tool] + ' Esc để kết thúc.</p>';
    } else if (S.tool === 'align' || S.tool === 'offset' || S.tool === 'split' || S.tool === 'trim') {
      const HT = { align: 'Bấm đường tham chiếu (mặt tường, tim tường, lưới trục, mặt phẳng tham chiếu, cạnh sàn, cạnh/tim cột), rồi bấm đường cần dời cho trùng với nó. Hai đường phải song song. Tab: đổi sang đường kế tiếp; Căn nhiều: giữ nguyên đường tham chiếu.', offset: 'Bấm vào một tường (về phía cần tạo bản sao). Khoảng cách theo ô bên dưới.', split: 'Bấm lên tường tại vị trí cần tách thành hai tường (không tách trong cửa).', trim: 'Bấm tường thứ nhất, rồi tường thứ hai: cả hai kéo/cắt tới điểm giao tim (đầu mút gần chỗ bấm được dời).' };
      h += etype('Sửa tường', 'trim', { align: 'Căn chỉnh', offset: 'Offset', split: 'Tách tường', trim: 'Cắt / nối góc' }[S.tool]) + (S.tool === 'offset' ? psec('Offset', prow('Khoảng cách (mm)', '<input type="number" data-offd="1" step="10" value="' + S.offd + '">')) : '') + '<p class="hintp">' + HT[S.tool] + ' Esc để kết thúc.</p>';
    } else if (NOTE_T[S.tool]) {
      const HINT = { ntext: 'Bấm để đặt chữ, sau đó sửa nội dung ở bảng thuộc tính.', ntag: 'Rê vào cửa, tường, cột, sàn, phòng... rồi bấm để đặt nhãn (đường dẫn tự vẽ).', nelev: 'Bấm điểm cần ghi cao độ (lấy theo mặt sàn dưới điểm đó).', ncoord: 'Bấm điểm cần ghi tọa độ.', nslope: 'Bấm lên mái dốc / cầu thang / dốc để ghi độ dốc.', nrad: 'Bấm tâm rồi bấm điểm trên đường tròn.', ndia: 'Bấm tâm rồi bấm điểm trên đường tròn.', nang: 'Bấm đỉnh góc, rồi điểm trên cạnh thứ nhất, rồi cạnh thứ hai.', narc: 'Bấm tâm, điểm đầu cung, điểm cuối cung.' };
      h += etype('Chú thích', 'textn', 'Đang đặt') + psec('Đang đặt', prow('Tầng', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">' + HINT[S.tool] + ' Esc để kết thúc.</p>';
    } else if (S.tool === 'room' || S.tool === 'area' || S.tool === 'sep') {
      h += etype(S.tool === 'room' ? 'Phòng' : S.tool === 'area' ? 'Diện tích' : 'Đường phân chia phòng', S.tool === 'room' ? 'room' : S.tool === 'area' ? 'area' : 'mline', 'Đang đặt') + psec('Đang đặt', prow('Tầng', esc(doc.level(S.planLevel).name), 'ro')) + '<p class="hintp">' + (S.tool === 'sep' ? 'Bấm 2 điểm để vẽ đường chia không gian (dùng khi phòng không có tường bao kín).' : 'Rê chuột vào vùng kín giữa các tường (hiện khung xem trước) rồi bấm để tạo. ' + (S.tool === 'room' ? 'Phòng thụt vào mép tường và tự cập nhật khi tường đổi.' : 'Diện tích tính đến tim tường.')) + '</p>';
    } else if (S.tool === 'railing') {
      const rd = S.rdef, inp = (f, v) => '<input type="number" data-rd="' + f + '" step="10" min="1" value="' + v + '">';
      h += etype('Lan can', 'railing', 'Đang vẽ') + psec('Đang vẽ', prow('Tầng', esc(doc.level(S.planLevel).name), 'ro') + prow('Chiều cao (mm)', inp('h', rd.h)) + prow('Độ dày (mm)', inp('t', rd.t))) + '<p class="hintp">Bấm từng điểm để nối các đoạn lan can liên tiếp; Esc để kết thúc.</p>';
    } else if (S.tool === 'stair') {
      const sd = S.sdef, inp = (f, v) => '<input type="number" data-sd="' + f + '" step="10" min="1" value="' + v + '">';
      h += etype('Cầu thang', 'stair', 'Đang vẽ') + psec('Đang vẽ', prow('Tầng chân', esc(doc.level(S.planLevel).name), 'ro') + prow('Kiểu', '<select data-sd="form">' + [['straight', 'Thẳng'], ['L', 'Chữ L'], ['U', 'Chữ U'], ['ramp', 'Dốc (ramp)']].map(([v, l]) => '<option value="' + v + '"' + (sd.form === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>') + prow('Rẽ về', '<select data-sd="flip"><option value="0"' + (sd.flip ? '' : ' selected') + '>Bên trái</option><option value="1"' + (sd.flip ? ' selected' : '') + '>Bên phải</option></select>') + prow('Rộng vế thang (mm)', inp('w', sd.w)) + prow('Chiều cao bậc (mm)', inp('riser', sd.riser)) + prow('Chiều cao tự do (mm)', inp('h', sd.h))) + '<p class="hintp">Bấm điểm chân thang rồi điểm cuối vế (hướng đi lên). Sau khi đặt, chọn thang để nối với tầng đỉnh.</p>';
    } else if (S.tool === 'column') {
      const c = S.cdef, inp = (f, v, dis) => '<input type="number" data-cd="' + f + '" step="50" min="1" value="' + v + '"' + (dis ? ' disabled' : '') + '>';
      h += etype('Cột', 'column', 'Đang đặt') + psec('Đang đặt', tyRows('column', S.ctype) + prow('Chiều cao (mm)', inp('h', c.h))) + '<p class="hintp">Bấm để đặt cột tại điểm bắt. Cột đặt trên tầng của mặt bằng đang xem (hoặc Tầng 1 khi đặt từ 3D).</p>';
    } else if (S.tool === 'floor') {
      h += etype(S.fsub === 'ceiling' ? 'Trần' : S.fsub === 'roof' ? 'Mái' : 'Sàn', S.fsub === 'ceiling' ? 'ceiling' : S.fsub === 'roof' ? 'roof' : 'floor', 'Đang vẽ') + psec('Đang vẽ', prow('Dạng', S.fshape === 'rect' ? 'Chữ nhật' : 'Đa giác', 'ro') + prow('Tầng', esc(doc.level(S.planLevel).name), 'ro') + tyRows('floor', S.ftype) + prow('Lệch mặt sàn (mm)', '<input type="number" data-fd="off" step="10" value="' + S.fdef.off + '">')) + '<p class="hintp">Sàn nằm dưới mặt tầng (mặt trên sàn = cao độ tầng + lệch). Có thể chọn các tường tạo vòng kín rồi bấm <b>Từ tường</b> ở thẻ Chỉnh sửa.</p>';
    } else if (S.tool === 'select' && S.esel && elemOf(S.esel)) {
      const k = S.esel[0], E = elemOf(S.esel), lvl = doc.levels.map((l) => [l.id, l.name + ' (' + l.elev + ' mm)']), ps = (f, opts, val) => '<select data-ep="' + f + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
      const pn = (f, v, step) => '<input type="number" data-ep="' + f + '" step="' + (step || 10) + '" value="' + (Math.round(v * 100) / 100) + '">', pt = (f, v) => '<input type="text" data-ep="' + f + '" value="' + esc(v) + '">', pc = (f, v) => '<input type="color" data-ep="' + f + '" value="' + v + '">';
      if (k === 's') {
        h += etype('Mặt cắt', 'elev', E.name) + psec('Nhận dạng', prow('Tên view', pt('name', E.name))) + psec('Phạm vi', prow('Chiều dài (mm)', f2(MD.dist(E.a, E.b)), 'ro') + prow('Độ sâu nhìn (mm)', pn('depth', E.depth, 500)) + prow('Hướng nhìn', ps('flip', [[0, 'Về phía trái đường cắt'], [1, 'Về phía phải đường cắt']], E.flip ? 1 : 0))) + '<div class="vvrow" style="padding:8px"><button class="btn" data-secopen="' + E.id + '">Mở view mặt cắt</button></div>';
      } else if (k === 'u') {
        h += etype(E.kind === 'img' ? 'Hình ảnh' : 'Liên kết CAD', E.kind === 'img' ? 'image' : 'mline', E.name) + psec('Ràng buộc', prow('Tên', pt('name', E.name)) + prow('Tầng', ps('base', lvl, E.base)) + prow('Gốc X (mm)', pn('px', E.p[0], 1)) + prow('Gốc Y (mm)', pn('py', E.p[1], 1)))
          + psec('Hiển thị', (E.kind === 'img' ? prow('Rộng (mm)', pn('w', E.w, 100)) + prow('Cao (mm)', pn('h', E.h, 100)) : prow('Số đường', String(E.lines.length), 'ro')) + prow('Độ mờ (0-1)', pn('opacity', E.opacity, 0.05))) + '<p class="hintp">' + (E.kind === 'img' ? 'Chỉnh Rộng/Cao để đúng tỷ lệ với bản vẽ (ví dụ đo một kích thước đã biết).' : 'DXF đọc theo đơn vị mm; dịch chuyển bằng Gốc X/Y.') + '</p>';
      } else if (k === 'g') {
        h += etype('Giếng', 'shaft', E.name) + psec('Ràng buộc', prow('Tên', pt('name', E.name)) + prow('Mức đáy', ps('base', lvl, E.base)) + prow('Mức đỉnh', ps('top', lvl, E.top)) + prow('Diện tích (m²)', f2(Math.abs(MD.shoelace(E.pts)) / 1e6), 'ro')) + '<p class="hintp">Giếng cắt lỗ qua mọi sàn có cao độ nằm giữa mức đáy và mức đỉnh.</p>';
      } else if (k === 'v') {
        h += etype('Hệ vách kính', 'curtain', 'Vách kính ' + E.id) + psec('Ràng buộc', prow('Tầng', ps('base', lvl, E.base)) + prow('Lệch cao (mm)', pn('baseOff', E.baseOff)) + prow('Cao (mm)', pn('h', E.h, 100)) + prow('Dài (mm)', f2(MD.dist(E.a, E.b)), 'ro'))
          + psec('Lưới & nẹp', prow('Bước ngang (mm)', pn('spU', E.spU, 50)) + prow('Bước đứng (mm)', pn('spV', E.spV, 50)) + prow('Số nẹp đứng', String(doc.curtainGrid(E).us.length - (E.rm || []).length), 'ro') + prow('Thêm lưới ngang (mm)', '<input type="number" data-cgv="1" step="100" placeholder="cao độ từ chân">') + prow('Lưới', '<button class="btn" data-cgreset="1">Đặt lại lưới</button>', 'ro') + prow('Có nẹp', ps('mull', [[1, 'Có'], [0, 'Không']], E.mull ? 1 : 0)) + prow('Rộng nẹp (mm)', pn('mw', E.mw, 5)) + prow('Sâu nẹp (mm)', pn('md', E.md, 10)))
          + psec('Vật liệu', prow('Màu kính', pc('color', E.color)) + prow('Độ trong (0-1)', pn('glaze', E.glaze, 0.05)) + prow('Màu nẹp', pc('mcolor', E.mcolor)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else if (k === 'k') {
        const L = MD.COMP_LIB[E.kind] || { name: E.kind };
        h += etype('Cấu kiện', 'component', L.name + ' ' + E.id) + psec('Ràng buộc', prow('Tầng', ps('base', lvl, E.base)) + prow('Lệch cao (mm)', pn('baseOff', E.baseOff)) + prow('Xoay (độ)', pn('rot', E.rot, 15)) + prow('Vị trí X (mm)', pn('px', E.p[0], 1)) + prow('Vị trí Y (mm)', pn('py', E.p[1], 1)))
          + psec('Kích thước', prow('Rộng (mm)', pn('w', E.w, 50)) + prow('Sâu (mm)', pn('d', E.d, 50)) + prow('Cao (mm)', pn('h', E.h, 50))) + psec('Nhận dạng', prow('Loại', esc(L.name), 'ro') + prow('Màu', pc('color', E.color)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else if (k === 'l') {
        h += etype('Đường mô hình', 'mline', 'Đường ' + E.id) + psec('Thông tin', prow('Tầng', ps('base', lvl, E.base)) + prow('Cao độ lệch (mm)', pn('off', E.off, 50)) + prow('Dài (mm)', f2(MD.dist(E.a, E.b)), 'ro') + prow('Màu', pc('color', E.color)));
      } else if (k === 'p') {
        h += etype('Mặt phẳng tham chiếu', 'axis', E.name) + psec('Thông tin', prow('Tên', pt('name', E.name)) + prow('Dài (mm)', f2(MD.dist(E.a, E.b)), 'ro'));
      } else if (k === 'x') {
        h += etype('Chữ 3D', 'text3d', E.text) + psec('Nội dung', prow('Chữ', pt('text', E.text)) + prow('Cao chữ (mm)', pn('size', E.size, 50)) + prow('Dày (mm)', pn('thick', E.thick, 10)) + prow('Màu', pc('color', E.color))) + psec('Vị trí', prow('Tầng', ps('base', lvl, E.base)) + prow('Lệch cao (mm)', pn('baseOff', E.baseOff)) + prow('Xoay (độ)', pn('rot', E.rot, 15)) + prow('X (mm)', pn('px', E.p[0], 1)) + prow('Y (mm)', pn('py', E.p[1], 1)));
      } else if (k === 'n') {
        const NAMES = { text: 'Chữ', tag: 'Nhãn', elev: 'Cao độ điểm', coord: 'Tọa độ điểm', slope: 'Độ dốc điểm', rad: 'Bán kính', dia: 'Đường kính', ang: 'Góc', arc: 'Chiều dài cung' };
        h += etype(NAMES[E.kind], E.kind === 'text' ? 'textn' : E.kind === 'tag' ? 'tag' : 'dim', NAMES[E.kind] + ' ' + E.id) + psec('Nội dung', (E.kind === 'text' ? prow('Chữ', '<input type="text" data-ep="text" value="' + esc(E.text) + '">') : E.kind === 'tag' ? prow('Gắn với', E.target, 'ro') + prow('Chữ tùy chỉnh', '<input type="text" data-ep="text" placeholder="(tự động)" value="' + esc(E.text) + '">') : prow('Giá trị (tự tính)', esc(doc.noteText(E)), 'ro')) + prow('Tầng', ps('base', lvl, E.base)));
      } else if (k === 'q') {
        h += etype('Đường phân chia phòng', 'mline', 'Phân chia ' + E.id) + psec('Thông tin', prow('Tầng', esc(doc.level(E.base).name), 'ro') + prow('Chiều dài (mm)', f2(MD.dist(E.a, E.b)), 'ro')) + '<p class="hintp">Đường này chia không gian khi tự nhận biên phòng. Nhấn Delete để xóa.</p>';
      } else if (k === 'm') {
        h += etype('Phòng', 'room', E.name + ' ' + E.num) + psec('Nhận dạng', prow('Tên', pt('name', E.name)) + prow('Số', pt('num', E.num)) + prow('Công năng', pt('fn', E.fn)) + prow('Bộ phận', pt('dept', E.dept)) + prow('Hoàn thiện', pt('finish', E.finish)) + prow('Dấu (Mark)', pt('mark', E.mark)) + prow('Màu', pc('color', E.color)))
          + psec('Ràng buộc', prow('Tầng', ps('base', lvl, E.base)) + prow('Cao giới hạn (mm)', pn('h', E.h, 50)) + prow('Hiện nhãn', '<input type="checkbox" data-ep="tag"' + (E.tag ? ' checked' : '') + '>'))
          + psec('Kích thước (tự tính)', prow('Diện tích', f2(doc.polyArea(E.pts) / 1e6) + ' m²', 'ro') + prow('Chu vi', fmtM(doc.polyPerim(E.pts)), 'ro') + prow('Thể tích', f2(doc.polyArea(E.pts) * E.h / 1e9) + ' m³', 'ro') + prow('Cập nhật theo tường', E.seed ? 'Có' : 'Không (vẽ tay)', 'ro'));
      } else if (k === 'a') {
        h += etype('Diện tích', 'area', (E.name || 'Diện tích') + ' ' + E.id) + psec('Nhận dạng', prow('Tên', pt('name', E.name)) + prow('Sơ đồ', ps('scheme', [['Diện tích thô', 'Diện tích thô (Gross)'], ['Diện tích sử dụng', 'Diện tích sử dụng (Net)'], ['Diện tích thuê', 'Diện tích cho thuê']], E.scheme)) + prow('Dấu (Mark)', pt('mark', E.mark)))
          + psec('Ràng buộc', prow('Tầng', ps('base', lvl, E.base)) + prow('Hiện nhãn', '<input type="checkbox" data-ep="tag"' + (E.tag ? ' checked' : '') + '>')) + psec('Kích thước (tự tính)', prow('Diện tích', f2(doc.polyArea(E.pts) / 1e6) + ' m²', 'ro') + prow('Chu vi', fmtM(doc.polyPerim(E.pts)), 'ro'));
      } else if (k === 'r') {
        h += etype('Lan can', 'railing', 'Lan can ' + E.id) + psec('Ràng buộc', prow('Tầng chân', ps('base', lvl, E.base)) + prow('Lệch chân (mm)', pn('baseOff', E.baseOff)))
          + psec('Kích thước', prow('Chiều cao (mm)', pn('h', E.h, 50)) + prow('Độ dày (mm)', pn('t', E.t, 5)) + prow('Chiều dài (mm)', f2(MD.dist(E.a, E.b)), 'ro')) + psec('Nhận dạng', prow('Màu', pc('color', E.color)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else if (k === 't') {
        const g = doc.stairGeom(E);
        h += etype(E.form === 'ramp' ? 'Dốc' : 'Cầu thang', 'stair', (E.form === 'ramp' ? 'Dốc ' : 'Cầu thang ') + E.id) + psec('Kiểu', prow('Kiểu thang', ps('form', [['straight', 'Thẳng'], ['L', 'Chữ L'], ['U', 'Chữ U'], ['ramp', 'Dốc (ramp)']], E.form || 'straight')) + prow('Rẽ về', ps('flip', [[0, 'Bên trái'], [1, 'Bên phải']], E.flip ? 1 : 0))) + psec('Ràng buộc', prow('Tầng chân', ps('base', lvl, E.base)) + prow('Lệch chân (mm)', pn('baseOff', E.baseOff)) + prow('Tầng đỉnh', ps('top', [['unc', 'Không nối (chiều cao tự do)']].concat(lvl), E.top)) + prow('Chiều cao tự do (mm)', '<input type="number" data-ep="h" step="50" value="' + E.h + '"' + (E.top !== 'unc' ? ' disabled' : '') + '>'))
          + psec('Kích thước', prow('Rộng vế thang (mm)', pn('w', E.w, 50)) + prow('Chiều cao bậc mục tiêu (mm)', pn('riser', E.riser, 5)) + prow('Số bậc (tự tính)', g.n, 'ro') + prow('Chiều cao bậc thực (mm)', f2(g.riser), 'ro') + prow('Bề rộng mặt bậc (mm)', f2(g.tread), 'ro') + prow('Chiều dài vế (mm)', f2(g.L), 'ro') + prow('Tổng chiều cao (mm)', f2(doc.stairRise(E)), 'ro')) + psec('Nhận dạng', prow('Màu', pc('color', E.color)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else if (k === 'f') {
        h += (E.sub === 'roof' ? psec('Dạng mái', prow('Kiểu mái', ps('form', [['flat', 'Phẳng'], ['shed', 'Một dốc'], ['gable', 'Hai dốc (chữ A)'], ['hip', 'Bốn dốc (chóp)']], E.form || 'flat')) + prow('Độ dốc (độ)', pn('slope', E.slope || 0, 1)) + prow('Hướng dốc (độ, 0 = +X)', pn('dir', E.dir || 0, 15))) : '') + etype(E.sub === 'ceiling' ? 'Trần' : E.sub === 'roof' ? 'Mái' : 'Sàn', E.sub === 'ceiling' ? 'ceiling' : E.sub === 'roof' ? 'roof' : 'floor', (E.sub === 'ceiling' ? 'Trần ' : E.sub === 'roof' ? 'Mái ' : 'Sàn ') + E.id) + psec('Ràng buộc', prow('Tầng', ps('base', lvl, E.base)) + prow('Lệch mặt sàn (mm)', pn('off', E.off))) + tyElem('floor', E) + psec('Kích thước', prow('Dày (mm) — theo Type', E.thick, 'ro') + prow('Diện tích', f2(doc.floorArea(E) / 1e6) + ' m²', 'ro') + prow('Số đỉnh', E.pts.length, 'ro')) + psec('Nhận dạng', prow('Màu', pc('color', E.color)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else if (k === 'c') {
        h += etype('Cột', 'column', 'Cột ' + E.id) + psec('Ràng buộc', prow('Tầng chân', ps('base', lvl, E.base)) + prow('Lệch chân (mm)', pn('baseOff', E.baseOff)) + prow('Tầng đỉnh', ps('top', [['unc', 'Không nối (chiều cao tự do)']].concat(lvl), E.top)) + prow('Chiều cao tự do (mm)', '<input type="number" data-ep="h" step="50" value="' + E.h + '"' + (E.top !== 'unc' ? ' disabled' : '') + '>') + prow('Lệch đỉnh (mm)', '<input type="number" data-ep="topOff" step="10" value="' + E.topOff + '"' + (E.top === 'unc' ? ' disabled' : '') + '>'))
          + psec('Kích thước', prow('Hình dạng — theo Type', E.shape === 'round' ? 'Tròn' : 'Chữ nhật', 'ro') + prow(E.shape === 'round' ? 'Đường kính (mm)' : 'Rộng (mm)', E.w, 'ro') + prow('Sâu (mm)', E.d, 'ro') + prow('Xoay (độ)', pn('rot', E.rot, 5)) + prow('Vị trí X (mm)', pn('px', E.p[0], 1)) + prow('Vị trí Y (mm)', pn('py', E.p[1], 1))) + psec('Nhận dạng', prow('Màu', pc('color', E.color)) + prow('Dấu (Mark)', pt('mark', E.mark)));
      } else {
        h += etype(E.kind === 'door' ? 'Cửa đi' : 'Cửa sổ', E.kind, (E.kind === 'door' ? 'Cửa đi ' : 'Cửa sổ ') + E.id) + psec('Ràng buộc', prow('Tường chủ', 'Tường ' + E.wall, 'ro') + prow('Vị trí dọc tường (mm)', pn('t', E.t, 10)) + prow('Cao độ ngưỡng (mm)', pn('sill', E.sill, 50))) + tyElem(E.kind, E) + psec('Kích thước (theo Type)', prow('Rộng (mm)', E.w, 'ro') + prow('Cao (mm)', E.h, 'ro'))
          + (E.kind === 'door' ? psec('Chiều mở', prow('Bản lề', ps('hand', [[1, 'Bên trái'], [-1, 'Bên phải']], E.hand)) + prow('Mở về phía', ps('swing', [[1, 'Phía trái tường'], [-1, 'Phía phải tường']], E.swing))) : '') + psec('Nhận dạng', prow('Dấu (Mark)', pt('mark', E.mark)));
      }
      if ('cf'.includes(k)) h += joinSec(S.esel);
      if (!'strmaqnklpxgvu'.includes(k)) h += extraSecs(E, k);
    } else if (S.tool === 'grid') {
      h += gtype('Lưới trục (đang đặt)') + psec('Nhận dạng', prow('Tên tiếp theo', esc(doc.nextGridName()), 'ro') + prow('Số lưới đã đặt', doc.grids.length, 'ro')) + '<p class="hintp">Tên tự tăng 1, 2, 3… hoặc A, B, C… Sau khi đặt, chọn lưới trục để đổi tên hoặc kéo điểm đầu / cuối.</p>';
    } else if (gx) {
      const pts = doc.gridPoints(gx), len = pts.reduce((a, q, i) => (i ? a + MD.dist(pts[i - 1], q) : 0), 0), ni = (k, v) => '<input type="number" data-gp="' + k + '" step="1" value="' + (Math.round(v * 100) / 100) + '">';
      h += gtype(esc(gx.name)) + psec('Nhận dạng', prow('Tên', '<input type="text" data-gp="name" value="' + esc(gx.name) + '">') + prow('Bong bóng ở đầu', '<input type="checkbox" data-gp="bubA"' + (gx.bub[0] ? ' checked' : '') + '>') + prow('Bong bóng ở cuối', '<input type="checkbox" data-gp="bubB"' + (gx.bub[1] ? ' checked' : '') + '>'))
        + psec('Kích thước', prow('Dạng', gx.kind === 'arc' ? 'Cung' : 'Đường thẳng', 'ro') + prow('Chiều dài', fmtM(len), 'ro') + prow('Điểm đầu X (mm)', ni('sx', gx.a[0])) + prow('Điểm đầu Y (mm)', ni('sy', gx.a[1])) + prow('Điểm cuối X (mm)', ni('ex', gx.b[0])) + prow('Điểm cuối Y (mm)', ni('ey', gx.b[1])));
    } else if (S.tool === 'wall') {
      const g = doc.group(S.cur);
      h += typeBar('curGrp', g.id) + psec('Ràng buộc', prow('Cao độ chân', esc(doc.levels[0].name) + ' (' + doc.levels[0].elev + ' mm)', 'ro') + prow('Chiều cao tường', g.heightMm + ' mm', 'ro') + prow('Đường định vị', 'Đường tim tường', 'ro')) + typeRows(g)
        + '<div class="pbtn"><button class="btn" id="addGrp">+ Nhóm mới</button><button class="btn ghost" id="delGrp">Xóa nhóm này</button></div><p class="hintp">Tên nhóm dạng "Tường 220" tự đổi số theo độ dày; tự gõ tên thì giữ nguyên. Mặc định khoá ngang/dọc, giữ Shift để vẽ tự do góc.</p>';
    } else if (S.sel.length) {
      const ws = S.sel.map((id) => doc.wall(id)), st = doc.stats(S.sel), gs = Array.from(new Set(ws.map((w) => w.grp))), one = ws.length === 1 ? ws[0] : null, g = gs.length === 1 ? doc.group(gs[0]) : null;
      const cm = (f) => { const v = ws.map(f); return v.every((x) => x === v[0]) ? v[0] : undefined; }; // giá trị chung, nhiều giá trị khác nhau → undefined
      const sel = (k, opts, val) => '<select data-p="' + k + '">' + (val === undefined ? '<option value="" selected>— nhiều giá trị —</option>' : '') + opts.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
      const num = (k, val, dis, step) => '<input type="number" data-p="' + k + '" step="' + (step || 10) + '"' + (dis ? ' disabled' : '') + (val === undefined ? ' placeholder="nhiều giá trị"' : ' value="' + (Math.round(val * 100) / 100) + '"') + '>';
      const txt = (k, val) => '<input type="text" data-p="' + k + '"' + (val === undefined ? ' placeholder="nhiều giá trị"' : ' value="' + esc(val) + '"') + '>';
      const chk = (k, val) => '<input type="checkbox" data-p="' + k + '"' + (val ? ' checked' : '') + '>';
      const lv = doc.levels.map((l) => [l.id, l.name + ' (' + l.elev + ' mm)']), top = cm((w) => w.top), anyUnc = ws.some((w) => w.top === 'unc'), anyLvl = ws.some((w) => w.top !== 'unc');
      const hOf = (w) => (w.h > 0 ? w.h : doc.group(w.grp).heightMm);
      h += typeBar('selGrp', g ? g.id : 0, gs.length > 1) + '<div class="pcount">Tường (' + S.sel.length + ')</div>';
      h += psec('Ràng buộc', prow('Đường định vị', sel('loc', Object.keys(MD.LOC).map((k) => [k, MD.LOC[k]]), cm((w) => w.loc)))
        + prow('Tầng chân', sel('base', lv, cm((w) => w.base))) + prow('Lệch chân (mm)', num('baseOff', cm((w) => w.baseOff)))
        + prow('Tầng đỉnh', sel('top', [['unc', 'Không nối (chiều cao tự do)']].concat(lv), top)) + prow('Chiều cao tự do (mm)', num('h', anyUnc ? cm(hOf) : cm((w) => doc.wallH(w)), !anyUnc, 50))
        + prow('Lệch đỉnh (mm)', num('topOff', cm((w) => w.topOff), !anyLvl)) + prow('Bao phòng', chk('room', cm((w) => w.room))));
      if (one) {
        const jsel = (end) => { const c = doc.cornerOther(one, end); return c ? '<select data-wj="' + end + '">' + [['mitre', 'Mitre (vát góc)'], ['butt', 'Butt (dừng ở mặt tường kia)'], ['thru', 'Xuyên (tường kia dừng ở mặt mình)'], ['square', 'Square off (vuông góc)'], ['none', 'Không nối']].map(([v, l]) => '<option value="' + v + '"' + (doc.wallJoinType(one.id, end) === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' : 'Đầu tự do'; };
        h += psec('Nối góc tường', prow('Điểm đầu', jsel('a')) + prow('Điểm cuối', jsel('b')));
        h += joinSec('w' + one.id);
      }
      h += psec('Kết cấu', prow('Kết cấu', chk('struct', cm((w) => w.struct))) + prow('Công năng kết cấu', ws.every((w) => w.struct) ? 'Chịu lực' : ws.some((w) => w.struct) ? 'nhiều giá trị' : 'Không chịu lực', 'ro'));
      h += psec('Kích thước', prow('Chiều dài', fmtM(st.lengthMm), 'ro') + prow('Diện tích mặt tường', f2(st.areaM2) + ' m²', 'ro') + prow('Thể tích', f2(st.volM3) + ' m³', 'ro')
        + (one ? prow('Điểm đầu X (mm)', num('sx', one.a[0], false, 1)) + prow('Điểm đầu Y (mm)', num('sy', one.a[1], false, 1)) + prow('Điểm cuối X (mm)', num('ex', one.b[0], false, 1)) + prow('Điểm cuối Y (mm)', num('ey', one.b[1], false, 1)) : ''));
      h += psec('Dữ liệu nhận dạng', prow('Ghi chú', txt('comments', cm((w) => w.comments))) + prow('Dấu (Mark)', txt('mark', cm((w) => w.mark))));
      h += psec('Giai đoạn', prow('Giai đoạn tạo', sel('phase', [['new', 'Xây mới'], ['exist', 'Hiện trạng']], cm((w) => w.phase))) + prow('Giai đoạn phá dỡ', sel('phaseDem', [['none', 'Không'], ['new', 'Xây mới'], ['exist', 'Hiện trạng']], cm((w) => w.phaseDem))));
      if (g) h += typeRows(g);
      if (one) h += '<p class="hintp">Kéo chấm <b style="color:#4da3ff">xanh</b> (điểm đầu) / <b style="color:#ffb04d">cam</b> (điểm cuối) trên tường để dời; tường nối chung điểm đó dời theo.</p>';
    } else {
      const st = doc.stats(), plan = S.view === 'plan', vk = vkey(), vp = doc.viewProp(vk), lvN = doc.level(S.planLevel).name;
      const vsel = (k, opts, val) => '<select data-vp="' + k + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
      const vchk = (k, val) => '<input type="checkbox" data-vp="' + k + '"' + (val ? ' checked' : '') + '>';
      h += '<div class="ptype"><div class="pico"><svg viewBox="0 0 24 24">' + ICONS[S.view === '3d' ? 'cube' : plan ? 'plan' : 'elev'] + '</svg></div><div class="psel"><div class="pk">Hướng nhìn</div><b>' + (plan ? 'Mặt bằng' : VIEWS[S.view]) + '</b></div></div>'
        + psec('Đồ họa', (S.view === '3d' ? prow('Tỷ lệ view', 'Không áp dụng cho 3D', 'ro') : prow('Tỷ lệ view', vsel('scale', [[20, '1 : 20'], [50, '1 : 50'], [100, '1 : 100'], [200, '1 : 200'], [500, '1 : 500']], vp.scale)) + prow('Giá trị tỷ lệ  1:', vp.scale, 'ro'))
          + prow('Mô hình hiển thị', vsel('style', [['hidden', 'Nét khuất ẩn (Hidden line)'], ['wire', 'Khung dây (Wireframe)'], ['shaded', 'Tô màu (Shaded)'], ['consistent', 'Màu đồng nhất']], styleOf())) + prow('Ẩn / hiện hạng mục', '<button class="btn" id="vvEdit">Sửa…</button>') + prow('Mức chi tiết', vsel('detail', [['coarse', 'Thô'], ['medium', 'Trung bình'], ['fine', 'Mịn']], vp.detail || 'medium'))
          + prow('Hiển thị lưới nền', vchk('showGrid', S.showGrid)) + prow('Hiển thị viền cạnh', vchk('showEdges', S.showEdges)) + prow('Bước lưới bắt điểm (mm)', '<input type="number" data-vp="gridMm" min="1" step="50" value="' + S.gridMm + '">')
          + prow('Bộ môn', vsel('discipline', [['Kiến trúc', 'Kiến trúc'], ['Kết cấu', 'Kết cấu'], ['Phối hợp', 'Phối hợp']], vp.discipline)) + prow('Hiển thị nối tường', 'Dọn sạch mọi chỗ nối', 'ro'))
        + (plan ? psec('Nền (Underlay)', prow('Phạm vi: Tầng cơ sở', 'Không', 'ro') + prow('Phạm vi: Tầng trên', 'Không giới hạn', 'ro') + prow('Hướng nền', 'Nhìn xuống', 'ro')) : '')
        + (plan ? (() => {
          const vr = doc.viewRange(S.planLevel), lo = (sel) => '<option value="assoc"' + (sel === 'assoc' ? ' selected' : '') + '>Tầng liên kết (' + esc(lvN) + ')</option>' + doc.levels.map((l) => '<option value="' + l.id + '"' + (String(sel) === String(l.id) ? ' selected' : '') + '>' + esc(l.name) + ' (' + l.elev + ')</option>').join('');
          const row = (t, k, hasLv) => prow(t, (hasLv ? '<select data-vr2="' + k + '.lv">' + lo(vr[k].lv) + '</select>' : '') + '<input type="number" data-vr2="' + k + '.off" step="50" value="' + vr[k].off + '" title="Độ lệch (mm)">');
          return psec('Phạm vi nhìn (View Range)', row('Mặt trên (Top)', 'top', 1) + row('Mặt cắt (Cut plane)', 'cut', 0) + row('Mặt dưới (Bottom)', 'bot', 1) + row('Độ sâu nhìn (View depth)', 'depth', 1) + '<tr><td colspan="2" class="vrerr" id="vrErr2"></td></tr>');
        })() : '')
        + psec('Phạm vi hiển thị', (plan ? prow('Tầng liên kết', '<select data-vp="level">' + doc.levels.map((l) => '<option value="' + l.id + '"' + (l.id === S.planLevel ? ' selected' : '') + '>' + esc(l.name) + ' (' + l.elev + ' mm)</option>').join('') + '</select>') + prow('Cắt theo độ sâu', 'Không cắt', 'ro') : prow('Hộp phạm vi', 'Toàn bộ mô hình', 'ro') + prow('Cắt theo độ sâu', 'Không cắt', 'ro')))
        + psec('Dữ liệu nhận dạng', prow('Tên view', plan ? 'Mặt bằng' : esc(VIEWS[S.view]), 'ro') + prow('Phụ thuộc', 'Độc lập', 'ro') + prow('Ghi chú view', '<input type="text" data-vp="comments" value="' + esc(vp.comments) + '">'))
        + psec('Giai đoạn', prow('Bộ lọc giai đoạn', vsel('phaseFilter', [['all', 'Hiện tất cả'], ['new', 'Chỉ xây mới'], ['exist', 'Chỉ hiện trạng']], vp.phaseFilter)) + prow('Giai đoạn', 'Xây mới', 'ro'))
        + psec('Dự án', prow('Số tường', st.count, 'ro') + prow('Tổng chiều dài', fmtM(st.lengthMm), 'ro') + prow('Tổng diện tích mặt tường', f2(st.areaM2) + ' m²', 'ro') + prow('Tổng thể tích', f2(st.volM3) + ' m³', 'ro'))
        + '<p class="hintp">Chọn <b>Tường</b> (phím WA hoặc W) hoặc <b>Lưới trục</b> (GR) ở thẻ Kiến trúc để bắt đầu vẽ. Tỷ lệ, mức chi tiết, bộ môn và bộ lọc giai đoạn được lưu theo từng view (chưa tác động nét vẽ).</p>';
    }
    props.innerHTML = h;
  }
  /* ---------- Trình duyệt dự án: 7 mục (Views, Legends, Schedules, Sheets, Families, Groups, Links) ---------- */
  const BT = [
    ['views', 'Hướng nhìn (Views)', '<rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="8" y="8" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.5"/>'],
    ['legends', 'Chú giải (Legends)', '<rect x="4" y="4" width="16" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9h16M4 14h16M10 4v16" stroke="currentColor" stroke-width="1.3" fill="none"/>'],
    ['schedules', 'Bảng thống kê (Schedules)', '<rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 10h18M3 14.5h18M9 5v14M15 5v14" stroke="currentColor" stroke-width="1.2" fill="none"/>'],
    ['sheets', 'Tờ bản vẽ (Sheets)', '<path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 3v4h4M9 12h7M9 16h7" stroke="currentColor" stroke-width="1.3" fill="none"/>'],
    ['families', 'Họ cấu kiện (Families)', '<rect x="4" y="4" width="16" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 10h10V4M14 10v10" stroke="currentColor" stroke-width="1.4" fill="none"/>'],
    ['groups', 'Nhóm (Groups)', '<rect x="9" y="3" width="11" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="4" y="9" width="11" height="12" rx="1.5" fill="#1a2030" stroke="currentColor" stroke-width="1.5"/>'],
    ['links', 'Liên kết (Links)', '<path d="M10 14l4-4M8.5 11.5l-2 2a3.2 3.2 0 004.5 4.5l2-2M15.5 12.5l2-2A3.2 3.2 0 0013 6l-2 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'],
  ];
  S.bTab = 'views'; S.bq = ''; S.bOpen = {};
  const nd = (k, label, ch, o) => Object.assign({ k, label, ch: ch || [] }, o || {});
  function browserTree(tab) {
    const empty = (k, l) => nd(k, l, [], { dim: 1 });
    if (tab === 'views') {
      const plans = [nd('pl', 'Mặt bằng', [], { leaf: 1, on: S.view === 'plan', attr: 'data-v="plan" data-lv="' + S.planLevel + '"', txt: 'Mặt bằng' })];
      const elev = ['front', 'right', 'back', 'left'].map((v) => nd('e' + v, VIEWS[v], [], { leaf: 1, on: S.view === v, attr: 'data-v="' + v + '"', txt: VIEWS[v] }));
      return [nd('vroot', 'Hướng nhìn (Bộ môn)', [
        nd('arch', 'Kiến trúc', [nd('fp', 'Mặt bằng (Mặt bằng kiến trúc)', plans, { open: 1 }), empty('fps', 'Mặt bằng (Tổng mặt bằng)'), empty('cp', 'Trần (Trần kiến trúc)'), nd('el', 'Mặt đứng (Mặt đứng công trình)', elev, { open: 1 }), nd('sc', 'Mặt cắt (Mặt cắt làm việc)', doc.sections.map((s) => nd('sc' + s.id, esc(s.name), [], { leaf: 1, on: S.view === 'sec:' + s.id, attr: 'data-v="sec:' + s.id + '"', txt: s.name })), { open: 1 })], { open: 1 }),
        nd('coor', 'Phối hợp', [empty('fpw', 'Mặt bằng (Mặt bằng làm việc)'), nd('v3', '3D Views', [nd('v3d', '3D', [], { leaf: 1, on: S.view === '3d', attr: 'data-v="3d"', txt: '3D' })], { open: 1 })], { open: 1 }),
        empty('ele', 'Điện'), empty('mec', 'Cơ khí'), empty('plu', 'Cấp thoát nước'), empty('str', 'Kết cấu')], { open: 1 })];
    }
    if (tab === 'legends') return [nd('lroot', 'Chú giải (Legends)', [empty('l1', 'Ký hiệu (Symbols)'), empty('l2', 'Chữ và kích thước (Text and Dimensions)')], { open: 1 })];
    if (tab === 'schedules') return [nd('sroot', 'Bảng thống kê / Khối lượng', Object.keys(MD.SCHED_NAME).map((c) => nd('sn' + c, '＋ ' + esc(MD.SCHED_NAME[c]), [], { leaf: 1, attr: 'data-newsch="' + c + '"', txt: MD.SCHED_NAME[c] })).concat(doc.schedules.map((s) => nd('sc' + s.id, esc(s.name), [], { leaf: 1, on: S.view === 'sch:' + s.id, attr: 'data-v="sch:' + s.id + '"', txt: s.name }))), { open: 1 })];
    if (tab === 'sheets') return [nd('shroot', 'Tờ bản vẽ (tất cả)', [nd('shnew', '＋ Tạo tờ bản vẽ mới', [], { leaf: 1, attr: 'data-newsheet="1"', txt: 'Tạo tờ bản vẽ mới' })].concat(doc.sheets.map((s) => nd('sh' + s.id, esc(s.number + ' – ' + s.name), [], { leaf: 1, on: S.view === 'sheet:' + s.id, attr: 'data-v="sheet:' + s.id + '"', txt: s.number + ' ' + s.name }))), { open: 1 })];
    if (tab === 'families') {
      const gs = doc.groups.map((g) => { const ws = doc.walls.filter((w) => w.grp === g.id); return nd('g' + g.id, '<span class="sw" style="background:' + g.color + '"></span>' + esc(g.name) + ' <span class="pill">' + ws.length + '</span>', ws.map((w) => nd('w' + w.id, 'Tường ' + w.id + ' · ' + fmtM(doc.length(w)), [], { leaf: 1, on: S.sel.includes(w.id), attr: 'data-w="' + w.id + '"', txt: 'Tường ' + w.id })), { open: 1, txt: g.name }); });
      const gr = doc.grids.map((g) => nd('gr' + g.id, 'Lưới ' + esc(g.name), [], { leaf: 1, on: S.gsel === g.id, attr: 'data-gr="' + g.id + '"', txt: 'Lưới ' + g.name }));
      const cats = ['Cửa đi', 'Cửa sổ', 'Cột', 'Sàn', 'Mái', 'Trần', 'Cầu thang', 'Lan can', 'Phòng', 'Đồ nội thất', 'Thiết bị điện', 'Thiết bị vệ sinh', 'Hệ vách kính'].map((c, i) => empty('c' + i, c));
      return [nd('froot', 'Họ cấu kiện (Families)', [nd('fw', 'Tường <span class="pill">' + doc.walls.length + '</span>', [nd('fwb', 'Tường cơ bản', gs, { open: 1 })], { open: 1, txt: 'Tường' }), nd('fgr', 'Lưới trục <span class="pill">' + doc.grids.length + '</span>', gr, { txt: 'Lưới trục', dim: !gr.length }), nd('fdm', 'Kích thước <span class="pill">' + doc.dims.length + '</span>', [], { txt: 'Kích thước', dim: 1 })].concat(cats), { open: 1 })];
    }
    if (tab === 'groups') return [nd('grroot', 'Nhóm (Groups)', [empty('gd', 'Chi tiết (Detail)'), empty('gm', 'Mô hình (Model)')], { open: 1 })];
    return [nd('lkroot', 'Liên kết (Links)', [empty('k1', 'Liên kết Revit'), empty('k2', 'Liên kết CAD'), empty('k3', 'Liên kết PDF')], { open: 1 })];
  }
  let openMap = {};
  const openDef = (k) => !!openMap[k];
  function bRender(n, d, q) {
    openMap[n.k] = n.open;
    const txt = (n.txt || n.label).replace(/<[^>]+>/g, '').toLowerCase();
    let kids = n.ch.map((c) => bRender(c, d + 1, q)).join('');
    const hit = q && txt.includes(q);
    if (q && !kids && !hit) return '';
    const open = q ? true : n.k in S.bOpen ? S.bOpen[n.k] : !!n.open;
    const pad = 'style="padding-left:' + (8 + d * 16) + 'px"';
    if (n.leaf) return '<div class="bl' + (n.on ? ' on' : '') + '" ' + pad + ' ' + n.attr + '>' + n.label + '</div>';
    const exp = n.ch.length ? '<span class="tg" data-tg="' + n.k + '">' + (open ? '−' : '+') + '</span>' : '<span class="tg none"></span>';
    return '<div class="bn' + (n.dim ? ' dim' : '') + '" ' + pad + '>' + exp + '<span>' + n.label + '</span></div>' + (open ? kids || (n.note ? '<div class="bnote" style="padding-left:' + (24 + d * 16) + 'px">' + n.note + '</div>' : '') : '');
  }
  function renderBrowser() {
    const b = $('#browser');
    if (!b.firstChild) {
      b.innerHTML = '<h4 id="bTitle"></h4><div id="bTabs">' + BT.map((t) => '<button data-bt="' + t[0] + '" title="' + t[1] + '"><svg viewBox="0 0 24 24">' + t[2] + '</svg></button>').join('') + '</div><div class="bsearch"><input type="text" id="bq" placeholder="Tìm kiếm"></div><div class="bhead" id="bHead"></div><div id="bTree" class="tree"></div>';
      $('#bq').addEventListener('input', (e) => { S.bq = e.target.value.trim().toLowerCase(); renderBrowser(); });
    }
    $('#bTitle').textContent = 'Trình duyệt dự án - ' + doc.name;
    for (const x of $$('#bTabs [data-bt]')) x.classList.toggle('on', x.dataset.bt === S.bTab);
    openMap = {}; const tr = browserTree(S.bTab); $('#bHead').textContent = BT.find((t) => t[0] === S.bTab)[1];
    $('#bTree').innerHTML = tr.map((n) => bRender(n, 0, S.bq)).join('') || '<div class="bnote" style="padding:10px">Không có kết quả.</div>';
  }
  /* thanh điều khiển view (View Control Bar) dưới khung vẽ: tỷ lệ, mức chi tiết, kiểu hiển thị */
  let vcbLast = '';
  function renderVcb() {
    const el = $('#vcb'); if (!el) return; if (isSheet()) { el.hidden = true; return; } el.hidden = false; const vp = doc.viewProp(vkey()), is3 = S.view === '3d', opt = (list, cur) => list.map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + l + '</option>').join('');
    const h = '<label title="Tỷ lệ view (giống thẻ Properties)">Tỷ lệ <select data-vc="scale"' + (is3 ? ' disabled' : '') + '>' + (is3 ? '<option>—</option>' : opt([[20, '1 : 20'], [50, '1 : 50'], [100, '1 : 100'], [200, '1 : 200'], [500, '1 : 500']], vp.scale)) + '</select></label>'
      + '<label title="Thô: tường một khối · Trung bình: thấy các lớp của tường · Mịn: thấy lớp và mẫu gạch vật liệu">Mức chi tiết <select data-vc="detail">' + opt([['coarse', 'Thô'], ['medium', 'Trung bình'], ['fine', 'Mịn']], vp.detail || 'medium') + '</select></label>'
      + '<label title="Kiểu hiển thị mô hình">Kiểu hiển thị <select data-vc="style">' + opt([['hidden', 'Nét khuất ẩn'], ['wire', 'Khung dây'], ['shaded', 'Tô màu'], ['consistent', 'Màu đồng nhất']], styleOf()) + '</select></label>';
    if (h !== vcbLast) { vcbLast = h; el.innerHTML = h; }
  }
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.dataset && t.dataset.vc && t.closest('#vcb')) applyViewProp({ dataset: { vp: t.dataset.vc }, value: t.value }); });
  function renderAll() { pruneTabs(); renderTabs(); renderProps(); renderBrowser(); syncTools(); syncView(); syncRibbon(); renderVcb(); }
  $('#browser').addEventListener('click', (e) => {
    const bt = e.target.closest('[data-bt]'); if (bt) { S.bTab = bt.dataset.bt; return renderBrowser(); }
    const tg = e.target.closest('[data-tg]'); if (tg) { const k = tg.dataset.tg; S.bOpen[k] = !(k in S.bOpen ? S.bOpen[k] : openDef(k)); return renderBrowser(); }
    const v = e.target.closest('[data-v]'); if (v) return setView(v.dataset.v, false, v.dataset.lv ? +v.dataset.lv : 0);
    const w = e.target.closest('[data-w]'); if (w) { setTool('select'); setSel([+w.dataset.w]); return; }
    const gr = e.target.closest('[data-gr]'); if (gr) { setTool('select'); selectGrid(+gr.dataset.gr); }
  });
  function applyGridProp(t) {
    const g = doc.grid(S.gsel); if (!g) return; const k = t.dataset.gp;
    if (k === 'name') { const v = t.value.trim(); if (!v || doc.gridNameTaken(g.id, v)) { toast(v ? 'Tên lưới trục "' + v + '" đã tồn tại.' : 'Tên không được để trống.', 'err'); return renderProps(); } commit(() => { g.name = v; }); return; }
    if (k === 'bubA' || k === 'bubB') { commit(() => { g.bub[k === 'bubA' ? 0 : 1] = t.checked; }); return; }
    const v = parseFloat(String(t.value).replace(',', '.')); if (!Number.isFinite(v)) return renderProps();
    const end = k[0] === 's' ? 'a' : 'b', q = g[end].slice(); q[k[1] === 'x' ? 0 : 1] = v; if (MD.dist(q, g[end === 'a' ? 'b' : 'a']) < 1) { toast('Lưới trục quá ngắn (dưới 1 mm).', 'err'); return renderProps(); }
    commit(() => { g[end] = q; });
  }
  function applyProp(t) {
    const k = t.dataset.p, ids = S.sel.slice(); if (!ids.length) return;
    if (['sx', 'sy', 'ex', 'ey'].includes(k)) {
      const w = doc.wall(ids[0]), v = parseFloat(String(t.value).replace(',', '.')); if (!Number.isFinite(v)) return renderProps();
      const end = k[0] === 's' ? 'a' : 'b', p = w[end].slice(); p[k[1] === 'x' ? 0 : 1] = v;
      let ok = true; pushUndo(); ok = doc.moveEndpoint(w.id, end, p); if (!ok) { S.undo.pop(); toast('Tường quá ngắn (dưới 1 mm).', 'err'); return renderProps(); } changed(); return;
    }
    let v;
    if (t.type === 'checkbox') v = t.checked; else if (t.type === 'number') { v = parseFloat(String(t.value).replace(',', '.')); if (!Number.isFinite(v) || (k === 'h' && !(v > 0))) return renderProps(); } else v = t.value;
    if (t.tagName === 'SELECT' && t.value === '') return;
    commit(() => doc.setWallProps(ids, { [k]: v }));
  }
  function gid(e) { return +e.target.closest('[data-g]').dataset.g; }
  props.addEventListener('change', (e) => {
    const t = e.target, c = t.classList;
    if (t.dataset.sh || t.dataset.vps) {
      const sh = curSheet(); if (!sh) return; const sid = sh.id; let run;
      if (t.dataset.sh) { const k = t.dataset.sh; run = () => doc.setSheet(sid, { [k]: t.value }); } else { const [vid, k] = t.dataset.vps.split('.'); run = () => doc.setViewport(sid, +vid, { [k]: t.value }); }
      const snap = snapshot(), ok = run(); restore(snap); if (!ok) { toast('Giá trị không hợp lệ hoặc bị trùng.', 'err'); return renderProps(); } commit(run); return;
    }
    if (t.id === 'curGrp') { S.cur = +t.value; renderAll(); return; }
    if (t.id === 'selGrp') { if (t.value) commit(() => doc.setWallsGroup(S.sel, +t.value)); return; }
    if (t.dataset.lp) { const id = S.lsel, k = t.dataset.lp, p = k === 'elev' ? { elev: parseFloat(t.value) } : k === 'story' ? { story: t.checked } : k === 'comments' ? { comments: t.value } : { name: t.value }; if (!doc.levels.some((l) => l.id === id)) return; const snap = snapshot(); const ok = doc.setLevel(id, p); if (!ok) { restore(snap); toast('Tên trống / trùng hoặc cao độ trùng với tầng khác.', 'err'); return renderProps(); } restore(snap); commit(() => doc.setLevel(id, p)); return; }
    if (t.dataset.typl) { const c = t.dataset.typl, v = +t.value; if (c === 'column') S.ctype = v; else if (c === 'floor') S.ftype = v; else S.otype[c] = v; syncDefs(); renderProps(); redraw(); return; }
    if (t.dataset.od) { const [kk, ff] = t.dataset.od.split('.'), v = parseFloat(t.value); if (v >= 0 && (ff === 'sill' || v > 0)) S.odef[kk][ff] = v; else t.value = S.odef[kk][ff]; return; }
    if (t.dataset.cd) { const ff = t.dataset.cd; if (ff === 'shape') S.cdef.shape = t.value; else { const v = parseFloat(t.value); if (v > 0) S.cdef[ff] = v; } renderProps(); redraw(); return; }
    if (t.hasAttribute('data-schname')) { const sc = curSch(); if (sc && t.value.trim()) commit(() => { sc.name = t.value.trim(); }); return; }
    if (t.dataset.cgv && S.esel && S.esel[0] === 'v') { const v = parseFloat(t.value), id = +S.esel.slice(1); t.value = ''; if (Number.isFinite(v)) { let ok = false; commit(() => { ok = doc.addCurtainCut(id, 'v', v); }); if (!ok) toast('Cao độ phải nằm trong chiều cao vách và cách lưới khác ≥ 50 mm.', 'err'); } return; }
    if (t.dataset.gname !== undefined) { const g = doc.mgroup(S.mgs); if (g) commit(() => doc.setMGroup(g.id, { name: t.value })); return; }
    if (t.dataset.gd) { const v = parseFloat(t.value); if (Number.isFinite(v)) S[t.dataset.gd] = v; return; }
    if (t.dataset.cmp) { const k = t.dataset.cmp; if (k === 'kind') { S.cmp.kind = t.value; redraw(); } else { const v = parseFloat(t.value); if (Number.isFinite(v)) S.cmp.rot = v; redraw(); } return; }
    if (t.dataset.t3) { const k = t.dataset.t3; if (k === 'text') { if (t.value.trim()) S.t3.text = t.value; } else { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) S.t3[k] = v; } return; }
    if (t.dataset.sgap) { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) S.sgap = v; return; }
    if (t.dataset.mircopy) { S.mirCopy = t.checked; return; }
    if (t.dataset.offd) { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) S.offd = v; return; }
    if (t.dataset.ar) { const k = t.dataset.ar; if (k === 'mode') { S.arr.mode = t.value; renderProps(); } else { const v = parseFloat(t.value); if (Number.isFinite(v)) S.arr[k] = k === 'n' ? Math.max(2, Math.round(v)) : v; } return; }
    if (t.dataset.rd) { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) S.rdef[t.dataset.rd] = v; return; }
    if (t.dataset.sd === 'form') { S.sdef.form = t.value; redraw(); return; }
    if (t.dataset.sd === 'flip') { S.sdef.flip = +t.value; redraw(); return; }
    if (t.dataset.sd) { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) S.sdef[t.dataset.sd] = v; return; }
    if (t.dataset.fd) { const v = parseFloat(t.value); if (Number.isFinite(v) && (t.dataset.fd !== 'thick' || v > 0)) S.fdef[t.dataset.fd] = v; return; }
    if (t.dataset.ep) { applyElemProp(t); return; }
    if (t.dataset.vp) { applyViewProp(t); return; }
    if (t.dataset.vr2) { const lv = S.planLevel, o = doc.viewRange(lv); for (const el of $$('[data-vr2]', props)) { const [k, f] = el.dataset.vr2.split('.'); o[k][f] = f === 'off' ? (parseFloat(el.value) || 0) : (el.value === 'assoc' ? 'assoc' : +el.value); } const err = doc.vrError(lv, o); if (err) { $('#vrErr2').textContent = err; return; } commit(() => doc.setViewRange(lv, o)); return; }
    if (t.dataset.wj && S.sel.length === 1) { const id = S.sel[0]; commit(() => doc.setWallJoin(id, t.dataset.wj, t.value)); return; }
    if (t.dataset.p) { applyProp(t); return; }
    if (t.dataset.gp) { applyGridProp(t); return; }
    if (!t.closest('[data-g]')) return; const id = gid(e);
    if (c.contains('gc')) commit(() => doc.setGroup(id, { color: t.value }));
    else if (c.contains('gn')) { const v = t.value.trim(); if (!v) { t.value = doc.group(id).name; return; } commit(() => doc.setGroup(id, { name: v })); if (doc.duplicateName(id)) toast('Tên nhóm "' + v + '" trùng với nhóm khác. Hãy đặt tên khác (vd. Tường gạch, Tường bê tông) để dễ phân biệt.', 'err'); }
    else if (c.contains('gt') || c.contains('gh')) { const v = parseFloat(String(t.value).replace(',', '.')); if (!(v > 0)) { t.value = c.contains('gt') ? doc.group(id).thickMm : doc.group(id).heightMm; return; } commit(() => doc.setGroup(id, c.contains('gt') ? { thickMm: v } : { heightMm: v })); if (doc.duplicateName(id)) toast('Tên nhóm "' + doc.group(id).name + '" trùng với nhóm khác. Hãy đặt tên khác để dễ phân biệt.', 'err'); }
  });
  props.addEventListener('click', (e) => {
    const t = e.target; if (t.id === 'vrEdit') { openViewRange(); return; } if (t.id === 'vvEdit') { openVV(); return; } if (t.id === 'addGrp') { let g; commit(() => { g = newGroupFrom(S.cur); }); S.cur = g.id; renderAll(); return; }
    if (t.id === 'editType') return openWallType(+t.dataset.gid);
    if (t.id === 'selDel') return delSel();
    if (t.id === 'delGrp') { const id = S.cur; if (doc.groups.length <= 1) return toast('Cần giữ ít nhất một nhóm tường', 'err'); if (doc.groupUsed(id)) return toast('Nhóm này còn tường, hãy chuyển tường sang nhóm khác trước khi xóa', 'err'); commit(() => doc.removeGroup(id)); if (!doc.group(S.cur)) S.cur = doc.groups[0].id; renderAll(); return; }
  });

  window.__bim = { proj3, dimCands, doc: () => doc, S, setTool, setView, fit, snapPlan };
  buildRibbon(); renderAll(); resize(); setView('plan'); fit(); rebuild(); loop();
})();
