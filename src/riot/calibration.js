/* KM riot - chỉnh tỉ lệ: đổi đơn vị trang PDF sang mm thực tế */
(function (root) {
  'use strict';
  class CalibrationError extends Error { constructor(m) { super(m); this.name = 'CalibrationError'; } }
  const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const validReal = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

  function calibrateTwoPoints(p1, p2, realMm) {
    const d = dist(p1, p2);
    if (!(d > 0)) throw new CalibrationError('hai điểm trùng nhau');
    if (!validReal(realMm)) throw new CalibrationError('chiều dài thật phải là số dương');
    return { mmPerUnit: realMm / d };
  }
  const toMm = (cal, lengthUnits) => lengthUnits * cal.mmPerUnit;
  const toM2 = (cal, areaUnits2) => areaUnits2 * Math.pow(cal.mmPerUnit / 1000, 2);
  function crossCheck(cal, p1, p2, realMm) {
    if (!validReal(realMm)) throw new CalibrationError('chiều dài thật phải là số dương');
    return Math.abs(toMm(cal, dist(p1, p2)) - realMm) / realMm;
  }
  const api = { CalibrationError, calibrateTwoPoints, toMm, toM2, crossCheck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).calibration = api;
})(typeof self !== 'undefined' ? self : globalThis);
