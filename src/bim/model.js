/* BIM tool 3D - mô hình dữ liệu (đơn vị mm, mặt bằng x/y; không phụ thuộc giao diện nên chạy được trong node để test) */
(function (root) {
  'use strict';
  const VERSION = 1, JOIN_TOL = 2;
  const PALETTE = ['#c9a27e', '#7fb3a6', '#a58fd1', '#d98c6a', '#6f9bd1'];
  const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const same = (p, q) => dist(p, q) <= JOIN_TOL;

  const LOC = { center: 'Đường tim tường', ext: 'Mặt hoàn thiện: phía ngoài', int: 'Mặt hoàn thiện: phía trong' };
  const WALL_DEF = () => ({ base: 1, baseOff: 0, top: 'unc', topOff: 0, h: null, loc: 'center', room: true, struct: false, comments: '', mark: '', phase: 'new', phaseDem: 'none' });
  class BimDoc {
    constructor() { this.groups = []; this.walls = []; this.nextId = 1; this.groupSeq = 0; this.name = 'Dự án BIM'; this.levels = [{ id: 1, name: 'Mức 0', elev: 0 }, { id: 2, name: 'Mức 1', elev: 3000 }, { id: 3, name: 'Mức 2', elev: 6000 }]; this.grids = []; this.gridSeq = 0; this.addGroup(); }
    level(id) { return this.levels.find((l) => l.id === id) || this.levels[0]; }
    /* cao độ chân/đỉnh thực của tường (mm): chân = mức + lệch chân; đỉnh = chiều cao tự do hoặc mức đỉnh + lệch đỉnh */
    wallZ(w) {
      const z0 = this.level(w.base).elev + (w.baseOff || 0), g = this.group(w.grp);
      let z1 = w.top === 'unc' || !w.top ? z0 + (w.h > 0 ? w.h : g.heightMm) : this.level(w.top).elev + (w.topOff || 0);
      if (!(z1 - z0 >= 1)) z1 = z0 + 1; return { z0, z1 };
    }
    wallH(w) { const z = this.wallZ(w); return z.z1 - z.z0; }
    /* hai mép của tường theo pháp tuyến trái của đường định vị: [mép trái, mép phải] */
    edges(w) { const h = this.group(w.grp).thickMm / 2, s = w.loc === 'ext' ? -h : w.loc === 'int' ? h : 0; return { eL: h + s, eR: -h + s }; }
    /* ---- nhóm tường: tên, màu, dày, cao. Tên dạng "Tường 220" tự chạy theo độ dày cho tới khi người dùng tự gõ tên ---- */
    addGroup(o) {
      const n = this.groups.length, g = Object.assign({ thickMm: 220, heightMm: 3000, color: PALETTE[n % PALETTE.length], nameCustom: false }, o || {});
      if (!g.name) g.name = 'Tường ' + g.thickMm; g.id = ++this.groupSeq; this.groups.push(g); return g;
    }
    group(id) { return this.groups.find((g) => g.id === id) || null; }
    setGroup(id, patch) {
      const g = this.group(id); if (!g) return; const oldT = g.thickMm;
      if (patch.name !== undefined) g.nameCustom = true;
      Object.assign(g, patch);
      if (patch.thickMm && patch.thickMm !== oldT && patch.name === undefined) {
        const m = /\d+(?:[.,]\d+)?/.exec(g.name || '');
        const auto = g.nameCustom === false && m && /^Tường/.test(g.name);
        if (auto) g.name = 'Tường ' + patch.thickMm;
      }
    }
    groupUsed(id) { return this.walls.some((w) => w.grp === id); }
    removeGroup(id) { if (this.groups.length <= 1 || this.groupUsed(id)) return false; this.groups = this.groups.filter((g) => g.id !== id); return true; }
    duplicateName(id) { const g = this.group(id); if (!g) return false; const k = (s) => String(s).trim().toLowerCase(); return this.groups.some((o) => o.id !== id && k(o.name) === k(g.name)); }
    /* ---- tường: đoạn thẳng a→b (đường tim) thuộc một nhóm ---- */
    addWall(a, b, grp) {
      if (dist(a, b) < 1) return null;
      const g = this.group(grp) || this.groups[0], w = Object.assign({ id: this.nextId++, a: [a[0], a[1]], b: [b[0], b[1]], grp: g.id }, WALL_DEF(), { base: this.levels[0].id }); this.walls.push(w); return w;
    }
    wall(id) { return this.walls.find((w) => w.id === id) || null; }
    removeWalls(ids) { const s = new Set(ids); const n = this.walls.length; this.walls = this.walls.filter((w) => !s.has(w.id)); return n - this.walls.length; }
    /* sửa thông số thể hiện của các tường (patch: base, baseOff, top, topOff, h, loc, room, struct, comments, mark, phase, phaseDem) */
    setWallProps(ids, patch) {
      const set = new Set(ids), P = {}; const num = (v) => (Number.isFinite(+v) ? +v : 0);
      for (const k of Object.keys(patch)) {
        const v = patch[k];
        if (k === 'base') P.base = this.level(+v).id; else if (k === 'top') P.top = v === 'unc' ? 'unc' : this.level(+v).id;
        else if (k === 'baseOff' || k === 'topOff') P[k] = num(v); else if (k === 'h') P.h = +v > 0 ? +v : null;
        else if (k === 'loc') P.loc = LOC[v] ? v : 'center'; else if (k === 'room' || k === 'struct') P[k] = !!v;
        else if (k === 'comments' || k === 'mark' || k === 'phase' || k === 'phaseDem') P[k] = String(v);
      }
      for (const w of this.walls) if (set.has(w.id)) Object.assign(w, P);
    }
    /* ---- lưới trục: đoạn thẳng (a→b) hoặc cung đi qua 3 điểm (a, b, c nằm trên cung); tên tự tăng 1,2,3 / A,B,C ---- */
    nextGridName() {
      const last = this.grids.length ? this.grids[this.grids.length - 1].name : null; if (last === null) return '1';
      let n = last; for (let i = 0; i < 5000; i++) { n = incName(n); if (!this.grids.some((g) => g.name === n)) return n; } return String(this.gridSeq + 1);
    }
    addGrid(o) {
      if (dist(o.a, o.b) < 1) return null; const g = { id: ++this.gridSeq, kind: o.kind === 'arc' ? 'arc' : 'line', name: o.name || this.nextGridName(), a: o.a.slice(), b: o.b.slice(), bub: [false, true] };
      if (g.kind === 'arc') g.c = o.c.slice(); this.grids.push(g); return g;
    }
    grid(id) { return this.grids.find((g) => g.id === id) || null; }
    removeGrid(id) { const n = this.grids.length; this.grids = this.grids.filter((g) => g.id !== id); return n - this.grids.length; }
    gridNameTaken(id, name) { return this.grids.some((g) => g.id !== id && g.name === name); }
    gridPoints(g) { return g.kind === 'arc' ? arcPoints(g.a, g.b, g.c).points : [g.a, g.b]; }
    /* dời đầu mút 'a'|'b' của tường tới p; các tường khác đang nối ở đúng điểm đó dời theo. Trả về false nếu tường sẽ co lại dưới 1 mm */
    endpointGroup(id, end) { const w = this.wall(id); if (!w) return []; const P = w[end], out = [[w, end]]; for (const o of this.walls) { if (o === w) continue; if (same(o.a, P)) out.push([o, 'a']); else if (same(o.b, P)) out.push([o, 'b']); } return out; }
    moveEndpoint(id, end, p) {
      const list = this.endpointGroup(id, end); for (const [o, e] of list) if (dist(o[e === 'a' ? 'b' : 'a'], p) < 1) return false;
      for (const [o, e] of list) o[e] = [p[0], p[1]]; return true;
    }
    setWallsGroup(ids, grp) { if (!this.group(grp)) return; for (const w of this.walls) if (ids.includes(w.id)) w.grp = grp; }
    length(w) { return dist(w.a, w.b); }
    /* thống kê */
    stats(ids) {
      const set = ids ? new Set(ids) : null; let len = 0, area = 0, vol = 0, n = 0;
      for (const w of this.walls) { if (set && !set.has(w.id)) continue; const g = this.group(w.grp), L = this.length(w), H = this.wallH(w); len += L; area += (L / 1000) * (H / 1000); vol += (L / 1000) * (H / 1000) * (g.thickMm / 1000); n++; }
      return { count: n, lengthMm: len, areaM2: area, volM3: vol };
    }
    /* ---- hình bao mặt bằng của tường: 4 góc [aL, bL, bR, aR]; chỗ hai tường gặp nhau ở đầu mút thì cắt vát (mitre) cho kín góc ---- */
    wallPolygon(w, useA, useB) {
      const { eL, eR } = this.edges(w), L = this.length(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]];
      const aL = [w.a[0] + n[0] * eL, w.a[1] + n[1] * eL], aR = [w.a[0] + n[0] * eR, w.a[1] + n[1] * eR], bL = [w.b[0] + n[0] * eL, w.b[1] + n[1] * eL], bR = [w.b[0] + n[0] * eR, w.b[1] + n[1] * eR];
      const P = { aL, aR, bL, bR }, ja = useA === false ? null : this._join(w, 'a'), jb = useB === false ? null : this._join(w, 'b');
      if (ja) { P.aL = ja.left; P.aR = ja.right; }
      if (jb) { P.bR = jb.left; P.bL = jb.right; }   // ở đầu b, "trái" theo hướng đi ra khỏi điểm nối chính là cạnh phải của tường
      return [P.aL, P.bL, P.bR, P.aR];
    }
    /* đầu mút end ('a'|'b') của w gặp đúng một tường khác ở đầu mút của nó → hai góc cắt vát; ngược lại null (cụt) */
    _join(w, end) {
      const P = w[end], others = [];
      for (const o of this.walls) { if (o === w) continue; if (same(o.a, P)) others.push({ o, dir: 'a' }); else if (same(o.b, P)) others.push({ o, dir: 'b' }); }
      if (others.length !== 1) return null;
      const o = others[0].o, oe = others[0].dir, far = oe === 'a' ? o.b : o.a, farW = end === 'a' ? w.b : w.a;
      const dA = norm([farW[0] - P[0], farW[1] - P[1]]), dB = norm([far[0] - P[0], far[1] - P[1]]);
      const hA = this.group(w.grp).thickMm / 2, hB = this.group(o.grp).thickMm / 2, eA = this.edges(w), eB = this.edges(o);
      const nA = [-dA[1], dA[0]], nB = [-dB[1], dB[0]];
      const loA = end === 'a' ? eA.eL : -eA.eR, roA = end === 'a' ? eA.eR : -eA.eL, loB = oe === 'a' ? eB.eL : -eB.eR, roB = oe === 'a' ? eB.eR : -eB.eL; // mép trái/phải tính theo hướng đi ra khỏi điểm nối
      const left = lineHit(add(P, mul(nA, loA)), dA, add(P, mul(nB, roB)), dB), right = lineHit(add(P, mul(nA, roA)), dA, add(P, mul(nB, loB)), dB);
      if (!left || !right) return null;
      const lim = 4 * Math.max(hA, hB) + 1;
      if (dist(left, P) > lim * 1.5 || dist(right, P) > lim * 1.5) return null; // góc quá nhọn: để cụt, tránh mũi nhọn dài
      return { left, right, other: o };
    }
    /* khoảng cao độ [z0,z1] mà tường w chồng lên tường nối ở đầu end; ngoài khoảng này đầu tường cắt vuông góc (không vát) */
    joinRange(w, end) { const j = this._join(w, end); if (!j) return null; const a = this.wallZ(w), b = this.wallZ(j.other), lo = Math.max(a.z0, b.z0), hi = Math.min(a.z1, b.z1); return hi - lo > 0.5 ? [lo, hi] : null; }
    /* chia tường thành các khối theo chiều cao: chỗ giao với tường khác thì vát góc, phần nhô ra ngoài thì cắt vuông góc */
    wallSlabs(w) {
      const z = this.wallZ(w), ra = this.joinRange(w, 'a'), rb = this.joinRange(w, 'b'), br = [z.z0, z.z1];
      for (const r of [ra, rb]) if (r) for (const v of r) if (v > z.z0 + 0.5 && v < z.z1 - 0.5) br.push(v);
      br.sort((x, y) => x - y); const out = [];
      for (let i = 0; i + 1 < br.length; i++) {
        const lo = br[i], hi = br[i + 1]; if (hi - lo < 0.5) continue; const m = (lo + hi) / 2, ua = !!ra && m >= ra[0] && m <= ra[1], ub = !!rb && m >= rb[0] && m <= rb[1], last = out[out.length - 1];
        if (last && last.ua === ua && last.ub === ub) { last.z1 = hi; continue; }
        out.push({ z0: lo, z1: hi, ua, ub });
      }
      for (const o of out) o.poly = this.wallPolygon(w, o.ua, o.ub); return out;
    }
    toJSON() { return { grids: this.grids, gridSeq: this.gridSeq, version: VERSION, name: this.name, nextId: this.nextId, groupSeq: this.groupSeq, groups: this.groups, walls: this.walls, levels: this.levels }; }
    static fromJSON(data) {
      const d = new BimDoc(); if (!data) return d;
      d.groups = (data.groups && data.groups.length ? data.groups : d.groups).map((g) => Object.assign({}, g)); if (data.levels && data.levels.length) d.levels = data.levels.map((l) => Object.assign({}, l)); d.walls = (data.walls || []).map((w) => Object.assign(WALL_DEF(), w, { a: w.a.slice(), b: w.b.slice() }));
      d.nextId = data.nextId || (d.walls.reduce((m, w) => Math.max(m, w.id), 0) + 1); d.groupSeq = data.groupSeq || d.groups.reduce((m, g) => Math.max(m, g.id), 0); d.name = data.name || d.name;
      d.grids = (data.grids || []).map((g) => Object.assign({ bub: [false, true] }, g)); d.gridSeq = data.gridSeq || d.grids.reduce((m, g) => Math.max(m, g.id), 0);
      for (const w of d.walls) { if (!d.group(w.grp)) w.grp = d.groups[0].id; if (!d.levels.some((l) => l.id === w.base)) w.base = d.levels[0].id; }
      return d;
    }
  }
  function incName(n) {
    if (/^\d+$/.test(n)) return String(+n + 1);
    const m = /^(.*?)(\d+)$/.exec(n); if (m) return m[1] + (+m[2] + 1);
    if (/^[A-Za-z]$/.test(n)) return n === 'Z' ? 'AA' : n === 'z' ? 'aa' : String.fromCharCode(n.charCodeAt(0) + 1);
    return n + '1';
  }
  /* cung đi qua đầu a, cuối b và điểm c nằm trên cung, lấy mẫu mỗi ≤10° */
  function arcPoints(a, b, c) {
    const d = 2 * (a[0] * (c[1] - b[1]) + c[0] * (b[1] - a[1]) + b[0] * (a[1] - c[1])); if (Math.abs(d) < 1e-6) return { points: [a, b], closed: false };
    const sq = (p) => p[0] * p[0] + p[1] * p[1], ux = (sq(a) * (c[1] - b[1]) + sq(c) * (b[1] - a[1]) + sq(b) * (a[1] - c[1])) / d, uy = (sq(a) * (b[0] - c[0]) + sq(c) * (a[0] - b[0]) + sq(b) * (c[0] - a[0])) / d, cen = [ux, uy], r = dist(cen, a);
    const TP = 2 * Math.PI, nm = (x) => { x %= TP; return x < 0 ? x + TP : x; }, ang = (q) => Math.atan2(q[1] - cen[1], q[0] - cen[0]), ta = ang(a), ccw = nm(ang(b) - ta), mid = nm(ang(c) - ta), sweep = mid <= ccw ? ccw : -(TP - ccw), n = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 18))), out = [];
    for (let i = 0; i <= n; i++) { const t = ta + sweep * i / n; out.push(i === n ? b : [cen[0] + r * Math.cos(t), cen[1] + r * Math.sin(t)]); } out[0] = a;
    return { points: out, closed: false };
  }
  function norm(v) { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; }
  function add(p, q) { return [p[0] + q[0], p[1] + q[1]]; }
  function mul(v, s) { return [v[0] * s, v[1] * s]; }
  function lineHit(p1, d1, p2, d2) { const den = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(den) < 1e-6) return null; const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den; return [p1[0] + d1[0] * t, p1[1] + d1[1] * t]; }
  /* điểm gần nhất trên đoạn a-b với p */
  function nearestOnSeg(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-9) return a.slice(); const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return [a[0] + dx * u, a[1] + dy * u]; }
  /* giao của tia (o, hướng d đơn vị) với đoạn a-b: trả {p, t} với t>0, hoặc null */
  function rayHitSeg(o, d, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], den = d[0] * vy - d[1] * vx; if (Math.abs(den) < 1e-9) return null; const wx = a[0] - o[0], wy = a[1] - o[1], u = (wx * d[1] - wy * d[0]) / den, t = (wx * vy - wy * vx) / den; if (u < -1e-9 || u > 1 + 1e-9 || t <= 1e-6) return null; return { p: [o[0] + d[0] * t, o[1] + d[1] * t], t }; }
  const api = { BimDoc, LOC, arcPoints, VERSION, PALETTE, nearestOnSeg, rayHitSeg, dist };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMBim = root.KMBim || {}).model = api;
})(typeof self !== 'undefined' ? self : globalThis);
