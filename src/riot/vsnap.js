/* KM riot - bắt điểm vào nét vector của bản vẽ: đọc lệnh vẽ của pdf.js, lập chỉ mục lưới, truy vấn điểm gần nhất */
(function (root) {
  'use strict';
  const CELL = 40, MAX_SEGS = 400000;

  function segmentsFromOps(OPS, fnArray, argsArray) {
    const segs = []; let m = [1, 0, 0, 1, 0, 0]; const stack = [];
    const ap = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const concat = (t) => { m = [m[0] * t[0] + m[2] * t[1], m[1] * t[0] + m[3] * t[1], m[0] * t[2] + m[2] * t[3], m[1] * t[2] + m[3] * t[3], m[0] * t[4] + m[2] * t[5] + m[4], m[1] * t[4] + m[3] * t[5] + m[5]]; };
    function add(a, b) { if (segs.length < MAX_SEGS && (a[0] !== b[0] || a[1] !== b[1])) segs.push([a[0], a[1], b[0], b[1]]); }
    function path(ops, c) { // pdf.js 3.x/4.x: mảng mã lệnh + mảng toạ độ
      let k = 0, cur = null, start = null;
      for (const op of ops) {
        if (op === OPS.moveTo) { cur = ap(c[k], c[k + 1]); start = cur; k += 2; }
        else if (op === OPS.lineTo) { const p = ap(c[k], c[k + 1]); k += 2; if (cur) add(cur, p); cur = p; }
        else if (op === OPS.curveTo) { const p = ap(c[k + 4], c[k + 5]); k += 6; if (cur) add(cur, p); cur = p; }
        else if (op === OPS.curveTo2 || op === OPS.curveTo3) { const p = ap(c[k + 2], c[k + 3]); k += 4; if (cur) add(cur, p); cur = p; }
        else if (op === OPS.closePath) { if (cur && start) add(cur, start); cur = start; }
        else if (op === OPS.rectangle) {
          const x = c[k], y = c[k + 1], w = c[k + 2], h = c[k + 3]; k += 4;
          const p = [ap(x, y), ap(x + w, y), ap(x + w, y + h), ap(x, y + h)]; for (let i = 0; i < 4; i++) add(p[i], p[(i + 1) % 4]);
          cur = p[0]; start = p[0];
        }
      }
    }
    function pathV5(d) { // pdf.js 5+: 0 moveTo, 1 lineTo, 2 curveTo, 3 quadratic, 4 closePath
      let k = 0, cur = null, start = null;
      while (k < d.length) {
        const op = d[k++];
        if (op === 0) { cur = ap(d[k], d[k + 1]); start = cur; k += 2; }
        else if (op === 1) { const p = ap(d[k], d[k + 1]); k += 2; if (cur) add(cur, p); cur = p; }
        else if (op === 2) { const p = ap(d[k + 4], d[k + 5]); k += 6; if (cur) add(cur, p); cur = p; }
        else if (op === 3) { const p = ap(d[k + 2], d[k + 3]); k += 4; if (cur) add(cur, p); cur = p; }
        else if (op === 4) { if (cur && start) add(cur, start); cur = start; }
        else break;
      }
    }
    for (let i = 0; i < fnArray.length; i++) {
      const fn = fnArray[i], a = argsArray[i];
      if (fn === OPS.save) stack.push(m.slice());
      else if (fn === OPS.restore) { if (stack.length) m = stack.pop(); }
      else if (fn === OPS.transform) concat(a);
      else if (OPS.paintFormXObjectBegin !== undefined && fn === OPS.paintFormXObjectBegin) { stack.push(m.slice()); if (a && a[0]) concat(a[0]); }
      else if (OPS.paintFormXObjectEnd !== undefined && fn === OPS.paintFormXObjectEnd) { if (stack.length) m = stack.pop(); }
      else if (fn === OPS.constructPath && a) {
        if (typeof a[0] === 'number') { const d = a[1] && a[1][0]; if (d) pathV5(d); } else path(a[0], a[1]);
      }
    }
    return segs;
  }

  function buildIndex(segs) {
    const cells = new Map();
    const put = (cx, cy, i) => { const k = cx + ',' + cy; let l = cells.get(k); if (!l) cells.set(k, l = []); if (l[l.length - 1] !== i) l.push(i); };
    segs.forEach((s, i) => {
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(len / (CELL / 2)));
      for (let j = 0; j <= n; j++) { const t = j / n; put(Math.floor((s[0] + (s[2] - s[0]) * t) / CELL), Math.floor((s[1] + (s[3] - s[1]) * t) / CELL), i); }
    });
    return { segs, cells };
  }

  function query(idx, p, radius) {
    const r = Math.min(radius, CELL), cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL), seen = new Set();
    let bestEnd = null, dEnd = r, bestLine = null, dLine = r;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const l = idx.cells.get((cx + dx) + ',' + (cy + dy)); if (!l) continue;
      for (const i of l) {
        if (seen.has(i)) continue; seen.add(i);
        const s = idx.segs[i];
        for (const q of [[s[0], s[1]], [s[2], s[3]]]) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d <= dEnd) { dEnd = d; bestEnd = q; } }
        const vx = s[2] - s[0], vy = s[3] - s[1], L2 = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((p[0] - s[0]) * vx + (p[1] - s[1]) * vy) / L2)), q = [s[0] + vx * t, s[1] + vy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d <= dLine) { dLine = d; bestLine = q; }
      }
    }
    if (bestEnd) return { p: bestEnd, kind: 'end' };
    if (bestLine) return { p: bestLine, kind: 'line' };
    return null;
  }

  // bắt điểm dọc theo tia khoá góc (giữ Shift): p đang nằm trên tia (o + d*t, d là vectơ đơn vị).
  // Đầu mút (và điểm phụ) cách tia không quá tol được chiếu lên tia; nét cắt ngang tia thì bắt giao điểm. Chỉ nhận trong bán kính radius dọc theo tia.
  function queryRay(idx, o, d, p, radius, tol, extra) {
    const tP = (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1];
    const at = (t) => [o[0] + d[0] * t, o[1] + d[1] * t];
    let bestEnd = null, dEnd = radius, bestLine = null, dLine = radius;
    const tryEnd = (q) => {
      const t = (q[0] - o[0]) * d[0] + (q[1] - o[1]) * d[1], perp = Math.abs((q[0] - o[0]) * -d[1] + (q[1] - o[1]) * d[0]), dt = Math.abs(t - tP);
      if (perp <= tol && dt <= dEnd) { dEnd = dt; bestEnd = at(t); }
    };
    for (const q of extra || []) tryEnd(q);
    if (idx) {
      const R = Math.min(radius + tol, CELL), cx0 = Math.floor((p[0] - R) / CELL), cx1 = Math.floor((p[0] + R) / CELL), cy0 = Math.floor((p[1] - R) / CELL), cy1 = Math.floor((p[1] + R) / CELL), seen = new Set();
      for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
        const l = idx.cells.get(cx + ',' + cy); if (!l) continue;
        for (const i of l) {
          if (seen.has(i)) continue; seen.add(i);
          const s = idx.segs[i]; tryEnd([s[0], s[1]]); tryEnd([s[2], s[3]]);
          const vx = s[2] - s[0], vy = s[3] - s[1], den = d[0] * vy - d[1] * vx; if (Math.abs(den) < 1e-9) continue; // song song
          const wx = s[0] - o[0], wy = s[1] - o[1], u = (wx * d[1] - wy * d[0]) / den, t = (wx * vy - wy * vx) / den;
          if (u < 0 || u > 1) continue; const dt = Math.abs(t - tP); if (dt <= dLine) { dLine = dt; bestLine = at(t); }
        }
      }
    }
    if (bestEnd) return { p: bestEnd, kind: 'end' };
    if (bestLine) return { p: bestLine, kind: 'line' };
    return null;
  }

  const api = { segmentsFromOps, buildIndex, query, queryRay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).vsnap = api;
})(typeof self !== 'undefined' ? self : globalThis);
