/* KM riot - Zone: tên tự động, màu luôn khác rõ nhau, dòng bảng thống kê */
(function (root) {
  'use strict';
  const Cal = typeof require === 'function' ? require('./calibration.js') : root.KMRiot.calibration;
  const Shp = typeof require === 'function' ? require('./shapes.js') : root.KMRiot.shapes;

  const PALETTE = ['#E6194B', '#3CB44B', '#4363D8', '#F58231', '#911EB4', '#42D4F4', '#F032E6', '#BFEF45', '#FABED4', '#469990', '#DCBEFF', '#9A6324'];
  const MIN_COLOR_DISTANCE = 20;
  class DuplicateColorError extends Error { constructor(m) { super(m); this.name = 'DuplicateColorError'; } }
  const norm = (c) => c.trim().toUpperCase();

  function srgbToLab(color) {
    const c = color.replace('#', ''); const lin = [0, 2, 4].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const [r, g, b] = lin;
    const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function colorDistance(a, b) { const A = srgbToLab(a), B = srgbToLab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); }
  function textColorFor(color) {
    const c = color.replace('#', ''); const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#000000' : '#FFFFFF';
  }
  function hslToHex(h, s, l) {
    const k = (n) => (n + h * 12) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function candidates() {
    const out = [];
    for (const l of [0.45, 0.6, 0.72]) for (const s of [0.9, 0.6]) for (let h = 0; h < 360; h += 10) out.push(hslToHex(h / 360, s, l));
    return out;
  }
  function nextColor(used) {
    const list = Array.from(used, norm), taken = new Set(list);
    const spread = (c) => list.reduce((m, u) => Math.min(m, colorDistance(c, u)), Infinity);
    for (const c of PALETTE) if (!taken.has(c) && spread(c) >= MIN_COLOR_DISTANCE) return c;
    let best = null, bestS = -1;
    for (const c of candidates()) { if (taken.has(c)) continue; const s = spread(c); if (s > bestS) { best = c; bestS = s; } }
    return best;
  }

  class ZoneRegistry {
    constructor() { this._zones = []; this._counter = 0; }
    get zones() { return this._zones.slice(); }
    _used(skip) { return this._zones.filter((z) => z !== skip).map((z) => z.color); }
    add(outer, holes, color) {
      if (color == null) color = nextColor(this._used());
      else if (this._used().some((c) => norm(c) === norm(color))) throw new DuplicateColorError('màu ' + color + ' đã được dùng');
      this._counter += 1;
      const zone = { name: 'Zone ' + this._counter, color, outer, holes: holes ? Array.from(holes) : [] };
      this._zones.push(zone); return zone;
    }
    rename(zone, name) { if (this._zones.some((z) => z !== zone && z.name === name)) throw new Error('tên ' + name + ' đã tồn tại'); zone.name = name; }
    recolor(zone, color) { if (this._used(zone).some((c) => norm(c) === norm(color))) throw new DuplicateColorError('màu ' + color + ' đã được dùng'); zone.color = color; }
    remove(zone) { this._zones = this._zones.filter((z) => z !== zone); }
    rows(cal) { return this._zones.map((z) => ({ name: z.name, color: z.color, areaM2: Cal.toM2(cal, Shp.regionArea(z.outer, z.holes)), textColor: textColorFor(z.color) })); }
    totalM2(cal) { return this.rows(cal).reduce((a, r) => a + r.areaM2, 0); }
    toJSON() { return { counter: this._counter, zones: this._zones.map((z) => ({ ...z })) }; }
    static fromJSON(data) {
      const r = new ZoneRegistry();
      if (data && Array.isArray(data.zones)) { r._zones = data.zones.map((z) => ({ ...z })); r._counter = Math.max(+data.counter || 0, r._zones.length); }
      return r;
    }
  }
  const api = { PALETTE, MIN_COLOR_DISTANCE, DuplicateColorError, colorDistance, textColorFor, nextColor, ZoneRegistry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).zones = api;
})(typeof self !== 'undefined' ? self : globalThis);
