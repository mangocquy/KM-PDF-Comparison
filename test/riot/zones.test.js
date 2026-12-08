const test = require('node:test');
const { assert, near } = require('./helpers');
const Z = require('../../src/riot/zones.js');
const S = require('../../src/riot/shapes.js');
const CAL = { mmPerUnit: 1000 };
const sq = (x, y, s) => { const p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]]; return S.path(p.map((q, i) => S.seg(q, p[(i + 1) % 4])), true); };

test('zone đặt tên theo thứ tự', () => { const r = new Z.ZoneRegistry(); assert.deepEqual([r.add(sq(0, 0, 1)).name, r.add(sq(2, 0, 1)).name], ['Zone 1', 'Zone 2']); });
test('không dùng lại số sau khi xóa', () => { const r = new Z.ZoneRegistry(); r.add(sq(0, 0, 1)); const z2 = r.add(sq(2, 0, 1)); r.remove(z2); assert.equal(r.add(sq(4, 0, 1)).name, 'Zone 3'); });
test('50 zone có 50 màu khác nhau', () => { const r = new Z.ZoneRegistry(); const c = []; for (let i = 0; i < 50; i++) c.push(r.add(sq(i * 2, 0, 1)).color.toLowerCase()); assert.equal(new Set(c).size, 50); });
test('nextColor bỏ qua màu đã dùng, không phân biệt hoa thường', () => { const f = Z.nextColor([]); assert.notEqual(Z.nextColor([f.toLowerCase()]), f); });
test('màu trùng bị từ chối khi thêm', () => { const r = new Z.ZoneRegistry(); const z = r.add(sq(0, 0, 1)); assert.throws(() => r.add(sq(2, 0, 1), [], z.color.toLowerCase()), Z.DuplicateColorError); });
test('đổi sang màu đã dùng bị từ chối, giữ màu cũ', () => {
  const r = new Z.ZoneRegistry(); const a = r.add(sq(0, 0, 1)); const b = r.add(sq(2, 0, 1)); const old = b.color;
  assert.throws(() => r.recolor(b, a.color), Z.DuplicateColorError); assert.equal(b.color, old);
});
test('đổi sang chính màu của mình thì được', () => { const r = new Z.ZoneRegistry(); const a = r.add(sq(0, 0, 1)); r.recolor(a, a.color); assert.ok(a.color); });
test('đổi tên trùng bị từ chối', () => { const r = new Z.ZoneRegistry(); const a = r.add(sq(0, 0, 1)); const b = r.add(sq(2, 0, 1)); assert.throws(() => r.rename(b, a.name)); });
test('dòng bảng: diện tích đã trừ lỗ', () => { const r = new Z.ZoneRegistry(); r.add(sq(0, 0, 10), [sq(1, 1, 2)]); const rows = r.rows(CAL); assert.equal(rows[0].name, 'Zone 1'); near(rows[0].areaM2, 96); });
test('tổng bằng tổng các dòng', () => { const r = new Z.ZoneRegistry(); r.add(sq(0, 0, 3)); r.add(sq(10, 0, 2)); near(r.totalM2(CAL), 13); });
test('khoảng cách màu: cùng màu là 0, đen trắng rất lớn', () => { near(Z.colorDistance('#336699', '#336699'), 0, 1e-9); assert.ok(Z.colorDistance('#000000', '#FFFFFF') > 90); });
test('20 màu zone đều khác rõ nhau', () => {
  const r = new Z.ZoneRegistry(); const c = []; for (let i = 0; i < 20; i++) c.push(r.add(sq(i * 2, 0, 1)).color);
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) assert.ok(Z.colorDistance(c[i], c[j]) >= Z.MIN_COLOR_DISTANCE);
});
test('8 zone có 8 màu riêng', () => { const r = new Z.ZoneRegistry(); const s = new Set(); for (let i = 0; i < 8; i++) s.add(r.add(sq(i * 2, 0, 1)).color); assert.equal(s.size, 8); });
test('màu chữ tương phản', () => { assert.equal(Z.textColorFor('#FFFF00'), '#000000'); assert.equal(Z.textColorFor('#00008B'), '#FFFFFF'); });
test('dòng bảng mang màu zone và chữ dễ đọc', () => { const r = new Z.ZoneRegistry(); const z = r.add(sq(0, 0, 2)); const row = r.rows(CAL)[0]; assert.equal(row.color, z.color); assert.equal(row.textColor, Z.textColorFor(z.color)); });
