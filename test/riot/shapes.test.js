const test = require('node:test');
const { assert, near } = require('./helpers');
const S = require('../../src/riot/shapes.js');
const { seg, arc, path } = S;

function poly(pts, closed = true) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push(seg(pts[i], pts[i + 1]));
  if (closed) segs.push(seg(pts[pts.length - 1], pts[0]));
  return path(segs, closed);
}
const U = [[0, 0], [90, 0], [90, 90], [60, 90], [60, 30], [30, 30], [30, 90], [0, 90]];

test('diện tích chữ nhật', () => { near(S.pathArea(poly([[0, 0], [100, 0], [100, 50], [0, 50]])), 5000); });
test('diện tích chữ L', () => { near(S.pathArea(poly([[0, 0], [100, 0], [100, 50], [50, 50], [50, 100], [0, 100]])), 7500); });
test('chiều kim đồng hồ hay ngược cho cùng diện tích', () => { near(S.pathArea(poly([[0, 50], [100, 50], [100, 0], [0, 0]])), 5000); });
test('nửa hình tròn', () => { near(S.pathArea(path([arc([-10, 0], [0, 10], [10, 0])], true)), Math.PI * 100 / 2, 1e-6); });
test('chiều dài cung 1/4 đường tròn', () => {
  const r = 10; const a = arc([r, 0], [r * Math.cos(Math.PI / 4), r * Math.sin(Math.PI / 4)], [0, r]);
  near(S.pathLength(path([a], false)), r * Math.PI / 2);
});
test('bán kính cung', () => { near(S.arcRadius(arc([10, 0], [0, 10], [-10, 0])), 10); });
test('đoạn thẳng nối cung: tổng chiều dài', () => {
  const s = seg([0, 0], [10, 0]);
  const a = arc([10, 0], [10 + 10 * Math.sin(Math.PI / 4), 10 - 10 * Math.cos(Math.PI / 4)], [20, 10]);
  near(S.pathLength(path([s, a], false)), 10 + 5 * Math.PI);
});
test('cung lồi ra làm tăng diện tích', () => {
  const p = path([seg([0, 0], [20, 0]), seg([20, 0], [20, 10]), arc([20, 10], [10, 20], [0, 10]), seg([0, 10], [0, 0])], true);
  near(S.pathArea(p), 200 + Math.PI * 50);
});
test('cung lõm vào làm giảm diện tích', () => {
  const p = path([seg([0, 0], [20, 0]), seg([20, 0], [20, 10]), arc([20, 10], [10, 0], [0, 10]), seg([0, 10], [0, 0])], true);
  near(S.pathArea(p), 200 - Math.PI * 50);
});
test('vùng trừ lỗ', () => {
  const outer = poly([[0, 0], [100, 0], [100, 100], [0, 100]]);
  const hole = poly([[10, 10], [20, 10], [20, 20], [10, 20]]);
  near(S.regionArea(outer, [hole]), 9900);
});
test('ba điểm thẳng hàng: cung ném lỗi', () => { assert.throws(() => S.arcRadius(arc([0, 0], [5, 0], [10, 0])), /thẳng hàng/); });
test('ba điểm thẳng hàng: diện tích bằng 0', () => { near(S.pathArea(poly([[0, 0], [10, 0], [20, 0]])), 0, 1e-9); });
test('hình nơ tự cắt không crash', () => {
  const a = S.pathArea(poly([[0, 0], [10, 10], [10, 0], [0, 10]]));
  assert.ok(Number.isFinite(a) && a >= 0);
});
test('pointInside cơ bản', () => {
  const p = poly(U);
  assert.equal(S.pointInside(p, [10, 10]), true);
  assert.equal(S.pointInside(p, [45, 60]), false);
});
test('labelAnchor nằm trong hình lõm', () => {
  const p = poly(U);
  assert.equal(S.pointInside(p, S.labelAnchor(p)), true);
});

test('cung tiếp tuyến: đi qua điểm cuối, tiếp tuyến tại điểm đầu', () => {
  const a = S.tangentArc([0, 0], [1, 0], [10, 10]);
  near(S.arcRadius(a), 10); const sw = S.sweep(a);
  near(sw.c[0], 0); near(sw.c[1], 10); near(sw.delta, Math.PI / 2);
  near(a.mid[0], 10 * Math.SQRT1_2); near(a.mid[1], 10 - 10 * Math.SQRT1_2);
  assert.deepEqual(a.b, [10, 10]);
});
test('cung tiếp tuyến: rẽ sang phải (theo chiều kim đồng hồ)', () => {
  const a = S.tangentArc([0, 0], [1, 0], [10, -10]); const sw = S.sweep(a);
  near(sw.c[1], -10); assert.ok(sw.delta < 0); near(Math.abs(sw.delta), Math.PI / 2);
});
test('cung tiếp tuyến: điểm cuối nằm trên tiếp tuyến thì trả null', () => {
  assert.equal(S.tangentArc([0, 0], [1, 0], [10, 0]), null);
});
test('hướng tiếp tuyến cuối của đoạn thẳng và của cung', () => {
  const t1 = S.endTangent(seg([0, 0], [0, 5])); near(t1[0], 0); near(t1[1], 1);
  const c = S.endTangent(arc([10, 0], [0, 10], [-10, 0])); // nửa vòng tròn ngược chiều kim đồng hồ, kết thúc tại (-10,0): hướng xuống
  near(c[0], 0, 1e-9); near(c[1], -1, 1e-9);
});
test('hình tròn: hai cung, diện tích = πr²', () => {
  const P = S.circlePath([5, 5], 10);
  assert.equal(P.closed, true); near(S.pathArea(P), Math.PI * 100, 1e-6);
});
