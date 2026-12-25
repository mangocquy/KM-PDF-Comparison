/* KM riot - nhóm đo và thống kê tổng theo nhóm */
(function (root) {
  'use strict';
  const Cal = typeof require === 'function' ? require('./calibration.js') : root.KMRiot.calibration;
  const Shp = typeof require === 'function' ? require('./shapes.js') : root.KMRiot.shapes;

  function summarize(items, cal) {
    const acc = {};
    for (const it of items) {
      const row = acc[it.group] || (acc[it.group] = { lengthMm: 0, areaM2: 0, count: 0 });
      if (it.kind === 'length') row.lengthMm += Cal.toMm(cal, Shp.pathLength(it.path));
      else if (it.kind === 'area') row.areaM2 += Cal.toM2(cal, Shp.pathArea(it.path));
      else if (it.kind === 'count') row.count += it.count;
      else if (it.kind === 'dim' || it.kind === 'wall' || it.kind === 'opening') continue; // thước kích thước chỉ là ghi chú, không tính khối lượng
      else throw new Error('loại đo không hợp lệ: ' + it.kind);
    }
    return acc;
  }
  const api = { summarize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).groups = api;
})(typeof self !== 'undefined' ? self : globalThis);
