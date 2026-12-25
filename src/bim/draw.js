/* KM BIM — bộ vẽ vector 2D (mặt bằng / mặt đứng / mặt cắt) thuần hình học, chạy được trong node để kiểm tra.
   render(doc, view, opts) -> scene { items, bounds, kind }  (đơn vị mm mô hình, v hướng lên)
   toSvgGroup(scene, N)    -> { defs, g, w, h }               (đơn vị mm trên giấy, tỷ lệ 1:N, gốc ở góc trên trái)
   Nét: cut 0.5 mm · proj 0.18 mm · thin 0.1 mm (trên giấy). */
(function (root) {
  'use strict';
  const EPS = 1e-6;
  const LW = { cut: 0.5, proj: 0.18, thin: 0.1, grid: 0.13, level: 0.1 };
  const ELEV = { front: [0, 1], back: [0, -1], right: [-1, 0], left: [1, 0] }; // hướng nhìn f (mặt bằng)

  /* cắt đa giác bởi nửa mặt phẳng d(p) >= c (Sutherland–Hodgman) */
  function clip(poly, d, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], dp = d(p) - c, dq = d(q) - c;
      if (dp >= -EPS) out.push(p);
      if ((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out.length >= 3 ? out : [];
  }
  const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };

  /* gom các vật thể dạng lăng trụ: {poly, z0, z1, cls, fill} */
  function solids(doc, vis, ph) {
    const out = [];
    if (vis('walls')) for (const w of doc.walls.filter(ph)) for (const s of doc.wallPieces(w)) out.push({ poly: s.poly, z0: s.z0, z1: s.z1, cls: 'wall', key: 'w' + w.id });
    if (vis('floors')) for (const f of doc.floors.filter(ph)) {
      const z = doc.floorZ(f), rise = doc.roofRise ? doc.roofRise(f) : null; let ps = [f.pts];
      for (const h of (doc.holesFor ? doc.holesFor(f) : [])) { const x0 = Math.min(...h.map((q) => q[0])), x1 = Math.max(...h.map((q) => q[0])), y0 = Math.min(...h.map((q) => q[1])), y1 = Math.max(...h.map((q) => q[1])), nx = []; for (const P of ps) { const sl = [clip(P, (q) => -q[0], -x0), clip(P, (q) => q[0], x1)], mid = clip(clip(P, (q) => q[0], x0), (q) => -q[0], -x1); sl.push(clip(mid, (q) => -q[1], -y0), clip(mid, (q) => q[1], y1)); for (const Q of sl) if (Q.length >= 3) nx.push(Q); } ps = nx; }
      for (const P of ps) out.push({ poly: P, z0: z.z0, z1: z.z1, cls: 'floor', rise, key: 'f' + f.id });
    }
    if (vis('curtains')) for (const t of (doc.curtains || []).filter(ph)) { const cb = doc.curtainBoxes(t), n = [-cb.u[1], cb.u[0]], P = (s, d) => [t.a[0] + cb.u[0] * s + n[0] * d, t.a[1] + cb.u[1] * s + n[1] * d]; for (const b of cb.boxes) out.push({ poly: [P(b.s0, -b.d / 2), P(b.s1, -b.d / 2), P(b.s1, b.d / 2), P(b.s0, b.d / 2)], z0: b.z0, z1: b.z1, cls: b.glass ? 'window' : 'col' }); }
    if (vis('comps')) for (const c of (doc.comps || []).filter(ph)) for (const q of doc.compParts(c)) out.push({ poly: q.poly, z0: q.z0, z1: q.z1, cls: 'comp' });
    if (vis('stairs')) for (const s of (doc.stairs || []).filter(ph)) for (const st of doc.stairGeom(s).steps) out.push({ poly: st.poly, z0: st.z0, z1: st.z1, cls: 'stair', rise: st.rise });
    if (vis('railings')) for (const r of (doc.railings || []).filter(ph)) { const z = doc.railZ(r); out.push({ poly: doc.railPoly(r), z0: z.z0, z1: z.z1, cls: 'rail' }); }
    if (vis('columns')) for (const c of doc.columns.filter(ph)) { const z = doc.columnZ(c); out.push({ poly: doc.columnPolygon(c), z0: z.z0, z1: z.z1, cls: 'col', key: 'c' + c.id }); }
    for (const o of doc.openings.filter(ph)) {
      if (!vis(o.kind === 'door' ? 'doors' : 'windows')) continue; const g = doc.openingGeom(o); if (!g) continue; const hw = o.kind === 'door' ? 22 : 12;
      const P = (a, s) => [a[0] + g.n[0] * s, a[1] + g.n[1] * s];
      out.push({ poly: [P(g.p0, hw), P(g.p1, hw), P(g.p1, -hw), P(g.p0, -hw)], z0: g.z0, z1: g.z1, cls: o.kind });
    }
    return out;
  }

  function arcPts(H, E, O, n) { // cung quanh H từ E đến O (đi cung ngắn)
    const a0 = Math.atan2(E[1] - H[1], E[0] - H[0]); let a1 = Math.atan2(O[1] - H[1], O[0] - H[0]), d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const r = Math.hypot(E[0] - H[0], E[1] - H[1]), pts = []; for (let i = 0; i <= n; i++) { const a = a0 + d * i / n; pts.push([H[0] + r * Math.cos(a), H[1] + r * Math.sin(a)]); } return pts;
  }

  /* ---------------- mặt bằng ---------------- */
  function renderPlan(doc, lvId, vis, N, ph, detail) {
    const items = [], z = doc.vrZ(lvId), cutPolys = [];
    const add = (it) => items.push(it);
    if (vis('floors')) for (const f of doc.floors.filter(ph)) { const c = doc.classZ(doc.floorZ(f), lvId, z); if (c && c !== 'beyond') add({ k: 'poly', pts: f.pts, fill: 'none', lw: 'thin' }); }
    if (vis('stairs')) for (const s of (doc.stairs || []).filter(ph)) { const zz = doc.stairZ(s), c = doc.classZ(zz, lvId, z); if (!c || c === 'beyond') continue; const g = doc.stairGeom(s); if (g.form === 'ramp') add({ k: 'poly', pts: g.outline, fill: 'none', lw: 'proj' }); else for (const st of g.steps) add({ k: 'poly', pts: st.poly, fill: 'none', lw: st.landing ? 'proj' : 'thin' }); for (let i = 0; i + 1 < g.line.length; i++) add({ k: 'line', a: g.line[i], b: g.line[i + 1], lw: 'thin' }); }
    if (vis('railings')) for (const r of (doc.railings || []).filter(ph)) { const c = doc.classZ(doc.railZ(r), lvId, z); if (c && c !== 'beyond') add({ k: 'poly', pts: doc.railPoly(r), fill: 'none', lw: 'proj' }); }
    const consider = (poly, t, cls, dem) => { const c = doc.classZ(t, lvId, z); if (c === 'cut') cutPolys.push(dem ? { pts: poly, dem: true } : poly); else if (c === 'proj') add({ k: 'poly', pts: poly, fill: 'none', lw: 'proj', dash: dem ? '1.5 1' : undefined }); };
    if (vis('walls')) for (const w of doc.walls.filter(ph)) for (const s of doc.wallPieces(w)) consider(s.poly, s, 'wall', doc.demolished(w));
    if (vis('columns')) for (const c of doc.columns.filter(ph)) consider(doc.columnPolygon(c), doc.columnZ(c), 'col', doc.demolished(c));
    // viền ngoài của phần cắt: vẽ nét dày gấp đôi rồi phủ nền lên → chỉ còn viền ở biên hợp
    for (const q of cutPolys) { const p = q.pts || q; add({ k: 'poly', pts: p, fill: 'none', lw: 'cut', mul: 2, dash: q.dem ? '1.5 1' : undefined }); }
    for (const q of cutPolys) add({ k: 'poly', pts: q.pts || q, fill: q.dem ? 'white' : 'hatch', lw: null });
    for (const o of doc.openings.filter(ph)) {
      if (!vis(o.kind === 'door' ? 'doors' : 'windows')) continue; const w = doc.wall(o.wall), g = doc.openingGeom(o); if (!w || !g) continue;
      const wz = doc.wallZ(w), oz = { z0: wz.z0 + o.sill, z1: wz.z0 + o.sill + o.h }; if (doc.classZ(wz, lvId, z) !== 'cut') continue;
      const hi = Math.max(g.eL, g.eR), lo = Math.min(g.eL, g.eR), pt = (b, du, dn) => [b[0] + g.u[0] * du + g.n[0] * dn, b[1] + g.u[1] * du + g.n[1] * dn];
      add({ k: 'poly', pts: [pt(g.p0, 0, hi + 2), pt(g.p1, 0, hi + 2), pt(g.p1, 0, lo - 2), pt(g.p0, 0, lo - 2)], fill: 'white', lw: null });
      add({ k: 'line', a: pt(g.p0, 0, lo), b: pt(g.p0, 0, hi), lw: 'proj' }); add({ k: 'line', a: pt(g.p1, 0, lo), b: pt(g.p1, 0, hi), lw: 'proj' });
      if (o.kind === 'window' && o.open) { /* lỗ mở */ } else if (o.kind === 'window') { const t = hi - lo; for (const dn of (detail === 'coarse' ? [lo, hi] : [lo, hi, (lo + hi) / 2 - t / 6, (lo + hi) / 2 + t / 6])) add({ k: 'line', a: pt(g.p0, 0, dn), b: pt(g.p1, 0, dn), lw: dn === lo || dn === hi ? 'proj' : 'thin' }); }
      else {
        const hg = o.hand >= 0 ? g.p0 : g.p1, ot = o.hand >= 0 ? g.p1 : g.p0, sd = o.swing >= 0 ? 1 : -1, E = pt(hg, 0, sd * o.w);
        add({ k: 'line', a: hg, b: E, lw: 'proj' }); add({ k: 'poly', pts: arcPts(hg, E, ot, 24), fill: 'none', lw: 'thin', open: true });
      }
    }
    if (vis('grids')) for (const g of doc.grids) {
      const pts = doc.gridPoints(g); add({ k: 'poly', pts, fill: 'none', lw: 'grid', open: true, dash: '8 2 1.5 2' });
      const e = pts[0], e2 = pts[pts.length - 1], ex = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (a[0] - b[0]) / L, a[1] + (a[1] - b[1]) / L]; };
      add({ k: 'bubble', p: e, dir: ex(e, pts[1]), s: g.name || '' }); add({ k: 'bubble', p: e2, dir: ex(e2, pts[pts.length - 2]), s: g.name || '' });
    }
    if (vis('dims')) for (const d of doc.dims) {
      const g = doc.dimGeom(d); if (!g) continue; const L = Math.hypot(g.q2[0] - g.q1[0], g.q2[1] - g.q1[1]) || 1, u = [(g.q2[0] - g.q1[0]) / L, (g.q2[1] - g.q1[1]) / L], n = [-u[1], u[0]], tk = 1.2 * N, ex = 1.5 * N;
      const ext = (e, q) => { const dx = q[0] - e[0], dy = q[1] - e[1], l = Math.hypot(dx, dy) || 1; return [e[0] + dx / l * Math.min(l, 1.5 * N), e[1] + dy / l * Math.min(l, 1.5 * N)]; };
      add({ k: 'line', a: ext(g.e1, g.q1), b: [g.q1[0] + (g.q1[0] - g.e1[0]) / (Math.hypot(g.q1[0] - g.e1[0], g.q1[1] - g.e1[1]) || 1) * ex, g.q1[1] + (g.q1[1] - g.e1[1]) / (Math.hypot(g.q1[0] - g.e1[0], g.q1[1] - g.e1[1]) || 1) * ex], lw: 'thin' });
      add({ k: 'line', a: ext(g.e2, g.q2), b: [g.q2[0] + (g.q2[0] - g.e2[0]) / (Math.hypot(g.q2[0] - g.e2[0], g.q2[1] - g.e2[1]) || 1) * ex, g.q2[1] + (g.q2[1] - g.e2[1]) / (Math.hypot(g.q2[0] - g.e2[0], g.q2[1] - g.e2[1]) || 1) * ex], lw: 'thin' });
      add({ k: 'line', a: g.q1, b: g.q2, lw: 'thin' });
      for (const q of [g.q1, g.q2]) add({ k: 'line', a: [q[0] - (u[0] + n[0]) * tk, q[1] - (u[1] + n[1]) * tk], b: [q[0] + (u[0] + n[0]) * tk, q[1] + (u[1] + n[1]) * tk], lw: 'proj' });
      let ang = Math.atan2(u[1], u[0]) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
      add({ k: 'text', p: [(g.q1[0] + g.q2[0]) / 2 + n[0] * 1.6 * N * (u[0] >= 0 || (u[0] === 0 && u[1] > 0) ? 1 : 1), (g.q1[1] + g.q2[1]) / 2 + n[1] * 1.6 * N], s: String(Math.round(g.value)), anchor: 'middle', rot: -ang });
    }
    return items;
  }

  /* ---------------- mặt đứng / mặt cắt ---------------- */
  function renderSide(doc, view, vis, ph) {
    const items = [], sol = solids(doc, vis, ph);
    let f, r, a, L = Infinity, depthMax = Infinity, cutMode = false;
    if (view.kind === 'section') {
      const s = view.section; a = view.flip ? s.b : s.a; const b = view.flip ? s.a : s.b; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; r = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; f = [-r[1], r[0]]; depthMax = s.depth || 20000; cutMode = true;
    } else { f = ELEV[view.name]; r = [f[1], -f[0]]; a = [0, 0]; }
    const U = (p) => (p[0] - a[0]) * r[0] + (p[1] - a[1]) * r[1], D = (p) => (p[0] - a[0]) * f[0] + (p[1] - a[1]) * f[1];
    const faces = [], caps = [];
    for (const s of sol) {
      let P = s.poly; if (cutMode) { P = clip(P, D, 0); if (P.length) P = clip(P, (p) => -D(p), -depthMax); if (P.length) P = clip(P, U, 0); if (P.length) P = clip(P, (p) => -U(p), -L); }
      if (P.length < 3) continue; const ccw = area(P) > 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < 0.5) continue;
        const n = ccw ? [dy / len, -dx / len] : [-dy / len, dx / len], u1 = U(p), u2 = U(q), d1 = D(p), d2 = D(q);
        if (cutMode && Math.abs(d1) < 0.5 && Math.abs(d2) < 0.5) { caps.push({ u1: Math.min(u1, u2), u2: Math.max(u1, u2), z0: s.z0, z1: s.z1, cls: s.cls, rise: s.rise, key: s.key }); continue; }
        if (n[0] * f[0] + n[1] * f[1] >= -1e-4) continue; // mặt quay lưng
        if (Math.abs(u2 - u1) < 0.5) continue;
        if (s.rise) { const N = 8, top = [], bot = []; for (let k = 0; k <= N; k++) { const t = k / N, x = p[0] + dx * t, y = p[1] + dy * t, rr = s.rise(x, y) || 0, uu = u1 + (u2 - u1) * t; top.push([uu, s.z1 + rr]); bot.push([uu, s.z0 + rr]); } faces.push({ pts: bot.concat(top.reverse()), depth: (d1 + d2) / 2, cls: s.cls }); }
        else faces.push({ pts: [[u1, s.z0], [u2, s.z0], [u2, s.z1], [u1, s.z1]], depth: (d1 + d2) / 2, cls: s.cls });
      }
    }
    faces.sort((x, y) => y.depth - x.depth);
    const fillOf = (c) => (c === 'window' ? '#cfe6f5' : 'white');
    for (const q of faces) items.push({ k: 'poly', pts: q.pts, fill: fillOf(q.cls), lw: q.cls === 'window' || q.cls === 'door' ? 'thin' : 'proj' });
    for (const c of caps) if (c.rise) { const N = 16, top = [], bot = []; for (let k = 0; k <= N; k++) { const uu = c.u1 + (c.u2 - c.u1) * k / N, x = a[0] + r[0] * uu, y = a[1] + r[1] * uu, rr = c.rise(x, y) || 0; top.push([uu, c.z1 + rr]); bot.push([uu, c.z0 + rr]); } items.push({ k: 'poly', pts: bot.concat(top.reverse()), fill: 'hatch', lw: 'cut' }); }
    const OSG = doc.constructor && doc.constructor.outsideSegs3, rectOf = (c) => [[c.u1, c.z0], [c.u2, c.z0], [c.u2, c.z1], [c.u1, c.z1]];
    for (const c of caps) if (!c.rise && OSG && c.key && doc.joins && doc.joins.length) {
      const partners = caps.filter((o) => o !== c && o.key && !o.rise && o.key !== c.key && doc.joinOf(c.key, o.key)); if (!partners.length) continue; c.merged = true;
      const R = rectOf(c); items.push({ k: 'poly', pts: R, fill: 'hatch', lw: null });
      for (const [A, B] of OSG(R.map((q, i) => [[q[0], q[1], 0], [R[(i + 1) % 4][0], R[(i + 1) % 4][1], 0]]), partners.map((o) => ({ poly: rectOf(o), z0: -1e9, z1: 1e9 })))) items.push({ k: 'line', a: [A[0], A[1]], b: [B[0], B[1]], lw: 'cut' });
    }
    for (const c of caps) if (!c.rise && !c.merged) items.push({ k: 'poly', pts: [[c.u1, c.z0], [c.u2, c.z0], [c.u2, c.z1], [c.u1, c.z1]], fill: c.cls === 'window' || c.cls === 'door' ? '#cfe6f5' : 'hatch', lw: 'cut' });
    // bounds + đường cao độ
    let b = bounds(items); if (!b) b = { minU: 0, maxU: 1000, minV: 0, maxV: 1000 };
    if (vis('levels')) {
      const x0 = b.minU - 800, x1 = b.maxU + 800;
      for (const l of doc.levels) { items.push({ k: 'line', a: [x0, l.elev], b: [x1, l.elev], lw: 'level', dash: '10 2 1.5 2' }); items.push({ k: 'text', p: [x1 + 200, l.elev], s: l.name + '  ' + (l.elev >= 0 ? '+' : '−') + (Math.abs(l.elev) / 1000).toFixed(3), anchor: 'start' }); }
    }
    if (cutMode && vis('grids')) for (const g of doc.grids) {
      const pts = doc.gridPoints(g), p = pts[0], q = pts[pts.length - 1], dp = D(p), dq = D(q); if (dp * dq > 0 && Math.min(Math.abs(dp), Math.abs(dq)) > 1) continue; // không cắt qua mặt phẳng cắt thì bỏ
      const t = Math.abs(dp - dq) < EPS ? 0 : dp / (dp - dq), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], u = U(x); if (u < 0 || u > L) continue;
      const zt = Math.max(...doc.levels.map((l) => l.elev), 0) + 3000; items.push({ k: 'line', a: [u, b.minV - 500], b: [u, zt], lw: 'grid', dash: '8 2 1.5 2' }); items.push({ k: 'bubble', p: [u, zt], dir: [u, zt + 1], s: g.name || '' });
    }
    return items;
  }

  function bounds(items) {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    const ex = (p) => { if (p[0] < minU) minU = p[0]; if (p[0] > maxU) maxU = p[0]; if (p[1] < minV) minV = p[1]; if (p[1] > maxV) maxV = p[1]; };
    for (const it of items) { if (it.k === 'poly') it.pts.forEach(ex); else if (it.k === 'line') { ex(it.a); ex(it.b); } else if (it.k === 'bubble') { ex(it.p); ex(it.dir); } }
    return isFinite(minU) ? { minU, maxU, minV, maxV } : null;
  }

  /* view: {kind:'plan', level} | {kind:'elev', name:'front|back|left|right'} | {kind:'section', section, flip?} */
  function render(doc, view, opts) {
    opts = opts || {}; const vp = (opts.viewProp || {}).vis || {}, vis = opts.vis || ((c) => vp[c] !== false);
    const pf = (opts.viewProp || {}).phaseFilter, ph = (e) => doc.phaseOk(e, pf), items = view.kind === 'plan' ? renderPlan(doc, view.level || 1, vis, opts.scale || 100, ph, (opts.viewProp || {}).detail) : renderSide(doc, view, vis, ph);
    let b = bounds(items) || { minU: 0, maxU: 1000, minV: 0, maxV: 1000 };
    if (view.kind === 'plan' && vis('grids')) { b = { minU: b.minU - 1500, maxU: b.maxU + 1500, minV: b.minV - 1500, maxV: b.maxV + 1500 }; }
    for (const it of items) if (it.k === 'text') { b.maxU = Math.max(b.maxU, it.p[0] + 5500); }
    return { kind: view.kind, items, bounds: b };
  }

  /* ---------------- SVG ---------------- */
  const f2 = (n) => (Math.round(n * 100) / 100).toString();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DEFS = '<pattern id="kmhatch" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="1.6" fill="#f2f2f2"/><line x1="0" y1="0" x2="0" y2="1.6" stroke="#666" stroke-width=".12"/></pattern>';

  function toSvgGroup(scene, N, opt) {
    opt = opt || {}; const b = scene.bounds, X = (u) => (u - b.minU) / N, Y = (v) => (b.maxV - v) / N, P = (p) => f2(X(p[0])) + ',' + f2(Y(p[1]));
    let g = '';
    const fillOf = (c) => (c === 'hatch' ? 'url(#kmhatch)' : c || 'none');
    for (const it of scene.items) {
      if (it.k === 'poly') {
        const lw = it.lw ? LW[it.lw] * (it.mul || 1) : 0, d = 'M' + it.pts.map(P).join('L') + (it.open ? '' : 'Z');
        g += '<path d="' + d + '" fill="' + fillOf(it.fill) + '"' + (lw ? ' stroke="#000" stroke-width="' + f2(lw) + '" stroke-linejoin="miter"' : ' stroke="none"') + (it.dash ? ' stroke-dasharray="' + it.dash + '"' : '') + '/>';
      } else if (it.k === 'line') g += '<line x1="' + f2(X(it.a[0])) + '" y1="' + f2(Y(it.a[1])) + '" x2="' + f2(X(it.b[0])) + '" y2="' + f2(Y(it.b[1])) + '" stroke="#000" stroke-width="' + LW[it.lw] + '"' + (it.dash ? ' stroke-dasharray="' + it.dash + '"' : '') + '/>';
      else if (it.k === 'text') g += '<text' + (it.rot ? ' transform="rotate(' + f2(it.rot) + ' ' + f2(X(it.p[0])) + ' ' + f2(Y(it.p[1])) + ')"' : '') + ' x="' + f2(X(it.p[0])) + '" y="' + f2(Y(it.p[1]) + 1) + '" font-size="2.5" font-family="Arial,Helvetica,sans-serif" text-anchor="' + (it.anchor || 'start') + '">' + esc(it.s) + '</text>';
      else if (it.k === 'bubble') {
        const x = X(it.p[0]), y = Y(it.p[1]), dx = X(it.dir[0]) - x, dy = Y(it.dir[1]) - y, L = Math.hypot(dx, dy) || 1, cx = x + dx / L * 3, cy = y + dy / L * 3;
        g += '<circle cx="' + f2(cx) + '" cy="' + f2(cy) + '" r="3" fill="white" stroke="#000" stroke-width="' + LW.grid + '"/><text x="' + f2(cx) + '" y="' + f2(cy + 0.9) + '" font-size="2.6" font-family="Arial,Helvetica,sans-serif" text-anchor="middle">' + esc(it.s) + '</text>';
      }
    }
    const w = (b.maxU - b.minU) / N, h = (b.maxV - b.minV) / N;
    return { defs: DEFS, g, w, h };
  }

  function toSvg(scene, N, opt) { const r = toSvgGroup(scene, N, opt), pad = 5; return { w: r.w + pad * 2, h: r.h + pad * 2, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + f2(r.w + pad * 2) + ' ' + f2(r.h + pad * 2) + '" width="' + f2(r.w + pad * 2) + 'mm" height="' + f2(r.h + pad * 2) + 'mm"><defs>' + r.defs + '</defs><rect width="100%" height="100%" fill="white"/><g transform="translate(' + pad + ',' + pad + ')">' + r.g + '</g></svg>' }; }

  const VNAME = { front: 'Mặt đứng trước', back: 'Mặt đứng sau', right: 'Mặt đứng phải', left: 'Mặt đứng trái' };
  /* khoá view → {scene, name, scale}; 'plan:<tầng>' | 'front|back|left|right' | 'sec:<id>' */
  function sceneForView(doc, key, N) {
    const vk = String(key).startsWith('plan') ? 'plan' : key, vp = doc.viewProp(vk), scale = N || vp.scale || 100, o = { viewProp: vp, scale };
    if (String(key).startsWith('plan')) { const lv = +String(key).split(':')[1] || doc.levels[0].id, l = doc.level(lv); if (!l) return null; return { scene: render(doc, { kind: 'plan', level: lv }, o), name: 'Mặt bằng – ' + l.name, scale }; }
    if (String(key).startsWith('sec:')) { const s = doc.section(+String(key).slice(4)); if (!s) return null; return { scene: render(doc, { kind: 'section', section: s, flip: s.flip }, o), name: s.name, scale }; }
    if (ELEV[key]) return { scene: render(doc, { kind: 'elev', name: key }, o), name: VNAME[key], scale };
    return null;
  }

  /* tờ bản vẽ: khung viền, các viewport, khung tên. o.sel = viewport đang chọn, o.clean = bỏ nét chọn/vùng bắt chuột (khi xuất) */
  function sheetSvg(doc, sh, o) {
    o = o || {}; const [W, H] = doc.sheetSize(sh), boxes = [], t = (x, y, s, size, extra) => '<text x="' + f2(x) + '" y="' + f2(y) + '" font-size="' + size + '" font-family="Arial,Helvetica,sans-serif"' + (extra || '') + '>' + esc(s) + '</text>';
    let g = '', defs = DEFS;
    g += '<rect x="20" y="10" width="' + (W - 30) + '" height="' + (H - 20) + '" fill="none" stroke="#000" stroke-width="0.7"/>';
    sh.views.forEach((vp, i) => {
      const r = sceneForView(doc, vp.view, vp.scale); if (!r) return; const q = toSvgGroup(r.scene, vp.scale), w = q.w, h = q.h, sel = o.sel === vp.id && !o.clean;
      boxes.push({ id: vp.id, x: vp.x, y: vp.y, w: Math.max(w, 40), h: h + 13 });
      g += '<g data-vp="' + vp.id + '" transform="translate(' + f2(vp.x) + ',' + f2(vp.y) + ')">' + (o.clean ? '' : '<rect x="-2" y="-2" width="' + f2(w + 4) + '" height="' + f2(h + 15) + '" fill="transparent"' + (sel ? ' stroke="#2f7dff" stroke-width="0.4" stroke-dasharray="2 1.5"' : '') + '/>') + q.g
        + '<line x1="0" y1="' + f2(h + 3) + '" x2="' + f2(Math.max(w, 40)) + '" y2="' + f2(h + 3) + '" stroke="#000" stroke-width="0.35"/><circle cx="4" cy="' + f2(h + 8.2) + '" r="3.5" fill="white" stroke="#000" stroke-width="0.25"/>' + t(4, h + 9.3, String(i + 1), 3, ' text-anchor="middle"') + t(10, h + 8, r.name, 3.5, ' font-weight="bold"') + t(10, h + 11.6, 'Tỷ lệ 1 : ' + vp.scale, 2.5) + '</g>';
    });
    const bw = 180, bh = 56, bx = W - 10 - bw, by = H - 10 - bh, L = (x1, y1, x2, y2) => '<line x1="' + f2(bx + x1) + '" y1="' + f2(by + y1) + '" x2="' + f2(bx + x2) + '" y2="' + f2(by + y2) + '" stroke="#000" stroke-width="0.35"/>';
    g += '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" fill="white" stroke="#000" stroke-width="0.7"/>' + L(120, 0, 120, bh) + L(0, 16, 120, 16) + L(0, 36, 120, 36) + L(60, 36, 60, bh) + L(120, 18, bw, 18);
    const lab = (x, y, s) => t(bx + x, by + y, s, 2, ' fill="#555"');
    g += lab(2, 4, 'DỰ ÁN') + t(bx + 2, by + 12, sh.project || '', 5.5, ' font-weight="bold"') + lab(2, 20, 'TÊN TỜ BẢN VẼ') + t(bx + 2, by + 30, sh.name || '', 6, ' font-weight="bold"') + lab(2, 40, 'KHÁCH HÀNG') + t(bx + 2, by + 50, sh.client || '', 3.5) + lab(62, 40, 'NGƯỜI VẼ') + t(bx + 62, by + 50, sh.drawnBy || '', 3.5)
      + lab(122, 4, 'NGÀY') + t(bx + 122, by + 13, sh.date || '', 4) + lab(122, 22, 'SỐ HIỆU BẢN VẼ') + t(bx + 150, by + 46, sh.number || '', 9, ' font-weight="bold" text-anchor="middle"') + t(bx + bw - 3, by + bh - 3, sh.size, 2.5, ' text-anchor="end" fill="#555"');
    return { W, H, boxes, defs, g };
  }
  function sheetToSvg(doc, sh) { const r = sheetSvg(doc, sh, { clean: true }); return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r.W + ' ' + r.H + '" width="' + r.W + 'mm" height="' + r.H + 'mm"><defs>' + r.defs + '</defs><rect width="' + r.W + '" height="' + r.H + '" fill="white"/>' + r.g + '</svg>'; }

  const api = { render, toSvgGroup, toSvg, clip, LW, ELEV, sceneForView, sheetSvg, sheetToSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMBim = root.KMBim || {}).draw = api;
})(typeof self !== 'undefined' ? self : globalThis);
