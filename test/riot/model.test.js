const test = require('node:test');
const { assert, near } = require('./helpers');
const M = require('../../src/riot/model.js');
const S = require('../../src/riot/shapes.js');
const sq = (x, y, s) => { const p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]]; return S.path(p.map((q, i) => S.seg(q, p[(i + 1) % 4])), true); };
const line = (n) => S.path([S.seg([0, 0], [n, 0])], false);

test('tỉ lệ theo từng trang', () => {
  const d = new M.RiotDoc();
  assert.equal(d.getCal(1), null);
  d.setCal(1, { mmPerUnit: 10 }); d.setCal(2, { mmPerUnit: 20 });
  assert.equal(d.getCal(2).mmPerUnit, 20);
});
test('sao chép tỉ lệ sang các trang khác', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 }); d.copyCalToAll(3);
  assert.deepEqual([1, 2, 3].map((p) => d.getCal(p).mmPerUnit), [10, 10, 10]);
});
test('thêm, tìm, xóa mục có id duy nhất', () => {
  const d = new M.RiotDoc();
  const a = d.addItem(1, { type: 'measure', kind: 'length', group: 'Tường', path: line(5) });
  const b = d.addItem(1, { type: 'markup', tool: 'rect', rect: [0, 0, 5, 5] });
  assert.notEqual(a.id, b.id);
  assert.equal(d.findItem(a.id).page, 1);
  d.removeItem(a.id);
  assert.equal(d.findItem(a.id), null);
  assert.equal(d.items(1).length, 1);
});
test('thống kê theo nhóm qua nhiều trang, báo trang chưa chỉnh tỉ lệ', () => {
  const d = new M.RiotDoc();
  d.setCal(1, { mmPerUnit: 10 }); d.setCal(2, { mmPerUnit: 20 });
  d.addItem(1, { type: 'measure', kind: 'length', group: 'Tường', path: line(100) });
  d.addItem(2, { type: 'measure', kind: 'length', group: 'Tường', path: line(100) });
  d.addItem(3, { type: 'measure', kind: 'length', group: 'Tường', path: line(100) });
  const r = d.groupSummary();
  near(r.groups['Tường'].lengthMm, 1000 + 2000);
  assert.deepEqual(r.uncalibratedPages, [3]);
});
test('zone lưu theo trang và có bảng thống kê', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  const z1 = d.addZone(1, sq(0, 0, 3)); const z2 = d.addZone(1, sq(10, 0, 2));
  assert.deepEqual([z1.name, z2.name], ['Zone 1', 'Zone 2']);
  const t = d.zoneTable();
  near(t.total, 13); assert.equal(t.rows.length, 2); assert.deepEqual(t.uncalibratedZones, []);
});
test('zone ở trang chưa chỉnh tỉ lệ được báo riêng', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  d.addZone(1, sq(0, 0, 3)); d.addZone(2, sq(0, 0, 3));
  const t = d.zoneTable(); near(t.total, 9); assert.deepEqual(t.uncalibratedZones, ['Zone 2']);
});
test('khứ hồi JSON giữ nguyên mục, tỉ lệ, zone, màu, bộ đếm tên', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  d.addItem(1, { type: 'measure', kind: 'area', group: 'Sàn', path: sq(0, 0, 2) });
  const z = d.addZone(1, sq(5, 5, 1)); d.removeZone(z.id); d.addZone(1, sq(8, 8, 1));
  d.table[1] = { page: 1, x: 10, y: 20 };
  const back = M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.deepEqual(back.toJSON(), d.toJSON());
  assert.equal(back.addZone(1, sq(1, 1, 1)).name, 'Zone 3');
  assert.equal(back.zones.zones.length, 2);
});
test('fromJSON từ dữ liệu hỏng trả tài liệu rỗng thay vì ném lỗi', () => {
  assert.equal(M.RiotDoc.fromJSON(null).items(1).length, 0);
  assert.equal(M.RiotDoc.fromJSON({ version: 99 }).items(1).length, 0);
});
test('xóa zone giải phóng màu cho zone sau nhưng không dùng lại tên', () => {
  const d = new M.RiotDoc(); const a = d.addZone(1, sq(0, 0, 1)); d.removeZone(a.id);
  const b = d.addZone(1, sq(0, 0, 1)); assert.equal(b.name, 'Zone 2');
});

test('nhóm đo: lưu tên + màu, đặt lại màu thay vì nhân đôi, khứ hồi JSON', () => {
  const d = new M.RiotDoc();
  d.setGroup('Tường', '#185FA5'); d.setGroup('Sàn', '#0F6E56'); d.setGroup('Tường', '#AA0000');
  assert.deepEqual(d.groups, [{ name: 'Tường', color: '#AA0000' }, { name: 'Sàn', color: '#0F6E56' }]);
  assert.deepEqual(M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).groups, d.groups);
});

test('bảng thống kê điểm: cộng số điểm theo nhóm qua mọi trang, bỏ qua mục không phải điểm', () => {
  const d = new M.RiotDoc(); d.setGroup('Ổ cắm', '#e5383b'); d.setGroup('Đèn', '#1f6fff'); d.setGroup('Chưa dùng', '#00aa00');
  d.addItem(1, { type: 'measure', kind: 'count', group: 'Ổ cắm', color: '#e5383b', pos: [1, 1], count: 1 });
  d.addItem(1, { type: 'measure', kind: 'count', group: 'Ổ cắm', color: '#e5383b', pos: [2, 2], count: 1 });
  d.addItem(2, { type: 'measure', kind: 'count', group: 'Ổ cắm', color: '#e5383b', pos: [3, 3], count: 1 });
  d.addItem(2, { type: 'measure', kind: 'count', group: 'Đèn', color: '#1f6fff', pos: [4, 4], count: 1 });
  d.addItem(1, { type: 'measure', kind: 'length', group: 'Đèn', color: '#1f6fff', path: line(100) });
  const t = d.pointTable();
  assert.deepEqual(t.rows.map((r) => [r.name, r.count, r.color]), [['Ổ cắm', 3, '#e5383b'], ['Đèn', 1, '#1f6fff']]);
  assert.equal(t.total, 4);
});
test('gán nhóm / đổi màu cho nhiều điểm cùng lúc', () => {
  const d = new M.RiotDoc(); d.setGroup('A', '#111111');
  const a = d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [1, 1], count: 1 }), b = d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [2, 2], count: 1 });
  d.setItemsGroup([a.id, b.id], 'Quạt', '#22aa22');
  assert.ok(d.groups.some((g) => g.name === 'Quạt' && g.color === '#22aa22')); assert.equal(d.findItem(a.id).group, 'Quạt'); assert.equal(d.findItem(b.id).color, '#22aa22');
  d.setItemsColor([a.id], '#abcdef'); assert.equal(d.findItem(a.id).color, '#abcdef'); assert.equal(d.findItem(b.id).color, '#22aa22');
  assert.equal(d.pointTable().rows[0].color, '#22aa22', 'màu dòng bảng lấy theo màu nhóm');
});
test('vị trí bảng điểm được lưu và đọc lại', () => {
  const d = new M.RiotDoc(); d.ptable[2] = { page: 2, x: 30, y: 400 };
  assert.deepEqual(M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))).ptable, { 2: { page: 2, x: 30, y: 400 } });
  assert.deepEqual(M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(new M.RiotDoc().toJSON()))).ptable, {});
});

test('đường line: tự đặt tên Line 1, 2… không dùng lại; bảng thống kê chiều dài theo tỉ lệ trang; lưu/đọc giữ nguyên', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 });
  const a = d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#e6194b', path: line(100) });
  const b = d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#3cb44b', path: line(50) });
  assert.equal(a.name, 'Line 1'); assert.equal(b.name, 'Line 2');
  d.removeItem(a.id); const c = d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#4363d8', path: line(10) }); assert.equal(c.name, 'Line 3', 'tên không bao giờ dùng lại');
  const t = d.lineTable(); assert.deepEqual(t.rows.map((r) => r.name), ['Line 2', 'Line 3']); near(t.rows[0].mm, 500); near(t.totalMm, 600);
  d.addItem(2, { type: 'measure', kind: 'length', group: 'G', color: '#000', path: line(5) }); assert.deepEqual(d.lineTable().uncalibratedLines, ['Line 4'], 'trang chưa có tỉ lệ thì bỏ qua và báo');
  d.ltable[1] = { page: 1, x: 5, y: 6 }; const r = M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.deepEqual(r.ltable, { 1: { page: 1, x: 5, y: 6 } }); assert.equal(r.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#000', path: line(1) }).name, 'Line 5');
});

test('đổi tên nhóm đo và đường line: cập nhật mọi đối tượng, chặn tên trống/trùng', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1 }); d.setGroup('A', '#111111'); d.setGroup('B', '#222222');
  const p = d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [1, 1], count: 1 });
  const l1 = d.addItem(1, { type: 'measure', kind: 'length', group: 'A', color: '#111111', path: line(5) }), l2 = d.addItem(1, { type: 'measure', kind: 'length', group: 'B', color: '#222222', path: line(5) });
  assert.equal(d.renameGroup('A', 'Điện'), null); assert.ok(d.groups.some((g) => g.name === 'Điện') && !d.groups.some((g) => g.name === 'A'));
  assert.equal(p.group, 'Điện'); assert.equal(l1.group, 'Điện'); assert.equal(d.pointTable().rows[0].name, 'Điện');
  assert.ok(d.renameGroup('B', 'Điện')); assert.ok(d.renameGroup('B', '  ')); assert.ok(d.renameGroup('X', 'Y'));
  assert.equal(d.renameLine(l1.id, 'Dây chính'), null); assert.equal(l1.name, 'Dây chính'); assert.equal(d.renameLine(l2.id, 'Dây chính'), null, 'cho phép trùng tên'); const bn = d.lineTable().byName; assert.equal(bn.length, 1, 'bảng gộp theo tên'); assert.equal(bn[0].count, 2); near(bn[0].mm, 10); d.renameLine(l2.id, 'Khác'); assert.ok(d.renameLine(l2.id, ''));
  assert.equal(d.renameLine(l1.id, 'Dây chính'), null); assert.equal(d.lineTable().rows[0].name, 'Dây chính');
});

test('đổi màu nhóm: mọi điểm và đường line trong nhóm đổi theo', () => {
  const d = new M.RiotDoc(); d.setGroup('A', '#111111'); d.setGroup('B', '#222222');
  const l = d.addItem(1, { type: 'measure', kind: 'length', group: 'A', color: '#111111', path: line(5) }), p = d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [1, 1], count: 1 }), o = d.addItem(1, { type: 'measure', kind: 'length', group: 'B', color: '#222222', path: line(5) });
  d.setGroup('A', '#ff0000'); assert.equal(l.color, '#ff0000'); assert.equal(p.color, '#ff0000'); assert.equal(o.color, '#222222');
});

test('điểm: đặt tên riêng, thống kê gộp theo tên (chưa đặt tên thì theo nhóm), đổi tên hàng loạt', () => {
  const d = new M.RiotDoc(); d.setGroup('G', '#111111');
  const mk = (x) => d.addItem(1, { type: 'measure', kind: 'count', group: 'G', color: '#111111', pos: [x, x], count: 1 });
  const a = mk(1), b = mk(2), c = mk(3);
  assert.deepEqual(d.pointTable().rows.map((r) => [r.name, r.count]), [['G', 3]]);
  assert.equal(d.setItemsName([a.id, b.id], 'Ổ cắm'), null); assert.ok(d.setItemsName([a.id], '  '));
  assert.deepEqual(d.pointTable().rows.map((r) => [r.name, r.count]).sort(), [['G', 1], ['Ổ cắm', 2]]); assert.equal(d.pointTable().total, 3);
  assert.equal(d.renamePoints('Ổ cắm', 'Đèn'), null); assert.equal(a.name, 'Đèn'); assert.equal(d.renamePoints('G', 'Quạt'), null); assert.equal(c.name, 'Quạt');
});

test('bảng thống kê tách theo nhóm: tiêu đề nhóm + tổng nhóm, các dòng con gộp theo tên', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 }); d.setGroup('A', '#111111'); d.setGroup('B', '#222222');
  const L = (g, n, len) => d.addItem(1, { type: 'measure', kind: 'length', group: g, color: d.groups.find((x) => x.name === g).color, name: n, path: line(len) });
  L('A', '1.5mm', 10); L('A', '1.5mm', 20); L('A', '2.5mm', 5); L('B', '1.5mm', 7);
  const f = d.lineTable().flat; assert.deepEqual(f.map((r) => [r.header, r.name]), [[true, 'A'], [false, '1.5mm'], [false, '2.5mm'], [true, 'B'], [false, '1.5mm']]);
  near(f[0].mm, 350); near(f[1].mm, 300); near(f[3].mm, 70);
  d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [1, 1], count: 1 }); d.addItem(1, { type: 'measure', kind: 'count', group: 'A', color: '#111111', pos: [2, 2], count: 1, name: 'Ổ cắm' }); d.addItem(1, { type: 'measure', kind: 'count', group: 'B', color: '#222222', pos: [3, 3], count: 1 });
  assert.deepEqual(d.pointTable().flat.map((r) => [r.header, r.name, r.count]), [[true, 'A', 2], [false, 'Ổ cắm', 1], [false, '(chưa đặt tên)', 1], [true, 'B', 1]]);
});
test('điểm của zone: đánh số từ điểm đầu theo thứ tự vẽ, lỗ đánh số tiếp; có bảng cạnh dài', () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  const z = d.addZone(1, sq(0, 0, 4), [sq(1, 1, 2)]);
  const P = d.zonePoints(z);
  assert.deepEqual(P.points.map((p) => p.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(P.points[0].p, [0, 0]); assert.deepEqual(P.points[4].p, [1, 1]);
  assert.deepEqual(P.edges.map((e) => e.label), ['1–2', '2–3', '3–4', '4–1', '5–6', '6–7', '7–8', '8–5']);
  near(P.edges[0].len, 4); near(P.edges[4].len, 2);
  const t = d.zoneTable(); assert.equal(t.rows[0].edges.length, 8); near(t.rows[0].edges[0].m, 4); near(t.rows[0].edges[7].m, 2);
  const f = M.zoneFlat(t, (v) => 'A' + v, (v) => 'L' + v);
  assert.deepEqual(f.map((r) => r.name).slice(0, 3), ['Zone 1', '  Điểm 1–2', '  Điểm 2–3']); assert.equal(f.length, 9); assert.equal(f[1].value, 'L4');
});
test('zone hình tròn không có điểm đánh số', () => {
  const d = new M.RiotDoc(); const z = d.addZone(1, S.circlePath([0, 0], 2));
  assert.equal(d.zonePoints(z).points.length, 0);
});

test('wallTable: dài × cao theo nhóm tường', () => {
  const { RiotDoc } = require('../../src/riot/model');
  const d = new RiotDoc(); d.cals[1] = { mmPerUnit: 1 };
  const g = d.addWallGroup({ name: 'T220', thickMm: 220, heightMm: 3000 });
  d.addItem(1, { type: 'measure', kind: 'wall', wall: g.id, path: { segments: [{ type: 'line', a: [0, 0], b: [4000, 0] }] } });
  const t = d.wallTable();
  const assert = require('assert');
  assert.ok(Math.abs(t.groups[0].lengthMm - 4000) < 1e-6);
  assert.ok(Math.abs(t.groups[0].areaM2 - 12) < 1e-6);
  d.setWallGroup(g.id, { heightMm: 2000 });
  assert.ok(Math.abs(d.wallTable().totalAreaM2 - 8) < 1e-6);
  assert.equal(d.removeWallGroup(g.id), false);
  const back = RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.equal(back.wallGroups.length, 1);
});

test('lỗ mở tường: cửa đi/cửa sổ trừ khỏi diện tích tường', () => {
  const { RiotDoc } = require('../../src/riot/model');
  const assert = require('assert');
  const d = new RiotDoc(); d.cals[1] = { mmPerUnit: 1 };
  const g = d.addWallGroup({ name: 'T220', thickMm: 220, heightMm: 3000 });
  d.addItem(1, { type: 'measure', kind: 'wall', wall: g.id, path: { segments: [{ type: 'seg', a: [0, 0], b: [10000, 0] }] } });
  const o1 = d.addItem(1, { type: 'measure', kind: 'opening', otype: 'door', wall: g.id, pos: [2000, 0], ang: 0, wMm: 900, hMm: 2100, mpu: 1 });
  d.rebuildOpening(d.findItem(o1.id || 2));
  d.addItem(1, { type: 'measure', kind: 'opening', otype: 'window', wall: g.id, pos: [6000, 0], ang: 0, wMm: 1200, hMm: 1200, mpu: 1 });
  const r = d.wallTable().groups[0];
  assert.ok(Math.abs(r.areaM2 - 30) < 1e-9);
  assert.ok(Math.abs(r.doorAreaM2 - 1.89) < 1e-9 && r.doorCount === 1 && r.winCount === 1);
  assert.ok(Math.abs(r.netAreaM2 - (30 - 1.89 - 1.44)) < 1e-9);
  assert.doesNotThrow(() => d.groupSummary());
  const back = RiotDoc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.equal(back.openGroups.length, 2);
});

test('nhóm cửa: kích thước theo nhóm, đổi nhóm tự đổi kích thước', () => {
  const { RiotDoc } = require('../../src/riot/model');
  const assert = require('assert');
  const d = new RiotDoc(); const w = d.addWallGroup({});
  const g1 = d.addOpenGroup({ otype: 'door', wMm: 900, hMm: 2100 }), g2 = d.addOpenGroup({ otype: 'door', wMm: 1000, hMm: 2200 }), s1 = d.addOpenGroup({ otype: 'window', wMm: 1200, hMm: 1200 });
  const add = (g) => d.addItem(1, { type: 'measure', kind: 'opening', wall: w.id, ogrp: g.id, pos: [0, 0], ang: 0, mpu: 1 });
  const a = add(g1), b = add(g1), c = add(g2); add(s1);
  let t = d.openTypes();
  assert.deepStrictEqual(t.map((x) => [x.code, x.count]), [['CĐ1', 2], ['CĐ2', 1], ['CS1', 1]]);
  const it = d.findItem(c.id); it.ogrp = g1.id; d.refreshOpenings();
  assert.equal(it.wMm, 900); assert.equal(d.openTypes()[0].count, 3);
  d.setOpenGroup(g1.id, { wMm: 800 }); assert.equal(d.findItem(a.id).wMm, 800);
  assert.equal(d.removeOpenGroup(g1.id), false); assert.equal(d.removeOpenGroup(g2.id), true);
});

test('tên nhóm tường chạy theo độ dày, trừ khi tự gõ tên', () => {
  const d = new M.RiotDoc();
  const a = d.addWallGroup({ name: 'Tường 220', thickMm: 220, nameCustom: false });
  d.setWallGroup(a.id, { thickMm: 140 });
  assert.equal(a.name, 'Tường 140');
  const b = d.addWallGroup({ name: 'Tường 220 (2)', thickMm: 220, nameCustom: false });
  d.setWallGroup(b.id, { thickMm: 110 });
  assert.equal(b.name, 'Tường 110 (2)');
  d.setWallGroup(a.id, { name: 'Tường gạch' });
  d.setWallGroup(a.id, { thickMm: 200 });
  assert.equal(a.name, 'Tường gạch');
  const legacy = d.addWallGroup({ name: 'Tường 100', thickMm: 100 }); delete legacy.nameCustom;
  d.setWallGroup(legacy.id, { thickMm: 150 });
  assert.equal(legacy.name, 'Tường 150');
  const legacy2 = d.addWallGroup({ name: 'Vách ngoài', thickMm: 100 }); delete legacy2.nameCustom;
  d.setWallGroup(legacy2.id, { thickMm: 150 });
  assert.equal(legacy2.name, 'Vách ngoài');
});
