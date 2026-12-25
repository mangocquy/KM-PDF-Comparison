/* BIM tool 3D - mô hình dữ liệu (đơn vị mm, mặt bằng x/y; không phụ thuộc giao diện nên chạy được trong node để test) */
(function (root) {
  'use strict';
  const VERSION = 1, JOIN_TOL = 2;
  const PALETTE = ['#c9a27e', '#7fb3a6', '#a58fd1', '#d98c6a', '#6f9bd1'];
  const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const same = (p, q) => dist(p, q) <= JOIN_TOL;

  const DEF_VR = { top: { lv: 'assoc', off: 3000 }, cut: { off: 2600 }, bot: { lv: 'assoc', off: 0 }, depth: { lv: 'assoc', off: 0 } };
  const LOC = { center: 'Đường tim tường', coreC: 'Đường tim lõi', ext: 'Mặt hoàn thiện: phía ngoài', int: 'Mặt hoàn thiện: phía trong', coreExt: 'Mặt lõi: phía ngoài', coreInt: 'Mặt lõi: phía trong' };
  /* ---- cấu tạo tường nhiều lớp (như Edit Assembly của Revit): lớp xếp từ phía NGOÀI vào phía TRONG; lõi nằm giữa hai ranh giới lõi ---- */
  const WMATS = { 'Bê tông': '#b9a98f', 'Gạch': '#c97b5a', 'Vữa trát': '#d9d2c3', 'Sơn': '#f4f1e8', 'Gạch ốp': '#8fb0c2', 'Thạch cao': '#e6e3dc', 'Cách nhiệt': '#e8d27a', 'Khe khí': '#dcebf2', 'Màng chống thấm': '#33363f', 'Gỗ': '#a9743f', 'Đá granite': '#8d8d93', 'Kính': '#8fb8d8', 'Thép': '#7f8a99' };
  const LAYER_FN = { struct: 'Kết cấu [1]', subst: 'Lớp nền [2]', therm: 'Cách nhiệt / Khe khí [3]', memb: 'Màng chống thấm', fin1: 'Hoàn thiện 1 [4]', fin2: 'Hoàn thiện 2 [5]' };
  /* mẫu gạch (hatch) của vật liệu ở mức chi tiết Mịn: [góc độ, bước mm] */
  const HATCH = { 'Gạch': [45, 70], 'Bê tông': [45, 110], 'Gỗ': [0, 60], 'Cách nhiệt': [45, 45], 'Thép': [45, 35], 'Đá granite': [-45, 90], 'Gạch ốp': [-45, 50] };
  /* các đoạn song song góc ang, bước sp, cắt vào đa giác lồi poly */
  function hatchLines(poly, ang, sp) {
    const a = ang * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]], pr = poly.map((p) => p[0] * n[0] + p[1] * n[1]), lo = Math.min(...pr), hi = Math.max(...pr), out = [];
    for (let c = Math.ceil(lo / sp) * sp; c < hi; c += sp) { const hit = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], e0 = pr[i], e1 = pr[(i + 1) % poly.length]; if ((e0 - c) * (e1 - c) < 0) { const t = (c - e0) / (e1 - e0); hit.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } if (hit.length >= 2) out.push([hit[0], hit[1]]); }
    return out;
  }
  const WALL_PRESETS = [
    { name: 'Tường gạch đơn 110 + trát 2 mặt 10 (130)', color: '#c97b5a', heightMm: 3000, func: 'int', layers: [{ fn: 'fin1', mat: 'Vữa trát', thick: 10 }, { fn: 'struct', mat: 'Gạch', thick: 110, struct: true }, { fn: 'fin1', mat: 'Vữa trát', thick: 10 }], core: [1, 2] },
    { name: 'Tường gạch đôi 220 + trát 2 mặt 10 (240)', color: '#b5654a', heightMm: 3000, func: 'ext', layers: [{ fn: 'fin1', mat: 'Vữa trát', thick: 10 }, { fn: 'struct', mat: 'Gạch', thick: 220, struct: true }, { fn: 'fin1', mat: 'Vữa trát', thick: 10 }], core: [1, 2] },
  ];
  const PRESET_V = 2;
  const WALL_FN = { ext: 'Ngoại thất', int: 'Nội thất', found: 'Móng', retain: 'Tường chắn', soffit: 'Diềm mái', core: 'Lõi - giếng' };
  const WALL_DEF = () => ({ base: 1, baseOff: 0, top: 'unc', topOff: 0, h: null, loc: 'center', room: true, struct: false, comments: '', mark: '', phase: 'new', phaseDem: 'none' });
  class BimDoc {
    constructor() { this.groups = []; this.walls = []; this.nextId = 1; this.groupSeq = 0; this.name = 'Dự án BIM'; this.levels = [{ id: 1, name: 'Tầng 1', elev: 0 }]; this.grids = []; this.gridSeq = 0; this.dims = []; this.dimSeq = 0; this.viewRanges = {}; this.viewProps = {}; this.openings = []; this.floors = []; this.columns = []; this.sections = []; this.sheets = []; this.types = defaultTypes(); this.stairs = []; this.railings = []; this.rooms = []; this.areas = []; this.seps = []; this.schedules = []; this.notes = []; this.comps = []; this.mlines = []; this.refs = []; this.texts3d = []; this.shafts = []; this.unders = []; this.mgroups = []; this.joins = []; this.joinOff = []; this.curtains = []; this.eseq = { open: 0, floor: 0, col: 0, sec: 0, sheet: 0, stair: 0, rail: 0, room: 0, area: 0, sep: 0, sched: 0, note: 0, comp: 0, mline: 0, ref: 0, t3d: 0, shaft: 0, curt: 0, und: 0, mgrp: 0 }; this.addGroup(); this.addPresets(); this.presetsV = PRESET_V; }
    level(id) { return this.levels.find((l) => l.id === id) || this.levels[0]; }
    /* cao độ chân/đỉnh thực của tường (mm): chân = mức + lệch chân; đỉnh = chiều cao tự do hoặc mức đỉnh + lệch đỉnh */
    wallZ(w) {
      const z0 = this.level(w.base).elev + (w.baseOff || 0), g = this.group(w.grp);
      let z1 = w.top === 'unc' || !w.top ? z0 + (w.h > 0 ? w.h : g.heightMm) : this.level(w.top).elev + (w.topOff || 0);
      let z0b = z0; const fa = w.attBase && this.floors.find((f) => f.id === w.attBase), ft = w.attTop && this.floors.find((f) => f.id === w.attTop);
      if (fa) z0b = this.floorZ(fa).z1; if (ft) z1 = this.floorZ(ft).z0; /* gắn đáy lên mặt sàn, gắn đỉnh vào mặt dưới sàn/trần/mái */
      if (!(z1 - z0b >= 1)) z1 = z0b + 1; return { z0: z0b, z1 };
    }
    wallH(w) { const z = this.wallZ(w); return z.z1 - z.z0; }
    /* hai mép của tường theo pháp tuyến trái của đường định vị: [mép trái, mép phải] */
    /* cạnh hai mặt tường so với đường định vị: eL (phía ngoài, +pháp tuyến) và eR (phía trong); phụ thuộc cấu tạo lớp và đường định vị (tim, mặt, lõi) */
    edges(w) { const g = this.group(w.grp), T = g.thickMm, c = this.corePos(g), p = w.loc === 'ext' ? 0 : w.loc === 'int' ? T : w.loc === 'coreC' ? (c.e0 + c.e1) / 2 : w.loc === 'coreExt' ? c.e0 : w.loc === 'coreInt' ? c.e1 : T / 2; return { eL: p, eR: p - T }; }
    /* đảm bảo nhóm có danh sách lớp (dữ liệu cũ chỉ có thickMm) */
    layersOf(g) { if (!g.layers || !g.layers.length) g.layers = [{ fn: 'struct', mat: 'Bê tông', thick: g.thickMm, wraps: false, struct: true, variable: false }]; if (!g.core || g.core.length !== 2) g.core = [0, g.layers.length]; return g.layers; }
    /* khoảng cách từ mặt ngoài tới hai ranh giới lõi */
    corePos(g) { const L = this.layersOf(g); let e0 = 0, e1 = 0; L.forEach((l, i) => { if (i < g.core[0]) e0 += l.thick; if (i < g.core[1]) e1 += l.thick; }); return { e0, e1, T: g.thickMm }; }
    /* thay toàn bộ cấu tạo lớp của nhóm; kiểm tra hợp lệ, độ dày tổng cập nhật; false nếu sai */
    setLayers(id, layers, core) {
      const g = this.group(id); if (!g || !Array.isArray(layers) || !layers.length) return false;
      const L = layers.map((l) => ({ fn: LAYER_FN[l.fn] ? l.fn : 'struct', mat: String(l.mat || 'Bê tông'), thick: +l.thick, wraps: !!l.wraps, struct: !!l.struct, variable: !!l.variable }));
      if (L.some((l) => !(l.thick >= 0) || !isFinite(l.thick)) || L.some((l) => l.fn !== 'memb' && l.thick <= 0)) return false;
      const T = L.reduce((a, l) => a + l.thick, 0); if (!(T >= 1)) return false; const c = (core || [0, L.length]).map((x) => Math.max(0, Math.min(L.length, Math.round(x)))); if (c[1] < c[0]) return false;
      const oldT = g.thickMm; g.layers = L; g.core = c; g.thickMm = Math.round(T * 100) / 100;
      if (g.thickMm !== oldT && g.nameCustom === false && /^Tường/.test(g.name || '')) g.name = 'Tường ' + g.thickMm; return true;
    }
    /* hình học các lớp trên mặt bằng: fills (đa giác từng lớp) và lines (ranh giới giữa các lớp, đã cắt ở chỗ cửa) */
    layerGeom(w, single) {
      const g = this.group(w.grp), L = this.layersOf(g), T = g.thickMm, P = this.wallPolygon(w), lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], fills = [], lines = [];
      if ((L.length < 2 && !single) || !(T > 0)) return { fills, lines }; const len = this.length(w), u = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len], ops = this.openingsOf(w.id).map((o) => [o.t - o.w / 2, o.t + o.w / 2]).sort((x, y) => x[0] - y[0]);
      let acc = 0; for (let i = 0; i < L.length; i++) {
        const f0 = acc / T; acc += L[i].thick; const f1 = acc / T; if (L[i].thick > 0) fills.push({ poly: [lerp(P[0], P[3], f0), lerp(P[1], P[2], f0), lerp(P[1], P[2], f1), lerp(P[0], P[3], f1)], color: WMATS[L[i].mat] || '#b9a98f', mat: L[i].mat, i });
        if (i < L.length - 1 && f1 > 1e-6 && f1 < 1 - 1e-6) { const A = lerp(P[0], P[3], f1), B = lerp(P[1], P[2], f1), pr = (q) => (q[0] - w.a[0]) * u[0] + (q[1] - w.a[1]) * u[1], t0 = pr(A), t1 = pr(B), at = (t) => lerp(A, B, (t - t0) / ((t1 - t0) || 1)); let cur = t0; for (const [o0, o1] of ops) { if (o0 > cur + 0.5) lines.push([at(cur), at(Math.min(o0, t1))]); cur = Math.max(cur, o1); } if (t1 > cur + 0.5) lines.push([at(cur), B]); }
      }
      return { fills, lines };
    }
    /* ---- nhóm tường: tên, màu, dày, cao. Tên dạng "Tường 220" tự chạy theo độ dày cho tới khi người dùng tự gõ tên ---- */
    addGroup(o) {
      const n = this.groups.length, g = Object.assign({ thickMm: 220, heightMm: 3000, color: PALETTE[n % PALETTE.length], nameCustom: false }, o || {});
      if (!g.name) g.name = 'Tường ' + g.thickMm; g.id = ++this.groupSeq; this.groups.push(g); return g;
    }
    /* thư viện mẫu tường dựng sẵn (như danh sách Type của Revit); chỉ thêm mẫu chưa có tên trùng */
    addPresets() {
      for (const P of WALL_PRESETS) {
        if (this.groups.some((g) => g.name === P.name)) continue; const T = P.layers.reduce((a, l) => a + l.thick, 0), g = this.addGroup({ name: P.name, nameCustom: true, heightMm: P.heightMm || 3000, thickMm: T, color: P.color, func: P.func || 'int' });
        this.setLayers(g.id, P.layers, P.core);
      }
    }
    group(id) { const g = this.groups.find((x) => x.id === id) || null; if (g && !g.layers) this.layersOf(g); return g; }
    setGroup(id, patch) {
      const g = this.group(id); if (!g) return; const oldT = g.thickMm;
      if (patch.name !== undefined) g.nameCustom = true;
      Object.assign(g, patch); if (patch.thickMm && patch.thickMm !== oldT && g.layers && g.layers.length) { const L = g.layers, f = patch.thickMm / (L.reduce((a, l) => a + l.thick, 0) || 1); for (const l of L) l.thick = Math.round(l.thick * f * 100) / 100; }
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
    removeWalls(ids) { const s = new Set(ids); const n = this.walls.length; this.walls = this.walls.filter((w) => !s.has(w.id)); this.openings = this.openings.filter((o) => !s.has(o.wall)); return n - this.walls.length; }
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
    /* ---- phạm vi nhìn (View Range) của mặt bằng theo từng mức: mặt trên, mặt cắt, mặt dưới, độ sâu nhìn; lv 'assoc' = mức của chính mặt bằng ---- */
    viewRange(lvId) { const d = JSON.parse(JSON.stringify(DEF_VR)), v = this.viewRanges[lvId]; if (v) for (const k of Object.keys(d)) if (v[k]) Object.assign(d[k], v[k]); return d; }
    vrZ(lvId, vr) {
      vr = vr || this.viewRange(lvId); const at = (o) => (o.lv === 'assoc' || o.lv === undefined ? this.level(lvId).elev : this.level(+o.lv).elev) + (+o.off || 0);
      return { top: at(vr.top), cut: this.level(lvId).elev + (+vr.cut.off || 0), bot: at(vr.bot), depth: at(vr.depth) };
    }
    /* lỗi nếu thứ tự không đúng: mặt trên ≥ mặt cắt ≥ mặt dưới ≥ độ sâu nhìn */
    vrError(lvId, vr) {
      const z = this.vrZ(lvId, vr); if (z.top < z.cut) return 'Mặt trên phải cao hơn hoặc bằng mặt cắt.'; if (z.cut < z.bot) return 'Mặt cắt phải cao hơn hoặc bằng mặt dưới.'; if (z.bot < z.depth) return 'Mặt dưới phải cao hơn hoặc bằng độ sâu nhìn.'; return '';
    }
    viewProp(key) { return Object.assign({ scale: 100, detail: 'medium', discipline: 'Kiến trúc', phaseFilter: 'all', comments: '' }, this.viewProps[key]); }
    setViewProp(key, patch) { this.viewProps[key] = Object.assign({}, this.viewProps[key], patch); }
    nextLevelName() { let n = this.levels.length + 1; while (this.levels.some((l) => l.name === 'Tầng ' + n)) n++; return 'Tầng ' + n; }
    addLevel(elev, name) { elev = Math.round(+elev); if (!Number.isFinite(elev) || this.levels.some((l) => Math.abs(l.elev - elev) < 1)) return null; const l = { id: Math.max(0, ...this.levels.map((x) => x.id)) + 1, name: name || this.nextLevelName(), elev }; this.levels.push(l); this.levels.sort((p, q) => p.elev - q.elev); return l; }
    setLevel(id, p) { const l = this.levels.find((x) => x.id === id); if (!l) return false; const nm = p.name === undefined ? l.name : String(p.name).trim(), el = p.elev === undefined ? l.elev : Math.round(+p.elev); if (!nm || !Number.isFinite(el) || this.levels.some((x) => x.id !== id && (x.name === nm || Math.abs(x.elev - el) < 1))) return false; l.name = nm; l.elev = el; this.levels.sort((a, b) => a.elev - b.elev); return applyExtra(l, p, ['comments', 'story']); }
    levelUsed(id) { return this.walls.filter((w) => w.base === id || w.top === id).length + this.floors.filter((f) => f.base === id).length + this.columns.filter((c) => c.base === id || c.top === id).length; }
    removeLevel(id) { if (this.levels.length <= 1 || this.levelUsed(id) || !this.levels.some((l) => l.id === id)) return false; this.levels = this.levels.filter((l) => l.id !== id); delete this.viewRanges[id]; delete this.viewProps['plan' + id]; return true; }
    renameLevel(id, name) { name = String(name || '').trim(); if (!name || this.levels.some((l) => l.id !== id && l.name === name)) return false; this.level(id).name = name; return true; }
    setViewRange(lvId, vr) { if (this.vrError(lvId, vr)) return false; this.viewRanges[lvId] = JSON.parse(JSON.stringify(vr)); return true; }
    /* tường w trong mặt bằng mức lvId: 'cut' (bị mặt cắt cắt qua - nét đậm), 'proj' (thấy trong phạm vi chính), 'beyond' (thấy trong độ sâu nhìn), hoặc null (không hiện) */
    planClass(w, lvId, z) { return this.classZ(this.wallZ(w), lvId, z); }
    classZ(t, lvId, z) {
      z = z || this.vrZ(lvId); if (t.z1 <= z.depth + 0.01 || t.z0 >= z.top - 0.01) return null;
      if (t.z0 <= z.cut + 0.01 && t.z1 > z.cut + 0.01) return 'cut'; if (t.z1 > z.bot + 0.01) return 'proj'; return 'beyond';
    }
    /* đầu tường (a|b) có nối với tường khác không: dùng để bỏ nét chắn ở chỗ hai tường nối nhau trong bản vẽ 2D */
    /* tường duy nhất gặp w ở đầu end (null nếu không có hoặc có nhiều hơn một) */
    cornerOther(w, end) { const P = w[end], os = []; for (const o of this.walls) { if (o === w) continue; if (same(o.a, P)) os.push({ o, end: 'a' }); else if (same(o.b, P)) os.push({ o, end: 'b' }); } return os.length === 1 ? os[0] : null; }
    /* kiểu nối góc kiểu Revit: mitre | butt (w dừng ở mặt tường kia) | thru (w chạy xuyên, tường kia dừng ở mặt w) | square | none (không nối) */
    setWallJoin(id, end, type) {
      const w = this.wall(id); if (!w || (end !== 'a' && end !== 'b') || !['mitre', 'butt', 'thru', 'square', 'none'].includes(type)) return false;
      const k = end === 'a' ? 'jA' : 'jB', c = this.cornerOther(w, end), pair = { mitre: 'mitre', butt: 'thru', thru: 'butt', square: 'square', none: 'none' };
      const put = (x, e, t) => { const kk = e === 'a' ? 'jA' : 'jB'; if (t === 'mitre') delete x[kk]; else x[kk] = t; };
      put(w, end, type); if (c) put(c.o, c.end, pair[type]); return true;
    }
    wallJoinType(id, end) { const w = this.wall(id); return (w && w[end === 'a' ? 'jA' : 'jB']) || 'mitre'; }
    isJoined(w, end) { return !!this._join(w, end); }
    /* ---- kích thước (annotate): tham chiếu là cạnh tường (0 mặt trái, 1 đầu b, 2 mặt phải, 3 đầu a) hoặc lưới trục; số đo tự cập nhật khi tường dời ---- */
    refLine(r) {
      if (!r) return null;
      if (r.t === 'g') { const g = this.grid(r.id); return g ? { a: g.a, b: g.b } : null; }
      const w = this.wall(r.id); if (!w) return null; const P = this.wallPolygon(w); return { a: P[r.e], b: P[(r.e + 1) % 4] };
    }
    addDim(o) { if (!o || !o.refs || o.refs.length !== 2) return null; const d = { id: ++this.dimSeq, kind: o.kind === 'linear' ? 'linear' : 'aligned', refs: o.refs.map((r) => Object.assign({}, r)), p: o.p.slice() }; if (!this.dimGeom(d)) { this.dimSeq--; return null; } this.dims.push(d); return d; }
    dim(id) { return this.dims.find((d) => d.id === id) || null; }
    removeDim(id) { const n = this.dims.length; this.dims = this.dims.filter((d) => d.id !== id); return n - this.dims.length; }
    /* hình học kích thước: q1→q2 là đường kích thước, e1/e2 là đường gióng từ tham chiếu, value là số đo (mm); null nếu tham chiếu không còn hoặc số đo ~ 0 */
    dimGeom(d) {
      const L1 = this.refLine(d.refs[0]), L2 = this.refLine(d.refs[1]); if (!L1 || !L2) return null; const mid = (L) => [(L.a[0] + L.b[0]) / 2, (L.a[1] + L.b[1]) / 2]; let q1, q2, value;
      if (d.kind === 'linear') {
        const m1 = mid(L1), m2 = mid(L2), ax = Math.abs(m2[0] - m1[0]) >= Math.abs(m2[1] - m1[1]) ? 0 : 1, ot = 1 - ax;
        const co = (L, m) => (Math.abs(L.b[ax] - L.a[ax]) < Math.abs(L.b[ot] - L.a[ot]) * 0.02 ? L.a[ax] : m[ax]), c1 = co(L1, m1), c2 = co(L2, m2); value = c2 - c1;
        q1 = ax === 0 ? [c1, d.p[1]] : [d.p[0], c1]; q2 = ax === 0 ? [c2, d.p[1]] : [d.p[0], c2];
      } else {
        const dx = L1.b[0] - L1.a[0], dy = L1.b[1] - L1.a[1], Ln = Math.hypot(dx, dy) || 1, u = [dx / Ln, dy / Ln], n = [-u[1], u[0]], P1 = mid(L1), P2 = mid(L2); value = (P2[0] - P1[0]) * n[0] + (P2[1] - P1[1]) * n[1];
        const t = (d.p[0] - P1[0]) * u[0] + (d.p[1] - P1[1]) * u[1]; q1 = [P1[0] + u[0] * t, P1[1] + u[1] * t]; q2 = [q1[0] + n[0] * value, q1[1] + n[1] * value];
      }
      if (Math.abs(value) < 1) return null;
      return { q1, q2, e1: nearestOnSeg(q1, L1.a, L1.b), e2: nearestOnSeg(q2, L2.a, L2.b), value: Math.abs(value) };
    }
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
      let tw = w[end === 'a' ? 'jA' : 'jB'] || 'mitre', to = o[oe === 'a' ? 'jA' : 'jB'] || 'mitre';
      if (tw === 'none' || to === 'none') return null;
      const comp = { butt: 'thru', thru: 'butt', square: 'square', mitre: 'mitre' }; if (tw === 'mitre' && to !== 'mitre') tw = comp[to]; else if (to === 'mitre' && tw !== 'mitre') to = comp[tw];
      let left, right;
      if (tw === 'mitre') { left = lineHit(add(P, mul(nA, loA)), dA, add(P, mul(nB, roB)), dB); right = lineHit(add(P, mul(nA, roA)), dA, add(P, mul(nB, loB)), dB); }
      else {
        const dn = dA[0] * nB[0] + dA[1] * nB[1], offs = [loB, roB], off = tw === 'butt' ? (dn >= 0 ? Math.max(...offs) : Math.min(...offs)) : (dn * offs[0] <= dn * offs[1] ? offs[0] : offs[1]);   // butt: mặt gần của tường kia; thru/square: mép ngoài
        const X = add(P, mul(nB, off)); left = lineHit(add(P, mul(nA, loA)), dA, X, dB); right = lineHit(add(P, mul(nA, roA)), dA, X, dB);
        if (left && right && tw !== 'butt') { /* xuyên: không giới hạn góc nhọn */ }
      }
      if (!left || !right) return null;
      if (tw !== 'mitre') return { left, right, other: o, kind: tw };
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
    toJSON() { return { types: this.types, openings: this.openings, floors: this.floors, stairs: this.stairs, railings: this.railings, rooms: this.rooms, areas: this.areas, seps: this.seps, schedules: this.schedules, notes: this.notes, comps: this.comps, mlines: this.mlines, refs: this.refs, texts3d: this.texts3d, shafts: this.shafts, unders: this.unders, mgroups: this.mgroups, joins: this.joins, joinOff: this.joinOff, curtains: this.curtains, columns: this.columns, sections: this.sections, sheets: this.sheets, eseq: this.eseq, viewProps: this.viewProps, viewRanges: this.viewRanges, dims: this.dims, dimSeq: this.dimSeq, grids: this.grids, gridSeq: this.gridSeq, version: VERSION, name: this.name, nextId: this.nextId, groupSeq: this.groupSeq, presetsV: this.presetsV, groups: this.groups, walls: this.walls, levels: this.levels }; }
    static fromJSON(data) {
      const d = new BimDoc(); if (!data) return d;
      d.groups = (data.groups && data.groups.length ? data.groups : d.groups).map((g) => JSON.parse(JSON.stringify(g))); if (data.levels && data.levels.length) d.levels = data.levels.map((l) => Object.assign({}, l)); d.walls = (data.walls || []).map((w) => Object.assign(WALL_DEF(), w, { a: w.a.slice(), b: w.b.slice() }));
      d.nextId = data.nextId || (d.walls.reduce((m, w) => Math.max(m, w.id), 0) + 1); d.groupSeq = data.groupSeq || d.groups.reduce((m, g) => Math.max(m, g.id), 0); d.presetsV = data.presetsV || 0; if (d.presetsV < PRESET_V) { d.addPresets(); d.presetsV = PRESET_V; } d.name = data.name || d.name;
      d.grids = (data.grids || []).map((g) => Object.assign({ bub: [false, true] }, g)); d.gridSeq = data.gridSeq || d.grids.reduce((m, g) => Math.max(m, g.id), 0);
      d.viewRanges = JSON.parse(JSON.stringify(data.viewRanges || {})); d.viewProps = JSON.parse(JSON.stringify(data.viewProps || {}));
      d.dims = (data.dims || []).map((x) => JSON.parse(JSON.stringify(x))); d.dimSeq = data.dimSeq || d.dims.reduce((m, x) => Math.max(m, x.id), 0);
      if (data.types) { const dt = defaultTypes(); for (const c of Object.keys(dt)) d.types[c] = (data.types[c] && data.types[c].length ? data.types[c] : dt[c]).map((t) => ({ id: t.id, name: t.name, p: Object.assign({}, t.p) })); }
      d.stairs = JSON.parse(JSON.stringify(data.stairs || [])); d.railings = JSON.parse(JSON.stringify(data.railings || [])); for (const k of ['rooms', 'areas', 'seps', 'schedules', 'notes', 'comps', 'mlines', 'refs', 'texts3d', 'shafts', 'curtains', 'unders', 'mgroups', 'joins', 'joinOff']) d[k] = JSON.parse(JSON.stringify(data[k] || [])); for (const u of d.unders) if (u.kind === 'cad') d.fitUnder(u); for (const k of ['openings', 'floors', 'columns', 'sections', 'sheets']) d[k] = JSON.parse(JSON.stringify(data[k] || [])); d.eseq = Object.assign({ open: 0, floor: 0, col: 0, sec: 0, sheet: 0, stair: 0, rail: 0, room: 0, area: 0, sep: 0, sched: 0, note: 0, comp: 0, mline: 0, ref: 0, t3d: 0, shaft: 0, curt: 0 }, data.eseq);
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

  /* ---------- cấu kiện: cửa đi / cửa sổ (nằm trong tường), sàn, cột ---------- */
  const OPEN_DEF = { door: { w: 900, h: 2100, sill: 0, name: 'Cửa đi' }, window: { w: 1200, h: 1200, sill: 900, name: 'Cửa sổ' } };
  const shoelace = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  Object.assign(BimDoc.prototype, {
    openingsOf(wid) { return this.openings.filter((o) => o.wall === wid).sort((a, b) => a.t - b.t); },
    opening(id) { return this.openings.find((o) => o.id === id); },
    /* vị trí t (mm tính từ đầu a của tường) của điểm p chiếu lên tường */
    tOnWall(w, p) { const L = this.length(w); return ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / L; },
    _openFits(o, t, ignoreId) { const w = this.wall(o.wall), L = this.length(w); if (o.w > L - 1) return false; if (t - o.w / 2 < -0.5 || t + o.w / 2 > L + 0.5) return false; return !this.openings.some((x) => x.wall === o.wall && x.id !== ignoreId && Math.abs(x.t - t) < (x.w + o.w) / 2 - 0.5); },
    addOpening(kind, wallId, t, props) {
      const w = this.wall(wallId); if (!w || !OPEN_DEF[kind]) return null; const d = OPEN_DEF[kind], L = this.length(w);
      const o = Object.assign({ id: 0, kind, wall: wallId, t: 0, w: d.w, h: d.h, sill: d.sill, hand: 1, swing: 1, mark: '' }, props || {}); o.t = Math.max(o.w / 2, Math.min(L - o.w / 2, t));
      if (!this._openFits(o, o.t, 0)) return null; o.id = ++this.eseq.open; this.openings.push(o); return o;
    },
    moveOpening(id, wallId, t) { const o = this.opening(id), w = this.wall(wallId); if (!o || !w) return false; const L = this.length(w), tt = Math.max(o.w / 2, Math.min(L - o.w / 2, t)), keep = o.wall; o.wall = wallId; if (!this._openFits(o, tt, id)) { o.wall = keep; return false; } o.t = tt; return true; },
    setOpening(id, p) {
      const o = this.opening(id); if (!o) return false; const n = Object.assign({}, o); for (const k of ['w', 'h', 'sill', 't']) if (p[k] !== undefined) { n[k] = +p[k]; if (!(n[k] >= 0) || ((k === 'w' || k === 'h') && !(n[k] > 0))) return false; }
      for (const k of ['hand', 'swing']) if (p[k] !== undefined) n[k] = +p[k] < 0 ? -1 : 1; if (p.mark !== undefined) n.mark = String(p.mark);
      if (p.color) n.color = String(p.color); if (!applyExtra(n, p, ['comments', 'fire', 'frame', 'phase', 'phaseDem', 'glaze'])) return false;
      if (!this._openFits(n, n.t, id)) return false; Object.assign(o, n); return true;
    },
    removeOpening(id) { const n = this.openings.length; this.openings = this.openings.filter((o) => o.id !== id); return n !== this.openings.length; },
    /* các khối thật của tường sau khi khoét cửa: tường nguyên khối nếu không có cửa */
    wallPieces(w) {
      const slabs = this.wallSlabs(w), ops = this.openingsOf(w.id); if (!ops.length) return slabs.map((s) => ({ poly: s.poly, z0: s.z0, z1: s.z1 }));
      const L = this.length(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], pr = (p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], zw = this.wallZ(w), out = [];
      const at = (p0, p1, t) => { const t0 = pr(p0), t1 = pr(p1); t = Math.max(Math.min(t0, t1), Math.min(Math.max(t0, t1), t)); const f = (t - t0) / ((t1 - t0) || 1); return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f]; };
      for (const sl of slabs) {
        const P = sl.poly, ts = P.map(pr), tmin = Math.min(...ts), tmax = Math.max(...ts), br = [tmin, tmax];
        for (const o of ops) br.push(Math.max(tmin, Math.min(tmax, o.t - o.w / 2)), Math.max(tmin, Math.min(tmax, o.t + o.w / 2)));
        br.sort((a, b) => a - b);
        for (let i = 0; i + 1 < br.length; i++) {
          const ta = br[i], tb = br[i + 1]; if (tb - ta < 0.5) continue; const mid = (ta + tb) / 2, op = ops.find((o) => mid > o.t - o.w / 2 && mid < o.t + o.w / 2);
          const poly = [at(P[0], P[1], ta), at(P[0], P[1], tb), at(P[3], P[2], tb), at(P[3], P[2], ta)];
          if (!op) { out.push({ poly, z0: sl.z0, z1: sl.z1 }); continue; }
          const oz0 = zw.z0 + op.sill, oz1 = oz0 + op.h;
          if (Math.min(sl.z1, oz0) - sl.z0 > 0.5) out.push({ poly, z0: sl.z0, z1: Math.min(sl.z1, oz0) });
          if (sl.z1 - Math.max(sl.z0, oz1) > 0.5) out.push({ poly, z0: Math.max(sl.z0, oz1), z1: sl.z1 });
        }
      }
      return out;
    },
    /* hình học cửa trong mặt bằng: tâm, hướng tường u, pháp tuyến n, bề rộng, bề dày tường */
    openingGeom(o) {
      const w = this.wall(o.wall); if (!w) return null; const L = this.length(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], { eL, eR } = this.edges(w), c = [w.a[0] + u[0] * o.t, w.a[1] + u[1] * o.t], z0 = this.wallZ(w).z0 + o.sill;
      return { c, u, n, eL, eR, p0: [c[0] - u[0] * o.w / 2, c[1] - u[1] * o.w / 2], p1: [c[0] + u[0] * o.w / 2, c[1] + u[1] * o.w / 2], z0, z1: z0 + o.h };
    },
    /* ----- sàn ----- */
    floor(id) { return this.floors.find((f) => f.id === id); },
    floorZ(f) { const z1 = this.level(f.base).elev + (f.off || 0); return { z0: z1 - f.thick, z1 }; },
    floorArea(f) { return Math.abs(shoelace(f.pts)); },
    addFloor(pts, props) {
      if (!pts || pts.length < 3 || Math.abs(shoelace(pts)) < 1) return null; const f = Object.assign({ id: ++this.eseq.floor, pts: pts.map((p) => [p[0], p[1]]), base: this.levels[0].id, off: 0, thick: 150, color: '#8f9db3', mark: '' }, props || {}); f.id = this.eseq.floor; this.floors.push(f); return f;
    },
    setFloor(id, p) { const f = this.floor(id); if (!f) return false; if (p.thick !== undefined) { if (!(+p.thick > 0)) return false; f.thick = +p.thick; } if (p.off !== undefined) f.off = +p.off || 0; if (p.base !== undefined) f.base = this.level(+p.base).id; if (p.color) f.color = p.color; if (p.mark !== undefined) f.mark = String(p.mark); if (p.form !== undefined) f.form = p.form; if (p.slope !== undefined) f.slope = Math.max(0, +p.slope || 0); if (p.dir !== undefined) f.dir = +p.dir || 0; return applyExtra(f, p, ['comments', 'phase', 'phaseDem', 'room', 'struct', 'fn', 'mat']); },
    removeFloor(id) { const n = this.floors.length; this.floors = this.floors.filter((f) => f.id !== id); return n !== this.floors.length; },
    /* chu vi khép kín theo các tường đã chọn (nối đầu-cuối): trả về mảng điểm hoặc null */
    loopFromWalls(ids) {
      const ws = ids.map((i) => this.wall(i)).filter(Boolean); if (ws.length < 3) return null; const left = ws.slice(), first = left.shift(), pts = [first.a.slice(), first.b.slice()];
      while (left.length) { const last = pts[pts.length - 1], k = left.findIndex((w) => same(w.a, last) || same(w.b, last)); if (k < 0) return null; const w = left.splice(k, 1)[0]; pts.push((same(w.a, last) ? w.b : w.a).slice()); }
      if (!same(pts[0], pts[pts.length - 1])) return null; pts.pop(); return pts.length >= 3 ? pts : null;
    },
    /* ----- cột ----- */
    column(id) { return this.columns.find((c) => c.id === id); },
    columnZ(c) { const z0 = this.level(c.base).elev + (c.baseOff || 0); return { z0, z1: c.top === 'unc' || !c.top ? z0 + c.h : this.level(c.top).elev + (c.topOff || 0) }; },
    columnPolygon(c) {
      const cx = c.p[0], cy = c.p[1], r = (c.rot || 0) * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r);
      if (c.shape === 'round') { const out = [], R = c.w / 2; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } return out; }
      return [[-c.w / 2, -c.d / 2], [c.w / 2, -c.d / 2], [c.w / 2, c.d / 2], [-c.w / 2, c.d / 2]].map(([x, y]) => [cx + x * ca - y * sa, cy + x * sa + y * ca]);
    },
    addColumn(p, props) { const c = Object.assign({ id: 0, p: [p[0], p[1]], w: 400, d: 400, shape: 'rect', rot: 0, base: this.levels[0].id, baseOff: 0, top: 'unc', topOff: 0, h: 3000, color: '#b9a98f', mark: '' }, props || {}); c.id = ++this.eseq.col; this.columns.push(c); return c; },
    setColumn(id, p) {
      const c = this.column(id); if (!c) return false; for (const k of ['w', 'd', 'h']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; c[k] = +p[k]; }
      for (const k of ['baseOff', 'topOff', 'rot']) if (p[k] !== undefined) c[k] = +p[k] || 0; if (p.base !== undefined) c.base = this.level(+p.base).id; if (p.top !== undefined) c.top = p.top === 'unc' ? 'unc' : this.level(+p.top).id;
      if (p.shape) c.shape = p.shape === 'round' ? 'round' : 'rect'; if (p.px !== undefined) c.p[0] = +p.px; if (p.py !== undefined) c.p[1] = +p.py; if (p.color) c.color = p.color; if (p.mark !== undefined) c.mark = String(p.mark); return applyExtra(c, p, ['comments', 'phase', 'phaseDem', 'struct', 'mat']);
    },
    removeColumn(id) { const n = this.columns.length; this.columns = this.columns.filter((c) => c.id !== id); return n !== this.columns.length; },
  });
  Object.assign(BimDoc.prototype, {
    section(id) { return this.sections.find((s) => s.id === id); },
    nextSectionName() { let n = 1; const used = new Set(this.sections.map((s) => s.name)); while (used.has('Mặt cắt ' + n)) n++; return 'Mặt cắt ' + n; },
    addSection(a, b, o) { if (dist(a, b) < 100) return null; o = o || {}; const s = { id: ++this.eseq.sec, name: o.name || this.nextSectionName(), a: a.slice(), b: b.slice(), depth: o.depth || 10000, flip: !!o.flip }; this.sections.push(s); return s; },
    setSection(id, p) {
      const s = this.section(id); if (!s) return false;
      if (p.name !== undefined) { const n = String(p.name).trim(); if (!n || this.sections.some((x) => x.id !== id && x.name === n)) return false; s.name = n; }
      if (p.depth !== undefined) { const v = +p.depth; if (!(v >= 100)) return false; s.depth = v; }
      if (p.flip !== undefined) s.flip = p.flip === true || String(p.flip) === '1' || String(p.flip) === 'true';
      if (p.a) s.a = p.a.slice(); if (p.b) s.b = p.b.slice(); return true;
    },
    removeSection(id) { const i = this.sections.findIndex((s) => s.id === id); if (i < 0) return false; this.sections.splice(i, 1); for (const sh of this.sheets) sh.views = sh.views.filter((v) => v.view !== 'sec:' + id); delete this.viewProps['sec:' + id]; return true; }
  });
  /* thông số chung kiểu Revit: kiểm tra giá trị theo kiểu khai báo, trả về false nếu sai */
  const MAT = { 'Bê tông': '#b9a98f', 'Thép': '#7f8a99', 'Gỗ': '#a9743f', 'Gạch': '#c97b5a', 'Đá granite': '#8d8d93', 'Kính': '#8fb8d8' };
  const EXTRA = { comments: 's', fire: 's', frame: 's', phase: ['new', 'exist'], phaseDem: ['none', 'new', 'exist'], room: 'b', struct: 'b', story: 'b', fn: ['int', 'ext'], glaze: 'n', mat: Object.keys(MAT) };
  function applyExtra(e, p, keys) {
    for (const k of keys) {
      if (p[k] === undefined) continue; const sp = EXTRA[k], v = p[k];
      if (sp === 's') e[k] = String(v); else if (sp === 'b') e[k] = v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
      else if (sp === 'n') { const n = +v; if (!(n >= 0.05 && n <= 1)) return false; e[k] = n; }
      else if (Array.isArray(sp)) { if (!sp.includes(v)) return false; e[k] = v; if (k === 'mat') e.color = MAT[v]; }
    }
    return true;
  }
  /* ---- Type (kiểu) kiểu Revit: thông số Type dùng chung cho mọi instance cùng kiểu ---- */
  const TYPE_KEYS = { door: ['w', 'h', 'color', 'frame', 'fire'], window: ['w', 'h', 'color', 'frame', 'glaze'], column: ['shape', 'w', 'd', 'mat'], floor: ['thick', 'mat', 'fn'] };
  const TYPE_LABEL = { door: 'Cửa đi', window: 'Cửa sổ', column: 'Cột', floor: 'Sàn' };
  function defaultTypes() {
    const T = (id, name, p) => ({ id, name, p });
    return {
      door: [T(1, 'Cửa đơn 900 × 2100', { w: 900, h: 2100, color: '#8a6a4a', frame: '', fire: '' }), T(2, 'Cửa đơn 800 × 2000', { w: 800, h: 2000, color: '#8a6a4a', frame: '', fire: '' }), T(3, 'Cửa đôi 1500 × 2100', { w: 1500, h: 2100, color: '#8a6a4a', frame: '', fire: '' })],
      window: [T(1, 'Cửa sổ 1200 × 1200', { w: 1200, h: 1200, color: '#8fb8d8', frame: '', glaze: 0.5 }), T(2, 'Cửa sổ 1500 × 1500', { w: 1500, h: 1500, color: '#8fb8d8', frame: '', glaze: 0.5 }), T(3, 'Cửa sổ dài 1800 × 600', { w: 1800, h: 600, color: '#8fb8d8', frame: '', glaze: 0.5 })],
      column: [T(1, 'Cột chữ nhật 400 × 400', { shape: 'rect', w: 400, d: 400, mat: 'Bê tông' }), T(2, 'Cột chữ nhật 300 × 600', { shape: 'rect', w: 300, d: 600, mat: 'Bê tông' }), T(3, 'Cột tròn Ø400', { shape: 'round', w: 400, d: 400, mat: 'Bê tông' })],
      floor: [T(1, 'Sàn bê tông 150', { thick: 150, mat: 'Bê tông', fn: 'int' }), T(2, 'Sàn bê tông 200', { thick: 200, mat: 'Bê tông', fn: 'int' }), T(3, 'Sàn gạch 100', { thick: 100, mat: 'Gạch', fn: 'int' })]
    };
  }
  const FIELD_OF = { door: 'openings', window: 'openings', column: 'columns', floor: 'floors' };
  Object.assign(BimDoc.prototype, {
    typesOf(cat) { return this.types[cat] || []; },
    typeOf(cat, id) { return this.typesOf(cat).find((t) => t.id === id) || null; },
    instancesOf(cat) { const a = this[FIELD_OF[cat]] || []; return cat === 'door' || cat === 'window' ? a.filter((o) => o.kind === cat) : a; },
    typeUse(cat, id) { return this.instancesOf(cat).filter((e) => e.type === id).length; },
    /* thuộc tính (đã quy đổi màu theo vật liệu) cần ghi vào instance khi dùng type này */
    typeProps(cat, id) {
      const t = this.typeOf(cat, id); if (!t) return {}; const p = Object.assign({}, t.p); if (p.mat && MAT[p.mat] && cat !== 'door' && cat !== 'window') p.color = MAT[p.mat]; p.type = t.id; return p;
    },
    _validTypeP(cat, p) {
      for (const k of ['w', 'h', 'd', 'thick']) if (p[k] !== undefined && !(+p[k] > 0)) return false;
      if (p.glaze !== undefined && !(+p.glaze >= 0.05 && +p.glaze <= 1)) return false; if (p.mat !== undefined && p.mat !== '' && !MAT[p.mat]) return false;
      if (p.shape !== undefined && p.shape !== 'rect' && p.shape !== 'round') return false; if (p.fn !== undefined && p.fn !== 'int' && p.fn !== 'ext') return false; return true;
    },
    _cleanTypeP(cat, p) { const o = {}; for (const k of TYPE_KEYS[cat]) if (p[k] !== undefined) o[k] = ['w', 'h', 'd', 'thick', 'glaze'].includes(k) ? +p[k] : String(p[k]); return o; },
    addType(cat, name, fromId) {
      if (!TYPE_KEYS[cat]) return null; name = String(name || '').trim(); if (!name || this.typesOf(cat).some((t) => t.name === name)) return null;
      const src = this.typeOf(cat, fromId) || this.typesOf(cat)[0], t = { id: this.typesOf(cat).reduce((m, x) => Math.max(m, x.id), 0) + 1, name, p: Object.assign({}, src ? src.p : {}) }; this.types[cat].push(t); return t;
    },
    renameType(cat, id, name) { const t = this.typeOf(cat, id); name = String(name || '').trim(); if (!t || !name || this.typesOf(cat).some((x) => x.id !== id && x.name === name)) return false; t.name = name; return true; },
    removeType(cat, id) { if (!this.typeOf(cat, id) || this.typesOf(cat).length <= 1 || this.typeUse(cat, id)) return false; this.types[cat] = this.types[cat].filter((t) => t.id !== id); return true; },
    /* sửa thông số Type → cập nhật mọi instance; cửa phải còn vừa tường, nếu không thì không đổi gì */
    setTypeParams(cat, id, patch) {
      const t = this.typeOf(cat, id); if (!t) return false; const clean = this._cleanTypeP(cat, patch); if (!this._validTypeP(cat, clean)) return false;
      const np = Object.assign({}, t.p, clean), ins = this.instancesOf(cat).filter((e) => e.type === id);
      if (cat === 'door' || cat === 'window') for (const o of ins) { const n = Object.assign({}, o, { w: np.w, h: np.h }); if (!this._openFits(n, Math.max(n.w / 2, Math.min(this.length(this.wall(o.wall)) - n.w / 2, o.t)), o.id)) return false; }
      t.p = np; const pr = this.typeProps(cat, id); delete pr.type;
      for (const e of ins) { Object.assign(e, pr); if (cat === 'door' || cat === 'window') { const L = this.length(this.wall(e.wall)); e.t = Math.max(e.w / 2, Math.min(L - e.w / 2, e.t)); } }
      return true;
    },
    /* đổi kiểu của một instance (Type Selector) */
    setElemType(cat, elem, id) {
      if (!this.typeOf(cat, id)) return false; const pr = this.typeProps(cat, id);
      if (cat === 'door' || cat === 'window') { const n = Object.assign({}, elem, pr), L = this.length(this.wall(elem.wall)); n.t = Math.max(n.w / 2, Math.min(L - n.w / 2, elem.t)); if (!this._openFits(n, n.t, elem.id)) return false; Object.assign(elem, pr, { t: n.t }); return true; }
      Object.assign(elem, pr); return true;
    }
  });
  Object.assign(BimDoc.prototype, {
    /* sàn gắn với tường (bound): biên sàn tự theo tường khi tường dời */
    /* cầu thang thẳng một vế: từ a (chân) đến b (đỉnh vế), rộng w */
    stair(id) { return this.stairs.find((s) => s.id === id); },
    addStair(a, b, props) {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 300) return null; this.eseq.stair = (this.eseq.stair || 0) + 1;
      const s = Object.assign({ id: this.eseq.stair, a: [a[0], a[1]], b: [b[0], b[1]], w: 1100, base: this.levels[0].id, baseOff: 0, top: 'unc', h: 3000, riser: 170, color: '#c9b79c', mark: '' }, props || {}); s.id = this.eseq.stair; this.stairs.push(s); return s;
    },
    setStair(id, p) {
      const s = this.stair(id); if (!s) return false;
      for (const k of ['w', 'h', 'riser']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; s[k] = +p[k]; }
      if (p.form !== undefined) s.form = p.form; if (p.flip !== undefined) s.flip = !!+p.flip; if (p.base !== undefined) s.base = this.level(+p.base).id; if (p.top !== undefined) s.top = p.top === 'unc' ? 'unc' : this.level(+p.top).id; if (p.baseOff !== undefined) s.baseOff = +p.baseOff || 0; if (p.color) s.color = p.color; if (p.mark !== undefined) s.mark = String(p.mark);
      return applyExtra(s, p, ['comments', 'phase', 'phaseDem', 'room', 'struct', 'fn', 'mat']);
    },
    removeStair(id) { const n = this.stairs.length; this.stairs = this.stairs.filter((s) => s.id !== id); return n !== this.stairs.length; },
    stairRise(s) { const z0 = this.level(s.base).elev + (s.baseOff || 0); return s.top === 'unc' || !s.top ? s.h : this.level(s.top).elev - z0; },
    stairZ(s) { const z0 = this.level(s.base).elev + (s.baseOff || 0); return { z0, z1: z0 + this.stairRise(s) }; },
    /* hình học cầu thang: form straight | L | U | ramp. steps: các khối {poly,z0,z1}; landing nằm trong steps */
    stairGeom(s) {
      const R = this.stairRise(s), form = s.form || 'straight', n = Math.max(2, Math.round(R / (s.riser || 170))), riser = R / n, dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], sg = s.flip ? -1 : 1, nn = [-u[1] * sg, u[0] * sg], hw = s.w / 2, z0 = this.level(s.base).elev + (s.baseOff || 0);
      const P = (t, o) => [s.a[0] + u[0] * t + nn[0] * o, s.a[1] + u[1] * t + nn[1] * o], steps = [], Q = (t0, t1, o0, o1) => [P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1)];
      let tread, outline, line = [P(0, 0), P(L, 0)];
      if (form === 'ramp') { tread = L; outline = Q(0, L, -hw, hw); steps.push({ poly: outline, z0: z0 - 150, z1: z0, rise: (px, py) => R * Math.max(0, Math.min(1, ((px - s.a[0]) * u[0] + (py - s.a[1]) * u[1]) / L)), ramp: true }); return { n: 1, riser: R, tread, L, u, n2: nn, steps, outline, P, form, line, R }; }
      if (form === 'straight') {
        tread = L / (n - 1); for (let k = 1; k <= n - 1; k++) steps.push({ poly: Q((k - 1) * tread, k * tread, -hw, hw), z0, z1: z0 + k * riser });
        return { n, riser, tread, L, u, n2: nn, steps, outline: Q(0, L, -hw, hw), P, form, line, R };
      }
      const n1 = Math.max(2, Math.floor(n / 2)), n2 = Math.max(0, n - n1 - 1); tread = L / (n1 - 1); for (let k = 1; k <= n1 - 1; k++) steps.push({ poly: Q((k - 1) * tread, k * tread, -hw, hw), z0, z1: z0 + k * riser });
      const zl = z0 + n1 * riser;
      if (form === 'L') {
        steps.push({ poly: Q(L, L + s.w, -hw, hw), z0, z1: zl, landing: true });
        for (let k = 1; k <= n2; k++) steps.push({ poly: [P(L, hw + (k - 1) * tread), P(L + s.w, hw + (k - 1) * tread), P(L + s.w, hw + k * tread), P(L, hw + k * tread)], z0, z1: zl + k * riser });
        outline = steps.map((x) => x.poly).reduce((a, b) => a.concat(b), []); line = [P(0, 0), P(L + hw, 0), P(L + hw, hw + n2 * tread)];
      } else {
        steps.push({ poly: Q(L, L + s.w, -hw, 3 * hw), z0, z1: zl, landing: true });
        for (let k = 1; k <= n2; k++) steps.push({ poly: [P(L - (k - 1) * tread, hw), P(L - k * tread, hw), P(L - k * tread, 3 * hw), P(L - (k - 1) * tread, 3 * hw)], z0, z1: zl + k * riser });
        outline = steps.map((x) => x.poly).reduce((a, b) => a.concat(b), []); line = [P(0, 0), P(L + hw, 0), P(L + hw, 2 * hw), P(L - n2 * tread, 2 * hw)];
      }
      return { n, riser, tread, L, u, n2: nn, steps, outline, P, form, line, R };
    },
    /* độ dốc mái: trả về hàm (x,y) → mm cộng thêm cho đỉnh/đáy; null nếu mái phẳng */
    roofRise(f) {
      if (f.sub !== 'roof' || !f.form || f.form === 'flat' || !(f.slope > 0)) return null; const c = this._centroid(f.pts), a = (f.dir || 0) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), tg = Math.tan(Math.min(80, f.slope) * Math.PI / 180);
      const ds = f.pts.map((p) => (p[0] - c[0]) * ux + (p[1] - c[1]) * uy), half = Math.max(...ds.map(Math.abs)) || 1;
      if (f.form === 'hip') { const P = f.pts, n = P.length; return (x, y) => { let m = Infinity; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, d = Math.abs((x - p[0]) * dy - (y - p[1]) * dx) / L; if (d < m) m = d; } return m * tg; }; }
      return f.form === 'shed' ? (x, y) => ((x - c[0]) * ux + (y - c[1]) * uy + half) * tg : (x, y) => (half - Math.abs((x - c[0]) * ux + (y - c[1]) * uy)) * tg;
    },
    /* lan can: đoạn thẳng a-b, cao h, dày t */
    railing(id) { return this.railings.find((r) => r.id === id); },
    addRailing(a, b, props) {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 100) return null; this.eseq.rail = (this.eseq.rail || 0) + 1;
      const r = Object.assign({ id: this.eseq.rail, a: [a[0], a[1]], b: [b[0], b[1]], base: this.levels[0].id, baseOff: 0, h: 900, t: 50, color: '#6f7a86', mark: '' }, props || {}); r.id = this.eseq.rail; this.railings.push(r); return r;
    },
    setRailing(id, p) {
      const r = this.railing(id); if (!r) return false;
      for (const k of ['h', 't']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; r[k] = +p[k]; }
      if (p.base !== undefined) r.base = this.level(+p.base).id; if (p.baseOff !== undefined) r.baseOff = +p.baseOff || 0; if (p.color) r.color = p.color; if (p.mark !== undefined) r.mark = String(p.mark);
      return applyExtra(r, p, ['comments', 'phase', 'phaseDem', 'room', 'struct', 'fn', 'mat']);
    },
    removeRailing(id) { const n = this.railings.length; this.railings = this.railings.filter((r) => r.id !== id); return n !== this.railings.length; },
    railZ(r) { const z0 = this.level(r.base).elev + (r.baseOff || 0); return { z0, z1: z0 + r.h }; },
    railPoly(r) { const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1], L = Math.hypot(dx, dy) || 1, n = [-dy / L * r.t / 2, dx / L * r.t / 2]; return [[r.a[0] + n[0], r.a[1] + n[1]], [r.b[0] + n[0], r.b[1] + n[1]], [r.b[0] - n[0], r.b[1] - n[1]], [r.a[0] - n[0], r.a[1] - n[1]]]; },
    /* lan can quanh mép sàn (theo cao độ mặt sàn) */
    railsAroundFloor(f, props) { const out = [], z = this.floorZ(f); for (let i = 0; i < f.pts.length; i++) { const r = this.addRailing(f.pts[i], f.pts[(i + 1) % f.pts.length], Object.assign({ base: f.base, baseOff: (f.off || 0) }, props || {})); if (r) out.push(r); } return out; },
    syncFloors() { this.syncWallJoins(); this.syncRooms(); for (const f of this.floors) if (f.bound && f.bound.length) { const lp = this.loopFromWalls(f.bound); if (lp) f.pts = lp; } },
    demolished(e) { return !!e.phaseDem && e.phaseDem !== 'none'; },
    /* xoay quanh tâm / đối xứng qua trục dọc đi qua tâm — cho sàn, cột, cửa, mặt cắt */
    rotateElem(kind, e, deg) {
      if (kind === 'c') { e.rot = ((e.rot || 0) + deg) % 360; return true; }
      if (kind === 'f') { const c = this._centroid(e.pts), a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a); e.pts = e.pts.map((p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]); delete e.bound; return true; }
      if (kind === 't' || kind === 'r') { const c = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), R = (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]; e.a = R(e.a); e.b = R(e.b); return true; }
      if (kind === 's') { const c = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), R = (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]; e.a = R(e.a); e.b = R(e.b); return true; }
      return false;
    },
    mirrorElem(kind, e) {
      if (kind === 'c') { e.rot = -(e.rot || 0); return true; }
      if (kind === 'f') { const c = this._centroid(e.pts); e.pts = e.pts.map((p) => [2 * c[0] - p[0], p[1]]).reverse(); delete e.bound; return true; }
      if (kind === 'o') { e.hand = -(e.hand || 1); return true; }
      if (kind === 's') { e.flip = !e.flip; return true; }
      if (kind === 't' || kind === 'r') { const t = e.a; e.a = e.b; e.b = t; return true; }
      return false;
    },
    _centroid(pts) { const n = pts.length; return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n]; },
    phaseOk(e, pf) { if (!pf || pf === 'all') return true; return (e.phase || 'new') === pf; } });
  const SHEET_SIZES = { A0: [1189, 841], A1: [841, 594], A2: [594, 420], A3: [420, 297], A4: [297, 210] };
  Object.assign(BimDoc.prototype, {
    sheet(id) { return this.sheets.find((s) => s.id === id); },
    nextSheetNumber() { let n = 101; const used = new Set(this.sheets.map((s) => s.number)); while (used.has('A-' + n)) n++; return 'A-' + n; },
    addSheet(o) {
      o = o || {}; const s = { id: ++this.eseq.sheet, number: o.number || this.nextSheetNumber(), name: o.name || 'Tờ bản vẽ chưa đặt tên', size: SHEET_SIZES[o.size] ? o.size : 'A1', orient: o.orient === 'portrait' ? 'portrait' : 'landscape', project: o.project || this.name || '', client: o.client || '', drawnBy: o.drawnBy || '', date: o.date || new Date().toISOString().slice(0, 10), views: [], vseq: 0 };
      this.sheets.push(s); return s;
    },
    setSheet(id, p) {
      const s = this.sheet(id); if (!s) return false;
      if (p.number !== undefined) { const n = String(p.number).trim(); if (!n || this.sheets.some((x) => x.id !== id && x.number === n)) return false; s.number = n; }
      if (p.size !== undefined) { if (!SHEET_SIZES[p.size]) return false; s.size = p.size; }
      if (p.orient !== undefined) s.orient = p.orient === 'portrait' ? 'portrait' : 'landscape';
      for (const k of ['name', 'project', 'client', 'drawnBy', 'date']) if (p[k] !== undefined) s[k] = String(p[k]);
      return true;
    },
    removeSheet(id) { const i = this.sheets.findIndex((s) => s.id === id); if (i < 0) return false; this.sheets.splice(i, 1); return true; },
    sheetSize(s) { const [w, h] = SHEET_SIZES[s.size] || SHEET_SIZES.A1; return s.orient === 'portrait' ? [h, w] : [w, h]; },
    addViewport(sid, view, x, y, scale) { const s = this.sheet(sid); if (!s || !view) return null; const v = { id: ++s.vseq, view, x: +x || 0, y: +y || 0, scale: scale > 0 ? +scale : this.viewProp(String(view).startsWith('plan') ? 'plan' : view).scale || 100 }; s.views.push(v); return v; },
    setViewport(sid, vid, p) { const s = this.sheet(sid), v = s && s.views.find((q) => q.id === vid); if (!v) return false; if (p.scale !== undefined) { const n = +p.scale; if (!(n >= 1 && n <= 5000)) return false; v.scale = n; } if (p.x !== undefined) v.x = +p.x; if (p.y !== undefined) v.y = +p.y; return true; },
    removeViewport(sid, vid) { const s = this.sheet(sid); if (!s) return false; const i = s.views.findIndex((q) => q.id === vid); if (i < 0) return false; s.views.splice(i, 1); return true; },
    viewUsedOnSheet(view) { return this.sheets.some((s) => s.views.some((v) => v.view === view)); }
  });
  /* ===== Phòng / Diện tích / Đường phân chia phòng / Bảng thống kê ===== */
  const ROOM_COL = ['#f6d6c4', '#d4e6c7', '#cfe0f2', '#f2e3b8', '#e1d0ee', '#c9ebe6', '#f3cfdc', '#dfe2c0'];
  const pip = (p, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  Object.assign(BimDoc.prototype, {
    room(id) { return this.rooms.find((r) => r.id === id); },
    area(id) { return this.areas.find((r) => r.id === id); },
    sep(id) { return this.seps.find((r) => r.id === id); },
    addSep(a, b, base) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 50) return null; const s = { id: (this.eseq.sep = (this.eseq.sep || 0) + 1), a: [a[0], a[1]], b: [b[0], b[1]], base: base || this.levels[0].id }; this.seps.push(s); return s; },
    removeSep(id) { const n = this.seps.length; this.seps = this.seps.filter((s) => s.id !== id); return n !== this.seps.length; },
    /* các mặt (vòng kín) của đồ thị tường + đường phân chia trên một tầng; mỗi mặt: {pts, area, hes:[{a,b,w}]} */
    planFaces(levelId) {
      const segs = []; for (const w of this.walls) if (w.base === levelId && w.room !== false) segs.push({ a: w.a, b: w.b, w }); for (const s of this.seps) if (s.base === levelId) segs.push({ a: s.a, b: s.b, w: null });
      const ps = segs.map(() => [0, 1]);
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
        const A = segs[i], B = segs[j], r = [A.a[0] === undefined ? 0 : A.b[0] - A.a[0], A.b[1] - A.a[1]], s = [B.b[0] - B.a[0], B.b[1] - B.a[1]], rxs = r[0] * s[1] - r[1] * s[0]; if (Math.abs(rxs) < 1e-9) continue;
        const qp = [B.a[0] - A.a[0], B.a[1] - A.a[1]], t = (qp[0] * s[1] - qp[1] * s[0]) / rxs, u = (qp[0] * r[1] - qp[1] * r[0]) / rxs, tl = 3 / Math.hypot(r[0], r[1]), ul = 3 / Math.hypot(s[0], s[1]);
        if (t >= -tl && t <= 1 + tl && u >= -ul && u <= 1 + ul) { ps[i].push(Math.max(0, Math.min(1, t))); ps[j].push(Math.max(0, Math.min(1, u))); }
      }
      const nodes = [], nid = (p) => { for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i][0] - p[0], nodes[i][1] - p[1]) < 3) return i; nodes.push([p[0], p[1]]); return nodes.length - 1; };
      const he = [], seen = new Set();
      segs.forEach((sg, i) => {
        const L = Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]), tt = ps[i].slice().sort((x, y) => x - y), pts = tt.map((t) => [sg.a[0] + (sg.b[0] - sg.a[0]) * t, sg.a[1] + (sg.b[1] - sg.a[1]) * t]);
        for (let k = 0; k + 1 < pts.length; k++) { if (Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) < 3) continue; const u = nid(pts[k]), v = nid(pts[k + 1]); if (u === v) continue; const key = Math.min(u, v) + '_' + Math.max(u, v); if (seen.has(key)) continue; seen.add(key); he.push({ u, v, w: sg.w, fwd: true }, { u: v, v: u, w: sg.w, fwd: false }); }
      });
      const out = nodes.map(() => []); he.forEach((h, i) => out[h.u].push(i)); const ang = (i) => Math.atan2(nodes[he[i].v][1] - nodes[he[i].u][1], nodes[he[i].v][0] - nodes[he[i].u][0]); out.forEach((l) => l.sort((x, y) => ang(x) - ang(y)));
      const vis = new Array(he.length).fill(false), faces = [];
      for (let s = 0; s < he.length; s++) {
        if (vis[s]) continue; const cyc = []; let h = s, guard = 0;
        while (!vis[h] && guard++ < 10000) { vis[h] = true; cyc.push(h); const l = out[he[h].v], i = l.indexOf(h ^ 1); h = l[(i - 1 + l.length) % l.length]; }
        if (h !== s) continue;
        const st = []; for (const x of cyc) { if (st.length && st[st.length - 1] === (x ^ 1)) st.pop(); else st.push(x); } while (st.length > 1 && st[0] === (st[st.length - 1] ^ 1)) { st.shift(); st.pop(); }
        if (st.length < 3) continue; const pts = st.map((x) => nodes[he[x].u]), ar = shoelace(pts);
        if (ar > 1000) faces.push({ pts, area: ar, hes: st.map((x) => ({ a: nodes[he[x].u], b: nodes[he[x].v], w: he[x].w, fwd: he[x].fwd, wa: he[x].w ? he[x].w.a : null })) });
      }
      return faces;
    },
    /* biên phòng: thụt vào mép tường (inset=true) hoặc theo tim tường */
    faceAt(levelId, p, inset) {
      let best = null; for (const f of this.planFaces(levelId)) if (pip(p, f.pts) && (!best || f.area < best.area)) best = f; if (!best) return null; if (!inset) return best.pts.map((q) => [q[0], q[1]]);
      const H = best.hes, n = H.length, lines = H.map((h) => { const dx = h.b[0] - h.a[0], dy = h.b[1] - h.a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], nn = [-u[1], u[0]]; let d = 0; if (h.w) { const e = this.edges(h.w), same = (h.w.b[0] - h.w.a[0]) * dx + (h.w.b[1] - h.w.a[1]) * dy > 0; d = same ? e.eL : -e.eR; } return { p: [h.a[0] + nn[0] * d, h.a[1] + nn[1] * d], u, n: nn, d, a: h.a }; });
      const res = []; for (let k = 0; k < n; k++) { const A = lines[(k - 1 + n) % n], B = lines[k], cr = A.u[0] * B.u[1] - A.u[1] * B.u[0]; if (Math.abs(cr) < 1e-6) { res.push([B.p[0], B.p[1]]); continue; } const t = ((B.p[0] - A.p[0]) * B.u[1] - (B.p[1] - A.p[1]) * B.u[0]) / cr; res.push([A.p[0] + A.u[0] * t, A.p[1] + A.u[1] * t]); }
      return Math.abs(shoelace(res)) > 100 ? res : best.pts.map((q) => [q[0], q[1]]);
    },
    addRoom(pts, props) { if (!pts || pts.length < 3) return null; const id = (this.eseq.room = (this.eseq.room || 0) + 1), r = Object.assign({ id, base: this.levels[0].id, pts: pts.map((p) => [p[0], p[1]]), seed: null, name: 'Phòng', num: String(id), mark: '', tag: true, color: ROOM_COL[(id - 1) % ROOM_COL.length], h: 2700, fn: '', dept: '', finish: '' }, props || {}); r.id = id; this.rooms.push(r); return r; },
    addRoomAt(p, levelId, props) { const pts = this.faceAt(levelId, p, true); if (!pts) return null; return this.addRoom(pts, Object.assign({ base: levelId, seed: [p[0], p[1]] }, props || {})); },
    setRoom(id, p) { const r = this.room(id); if (!r) return false; for (const k of ['name', 'num', 'mark', 'fn', 'dept', 'finish']) if (p[k] !== undefined) r[k] = String(p[k]); if (p.h !== undefined) { if (!(+p.h > 0)) return false; r.h = +p.h; } if (p.tag !== undefined) r.tag = !!p.tag; if (p.color) r.color = p.color; if (p.base !== undefined) r.base = this.level(+p.base).id; return applyExtra(r, p, ['comments', 'phase', 'phaseDem']); },
    removeRoom(id) { const n = this.rooms.length; this.rooms = this.rooms.filter((r) => r.id !== id); return n !== this.rooms.length; },
    addArea(pts, props) { if (!pts || pts.length < 3) return null; const id = (this.eseq.area = (this.eseq.area || 0) + 1), r = Object.assign({ id, base: this.levels[0].id, pts: pts.map((p) => [p[0], p[1]]), seed: null, name: '', scheme: 'Diện tích thô', mark: '', tag: true }, props || {}); r.id = id; this.areas.push(r); return r; },
    addAreaAt(p, levelId, props) { const pts = this.faceAt(levelId, p, false); if (!pts) return null; return this.addArea(pts, Object.assign({ base: levelId, seed: [p[0], p[1]] }, props || {})); },
    setArea(id, p) { const r = this.area(id); if (!r) return false; for (const k of ['name', 'scheme', 'mark']) if (p[k] !== undefined) r[k] = String(p[k]); if (p.tag !== undefined) r.tag = !!p.tag; if (p.base !== undefined) r.base = this.level(+p.base).id; return applyExtra(r, p, ['comments', 'phase', 'phaseDem']); },
    removeArea(id) { const n = this.areas.length; this.areas = this.areas.filter((r) => r.id !== id); return n !== this.areas.length; },
    polyArea(pts) { return Math.abs(shoelace(pts)); },
    polyPerim(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; },
    /* phòng/diện tích tự cập nhật theo tường (có điểm gốc seed) */
    syncRooms() { for (const r of this.rooms) if (r.seed) { const p = this.faceAt(r.base, r.seed, true); if (p) r.pts = p; } for (const r of this.areas) if (r.seed) { const p = this.faceAt(r.base, r.seed, false); if (p) r.pts = p; } },
    centroid(pts) { let a = 0, cx = 0, cy = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } if (Math.abs(a) < 1e-6) return this._centroid(pts); return [cx / (3 * a), cy / (3 * a)]; },
    /* điểm đặt nhãn: tâm hình học nếu nằm trong, nếu không lấy điểm trong gần tâm nhất */
    labelPoint(pts) { const c = this.centroid(pts); if (pip(c, pts)) return c; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); let best = null; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const q = [Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * (i + 0.5) / 12, Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * (j + 0.5) / 12]; if (pip(q, pts)) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (!best || d < best.d) best = { q, d }; } } return best ? best.q : c; },
    /* ---- Bảng thống kê ---- */
    schedule(id) { return this.schedules.find((s) => s.id === id); },
    addSchedule(cat, name) { const id = (this.eseq.sched = (this.eseq.sched || 0) + 1); const s = { id, cat, name: name || SCHED_NAME[cat] || cat }; this.schedules.push(s); return s; },
    removeSchedule(id) { const n = this.schedules.length; this.schedules = this.schedules.filter((s) => s.id !== id); return n !== this.schedules.length; },
    scheduleData(cat) {
      const lv = (id) => (this.level(id) || {}).name || '', m2 = (v) => Math.round(v / 1e4) / 100, m = (v) => Math.round(v / 10) / 100, m3 = (v) => Math.round(v / 1e7) / 100, rows = []; let cols = [], tot = null;
      const sum = (i) => Math.round(rows.reduce((s, r) => s + (+r[i] || 0), 0) * 100) / 100;
      if (cat === 'rooms') { cols = ['Số', 'Tên phòng', 'Tầng', 'Diện tích (m²)', 'Chu vi (m)', 'Cao (mm)', 'Công năng', 'Mark']; for (const r of this.rooms) rows.push([r.num, r.name, lv(r.base), m2(this.polyArea(r.pts)), m(this.polyPerim(r.pts)), r.h, r.fn, r.mark]); tot = ['', 'Tổng', '', sum(3), '', '', '', '']; }
      else if (cat === 'areas') { cols = ['Tên', 'Sơ đồ diện tích', 'Tầng', 'Diện tích (m²)', 'Chu vi (m)', 'Mark']; for (const r of this.areas) rows.push([r.name || ('Diện tích ' + r.id), r.scheme, lv(r.base), m2(this.polyArea(r.pts)), m(this.polyPerim(r.pts)), r.mark]); tot = ['Tổng', '', '', sum(3), '', '']; }
      else if (cat === 'doors' || cat === 'windows') { cols = ['Mark', 'Loại (Type)', 'Rộng (mm)', 'Cao (mm)', 'Cao ngưỡng (mm)', 'Tường', 'Tầng']; for (const o of this.openings.filter((x) => x.kind === (cat === 'doors' ? 'door' : 'window'))) { const w = this.wall(o.wall), t = this.typeOf(o.kind, o.type); rows.push([o.mark || String(o.id), t ? t.name : '', o.w, o.h, o.sill, w ? 'Tường ' + w.id : '', w ? lv(w.base) : '']); } tot = ['Tổng số: ' + rows.length, '', '', '', '', '', '']; }
      else if (cat === 'walls') { cols = ['Tường', 'Loại', 'Tầng', 'Dài (m)', 'Cao (mm)', 'Diện tích (m²)', 'Thể tích (m³)']; for (const w of this.walls) { const g = this.group(w.grp), L = this.length(w), H = this.wallH(w); rows.push(['Tường ' + w.id, g.name, lv(w.base), m(L), H, m2(L * H), m3(L * H * g.thickMm)]); } tot = ['Tổng', '', '', sum(3), '', sum(5), sum(6)]; }
      else if (cat === 'floors') { cols = ['Sàn / Trần / Mái', 'Loại', 'Tầng', 'Dày (mm)', 'Diện tích (m²)', 'Thể tích (m³)']; for (const f of this.floors) rows.push([(f.sub === 'ceiling' ? 'Trần ' : f.sub === 'roof' ? 'Mái ' : 'Sàn ') + f.id, f.mat || '', lv(f.base), f.thick, m2(this.floorArea(f)), m3(this.floorArea(f) * f.thick)]); tot = ['Tổng', '', '', '', sum(4), sum(5)]; }
      else if (cat === 'columns') { cols = ['Cột', 'Hình dạng', 'Rộng (mm)', 'Sâu (mm)', 'Cao (mm)', 'Tầng']; for (const c of this.columns) { const z = this.columnZ(c); rows.push(['Cột ' + c.id, c.shape === 'round' ? 'Tròn' : 'Chữ nhật', c.w, c.shape === 'round' ? c.w : c.d, Math.round(z.z1 - z.z0), lv(c.base)]); } tot = ['Tổng số: ' + rows.length, '', '', '', '', '']; }
      else if (cat === 'stairs') { cols = ['Cầu thang', 'Kiểu', 'Tầng', 'Số bậc', 'Cao bậc (mm)', 'Rộng (mm)', 'Cao (mm)']; for (const s of this.stairs) { const g = this.stairGeom(s); rows.push(['Cầu thang ' + s.id, { straight: 'Thẳng', L: 'Chữ L', U: 'Chữ U', ramp: 'Dốc' }[s.form || 'straight'], lv(s.base), g.n, Math.round(g.riser * 10) / 10, s.w, Math.round(g.R)]); } tot = ['Tổng số: ' + rows.length, '', '', '', '', '', '']; }
      return { cols, rows, tot };
    },
  });
  /* ===== Chú thích (notes): chữ, nhãn, cao độ điểm, tọa độ, độ dốc, bán kính, đường kính, góc, chiều dài cung ===== */
  Object.assign(BimDoc.prototype, {
    note(id) { return this.notes.find((n) => n.id === id); },
    addNote(kind, props) { const id = (this.eseq.note = (this.eseq.note || 0) + 1), n = Object.assign({ id, kind, base: this.levels[0].id, p: [0, 0], pts: [], text: kind === 'text' ? 'Ghi chú' : '', target: '' }, props || {}); n.id = id; this.notes.push(n); return n; },
    setNote(id, p) { const n = this.note(id); if (!n) return false; if (p.text !== undefined) n.text = String(p.text); if (p.base !== undefined) n.base = this.level(+p.base).id; return true; },
    removeNote(id) { const c = this.notes.length; this.notes = this.notes.filter((n) => n.id !== id); return c !== this.notes.length; },
    spotZ(p, base) { const lv = this.level(base); let z = lv.elev; for (const f of this.floors) if (f.base === base && !f.sub && pip(p, f.pts)) z = Math.max(z, lv.elev + (f.off || 0)); return z; },
    spotSlope(p, base) {
      for (const f of this.floors) if (f.base === base && f.sub === 'roof' && pip(p, f.pts) && f.form && f.form !== 'flat') return Math.tan((f.slope || 0) * Math.PI / 180) * 100;
      for (const s of this.stairs) if (s.base === base) { const g = this.stairGeom(s); if (g.steps.some((st) => pip(p, st.poly))) return g.form === 'ramp' ? g.R / g.L * 100 : g.riser / g.tread * 100; }
      return 0;
    },
    /* tâm của đối tượng theo khóa (o/c/f/t/r/m/a/w) để vẽ đường dẫn nhãn */
    elemCenter(key) {
      const id = +key.slice(1), k = key[0];
      if (k === 'o') { const o = this.opening(id), g = o && this.openingGeom(o); return g ? g.c : null; }
      if (k === 'c') { const c = this.column(id); return c ? c.p : null; }
      if (k === 'f') { const f = this.floor(id); return f ? this.centroid(f.pts) : null; }
      if (k === 't') { const s = this.stair(id); return s ? [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2] : null; }
      if (k === 'r') { const r = this.railing(id); return r ? [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2] : null; }
      if (k === 'm') { const r = this.room(id); return r ? this.labelPoint(r.pts) : null; }
      if (k === 'a') { const r = this.area(id); return r ? this.labelPoint(r.pts) : null; }
      if (k === 'w') { const w = this.wall(id); return w ? [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] : null; }
      return null;
    },
    noteText(n) {
      const fm = (z) => (Math.abs(z) < 0.5 ? '±0.000' : (z > 0 ? '+' : '−') + (Math.abs(z) / 1000).toFixed(3));
      if (n.kind === 'text') return n.text;
      if (n.kind === 'tag') {
        if (n.text) return n.text; const id = +n.target.slice(1), k = n.target[0];
        if (k === 'o') { const o = this.opening(id); if (!o) return '?'; const t = this.typeOf(o.kind, o.type); return o.mark || (t ? t.name : (o.kind === 'door' ? 'Cửa đi ' : 'Cửa sổ ') + o.id); }
        if (k === 'w') { const w = this.wall(id); return w ? this.group(w.grp).name : '?'; }
        if (k === 'm') { const r = this.room(id); return r ? r.name + ' ' + r.num : '?'; }
        if (k === 'a') { const r = this.area(id); return r ? (r.name || r.scheme) : '?'; }
        const e = k === 'c' ? this.column(id) : k === 'f' ? this.floor(id) : k === 't' ? this.stair(id) : k === 'r' ? this.railing(id) : null; if (!e) return '?';
        const t = k === 'c' ? this.typeOf('column', e.type) : k === 'f' ? this.typeOf('floor', e.type) : null; return e.mark || (t ? t.name : ({ c: 'Cột ', f: 'Sàn ', t: 'Cầu thang ', r: 'Lan can ' }[k] + e.id));
      }
      if (n.kind === 'elev') return fm(this.spotZ(n.p, n.base));
      if (n.kind === 'coord') return 'Đ ' + (n.p[0] / 1000).toFixed(3) + '  B ' + (n.p[1] / 1000).toFixed(3);
      if (n.kind === 'slope') return (Math.round(this.spotSlope(n.p, n.base) * 10) / 10) + ' %';
      const c = n.pts[0], a = n.pts[1], b = n.pts[2]; if (!c || !a) return '';
      if (n.kind === 'rad') return 'R ' + Math.round(Math.hypot(a[0] - c[0], a[1] - c[1]));
      if (n.kind === 'dia') return 'Ø ' + Math.round(2 * Math.hypot(a[0] - c[0], a[1] - c[1]));
      if (!b) return '';
      let t = Math.abs(Math.atan2(b[1] - c[1], b[0] - c[0]) - Math.atan2(a[1] - c[1], a[0] - c[0])); if (t > Math.PI) t = 2 * Math.PI - t;
      if (n.kind === 'ang') return (Math.round(t * 1800 / Math.PI) / 10) + '°';
      if (n.kind === 'arc') return 'Cung ' + Math.round(Math.hypot(a[0] - c[0], a[1] - c[1]) * t);
      return '';
    },
  });
  /* ===== Công cụ sửa tường: xoay, đối xứng, tách, cắt/nối góc, offset, căn chỉnh, sao chép biến đổi ===== */
  Object.assign(BimDoc.prototype, {
    wallsCenter(ids) { const ws = ids.map((i) => this.wall(i)).filter(Boolean); if (!ws.length) return [0, 0]; const xs = [], ys = []; for (const w of ws) { xs.push(w.a[0], w.b[0]); ys.push(w.a[1], w.b[1]); } return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; },
    rotateWalls(ids, deg, c) { const ws = ids.map((i) => this.wall(i)).filter(Boolean); if (!ws.length) return false; c = c || this.wallsCenter(ids); const a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), R = (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]; for (const w of ws) { w.a = R(w.a); w.b = R(w.b); } return true; },
    mirrorWalls(ids, axis, c) {
      const ws = ids.map((i) => this.wall(i)).filter(Boolean); if (!ws.length) return false; c = c || this.wallsCenter(ids); const M = axis === 'h' ? (p) => [p[0], 2 * c[1] - p[1]] : (p) => [2 * c[0] - p[0], p[1]];
      const set = new Set(ids); for (const w of ws) { w.a = M(w.a); w.b = M(w.b); if (w.loc === 'ext') w.loc = 'int'; else if (w.loc === 'int') w.loc = 'ext'; } for (const o of this.openings) if (set.has(o.wall)) { o.hand = -(o.hand || 1); }
      return true;
    },
    /* tách tường tại điểm p: trả về tường mới (phần sau) hoặc null nếu không hợp lệ */
    splitWall(id, p) {
      const w = this.wall(id); if (!w) return null; const L = this.length(w), t = this.tOnWall(w, p); if (t < 50 || t > L - 50) return null;
      const ops = this.openingsOf(id); if (ops.some((o) => o.t - o.w / 2 < t && o.t + o.w / 2 > t)) return null;
      const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], q = [w.a[0] + u[0] * t, w.a[1] + u[1] * t], w2 = Object.assign({}, JSON.parse(JSON.stringify(w)), { id: this.nextId++, a: q.slice(), b: w.b.slice() });
      w.b = q.slice(); this.walls.push(w2); for (const o of ops) if (o.t > t) { o.wall = w2.id; o.t -= t; } return w2;
    },
    /* cắt/nối góc: kéo hai tường tới giao điểm tim của chúng, di chuyển đầu mút gần điểm bấm */
    trimCorner(idA, pA, idB, pB) {
      const A = this.wall(idA), B = this.wall(idB); if (!A || !B || A === B) return false; const r = [A.b[0] - A.a[0], A.b[1] - A.a[1]], s = [B.b[0] - B.a[0], B.b[1] - B.a[1]], rxs = r[0] * s[1] - r[1] * s[0]; if (Math.abs(rxs) < 1e-6 * Math.hypot(...r) * Math.hypot(...s)) return false;
      const qp = [B.a[0] - A.a[0], B.a[1] - A.a[1]], t = (qp[0] * s[1] - qp[1] * s[0]) / rxs, I = [A.a[0] + r[0] * t, A.a[1] + r[1] * t], bk = [A.a.slice(), A.b.slice(), B.a.slice(), B.b.slice()];
      const mv = (w, p) => { const L = this.length(w), ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L, tc = (p[0] - w.a[0]) * ux + (p[1] - w.a[1]) * uy, tI = (I[0] - w.a[0]) * ux + (I[1] - w.a[1]) * uy; if (tc < tI) w.b = I.slice(); else w.a = I.slice(); }; /* giữ phần phía điểm bấm (như Revit), đầu bên kia dời tới giao điểm */
      mv(A, pA); mv(B, pB); const ok = (w) => this.length(w) > 1 && this.openingsOf(w.id).every((o) => o.t - o.w / 2 >= -0.5 && o.t + o.w / 2 <= this.length(w) + 0.5);
      if (!ok(A) || !ok(B)) { A.a = bk[0]; A.b = bk[1]; B.a = bk[2]; B.b = bk[3]; return false; } return true;
    },
    /* offset: bản sao tường dịch vuông góc d (d>0 về bên trái hướng a→b) */
    offsetWall(id, d) { const w = this.wall(id); if (!w || !d) return null; const L = this.length(w), n = [-(w.b[1] - w.a[1]) / L * d, (w.b[0] - w.a[0]) / L * d]; const w2 = Object.assign({}, JSON.parse(JSON.stringify(w)), { id: this.nextId++, a: [w.a[0] + n[0], w.a[1] + n[1]], b: [w.b[0] + n[0], w.b[1] + n[1]] }); this.walls.push(w2); return w2; },
    /* căn chỉnh: dời tường tgt (song song) về trùng tim tường ref; các tường nối ở đầu mút đi theo */
    alignWall(refId, tgtId) {
      const R = this.wall(refId), W = this.wall(tgtId); if (!R || !W || R === W) return false; const L = this.length(R), n = [-(R.b[1] - R.a[1]) / L, (R.b[0] - R.a[0]) / L], u = [-n[1], n[0]], L2 = this.length(W), v = [(W.b[0] - W.a[0]) / L2, (W.b[1] - W.a[1]) / L2];
      if (Math.abs(v[0] * n[0] + v[1] * n[1]) > 0.02) return false; const d = (R.a[0] - W.a[0]) * n[0] + (R.a[1] - W.a[1]) * n[1]; if (Math.abs(d) < 0.01) return true;
      const oa = W.a.slice(), ob = W.b.slice(), mvp = (p) => [p[0] + n[0] * d, p[1] + n[1] * d]; W.a = mvp(W.a); W.b = mvp(W.b);
      for (const o of this.walls) { if (o === W) continue; if (Math.hypot(o.a[0] - oa[0], o.a[1] - oa[1]) < 2 || Math.hypot(o.a[0] - ob[0], o.a[1] - ob[1]) < 2) o.a = mvp(o.a); if (Math.hypot(o.b[0] - oa[0], o.b[1] - oa[1]) < 2 || Math.hypot(o.b[0] - ob[0], o.b[1] - ob[1]) < 2) o.b = mvp(o.b); }
      return true;
    },
    /* ===== Căn chỉnh kiểu Revit (Align): đường tham chiếu → đường cần dời; mặt-mặt, tim-tim, lưới, mặt phẳng tham chiếu, cạnh sàn, cạnh/tim cột ===== */
    /* mọi đường có thể căn trên mặt bằng lv: {t,id,i,kind,a,b}; pref 'face' (mặt tường, cạnh cột) hoặc 'center' (tim tường, tim cột) */
    alignCands(lv, z, pref) {
      const out = [], face = pref !== 'center', push = (c) => { if (dist(c.a, c.b) > 1) out.push(c); };
      for (const w of this.walls) {
        if (!this.planClass(w, lv, z)) continue; const L = this.length(w); if (L < 1) continue; const { eL, eR } = this.edges(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], off = (e) => ({ a: [w.a[0] + n[0] * e, w.a[1] + n[1] * e], b: [w.b[0] + n[0] * e, w.b[1] + n[1] * e] });
        if (face) { push(Object.assign({ t: 'w', id: w.id, i: 'L', kind: 'face' }, off(eL))); push(Object.assign({ t: 'w', id: w.id, i: 'R', kind: 'face' }, off(eR))); } else push({ t: 'w', id: w.id, i: 'C', kind: 'center', a: w.a.slice(), b: w.b.slice() });
      }
      for (const g of this.grids) if (g.kind !== 'arc') push({ t: 'g', id: g.id, i: 0, kind: 'grid', a: g.a.slice(), b: g.b.slice() });
      for (const r of this.refs || []) push({ t: 'p', id: r.id, i: 0, kind: 'ref', a: r.a.slice(), b: r.b.slice() });
      for (const f of this.floors) { if (f.base !== lv && !this.classZ(this.floorZ(f), lv, z)) continue; f.pts.forEach((p, i) => push({ t: 'f', id: f.id, i, kind: 'edge', a: p.slice(), b: f.pts[(i + 1) % f.pts.length].slice() })); }
      for (const c of this.columns) {
        if (!this.classZ(this.columnZ(c), lv, z)) continue; const r = (c.rot || 0) * Math.PI / 180, u = [Math.cos(r), Math.sin(r)], v = [-u[1], u[0]], cx = c.p[0], cy = c.p[1];
        if (face && c.shape !== 'round') { const P = this.columnPolygon(c); P.forEach((p, i) => push({ t: 'c', id: c.id, i, kind: 'face', a: p.slice(), b: P[(i + 1) % P.length].slice() })); }
        if (!face || c.shape === 'round') { const hw = c.w * 0.75, hd = (c.shape === 'round' ? c.w : c.d) * 0.75; push({ t: 'c', id: c.id, i: 'x', kind: 'center', a: [cx - u[0] * hw, cy - u[1] * hw], b: [cx + u[0] * hw, cy + u[1] * hw] }); push({ t: 'c', id: c.id, i: 'y', kind: 'center', a: [cx - v[0] * hd, cy - v[1] * hd], b: [cx + v[0] * hd, cy + v[1] * hd] }); }
      }
      return out;
    },
    /* dời phần tử của đường tgt để đường đó trùng đường ref (tịnh tiến vuông góc, hai đường phải song song). Trả {ok, err?} */
    alignApply(ref, tgt) {
      if (!ref || !tgt) return { ok: false, err: 'none' }; if (ref.t === tgt.t && ref.id === tgt.id) return { ok: false, err: 'same' };
      const Lr = dist(ref.a, ref.b), u = [(ref.b[0] - ref.a[0]) / Lr, (ref.b[1] - ref.a[1]) / Lr], n = [-u[1], u[0]], Lt = dist(tgt.a, tgt.b), v = [(tgt.b[0] - tgt.a[0]) / Lt, (tgt.b[1] - tgt.a[1]) / Lt];
      if (Math.abs(v[0] * n[0] + v[1] * n[1]) > 0.02) return { ok: false, err: 'par' };
      const d = (ref.a[0] - tgt.a[0]) * n[0] + (ref.a[1] - tgt.a[1]) * n[1]; if (Math.abs(d) < 0.01) return { ok: true, moved: 0 }; const mv = (p) => [p[0] + n[0] * d, p[1] + n[1] * d], near = (p, q) => dist(p, q) < 2;
      if (tgt.t === 'w') {
        const W = this.wall(tgt.id); if (!W) return { ok: false, err: 'none' }; const oa = W.a.slice(), ob = W.b.slice(), snap = this.walls.map((o) => [o, o.a.slice(), o.b.slice()]);
        W.a = mv(W.a); W.b = mv(W.b); for (const o of this.walls) { if (o === W) continue; if (near(o.a, oa) || near(o.a, ob)) o.a = mv(o.a); if (near(o.b, oa) || near(o.b, ob)) o.b = mv(o.b); }
        const fits = (w) => this.length(w) > 1 && this.openingsOf(w.id).every((q) => q.t - q.w / 2 >= -0.5 && q.t + q.w / 2 <= this.length(w) + 0.5);
        if (!this.walls.every(fits)) { for (const [o, a, b] of snap) { o.a = a; o.b = b; } return { ok: false, err: 'fit' }; }
      } else if (tgt.t === 'g') { const g = this.grid(tgt.id); if (!g) return { ok: false, err: 'none' }; g.a = mv(g.a); g.b = mv(g.b); }
      else if (tgt.t === 'p') { const r = this.refs.find((q) => q.id === tgt.id); if (!r) return { ok: false, err: 'none' }; r.a = mv(r.a); r.b = mv(r.b); }
      else if (tgt.t === 'f') { const f = this.floor(tgt.id); if (!f) return { ok: false, err: 'none' }; const bk = f.pts.map((p) => p.slice()), j = (tgt.i + 1) % f.pts.length; f.pts[tgt.i] = mv(f.pts[tgt.i]); f.pts[j] = mv(f.pts[j]); if (Math.abs(shoelace(f.pts)) < 1) { f.pts = bk; return { ok: false, err: 'fit' }; } }
      else if (tgt.t === 'c') { const c = this.column(tgt.id); if (!c) return { ok: false, err: 'none' }; c.p = mv(c.p); }
      else return { ok: false, err: 'none' };
      return { ok: true, moved: Math.abs(d) };
    },
    /* ===== Kích thước tạm của tường (Temporary Dimensions): chiều dài + khoảng cách tới tường/lưới song song gần nhất ở mỗi bên ===== */
    tempDimsWall(id, lv, z) {
      const w = this.wall(id); if (!w) return null; const L = this.length(w); if (L < 1) return null; const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], pr = (p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], pn = (p) => (p[0] - w.a[0]) * n[0] + (p[1] - w.a[1]) * n[1];
      const best = { 1: null, '-1': null }, take = (sd, d, t, tgt) => { const k = sd > 0 ? 1 : -1, a = Math.abs(d); if (a < 1) return; if (!best[k] || a < best[k].value) best[k] = { side: k, value: a, t, tgt }; };
      for (const o of this.walls) {
        if (o === w || !this.planClass(o, lv, z)) continue; const Lo = this.length(o); if (Lo < 1) continue; const vo = [(o.b[0] - o.a[0]) / Lo, (o.b[1] - o.a[1]) / Lo]; if (Math.abs(vo[0] * n[0] + vo[1] * n[1]) > 0.02) continue;
        const t0 = Math.max(0, Math.min(pr(o.a), pr(o.b))), t1 = Math.min(L, Math.max(pr(o.a), pr(o.b))); if (t1 - t0 < 1) continue; take(pn(o.a), pn(o.a), (t0 + t1) / 2, { t: 'w', id: o.id });
      }
      for (const g of this.grids) { if (g.kind === 'arc') continue; const Lg = dist(g.a, g.b), vg = [(g.b[0] - g.a[0]) / Lg, (g.b[1] - g.a[1]) / Lg]; if (Lg < 1 || Math.abs(vg[0] * n[0] + vg[1] * n[1]) > 0.02) continue; take(pn(g.a), pn(g.a), L / 2, { t: 'g', id: g.id }); }
      return { len: (this.isJoined(w, 'a') && this.isJoined(w, 'b')) ? null : { a: w.a.slice(), b: w.b.slice(), value: L }, perp: [best[1], best[-1]].filter(Boolean).map((d) => ({ side: d.side, value: d.value, t: d.t, p0: [w.a[0] + u[0] * d.t, w.a[1] + u[1] * d.t], p1: [w.a[0] + u[0] * d.t + n[0] * d.side * d.value, w.a[1] + u[1] * d.t + n[1] * d.side * d.value], tgt: d.tgt })), u, n };
    },
    /* đổi chiều dài tường: đầu a đứng yên, đầu b dời; các tường nối ở b đi theo. false nếu cửa không còn đủ chỗ */
    setWallLength(id, len) {
      const w = this.wall(id); if (!w || !(len >= 1)) return false; const L = this.length(w), jA = this.isJoined(w, 'a'), jB = this.isJoined(w, 'b'); if (jA && jB) return false; const end = jB ? 'a' : 'b', fix = end === 'b' ? w.a : w.b, u = end === 'b' ? [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L] : [(w.a[0] - w.b[0]) / L, (w.a[1] - w.b[1]) / L], p = [fix[0] + u[0] * len, fix[1] + u[1] * len], snap = this.walls.map((o) => [o, o.a.slice(), o.b.slice()]);
      if (!this.moveEndpoint(id, end, p)) return false; const fits = (x) => this.length(x) > 1 && this.openingsOf(x.id).every((q) => q.t - q.w / 2 >= -0.5 && q.t + q.w / 2 <= this.length(x) + 0.5);
      if (!this.walls.every(fits)) { for (const [o, a, b] of snap) { o.a = a; o.b = b; } return false; } return true;
    },
    /* tịnh tiến tường theo vec; tường nối ở hai đầu mút đi theo (giữ nguyên nối góc) */
    shiftWall(id, vec) {
      const W = this.wall(id); if (!W) return false; const oa = W.a.slice(), ob = W.b.slice(), mv = (p) => [p[0] + vec[0], p[1] + vec[1]], near = (p, q) => dist(p, q) < 2, snap = this.walls.map((o) => [o, o.a.slice(), o.b.slice()]);
      W.a = mv(W.a); W.b = mv(W.b); for (const o of this.walls) { if (o === W) continue; if (near(o.a, oa) || near(o.a, ob)) o.a = mv(o.a); if (near(o.b, oa) || near(o.b, ob)) o.b = mv(o.b); }
      const fits = (x) => this.length(x) > 1 && this.openingsOf(x.id).every((q) => q.t - q.w / 2 >= -0.5 && q.t + q.w / 2 <= this.length(x) + 0.5); if (!this.walls.every(fits)) { for (const [o, a, b] of snap) { o.a = a; o.b = b; } return false; } return true;
    },
    /* đổi khoảng cách từ tường tới đường song song ở phía side (±1 theo pháp tuyến) thành value: tường dời, đường kia đứng yên */
    setWallGap(id, side, value, lv, z) {
      const T = this.tempDimsWall(id, lv, z); if (!T) return false; const d = T.perp.find((x) => x.side === side); if (!d || !(value >= 0)) return false; const delta = value - d.value; return this.shiftWall(id, [-T.n[0] * side * delta, -T.n[1] * side * delta]);
    },
    /* đảo mặt trong / mặt ngoài của tường: đảo hướng a↔b (mặt ngoài nằm bên trái hướng a→b); cửa giữ nguyên vị trí vật lý */
    /* ---- Ghim, khớp kiểu, tỷ lệ, tách có khe, cắt tới tường, gắn đỉnh/đáy ---- */
    elemOf(key) { const C = { w: 'walls', o: 'openings', f: 'floors', c: 'columns', k: 'comps', t: 'stairs', r: 'railings', v: 'curtains', g: 'shafts', l: 'mlines', x: 'texts3d' }[key[0]]; return C && this[C] ? this[C].find((e) => e.id === +key.slice(1)) : null; },
    pinKeys() { const out = []; for (const [c, k] of [['walls', 'w'], ['openings', 'o'], ['floors', 'f'], ['columns', 'c'], ['comps', 'k'], ['stairs', 't'], ['railings', 'r'], ['curtains', 'v'], ['shafts', 'g'], ['mlines', 'l'], ['texts3d', 'x']]) for (const e of this[c] || []) if (e.pin) out.push(k + e.id); return out; },
    setPin(keys, on) { let n = 0; for (const k of keys) { const e = this.elemOf(k); if (e && !!e.pin !== !!on) { if (on) e.pin = true; else delete e.pin; n++; } } return n; },
    /* chụp trạng thái các phần tử đã ghim (không tính cờ ghim) để biết thao tác nào làm đổi chúng */
    pinState() { const m = new Map(); for (const k of this.pinKeys()) { const e = this.elemOf(k), c = Object.assign({}, e); delete c.pin; m.set(k, JSON.stringify(c)); } return m; },
    pinViolations(before) { const bad = []; for (const [k, js] of before) { const e = this.elemOf(k); if (!e) { bad.push(k); continue; } const c = Object.assign({}, e); delete c.pin; if (JSON.stringify(c) !== js) bad.push(k); } return bad; },
    /* khớp kiểu: dst lấy các thông số kiểu của src (cùng loại phần tử), giữ nguyên vị trí */
    matchType(srcKey, dstKey) {
      if (srcKey[0] !== dstKey[0] || srcKey === dstKey) return false; const A = this.elemOf(srcKey), B = this.elemOf(dstKey); if (!A || !B) return false;
      if (srcKey[0] === 'o' && A.kind !== B.kind) return false;
      const SKIP = new Set(['id', 'a', 'b', 'p', 'pts', 't', 'wall', 'base', 'top', 'baseOff', 'topOff', 'off', 'hand', 'swing', 'rot', 'pin', 'loc', 'jA', 'jB', 'phase', 'phaseDem', 'mark', 'comments', 'name', 'h', 'attTop', 'attBase', 'sill']);
      for (const k of Object.keys(A)) if (!SKIP.has(k)) B[k] = JSON.parse(JSON.stringify(A[k])); return true;
    },
    /* tỷ lệ: phóng/thu vị trí các phần tử quanh điểm c theo hệ số f (kích thước tiết diện giữ nguyên) */
    scaleElems(keys, c, f) {
      if (!(f > 0.01 && f < 100) || !keys.length) return false; const S2 = (p) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f], bak = JSON.stringify(this.toJSON()); let n = 0; const wall = new Set();
      for (const k of keys) { const e = this.elemOf(k); if (!e) continue; if (k[0] === 'w') { e.a = S2(e.a); e.b = S2(e.b); wall.add(e.id); n++; } else if (e.p) { e.p = S2(e.p); n++; } else if (e.pts) { e.pts = e.pts.map(S2); n++; } else if (e.a && e.b) { e.a = S2(e.a); e.b = S2(e.b); n++; } }
      for (const o of this.openings) if (wall.has(o.wall)) o.t *= f;
      const ok = this.walls.every((x) => this.length(x) > 1 && this.openingsOf(x.id).every((q) => q.t - q.w / 2 >= -0.5 && q.t + q.w / 2 <= this.length(x) + 0.5));
      if (!n || !ok) { const d = BimDoc.fromJSON(JSON.parse(bak)); for (const kk of Object.keys(d)) this[kk] = d[kk]; return false; } return true;
    },
    /* tách tường có khe hở gap (mm) tại điểm p */
    splitWallGap(id, p, gap) {
      const w = this.wall(id); if (!w || !(gap > 0)) return null; const L = this.length(w), t = this.tOnWall(w, p), h = gap / 2; if (t - h < 50 || t + h > L - 50) return null;
      if (this.openingsOf(id).some((o) => o.t + o.w / 2 > t - h && o.t - o.w / 2 < t + h)) return null;
      const w2 = this.splitWall(id, p); if (!w2) return null; const u = [(w.b[0] - w.a[0]) / (this.length(w) || 1), (w.b[1] - w.a[1]) / (this.length(w) || 1)], u2 = [(w2.b[0] - w2.a[0]) / this.length(w2), (w2.b[1] - w2.a[1]) / this.length(w2)];
      w.b = [w.b[0] - u[0] * h, w.b[1] - u[1] * h]; w2.a = [w2.a[0] + u2[0] * h, w2.a[1] + u2[1] * h]; for (const o of this.openingsOf(w2.id)) o.t -= h; delete w.jB; delete w2.jA; return w2;
    },
    /* cắt/kéo dài tường tgt tới đường tim của tường biên bnd; giữ phần phía điểm bấm pT */
    trimToWall(bndId, tgtId, pT) {
      const B = this.wall(bndId), T = this.wall(tgtId); if (!B || !T || B === T) return false; const r = [T.b[0] - T.a[0], T.b[1] - T.a[1]], s = [B.b[0] - B.a[0], B.b[1] - B.a[1]], rxs = r[0] * s[1] - r[1] * s[0]; if (Math.abs(rxs) < 1e-6 * Math.hypot(...r) * Math.hypot(...s)) return false;
      const qp = [B.a[0] - T.a[0], B.a[1] - T.a[1]], tI = (qp[0] * s[1] - qp[1] * s[0]) / rxs, I = [T.a[0] + r[0] * tI, T.a[1] + r[1] * tI], tc = this.tOnWall(T, pT) / (this.length(T) || 1), end = tc < tI ? 'b' : 'a';
      const bak = [T.a.slice(), T.b.slice()]; if (!this.moveEndpoint(tgtId, end, I)) return false; const fits = (x) => this.length(x) > 1 && this.openingsOf(x.id).every((q) => q.t - q.w / 2 >= -0.5 && q.t + q.w / 2 <= this.length(x) + 0.5);
      if (!this.walls.every(fits)) { T.a = bak[0]; T.b = bak[1]; return false; } return true;
    },
    /* gắn đỉnh/đáy tường vào sàn/trần/mái (mặt phẳng ngang): kind 'top' | 'base' ; fid = null để bỏ gắn */
    attachWalls(ids, kind, fid) { let n = 0; if (fid != null && !this.floor(fid)) return 0; for (const id of ids) { const w = this.wall(id); if (!w) continue; const k = kind === 'top' ? 'attTop' : 'attBase'; if (fid == null) { if (w[k]) { delete w[k]; n++; } } else { w[k] = fid; n++; } } return n; },
    /* đối xứng tường qua trục đi qua p,q; copy=true giữ bản gốc */
    mirrorWallsAxis(ids, p, q, copy) {
      const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy; if (L2 < 1 || !ids.length) return null;
      const fn = (a) => { const t = ((a[0] - p[0]) * dx + (a[1] - p[1]) * dy) / L2, fx = p[0] + t * dx, fy = p[1] + t * dy; return [2 * fx - a[0], 2 * fy - a[1]]; };
      const out = this.copyWallsXf(ids, fn, true); if (!copy) this.removeWalls(ids); return out;
    },
    /* ghi đè đồ họa theo view: ov = {color, w} hoặc null để xóa */
    setOverride(viewKey, keys, ov) { const vp = this.viewProps[viewKey] = Object.assign({}, this.viewProps[viewKey]); const m = Object.assign({}, vp.ov); for (const k of keys) { if (ov) m[k] = { color: ov.color, w: ov.w || 0 }; else delete m[k]; } vp.ov = m; return true; },
    flipWall(id) {
      const w = this.wall(id); if (!w) return false; const L = this.length(w); [w.a, w.b] = [w.b, w.a]; const ja = w.jA, jb = w.jB; delete w.jA; delete w.jB; if (jb) w.jA = jb; if (ja) w.jB = ja;
      for (const o of this.openingsOf(id)) { o.t = L - o.t; o.hand = -(o.hand || 1); o.swing = -(o.swing || 1); } return true;
    },
    /* sao chép tường (cùng cửa) qua phép biến đổi điểm fn; mirror=true thì đổi hướng bản lề cửa và ext/int */
    copyWallsXf(ids, fn, mirror) {
      const map = new Map(), out = []; for (const id of ids) { const w = this.wall(id); if (!w) continue; const w2 = Object.assign({}, JSON.parse(JSON.stringify(w)), { id: this.nextId++, a: fn(w.a), b: fn(w.b) }); if (mirror) w2.loc = w.loc === 'ext' ? 'int' : w.loc === 'int' ? 'ext' : w.loc; this.walls.push(w2); map.set(id, w2.id); out.push(w2); }
      for (const o of this.openings.slice()) if (map.has(o.wall)) this.openings.push(Object.assign({}, JSON.parse(JSON.stringify(o)), { id: (this.eseq.open = (this.eseq.open || 0) + 1), wall: map.get(o.wall), hand: mirror ? -(o.hand || 1) : o.hand }));
      return out;
    },
  });
  /* ===== Cấu kiện (đồ đạc, thiết bị), Đường mô hình, Mặt phẳng tham chiếu, Chữ 3D ===== */
  const box = (x0, y0, x1, y1, z0, z1, color) => ({ x0, y0, x1, y1, z0, z1, color });
  const COMP_LIB = {
    bed: { name: 'Giường đôi', w: 1600, d: 2000, h: 600, color: '#b8957a', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, 350, '#8a6a4f'), box(-w / 2 + 40, -d / 2 + 120, w / 2 - 40, d / 2 - 20, 350, 480, '#e9e4dc'), box(-w / 2, -d / 2, w / 2, -d / 2 + 80, 0, h, '#6e523c'), box(-w / 2 + 120, -d / 2 + 160, -40, -d / 2 + 560, 480, 560, '#f6f3ee'), box(40, -d / 2 + 160, w / 2 - 120, -d / 2 + 560, 480, 560, '#f6f3ee')] },
    sofa: { name: 'Sofa 3 chỗ', w: 2100, d: 900, h: 820, color: '#7c8aa0', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, 420, '#66748a'), box(-w / 2, -d / 2, w / 2, -d / 2 + 200, 420, h), box(-w / 2, -d / 2, -w / 2 + 180, d / 2, 420, 620), box(w / 2 - 180, -d / 2, w / 2, d / 2, 420, 620)] },
    armchair: { name: 'Ghế bành', w: 850, d: 850, h: 820, color: '#8f7a68', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, 420), box(-w / 2, -d / 2, w / 2, -d / 2 + 180, 420, h), box(-w / 2, -d / 2, -w / 2 + 150, d / 2, 420, 620), box(w / 2 - 150, -d / 2, w / 2, d / 2, 420, 620)] },
    dtable: { name: 'Bàn ăn', w: 1600, d: 900, h: 750, color: '#a9825a', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, h - 40, h), box(-w / 2 + 40, -d / 2 + 40, -w / 2 + 100, -d / 2 + 100, 0, h - 40), box(w / 2 - 100, -d / 2 + 40, w / 2 - 40, -d / 2 + 100, 0, h - 40), box(-w / 2 + 40, d / 2 - 100, -w / 2 + 100, d / 2 - 40, 0, h - 40), box(w / 2 - 100, d / 2 - 100, w / 2 - 40, d / 2 - 40, 0, h - 40)] },
    chair: { name: 'Ghế', w: 450, d: 450, h: 900, color: '#9b7b57', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 420, 460), box(-w / 2, -d / 2, -w / 2 + 40, -d / 2 + 40, 0, 420), box(w / 2 - 40, -d / 2, w / 2, -d / 2 + 40, 0, 420), box(-w / 2, d / 2 - 40, -w / 2 + 40, d / 2, 0, 420), box(w / 2 - 40, d / 2 - 40, w / 2, d / 2, 0, 420), box(-w / 2, -d / 2, w / 2, -d / 2 + 40, 460, h)] },
    desk: { name: 'Bàn làm việc', w: 1400, d: 650, h: 750, color: '#8d8f94', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, h - 35, h), box(-w / 2, -d / 2, -w / 2 + 40, d / 2, 0, h - 35), box(w / 2 - 40, -d / 2, w / 2, d / 2, 0, h - 35)] },
    wardrobe: { name: 'Tủ quần áo', w: 1200, d: 600, h: 2200, color: '#c4b8a6', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h)] },
    tvcab: { name: 'Kệ TV', w: 1800, d: 400, h: 450, color: '#6a6e76', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 100, h, '#6a6e76'), box(-w / 2, -d / 2, -w / 2 + 40, d / 2, 0, 100), box(w / 2 - 40, -d / 2, w / 2, d / 2, 0, 100)] },
    toilet: { name: 'Bồn cầu', w: 400, d: 700, h: 800, color: '#eeeeee', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, -d / 2 + 200, 300, h), box(-w / 2 + 20, -d / 2 + 200, w / 2 - 20, d / 2, 0, 400)] },
    basin: { name: 'Lavabo', w: 600, d: 480, h: 850, color: '#eeeeee', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h - 150, '#cfc7bb'), box(-w / 2, -d / 2, w / 2, d / 2, h - 150, h)] },
    bathtub: { name: 'Bồn tắm', w: 1700, d: 750, h: 550, color: '#f2f2f2', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h)] },
    counter: { name: 'Tủ bếp', w: 2400, d: 600, h: 900, color: '#d8d2c8', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h - 40, '#d8d2c8'), box(-w / 2 - 10, -d / 2 - 10, w / 2 + 10, d / 2 + 10, h - 40, h, '#55585f')] },
    fridge: { name: 'Tủ lạnh', w: 700, d: 700, h: 1800, color: '#c9ccd2', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h)] },
    block: { name: 'Khối tùy ý', w: 1000, d: 1000, h: 1000, color: '#a0a8b8', parts: (w, d, h) => [box(-w / 2, -d / 2, w / 2, d / 2, 0, h)] },
  };
  Object.assign(BimDoc.prototype, {
    COMP_DEF(kind) { return COMP_LIB[kind] || COMP_LIB.block; },
    comp(id) { return this.comps.find((c) => c.id === id); },
    addComp(kind, p, props) { const L = COMP_LIB[kind]; if (!L) return null; const id = (this.eseq.comp = (this.eseq.comp || 0) + 1), c = Object.assign({ id, kind, p: [p[0], p[1]], w: L.w, d: L.d, h: L.h, rot: 0, base: this.levels[0].id, baseOff: 0, color: L.color, mark: '' }, props || {}); c.id = id; this.comps.push(c); return c; },
    setComp(id, p) { const c = this.comp(id); if (!c) return false; for (const k of ['w', 'd', 'h']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; c[k] = +p[k]; } if (p.rot !== undefined) c.rot = +p.rot || 0; if (p.baseOff !== undefined) c.baseOff = +p.baseOff || 0; if (p.px !== undefined) c.p[0] = +p.px || 0; if (p.py !== undefined) c.p[1] = +p.py || 0; if (p.color) c.color = p.color; if (p.mark !== undefined) c.mark = String(p.mark); if (p.base !== undefined) c.base = this.level(+p.base).id; return applyExtra(c, p, ['comments', 'phase', 'phaseDem']); },
    removeComp(id) { const n = this.comps.length; this.comps = this.comps.filter((c) => c.id !== id); return n !== this.comps.length; },
    compOutline(c) { return this._rotBox(c, -c.w / 2, -c.d / 2, c.w / 2, c.d / 2); },
    _rotBox(c, x0, y0, x1, y1) { const a = (c.rot || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), R = (x, y) => [c.p[0] + x * co - y * si, c.p[1] + x * si + y * co]; return [R(x0, y0), R(x1, y0), R(x1, y1), R(x0, y1)]; },
    compParts(c) { const L = COMP_LIB[c.kind]; if (!L) return []; const z0 = this.level(c.base).elev + (c.baseOff || 0); return L.parts(c.w, c.d, c.h).map((b) => ({ poly: this._rotBox(c, b.x0, b.y0, b.x1, b.y1), z0: z0 + b.z0, z1: z0 + b.z1, color: b.color || c.color })); },
    compZ(c) { const z0 = this.level(c.base).elev + (c.baseOff || 0); return { z0, z1: z0 + c.h }; },
    /* đường mô hình: đoạn 3D nằm ngang ở cao độ base + off */
    mline(id) { return this.mlines.find((c) => c.id === id); },
    addMLine(a, b, props) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 10) return null; const id = (this.eseq.mline = (this.eseq.mline || 0) + 1), m = Object.assign({ id, a: [a[0], a[1]], b: [b[0], b[1]], base: this.levels[0].id, off: 0, color: '#ffb454' }, props || {}); m.id = id; this.mlines.push(m); return m; },
    setMLine(id, p) { const m = this.mline(id); if (!m) return false; if (p.off !== undefined) m.off = +p.off || 0; if (p.color) m.color = p.color; if (p.base !== undefined) m.base = this.level(+p.base).id; return true; },
    removeMLine(id) { const n = this.mlines.length; this.mlines = this.mlines.filter((c) => c.id !== id); return n !== this.mlines.length; },
    mlineZ(m) { return this.level(m.base).elev + (m.off || 0); },
    refplane(id) { return this.refs.find((c) => c.id === id); },
    addRef(a, b, name) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 10) return null; const id = (this.eseq.ref = (this.eseq.ref || 0) + 1), r = { id, a: [a[0], a[1]], b: [b[0], b[1]], name: name || 'Mặt phẳng ' + id, base: this.levels[0].id }; this.refs.push(r); return r; },
    setRef(id, p) { const r = this.refplane(id); if (!r) return false; if (p.name !== undefined) r.name = String(p.name); return true; },
    removeRef(id) { const n = this.refs.length; this.refs = this.refs.filter((c) => c.id !== id); return n !== this.refs.length; },
    t3d(id) { return this.texts3d.find((c) => c.id === id); },
    addText3d(p, text, props) { const id = (this.eseq.t3d = (this.eseq.t3d || 0) + 1), t = Object.assign({ id, p: [p[0], p[1]], text: text || 'Chữ 3D', size: 400, thick: 80, rot: 0, base: this.levels[0].id, baseOff: 0, color: '#d9dee8' }, props || {}); t.id = id; this.texts3d.push(t); return t; },
    setText3d(id, p) { const t = this.t3d(id); if (!t) return false; if (p.text !== undefined) { if (!String(p.text).trim()) return false; t.text = String(p.text); } for (const k of ['size', 'thick']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; t[k] = +p[k]; } if (p.rot !== undefined) t.rot = +p.rot || 0; if (p.baseOff !== undefined) t.baseOff = +p.baseOff || 0; if (p.px !== undefined) t.p[0] = +p.px || 0; if (p.py !== undefined) t.p[1] = +p.py || 0; if (p.color) t.color = p.color; if (p.base !== undefined) t.base = this.level(+p.base).id; return true; },

    removeKey(key) { this.removeJoinsOf(key); const id = +key.slice(1), M = { w: 'removeWalls', o: 'removeOpening', f: 'removeFloor', c: 'removeColumn', t: 'removeStair', r: 'removeRailing', m: 'removeRoom', a: 'removeArea', q: 'removeSep', n: 'removeNote', k: 'removeComp', g: 'removeShaft', u: 'removeUnder', v: 'removeCurtain', l: 'removeMLine', p: 'removeRef', x: 'removeText3d', s: 'removeSection' }[key[0]]; if (!M || !this[M]) return false; return key[0] === 'w' ? (this.removeWalls([id]), true) : this[M](id); },
    mgroup(id) { return this.mgroups.find((c) => c.id === id); },
    mgroupOf(key) { return this.mgroups.find((g) => g.members.includes(key)); },
    addMGroup(members, name) { const m = Array.from(new Set(members || [])).filter((k) => !this.mgroupOf(k)); if (m.length < 2) return null; const id = (this.eseq.mgrp = (this.eseq.mgrp || 0) + 1), g = { id, name: name || 'Nhóm ' + id, members: m }; this.mgroups.push(g); return g; },
    setMGroup(id, p) { const g = this.mgroup(id); if (!g) return false; if (p.name !== undefined && String(p.name).trim()) g.name = String(p.name); return true; },
    removeMGroup(id) { const n = this.mgroups.length; this.mgroups = this.mgroups.filter((c) => c.id !== id); return n !== this.mgroups.length; },
    under(id) { return this.unders.find((c) => c.id === id); },
    addUnder(kind, props) { if (kind !== 'img' && kind !== 'cad') return null; const id = (this.eseq.und = (this.eseq.und || 0) + 1), t = Object.assign({ kind, name: kind === 'img' ? 'Hình ảnh ' + id : 'CAD ' + id, base: this.levels[0].id, p: [0, 0], w: 5000, h: 5000, opacity: 0.6, pin: false }, props || {}); t.id = id; if (kind === 'cad') { t.lines = t.lines || []; this.fitUnder(t); } this.unders.push(t); return t; },
    fitUnder(t) { let a = [Infinity, Infinity, -Infinity, -Infinity]; for (const pl of t.lines) for (const q of pl) { a[0] = Math.min(a[0], q[0]); a[1] = Math.min(a[1], q[1]); a[2] = Math.max(a[2], q[0]); a[3] = Math.max(a[3], q[1]); } t.bb = Number.isFinite(a[0]) ? a : null; },
    setUnder(id, p) { const t = this.under(id); if (!t) return false; if (p.name !== undefined) t.name = String(p.name); for (const k of ['w', 'h']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; t[k] = +p[k]; } if (p.opacity !== undefined) t.opacity = Math.max(0.05, Math.min(1, +p.opacity)); if (p.px !== undefined) t.p[0] = +p.px || 0; if (p.py !== undefined) t.p[1] = +p.py || 0; if (p.base !== undefined) t.base = +p.base; if (p.pin !== undefined) t.pin = !!(+p.pin || p.pin === true); return true; },
    removeUnder(id) { const n = this.unders.length; this.unders = this.unders.filter((c) => c.id !== id); return n !== this.unders.length; },
    shaft(id) { return this.shafts.find((c) => c.id === id); },
    addShaft(pts, props) { if (!pts || pts.length < 3 || Math.abs(shoelace(pts)) < 1) return null; const id = (this.eseq.shaft = (this.eseq.shaft || 0) + 1), t = Object.assign({ name: 'Giếng ' + id, base: this.levels[0].id, top: this.levels[this.levels.length - 1].id }, props || {}); t.id = id; t.pts = pts.map((q) => [q[0], q[1]]); this.shafts.push(t); return t; },
    setShaft(id, p) { const t = this.shaft(id); if (!t) return false; if (p.name !== undefined) t.name = String(p.name); if (p.base !== undefined) t.base = +p.base; if (p.top !== undefined) t.top = +p.top; return true; },
    removeShaft(id) { const n = this.shafts.length; this.shafts = this.shafts.filter((c) => c.id !== id); return n !== this.shafts.length; },
    /* các lỗ (đa giác) cắt vào sàn f: giếng có cao độ sàn nằm trong [mức đáy, mức đỉnh] */
    holesFor(f) { const z = this.floorZ(f), out = []; for (const s of this.shafts) { if (s.floor) { if (s.floor === f.id) out.push(s.pts); continue; } if (s.only && (f.sub || 'floor') !== s.only) continue; const a = this.level(s.base).elev, b = this.level(s.top).elev; if (z.z1 >= Math.min(a, b) - 1 && z.z1 <= Math.max(a, b) + 1) out.push(s.pts); } return out; },
    curtain(id) { return this.curtains.find((c) => c.id === id); },
    addCurtain(a, b, props) { if (dist(a, b) < 300) return null; const id = (this.eseq.curt = (this.eseq.curt || 0) + 1), t = Object.assign({ base: this.levels[0].id, baseOff: 0, h: 3000, spU: 1500, spV: 1000, mw: 50, md: 100, glaze: 0.45, color: '#8fb8d8', mcolor: '#3a3f4a', mull: true, mark: '' }, props || {}); t.id = id; t.a = [a[0], a[1]]; t.b = [b[0], b[1]]; this.curtains.push(t); return t; },
    setCurtain(id, p) { const t = this.curtain(id); if (!t) return false; for (const k of ['h', 'spU', 'spV', 'mw', 'md']) if (p[k] !== undefined) { if (!(+p[k] > 0)) return false; t[k] = +p[k]; } if (p.baseOff !== undefined) t.baseOff = +p.baseOff || 0; if (p.glaze !== undefined) t.glaze = Math.max(0, Math.min(1, +p.glaze)); if (p.mull !== undefined) t.mull = !!(+p.mull || p.mull === true); for (const k of ['color', 'mcolor', 'mark']) if (p[k] !== undefined) t[k] = String(p[k]); if (p.base !== undefined) t.base = +p.base; return true; },
    removeCurtain(id) { const n = this.curtains.length; this.curtains = this.curtains.filter((c) => c.id !== id); return n !== this.curtains.length; },
    curtainZ(t) { const z0 = this.level(t.base).elev + (t.baseOff || 0); return { z0, z1: z0 + t.h }; },
    /* hộp 3D của vách kính: kính + nẹp đứng/ngang */
    curtainGrid(t) { const L = dist(t.a, t.b), nU = Math.max(1, Math.round(L / t.spU)), nV = Math.max(1, Math.round(t.h / t.spV)), auto = (n, len) => Array.from({ length: n + 1 }, (_, i) => len * i / n); return { L, us: t.us || auto(nU, L), vs: t.vs || auto(nV, t.h) }; },
    addCurtainCut(id, axis, v) { const t = this.curtain(id); if (!t) return false; const g = this.curtainGrid(t), len = axis === 'u' ? g.L : t.h, key = axis === 'u' ? 'us' : 'vs', arr = g[key].slice(); if (!(v > 50 && v < len - 50) || arr.some((x) => Math.abs(x - v) < 50)) return false; arr.push(v); arr.sort((a, b) => a - b); t[axis === 'u' ? 'us' : 'vs'] = arr; if (axis === 'u' && !t.us) t.us = arr; if (axis === 'v' && !t.vs) t.vs = arr; if (axis === 'u' && !t.vs) t.vs = g.vs; if (axis === 'v' && !t.us) t.us = g.us; return true; },
    toggleCurtainMull(id, s) { const t = this.curtain(id); if (!t) return false; const g = this.curtainGrid(t); let best = -1, bd = 1e9; g.us.forEach((x, i) => { const d = Math.abs(x - s); if (d < bd) { bd = d; best = i; } }); if (best < 0 || bd > 400) return false; if (!t.us) { t.us = g.us; t.vs = g.vs; } const pos = Math.round(g.us[best]); t.rm = (t.rm || []); const k = t.rm.indexOf(pos); if (k >= 0) t.rm.splice(k, 1); else t.rm.push(pos); return true; },
    resetCurtainGrid(id) { const t = this.curtain(id); if (!t) return false; delete t.us; delete t.vs; delete t.rm; return true; },
    curtainBoxes(t) { const gr = this.curtainGrid(t), L = gr.L, u = [(t.b[0] - t.a[0]) / L, (t.b[1] - t.a[1]) / L], z = this.curtainZ(t), boxes = [], rm = new Set((t.rm || []).map((x) => Math.round(x))); boxes.push({ s0: 0, s1: L, z0: z.z0, z1: z.z1, d: 20, glass: true });
      if (t.mull) { for (const s of gr.us) { if (rm.has(Math.round(s))) continue; boxes.push({ s0: Math.max(0, s - t.mw / 2), s1: Math.min(L, s + t.mw / 2), z0: z.z0, z1: z.z1, d: t.md }); } for (const vv of gr.vs) { const zz = z.z0 + vv; boxes.push({ s0: 0, s1: L, z0: Math.max(z.z0, zz - t.mw / 2), z1: Math.min(z.z1, zz + t.mw / 2), d: t.md }); } } return { L, u, boxes }; },
    removeText3d(id) { const n = this.texts3d.length; this.texts3d = this.texts3d.filter((c) => c.id !== id); return n !== this.texts3d.length; },
  });
  /* đọc DXF văn bản: LINE, LWPOLYLINE, POLYLINE(+VERTEX), CIRCLE, ARC → danh sách polyline [[x,y],...] */
  function parseDxf(text) {
    const L = String(text).split(/\r?\n/), pairs = []; for (let i = 0; i + 1 < L.length; i += 2) pairs.push([parseInt(L[i].trim(), 10), L[i + 1].trim()]);
    const out = []; let i = 0, inEnt = false;
    const arcPts = (cx, cy, r, a0, a1) => { while (a1 <= a0) a1 += 360; const n = Math.max(6, Math.ceil((a1 - a0) / 10)), pts = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return pts; };
    const ent = () => { const t = pairs[i][1], d = []; i++; while (i < pairs.length && pairs[i][0] !== 0) { d.push(pairs[i]); i++; } return { t, d }; };
    while (i < pairs.length) {
      const [c, v] = pairs[i]; if (c === 0 && v === 'SECTION') { i++; if (pairs[i] && pairs[i][0] === 2) inEnt = pairs[i][1] === 'ENTITIES'; continue; } if (c === 0 && v === 'ENDSEC') { inEnt = false; i++; continue; }
      if (!inEnt || c !== 0) { i++; continue; }
      const e = ent(), g = (code) => { const r = e.d.find((q) => q[0] === code); return r ? parseFloat(r[1]) : NaN; };
      if (e.t === 'LINE') { const a = [g(10), g(20)], b = [g(11), g(21)]; if (a.concat(b).every(Number.isFinite)) out.push([a, b]); }
      else if (e.t === 'CIRCLE') { const cx = g(10), cy = g(20), r = g(40); if ([cx, cy, r].every(Number.isFinite)) out.push(arcPts(cx, cy, r, 0, 360)); }
      else if (e.t === 'ARC') { const cx = g(10), cy = g(20), r = g(40), a0 = g(50), a1 = g(51); if ([cx, cy, r, a0, a1].every(Number.isFinite)) out.push(arcPts(cx, cy, r, a0, a1)); }
      else if (e.t === 'LWPOLYLINE') { const pts = []; let x = null; for (const [cc, vv] of e.d) { if (cc === 10) x = parseFloat(vv); else if (cc === 20 && x !== null) { pts.push([x, parseFloat(vv)]); x = null; } } const closed = (g(70) | 0) & 1; if (pts.length > 1) { if (closed) pts.push(pts[0].slice()); out.push(pts); } }
      else if (e.t === 'POLYLINE') { const closed = (g(70) | 0) & 1, pts = []; while (i < pairs.length && pairs[i][1] === 'VERTEX') { const q = ent(); const vx = q.d.find((r) => r[0] === 10), vy = q.d.find((r) => r[0] === 20); if (vx && vy) pts.push([parseFloat(vx[1]), parseFloat(vy[1])]); } if (pts.length > 1) { if (closed) pts.push(pts[0].slice()); out.push(pts); } }
    }
    return out;
  }
  /* ===== hình học dùng cho Join Geometry ===== */
  function ptInPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function distSeg(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); }
  function distPoly(p, P) { let m = Infinity; for (let i = 0; i < P.length; i++) m = Math.min(m, distSeg(p, P[i], P[(i + 1) % P.length])); return m; }
  function segT(a, b, c, d) { const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) return null; const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : null; }
  function polysOverlap(P, Q) { for (const p of P) if (ptInPoly(p, Q) && distPoly(p, Q) > 0.5) return true; for (const q of Q) if (ptInPoly(q, P) && distPoly(q, P) > 0.5) return true; for (let i = 0; i < P.length; i++) for (let j = 0; j < Q.length; j++) if (segT(P[i], P[(i + 1) % P.length], Q[j], Q[(j + 1) % Q.length]) !== null && segT(Q[j], Q[(j + 1) % Q.length], P[i], P[(i + 1) % P.length]) !== null) return true; const c = (X) => [X.reduce((a, q) => a + q[0], 0) / X.length, X.reduce((a, q) => a + q[1], 0) / X.length]; return ptInPoly(c(P), Q) || ptInPoly(c(Q), P); }
  /* cắt các đoạn 3D [[x,y,z],[x,y,z]] theo các khối lăng trụ vols; giữ lại phần nằm NGOÀI mọi khối (dùng để bỏ nét bên trong chỗ nối) */
  function outsideSegs3(segs, vols) {
    const out = [];
    for (const [A, B] of segs) {
      const ts = [0, 1], dz = B[2] - A[2], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      for (const v of vols) { if (Math.abs(dz) > 1e-9) for (const zz of [v.z0, v.z1]) { const t = (zz - A[2]) / dz; if (t > 0 && t < 1) ts.push(t); } if (L > 1e-9) for (let i = 0; i < v.poly.length; i++) { const t = segT(A, B, v.poly[i], v.poly[(i + 1) % v.poly.length]); if (t !== null) ts.push(t); } }
      ts.sort((x, y) => x - y); const at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + dz * t]; let cur = null;
      for (let i = 0; i + 1 < ts.length; i++) {
        const t0 = ts[i], t1 = ts[i + 1]; if (t1 - t0 < 1e-7) continue; const m = at((t0 + t1) / 2);
        const inside = vols.some((v) => (v.incl ? m[2] >= v.z0 - 0.5 && m[2] <= v.z1 + 0.5 : m[2] > v.z0 + 0.5 && m[2] < v.z1 - 0.5) && ptInPoly(m, v.poly) && distPoly(m, v.poly) > 0.5);
        if (inside) { cur = null; continue; } if (cur && Math.abs(cur.t1 - t0) < 1e-9) { cur.t1 = t1; cur.seg[1] = at(t1); } else { cur = { t1, seg: [at(t0), at(t1)] }; out.push(cur.seg); }
      }
    }
    return out;
  }
  Object.assign(BimDoc.prototype, {
    /* khối của phần tử để nối: w tường, c cột, f sàn/trần/mái */
    keyVolumes(key) {
      const id = +key.slice(1), k = key[0];
      if (k === 'w') { const w = this.wall(id); return w ? this.wallPieces(w).map((q) => ({ poly: q.poly, z0: q.z0, z1: q.z1 })) : []; }
      if (k === 'c') { const c = this.column(id); if (!c) return []; const z = this.columnZ(c); return [{ poly: this.columnPolygon(c), z0: z.z0, z1: z.z1 }]; }
      if (k === 'f') { const f = this.floor(id); if (!f) return []; const z = this.floorZ(f); return [{ poly: f.pts, z0: z.z0, z1: z.z1 }]; }
      return [];
    },
    canJoinKey(key) { return 'wcf'.includes(key[0]) && this.keyVolumes(key).length > 0; },
    joinOf(ka, kb) { return this.joins.find((j) => (j.a === ka && j.b === kb) || (j.a === kb && j.b === ka)); },
    /* nối hình học: phần thể tích chung thuộc về phần tử a (chọn trước), b bị "cắt" */
    addJoin(ka, kb) {
      if (ka === kb || !this.canJoinKey(ka) || !this.canJoinKey(kb) || this.joinOf(ka, kb)) return null;
      const A = this.keyVolumes(ka), B = this.keyVolumes(kb); let ok = false;
      for (const p of A) for (const q of B) if (Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > -1 && polysOverlap(p.poly, q.poly)) ok = true;
      if (!ok) return null; const j = { a: ka, b: kb }; this.joins.push(j); this.joinOff = this.joinOff.filter((q) => q !== this._jk(ka, kb)); return j;
    },
    _jk(ka, kb) { return ka < kb ? ka + '|' + kb : kb + '|' + ka; },
    removeJoin(ka, kb) { if (ka[0] === 'w' && kb[0] === 'w' && this.joinOf(ka, kb)) { const k = this._jk(ka, kb); if (!this.joinOff.includes(k)) this.joinOff.push(k); } const n = this.joins.length; this.joins = this.joins.filter((j) => !((j.a === ka && j.b === kb) || (j.a === kb && j.b === ka))); return n !== this.joins.length; },
    /* tự động nối các tường giao nhau / chồng nhau (như Revit): phần giao chỉ tính là một khối */
    syncWallJoins() {
      const ws = this.walls, bb = new Map(), box = (w) => { let b = bb.get(w.id); if (!b) { const t = this.group(w.grp).thickMm / 2 + 300; b = [Math.min(w.a[0], w.b[0]) - t, Math.min(w.a[1], w.b[1]) - t, Math.max(w.a[0], w.b[0]) + t, Math.max(w.a[1], w.b[1]) + t]; bb.set(w.id, b); } return b; };
      const overlap = (ka, kb) => { const A = this.keyVolumes(ka), B = this.keyVolumes(kb); for (const p of A) for (const q of B) if (Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > -1 && polysOverlap(p.poly, q.poly)) return true; return false; };
      const alive = new Set(ws.map((w) => 'w' + w.id)); this.joins = this.joins.filter((j) => (j.a[0] !== 'w' || alive.has(j.a)) && (j.b[0] !== 'w' || alive.has(j.b)));
      this.joins = this.joins.filter((j) => !j.auto || overlap(j.a, j.b));
      for (let i = 0; i < ws.length; i++) for (let k = i + 1; k < ws.length; k++) {
        const A = ws[i], B = ws[k], a = box(A), b = box(B); if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) continue;
        if (A.noJoin || B.noJoin) continue; const ka = 'w' + A.id, kb = 'w' + B.id; if (this.joinOf(ka, kb) || this.joinOff.includes(this._jk(ka, kb))) continue; if (overlap(ka, kb)) this.joins.push({ a: ka, b: kb, auto: true });
      }
    },
    removeJoinsOf(key) { const n = this.joins.length; this.joins = this.joins.filter((j) => j.a !== key && j.b !== key); return n - this.joins.length; },
    switchJoin(ka, kb) { const j = this.joinOf(ka, kb); if (!j) return false; const t = j.a; j.a = j.b; j.b = t; return true; },
    /* các phần tử còn tồn tại đang nối với key: [{key, dominant}] (dominant = key được ưu tiên) */
    joinsOf(key) { const out = []; for (const j of this.joins) { const other = j.a === key ? j.b : j.b === key ? j.a : null; if (other && this.canJoinKey(other)) out.push({ key: other, dominant: j.a === key }); } return out; },
    /* các khối của các phần tử nối với key (để bỏ nét nằm trong chỗ nối) */
    joinedVolumes(key) { const v = [], inc = key[0] !== 'f'; for (const o of this.joinsOf(key)) for (const q of this.keyVolumes(o.key)) v.push(inc && o.key[0] !== 'f' ? Object.assign({ incl: true }, q) : q); return v; },
  });
  /* bỏ các cạnh nằm giữa hai mảnh tường cùng phẳng (đường cắt quanh cửa): chỉ giữ đường bao thật */
  function flatFilterSegs(segs, vols, u) {
    const n = [-u[1], u[0]], eps = 2, out = [], inside = (P) => vols.some((v) => P[2] > v.z0 && P[2] < v.z1 && ptInPoly(P, v.poly));
    for (const [A, B] of segs) {
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(d[0], d[1], d[2]); if (L < 1e-6) continue; const dn = [d[0] / L, d[1] / L, d[2] / L]; let axis = null;
      if (Math.abs(dn[2]) > 0.9995) axis = 'z'; else if (Math.abs(dn[2]) < 2e-3) { const hl = Math.hypot(dn[0], dn[1]) || 1, hu = Math.abs(dn[0] * u[0] + dn[1] * u[1]) / hl, hn = Math.abs(dn[0] * n[0] + dn[1] * n[1]) / hl; if (hu > 0.9995) axis = 'u'; else if (hn > 0.9995) axis = 'n'; }
      if (!axis) { out.push([A, B]); continue; }
      const ts = [0, 1];
      for (const v of vols) { if (axis === 'z') { for (const zz of [v.z0, v.z1]) ts.push((zz - A[2]) / d[2]); } else for (const q of v.poly) ts.push(((q[0] - A[0]) * dn[0] + (q[1] - A[1]) * dn[1]) / L); }
      const T2 = [...new Set(ts.filter((t) => t >= 0 && t <= 1).map((t) => Math.round(t * 1e7) / 1e7))].sort((x, y) => x - y), at = (t) => [A[0] + d[0] * t, A[1] + d[1] * t, A[2] + d[2] * t]; let cur = null;
      for (let i = 0; i + 1 < T2.length; i++) {
        const t0 = T2[i], t1 = T2[i + 1]; if (t1 - t0 < 1e-7) continue; const m = at((t0 + t1) / 2), e1 = axis === 'z' ? [u[0], u[1], 0] : axis === 'u' ? [n[0], n[1], 0] : [u[0], u[1], 0], e2 = axis === 'z' ? [n[0], n[1], 0] : [0, 0, 1];
        const hit = []; for (const s1 of [1, -1]) for (const s2 of [1, -1]) hit.push(inside([m[0] + (e1[0] * s1 + e2[0] * s2) * eps, m[1] + (e1[1] * s1 + e2[1] * s2) * eps, m[2] + (e1[2] * s1 + e2[2] * s2) * eps]));
        const cnt = hit.filter(Boolean).length, diag = hit[0] && hit[3] && !hit[1] && !hit[2] || hit[1] && hit[2] && !hit[0] && !hit[3], flat = cnt === 2 && !diag;
        if (flat) { cur = null; continue; } if (cur && Math.abs(cur.t1 - t0) < 1e-9) { cur.t1 = t1; cur.seg[1] = at(t1); } else { cur = { t1, seg: [at(t0), at(t1)] }; out.push(cur.seg); }
      }
    }
    return out;
  }
  BimDoc.flatFilterSegs = flatFilterSegs;
  BimDoc.outsideSegs3 = outsideSegs3;
  const SCHED_NAME = { rooms: 'Bảng thống kê phòng', areas: 'Bảng thống kê diện tích', doors: 'Bảng thống kê cửa đi', windows: 'Bảng thống kê cửa sổ', walls: 'Bảng thống kê tường', floors: 'Bảng thống kê sàn/trần/mái', columns: 'Bảng thống kê cột', stairs: 'Bảng thống kê cầu thang' };
  const api = { WALL_PRESETS, HATCH, hatchLines, WMATS, LAYER_FN, WALL_FN, flatFilterSegs, outsideSegs3, polysOverlap, parseDxf, COMP_LIB, SCHED_NAME, TYPE_KEYS, TYPE_LABEL, MAT, SHEET_SIZES, OPEN_DEF, shoelace, BimDoc, LOC, arcPoints, VERSION, PALETTE, nearestOnSeg, rayHitSeg, dist };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMBim = root.KMBim || {}).model = api;
})(typeof self !== 'undefined' ? self : globalThis);
