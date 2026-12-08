const test = require('node:test');
const { assert, near } = require('./helpers');
const L = require('../../src/riot/labels.js');
const S = require('../../src/riot/shapes.js');
const CAL = { mmPerUnit: 1 };
const poly = (pts) => S.path(pts.map((q, i) => S.seg(q, pts[(i + 1) % pts.length])), true);

test('định dạng chiều dài mm', () => { assert.equal(L.formatLengthMm(3600), '3600'); assert.equal(L.formatLengthMm(3600.4), '3600'); assert.equal(L.formatLengthMm(3600.6), '3601'); });
test('định dạng diện tích dấu phẩy', () => { assert.equal(L.formatAreaM2(12.4467), '12,45 m²'); assert.equal(L.formatAreaM2(0), '0,00 m²'); });
test('nhãn cạnh xoay theo cạnh', () => {
  const labels = L.edgeLabels(poly([[0, 0], [3000, 0], [3000, 3000], [0, 3000]]), CAL);
  assert.equal(labels[0].text, '3000'); near(labels[0].x, 1500); near(labels[0].y, 0, 1e-9); near(labels[0].angleDeg, 0, 1e-9);
  near(Math.abs(labels[1].angleDeg), 90);
});
test('chữ không bao giờ lộn ngược', () => {
  for (const l of L.edgeLabels(poly([[0, 0], [0, 5], [-5, 5]]), CAL)) assert.ok(l.angleDeg >= -90 && l.angleDeg <= 90);
});
test('cạnh cong ghi chiều dài cung', () => {
  const p = S.path([S.arc([-1000, 0], [0, 1000], [1000, 0])], false);
  assert.equal(L.edgeLabels(p, CAL)[0].text, String(Math.round(Math.PI * 1000)));
});
test('nhãn diện tích nằm trong hình lõm', () => {
  const p = poly([[0, 0], [90, 0], [90, 90], [60, 90], [60, 30], [30, 30], [30, 90], [0, 90]]);
  const lab = L.areaLabel(p, { mmPerUnit: 1000 });
  assert.equal(S.pointInside(p, [lab.x, lab.y]), true);
  assert.equal(lab.text, '6300,00 m²');
});
