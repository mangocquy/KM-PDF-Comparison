const test = require('node:test');
const { assert, near } = require('./helpers');
const V = require('../../src/riot/vsnap.js');

const OPS = { save: 10, restore: 11, transform: 12, constructPath: 91, moveTo: 13, lineTo: 14, curveTo: 15, curveTo2: 16, curveTo3: 17, closePath: 18, rectangle: 19, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75 };

test('bắt điểm: ưu tiên đầu mút hơn điểm trên nét', () => {
  const idx = V.buildIndex([[0, 0, 100, 0]]);
  const r = V.query(idx, [97, 2], 5); assert.equal(r.kind, 'end'); assert.deepEqual(r.p, [100, 0]);
});
test('bắt điểm: gần nét giữa chừng thì chiếu vuông góc lên nét', () => {
  const idx = V.buildIndex([[0, 0, 100, 0]]);
  const r = V.query(idx, [50, 3], 5); assert.equal(r.kind, 'line'); near(r.p[0], 50); near(r.p[1], 0);
});
test('bắt điểm: ngoài bán kính thì không bắt', () => {
  assert.equal(V.query(V.buildIndex([[0, 0, 100, 0]]), [50, 20], 5), null);
});
test('bắt điểm: nét dài chéo qua nhiều ô vẫn bắt được ở giữa', () => {
  const idx = V.buildIndex([[0, 0, 5000, 5000]]);
  const r = V.query(idx, [2500, 2503], 6); assert.equal(r.kind, 'line'); near(r.p[0], 2501.5, 0.01);
});
test('bắt điểm: chọn nét gần nhất trong nhiều nét', () => {
  const idx = V.buildIndex([[0, 0, 100, 0], [0, 4, 100, 4]]);
  const r = V.query(idx, [50, 3], 6); near(r.p[1], 4);
});
test('đọc lệnh vẽ pdf.js (bản 3.x): đường, hình chữ nhật, đóng đường, ma trận', () => {
  const fn = [OPS.save, OPS.transform, OPS.constructPath, OPS.restore, OPS.constructPath];
  const args = [[], [2, 0, 0, 2, 10, 10],
    [[OPS.moveTo, OPS.lineTo, OPS.lineTo, OPS.closePath], [0, 0, 10, 0, 10, 5]],
    [], [[OPS.rectangle], [100, 300, 400, 300]]];
  const segs = V.segmentsFromOps(OPS, fn, args);
  assert.equal(segs.length, 3 + 4);
  assert.deepEqual(segs[0], [10, 10, 30, 10]); // nhân 2 rồi tịnh tiến 10
  assert.deepEqual(segs[2], [30, 20, 10, 10]); // đóng đường
  assert.ok(segs.some((s) => s[0] === 100 && s[1] === 300 && s[2] === 500 && s[3] === 300)); // restore trả ma trận về đơn vị
});
test('đọc lệnh vẽ pdf.js (bản 5+): dữ liệu đường dạng mảng phẳng', () => {
  const fn = [OPS.constructPath];
  const args = [[99, [Float32Array.from([0, 1, 1, 1, 1, 10, 1, 0, 1, 20, 0, 1, 4])], null]];
  // moveTo(1,1) lineTo(10,1)? -> mã: 0=moveTo,1=lineTo,4=closePath
  const segs = V.segmentsFromOps(OPS, fn, [[99, [Float32Array.from([0, 1, 1, 1, 10, 1, 1, 10, 8, 4])], null]]);
  assert.equal(segs.length, 3); assert.deepEqual(segs[0], [1, 1, 10, 1]); assert.deepEqual(segs[2], [10, 8, 1, 1]);
  void args; void fn;
});
test('đọc lệnh vẽ: XObject dạng form áp ma trận riêng', () => {
  const fn = [OPS.paintFormXObjectBegin, OPS.constructPath, OPS.paintFormXObjectEnd, OPS.constructPath];
  const args = [[[1, 0, 0, 1, 50, 50]], [[OPS.moveTo, OPS.lineTo], [0, 0, 10, 0]], [], [[OPS.moveTo, OPS.lineTo], [0, 0, 10, 0]]];
  const segs = V.segmentsFromOps(OPS, fn, args);
  assert.deepEqual(segs[0], [50, 50, 60, 50]); assert.deepEqual(segs[1], [0, 0, 10, 0]);
});

// bắt điểm dọc theo tia khoá góc (Shift): chỉ nhận điểm nằm trên tia, giữ nguyên góc
const RAY = { o: [0, 0], d: [1, 0] };
test('bắt điểm trên tia: đầu mút lệch nhẹ khỏi tia được chiếu lên tia', () => {
  const idx = V.buildIndex([[102, 3, 102, 80]]);
  const r = V.queryRay(idx, RAY.o, RAY.d, [100, 0], 6, 5); assert.equal(r.kind, 'end'); near(r.p[0], 102); near(r.p[1], 0);
});
test('bắt điểm trên tia: đầu mút nằm xa tia (quá dung sai) thì bỏ qua', () => {
  const idx = V.buildIndex([[102, 20, 102, 80]]);
  assert.equal(V.queryRay(idx, RAY.o, RAY.d, [100, 0], 6, 5), null);
});
test('bắt điểm trên tia: nét cắt ngang tia thì bắt giao điểm', () => {
  const idx = V.buildIndex([[98, -50, 98, 50]]);
  const r = V.queryRay(idx, RAY.o, RAY.d, [100, 0], 6, 5); assert.equal(r.kind, 'line'); near(r.p[0], 98); near(r.p[1], 0);
});
test('bắt điểm trên tia: ưu tiên đầu mút hơn giao điểm; xa quá bán kính dọc tia thì bỏ qua', () => {
  const idx = V.buildIndex([[98, -50, 98, 50], [101, 2, 101, 60]]);
  assert.equal(V.queryRay(idx, RAY.o, RAY.d, [100, 0], 6, 5).kind, 'end');
  assert.equal(V.queryRay(V.buildIndex([[140, -50, 140, 50]]), RAY.o, RAY.d, [100, 0], 6, 5), null);
});
test('bắt điểm trên tia: nét song song với tia không tạo giao điểm', () => {
  assert.equal(V.queryRay(V.buildIndex([[50, 1, 150, 1]]), RAY.o, RAY.d, [100, 0], 6, 0.5), null);
});
test('bắt điểm trên tia: điểm phụ (đỉnh của chính người dùng) cũng được chiếu lên tia', () => {
  const r = V.queryRay(null, RAY.o, RAY.d, [100, 0], 6, 5, [[103, -2]]); assert.equal(r.kind, 'end'); near(r.p[0], 103); near(r.p[1], 0);
});
