/* KM riot - bắt điểm vào đầu mút/giao điểm của PDF vector */
(function (root) {
  'use strict';
  function snap(p, points, radius) {
    let best = p, bestD = radius;
    for (const q of points) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d <= bestD) { best = q; bestD = d; } }
    return best;
  }
  const api = { snap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).snapping = api;
})(typeof self !== 'undefined' ? self : globalThis);
