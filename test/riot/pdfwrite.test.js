const test = require('node:test');
const { assert, near } = require('./helpers');
const { PDFLib, calls, renderText, makePdf, annots } = require('./pdfhelpers');
const W = require('../../src/riot/pdfwrite.js');
const M = require('../../src/riot/model.js');
const S = require('../../src/riot/shapes.js');
const sq = (x, y, s) => { const p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]]; return S.path(p.map((q, i) => S.seg(q, p[(i + 1) % 4])), true); };
const line = (a, b) => S.path([S.seg(a, b)], false);
const mine = (list) => list.filter((a) => a.nm.startsWith('KMRIOT:'));
const run = async (doc, bytes) => W.writeRiot(PDFLib, bytes || await makePdf(), doc, { renderText, author: 'Quy' });

test('tài liệu rỗng: ghi được, số trang không đổi, đọc lại được', async () => {
  const out = await run(new M.RiotDoc());
  assert.equal((await PDFLib.PDFDocument.load(out)).getPageCount(), 2);
  assert.ok(W.readRiot(PDFLib, out) instanceof Promise || true);
  const back = await W.readRiot(PDFLib, out); assert.equal(back.items(1).length, 0);
});
test('đo chiều dài: PolyLine có AP và nhãn mm', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 });
  d.addItem(1, { type: 'measure', kind: 'length', group: 'Tường', color: '#185FA5', path: line([100, 100], [400, 100]) });
  const list = mine(await annots(await run(d), 0));
  const pl = list.find((a) => a.subtype === 'PolyLine');
  assert.ok(pl && pl.get('AP'), 'PolyLine + AP');
  assert.equal(pl.contents, 'Tường: 3000 mm');
  assert.ok(list.some((a) => a.subtype === 'FreeText' && a.contents === '3000'));
});
test('đo diện tích có cung: đỉnh được lấy mẫu, có nhãn m²', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  d.addItem(1, { type: 'measure', kind: 'area', group: 'Sàn', color: '#0F6E56', path: S.path([S.arc([100, 100], [150, 150], [200, 100])], true) });
  const list = mine(await annots(await run(d), 0));
  const pg = list.find((a) => a.subtype === 'Polygon');
  assert.ok(pg.get('Vertices').size() >= 2 * 20, 'cung được lấy mẫu');
  assert.ok(list.some((a) => a.subtype === 'FreeText' && /m²$/.test(a.contents)));
});
test('zone: Polygon tô màu theo màu zone, nhãn tên và diện tích', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  const z = d.addZone(1, sq(10, 10, 3));
  const list = mine(await annots(await run(d), 0));
  const pg = list.find((a) => a.subtype === 'Polygon');
  const ic = pg.get('IC'); const hex = [0, 1, 2].map((i) => Math.round(ic.get(i).asNumber() * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  assert.equal('#' + hex, z.color);
  assert.ok(list.some((a) => a.subtype === 'FreeText' && a.contents === 'Zone 1 · 9,00 m²'));
});
test('các loại markup', async () => {
  const d = new M.RiotDoc();
  d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 10, 60, 40], color: '#ff0000', width: 1.5 });
  d.addItem(1, { type: 'markup', tool: 'ellipse', rect: [10, 60, 60, 90], color: '#ff0000', width: 1.5 });
  d.addItem(1, { type: 'markup', tool: 'cloud', rect: [100, 10, 200, 80], color: '#ff0000', width: 1.5 });
  d.addItem(1, { type: 'markup', tool: 'arrow', a: [10, 200], b: [100, 250], color: '#ff0000', width: 1.5 });
  d.addItem(1, { type: 'markup', tool: 'highlight', rect: [10, 300, 100, 320], color: '#ffff00' });
  d.addItem(1, { type: 'markup', tool: 'ink', points: [[10, 400], [20, 410], [30, 395]], color: '#0000ff', width: 2 });
  d.addItem(1, { type: 'markup', tool: 'text', pos: [50, 500], text: 'Kiểm tra lại, ổ cắm 2.5', sizePt: 11, color: '#ff0000' });
  const list = mine(await annots(await run(d), 0));
  const subs = list.map((a) => a.subtype).sort();
  for (const s of ['Square', 'Circle', 'Polygon', 'Line', 'Highlight', 'Ink', 'FreeText']) assert.ok(subs.includes(s), s);
  assert.equal(list.find((a) => a.subtype === 'Line').get('LE').get(1).asString(), '/OpenArrow');
  assert.ok(list.find((a) => a.subtype === 'Polygon').get('BE'), 'cloud có BE');
  assert.ok(list.find((a) => a.subtype === 'Highlight').get('QuadPoints').size() === 8);
  assert.ok(list.some((a) => a.contents === 'Kiểm tra lại, ổ cắm 2.5'));
  assert.ok(list.every((a) => a.get('AP') && a.get('Rect')), 'mọi annotation có AP và Rect');
});
test('shape có độ tô: fill > 0 ghi màu tô (IC), fill = 0 hoặc không có thì không tô', async () => {
  const d = new M.RiotDoc();
  d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 10, 60, 40], color: '#ff0000', width: 1.5, fill: 0.5 });
  d.addItem(1, { type: 'markup', tool: 'ellipse', rect: [10, 60, 60, 90], color: '#ff0000', width: 1.5, fill: 1 });
  d.addItem(1, { type: 'markup', tool: 'cloud', rect: [100, 10, 200, 80], color: '#ff0000', width: 1.5, fill: 0.3 });
  d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 110, 60, 140], color: '#ff0000', width: 1.5, fill: 0 });
  d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 160, 60, 190], color: '#ff0000', width: 1.5 });
  const list = mine(await annots(await run(d), 0));
  const withIC = list.filter((a) => a.get('IC')).length;
  assert.equal(list.length, 5);
  assert.equal(withIC, 3, 'chỉ 3 shape có fill > 0 mới có IC');
});
test('textbox và callout ghi thành FreeText; callout có đường chỉ CL', async () => {
  const d = new M.RiotDoc();
  d.addItem(1, { type: 'markup', tool: 'textbox', pos: [50, 300], w: 80, h: 30, text: 'Ghi chú', sizePt: 11, color: '#e5383b', width: 1.5 });
  d.addItem(1, { type: 'markup', tool: 'callout', a: [200, 100], k: [150, 150], pos: [60, 200], w: 90, h: 30, text: 'Chỉ vào đây', sizePt: 11, color: '#e5383b', width: 1.5 });
  const list = mine(await annots(await run(d), 0));
  assert.equal(list.length, 2); assert.ok(list.every((a) => a.subtype === 'FreeText' && a.get('AP')));
  assert.equal(list.filter((a) => a.get('CL')).length, 1, 'chỉ callout có CL');
  const co = list.find((a) => a.get('CL')), r = co.get('Rect'); assert.ok(r, 'có Rect');
  assert.equal(co.get('CL').size(), 6, 'callout có điểm gãy: CL gồm 3 điểm (đầu mũi tên, điểm gãy, viền hộp)');
});
test('callout có điểm nối cn: CL kết thúc đúng điểm nối trên viền hộp', async () => {
  const d = new M.RiotDoc();
  d.addItem(1, { type: 'markup', tool: 'callout', a: [200, 100], k: [150, 150], cn: [0.25, 0], pos: [60, 200], w: 100, h: 30, text: 'Nối trên', sizePt: 11, color: '#e5383b', width: 1.5 });
  const co = mine(await annots(await run(d), 0)).find((x) => x.get('CL')), cl = co.get('CL'), n = (i) => cl.get(i).asNumber();
  assert.ok(Math.abs(n(4) - 85) < 0.01 && Math.abs(n(5) - 200) < 0.01, 'điểm cuối CL = (60+0.25*100, 200): ' + n(4) + ',' + n(5));
});
test('ghi hai lần không nhân đôi annotation', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 }); d.addZone(1, sq(10, 10, 3));
  const once = await run(d); const twice = await run(d, once);
  assert.equal(mine(await annots(twice, 0)).length, mine(await annots(once, 0)).length);
});
test('xóa mục rồi ghi lại thì annotation biến mất', async () => {
  const d = new M.RiotDoc(); const it = d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 10, 60, 40], color: '#ff0000', width: 1 });
  const a = await run(d); d.removeItem(it.id); const b = await run(d, a);
  assert.equal(mine(await annots(b, 0)).length, 0);
});
test('giữ nguyên annotation của người khác', async () => {
  const pdf = await PDFLib.PDFDocument.load(await makePdf()); const ctx = pdf.context;
  const link = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10], NM: PDFLib.PDFString.of('other') }));
  pdf.getPage(0).node.set(PDFLib.PDFName.of('Annots'), ctx.obj([link]));
  const d = new M.RiotDoc(); d.addItem(1, { type: 'markup', tool: 'rect', rect: [10, 10, 60, 40], color: '#ff0000', width: 1 });
  const out = await run(d, await pdf.save());
  const all = await annots(out, 0);
  assert.ok(all.some((a) => a.nm === 'other' && a.subtype === 'Link'));
  assert.equal(mine(all).length, 1);
});
test('bảng thống kê zone: một annotation, tô theo màu từng zone, ghi lại không nhân đôi', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  d.addZone(1, sq(10, 10, 3)); d.addZone(1, sq(30, 10, 2)); d.table[1] = { page: 1, x: 300, y: 700 };
  calls.length = 0;
  const once = await run(d); const twice = await run(d, once);
  const tabs = mine(await annots(twice, 0)).filter((a) => a.nm === 'KMRIOT:ZONE_TABLE:1');
  assert.equal(tabs.length, 1);
  const texts = calls.map((c) => c.text);
  for (const t of ['Zone', 'Diện tích (m²)', 'Zone 1', 'Zone 2', '9,00', '4,00', 'Tổng', '13,00']) assert.ok(texts.includes(t), t);
  const bbox = tabs[0].get('Rect'); assert.ok(bbox.get(0).asNumber() <= 300 && bbox.get(3).asNumber() >= 700);
});
test('bảng zone chữ trên dòng dùng đúng màu chữ tương phản', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 }); const z = d.addZone(1, sq(10, 10, 3), [], '#FFFF00'); d.table[1] = { page: 1, x: 300, y: 700 };
  calls.length = 0; await run(d);
  assert.equal(calls.find((c) => c.text === 'Zone 1').o.color, '#000000');
});
test('khứ hồi: đọc lại ra đúng mô hình', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  d.addItem(1, { type: 'measure', kind: 'area', group: 'Sàn', color: '#0F6E56', path: S.path([S.arc([100, 100], [150, 150], [200, 100])], true) });
  d.addZone(1, sq(10, 10, 3)); d.table[1] = { page: 1, x: 300, y: 700 };
  const back = await W.readRiot(PDFLib, await run(d));
  assert.deepEqual(back.toJSON(), d.toJSON());
});
test('file PDF không có dữ liệu KM riot: đọc ra null', async () => { assert.equal(await W.readRiot(PDFLib, await makePdf()), null); });
test('trang chưa chỉnh tỉ lệ: vẫn ghi hình, không ghi nhãn mm', async () => {
  const d = new M.RiotDoc(); d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#000000', path: line([0, 0], [100, 0]) });
  const list = mine(await annots(await run(d), 0));
  assert.ok(list.some((a) => a.subtype === 'PolyLine')); assert.ok(!list.some((a) => a.subtype === 'FreeText'));
});
test('mục ở trang 2 nằm ở trang 2', async () => {
  const d = new M.RiotDoc(); d.addItem(2, { type: 'markup', tool: 'rect', rect: [10, 10, 60, 40], color: '#ff0000', width: 1 });
  const out = await run(d); assert.equal(mine(await annots(out, 0)).length, 0); assert.equal(mine(await annots(out, 1)).length, 1);
});

test('vùng kín khép ngầm (3 cạnh cho hình vuông): đủ 4 đỉnh trong Polygon', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 });
  const P = S.path([S.seg([10, 10], [20, 10]), S.seg([20, 10], [20, 20]), S.seg([20, 20], [10, 20])], true);
  d.addZone(1, P);
  const pg = mine(await annots(await run(d), 0)).find((a) => a.subtype === 'Polygon');
  assert.equal(pg.get('Vertices').size(), 8);
});

test('zone: ghi cả nhãn chiều dài từng cạnh (mm) như trên màn hình', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 }); d.addZone(1, sq(10, 10, 3));
  const labels = mine(await annots(await run(d), 0)).filter((a) => a.subtype === 'FreeText' && a.contents === '3000');
  assert.equal(labels.length, 4);
});

test('bảng zone: dòng tô đúng màu và độ trong suốt như vùng zone trên bản vẽ, không còn cột Màu', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 }); const z = d.addZone(1, sq(10, 10, 3), [], '#E6194B'); d.table[1] = { page: 1, x: 300, y: 700 };
  calls.length = 0; const out = await run(d);
  const all = mine(await annots(out, 0));
  const zoneAnnot = all.find((a) => a.subtype === 'Polygon'), tab = all.find((a) => a.nm === 'KMRIOT:ZONE_TABLE:1');
  const stream = (a) => Buffer.from(a.ctx.lookup(a.get('AP').get(PDFLib.PDFName.of('N'))).getContents()).toString('latin1');
  const rgbOp = [0, 1, 2].map((i) => (parseInt(z.color.slice(1 + 2 * i, 3 + 2 * i), 16) / 255).toFixed(3).replace(/\.?0+$/, '')).join(' ') + ' rg';
  assert.ok(stream(tab).includes(rgbOp), 'cùng màu: ' + rgbOp);
  assert.ok(stream(tab).includes('/GS gs'), 'cùng độ trong suốt');
  const gsOf = (a) => a.ctx.lookup(a.get('AP').get(PDFLib.PDFName.of('N'))).dict.lookup(PDFLib.PDFName.of('Resources')).lookup(PDFLib.PDFName.of('ExtGState')).lookup(PDFLib.PDFName.of('GS')).lookup(PDFLib.PDFName.of('ca')).asNumber();
  assert.equal(gsOf(tab), gsOf(zoneAnnot));
  assert.ok(!calls.some((c) => c.text === 'Màu' || c.text === z.color));
});

test('bảng zone: có nền trắng đặc phủ kín bảng để che nét bản vẽ bên dưới (vẽ trước các dòng tô màu)', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 1000 }); d.addZone(1, sq(10, 10, 3)); d.table[1] = { page: 1, x: 300, y: 700 };
  const tab = mine(await annots(await run(d), 0)).find((a) => a.nm === 'KMRIOT:ZONE_TABLE:1');
  const st = Buffer.from(tab.ctx.lookup(tab.get('AP').get(PDFLib.PDFName.of('N'))).getContents()).toString('latin1');
  const white = st.indexOf('1 1 1 rg'), tint = st.indexOf('/GS gs');
  assert.ok(white >= 0 && white < tint, 'nền trắng trước lớp tô màu');
  assert.match(st.slice(white, tint), /re f/);
});

test('thước dimension: PolyLine có đường gióng + tích 2 đầu trong AP, số mm là FreeText, đọc lại giữ nguyên', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 });
  d.addItem(1, { type: 'measure', kind: 'dim', group: 'Kích thước', color: '#185FA5', a: [100, 100], b: [400, 100], off: 30 });
  const out = await run(d), list = mine(await annots(out, 0));
  const pl = list.find((a) => a.subtype === 'PolyLine');
  assert.ok(pl && pl.get('AP'), 'PolyLine + AP');
  assert.equal(pl.contents, 'Kích thước: 3000 mm');
  const st = Buffer.from(pl.ctx.lookup(pl.get('AP').get(PDFLib.PDFName.of('N'))).getContents()).toString('latin1');
  assert.ok((st.match(/ l\n/g) || st.match(/ l /g) || []).length >= 5, 'dòng kích thước + 2 đường gióng + 2 tích');
  assert.ok(list.some((a) => a.subtype === 'FreeText' && a.contents === '3000'), 'số mm');
  const back = await W.readRiot(PDFLib, out); const it = back.items(1)[0]; assert.equal(it.kind, 'dim'); assert.equal(it.off, 30);
});
test('thước dimension: chưa chỉnh tỉ lệ thì không có số, vẫn vẽ thước', async () => {
  const d = new M.RiotDoc(); d.addItem(1, { type: 'measure', kind: 'dim', group: 'Kích thước', color: '#185FA5', a: [100, 100], b: [400, 100], off: 30 });
  const list = mine(await annots(await run(d), 0)); assert.ok(list.some((a) => a.subtype === 'PolyLine')); assert.ok(!list.some((a) => a.subtype === 'FreeText'));
});

test('bảng thống kê điểm: ghi vào PDF ở vị trí đã đặt, thay thế chứ không nhân đôi khi lưu lại, đọc lại giữ vị trí', async () => {
  const d = new M.RiotDoc(); d.setGroup('Ổ cắm', '#e5383b'); d.setGroup('Đèn', '#1f6fff');
  for (const [g, c, x] of [['Ổ cắm', '#e5383b', 10], ['Ổ cắm', '#e5383b', 20], ['Đèn', '#1f6fff', 30]]) d.addItem(1, { type: 'measure', kind: 'count', group: g, color: c, pos: [x, x], count: 1 });
  d.ptable[1] = { page: 1, x: 300, y: 700 };
  const out1 = await run(d); const t1 = mine(await annots(out1, 0)).filter((a) => a.nm === 'KMRIOT:POINT_TABLE:1');
  assert.equal(t1.length, 1); assert.equal(t1[0].contents, 'Bảng thống kê điểm');
  const r = t1[0].get('Rect').asArray().map((o) => o.asNumber()); near(r[0], 300); near(r[3], 700); assert.ok(r[3] - r[1] > 18 * 3, 'cao đủ tiêu đề + 2 nhóm + tổng');
  const st = Buffer.from(t1[0].ctx.lookup(t1[0].get('AP').get(PDFLib.PDFName.of('N'))).getContents()).toString('latin1'); assert.ok(st.indexOf('1 1 1 rg') >= 0 && st.indexOf('1 1 1 rg') < st.indexOf('/GS gs'), 'nền trắng đặc che nét bên dưới');
  const out2 = await run(await W.readRiot(PDFLib, out1), out1); assert.equal(mine(await annots(out2, 0)).filter((a) => a.nm === 'KMRIOT:POINT_TABLE:1').length, 1);
  assert.deepEqual((await W.readRiot(PDFLib, out2)).ptable, { 1: { page: 1, x: 300, y: 700 } });
});
test('bảng thống kê điểm: chưa có điểm nào thì không ghi bảng', async () => {
  const d = new M.RiotDoc(); d.ptable[1] = { page: 1, x: 300, y: 700 };
  assert.equal(mine(await annots(await run(d), 0)).filter((a) => a.nm === 'KMRIOT:POINT_TABLE:1').length, 0);
});

test('bảng thống kê đường line: ghi vào PDF đúng vị trí, thay thế khi lưu lại, đọc lại giữ vị trí', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 }); const ln = (n) => S.path([S.seg([0, 0], [n, 0])], false);
  d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#e6194b', path: ln(100) }); d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#3cb44b', path: ln(50) });
  d.ltable[1] = { page: 1, x: 200, y: 650 };
  const out1 = await run(d); const t1 = mine(await annots(out1, 0)).filter((a) => a.nm === 'KMRIOT:LINE_TABLE:1');
  assert.equal(t1.length, 1); assert.equal(t1[0].contents, 'Bảng thống kê đường line');
  const r = t1[0].get('Rect').asArray().map((o) => o.asNumber()); near(r[0], 200); near(r[3], 650);
  const out2 = await run(await W.readRiot(PDFLib, out1), out1); assert.equal(mine(await annots(out2, 0)).filter((a) => a.nm === 'KMRIOT:LINE_TABLE:1').length, 1);
  assert.deepEqual((await W.readRiot(PDFLib, out2)).ltable, { 1: { page: 1, x: 200, y: 650 } });
});

test('bảng thống kê tường và cửa: ghi vào PDF, đọc lại giữ vị trí, trang không có thì không ghi', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 });
  const wg = d.addWallGroup({ name: 'Tường 220', thickMm: 220, heightMm: 3000 }), og = d.ensureOpenGroup('door');
  const w = d.addItem(1, { type: 'measure', kind: 'wall', wall: wg.id, color: wg.color, path: S.path([S.seg([0, 0], [400, 0])], false) });
  d.addItem(1, { type: 'measure', kind: 'opening', otype: 'door', ogrp: og.id, wall: wg.id, host: w.id, pos: [100, 0], ang: 0, sd: 100, wMm: og.wMm, hMm: og.hMm, mpu: 10, color: '#d9822b', path: S.path([], true) });
  d.wtable[1] = { page: 1, x: 100, y: 600 }; d.otable[1] = { page: 1, x: 100, y: 500 };
  const out1 = await run(d), an = mine(await annots(out1, 0));
  const tw = an.filter((a) => a.nm === 'KMRIOT:WALL_TABLE:1'), to = an.filter((a) => a.nm === 'KMRIOT:OPEN_TABLE:1');
  assert.equal(tw.length, 1); assert.equal(tw[0].contents, 'Bảng thống kê tường'); assert.equal(to.length, 1); assert.equal(to[0].contents, 'Bảng thống kê cửa');
  const r = to[0].get('Rect').asArray().map((o) => o.asNumber()); near(r[0], 100); near(r[3], 500);
  const out2 = await run(await W.readRiot(PDFLib, out1), out1); assert.equal(mine(await annots(out2, 0)).filter((a) => /_TABLE:1$/.test(a.nm) && /WALL|OPEN/.test(a.nm)).length, 2);
  const back = await W.readRiot(PDFLib, out2); assert.deepEqual(back.wtable, { 1: { page: 1, x: 100, y: 600 } }); assert.deepEqual(back.otable, { 1: { page: 1, x: 100, y: 500 } });
  const e = new M.RiotDoc(); e.wtable[1] = { page: 1, x: 1, y: 1 }; e.otable[1] = { page: 1, x: 1, y: 1 };
  assert.equal(mine(await annots(await run(e), 0)).filter((a) => /WALL_TABLE|OPEN_TABLE/.test(a.nm)).length, 0);
});

test('xuất như đang xem: lớp trắng trong suốt phủ nội dung gốc theo độ đậm PDF nền, vẫn giữ annotation', async () => {
  const d = new M.RiotDoc(); d.setCal(1, { mmPerUnit: 10 }); d.addItem(1, { type: 'measure', kind: 'length', group: 'G', color: '#185FA5', path: line([100, 100], [400, 100]) });
  const base = await run(d), out = await W.writeRiot(PDFLib, await makePdf(), d, { renderText, author: 'Quy', bgOpacity: 0.25 });
  assert.ok(out.length > 0 && mine(await annots(out, 0)).some((a) => a.subtype === 'PolyLine'), 'annotation vẫn còn');
  const pdf = await PDFLib.PDFDocument.load(out), res = pdf.getPage(0).node.Resources(), gs = res.lookup(PDFLib.PDFName.of('ExtGState')), vals = [];
  for (const k of gs.keys()) { const g = gs.lookup(k); const ca = g.get(PDFLib.PDFName.of('ca')); if (ca) vals.push(ca.asNumber()); }
  assert.ok(vals.some((v) => Math.abs(v - 0.75) < 1e-6), 'lớp trắng có độ đục 0.75 (= 1 - 0.25): ' + vals.join(','));
  const full = await W.writeRiot(PDFLib, await makePdf(), d, { renderText, author: 'Quy', bgOpacity: 1 }); assert.equal(full.length, base.length, '100% thì giống hệt bản lưu thường');
});

test('bảng thống kê theo trang: mỗi bảng chỉ tính đối tượng của trang chứa nó', async () => {
  const d = new M.RiotDoc();
  d.addItem(1, { type: 'measure', kind: 'count', group: 'Đèn', color: '#1f6fff', pos: [10, 10], count: 1 });
  d.addItem(2, { type: 'measure', kind: 'count', group: 'Đèn', color: '#1f6fff', pos: [10, 10], count: 1 });
  d.addItem(2, { type: 'measure', kind: 'count', group: 'Đèn', color: '#1f6fff', pos: [20, 20], count: 1 });
  assert.equal(d.pointTable(1).total, 1); assert.equal(d.pointTable(2).total, 2); assert.equal(d.pointTable().total, 3);
  d.setCal(1, { mmPerUnit: 1000 }); d.setCal(2, { mmPerUnit: 1000 });
  d.addZone(1, sq(10, 10, 3)); d.addZone(2, sq(10, 10, 5));
  assert.equal(d.zoneTable(1).rows.length, 1); assert.equal(d.zoneTable(2).rows.length, 1); assert.equal(d.zoneTable().rows.length, 2);
  const r = M.RiotDoc.fromJSON(JSON.parse(JSON.stringify(Object.assign(d.toJSON(), { ptable: { page: 1, x: 5, y: 6 } }))));
  assert.deepEqual(r.ptable, { 1: { page: 1, x: 5, y: 6 } }, 'đọc được định dạng cũ (1 bảng)');
});
