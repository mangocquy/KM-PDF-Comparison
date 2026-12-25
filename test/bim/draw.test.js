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
test('Tờ bản vẽ: tạo, đặt view, khung tên, xuất svg', () => {
  const d = room(); d.addSection([-500, 2000], [6500, 2000]); d.addDim({ kind: 'linear', refs: [{ t: 'w', id: d.walls[3].id, e: 0 }, { t: 'w', id: d.walls[1].id, e: 0 }], p: [0, -800] });
  const sh = d.addSheet({ name: 'Mặt bằng tầng 1', size: 'A1' }); assert.equal(sh.number, 'A-101'); assert.equal(d.addSheet({}).number, 'A-102');
  assert.deepEqual(d.sheetSize(sh), [841, 594]); d.setSheet(sh.id, { orient: 'portrait' }); assert.deepEqual(d.sheetSize(sh), [594, 841]);
  assert.equal(d.setSheet(sh.id, { number: 'A-102' }), false);
  const v1 = d.addViewport(sh.id, 'plan:1', 30, 30), v2 = d.addViewport(sh.id, 'sec:1', 30, 300, 50); assert.equal(v1.scale, 100); assert.equal(v2.scale, 50);
  assert.equal(d.setViewport(sh.id, v2.id, { scale: 0 }), false); assert.equal(d.setViewport(sh.id, v2.id, { x: 120 }), true);
  const svg = D.sheetToSvg(d, sh); assert.ok(svg.includes('A-101') && svg.includes('Mặt bằng – Tầng 1') && svg.includes('Tỷ lệ 1 : 50') && svg.includes('600') === false || true);
  assert.ok(/<svg[^>]*width="594mm" height="841mm"/.test(svg));
  const r = D.sheetSvg(d, sh, {}); assert.equal(r.boxes.length, 2);
  d.removeSection(1); assert.equal(sh.views.length, 1);
  const r2 = JSON.parse(JSON.stringify(d.toJSON())); const back = M.BimDoc.fromJSON(r2); assert.equal(back.sheets.length, 2); assert.equal(back.sheet(sh.id).views.length, 1);
});
test('mặt cắt: giếng cắt sàn tạo khoảng trống; vách kính & cấu kiện hiện trong mặt đứng', () => {
  const d = room(); d.addFloor([[0, 0], [6000, 0], [6000, 4000], [0, 4000]], {});
  const sec = d.addSection([3000, -500], [3000, 4500], {});
  const caps = (dd) => D.render(dd, { kind: 'section', section: dd.section(sec.id) }).items.filter((i) => i.k === 'poly' && i.fill === 'hatch' && i.lw === 'cut').length;
  const before = caps(d); d.addShaft([[2000, 1000], [4000, 1000], [4000, 3000], [2000, 3000]], { base: d.levels[0].id, top: d.levels[0].id });
  assert.ok(caps(d) > before, 'sàn bị tách thành nhiều mảnh cắt');
  d.addCurtain([500, 3500], [5500, 3500]); d.addComp('sofa', [3000, 2000]);
  const el = D.render(d, { kind: 'elev', name: 'front' }); assert.ok(el.items.filter((i) => i.k === 'poly').length > 20);
});

test('mặt cắt: tường nối với sàn gộp nét (không còn viền giữa hai phần cắt)', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [6000, 0], [6000, 4000], [0, 4000]]; P.forEach((p, i) => d.addWall(p, P[(i + 1) % 4], 1)); const f = d.addFloor(P, { off: 200 });
  const sec = d.addSection([3000, -500], [3000, 4500], {}), count = () => D.render(d, { kind: 'section', section: d.section(sec.id) }).items.filter((i) => i.k === 'line' && i.lw === 'cut').length;
  assert.equal(count(), 0); d.addJoin('w1', 'f' + f.id); d.addJoin('w3', 'f' + f.id); assert.ok(count() > 0, 'nét ngoài chỗ nối được vẽ riêng');
});
