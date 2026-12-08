/* KM riot - nhãn tự động: cạnh ghi mm, diện tích ghi m² */
(function (root) {
  'use strict';
  const Cal = typeof require === 'function' ? require('./calibration.js') : root.KMRiot.calibration;
  const Shp = typeof require === 'function' ? require('./shapes.js') : root.KMRiot.shapes;

  const formatLengthMm = (mm) => String(Math.floor(mm + 0.5));
  const formatAreaM2 = (m2) => m2.toFixed(2).replace('.', ',') + ' m²';
  function readable(deg) {
    let a = ((deg + 180) % 360 + 360) % 360 - 180; // [-180,180)
    if (a === -180) a = 180;
    if (a > 90) a -= 180; else if (a <= -90) a += 180;
    return a;
  }
  function edgeLabels(P, cal) {
    return Shp.withClosing(P).map((s) => {
      if (s.type === 'arc') {
        const { c, r, ta, delta } = Shp.sweep(s); const tm = ta + delta / 2;
        const tangent = tm * 180 / Math.PI + (delta > 0 ? 90 : -90);
        return { text: formatLengthMm(Cal.toMm(cal, r * Math.abs(delta))), x: c[0] + r * Math.cos(tm), y: c[1] + r * Math.sin(tm), angleDeg: readable(tangent) };
      }
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      const ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) * 180 / Math.PI;
      return { text: formatLengthMm(Cal.toMm(cal, len)), x: (s.a[0] + s.b[0]) / 2, y: (s.a[1] + s.b[1]) / 2, angleDeg: readable(ang) };
    });
  }
  function areaLabel(P, cal) {
    const [x, y] = Shp.labelAnchor(P);
    return { text: formatAreaM2(Cal.toM2(cal, Shp.pathArea(P))), x, y, angleDeg: 0 };
  }
  const api = { formatLengthMm, formatAreaM2, edgeLabels, areaLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).labels = api;
})(typeof self !== 'undefined' ? self : globalThis);
