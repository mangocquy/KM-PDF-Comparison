const test = require('node:test');
const { assert, near } = require('./helpers');
const G = require('../../src/riot/groups.js');
const S = require('../../src/riot/shapes.js');
const CAL = { mmPerUnit: 10 };
const line = (n) => S.path([S.seg([0, 0], [n, 0])], false);
const square = (s) => { const p = [[0, 0], [s, 0], [s, s], [0, s]]; return S.path(p.map((q, i) => S.seg(q, p[(i + 1) % 4])), true); };

test('cộng chiều dài theo nhóm', () => {
  const out = G.summarize([
    { group: 'Tường', kind: 'length', path: line(100), count: 0 },
    { group: 'Tường', kind: 'length', path: line(50), count: 0 },
    { group: 'Sàn', kind: 'length', path: line(10), count: 0 }], CAL);
  near(out['Tường'].lengthMm, 1500); near(out['Sàn'].lengthMm, 100);
});
test('diện tích m²', () => { near(G.summarize([{ group: 'Sàn', kind: 'area', path: square(1000), count: 0 }], CAL)['Sàn'].areaM2, 100); });
test('đếm', () => {
  const out = G.summarize([{ group: 'Ổ cắm', kind: 'count', path: null, count: 3 }, { group: 'Ổ cắm', kind: 'count', path: null, count: 2 }], CAL);
  assert.deepEqual(out['Ổ cắm'], { lengthMm: 0, areaM2: 0, count: 5 });
});
test('danh sách rỗng', () => { assert.deepEqual(G.summarize([], CAL), {}); });
test('giữ tên nhóm tiếng Việt', () => { assert.ok('Tường ngăn' in G.summarize([{ group: 'Tường ngăn', kind: 'length', path: line(1), count: 0 }], CAL)); });
test('loại đo không hợp lệ ném lỗi', () => { assert.throws(() => G.summarize([{ group: 'X', kind: 'volume', path: null, count: 0 }], CAL)); });
test('thước kích thước (dim) là ghi chú, không cộng vào thống kê và không gây lỗi', () => {
  const out = G.summarize([{ group: 'Tường', kind: 'length', path: line(100), count: 0 }, { group: 'Tường', kind: 'dim', a: [0, 0], b: [500, 0], off: 10 }], CAL);
  near(out['Tường'].lengthMm, 1000); assert.equal(out['Tường'].count, 0);
});
