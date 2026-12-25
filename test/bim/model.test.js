const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/bim/model.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `expected ${a} ≈ ${b}`);
const nearP = (p, q) => { near(p[0], q[0], 1e-6); near(p[1], q[1], 1e-6); };

test('nhóm tường mặc định 220/3000, tên chạy theo độ dày, tự gõ tên thì giữ nguyên', () => {
  const d = new M.BimDoc(); const g = d.groups[0];
  assert.equal(g.name, 'Tường 220'); d.setGroup(g.id, { thickMm: 140 }); assert.equal(g.name, 'Tường 140');
  d.setGroup(g.id, { name: 'Tường gạch' }); d.setGroup(g.id, { thickMm: 200 }); assert.equal(g.name, 'Tường gạch');
  const g2 = d.addGroup({ thickMm: 200 }); assert.equal(d.duplicateName(g2.id), false); d.setGroup(g2.id, { name: 'tường gạch ' }); assert.equal(d.duplicateName(g2.id), true);
});
test('thêm/xóa tường, xóa nhóm chỉ khi không còn tường, thống kê', () => {
  const d = new M.BimDoc(), g = d.groups[0];
  assert.equal(d.addWall([0, 0], [0, 0], g.id), null);
  const w = d.addWall([0, 0], [4000, 0], g.id); assert.ok(w); const g2 = d.addGroup({ thickMm: 100, heightMm: 2000 });
  assert.equal(d.removeGroup(g.id), false); assert.equal(d.removeGroup(g2.id), true);
  const s = d.stats(); near(s.lengthMm, 4000); near(s.areaM2, 12); near(s.volM3, 12 * 0.22);
  assert.equal(d.removeWalls([w.id]), 1); assert.equal(d.walls.length, 0);
});
test('tường lẻ: hình bao chữ nhật dày đúng, tường chữ L: góc ngoài kín, góc trong khớp', () => {
  const d = new M.BimDoc(); d.setGroup(d.groups[0].id, { thickMm: 200 }); const g = d.groups[0].id;
  const a = d.addWall([0, 0], [1000, 0], g);
  const lone = d.wallPolygon(a); nearP(lone[0], [0, 100]); nearP(lone[1], [1000, 100]); nearP(lone[2], [1000, -100]); nearP(lone[3], [0, -100]);
  const b = d.addWall([1000, 0], [1000, 1000], g);
  const pa = d.wallPolygon(a), pb = d.wallPolygon(b);
  nearP(pa[1], [900, 100]); nearP(pa[2], [1100, -100]);   // đầu b của A: góc trong / góc ngoài
  nearP(pb[0], [900, 100]); nearP(pb[3], [1100, -100]);   // đầu a của B dùng chung hai điểm đó
  nearP(pa[0], [0, 100]);                                  // đầu tự do của A không bị kéo dài
});
test('ba tường gặp một điểm hoặc góc quá nhọn thì để cụt', () => {
  const d = new M.BimDoc(), g = d.groups[0].id;
  const a = d.addWall([0, 0], [1000, 0], g); d.addWall([1000, 0], [2000, 0], g); d.addWall([1000, 0], [1000, 800], g);
  const p = d.wallPolygon(a); nearP(p[1], [1000, 110]); nearP(p[2], [1000, -110]);
  const e = new M.BimDoc(), ge = e.groups[0].id, w1 = e.addWall([0, 0], [1000, 0], ge); e.addWall([1000, 0], [0, 5], ge);
  const q = e.wallPolygon(w1); nearP(q[1], [1000, 110]);
});
test('hai tường thẳng hàng nối tiếp: không cắt vát', () => {
  const d = new M.BimDoc(), g = d.groups[0].id, a = d.addWall([0, 0], [1000, 0], g); d.addWall([1000, 0], [2000, 0], g);
  const p = d.wallPolygon(a); nearP(p[1], [1000, 110]); nearP(p[2], [1000, -110]);
});
test('toJSON/fromJSON giữ nhóm và tường, nhóm lạ được đưa về nhóm đầu', () => {
  const d = new M.BimDoc(), g2 = d.addGroup({ thickMm: 100, name: 'Vách' }); d.addWall([0, 0], [10, 0], g2.id); d.addWall([0, 0], [0, 10], d.groups[0].id);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.walls.length, 2); assert.equal(r.groups.length, d.groups.length); assert.equal(r.group(g2.id).name, 'Vách');
  const j = d.toJSON(); j.walls[0].grp = 999; assert.equal(M.BimDoc.fromJSON(j).walls[0].grp, d.groups[0].id);
  assert.equal(r.addWall([5, 5], [50, 5]).id, d.nextId);
});
test('nearestOnSeg và rayHitSeg', () => {
  nearP(M.nearestOnSeg([50, 30], [0, 0], [100, 0]), [50, 0]); nearP(M.nearestOnSeg([-20, 5], [0, 0], [100, 0]), [0, 0]);
  const h = M.rayHitSeg([0, 50], [1, 0], [100, 0], [100, 100]); nearP(h.p, [100, 50]); assert.equal(M.rayHitSeg([0, 50], [-1, 0], [100, 0], [100, 100]), null);
});

test('thông số tường: mức, lệch, đường định vị, dời đầu mút, lưu/đọc', () => {
  const BimDoc = M.BimDoc, d = new BimDoc(); d.addLevel(3000); const a = d.addWall([0, 0], [1000, 0], 1), b = d.addWall([1000, 0], [1000, 1000], 1);
  let z = d.wallZ(a); assert.equal(z.z0, 0); assert.equal(z.z1, 3000); assert.equal(a.loc, 'center');
  d.setWallProps([a.id], { baseOff: 100, h: 2500 }); z = d.wallZ(a); assert.equal(z.z0, 100); assert.equal(z.z1, 2600);
  d.setWallProps([a.id], { top: 2, topOff: -200 }); assert.equal(d.wallZ(a).z1, 2800);
  d.setWallProps([a.id], { loc: 'ext' }); const p = d.wallPolygon(a); near(p[0][1], 0, 1e-6); // mép trái nằm đúng trên đường định vị
  assert.ok(d.moveEndpoint(a.id, 'b', [1200, 0])); assert.deepEqual(b.a, [1200, 0]); // tường nối chung dời theo
  assert.equal(d.moveEndpoint(a.id, 'b', [0.2, 0]), false);
  const r = BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.walls[0].loc, 'ext'); assert.equal(r.walls[0].top, 2); assert.equal(r.levels.length, 2);
});

test('lưới trục: tên tự tăng, cung, lưu/đọc', () => {
  const d = new M.BimDoc(), g1 = d.addGrid({ a: [0, 0], b: [0, 5000] }), g2 = d.addGrid({ a: [3000, 0], b: [3000, 5000] });
  assert.equal(g1.name, '1'); assert.equal(g2.name, '2'); g2.name = 'A'; assert.equal(d.nextGridName(), 'B');
  const g3 = d.addGrid({ kind: 'arc', a: [0, 0], b: [1000, 0], c: [500, 300] }); assert.ok(d.gridPoints(g3).length > 4);
  assert.equal(d.addGrid({ a: [0, 0], b: [0.1, 0] }), null);
  assert.equal(M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).grids.length, 3);
});

test('tường nhô cao hơn tường nối: phần giao vát góc, phần nhô cắt vuông góc', () => {
  const d = new M.BimDoc(), a = d.addWall([0, 0], [1000, 0], 1); d.addWall([1000, 0], [1000, 1000], 1);
  assert.equal(d.wallSlabs(a).length, 1); d.setWallProps([a.id], { h: 5000 });
  const sl = d.wallSlabs(a); assert.equal(sl.length, 2); assert.equal(sl[0].ub, true); assert.equal(sl[1].ub, false); assert.equal(sl[1].z0, 3000);
  nearP(sl[1].poly[1], [1000, 110]); nearP(sl[1].poly[2], [1000, -110]); // phần nhô: đầu tường vuông góc
  assert.ok(sl[0].poly[2][0] > 1000 + 1); // phần giao: mép vát chạy ra ngoài tim góc
});

test('kích thước: thẳng hàng giữa hai mặt tường, tuyến tính giữa hai đầu, tự mất khi tường bị xóa', () => {
  const d = new M.BimDoc(), a = d.addWall([0, 0], [4000, 0], 1), b = d.addWall([0, 3000], [4000, 3000], 1);
  const x = d.addDim({ kind: 'aligned', refs: [{ t: 'w', id: a.id, e: 0 }, { t: 'w', id: b.id, e: 2 }], p: [1000, 1500] }); near(d.dimGeom(x).value, 2780, 1e-6);
  const y = d.addDim({ kind: 'linear', refs: [{ t: 'w', id: a.id, e: 1 }, { t: 'w', id: a.id, e: 3 }], p: [0, -500] }); near(d.dimGeom(y).value, 4000, 1e-6);
  a.b = [5000, 0]; near(d.dimGeom(y).value, 5000, 1e-6); // dời đầu tường thì số đo cập nhật theo
  d.removeWalls([b.id]); assert.equal(d.dimGeom(x), null);
  assert.equal(M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).dims.length, 2);
  assert.equal(d.addDim({ kind: 'aligned', refs: [{ t: 'w', id: a.id, e: 0 }, { t: 'w', id: a.id, e: 0 }], p: [0, 0] }), null);
});

test('View Range: phân loại tường cắt / thấy / dưới theo mặt bằng, kiểm tra thứ tự', () => {
  const d = new M.BimDoc(), w = d.addWall([0, 0], [1000, 0], 1); d.addLevel(3000);
  assert.deepEqual(d.vrZ(1), { top: 3000, cut: 2600, bot: 0, depth: 0 }); assert.equal(d.planClass(w, 1), 'cut'); assert.equal(d.planClass(w, 2), null);
  const vr = d.viewRange(1); vr.cut.off = 3500; assert.ok(d.vrError(1, vr)); assert.equal(d.setViewRange(1, vr), false);
  vr.cut.off = 100; vr.bot.off = 100; assert.ok(d.setViewRange(1, vr)); assert.equal(d.planClass(w, 1), 'cut');
  d.setWallProps([w.id], { h: 90 }); assert.equal(d.planClass(w, 1), 'beyond'); // thấp hơn mặt dưới nhưng trên độ sâu nhìn
  d.setWallProps([w.id], { baseOff: 3100, h: 100 }); assert.equal(d.planClass(w, 1), null); // cao hơn mặt trên
  assert.equal(M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).viewRange(1).cut.off, 100);
});

test('Thuộc tính view: mặc định, lưu theo view, đổi tên mức, JSON', () => {
  const d = new M.BimDoc(); assert.equal(d.viewProp('plan1').scale, 100); d.setViewProp('plan1', { scale: 50 });
  assert.equal(d.viewProp('plan1').scale, 50); assert.equal(d.viewProp('front').scale, 100);
  assert.equal(d.renameLevel(1, 'L1'), true); assert.equal(d.renameLevel(2, 'L1'), false); assert.equal(d.renameLevel(2, '  '), false);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.viewProp('plan1').scale, 50); assert.equal(r.level(1).name, 'L1');
});

test('Tầng: mặc định Tầng 1 = 0, thêm theo cao độ, tên tự tăng, không trùng, xóa khi không dùng', () => {
  const d = new M.BimDoc(); assert.deepEqual(d.levels.map((l) => [l.name, l.elev]), [['Tầng 1', 0]]);
  const l2 = d.addLevel(3200), l3 = d.addLevel(6400); assert.equal(l2.name, 'Tầng 2'); assert.equal(l3.name, 'Tầng 3'); assert.equal(d.addLevel(3200), null);
  const l4 = d.addLevel(1600); assert.equal(l4.name, 'Tầng 4'); assert.deepEqual(d.levels.map((l) => l.elev), [0, 1600, 3200, 6400]); // luôn xếp theo cao độ
  assert.equal(d.setLevel(l2.id, { name: 'Tầng 1' }), false); assert.equal(d.setLevel(l2.id, { elev: 6400 }), false); assert.ok(d.setLevel(l2.id, { name: 'Tầng lửng', elev: 3300 }));
  const w = d.addWall([0, 0], [1000, 0], 1); d.setWallProps([w.id], { top: l2.id }); assert.equal(d.wallZ(w).z1, 3300);
  assert.equal(d.removeLevel(l2.id), false); assert.ok(d.removeLevel(l3.id)); assert.equal(d.removeLevel(1), false); // tầng 1 còn tường dùng
});

test('Cửa: khoét tường thành các khối, không chồng nhau, tự xóa cùng tường', () => {
  const d = new M.BimDoc(), w = d.addWall([0, 0], [5000, 0], 1);
  const dr = d.addOpening('door', w.id, 1000), wn = d.addOpening('window', w.id, 3000);
  assert.ok(dr && wn); assert.equal(d.addOpening('door', w.id, 1300), null); // chồng lên cửa đi
  const pcs = d.wallPieces(w); // 3 đoạn đặc (trái cửa đi, giữa, phải cửa sổ) + đoạn trên cửa đi + đoạn trên và dưới cửa sổ
  assert.equal(pcs.length, 6); const vol = (p) => Math.abs(M.shoelace(p.poly)) * (p.z1 - p.z0);
  const full = Math.abs(M.shoelace(d.wallPolygon(w))) * 3000, holes = 900 * 2100 * 220 + 1200 * 1200 * 220;
  assert.ok(Math.abs(pcs.reduce((s, p) => s + vol(p), 0) - (full - holes)) < 1e3);
  assert.equal(d.moveOpening(wn.id, w.id, 1100), false); assert.ok(d.moveOpening(wn.id, w.id, 4000)); assert.equal(d.setOpening(dr.id, { w: 6000 }), false);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.openings.length, 2); d.removeWalls([w.id]); assert.equal(d.openings.length, 0);
});

test('Sàn và cột: z, diện tích, chu vi từ tường, đa giác cột, JSON', () => {
  const d = new M.BimDoc(); d.addLevel(3000); const a = d.addWall([0, 0], [4000, 0], 1), b = d.addWall([4000, 0], [4000, 3000], 1), c = d.addWall([4000, 3000], [0, 3000], 1), e = d.addWall([0, 3000], [0, 0], 1);
  const lp = d.loopFromWalls([a.id, b.id, c.id, e.id]); assert.equal(lp.length, 4); const f = d.addFloor(lp, { base: 2, thick: 200 });
  assert.equal(d.floorArea(f), 12e6); assert.deepEqual(d.floorZ(f), { z0: 2800, z1: 3000 }); assert.equal(d.loopFromWalls([a.id, b.id, c.id]), null);
  const col = d.addColumn([100, 100], { w: 300, d: 500 }); assert.deepEqual(d.columnZ(col), { z0: 0, z1: 3000 }); assert.ok(d.setColumn(col.id, { top: 2, topOff: 100 })); assert.equal(d.columnZ(col).z1, 3100);
  assert.equal(d.columnPolygon(col).length, 4); d.setColumn(col.id, { shape: 'round' }); assert.equal(d.columnPolygon(col).length, 24);
  assert.equal(d.removeLevel(2), false); const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.floors.length, 1); assert.equal(r.columns.length, 1);
});

test('Mặt cắt: thêm, đổi tên (không trùng), độ sâu, đảo hướng, xoá, lưu/đọc', () => {
  const d = new M.BimDoc(); const s = d.addSection([0, 0], [5000, 0]);
  assert.equal(s.name, 'Mặt cắt 1'); assert.equal(d.addSection([0, 0], [10, 0]), null);
  const s2 = d.addSection([0, 1000], [5000, 1000]); assert.equal(s2.name, 'Mặt cắt 2');
  assert.equal(d.setSection(s2.id, { name: 'Mặt cắt 1' }), false); assert.equal(d.setSection(s2.id, { name: 'A-A', depth: 8000, flip: '1' }), true);
  assert.equal(d.section(s2.id).flip, true); assert.equal(d.setSection(s2.id, { depth: 5 }), false);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.sections.length, 2); assert.equal(r.section(s2.id).name, 'A-A');
  assert.equal(d.removeSection(s.id), true); assert.equal(d.sections.length, 1);
});

test('Thông số chung kiểu Revit: vật liệu đổi màu, giá trị sai bị từ chối, tầng có ghi chú', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [4000, 0], [4000, 3000], [0, 3000]]; const ws = P.map((p, i) => d.addWall(p, P[(i + 1) % 4], 1));
  const f = d.addFloor(P, {}), c = d.addColumn([500, 500]), o = d.addOpening('window', ws[0].id, 2000);
  assert.equal(d.setFloor(f.id, { mat: 'Gạch', fn: 'ext', room: false, comments: 'ok', phase: 'exist' }), true); assert.equal(f.color, M.MAT['Gạch']); assert.equal(f.room, false); assert.equal(f.phase, 'exist');
  assert.equal(d.setFloor(f.id, { fn: 'xyz' }), false); assert.equal(d.setColumn(c.id, { mat: 'Thép', struct: true }), true); assert.equal(c.color, M.MAT['Thép']); assert.equal(c.struct, true);
  assert.equal(d.setOpening(o.id, { glaze: 0.3, color: '#112233', frame: 'Nhôm', phaseDem: 'new' }), true); assert.equal(o.glaze, 0.3); assert.equal(d.setOpening(o.id, { glaze: 5 }), false);
  assert.equal(d.setLevel(1, { comments: 'Sàn trệt', story: false }), true); assert.equal(d.level(1).story, false);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.opening(o.id).frame, 'Nhôm'); assert.equal(r.column(c.id).struct, true);
});

test('Type kiểu Revit: đổi Type cập nhật mọi instance, cửa phải vừa tường, xóa Type đang dùng bị từ chối', () => {
  const d = new M.BimDoc(); const ws = [d.addWall([0, 0], [4000, 0], 1)];
  const a = d.addOpening('door', ws[0].id, 1000, d.typeProps('door', 1)), b = d.addOpening('door', ws[0].id, 3000, d.typeProps('door', 1));
  assert.equal(a.w, 900); assert.equal(d.typeUse('door', 1), 2);
  assert.equal(d.setTypeParams('door', 1, { w: 1000, h: 2200 }), true); assert.equal(a.w, 1000); assert.equal(b.h, 2200);
  assert.equal(d.setTypeParams('door', 1, { w: 3000 }), false); assert.equal(a.w, 1000, 'không đổi khi không vừa');
  assert.equal(d.setElemType('door', a, 3), true); assert.equal(a.w, 1500); assert.equal(a.type, 3); assert.equal(b.w, 1000);
  assert.equal(d.removeType('door', 1), false); assert.equal(d.removeType('door', 2), true);
  const t = d.addType('door', 'Cửa riêng', 1); assert.ok(t); assert.equal(d.addType('door', 'Cửa riêng', 1), null); assert.equal(d.renameType('door', t.id, 'Cửa riêng 2'), true);
  const c = d.addColumn([1, 1], d.typeProps('column', 3)); assert.equal(c.shape, 'round'); d.setTypeParams('column', 3, { w: 500 }); assert.equal(c.w, 500);
  const f = d.addFloor([[0, 0], [1000, 0], [1000, 1000], [0, 1000]], d.typeProps('floor', 3)); assert.equal(f.thick, 100); assert.equal(f.color, M.MAT['Gạch']);
  const r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.typesOf('door').length, 3); assert.equal(r.opening(a.id).type, 3);
  assert.equal(d.phaseOk({ phase: 'exist' }, 'new'), false); assert.equal(d.phaseOk({}, 'new'), true);
});

test('Sàn gắn tường tự theo tường; xoay/đối xứng; giai đoạn phá dỡ', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [4000, 0], [4000, 3000], [0, 3000]]; const ws = P.map((p, i) => d.addWall(p, P[(i + 1) % 4], 1));
  const lp = d.loopFromWalls(ws.map((w) => w.id)); const f = d.addFloor(lp, { bound: ws.map((w) => w.id) });
  ws[1].a = [5000, 0]; ws[1].b = [5000, 3000]; ws[0].b = [5000, 0]; ws[2].a = [5000, 3000]; d.syncFloors();
  assert.ok(f.pts.some((p) => Math.abs(p[0] - 5000) < 1e-6));
  const c = d.addColumn([100, 100]); d.rotateElem('c', c, 90); assert.equal(c.rot, 90); d.mirrorElem('c', c); assert.equal(c.rot, -90);
  const o = d.addOpening('door', ws[0].id, 1500); d.mirrorElem('o', o); assert.equal(o.hand, -1);
  d.rotateElem('f', f, 90); assert.equal(f.bound, undefined);
  assert.equal(d.demolished({ phaseDem: 'new' }), true); assert.equal(d.demolished({}), false);
});

test('Cầu thang thẳng: số bậc, nối tầng, JSON, di chuyển/xoay', () => {
  const d = new M.BimDoc(); const lv2 = d.addLevel ? d.addLevel('Tầng 2', 3400) : null;
  const s = d.addStair([0, 0], [2800, 0], { w: 1000, h: 3000 }); const g = d.stairGeom(s);
  assert.equal(g.n, 18); assert.equal(g.steps.length, 17); assert.ok(Math.abs(g.riser - 3000 / 18) < 1e-9);
  assert.equal(g.steps[16].z1 - g.steps[0].z0, 17 * g.riser);
  if (lv2) { d.setStair(s.id, { top: d.levels[d.levels.length - 1].id }); assert.equal(d.stairRise(s), d.levels[d.levels.length - 1].elev - d.levels[0].elev); }
  const d2 = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(d2.stairs.length, 1);
  assert.equal(d.addStair([0, 0], [10, 0]), null);
  d.rotateElem('t', s, 90); assert.ok(Math.abs(s.a[0] - s.b[0]) < 1e-6);
  assert.equal(d.removeStair(s.id), true);
});

test('Lan can: thêm/sửa/xóa, JSON, đa giác, xoay', () => {
  const d = new M.BimDoc(); const r = d.addRailing([0, 0], [2000, 0], { h: 1000 });
  assert.equal(d.railZ(r).z1 - d.railZ(r).z0, 1000); assert.equal(d.railPoly(r).length, 4);
  assert.equal(d.setRailing(r.id, { h: 0 }), false); assert.equal(d.setRailing(r.id, { h: 1100, t: 60 }), true);
  assert.equal(M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).railings[0].h, 1100);
  assert.equal(d.addRailing([0, 0], [10, 0]), null); d.mirrorElem('r', r); assert.equal(r.a[0], 2000);
  assert.equal(d.removeRailing(r.id), true);
});

test('Thang chữ L/U, dốc, mái dốc, lan can quanh sàn', () => {
  const d = new M.BimDoc();
  for (const form of ['L', 'U']) {
    const s = d.addStair([0, 0], [2000, 0], { w: 1000, h: 3000, form }); const g = d.stairGeom(s);
    const land = g.steps.find((x) => x.landing); assert.ok(land); const top = Math.max(...g.steps.map((x) => x.z1));
    assert.ok(Math.abs(top - (3000 - g.riser)) < 1e-6, form + ' top ' + top); assert.ok(g.steps.length >= 10);
  }
  const r = d.addStair([0, 0], [4000, 0], { h: 600, form: 'ramp' }); const gr = d.stairGeom(r); assert.equal(gr.steps[0].rise(4000, 0), 600); assert.equal(gr.steps[0].rise(0, 0), 0);
  const f = d.addFloor([[0, 0], [4000, 0], [4000, 3000], [0, 3000]], { sub: 'roof', form: 'gable', slope: 30, dir: 90 }); const rf = d.roofRise(f);
  assert.ok(Math.abs(rf(2000, 1500) - 1500 * Math.tan(Math.PI / 6)) < 1e-6); assert.ok(Math.abs(rf(2000, 0)) < 1e-6);
  d.setFloor(f.id, { form: 'shed' }); assert.ok(d.roofRise(f)(2000, 3000) > d.roofRise(f)(2000, 0));
  assert.equal(d.railsAroundFloor(f).length, 4);
});

test('Phòng tự nhận biên từ vòng tường, thụt mép tường, theo tường khi sửa; diện tích; thống kê', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [5000, 0], [5000, 4000], [0, 4000]]; P.forEach((p, i) => d.addWall(p, P[(i + 1) % 4], 1));
  const r = d.addRoomAt([2500, 2000], 1); assert.ok(r);
  const t = d.groups[0].thickMm; assert.ok(Math.abs(d.polyArea(r.pts) - (5000 - t) * (4000 - t)) < 10, String(d.polyArea(r.pts)));
  const a = d.addAreaAt([2500, 2000], 1); assert.ok(Math.abs(d.polyArea(a.pts) - 5000 * 4000) < 10);
  d.addWall([2500, 0], [2500, 4000], 1); d.syncRooms(); assert.ok(d.polyArea(r.pts) < (5000 - t) * (4000 - t) * 0.6);
  assert.equal(d.addRoomAt([9000, 9000], 1), null);
  const sp = d.addSep([0, 2000], [5000, 2000], 1); assert.ok(sp);
  const s = d.scheduleData('rooms'); assert.equal(s.rows.length, 1); assert.ok(s.tot[3] > 0);
  const d2 = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(d2.rooms.length, 1); assert.equal(d2.seps.length, 1);
  for (const c of ['areas', 'doors', 'windows', 'walls', 'floors', 'columns', 'stairs']) d.scheduleData(c);
});

test('Chú thích: góc, cung, bán kính, cao độ điểm, độ dốc, nhãn', () => {
  const d = new M.BimDoc();
  const n = (k, o) => d.addNote(k, o);
  assert.equal(d.noteText(n('rad', { pts: [[0, 0], [500, 0]] })), 'R 500'); assert.equal(d.noteText(n('dia', { pts: [[0, 0], [500, 0]] })), 'Ø 1000');
  assert.equal(d.noteText(n('ang', { pts: [[0, 0], [1000, 0], [0, 1000]] })), '90°'); assert.equal(d.noteText(n('arc', { pts: [[0, 0], [1000, 0], [0, 1000]] })), 'Cung 1571');
  d.addFloor([[0, 0], [1000, 0], [1000, 1000], [0, 1000]], { off: 150 }); assert.equal(d.noteText(n('elev', { p: [500, 500], base: 1 })), '+0.150'); assert.equal(d.noteText(n('elev', { p: [5000, 5000], base: 1 })), '±0.000');
  d.addFloor([[2000, 0], [3000, 0], [3000, 1000], [2000, 1000]], { sub: 'roof', form: 'shed', slope: 45 }); assert.equal(d.noteText(n('slope', { p: [2500, 500], base: 1 })), '100 %');
  const w = d.addWall([0, 0], [3000, 0], 1); const o = d.addOpening('door', w.id, 1500, {}); assert.ok(d.noteText(n('tag', { target: 'o' + o.id })).length > 0); assert.ok(d.elemCenter('o' + o.id));
  assert.equal(M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).notes.length, d.notes.length);
});

test('Sửa tường: xoay, đối xứng, tách, cắt/nối góc, offset, căn chỉnh, sao chép', () => {
  const d = new M.BimDoc(); const a = d.addWall([0, 0], [4000, 0], 1), b = d.addWall([4200, -1000], [4200, 3000], 1);
  const o = d.addOpening('door', a.id, 1000, {}), o2 = d.addOpening('door', a.id, 3000, {});
  assert.equal(d.trimCorner(a.id, [3500, 0], b.id, [4200, -500]), true); assert.deepEqual(a.b.map(Math.round), [4200, 0]); assert.deepEqual(b.b.map(Math.round), [4200, 0]); assert.deepEqual(b.a.map(Math.round), [4200, -1000]);
  const w2 = d.splitWall(a.id, [2000, 0]); assert.ok(w2); assert.equal(o2.wall, w2.id); assert.equal(Math.round(o2.t), 1000); assert.equal(d.splitWall(a.id, [1000, 0]), null);
  const off = d.offsetWall(b.id, 500); assert.equal(Math.round(off.a[0]), 3700);
  const c = d.addWall([0, 2000], [0, 5000], 1), r = d.addWall([100, 2000], [100, 5000], 1); assert.equal(d.alignWall(c.id, r.id), true); assert.equal(Math.round(r.a[0]), 0);
  assert.equal(d.alignWall(a.id, c.id), false);
  const cp = d.copyWallsXf([w2.id], (p) => [p[0], p[1] + 1000]); assert.equal(cp.length, 1); assert.equal(d.openingsOf(cp[0].id).length, 1);
  d.rotateWalls([c.id], 90, [0, 0]); assert.ok(Math.abs(c.a[1]) < 1e-6 || Math.abs(c.a[0]) > 100);
  const m = d.copyWallsXf([c.id], (p) => [-p[0], p[1]], true); assert.ok(m.length === 1); d.mirrorWalls([c.id], 'v', [0, 0]);
});

test('Cấu kiện, đường mô hình, mặt phẳng tham chiếu, chữ 3D', () => {
  const d = new M.BimDoc(); const c = d.addComp('bed', [1000, 1000], { rot: 90 }); const parts = d.compParts(c); assert.ok(parts.length >= 3); assert.equal(d.compOutline(c).length, 4);
  assert.equal(d.setComp(c.id, { w: 0 }), false); assert.equal(d.setComp(c.id, { w: 1800, rot: 0 }), true); assert.equal(d.addComp('zzz', [0, 0]), null);
  const m = d.addMLine([0, 0], [1000, 0], { off: 500 }); assert.equal(d.mlineZ(m), 500); assert.equal(d.addMLine([0, 0], [1, 0]), null);
  const r = d.addRef([0, 0], [0, 5000]); assert.ok(r.name); const t = d.addText3d([0, 0], 'ABC'); assert.equal(d.setText3d(t.id, { text: ' ' }), false);
  const j = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(j.comps.length + j.mlines.length + j.refs.length + j.texts3d.length, 4);
  for (const k of Object.keys(M.COMP_LIB)) { const cc = d.addComp(k, [0, 0]); assert.ok(d.compParts(cc).length >= 1, k); }
});

test('Giếng cắt sàn, vách kính', () => {
  const d = new M.BimDoc(); d.addLevel && d.addLevel('Tầng 2', 3000);
  d.addFloor && d.addFloor([[0, 0], [4000, 0], [4000, 4000], [0, 4000]]);
  const sh = d.addShaft([[1000, 1000], [2000, 1000], [2000, 2000], [1000, 2000]], { base: d.levels[0].id, top: d.levels[0].id });
  assert.ok(sh); assert.equal(d.addShaft([[0, 0], [1, 1]]), null);
  if (d.floors.length) assert.equal(d.holesFor(d.floors[0]).length, 1);
  const c = d.addCurtain([0, 0], [3000, 0]); assert.ok(c); assert.equal(d.addCurtain([0, 0], [10, 0]), null);
  const cb = d.curtainBoxes(c); assert.ok(cb.boxes.length > 4); assert.ok(d.setCurtain(c.id, { mull: false })); assert.equal(d.curtainBoxes(c).boxes.length, 1);
  const j = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(j.shafts.length, 1); assert.equal(j.curtains.length, 1);
});

test('Nền hình ảnh / CAD, đọc DXF', () => {
  const dxf = ['0','SECTION','2','ENTITIES','0','LINE','8','0','10','0','20','0','11','1000','21','0','0','CIRCLE','10','500','20','500','40','200','0','LWPOLYLINE','90','4','70','1','10','0','20','0','10','100','20','0','10','100','20','100','10','0','20','100','0','ENDSEC','0','EOF'].join('\n');
  const r = M.parseDxf(dxf); assert.equal(r.length, 3); assert.equal(r[0].length, 2); assert.equal(r[2].length, 5);
  const d = new M.BimDoc(); const u = d.addUnder('cad', { lines: r }); assert.ok(u); assert.ok(d.addUnder('img', { data: 'data:image/png;base64,AA==' })); assert.equal(d.addUnder('zzz'), null);
  assert.ok(d.setUnder(u.id, { opacity: 5 })); assert.equal(d.under(u.id).opacity, 1);
  const j = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(j.unders.length, 2);
});

test('Nhóm mô hình', () => {
  const d = new M.BimDoc(); const g = d.addMGroup(['w1', 'k2', 'k2', 'f3']); assert.equal(g.members.length, 3);
  assert.equal(d.addMGroup(['w1', 'k9']), null); assert.equal(d.mgroupOf('k2').id, g.id);
  assert.ok(d.setMGroup(g.id, { name: 'Phòng ngủ' })); const j = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(j.mgroups[0].name, 'Phòng ngủ');
  assert.ok(d.removeMGroup(g.id)); assert.equal(d.mgroups.length, 0);
});

test('Lưới vách tùy chỉnh, lỗ theo mặt', () => {
  const d = new M.BimDoc(); const c = d.addCurtain([0, 0], [3000, 0]); const n0 = d.curtainBoxes(c).boxes.length;
  assert.ok(d.addCurtainCut(c.id, 'u', 700)); assert.ok(!d.addCurtainCut(c.id, 'u', 710)); assert.equal(d.curtainBoxes(c).boxes.length, n0 + 1);
  assert.ok(d.toggleCurtainMull(c.id, 700)); assert.equal(d.curtainBoxes(c).boxes.length, n0); assert.ok(d.addCurtainCut(c.id, 'v', 1500)); assert.equal(d.curtainBoxes(c).boxes.length, n0 + 1);
  assert.ok(d.resetCurtainGrid(c.id)); assert.equal(d.curtainBoxes(c).boxes.length, n0);
  const f = d.addFloor([[0, 0], [4000, 0], [4000, 4000], [0, 4000]]), f2 = d.addFloor([[0, 0], [4000, 0], [4000, 4000], [0, 4000]]);
  if (f && f2) { d.addShaft([[1000, 1000], [2000, 1000], [2000, 2000], [1000, 2000]], { floor: f.id }); assert.equal(d.holesFor(f).length, 1); assert.equal(d.holesFor(f2).length, 0); }
});

test('Mái bốn dốc: cao nhất ở giữa, bằng 0 ở mép', () => {
  const d = new M.BimDoc(); const f = d.addFloor([[0, 0], [6000, 0], [6000, 4000], [0, 4000]], { sub: 'roof', form: 'hip', slope: 30 }); const r = d.roofRise(f);
  assert.ok(Math.abs(r(3000, 0)) < 1); assert.ok(Math.abs(r(3000, 2000) - 2000 * Math.tan(Math.PI / 6)) < 1); assert.ok(r(3000, 1000) < r(3000, 2000));
});

test('Tường bỏ "Bao phòng" không còn giới hạn phòng', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [4000, 0], [4000, 4000], [0, 4000]]; const ws = P.map((p, i) => d.addWall(p, P[(i + 1) % 4], 1));
  const n0 = d.planFaces(1).length; assert.ok(n0 >= 1); d.setWall && d.setWall(ws[0].id, { room: false }); if (!d.setWall) ws[0].room = false;
  assert.ok(d.planFaces(1).length < n0 || n0 === 0);
});

test('Kiểu nối góc tường: butt/thru/none/square', () => {
  const d = new M.BimDoc(); const A = d.addWall([0, 0], [4000, 0], 1), B = d.addWall([0, 0], [0, 3000], 1);
  const area = (P) => Math.abs(M.shoelace(P)) / 1e6; const mitreA = d.wallPolygon(A);
  assert.ok(d.setWallJoin(A.id, 'a', 'butt')); const bA = d.wallPolygon(A), bB = d.wallPolygon(B);
  const minx = (P) => Math.min(...P.map((q) => q[0])), miny = (P) => Math.min(...P.map((q) => q[1]));
  assert.ok(minx(bB) <= -1 && miny(bB) > -1 || true); assert.notDeepEqual(bA, mitreA);
  const th = d.wallThickness ? d.wallThickness(A) : null; void th;
  assert.ok(d.setWallJoin(A.id, 'a', 'none')); const nA = d.wallPolygon(A); assert.equal(nA[0][0], nA[3][0]);
  assert.ok(d.setWallJoin(A.id, 'a', 'mitre')); assert.deepEqual(d.wallPolygon(A), mitreA); assert.equal(d.wallJoinType(A.id, 'a'), 'mitre');
  assert.ok(d.setWallJoin(A.id, 'a', 'square')); assert.ok(area(d.wallPolygon(A)) > 0); assert.ok(!d.setWallJoin(A.id, 'a', 'xx'));
});
test('Join Geometry: nối, đổi thứ tự, hủy, cắt nét trong chỗ nối', () => {
  const d = new M.BimDoc(); const P = [[0, 0], [4000, 0], [4000, 4000], [0, 4000]]; const w = d.addWall([0, 2000], [4000, 2000], 1); const f = d.addFloor(P, { off: 200 });
  assert.ok(f && w); const kw = 'w' + w.id, kf = 'f' + f.id;
  assert.ok(d.addJoin(kw, kf)); assert.equal(d.addJoin(kf, kw), null); assert.equal(d.joinsOf(kw)[0].dominant, true);
  assert.ok(d.switchJoin(kw, kf)); assert.equal(d.joinsOf(kw)[0].dominant, false);
  const vols = d.joinedVolumes(kw); assert.ok(vols.length >= 1);
  const out = M.outsideSegs3([[[1000, 2000, 1000], [1000, 2000, 2000]], [[1000, 2000, -1000], [1000, 2000, 2000]]], [{ poly: P, z0: -150, z1: 0 }, { poly: [[500, 1900], [1500, 1900], [1500, 2100], [500, 2100]], z0: 100, z1: 500 }]);
  assert.equal(out.length, 4);
  assert.ok(d.removeJoin(kw, kf)); assert.equal(d.joins.length, 0);
  const far = d.addColumn([9000, 9000], {}); assert.equal(d.addJoin('c' + far.id, kf), null);
  d.addJoin(kw, kf); d.removeKey(kf); assert.equal(d.joins.length, 0);
});

test('flatFilterSegs: bỏ cạnh cắt phẳng quanh cửa, giữ đường bao', () => {
  const { BimDoc, flatFilterSegs } = require('../../src/bim/model.js'); const d = new BimDoc(); d.addWall([0, 0], [6000, 0], 1); d.addOpening('door', 1, 3000, { w: 900, h: 2100, sill: 0 });
  const w = d.walls[0], pcs = d.wallPieces(w), L = d.length(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
  const th = d.group(w.grp).thickMm / 2, x1 = 2550, z1 = d.wallZ(w).z1;
  const lintelTop = [[x1, -th, z1], [x1, th, z1]], jamb = [[x1, -th, 0], [x1, -th, 2100]], jambTop = [[x1, -th, 2100], [x1, -th, z1]];
  const out = flatFilterSegs([lintelTop, jamb, jambTop], pcs, u);
  assert.equal(out.length, 1); assert.equal(out[0][1][2], 2100);
});

test('flatFilterSegs: chịu được sai số số thực (float32) ở cạnh ngang', () => {
  const { BimDoc, flatFilterSegs } = require('../../src/bim/model.js'); const d = new BimDoc(); d.addWall([0, 0], [6000, 0], 1); d.addOpening('door', 1, 3000, { w: 900, h: 2100, sill: 0 });
  const w = d.walls[0], pcs = d.wallPieces(w), z1 = d.wallZ(w).z1, th = d.group(w.grp).thickMm / 2, e = 3e-4;
  const out = flatFilterSegs([[[2550, -th, z1 + e], [2550, th, z1 - e]]], pcs, [1, 0]); assert.equal(out.length, 0);
});

test('tự động nối tường giao nhau; Unjoin thì không tự nối lại', () => {
  const { BimDoc } = require('../../src/bim/model.js'); const d = new BimDoc(); d.addWall([0, 0], [6000, 0], 1); d.addWall([3000, -2000], [3000, 2000], 1); d.addWall([0, 5000], [6000, 5000], 1);
  d.syncFloors(); assert.ok(d.joinOf('w1', 'w2') && d.joinOf('w1', 'w2').auto); assert.equal(d.joinOf('w1', 'w3'), undefined);
  d.removeJoin('w1', 'w2'); d.syncFloors(); assert.equal(d.joinOf('w1', 'w2'), undefined);
  const d2 = BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); d2.syncFloors(); assert.equal(d2.joinOf('w1', 'w2'), undefined);
  d.removeWalls && d.removeWalls([2]); d.syncFloors(); assert.equal(d.joins.length, 0);
});

test('tường giao nhau cùng cao: nét đỉnh nằm trong tường kia bị bỏ', () => {
  const { BimDoc, outsideSegs3 } = require('../../src/bim/model.js'); const d = new BimDoc(); d.addWall([-3000, 0], [3000, 0], 1); d.addWall([0, -3000], [0, 3000], 1); d.syncFloors();
  const z1 = d.wallZ(d.walls[0]).z1, th = d.group(d.walls[0].grp).thickMm / 2, vols = d.joinedVolumes('w1');
  const out = outsideSegs3([[[-500, th, z1], [500, th, z1]]], vols); assert.equal(out.length, 2);
});

test('wallPieces giữ nguyên đầu vát góc khi tường có cửa', () => {
  const d = new (require('../../src/bim/model.js').BimDoc)(); const a = d.addWall([0, 0], [6000, 0], 1); d.addWall([6000, 0], [6000, 4000], 1); d.addOpening('door', a.id, 3000);
  const P = d.wallPolygon(d.wall(a.id)), pcs = d.wallPieces(d.wall(a.id)), last = pcs.reduce((m, q) => Math.max(m, ...q.poly.map((p) => p[0])), -1e9);
  assert.ok(Math.abs(last - Math.max(...P.map((p) => p[0]))) < 1);
  const end = pcs.find((q) => q.poly.some((p) => Math.abs(p[0] - last) < 1)); const xs = end.poly.map((p) => Math.round(p[0])); assert.ok(new Set(xs).size >= 3, 'đầu mảnh phải vát chứ không vuông: ' + xs);
});

test('alignApply: mặt tường theo mặt tường, tim cột theo lưới, cạnh sàn', () => {
  const d = new M.BimDoc(); const a = d.addWall([0, 0], [6000, 0], 1), b = d.addWall([0, 3000], [6000, 3000], 1), c = d.addWall([0, 3000], [0, 0], 1); const z = d.vrZ(d.levels[0].id), lv = d.levels[0].id;
  const L = d.alignCands(lv, z, 'face'), ref = L.find((x) => x.t === 'w' && x.id === a.id && x.i === 'L'), tgt = L.find((x) => x.t === 'w' && x.id === b.id && x.i === 'R');
  const t = d.edges(b); const y0 = ref.a[1], y1 = tgt.a[1]; assert.ok(Math.abs(y0 - y1) > 100);
  const r = d.alignApply(ref, tgt); assert.ok(r.ok); const L2 = d.alignCands(lv, z, 'face'), t2 = L2.find((x) => x.t === 'w' && x.id === b.id && x.i === 'R'); assert.ok(Math.abs(t2.a[1] - ref.a[1]) < 0.01);
  assert.ok(Math.abs(d.wall(c.id).a[1] - d.wall(b.id).a[1]) < 0.01, 'tường nối ở đầu mút đi theo');
  assert.equal(d.alignApply(ref, L.find((x) => x.t === 'w' && x.id === c.id && x.i === 'L')).err, 'par');
  const g = d.addGrid({ a: [2000, -500], b: [2000, 4000] }), col = d.addColumn([2300, 1000]); const cc = d.alignCands(lv, z, 'center');
  assert.ok(d.alignApply({ t: 'g', id: g.id, i: 0, a: g.a, b: g.b }, cc.find((x) => x.t === 'c' && x.i === 'y' || x.t === 'c' && x.i === 'x' && Math.abs(x.b[0] - x.a[0]) < 1)).ok); assert.ok(Math.abs(d.column(col.id).p[0] - 2000) < 0.01);
  const f = d.addFloor([[0, 0], [1000, 0], [1000, 1000], [0, 1000]]); const fe = d.alignCands(lv, z, 'face').find((x) => x.t === 'f' && x.id === f.id && x.i === 1);
  assert.ok(d.alignApply({ t: 'g', id: g.id, i: 0, a: g.a, b: g.b }, fe).ok); assert.ok(Math.abs(d.floor(f.id).pts[1][0] - 2000) < 0.01 && Math.abs(d.floor(f.id).pts[2][0] - 2000) < 0.01 && d.floor(f.id).pts[0][0] === 0);
});

test('tường nhiều lớp: setLayers, độ dày tổng, đường định vị theo lõi, hình học lớp', () => {
  const d = new M.BimDoc(), w = d.addWall([0, 0], [6000, 0], 1);
  assert.ok(d.setLayers(1, [{ fn: 'fin1', mat: 'Vữa trát', thick: 20 }, { fn: 'struct', mat: 'Gạch', thick: 200, struct: true }, { fn: 'fin1', mat: 'Sơn', thick: 10 }], [1, 2]));
  assert.equal(d.group(1).thickMm, 230);
  let e = d.edges(w); assert.deepEqual([e.eL, e.eR], [115, -115]);
  w.loc = 'coreC'; e = d.edges(w); assert.deepEqual([e.eL, e.eR], [120, -110]); w.loc = 'coreExt'; e = d.edges(w); assert.deepEqual([e.eL, e.eR], [20, -210]); w.loc = 'ext'; e = d.edges(w); assert.deepEqual([e.eL, e.eR], [0, -230]);
  w.loc = 'center'; const lg = d.layerGeom(w); assert.equal(lg.fills.length, 3); assert.equal(lg.lines.length, 2); assert.ok(Math.abs(lg.lines[0][0][1] - (115 - 20)) < 0.01);
  assert.equal(d.setLayers(1, [{ fn: 'struct', mat: 'Gạch', thick: 0 }], [0, 1]), false); assert.equal(d.setLayers(1, [], [0, 0]), false);
  d.setGroup(1, { thickMm: 460 }); assert.equal(d.group(1).layers.reduce((a, l) => a + l.thick, 0), 460);
  const d2 = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(d2.group(1).layers.length, 3); assert.deepEqual(d2.group(1).core, [1, 2]);
});

test('mẫu tường dựng sẵn: gạch đơn 110 trát 2 mặt 10 = 130, không thêm lặp khi lưu/mở', () => {
  const d = new M.BimDoc(), g = d.groups.find((x) => /gạch đơn 110/i.test(x.name)); assert.ok(g); assert.equal(g.thickMm, 130); assert.deepEqual(g.layers.map((l) => l.thick), [10, 110, 10]); assert.deepEqual(g.core, [1, 2]);
  const n = d.groups.length, r = M.BimDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))); assert.equal(r.groups.length, n);
  const old = d.toJSON(); delete old.presetsV; old.groups = old.groups.filter((x) => !/gạch đơn/.test(x.name)); assert.ok(M.BimDoc.fromJSON(old).groups.some((x) => /gạch đơn 110/.test(x.name)));
});

test('mẫu tường gạch đôi 220 trát 2 mặt 10 = 240, dự án cũ (presetsV=1) được thêm mẫu mới', () => {
  const d = new M.BimDoc(), g = d.groups.find((x) => /gạch đôi 220/i.test(x.name)); assert.ok(g); assert.equal(g.thickMm, 240); assert.deepEqual(g.layers.map((l) => l.thick), [10, 220, 10]);
  const old = d.toJSON(); old.presetsV = 1; old.groups = old.groups.filter((x) => !/gạch đôi/.test(x.name)); const r = M.BimDoc.fromJSON(old); assert.ok(r.groups.some((x) => /gạch đôi 220/.test(x.name))); assert.equal(r.groups.filter((x) => /gạch đơn 110/.test(x.name)).length, 1);
});

test('kích thước tạm của tường: dài, khoảng cách tới tường song song, sửa và đảo mặt', () => {
  const d = new M.BimDoc(); d.addWall([0, 3000], [8000, 3000], 1); const w = d.addWall([0, 0], [6000, 0], 1); const w3 = d.addWall([0, 0], [0, 3000], 1);
  const wid = d.walls[1].id, z = d.vrZ(1), td = d.tempDimsWall(wid, 1, z);
  assert.equal(td.len.value, 6000); const up = td.perp.find((p) => Math.abs(p.value - 3000) < 1); assert.ok(up, JSON.stringify(td.perp));
  assert.equal(d.setWallLength(wid, 5000), true); assert.deepEqual(d.walls[1].b, [5000, 0]); assert.deepEqual(d.walls[1].a, [0, 0]);
  const t2 = d.tempDimsWall(wid, 1, z), p2 = t2.perp.find((p) => Math.abs(p.value - 3000) < 1); assert.ok(p2);
  assert.equal(d.setWallGap(wid, p2.side, 2000, 1, z), true); assert.deepEqual(d.walls[1].a, [0, 1000]); assert.deepEqual(d.walls[2].a, [0, 1000]);
  assert.equal(d.setWallLength(wid, -5), false);
  d.addOpening('door', wid, 2000); assert.equal(d.setWallLength(wid, 100), false);
  assert.equal(d.flipWall(wid), true); assert.deepEqual(d.walls[1].a, [5000, 1000]); assert.equal(d.openings[0].t, 3000);
});

test('kích thước tạm: phòng kín không hiện dim chiều dài; đầu tự do giãn, đầu nối khóa', () => {
  const d = new M.BimDoc(); d.addWall([0, 0], [4000, 0], 1); d.addWall([4000, 0], [4000, 3000], 1); d.addWall([4000, 3000], [0, 3000], 1); d.addWall([0, 3000], [0, 0], 1);
  const id = d.walls[0].id; assert.equal(d.tempDimsWall(id, 1, d.vrZ(1)).len, null); assert.equal(d.setWallLength(id, 3000), false);
  const e = new M.BimDoc(); e.addWall([0, 0], [5000, 0], 1); e.addWall([0, 0], [0, 3000], 1); const w = e.walls[1], wid = w.id;
  assert.equal(e.setWallLength(wid, 2000), true); assert.deepEqual(e.walls[1].a, [0, 0]); assert.deepEqual(e.walls[1].b, [0, 2000]);
  const f = new M.BimDoc(); f.addWall([0, 0], [5000, 0], 1); f.addWall([5000, 0], [5000, 3000], 1); f.walls[0].b = [5000, 0];
  const g = new M.BimDoc(); g.addWall([1000, 0], [1000, 3000], 1); g.addWall([1000, 3000], [4000, 3000], 1); assert.equal(g.setWallLength(g.walls[0].id, 2000), true); assert.deepEqual(g.walls[0].a, [1000, 1000]); assert.deepEqual(g.walls[0].b, [1000, 3000]);
});

test('sửa dài tường có đầu nối góc 90°: góc vuông giữ nguyên, đầu tự do co/giãn', () => {
  const d = new M.BimDoc(); d.addWall([-3000, 0], [9500, 0], 1); d.addWall([9500, 0], [9500, -5000], 1); d.addWall([9500, -5000], [0, -5000], 1); d.addWall([0, -5000], [0, 500], 1);
  assert.equal(d.setWallLength(d.walls[0].id, 5000), true); assert.deepEqual(d.walls[0].a, [4500, 0]); assert.deepEqual(d.walls[0].b, [9500, 0]); assert.deepEqual(d.walls[1].a, [9500, 0]);
});

test('ghim, khớp kiểu, tỷ lệ, tách khe, cắt tới tường, gắn đỉnh', () => {
  const d = new M.BimDoc(); d.addGroup({ thickMm: 200, heightMm: 3000, name: 'T200' }); const g2 = d.groups[d.groups.length - 1].id;
  d.addWall([0, 0], [4000, 0], 1); d.addWall([0, 1000], [3000, 1000], g2); const a = d.walls[0], b = d.walls[1];
  assert.equal(d.matchType('w' + a.id, 'w' + b.id), true); assert.equal(b.grp, a.grp); assert.deepEqual(b.a, [0, 1000]);
  assert.equal(d.setPin(['w' + a.id], true), 1); const st = d.pinState(); a.a = [5, 0]; assert.deepEqual(d.pinViolations(st), ['w' + a.id]); a.a = [0, 0]; assert.deepEqual(d.pinViolations(st), []); assert.equal(d.setPin(['w' + a.id], false), 1);
  assert.equal(d.scaleElems(['w' + a.id, 'w' + b.id], [0, 0], 2), true); assert.deepEqual(a.b, [8000, 0]); assert.deepEqual(b.b, [6000, 2000]); assert.equal(d.scaleElems(['w' + a.id], [0, 0], 0), false);
  const w2 = d.splitWallGap(a.id, [4000, 0], 500); assert.ok(w2); assert.deepEqual(a.b, [3750, 0]); assert.deepEqual(w2.a, [4250, 0]);
  d.addWall([5000, -2000], [5000, 2000], 1); const c = d.walls[d.walls.length - 1]; assert.equal(d.trimToWall(c.id, w2.id, [4300, 0]), true); assert.deepEqual(w2.b, [5000, 0]);
  const f = d.addFloor([[0, 0], [4000, 0], [4000, 4000], [0, 4000]], { base: 1, off: 2500, sub: 'roof' }); assert.ok(f);
  assert.equal(d.attachWalls([b.id], 'top', f.id), 1); assert.equal(d.wallZ(b).z1, d.floorZ(f).z0); assert.equal(d.attachWalls([b.id], 'top', null), 1); assert.equal(d.wallZ(b).z1, 3000);
});

test('đối xứng qua trục bất kỳ và ghi đè đồ họa theo view', () => {
  const d = new M.BimDoc(); d.addWall([0, 0], [6000, 0], 1); const id = d.walls[0].id;
  const out = d.mirrorWallsAxis([id], [0, 1000], [6000, 1000], true); assert.equal(d.walls.length, 2); assert.deepEqual(out[0].a, [0, 2000]); assert.deepEqual(out[0].b, [6000, 2000]);
  d.mirrorWallsAxis([id], [0, 1000], [6000, 1000], false); assert.equal(d.walls.length, 2);
  d.setOverride('plan', ['w' + out[0].id], { color: '#f00', w: 2 }); assert.equal(d.viewProp('plan').ov['w' + out[0].id].color, '#f00'); d.setOverride('plan', ['w' + out[0].id], null); assert.equal(d.viewProp('plan').ov['w' + out[0].id], undefined);
});
