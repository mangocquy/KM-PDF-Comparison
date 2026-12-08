const test = require('node:test');
const { assert, near } = require('./helpers');
const C = require('../../src/riot/calibration.js');

test('hai điểm 3600 mm', () => { near(C.toMm(C.calibrateTwoPoints([0, 0], [72, 0], 3600), 72), 3600); });
test('diện tích tỉ lệ bình phương', () => { near(C.toM2(C.calibrateTwoPoints([0, 0], [72, 0], 3600), 72 * 72), 3.6 ** 2); });
test('đường chéo dùng khoảng cách Euclid', () => { near(C.calibrateTwoPoints([0, 0], [30, 40], 5000).mmPerUnit, 100); });
test('hai điểm trùng ném lỗi', () => { assert.throws(() => C.calibrateTwoPoints([10, 10], [10, 10], 3600), C.CalibrationError); });
for (const bad of [0, -5, 'abc', null, NaN, Infinity]) {
  test('chiều dài thật không hợp lệ: ' + String(bad), () => { assert.throws(() => C.calibrateTwoPoints([0, 0], [72, 0], bad), C.CalibrationError); });
}
test('crossCheck báo lệch trên 1%', () => {
  const cal = C.calibrateTwoPoints([0, 0], [72, 0], 3600);
  assert.ok(C.crossCheck(cal, [0, 0], [36, 0], 1836) > 0.01);
});
test('crossCheck lệch nhỏ dưới 1%', () => {
  const cal = C.calibrateTwoPoints([0, 0], [72, 0], 3600);
  assert.ok(C.crossCheck(cal, [0, 0], [36, 0], 1805) < 0.01);
});
