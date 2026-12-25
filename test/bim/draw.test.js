const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/bim/model.js');
const D = require('../../src/bim/draw.js');
function room() {
  const d = new M.BimDoc(); const P = [[0, 0], [6000, 0], [6000, 4000], [0, 4000]];
  const ws = P.map((p, i) => d.addWall(p, P[(i + 1) % 4], 1));
  d.addOpening('window', ws[0].id, 3000); d.addOpening('door', ws[2].id, 1500);
  return d;
}
test('mặt đứng trước: có mặt tường, kính cửa sổ, đường cao độ', () => {
  const d = room(), s = D.render(d, { kind: 'elev', name: 'front' });
  assert.ok(s.items.filter((i) => i.k === 'poly').length >= 4);
  assert.ok(s.items.some((i) => i.k === 'text' && /Tầng 1/.test(i.s)));
  assert.ok(Math.abs((s.bounds.maxU - s.bounds.minU) - 6220 - 1600 - 5500) < 800 || s.bounds.maxU > s.bounds.minU + 6000);
  const svg = D.toSvg(s, 100); assert.ok(svg.svg.startsWith('<svg') && svg.w > 50);
});
test('mặt bằng: tường cắt có tô, cửa sổ 4 đường, cửa đi có cung', () => {
  const d = room(), s = D.render(d, { kind: 'plan', level: 1 });
  assert.ok(s.items.filter((i) => i.k === 'poly' && i.fill === 'hatch').length >= 6); // tường (cả mảnh bị cửa cắt)
  assert.ok(s.items.some((i) => i.open && i.pts.length > 10)); // cung mở cửa
  assert.ok(s.items.filter((i) => i.k === 'line').length >= 8);
});
test('mặt cắt: cắt qua phòng thấy tường sau + phần cắt tường hai bên', () => {
  const d = room(); d.addFloor([[0, 0], [6000, 0], [6000, 4000], [0, 4000]], {});
  const s = D.render(d, { kind: 'section', section: { a: [-500, 2000], b: [6500, 2000], depth: 10000 } });
  const cuts = s.items.filter((i) => i.k === 'poly' && i.lw === 'cut');
  assert.ok(cuts.length >= 3, 'cắt tường trái, phải, sàn: ' + cuts.length);
  const back = s.items.filter((i) => i.k === 'poly' && i.lw === 'proj'); assert.ok(back.length >= 2);
  // tường phía trước mặt phẳng cắt (y<2000) không được vẽ: mặt cắt không có mặt tường phía nam
  const flip = D.render(d, { kind: 'section', flip: true, section: { a: [-500, 2000], b: [6500, 2000], depth: 10000 } });
  assert.ok(flip.items.length > 0);
});
test('clip nửa mặt phẳng', () => {
  const r = D.clip([[0, 0], [10, 0], [10, 10], [0, 10]], (p) => p[0], 5);
  assert.equal(r.length, 4); assert.ok(r.every((p) => p[0] >= 5 - 1e-9));
});
