/* KM riot - hình học thước đo kích thước (dimension): đường kích thước song song, đường gióng, tích nghiêng 2 đầu, vị trí số; khoá góc 45° */
(function (root) {
  'use strict';
  const EXT_OVER = 4, TICK = 3.5, TEXT_GAP = 5;

  // giữ nguyên khoảng cách từ `from` tới `p` nhưng làm tròn góc về bội số của stepDeg (mặc định 0/45/90/135/180…)
  function lockAngle(from, p, stepDeg) {
    const st = (stepDeg || 45) * Math.PI / 180, dx = p[0] - from[0], dy = p[1] - from[1], L = Math.hypot(dx, dy);
    if (L === 0) return p.slice();
    const a = Math.round(Math.atan2(dy, dx) / st) * st;
    return [from[0] + L * Math.cos(a), from[1] + L * Math.sin(a)];
  }
  // khoảng lệch có dấu của điểm p so với đường AB (dương = bên trái hướng A→B)
  function offsetFrom(a, b, p) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return ((p[0] - a[0]) * -dy + (p[1] - a[1]) * dx) / L;
  }
  function geometry(a, b, off) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = len ? dx / len : 1, uy = len ? dy / len : 0, nx = -uy, ny = ux, o = off || 0, s = o < 0 ? -1 : 1;
    const p1 = [a[0] + nx * o, a[1] + ny * o], p2 = [b[0] + nx * o, b[1] + ny * o];
    const ext = [[a.slice(), [p1[0] + nx * s * EXT_OVER, p1[1] + ny * s * EXT_OVER]], [b.slice(), [p2[0] + nx * s * EXT_OVER, p2[1] + ny * s * EXT_OVER]]];
    const d = [(ux + nx) / Math.SQRT2, (uy + ny) / Math.SQRT2];
    const tick = (p) => [[p[0] - d[0] * TICK, p[1] - d[1] * TICK], [p[0] + d[0] * TICK, p[1] + d[1] * TICK]];
    let ang = Math.atan2(uy, ux) * 180 / Math.PI; if (ang > 90) ang -= 180; else if (ang <= -90) ang += 180;
    const r = ang * Math.PI / 180, mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    return { len, angleDeg: ang, p1, p2, ext, ticks: [tick(p1), tick(p2)], mid, text: [mid[0] - Math.sin(r) * TEXT_GAP, mid[1] + Math.cos(r) * TEXT_GAP] };
  }
  const api = { lockAngle, offsetFrom, geometry };
  if (typeof module === 'object' && module.exports) module.exports = api; else { root.KMRiot = root.KMRiot || {}; root.KMRiot.dimension = api; }
})(typeof self !== 'undefined' ? self : this);
