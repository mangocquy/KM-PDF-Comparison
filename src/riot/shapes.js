/* KM riot - hình học đo: đoạn thẳng, cung 3 điểm, đường (path), diện tích chính xác */
(function (root) {
  'use strict';
  const EPS = 1e-9;
  const seg = (a, b) => ({ type: 'seg', a, b });
  const arc = (a, mid, b) => ({ type: 'arc', a, mid, b });
  const path = (segments, closed) => ({ segments, closed: !!closed });

  function circle(A) {
    const [x1, y1] = A.a, [x2, y2] = A.mid, [x3, y3] = A.b;
    const d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));
    if (Math.abs(d) < EPS) throw new Error('ba điểm thẳng hàng, không tạo được cung');
    const s1 = x1 * x1 + y1 * y1, s2 = x2 * x2 + y2 * y2, s3 = x3 * x3 + y3 * y3;
    const ux = (s1 * (y2 - y3) + s2 * (y3 - y1) + s3 * (y1 - y2)) / d;
    const uy = (s1 * (x3 - x2) + s2 * (x1 - x3) + s3 * (x2 - x1)) / d;
    return { c: [ux, uy], r: Math.hypot(x1 - ux, y1 - uy) };
  }
  const arcRadius = (A) => circle(A).r;

  /** tâm, bán kính, góc đầu, góc quét có dấu (ngược chiều kim đồng hồ dương) */
  function sweep(A) {
    const { c, r } = circle(A);
    const ang = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]);
    const ta = ang(A.a), tm = ang(A.mid), tb = ang(A.b), TP = 2 * Math.PI;
    const mod = (x) => ((x % TP) + TP) % TP;
    const ccwAB = mod(tb - ta), ccwAM = mod(tm - ta);
    return { c, r, ta, delta: ccwAM < ccwAB ? ccwAB : ccwAB - TP };
  }

  function withClosing(P) {
    const segs = P.segments.slice();
    if (P.closed && segs.length) {
      const start = segs[0].a, end = segs[segs.length - 1].b;
      if (Math.hypot(end[0] - start[0], end[1] - start[1]) > EPS) segs.push(seg(end, start));
    }
    return segs;
  }

  function pathLength(P) {
    let total = 0;
    for (const s of withClosing(P)) {
      if (s.type === 'arc') { const w = sweep(s); total += w.r * Math.abs(w.delta); }
      else total += Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    }
    return total;
  }

  /** Diện tích chính xác theo định lý Green; cung được tích phân giải tích. */
  function pathArea(P) {
    let twice = 0;
    for (const s of withClosing(P)) {
      if (s.type === 'arc') {
        const { c, r, ta, delta } = sweep(s); const tb = ta + delta;
        twice += r * c[0] * (Math.sin(tb) - Math.sin(ta)) - r * c[1] * (Math.cos(tb) - Math.cos(ta)) + r * r * delta;
      } else twice += s.a[0] * s.b[1] - s.b[0] * s.a[1];
    }
    return Math.abs(twice) / 2;
  }
  const regionArea = (outer, holes) => pathArea(outer) - (holes || []).reduce((a, h) => a + pathArea(h), 0);

  function flatten(P, steps) {
    steps = steps || 64; const pts = [];
    for (const s of withClosing(P)) {
      if (s.type === 'arc') {
        const { c, r, ta, delta } = sweep(s);
        for (let i = 0; i < steps; i++) { const t = ta + delta * i / steps; pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); }
      } else pts.push(s.a);
    }
    return pts;
  }

  function pointInside(P, p) {
    const pts = flatten(P); let inside = false;
    for (let i = 0, n = pts.length; i < n; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
      if ((y1 > p[1]) !== (y2 > p[1]) && p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1) inside = !inside;
    }
    return inside;
  }

  function labelAnchor(P) {
    const pts = flatten(P), n = pts.length;
    let twice = 0, cx = 0, cy = 0;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n]; const cr = x1 * y2 - x2 * y1;
      twice += cr; cx += (x1 + x2) * cr; cy += (y1 + y2) * cr;
    }
    const centroid = Math.abs(twice) > EPS ? [cx / (3 * twice), cy / (3 * twice)]
      : [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n];
    if (pointInside(P, centroid)) return centroid;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let best = centroid, bestD = Infinity; const G = 60;
    for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) {
      const q = [x0 + (x1 - x0) * i / G, y0 + (y1 - y0) * j / G];
      if (pointInside(P, q)) { const d = Math.hypot(q[0] - centroid[0], q[1] - centroid[1]); if (d < bestD) { best = q; bestD = d; } }
    }
    return best;
  }

  /** hướng tiếp tuyến (vector đơn vị) tại điểm cuối của đoạn thẳng hoặc cung */
  function endTangent(s) {
    if (s.type === 'arc') {
      const { ta, delta } = sweep(s), tb = ta + delta;
      return delta > 0 ? [-Math.sin(tb), Math.cos(tb)] : [Math.sin(tb), -Math.cos(tb)];
    }
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L];
  }
  /** cung đi từ P theo hướng tiếp tuyến t (đơn vị) tới Q; null nếu Q nằm trên tiếp tuyến */
  function tangentArc(P, t, Q) {
    const n = [-t[1], t[0]], vx = Q[0] - P[0], vy = Q[1] - P[1], h = n[0] * vx + n[1] * vy;
    if (Math.abs(h) < 1e-9 * Math.max(1, Math.hypot(vx, vy))) return null;
    const R = (vx * vx + vy * vy) / (2 * h), c = [P[0] + n[0] * R, P[1] + n[1] * R];
    const ta = Math.atan2(P[1] - c[1], P[0] - c[0]), tq = Math.atan2(Q[1] - c[1], Q[0] - c[0]), TP = 2 * Math.PI, mod = (x) => ((x % TP) + TP) % TP;
    const ccw = R > 0; // tâm nằm bên trái hướng đi → quay ngược chiều kim đồng hồ
    const delta = ccw ? mod(tq - ta) : -mod(ta - tq), tm = ta + delta / 2, r = Math.abs(R);
    return { type: 'arc', a: P, mid: [c[0] + r * Math.cos(tm), c[1] + r * Math.sin(tm)], b: Q };
  }
  /** hình tròn khép kín gồm hai nửa cung */
  function circlePath(c, r) {
    return path([arc([c[0] + r, c[1]], [c[0], c[1] + r], [c[0] - r, c[1]]), arc([c[0] - r, c[1]], [c[0], c[1] - r], [c[0] + r, c[1]])], true);
  }

  /** điểm trên viền hộp [x0,y0,x1,y1] nằm trên đoạn nối tâm hộp tới đầu mũi tên; null nếu đầu mũi tên nằm trong hộp */
  function leaderEnd(box, tip) {
    const x0 = Math.min(box[0], box[2]), x1 = Math.max(box[0], box[2]), y0 = Math.min(box[1], box[3]), y1 = Math.max(box[1], box[3]);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = tip[0] - cx, dy = tip[1] - cy, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
    if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
    const k = Math.min(Math.abs(dx) > 1e-9 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-9 ? hh / Math.abs(dy) : Infinity);
    return [cx + dx * k, cy + dy * k];
  }

  /** điểm gần nhất trên viền hộp [x0,y0,x1,y1] so với p, trả về tỉ lệ [u, v] (u: từ trái, v: từ trên xuống; 0..1) */
  function boxEdgeFrac(box, p) {
    const x0 = Math.min(box[0], box[2]), x1 = Math.max(box[0], box[2]), y0 = Math.min(box[1], box[3]), y1 = Math.max(box[1], box[3]), w = x1 - x0 || 1, h = y1 - y0 || 1;
    let x = Math.max(x0, Math.min(x1, p[0])), y = Math.max(y0, Math.min(y1, p[1]));
    if (x > x0 && x < x1 && y > y0 && y < y1) { // p nằm trong hộp: đẩy ra cạnh gần nhất
      const d = [x - x0, x1 - x, y - y0, y1 - y], m = Math.min(...d), k = d.indexOf(m);
      if (k === 0) x = x0; else if (k === 1) x = x1; else if (k === 2) y = y0; else y = y1;
    }
    return [(x - x0) / w, (y1 - y) / h];
  }
  /** đường dẫn callout: [điểm nối ở viền hộp, (điểm gãy k), đầu mũi tên a]. Điểm nối = it.cn (tỉ lệ trên hộp) nếu người dùng đã chọn, không thì tự động (hướng tới k hoặc a) */
  function calloutLeader(it) {
    if (!it.a) return null; const x0 = it.pos[0], y1 = it.pos[1];
    const end = it.cn ? [x0 + it.cn[0] * it.w, y1 - it.cn[1] * it.h] : leaderEnd([x0, y1 - it.h, x0 + it.w, y1], it.k || it.a);
    return end ? [end].concat(it.k ? [it.k] : [], [it.a]) : null;
  }

  const api = { boxEdgeFrac, calloutLeader, leaderEnd, endTangent, tangentArc, circlePath, seg, arc, path, arcRadius, sweep, withClosing, pathLength, pathArea, regionArea, pointInside, labelAnchor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).shapes = api;
})(typeof self !== 'undefined' ? self : globalThis);
