const test = require('node:test');
const { assert, near } = require('./helpers');
const D = require('../../src/riot/dimension.js');

test('lockAngle: giữ khoảng cách, làm tròn góc về bội số 45°', () => {
  const q = D.lockAngle([0, 0], [100, 12]); near(q[0], Math.hypot(100, 12), 1e-9); near(q[1], 0, 1e-9);          // gần 0° → 0°
  const r = D.lockAngle([0, 0], [60, 70]); near(r[0], r[1], 1e-9); near(Math.hypot(r[0], r[1]), Math.hypot(60, 70), 1e-9); // gần 45° → 45°
  const s = D.lockAngle([10, 10], [14, 200]); near(s[0], 10, 1e-9); near(s[1], 10 + Math.hypot(4, 190), 1e-9);          // gần 90° → 90°
  const t = D.lockAngle([0, 0], [-80, 75]); near(t[0], -Math.hypot(80, 75) / Math.SQRT2, 1e-9); near(t[1], t[0] * -1, 1e-9); // gần 135°
  const u = D.lockAngle([0, 0], [-100, -3]); near(u[1], 0, 1e-9); near(u[0], -Math.hypot(100, 3), 1e-9);               // gần 180°
});

test('dimension: đường kích thước song song, lệch off, có đường gióng và tích 2 đầu', () => {
  const g = D.geometry([0, 0], [100, 0], 20); // pháp tuyến trái của hướng +x là +y
  near(g.p1[0], 0); near(g.p1[1], 20); near(g.p2[0], 100); near(g.p2[1], 20);
  assert.equal(g.ext.length, 2); assert.equal(g.ticks.length, 2);
  near(g.ext[0][0][0], 0); near(g.ext[0][0][1], 0);               // đường gióng bắt đầu ở điểm đo
  assert.ok(g.ext[0][1][1] > 20, 'đường gióng vượt qua đường kích thước một đoạn');
  for (const [i, t] of g.ticks.entries()) { const c = [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2]; near(c[0], i ? 100 : 0, 1e-9); near(c[1], 20, 1e-9); near(Math.abs(t[1][0] - t[0][0]), Math.abs(t[1][1] - t[0][1]), 1e-9); } // tích nghiêng 45°
  near(g.len, 100); near(g.angleDeg, 0);
});

test('dimension: chữ không lộn ngược và nằm phía trên đường', () => {
  const g = D.geometry([100, 0], [0, 0], 20);               // vẽ từ phải sang trái
  assert.ok(g.angleDeg > -90 && g.angleDeg <= 90);
  const h = D.geometry([0, 0], [0, 100], 0);                // đường thẳng đứng
  near(Math.abs(h.angleDeg), 90); assert.ok(Number.isFinite(h.text[0]) && Number.isFinite(h.text[1]));
});

test('dimension: hai điểm trùng nhau không gây NaN', () => {
  const g = D.geometry([5, 5], [5, 5], 10); assert.ok([...g.p1, ...g.p2, ...g.text].every(Number.isFinite)); assert.equal(g.len, 0);
});

test('offsetFrom: khoảng lệch có dấu của một điểm so với đường AB', () => {
  near(D.offsetFrom([0, 0], [100, 0], [50, 30]), 30); near(D.offsetFrom([0, 0], [100, 0], [50, -12]), -12);
});
