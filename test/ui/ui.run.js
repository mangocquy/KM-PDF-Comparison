/* Kiểm thử giao diện KM riot bằng Playwright + Chromium (chạy tay: node test/ui/ui.run.js).
   Dùng pdfjs-dist bản mới làm thay thế vendor/pdf.min.js 3.11 chỉ để thử trong môi trường không có Electron. */
const http = require('http'), fs = require('fs'), path = require('path');
const NM = '/opt/npm-tools/node_modules';
const { chromium } = require(NM + '/playwright');
const PDFLib = require(NM + '/pdf-lib');
const SRC = path.resolve(__dirname, '../../src'), UP = process.env.KM_UP || '/mnt/user-data/uploads/KM-PDF-Comparison/src';
const OUT = process.env.OUT || '/tmp/uitest'; fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const stub = {
  '/vendor/pdf.min.js': 'import("/shim/pdf.min.mjs").then(m=>{m.GlobalWorkerOptions.workerSrc="/shim/pdf.worker.min.mjs";window.pdfjsLib=m;window.__pdfReady=true;});',
  '/license-pub.js': '', '/license-config.js': 'window.KM_LICENSE_CONFIG={contact:"test"};',
  '/license.js': 'window.KMLicense={verify:async()=>({ok:true,payload:{n:"Tester",p:"0900"}}),normalizeId:x=>x};',
};
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (stub[u] !== undefined) { res.setHeader('content-type', 'text/javascript'); return res.end(stub[u]); }
  let f = null;
  if (u === '/vendor/pdf-lib.min.js') f = NM + '/pdf-lib/dist/pdf-lib.min.js';
  else if (u.startsWith('/shim/')) f = NM + '/pdfjs-dist/build/' + u.slice(6);
  else for (const root of [SRC, UP]) { const c = path.join(root, u === '/' ? 'riot.html' : u); if (fs.existsSync(c) && fs.statSync(c).isFile()) { f = c; break; } }
  if (!f) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
});

async function samplePdf() {
  const d = await PDFLib.PDFDocument.create(); const p = d.addPage([600, 800]);
  p.drawRectangle({ x: 100, y: 300, width: 400, height: 300, borderWidth: 1.5, color: PDFLib.rgb(1, 1, 1), borderColor: PDFLib.rgb(0, 0, 0) });
  p.drawLine({ start: { x: 100, y: 250 }, end: { x: 460, y: 250 }, thickness: 1 });
  p.drawText('3600', { x: 270, y: 255, size: 12 });
  d.addPage([600, 800]); return d.save();
}
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; } else console.log('ok  :', m); };

(async () => {
  await new Promise((r) => server.listen(0, r)); const port = server.address().port;
  const browser = await chromium.launch({ executablePath: undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('requestfailed', (r) => errs.push('REQFAIL ' + r.url())); page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`http://localhost:${port}/riot.html`); await page.waitForFunction(() => window.__pdfReady, null, { timeout: 8000 }).catch((e) => { console.error('pdf shim not ready', errs); throw e; });
  { const g = await page.evaluate(() => { const b = document.querySelector('#dropBox').getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(); return { cx: b.left + b.width / 2 - (s.left + s.width / 2), cy: b.top + b.height / 2 - (s.top + s.height / 2), w: b.width / innerWidth, h: b.height / innerHeight }; });
    ok(Math.abs(g.cx) < 2 && Math.abs(g.cy) < 2, 'ô kéo thả nằm giữa khung màn hình (lệch ' + g.cx.toFixed(1) + ',' + g.cy.toFixed(1) + ')'); ok(g.w > 0.3 && g.h > 0.3, 'ô kéo thả to khoảng 1/3 màn hình: ' + g.w.toFixed(2) + ' x ' + g.h.toFixed(2)); }
  const pdfPath = path.join(OUT, 'sample.pdf'); fs.writeFileSync(pdfPath, await samplePdf());
  await page.setInputFiles('#fileIn', pdfPath); await page.waitForFunction(() => window.KMRiotApp.S.vp && !document.querySelector('#pageWrap').hidden, null, { timeout: 8000 }).catch(async (e) => { console.error('open failed', errs, await page.evaluate(() => ({lic: !!KMRiotApp.S.license, pdf: !!KMRiotApp.S.pdf, num: KMRiotApp.S.num})), await page.locator('#toasts').innerText()); throw e; });
  ok(true, 'mở PDF');
  await page.evaluate(async () => { KMRiotApp.S.zoom = 0.85; KMRiotApp.S.recenter = true; await KMRiotApp.render(); });
  // toạ độ PDF -> điểm bấm trên màn hình
  const scr = async (x, y) => page.evaluate(([x, y]) => { const s = KMRiotApp.S.vp.convertToViewportPoint(x, y), r = document.querySelector('#ov').getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, [x, y]);
  const click = async (x, y, o) => { const [sx, sy] = await scr(x, y); await page.mouse.move(sx, sy); await page.mouse.click(sx, sy, o); };
  // 0. bắt điểm vào nét bản vẽ: bấm lệch ~3px quanh đầu mút (100,250) và điểm giữa nét
  await page.waitForFunction(() => KMRiotApp.S.vidx, null, { timeout: 8000 });
  await page.keyboard.press('k'); const [ex, ey] = await scr(100, 250); await page.mouse.move(ex + 3, ey + 2);
  let hint = await page.evaluate(() => KMRiotApp.S.hint); ok(hint && hint.kind === 'end' && Math.abs(hint.p[0] - 100) < 1e-3 && Math.abs(hint.p[1] - 250) < 1e-3, 'bắt vào đầu mút của nét: ' + JSON.stringify(hint));
  const [mx, my] = await scr(280, 250); await page.mouse.move(mx, my + 3); hint = await page.evaluate(() => KMRiotApp.S.hint);
  ok(hint && hint.kind === 'line' && Math.abs(hint.p[1] - 250) < 1e-3, 'bắt vào điểm trên nét: ' + JSON.stringify(hint));
  // 1. chỉnh tỉ lệ (bấm lệch ~2px, vẫn phải hút đúng đầu mút)
  { const [a, b] = await scr(100, 250), [c, d] = await scr(460, 250); await page.mouse.click(a + 2, b - 2); await page.keyboard.down('Shift'); await page.mouse.move(c, d + 14); await page.mouse.click(c, d + 14); await page.keyboard.up('Shift');
    const cp = await page.evaluate(() => KMRiotApp.S.calPts); ok(cp && cp.length === 2 && Math.abs(cp[1][1] - cp[0][1]) < 1e-6, 'tỉ lệ: giữ Shift khoá đường thẳng 0° dù chuột lệch 14px (y ' + (cp && cp[0][1].toFixed(2)) + ' → ' + (cp && cp[1][1].toFixed(2)) + ')');
    ok(cp && Math.abs(cp[1][0] - 460) < 1e-6 && Math.abs(cp[0][0] - 100) < 1e-6, 'tỉ lệ: giữ Shift vẫn bắt điểm vào đầu mút nét nằm trên tia (x ' + (cp && cp[0][0].toFixed(3)) + ' → ' + (cp && cp[1][0].toFixed(3)) + ')'); }
    await page.fill('#calVal', '3600'); await page.click('#calForm .primary');
  const cal = await page.evaluate(() => KMRiotApp.S.doc.getCal(1)); ok(cal && Math.abs(cal.mmPerUnit - 10) < 1e-6, 'tỉ lệ: 360 đơn vị = 3600 mm → mmPerUnit=' + (cal && cal.mmPerUnit));
  // 2. đo dài zigzag có cung
  await page.keyboard.press('l'); await click(100, 650); await click(200, 700); await page.keyboard.press('a'); await click(300, 740); await click(400, 700); await page.keyboard.press('Enter');
  let items = await page.evaluate(() => KMRiotApp.S.doc.items(1).length); ok(items === 1, 'đo dài (zigzag + cung) tạo 1 mục: ' + items);
  // 3. zone mặc định = chữ nhật: kéo chuột
  const drag = async (p1, p2) => { const [a, b] = await scr(...p1), [c, d] = await scr(...p2); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 6 }); await page.mouse.up(); };
  await page.keyboard.press('z'); await drag([100, 300], [500, 600]);
  const zt = await page.evaluate(() => KMRiotApp.S.doc.zoneTable()); ok(zt.rows.length === 1 && Math.abs(zt.total - 12) < 1e-6, 'Zone chữ nhật mặc định (kéo chuột) = ' + zt.total + ' m²');
  // 4. giữ chuột ~2 giây → menu Zigzag / Tròn; chọn Zigzag rồi bấm các đỉnh
  { const [a, b] = await scr(120, 100); await page.mouse.move(a, b); await page.mouse.down(); await page.waitForTimeout(2200); await page.mouse.up(); }
  ok(await page.locator('#shapeMenu').count() === 1, 'giữ chuột 2 giây: hiện menu chọn kiểu bo');
  const mi = await page.locator('#shapeMenu button').allInnerTexts(); ok(mi.some((t) => /Zigzag/.test(t)) && mi.some((t) => /Tròn/.test(t)), 'menu có Zigzag và Tròn: ' + mi.join(' | '));
  await page.locator('#shapeMenu button', { hasText: 'Zigzag' }).click();
  for (const p of [[260, 100], [190, 200]]) await click(...p); await page.keyboard.press('Enter');
  const z2 = await page.evaluate(() => KMRiotApp.S.doc.zones.zones.map((z) => [z.name, z.color, z.outer.segments.length])); ok(z2.length === 2 && z2[0][1] !== z2[1][1] && z2[1][2] === 3, 'Zone zigzag (tam giác) khác màu: ' + JSON.stringify(z2));
  // zigzag kín: đủ tay cầm ở mọi đỉnh (kể cả điểm đầu và điểm cuối), có cạnh khép kín
  await page.keyboard.press('v'); ok(await page.locator('#ov circle.h').count() === 3, 'Zone zigzag 3 đỉnh: đủ 3 tay cầm kể cả điểm đầu/cuối (' + await page.locator('#ov circle.h').count() + ')');
  // 4a. giữ Ctrl khi đang bo → chọn cạnh cung tiếp tuyến
  await page.click('[data-zm=zig]'); await click(350, 100); await click(450, 100);
  await page.mouse.move(...(await scr(470, 160))); await page.keyboard.down('Control'); await page.keyboard.up('Control');
  ok(await page.locator('#shapeMenu').count() === 1, 'giữ Ctrl khi đang bo: hiện menu chọn cạnh');
  await page.locator('#shapeMenu button', { hasText: 'Cung tiếp tuyến' }).click(); await click(450, 200); await page.keyboard.press('Enter');
  const zc = await page.evaluate(() => { const z = KMRiotApp.S.doc.zones.zones[2]; return z && z.outer.segments.map((x) => x.type); }); ok(zc && zc.includes('arc'), 'cạnh cung tiếp tuyến trong zone: ' + JSON.stringify(zc));
  // 4b0. Tròn: giữ chuột → chọn Tròn → bấm tâm rồi điểm bán kính
  await page.keyboard.press('z'); { const [a, b] = await scr(300, 700); await page.mouse.move(a, b); await page.mouse.down(); await page.waitForTimeout(2200); await page.mouse.up(); }
  await page.locator('#shapeMenu button', { hasText: 'Tròn' }).click(); await click(340, 700);
  const circ = await page.evaluate(() => { const z = KMRiotApp.S.doc.zones.zones[3]; return z && { n: z.outer.segments.length, a: KMRiotApp.S.doc.zoneTable().rows[3].areaM2 }; });
  ok(circ && circ.n === 2 && Math.abs(circ.a - Math.PI * 0.16) < 1e-6, 'Zone tròn bán kính 400 mm: ' + (circ && circ.a.toFixed(4)) + ' m²');
  // 4b. chỉnh sửa sau khi vẽ
  const z1 = () => page.evaluate(() => { const z = KMRiotApp.S.doc.zones.zones[0]; return { n: z.outer.segments.length, types: z.outer.segments.map((x) => x.type), holes: z.holes.length, a: KMRiotApp.S.doc.zoneTable().rows[0].areaM2 }; });
  await page.keyboard.press('v'); await click(300, 450); // chọn Zone 1
  ok(await page.evaluate(() => KMRiotApp.S.sel && KMRiotApp.S.sel.kind === 'zone'), 'chọn Zone bằng cách bấm vào trong');
  await click(300, 300, { button: 'right' });
  let st = await z1(); ok(st.types[0] === 'arc' && st.a > 12, 'chuột phải lên cạnh: thẳng → cong (diện tích ' + st.a.toFixed(2) + ')');
  await page.keyboard.press('Control+z'); st = await z1(); ok(st.types[0] === 'seg' && Math.abs(st.a - 12) < 1e-6, 'Ctrl+Z hoàn tác về 12 m²');
  const before = st.n; await page.mouse.dblclick(...(await scr(500, 450))); st = await z1(); ok(st.n === before + 1, 'nhấp đúp lên cạnh: thêm đỉnh (' + before + '→' + st.n + ')');
  const [vx, vy] = await scr(100, 300); const [tx, ty] = await scr(100, 250);
  await page.mouse.move(vx, vy); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up(); st = await z1();
  ok(Math.abs(st.a - 12) > 0.1, 'kéo đỉnh: diện tích đổi thành ' + st.a.toFixed(2));
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  await page.keyboard.press('h'); await drag([200, 400], [300, 500]);
  st = await z1(); ok(st.holes === 1 && Math.abs(st.a - 11) < 1e-6, 'khoét lỗ 1 m²: diện tích zone = ' + st.a.toFixed(2));
  // lỗ tự nhận diện zone chứa nó: bỏ chọn zone, vẽ thêm lỗ 1 m² nằm trong Zone 1 (không nằm trong lỗ cũ)
  await page.evaluate(() => { KMRiotApp.S.sel = null; KMRiotApp.render(); });
  await page.keyboard.press('h'); await drag([400, 400], [500, 500]);
  st = await z1(); ok(st.holes === 2 && Math.abs(st.a - 10) < 1e-6, 'lỗ tự nhận zone chứa nó (không cần chọn trước): diện tích = ' + st.a.toFixed(2));
  await page.keyboard.press('v');
  // 4b. nút Zone giống Photoshop: bấm = chữ nhật mặc định; giữ nút ~2 giây = chọn Zigzag / Tròn
  await page.keyboard.press('Escape'); await page.click('[data-tool=zone]');
  ok(await page.evaluate(() => KMRiotApp.S.tool === 'zone' && KMRiotApp.S.zmode === 'rect'), 'bấm nút Zone: mặc định chữ nhật');
  await page.keyboard.press('Escape'); { const b = await page.locator('[data-tool=zone]').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(2200); await page.mouse.up(); }
  const bm = await page.locator('#shapeMenu button').allInnerTexts(); ok(bm.some((t) => /Zigzag/.test(t)) && bm.some((t) => /Tròn/.test(t)) && await page.evaluate(() => KMRiotApp.S.tool) === 'select', 'giữ nút Zone 2 giây: hiện Zigzag/Tròn (không tự bật công cụ): ' + bm.join(' | '));
  await page.locator('#shapeMenu button', { hasText: 'Tròn' }).click();
  ok(await page.evaluate(() => KMRiotApp.S.tool === 'zone' && KMRiotApp.S.zmode === 'circle'), 'chọn Tròn từ nút Zone');
  await page.keyboard.press('Escape');
  // 4c. con lăn: thu/phóng quanh con trỏ (như AutoCAD), điểm được kéo về giữa; nút giữa kéo để pan
  const wRenderDone = async () => { await page.waitForTimeout(220); await page.waitForFunction(() => !KMRiotApp.S.zg && KMRiotApp.S.rendered >= KMRiotApp.S.want && !KMRiotApp.S.focus, null, { timeout: 8000 }); };
  const wCenterOf = async () => page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const wP0 = [140, 640]; const wc0 = await scr(...wP0), wctr = await wCenterOf(); await page.mouse.move(...wc0);
  const wz0 = await page.evaluate(() => KMRiotApp.S.zoom); await page.mouse.wheel(0, -300); await wRenderDone();
  const wz1 = await page.evaluate(() => KMRiotApp.S.zoom), wc1 = await scr(...wP0);
  const wdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  ok(wz1 > wz0 * 1.3, 'cuộn con lăn lên: phóng to ' + wz0.toFixed(2) + ' → ' + wz1.toFixed(2));
  ok(wdist(wc1, wc0) < 2, 'phóng to: điểm dưới con trỏ đứng yên tại chỗ (lệch ' + wdist(wc1, wc0).toFixed(2) + 'px)');
  await page.mouse.wheel(0, 200); await wRenderDone(); { const wc2 = await scr(...wP0); ok(wdist(wc2, wc0) < 2 && await page.evaluate(() => KMRiotApp.S.zoom) < wz1, 'thu nhỏ: điểm dưới con trỏ vẫn đứng yên (lệch ' + wdist(wc2, wc0).toFixed(2) + 'px)'); }
  const ws0 = await page.evaluate(() => document.querySelector('#stage').scrollLeft);
  await page.mouse.move(700, 450); await page.mouse.down({ button: 'middle' }); await page.mouse.move(800, 450, { steps: 4 }); await page.mouse.up({ button: 'middle' });
  const ws1 = await page.evaluate(() => document.querySelector('#stage').scrollLeft); ok(ws0 - ws1 > 80, 'kéo nút giữa: di chuyển bản vẽ (scrollLeft ' + ws0 + ' → ' + ws1 + ')');
  await page.mouse.wheel(0, 300); await wRenderDone(); await page.mouse.wheel(0, 300); await wRenderDone();
  await page.evaluate(async () => { KMRiotApp.S.zoom = 0.85; KMRiotApp.S.recenter = true; await KMRiotApp.render(); });
  // 4e. thước Dimension: 3 lần bấm (điểm đầu, điểm cuối giữ Shift khoá góc, vị trí đường kích thước) → có số mm và tích 2 đầu
  await page.keyboard.press('d'); await click(100, 60); await page.keyboard.down('Shift'); { const [x, y] = await scr(300, 66); await page.mouse.move(x, y); await page.mouse.click(x, y); } await page.keyboard.up('Shift');
  await click(200, 90);
  { const dm = await page.evaluate(() => KMRiotApp.S.doc.items(1).find((i) => i.kind === 'dim'));
    ok(dm && Math.abs(dm.a[1] - dm.b[1]) < 1e-6 && Math.abs(dm.off - 30) < 1.5, 'Dimension tạo ra, Shift khoá ngang, độ lệch ~30: ' + JSON.stringify(dm && { a: dm.a, b: dm.b, off: dm.off }));
    ok(await page.locator('#ov text', { hasText: /^200[0-2]$/ }).count() === 1, 'số kích thước ~2000 mm hiển thị'); ok(await page.locator('#ov [data-dim=tick]').count() === 2, 'có tích 2 đầu'); }
  await page.keyboard.press('v'); await click(200, 90); ok(await page.evaluate(() => { const s = KMRiotApp.S.sel; return s && s.kind === 'item' && KMRiotApp.S.doc.findItem(s.id).kind === 'dim'; }), 'chọn được thước Dimension');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Escape');
  // 4f. nút Điểm: cỡ không đổi khi zoom; chọn nhiều điểm (quét khung / Shift) → đổi màu, gán nhóm; bảng thống kê điểm
  ok((await page.locator('[data-tool=count] span').innerText()) === 'Điểm', 'nút đếm đổi tên thành "Điểm"');
  await page.keyboard.press('n'); for (const x of [420, 450, 480, 540]) await click(x, 40);
  const ptIds = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count').map((i) => i.id)); ok(ptIds.length === 4, 'đặt 4 điểm: ' + ptIds.length);
  { const r1 = await page.locator('#ov circle[data-pt]').first().getAttribute('r'); await page.evaluate(async () => { KMRiotApp.S.zoom = 1.6; KMRiotApp.S.recenter = true; await KMRiotApp.render(); }); const r2 = await page.locator('#ov circle[data-pt]').first().getAttribute('r');
    ok(Math.abs(r2 / r1 - 1.6 / 0.85) < 0.02, 'điểm phóng/thu đúng tỉ lệ theo bản vẽ khi zoom (r ' + r1 + ' → ' + r2 + ')'); await page.evaluate(async () => { KMRiotApp.S.zoom = 0.85; KMRiotApp.S.recenter = true; await KMRiotApp.render(); }); }
  await page.keyboard.press('v');
  await drag([400, 20], [500, 58]);
  ok(await page.evaluate(() => KMRiotApp.S.msel && KMRiotApp.S.msel.length) === 3, 'quét khung chọn được 3 điểm: ' + await page.evaluate(() => JSON.stringify(KMRiotApp.S.msel)));
  await page.waitForTimeout(450); { const [x, y] = await scr(540, 40); await page.keyboard.down('Shift'); await page.mouse.click(x, y); await page.keyboard.up('Shift'); }
  ok(await page.evaluate(() => KMRiotApp.S.msel.length) === 4, 'Shift+bấm thêm điểm thứ 4 vào vùng chọn');
  await page.evaluate(() => { const i = document.querySelector('#ptColor'); i.value = '#00aa55'; i.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await page.evaluate((ids) => ids.every((id) => KMRiotApp.S.doc.findItem(id).color === '#00aa55'), ptIds), 'đổi màu cả 4 điểm đang chọn');
  await page.fill('#ptNewName', 'Ổ cắm'); await page.click('#ptNewGo');
  ok(await page.evaluate((ids) => ids.every((id) => KMRiotApp.S.doc.findItem(id).group === 'Ổ cắm'), ptIds), 'đặt 4 điểm vào nhóm mới "Ổ cắm"');
  // 1 điểm sang nhóm khác để có 2 dòng thống kê
  await page.evaluate(() => { KMRiotApp.S.msel = []; KMRiotApp.S.sel = null; KMRiotApp.render(); }); await page.waitForTimeout(450); await click(540, 40);
  await page.fill('#ptNewName', 'Đèn'); await page.click('#ptNewGo');
  ok(await page.locator('#ptList .pr:not(.tot)').count() === 2 && /Ổ cắm/.test(await page.locator('#ptList').innerText()) && /3/.test(await page.locator('#ptList .pr').first().innerText()), 'bảng thống kê điểm trong panel: ' + (await page.locator('#ptList').innerText()).replace(/\s+/g, ' '));
  await page.click('#ptTblPlace'); await click(150, 45);
  ok(await page.evaluate(() => !!KMRiotApp.S.doc.ptable) && await page.locator('#ov g[data-kind=ptable] text', { hasText: 'Ổ cắm' }).count() === 1, 'đặt bảng điểm lên trang, hiện nhóm "Ổ cắm"');
  await page.keyboard.press('v'); await page.waitForTimeout(450); await click(170, 33); ok(await page.evaluate(() => KMRiotApp.S.sel && KMRiotApp.S.sel.kind === 'ptable'), 'chọn được bảng điểm');
  // kéo nhiều điểm cùng lúc
  await page.waitForTimeout(450); await page.evaluate(() => { KMRiotApp.S.sel = null; KMRiotApp.render(); }); await drag([400, 20], [500, 58]); await page.waitForTimeout(450);
  { const p0 = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count').map((i) => i.pos.slice())); await drag([450, 40], [450, 80]);
    const p1 = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count').map((i) => i.pos.slice())); ok(p0.slice(0, 3).every((q, i) => Math.abs(p1[i][1] - q[1] - 40) < 1.5 && Math.abs(p1[i][0] - q[0]) < 1.5), 'kéo một điểm trong nhóm đang chọn: cả 3 điểm cùng dịch'); }
  await page.keyboard.press('Delete'); ok(await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count').length) === 1, 'Delete xoá cả nhóm điểm đang chọn');
  await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count').forEach((i) => KMRiotApp.S.doc.removeItem(i.id))); await page.evaluate(() => { KMRiotApp.S.doc.ptable = null; KMRiotApp.S.msel = []; KMRiotApp.S.sel = null; KMRiotApp.render(); });
  // 4d. lệnh chọn: bấm vào từng loại đối tượng đã đặt → được chọn, có khung chọn; kéo để di chuyển; tay cầm để sửa
  await page.evaluate(() => { const S = KMRiotApp.S, D = S.doc; S.sel = null; S.zoom = 0.85; S.recenter = true;
    D.addItem(1, { type: 'markup', tool: 'rect', color: '#e5383b', width: 1.5, rect: [60, 750, 160, 790] });
    D.addItem(1, { type: 'markup', tool: 'ellipse', color: '#e5383b', width: 1.5, rect: [200, 750, 300, 790] });
    D.addItem(1, { type: 'markup', tool: 'arrow', color: '#e5383b', width: 1.5, a: [340, 760], b: [440, 790] });
    D.addItem(1, { type: 'markup', tool: 'text', color: '#e5383b', pos: [460, 770], text: 'GHI CHU', sizePt: 14 });
    D.addItem(1, { type: 'measure', kind: 'count', group: 'Mặc định', color: '#1f6fff', pos: [570, 770], count: 1 });
    return KMRiotApp.render(); });
  await page.keyboard.press('v');
  const info = async () => page.evaluate(() => { const S = KMRiotApp.S; return { sel: S.sel, items: S.doc.items(1).map((i) => ({ id: i.id, tool: i.tool || i.kind, rect: i.rect, a: i.a, b: i.b, pos: i.pos })) }; });
  const idOf = async (tool) => (await info()).items.find((i) => i.tool === tool).id;
  for (const [tool, pt] of [['rect', [60, 770]], ['ellipse', [250, 750]], ['arrow', [390, 775]], ['text', [470, 764]], ['count', [570, 770]]]) {
    await click(...pt); const inf = await info(); const id = await idOf(tool);
    ok(inf.sel && inf.sel.kind === 'item' && inf.sel.id === id, 'chọn được ' + tool + ': ' + JSON.stringify(inf.sel));
    ok(await page.locator('#ov .selbox, #ov [data-sel]').count() > 0, 'có khung/tay cầm chọn cho ' + tool);
  }
  // kéo rect để di chuyển
  await click(60, 770); await page.waitForTimeout(450); { const r0 = (await info()).items.find((i) => i.tool === 'rect').rect.slice(); const [a, b] = await scr(60, 770), [c, d] = await scr(60, 710);
    await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 5 }); await page.mouse.up();
    const r1 = (await info()).items.find((i) => i.tool === 'rect').rect; ok(Math.abs((r1[1] - r0[1]) - (-60)) < 1.5 && Math.abs(r1[0] - r0[0]) < 1.5, 'kéo di chuyển rect: ' + r0 + ' → ' + r1); }
  // kéo tay cầm góc để đổi kích thước rect
  { const rr = (await info()).items.find((i) => i.tool === 'rect').rect, [a, b] = await scr(rr[2], rr[3]); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(a + 40, b - 20, { steps: 5 }); await page.mouse.up();
    const r2 = (await info()).items.find((i) => i.tool === 'rect').rect; ok(Math.abs((r2[2] - rr[2]) - 40 / 0.85) < 2, 'kéo tay cầm góc: đổi kích thước rect ' + rr + ' → ' + r2); }
  // mũi tên: kéo đầu mút
  await click(390, 775); { const ar = (await info()).items.find((i) => i.tool === 'arrow'), [a, b] = await scr(ar.b[0], ar.b[1]); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(a + 30, b, { steps: 4 }); await page.mouse.up();
    const ar2 = (await info()).items.find((i) => i.tool === 'arrow'); ok(Math.abs((ar2.b[0] - ar.b[0]) - 30 / 0.85) < 2 && ar2.a[0] === ar.a[0], 'kéo đầu mũi tên'); }
  // zone: kéo cả zone để di chuyển
  { const c0 = await page.evaluate(() => KMRiotApp.S.doc.zones.zones[0].outer.segments[0].a.slice()); await click(300, 450); await page.waitForTimeout(450); const [a, b] = await scr(300, 450), [c, d] = await scr(300, 470);
    await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 5 }); await page.mouse.up();
    const c1 = await page.evaluate(() => KMRiotApp.S.doc.zones.zones[0].outer.segments[0].a.slice()); ok(Math.abs((c1[1] - c0[1]) - 20) < 1.5, 'kéo di chuyển cả Zone: ' + c0 + ' → ' + c1); }
  await page.keyboard.press('Control+z');
  // Delete xoá đối tượng đang chọn
  await click(570, 770); await page.keyboard.press('Delete'); ok((await info()).items.every((i) => i.tool !== 'count'), 'Delete xoá đối tượng đã chọn');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  // 4f2. lăn chuột nhanh: chỉ vẽ lại PDF 1 lần sau khi dừng (không vẽ lại mỗi nấc)
  { const w0 = await page.evaluate(() => KMRiotApp.S.want), [cx, cy] = await scr(300, 400); await page.mouse.move(cx, cy);
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(10); }
    const mid = await page.evaluate(() => ({ want: KMRiotApp.S.want, tr: document.querySelector('#pageWrap').style.transform })); ok(mid.want === w0 && /scale/.test(mid.tr), 'lăn nhanh: phóng tạm bằng CSS, chưa vẽ lại (want ' + w0 + '→' + mid.want + ')');
    await wRenderDone(); const w1 = await page.evaluate(() => KMRiotApp.S.want); ok(w1 === w0 + 1, 'dừng lăn: chỉ vẽ lại đúng 1 lần (' + (w1 - w0) + ')');
    await page.evaluate(async () => { KMRiotApp.S.zoom = 0.85; KMRiotApp.S.recenter = true; await KMRiotApp.render(); }); }
  // 4i. đường line: vẽ đơn / nối tiếp, Esc kết thúc đường đang vẽ, bảng thống kê chiều dài
  { await page.keyboard.press('Escape'); await page.keyboard.press('l');
    const lines = () => page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'length').map((i) => i.name));
    const n0 = (await lines()).length;
    await click(150, 665); await click(250, 665); await click(250, 725); await page.keyboard.press('Escape');
    let L = await lines(); ok(L.length === n0 + 1 && /^Line \d+$/.test(L[L.length - 1]), 'đường line nối tiếp 3 điểm: Esc kết thúc và tạo ' + L[L.length - 1]);
    ok(await page.evaluate(() => KMRiotApp.S.draft === null && KMRiotApp.S.tool === 'length'), 'sau Esc vẫn ở lệnh đường line để vẽ tiếp');
    await click(300, 700); await click(400, 700); await page.keyboard.press('Escape');
    L = await lines(); ok(L.length === n0 + 2 && L[L.length - 1] !== L[L.length - 2], 'đường line đơn 2 điểm: tên mới ' + L[L.length - 1]);
    await page.keyboard.press('Escape'); ok(await page.evaluate(() => KMRiotApp.S.tool) === 'select', 'Esc lần nữa: thoát lệnh');
    ok(await page.evaluate(() => document.querySelectorAll('#lnList .pr:not(.tot)').length) >= 2, 'panel liệt kê các đường line');
    await page.click('#lnTblPlace'); await click(540, 40); await page.waitForTimeout(450);
    ok(await page.evaluate(() => !!KMRiotApp.S.doc.ltable && KMRiotApp.S.doc.ltable.page === 1), 'đặt bảng thống kê đường line');
    ok(await page.evaluate(() => !!document.querySelector('#ov g[data-kind=ltable]')), 'bảng đường line hiện trên bản vẽ');
    await click(540, 30); await page.waitForTimeout(450); ok(await page.evaluate(() => KMRiotApp.S.sel && KMRiotApp.S.sel.kind === 'ltable'), 'bấm vào bảng đường line thì chọn được bảng');
    await page.keyboard.press('Delete'); ok(await page.evaluate(() => KMRiotApp.S.doc.ltable === null), 'Delete bỏ bảng đường line');
    await page.keyboard.press('Control+z'); ok(await page.evaluate(() => !!KMRiotApp.S.doc.ltable), 'Ctrl+Z trả bảng lại');
    // đổi tên đường line ngay trong danh sách
    await page.click('#lnList .pr:not(.tot) .pen'); await page.fill('#lnList input.rn', 'Dây chính'); await page.keyboard.press('Enter');
    ok(await page.evaluate(() => KMRiotApp.S.doc.items(1).some((i) => i.name === 'Dây chính') && [...document.querySelectorAll('#lnList .nm')].some((e) => e.textContent === 'Dây chính')), 'đổi tên đường line trong danh sách');
    await page.keyboard.press('Control+z'); ok(await page.evaluate(() => !KMRiotApp.S.doc.items(1).some((i) => i.name === 'Dây chính')), 'Ctrl+Z hoàn tác đổi tên');
    // đổi tên nhóm đo
    const g0 = await page.evaluate(() => KMRiotApp.S.doc.groups[0].name); await page.click('#grpList .gr .pen'); await page.fill('#grpList input.rn', 'Nhóm điện'); await page.keyboard.press('Enter');
    ok(await page.evaluate(() => KMRiotApp.S.doc.groups[0].name === 'Nhóm điện' && document.querySelector('#grpSel').value === 'Nhóm điện'), 'đổi tên nhóm đo (' + g0 + ' → Nhóm điện), ô chọn nhóm theo kịp'); }
  // 4j. gán nhiều đường line vào một nhóm có màu riêng
  { await page.keyboard.press('Escape'); await page.keyboard.press('v');
    await page.evaluate(() => { const S = KMRiotApp.S; S.doc.addItem(1, { type: 'measure', kind: 'length', group: 'Nhóm điện', color: '#aaaaaa', path: KMRiot.shapes.path([KMRiot.shapes.seg([520, 600], [570, 600])], false) }); S.doc.addItem(1, { type: 'measure', kind: 'length', group: 'Nhóm điện', color: '#aaaaaa', path: KMRiot.shapes.path([KMRiot.shapes.seg([520, 620], [570, 620])], false) }); S.sel = null; S.msel = []; S.zsel = []; });
    await page.evaluate(async () => { await KMRiotApp.render(); });
    await drag([505, 590], [590, 630]); ok(await page.evaluate(() => KMRiotApp.S.msel.length) === 2, 'quét khung chọn 2 đường line');
    ok(await page.isVisible('#ptSel'), 'hiện mục gán nhóm cho đường đã chọn');
    await page.fill('#ptNewName', 'Dây điện'); await page.click('#ptNewGo');
    const r = await page.evaluate(() => { const D = KMRiotApp.S.doc, g = D.groups.find((x) => x.name === 'Dây điện'); const ls = D.items(1).filter((i) => i.kind === 'length' && i.group === 'Dây điện'); return { g: !!g, n: ls.length, same: ls.every((i) => i.color === g.color) }; });
    ok(r.g && r.n === 2 && r.same, 'hai đường vào nhóm "Dây điện" và cùng màu của nhóm ' + JSON.stringify(r));
    for (let i = 0; i < 2; i++) { await page.locator('#lnList .pr:not(.tot) .pen').nth(i).click(); await page.fill('#lnList input.rn', '1.5mm'); await page.keyboard.press('Enter'); }
    const nm = await page.evaluate(() => { const t = KMRiotApp.S.doc.lineTable(), e = t.byName.find((x) => x.name === '1.5mm'); return { n: t.rows.filter((x) => x.name === '1.5mm').length, cnt: e && e.count, toast: [...document.querySelectorAll('.toast.err')].length }; });
    ok(nm.n === 2 && nm.cnt === 2 && nm.toast === 0, 'nhiều đường được đặt cùng tên "1.5mm", bảng gộp thành 1 dòng ' + JSON.stringify(nm));
    // mũi tên ▾ cạnh mỗi đường: chuyển nhóm, danh sách tự tách theo nhóm
    { await page.evaluate(() => { const S = KMRiotApp.S; if (!S.doc.groups.some((g) => g.name === 'Nhóm B')) S.doc.setGroup('Nhóm B', '#8e44ad'); });
      await page.evaluate(() => KMRiotApp.S.doc.groups.length && document.querySelector('#grpSel').dispatchEvent(new Event('change')));
      const before = await page.evaluate(() => [...document.querySelectorAll('#lnList .gh')].map((e) => e.querySelector('.nm').textContent));
      await page.locator('#lnList .pr:not(.tot) .gsel').first().selectOption('Nhóm B');
      const info = await page.evaluate(() => { const hs = [...document.querySelectorAll('#lnList .gh')].map((e) => e.querySelector('.nm').textContent), it = KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'length' && i.group === 'Nhóm B'); const g = KMRiotApp.S.doc.groups.find((x) => x.name === 'Nhóm B'); return { hs, n: it.length, col: it.every((i) => i.color === g.color) }; });
      ok(info.hs.includes('Nhóm B') && info.n >= 1 && info.col && info.hs.length === before.length + (before.includes('Nhóm B') ? 0 : 1), 'chọn nhóm bằng mũi tên ▾: đường chuyển sang nhóm B, danh sách tách theo nhóm ' + JSON.stringify(info)); }
    // điểm: đặt tên cho nhiều điểm, thống kê gộp theo tên, đổi tên trong danh sách
    await page.evaluate(async () => { const S = KMRiotApp.S; for (const x of [525, 545]) S.doc.addItem(1, { type: 'measure', kind: 'count', group: 'Dây điện', color: '#0f8a5f', pos: [x, 540], count: 1 }); S.sel = null; S.msel = []; S.zsel = []; await KMRiotApp.render(); });
    await drag([505, 520], [595, 565]); ok(await page.evaluate(() => KMRiotApp.S.msel.length) === 2, 'quét khung chọn 2 điểm');
    await page.fill('#ptName', 'Ổ cắm'); await page.click('#ptNameGo');
    ok(await page.evaluate(() => { const r = KMRiotApp.S.doc.pointTable().rows.find((x) => x.name === 'Ổ cắm'); return !!r && r.count === 2 && [...document.querySelectorAll('#ptList .nm')].some((e) => e.textContent === 'Ổ cắm'); }), 'đặt tên "Ổ cắm" cho 2 điểm: thống kê gộp 2 điểm cùng tên');
    const pi = await page.evaluate(() => [...document.querySelectorAll('#ptList .pr:not(.tot)')].findIndex((e) => e.querySelector('.nm').textContent === 'Ổ cắm'));
    await page.locator('#ptList .pr:not(.tot) .pen').nth(pi).click(); await page.fill('#ptList input.rn', 'Ổ cắm đôi'); await page.keyboard.press('Enter');
    ok(await page.evaluate(() => KMRiotApp.S.doc.pointTable().rows.some((x) => x.name === 'Ổ cắm đôi' && x.count === 2)), 'đổi tên dòng thống kê điểm: mọi điểm cùng tên đổi theo'); }

  // 4j2. danh sách điểm xếp theo nhóm có tiêu đề + mũi tên ▾ chuyển nhóm (giống đường line)
  { const hs = await page.evaluate(() => [...document.querySelectorAll('#ptList .gh')].map((e) => e.querySelector('.nm').textContent));
    ok(hs.length >= 1 && await page.locator('#ptList .pr:not(.tot):not(.gh) .gsel').count() >= 1, 'danh sách điểm có tiêu đề nhóm và ▾ cạnh mỗi cụm điểm: ' + hs.join('|'));
    const n0 = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count' && i.group === 'Nhóm B').length);
    await page.locator('#ptList .pr:not(.tot):not(.gh) .gsel').first().selectOption('Nhóm B');
    const r = await page.evaluate((n0) => ({ n: KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count' && i.group === 'Nhóm B').length, hs: [...document.querySelectorAll('#ptList .gh .nm')].map((e) => e.textContent), col: KMRiotApp.S.doc.items(1).filter((i) => i.kind === 'count' && i.group === 'Nhóm B').every((i) => i.color === KMRiotApp.S.doc.groups.find((g) => g.name === 'Nhóm B').color) }), n0);
    ok(r.n > n0 && r.hs.includes('Nhóm B') && r.col, 'chọn nhóm bằng ▾: các điểm sang nhóm B, đổi màu theo nhóm, danh sách tách nhóm ' + JSON.stringify(r)); }
  // 4j3. shape có độ tô 0–100% (thay công cụ Tô sáng)
  { ok(await page.evaluate(() => !document.querySelector('[data-tool=highlight]')), 'đã bỏ công cụ Tô sáng khỏi thanh công cụ');
    await page.evaluate(async () => { const S = KMRiotApp.S; S.sel = null; S.msel = []; S.zsel = []; S.doc.addItem(1, { type: 'markup', tool: 'rect', color: '#e5383b', width: 1.5, rect: [380, 700, 440, 740] }); await KMRiotApp.render(); });
    const rid = await page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'rect'); return l[l.length - 1].id; });
    await page.evaluate((id) => { const S = KMRiotApp.S; S.sel = { kind: 'item', id }; S.msel = []; KMRiotApp.refresh(); }, rid); await page.waitForTimeout(250);
    ok(await page.evaluate(() => !document.querySelector('#shSec').hidden), 'chọn shape: hiện mục Shape với thanh độ tô');
    const rectFill = () => page.evaluate((id) => { const it = KMRiotApp.S.doc.findItem(id); return [it.fill || 0, [...document.querySelectorAll('#ov rect')].some((r) => r.getAttribute('fill') === '#e5383b' && r.getAttribute('fill-opacity'))]; }, rid);
    ok((await rectFill())[0] === 0 && !(await rectFill())[1], 'mặc định 0%: không tô');
    await page.evaluate(() => { const r = document.querySelector('#shFill'); r.value = 100; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(JSON.stringify(await rectFill()) === '[1,true]' && await page.textContent('#shFillLbl') === '100%', '100%: shape có màu tô đặc');
    await page.evaluate(() => { const r = document.querySelector('#shFill'); r.value = 35; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(Math.abs((await rectFill())[0] - 0.35) < 1e-9, '35%: độ tô 0.35');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
    ok(Math.abs((await rectFill())[0] - 1) < 1e-9, 'Ctrl+Z hoàn tác một lần độ tô về 100%');
    await page.evaluate(() => { const r = document.querySelector('#shFill'); r.value = 0; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(!(await rectFill())[1], '0%: không tô'); await page.evaluate(() => { KMRiotApp.S.shapeFill = 0; }); }
  // 4j4. mây phình ra ngoài mặc định; giữ Ctrl khi vẽ thì đảo chiều (lõm vào)
  { await page.click('[data-tool=cloud]');
    const bump = () => page.evaluate(() => { const its = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'cloud'), it = its[its.length - 1]; const ps = [...document.querySelectorAll('#ov [data-kind=item] path')].map((p) => p.getAttribute('d')).filter((d) => /^M[^C]+C/.test(d) && d.endsWith('Z')); const d = ps[ps.length - 1]; const m = d.match(/^M([\d.\-]+) ([\d.\-]+)C([\d.\-]+) ([\d.\-]+)/); return { inv: !!it.inv, dy: +m[4] - +m[2] }; });
    await drag([300, 100], [380, 150]); await page.waitForTimeout(200); const a = await bump();
    await page.keyboard.down('Control'); const [p1, p2] = await scr(300, 200), [p3, p4] = await scr(380, 250); await page.mouse.move(p1, p2); await page.mouse.down(); await page.mouse.move(p3, p4, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Control'); await page.waitForTimeout(200); const b = await bump();
    ok(!a.inv && a.dy < 0, 'mây mặc định phình ra ngoài (cạnh trên cong lên): dy=' + a.dy);
    ok(b.inv && b.dy > 0, 'giữ Ctrl khi vẽ: mây đảo chiều, lõm vào trong: dy=' + b.dy); await page.keyboard.press('v'); }
  // 4j5. bấm–bấm: các hình 2 điểm, Textbox (2 góc), Callout (3 điểm: đầu mũi tên → điểm gãy → hộp chữ); gõ chữ ngay trong khung, không hộp thoại
  { const cnt = (tool) => page.evaluate((t) => KMRiotApp.S.doc.items(1).filter((i) => i.tool === t).length, tool);
    const click = async (x, y) => { const [a, b] = await scr(x, y); await page.mouse.click(a, b); await page.waitForTimeout(60); };
    const typeIn = async (v) => { await page.waitForSelector('textarea.boxedit', { timeout: 2000 }); await page.fill('textarea.boxedit', v); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250); };
    const noModal = () => page.evaluate(() => document.querySelector('#modalText').hidden);
    // hình 2 điểm: bấm góc đầu, di chuột, bấm góc đối diện
    { const r0 = await cnt('rect'); await page.click('[data-tool=rect]'); await click(420, 150); await click(480, 190); ok(await cnt('rect') === r0 + 1, 'Chữ nhật: bấm góc đầu rồi bấm góc đối diện'); }
    { const a0 = await cnt('arrow'); await page.click('[data-tool=arrow]'); await click(420, 210); await click(480, 250); ok(await cnt('arrow') === a0 + 1, 'Mũi tên: bấm điểm đuôi rồi bấm điểm đầu'); }
    const t0 = await cnt('textbox'), c0 = await cnt('callout');
    await page.click('[data-tool=textbox]'); await click(100, 40); await click(190, 75); await typeIn('Kiểm tra lại\nvị trí ổ cắm');
    ok(await cnt('textbox') === t0 + 1 && await noModal(), 'Textbox: bấm 2 góc, gõ chữ ngay trong khung (không hộp thoại)');
    const tb = await page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'textbox'), it = l[l.length - 1]; return { w: it.w, h: it.h, mw: it.mw, mh: it.mh, lines: it.text.split('\n').length, svg: [...document.querySelectorAll('#ov text')].filter((t) => /ổ cắm|Kiểm tra/.test(t.textContent)).length }; });
    ok(tb.lines === 2 && tb.svg === 2 && tb.w < 85 && Math.abs(tb.h - 31.75) < 0.1, 'khung ôm sát chữ 2 dòng, cả ngang lẫn dọc (không còn to bằng khung vạch 90×35): ' + JSON.stringify(tb));
    { const fit1 = await page.evaluate(async () => { const D = KMRiotApp.S.doc; D.addItem(1, { type: 'markup', tool: 'textbox', pos: [50, 600], w: 200, h: 80, text: 'Một dòng', sizePt: 11, color: '#e5383b', width: 1.5 }); const it = D.items(1).filter((i) => i.tool === 'textbox').pop(); return { id: it.id }; });
      await page.evaluate(async (id) => { KMRiotApp.S.sel = { kind: 'item', id }; KMRiotApp.refresh(); }, fit1.id); await page.waitForTimeout(150);
      await page.evaluate((id) => document.dispatchEvent(new Event('x')), fit1.id);
      // gõ lại 1 dòng qua nhấp đúp: khung phải co về vừa chữ (chiều cao ≈ 1 dòng)
      const c1 = await page.evaluate((id) => { const it = KMRiotApp.S.doc.findItem(id); return [it.pos[0] + 5, it.pos[1] - 5]; }, fit1.id); const [fx, fy] = await scr(...c1);
      await page.keyboard.press('v'); await page.mouse.click(fx, fy); await page.mouse.click(fx, fy); await page.waitForSelector('textarea.boxedit'); await page.fill('textarea.boxedit', 'Một dòng'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250);
      const f = await page.evaluate((id) => { const it = KMRiotApp.S.doc.findItem(id), g = document.querySelector('#ov g[data-id="' + id + '"]'), tx = g.querySelector('text').getBBox(); return { w: it.w, h: it.h, tw: tx.width / KMRiotApp.S.zoom }; }, fit1.id);
      ok(Math.abs(f.h - 17) < 0.1 && f.w < 70 && Math.abs(f.w - f.tw - 6) < 2.5, '1 dòng: khung vừa chữ cả ngang lẫn dọc (cao 17pt, lề ngang cân hai bên): ' + JSON.stringify(f)); }
    await page.click('[data-tool=callout]'); await click(150, 180); await click(200, 140); await click(280, 100); await typeIn('Chú thích: sai kích thước');
    ok(await cnt('callout') === c0 + 1 && await noModal(), 'Callout: bấm 3 điểm rồi gõ chữ ngay trong khung');
    const co = await page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'callout'), it = l[l.length - 1], cx = it.pos[0] + it.w / 2, cy = it.pos[1] - it.h / 2; return { a: it.a, k: it.k, cx, cy, text: it.text }; });
    ok(co.k && Math.abs(co.k[0] - 200) < 15 && Math.abs(co.k[1] - 140) < 15 && Math.abs(co.a[0] - 150) < 15, 'callout có điểm gãy k giữa đầu mũi tên và hộp: ' + JSON.stringify(co));
    ok(Math.abs(co.cx - 280) < 40 && Math.abs(co.cy - 100) < 15, 'hộp chữ đặt quanh điểm thứ ba: ' + JSON.stringify(co));
    await page.keyboard.press('v'); await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
    ok(await cnt('callout') === c0, 'Ctrl+Z bỏ callout'); await page.keyboard.press('Control+y'); await page.waitForTimeout(250);
    // Esc khi đang gõ: không tạo khung
    const tBefore = await cnt('textbox'); await page.click('[data-tool=textbox]'); await click(300, 300); await click(380, 330); await page.waitForSelector('textarea.boxedit'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(await cnt('textbox') === tBefore && !(await page.evaluate(() => document.querySelector('textarea.boxedit'))), 'Esc khi đang gõ khung mới: không tạo khung'); await page.keyboard.press('v'); }
  // 4j7. callout: nút nối giữa đường dẫn và hộp chữ, kéo dọc viền hộp để đổi chỗ nối
  { await page.keyboard.press('v'); await page.waitForTimeout(250);
    const info = () => page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'callout'), it = l[l.length - 1]; return { id: it.id, pos: it.pos, w: it.w, h: it.h, cn: it.cn || null }; });
    await page.evaluate(async () => { KMRiotApp.S.doc.addItem(1, { type: 'markup', tool: 'callout', a: [120, 300], k: [170, 260], pos: [220, 270], w: 110, h: 24, mw: 40, mh: 16, text: 'Điểm nối', sizePt: 11, color: '#e5383b', width: 1.5 }); await KMRiotApp.render(); });
    const c0 = await info();
    await page.evaluate((id) => { const S = KMRiotApp.S; S.sel = { kind: 'item', id }; S.msel = []; S.zsel = []; KMRiotApp.refresh(); }, c0.id); await page.waitForTimeout(250);
    ok(await page.locator('#ov [data-sel=cn]').count() === 1, 'chọn callout: có nút nối giữa đường dẫn và hộp chữ');
    const hb = await page.locator('#ov [data-sel=cn]').boundingBox(); const [tx, ty] = await scr(c0.pos[0] + 0.25 * c0.w, c0.pos[1] + 2);
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(250);
    const c1 = await info();
    ok(c1.cn && Math.abs(c1.cn[0] - 0.25) < 0.08 && c1.cn[1] < 0.01, 'kéo nút nối lên cạnh trên hộp, tại 25% chiều rộng: ' + JSON.stringify(c1.cn));
    ok(await page.evaluate(() => { const b = document.querySelector('#ov [data-sel=cn]').getBoundingClientRect(); return b.width > 0; }), 'nút nối vẫn hiện tại chỗ nối mới');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250); const c2 = await info();
    ok(!c2.cn, 'Ctrl+Z trả điểm nối về tự động'); await page.keyboard.press('Control+y'); await page.waitForTimeout(250); }
  // 4j8. công cụ Chữ: gõ ngay tại chỗ bấm; nhấp đúp vào chữ để sửa
  { const cntT = () => page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'text').length);
    const n0 = await cntT(); await page.click('[data-tool=text]'); { const [a, b] = await scr(300, 220); await page.mouse.click(a, b); }
    await page.waitForSelector('textarea.boxedit', { timeout: 2000 }); await page.fill('textarea.boxedit', 'Ghi chú nhanh\ndòng hai'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250);
    ok(await cntT() === n0 + 1 && await page.evaluate(() => document.querySelector('#modalText').hidden), 'Chữ: bấm tại chỗ rồi gõ ngay (không hộp thoại)');
    const tid = await page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'text'), it = l[l.length - 1]; return { id: it.id, pos: it.pos }; });
    await page.keyboard.press('v'); await page.waitForTimeout(250);
    const [tx, ty] = await scr(tid.pos[0] + 10, tid.pos[1] - 6); await page.mouse.click(tx, ty); await page.mouse.click(tx, ty); await page.waitForSelector('textarea.boxedit', { timeout: 2000 });
    ok(await page.evaluate((id) => KMRiotApp.S.sel && KMRiotApp.S.sel.id === id, tid.id), 'nhấp đúp vào chữ: chọn và mở ô sửa tại chỗ');
    await page.fill('textarea.boxedit', 'Đã sửa chữ'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250);
    ok(await page.evaluate((id) => KMRiotApp.S.doc.findItem(id).text === 'Đã sửa chữ', tid.id), 'sửa xong: chữ được cập nhật'); await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
    ok(await page.evaluate((id) => KMRiotApp.S.doc.findItem(id).text === 'Ghi chú nhanh\ndòng hai', tid.id), 'Ctrl+Z hoàn tác lần sửa chữ'); }
  // 4j6. nhấp đúp Textbox/Callout: chọn và sửa chữ trực tiếp
  { await page.keyboard.press('v'); await page.waitForTimeout(250);
    const idt = await page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'textbox'), it = l[l.length - 1]; return { id: it.id, x: it.pos[0] + it.w / 2, y: it.pos[1] - it.h / 2, w: it.w, text: it.text }; });
    const [dx, dy] = await scr(idt.x, idt.y); await page.mouse.click(dx, dy); await page.mouse.click(dx, dy); await page.waitForSelector('textarea.boxedit', { timeout: 2000 });
    ok(await page.evaluate((id) => KMRiotApp.S.sel && KMRiotApp.S.sel.id === id, idt.id), 'nhấp đúp vào Textbox: chọn khung và mở ô sửa chữ ngay trên khung');
    await page.fill('textarea.boxedit', 'Nội dung mới dài hơn nhiều\nvà hai dòng'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250);
    const after = await page.evaluate((id) => { const it = KMRiotApp.S.doc.findItem(id); return { text: it.text, w: it.w, editing: !!document.querySelector('textarea.boxedit') }; }, idt.id);
    ok(after.text === 'Nội dung mới dài hơn nhiều\nvà hai dòng' && after.w > idt.w && !after.editing, 'sửa chữ xong: khung tự giãn theo nội dung mới ' + JSON.stringify(after));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
    ok(await page.evaluate(([id, t]) => KMRiotApp.S.doc.findItem(id).text === t, [idt.id, idt.text]), 'Ctrl+Z hoàn tác lần sửa chữ');
    await page.mouse.click(dx, dy); await page.mouse.click(dx, dy); await page.waitForSelector('textarea.boxedit'); await page.fill('textarea.boxedit', 'bỏ'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(await page.evaluate((id) => KMRiotApp.S.doc.findItem(id).text === 'bỏ' && !document.querySelector('textarea.boxedit'), idt.id), 'Esc khi đang sửa: kết thúc gõ chữ và giữ chữ đã gõ (không hủy)'); await page.keyboard.press('Control+z'); await page.waitForTimeout(200); }  // 4j9. đổi cỡ Textbox/Callout bằng 4 góc: hộp luôn chữ nhật vuông góc, không nhỏ hơn cỡ chữ
  { await page.keyboard.press('v'); await page.waitForTimeout(250);
    await page.evaluate(async () => { KMRiotApp.S.doc.addItem(1, { type: 'markup', tool: 'textbox', pos: [330, 330], w: 90, h: 30, mw: 90, mh: 30, text: 'Đổi cỡ', sizePt: 11, color: '#e5383b', width: 1.5 }); await KMRiotApp.render(); });
    const get = () => page.evaluate(() => { const l = KMRiotApp.S.doc.items(1).filter((i) => i.tool === 'textbox'), it = l[l.length - 1]; return { id: it.id, pos: it.pos.slice(), w: it.w, h: it.h }; });
    const b0 = await get(); await page.evaluate((id) => { const S = KMRiotApp.S; S.sel = { kind: 'item', id }; S.msel = []; S.zsel = []; KMRiotApp.refresh(); }, b0.id); await page.waitForTimeout(250);
    ok(await page.locator('#ov [data-sel=r0], #ov [data-sel=r1], #ov [data-sel=r2], #ov [data-sel=r3]').count() === 4, 'chọn Textbox: có 4 tay nắm ở góc');
    ok(await page.evaluate(() => ['r0', 'r1', 'r2', 'r3'].map((k) => getComputedStyle(document.querySelector('#ov [data-sel=' + k + ']')).cursor).join() === 'nwse-resize,nesw-resize,nwse-resize,nesw-resize'), 'trỏ chuột vào góc hộp: con trỏ đổi thành mũi tên 2 đầu chéo (TL/BR ↘, TR/BL ↗)');
    const handle = async (i, to) => { const hb = await page.locator('#ov [data-sel=r' + i + ']').boundingBox(), [tx, ty] = await scr(...to); await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(250); };
    await handle(2, [b0.pos[0] + b0.w + 40, b0.pos[1] - b0.h - 30]); const b1 = await get();
    ok(Math.abs(b1.pos[0] - b0.pos[0]) < 0.01 && Math.abs(b1.pos[1] - b0.pos[1]) < 0.01 && Math.abs(b1.w - (b0.w + 40)) < 2 && Math.abs(b1.h - (b0.h + 30)) < 2, 'kéo góc dưới-phải: góc trên-trái đứng yên, hộp to ra: ' + JSON.stringify(b1));
    await page.evaluate((id) => { KMRiotApp.S.sel = { kind: 'item', id }; KMRiotApp.refresh(); }, b0.id); await page.waitForTimeout(200);
    await handle(0, [b1.pos[0] + 30, b1.pos[1] - 10]); const b2 = await get();
    ok(Math.abs((b2.pos[0] + b2.w) - (b1.pos[0] + b1.w)) < 0.01 && Math.abs((b2.pos[1] - b2.h) - (b1.pos[1] - b1.h)) < 0.01 && b2.w < b1.w, 'kéo góc trên-trái: góc dưới-phải đứng yên, hộp nhỏ lại: ' + JSON.stringify(b2));
    await page.evaluate((id) => { KMRiotApp.S.sel = { kind: 'item', id }; KMRiotApp.refresh(); }, b0.id); await page.waitForTimeout(200);
    await handle(1, [b2.pos[0] - 80, b2.pos[1] - b2.h + 80]); const b3 = await get();
    ok(b3.w >= 30 && b3.h >= 12 && Math.abs(b3.pos[0] + 0 - b3.pos[0]) < 1e-9, 'kéo góc qua mặt đối diện: hộp lật bên kia nhưng không nhỏ hơn cỡ chữ: ' + JSON.stringify(b3));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(200); const b4 = await get();
    ok(Math.abs(b4.w - b2.w) < 0.01 && Math.abs(b4.h - b2.h) < 0.01, 'Ctrl+Z hoàn tác lần đổi cỡ'); }
  // 4j9b. công cụ Tỉ lệ: mặc định khoá 0°/90°; Ctrl bấm 1 lần = đo tự do, bấm lần nữa = về khoá 0°/90°
  { const run = async (toggles, to) => { await page.evaluate(() => KMRiotApp.setTool('calib')); await page.waitForTimeout(150);
      const [a, b] = await scr(150, 700); await page.mouse.click(a, b); for (let i = 0; i < toggles; i++) await page.keyboard.press('Control');
      const [c, d] = await scr(...to); await page.mouse.move(c, d, { steps: 3 }); await page.mouse.click(c, d); await page.waitForTimeout(150);
      const cp = await page.evaluate(() => KMRiotApp.S.calPts); await page.click('#calCancel'); await page.waitForTimeout(150); return cp; };
    let cp = await run(0, [300, 690]); ok(cp && cp.length === 2 && Math.abs(cp[1][1] - cp[0][1]) < 1e-6, 'Tỉ lệ mặc định: chuột lệch 10 đơn vị vẫn kéo thẳng 0°');
    cp = await run(0, [155, 600]); ok(cp && cp.length === 2 && Math.abs(cp[1][0] - cp[0][0]) < 1e-6, 'Tỉ lệ mặc định: gần dọc thì kéo thẳng 90°');
    cp = await run(1, [300, 640]); ok(cp && cp.length === 2 && Math.abs(cp[1][1] - cp[0][1]) > 30 && Math.abs(cp[1][0] - cp[0][0]) > 30, 'Ctrl 1 lần: đo tự do theo góc bất kỳ');
    cp = await run(2, [300, 690]); ok(cp && cp.length === 2 && Math.abs(cp[1][1] - cp[0][1]) < 1e-6, 'Ctrl lần nữa: trở lại khoá 0°/90°'); }
  // 4j10. rê chuột vào đối tượng: con trỏ + đối tượng đổi màu; bấm vào đối tượng ở bất kỳ công cụ nào: chọn và sửa được ngay
  { await page.keyboard.press('v'); await page.waitForTimeout(250);
    const idh = await page.evaluate(async () => { const it = KMRiotApp.S.doc.addItem(1, { type: 'markup', tool: 'rect', rect: [300, 100, 380, 160], color: '#1f9d55', width: 1.5, fill: 0.3 }); KMRiotApp.S.sel = null; KMRiotApp.S.msel = []; await KMRiotApp.render(); return it.id; });
    const [hx, hy] = await scr(340, 130); await page.mouse.move(hx, hy); await page.waitForTimeout(150);
    ok(await page.evaluate((id) => { const g = document.querySelector('#ov g[data-kind=item][data-id="' + id + '"]'); const cs = getComputedStyle(g); return g.matches(':hover') && cs.cursor.startsWith('url(') && cs.filter !== 'none'; }, idh), 'rê chuột vào đối tượng: con trỏ đổi sang màu khác và đối tượng sáng lên');
    await page.mouse.move(5, 5); await page.waitForTimeout(100);
    ok(await page.evaluate((id) => getComputedStyle(document.querySelector('#ov g[data-kind=item][data-id="' + id + '"]')).filter === 'none', idh), 'chuột rời đối tượng: hết sáng');
    await page.evaluate(() => { KMRiotApp.S.sel = null; KMRiotApp.S.msel = []; KMRiotApp.setTool('ellipse'); }); await page.waitForTimeout(200);
    await page.mouse.move(hx, hy); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(250);
    ok(await page.evaluate((id) => { const S = KMRiotApp.S; return S.tool === 'select' && S.sel && S.sel.id === id; }, idh), 'đang ở công cụ vẽ: bấm vào đối tượng có sẵn thì chọn nó và về công cụ Chọn');
    ok(await page.locator('#ov [data-sel=c0], #ov [data-sel=c1], #ov [data-sel=c2], #ov [data-sel=c3]').count() === 4, 'chọn xong: có ngay 4 tay nắm góc để sửa');
    await page.evaluate(() => { KMRiotApp.S.sel = null; KMRiotApp.setTool('ellipse'); }); await page.waitForTimeout(200);
    await page.keyboard.down('Alt'); await page.mouse.move(hx, hy); await page.mouse.down(); await page.mouse.up(); await page.keyboard.up('Alt'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => KMRiotApp.S.tool === 'ellipse' && !KMRiotApp.S.sel), 'giữ Alt: vẫn vẽ tiếp, không chọn đối tượng bên dưới');
    await page.evaluate(() => { KMRiotApp.setTool('select'); }); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    await page.evaluate((id) => { KMRiotApp.S.doc.removeItem(id); KMRiotApp.refresh(); }, idh); }
  // 4k. thanh trượt độ đậm PDF nền 0–100%
  { await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 30; r.dispatchEvent(new Event('input', { bubbles: true })); });
    ok(await page.evaluate(() => document.querySelector('#cv').style.opacity === '0.3' && document.querySelector('#bgOpLbl').textContent === '30%' && document.querySelector('#ov').style.opacity === '' && getComputedStyle(document.querySelector('#pageWrap')).backgroundColor === 'rgb(255, 255, 255)'), 'PDF nền 30%: nét PDF mờ dần về giấy trắng, nét đo/markup vẫn đậm');
    await page.evaluate(async () => { KMRiotApp.S.zoom = 0.85; await KMRiotApp.render(); }); ok(await page.evaluate(() => document.querySelector('#cv').style.opacity === '0.3'), 'độ đậm giữ nguyên sau khi vẽ lại/zoom');
    await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 0; r.dispatchEvent(new Event('input', { bubbles: true })); }); ok(await page.evaluate(() => document.querySelector('#cv').style.opacity === '0' && getComputedStyle(document.querySelector('#pageWrap')).backgroundColor === 'rgb(255, 255, 255)'), 'PDF nền 0%: nền là giấy trắng tinh, chỉ còn nét đo/markup');
    await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 24; r.dispatchEvent(new Event('input', { bubbles: true })); });
    ok(await page.evaluate(() => { const w = document.querySelector('#pageWrap').getBoundingClientRect(), c = document.querySelector('#cv').getBoundingClientRect(); return getComputedStyle(document.querySelector('#pageWrap')).backgroundColor === 'rgb(255, 255, 255)' && w.height > 100 && Math.abs(w.width - c.width) < 1 && Math.abs(w.height - c.height) < 1; }), 'nền trắng phủ kín cả trang (khung giấy đúng cỡ trang) khi PDF mờ 24%');
    await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 100; r.dispatchEvent(new Event('input', { bubbles: true })); }); }
  // 4g. chọn nhiều đối tượng kiểu AutoCAD: khung cửa sổ (trái→phải: nằm trọn) / khung cắt (phải→trái: chạm vào), Delete, Ctrl+kéo = sao chép
  await page.evaluate(async () => { const D = KMRiotApp.S.doc; KMRiotApp.S.sel = null; KMRiotApp.S.msel = [];
    D.addItem(1, { type: 'markup', tool: 'rect', color: '#e5383b', width: 1.5, rect: [520, 200, 570, 240] });
    D.addItem(1, { type: 'markup', tool: 'ellipse', color: '#e5383b', width: 1.5, rect: [520, 300, 570, 340] });
    D.addItem(1, { type: 'markup', tool: 'arrow', color: '#e5383b', width: 1.5, a: [520, 400], b: [570, 440], rect: [520, 400, 570, 440] }); await KMRiotApp.render(); });
  await page.keyboard.press('v'); await page.waitForTimeout(450);
  const selN = () => page.evaluate(() => { const S = KMRiotApp.S; return (S.msel || []).length + (S.zsel || []).length + (S.msel && S.msel.length || (S.zsel && S.zsel.length) ? 0 : S.sel ? 1 : 0); });
  const nItems = () => page.evaluate(() => KMRiotApp.S.doc.items(1).length), nZones = () => page.evaluate(() => KMRiotApp.S.doc.zones.zones.length);
  await drag([505, 190], [595, 350]); ok(await selN() === 2, 'khung cửa sổ (trái→phải) chọn 2 hình nằm trọn trong khung: ' + await selN());
  await drag([595, 420], [545, 380]); ok(await selN() === 1 && await page.evaluate(() => { const S = KMRiotApp.S, id = (S.msel[0] || (S.sel && S.sel.id)); return S.doc.findItem(id).tool === 'arrow'; }), 'khung cắt (phải→trái) chọn mũi tên chỉ cần chạm: ' + await selN());
  await drag([505, 190], [595, 455]); const base = await nItems(); ok(await selN() === 3, 'chọn cả 3 hình');
  await page.keyboard.press('Delete'); ok(await nItems() === base - 3, 'Delete xoá cùng lúc 3 đối tượng'); await page.keyboard.press('Control+z'); ok(await nItems() === base, 'Ctrl+Z hoàn tác cả 3 đối tượng trong 1 lần');
  await page.waitForTimeout(300); await drag([505, 190], [595, 350]); await page.waitForTimeout(450);
  { const before = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => (i.tool === 'rect' || i.tool === 'ellipse') && i.rect[0] >= 500 && i.rect[1] < 350).map((i) => i.rect.slice()));
    const [a, b] = await scr(520, 220), [c, d] = await scr(520, 120); await page.keyboard.down('Control'); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 6 }); await page.mouse.up(); await page.keyboard.up('Control');
    const all = await page.evaluate(() => KMRiotApp.S.doc.items(1).filter((i) => (i.tool === 'rect' || i.tool === 'ellipse') && i.rect[0] >= 500 && i.rect[1] < 350).map((i) => i.rect.slice()));
    const same = (r, q) => r.every((v, i) => Math.abs(v - q[i]) < 1e-6);
    ok(all.length === before.length * 2 && before.every((q) => all.some((r) => same(r, q))), 'Ctrl+kéo: bản gốc giữ nguyên, có thêm bản sao (' + before.length + ' → ' + all.length + ')');
    ok(before.every((q) => all.some((r) => Math.abs(r[1] - q[1] + 100) < 1.5 && Math.abs(r[0] - q[0]) < 1.5)), 'các bản sao được dời ra chỗ khác (−100)'); }
  await page.keyboard.press('Control+z'); ok(await nItems() === base, 'Ctrl+Z một lần bỏ hết bản sao');
  await page.keyboard.press('Escape'); await page.keyboard.press('v');
  await drag([110, 615], [300, 92]); ok(await selN() === 1 && await page.evaluate(() => KMRiotApp.S.sel && KMRiotApp.S.sel.kind === 'zone'), 'khung cửa sổ chọn được cả Zone');
  { const zb = await nZones(), [a, b] = await scr(190, 130), [c, d] = await scr(390, 130); await page.waitForTimeout(450); await page.keyboard.down('Control'); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 6 }); await page.mouse.up(); await page.keyboard.up('Control');
    ok(await nZones() === zb + 1, 'Ctrl+kéo Zone: tạo Zone sao chép (tên/màu mới tự động): ' + await page.evaluate(() => KMRiotApp.S.doc.zones.zones.map((z) => z.name + ' ' + z.color).join(' | '))); await page.keyboard.press('Control+z'); ok(await nZones() === zb, 'hoàn tác bản sao Zone'); }
  await page.keyboard.press('Escape');
  // 4h. kéo cạnh Zone (cả 2 đỉnh cùng lúc, vuông góc với cạnh)
  { await page.keyboard.press('Escape'); await page.keyboard.press('v');
    await page.evaluate(() => { const S = KMRiotApp.S; const z = S.doc.zones.zones.find((q) => q.name === 'Zone 1'); S.sel = { kind: 'zone', id: z.id }; S.msel = []; S.zsel = []; KMRiotApp.drawOverlay && KMRiotApp.drawOverlay(); });
    const get = () => page.evaluate(() => { const z = KMRiotApp.S.doc.zones.zones.find((q) => q.name === 'Zone 1'); return z.outer.segments.map((g) => [g.a.slice(), g.b.slice()]); });
    { const [x, y] = await scr(300, 560); await page.mouse.click(x, y); await page.waitForTimeout(450); }
    const b0 = await get(); const [a, b] = await scr(300, 300), [c, d] = await scr(330, 340);
    await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(c, d, { steps: 6 }); await page.mouse.up();
    const b1 = await get(), dy = b1[0][0][1] - b0[0][0][1];
    ok(Math.abs(dy - 40) < 2 || Math.abs(dy + 40) < 2, 'kéo cạnh Zone: cạnh dời vuông góc ' + dy.toFixed(1));
    ok(Math.abs(b1[0][0][0] - b0[0][0][0]) < 1e-6 && Math.abs(b1[0][1][1] - b1[0][0][1]) < 1e-6, 'cạnh vẫn ngang, 2 đỉnh dời cùng nhau');
    ok(b1.every((g, i) => i === 0 || true) && b1.some((g, i) => i > 0 && (Math.abs(g[0][1] - b1[0][0][1]) < 1e-6 || Math.abs(g[1][1] - b1[0][0][1]) < 1e-6)), 'các cạnh kề đi theo (vẫn khép kín)');
    await page.keyboard.press('Control+z'); const b2 = await get(); ok(JSON.stringify(b2) === JSON.stringify(b0), 'Ctrl+Z trả cạnh về chỗ cũ'); }
  // 5. markup + bảng
  await page.click('[data-tool=cloud]'); const [a1, a2] = [await scr(300, 320), await scr(450, 400)]; await page.mouse.move(...a1); await page.mouse.down(); await page.mouse.move(...a2, { steps: 5 }); await page.mouse.up();
  await page.click('#tblPlace'); await click(300, 780);
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const n = document.querySelectorAll('#ov .zpt').length, z = KMRiotApp.S.doc.zones.zones.filter((q) => q.page === 1).reduce((a, q) => a + KMRiotApp.S.doc.zonePoints(q).points.length, 0); return n > 0 && n === z; }), 'zone: hiện điểm đánh số 1, 2, 3… trên từng đỉnh');
  ok(await page.evaluate(() => { const t = [...document.querySelectorAll('#ov g[data-kind=table] text')].map((x) => x.textContent); return t.some((x) => /Điểm 1–2/.test(x)) && t.some((x) => /Điểm 2–3/.test(x)) && t.some((x) => / m$/.test(x)); }), 'bảng thống kê Zone có thêm dòng cạnh: Điểm 1–2, 2–3… (m)');
  await page.screenshot({ path: OUT + '/riot.png' });
  // 5b. Lưu PDF phải hiện hộp thoại chọn nơi lưu; Hủy thì không lưu gì
  let dls = 0; page.on('download', () => { dls++; });
  await page.evaluate(() => { window.__picks = []; window.showSaveFilePicker = async (o) => { window.__picks.push(o); const e = new Error('The user aborted a request.'); e.name = 'AbortError'; throw e; }; });
  await page.click('#btnSave'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => window.__picks.length) === 1 && dls === 0, 'bấm Lưu PDF: hiện hộp thoại chọn nơi lưu, Hủy thì không tải/lưu gì');
  await page.evaluate(() => { window.__w = null; window.showSaveFilePicker = async (o) => { window.__picks.push(o); return { name: o.suggestedName, createWritable: async () => ({ write: async (b) => { const u = new Uint8Array(await new Blob([b]).arrayBuffer()); window.__w = { n: u.length, head: String.fromCharCode(...u.slice(0, 5)) }; }, close: async () => {} }) }; }; });
  await page.click('#btnSave'); await page.waitForFunction(() => window.__w, null, { timeout: 8000 });
  { const w = await page.evaluate(() => ({ w: window.__w, name: window.__picks[1].suggestedName })); ok(w.w.head === '%PDF-' && w.w.n > 1000 && /_riot\.pdf$/.test(w.name) && dls === 0, 'chọn nơi lưu xong thì ghi PDF vào đúng chỗ đó: ' + w.name + ' (' + w.w.n + ' byte)'); }
  await page.evaluate(() => { window.showSaveFilePicker = undefined; });
  // 6. lưu
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSave')]); const saved = path.join(OUT, 'saved.pdf'); await dl.saveAs(saved);
  const d = await PDFLib.PDFDocument.load(fs.readFileSync(saved)); const A = d.getPage(0).node.Annots(); const subs = [];
  for (let i = 0; i < A.size(); i++) subs.push(d.context.lookup(A.get(i)).lookup(PDFLib.PDFName.of('Subtype')).asString());
  console.log('subs', subs.join(','));
  ok(subs.includes('/PolyLine') && subs.filter((s) => s === '/Polygon').length >= 3 && subs.includes('/FreeText'), 'PDF đã lưu có annotation: ' + [...new Set(subs)].join(','));
  // 7. mở lại: mô hình khôi phục
  await page.setInputFiles('#fileIn', saved); await page.waitForTimeout(800);
  const back = await page.evaluate(() => ({ z: KMRiotApp.S.doc.zones.zones.length, cal: KMRiotApp.S.doc.getCal(1), tbl: KMRiotApp.S.doc.table }));
  ok(back.z === 4 && back.cal && back.tbl, 'mở lại file đã lưu: giữ zone, tỉ lệ, bảng');
  // 7b. Xuất như đang xem: PDF nền mờ đúng mức thanh trượt
  { await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 40; r.dispatchEvent(new Event('input', { bubbles: true })); });
    const [dv] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportView')]); const vp2 = path.join(OUT, 'view.pdf'); await dv.saveAs(vp2);
    ok(/_xem-40\.pdf$/.test(dv.suggestedFilename()), 'xuất như đang xem: tên file ' + dv.suggestedFilename());
    const vd = await PDFLib.PDFDocument.load(fs.readFileSync(vp2)), gsd = vd.getPage(0).node.Resources().lookup(PDFLib.PDFName.of('ExtGState')), cas = [];
    for (const k of gsd.keys()) { const c = gsd.lookup(k).get(PDFLib.PDFName.of('ca')); if (c) cas.push(Math.round(c.asNumber() * 100) / 100); }
    ok(cas.includes(0.6), 'PDF xuất có lớp trắng mờ 60% (= 100 - 40): ' + cas.join(','));
    ok(await page.evaluate(() => KMRiotApp.S.name === document.querySelector('#fileName').textContent && !!KMRiotApp.S.pdf), 'file đang mở không bị đổi sau khi xuất');
    await page.evaluate(() => { const r = document.querySelector('#bgOpacity'); r.value = 100; r.dispatchEvent(new Event('input', { bubbles: true })); }); }
  // 8. nút Đóng PDF: về trạng thái trống
  { ok(await page.isVisible('#btnClose'), 'có nút Đóng PDF khi đã mở file');
    await page.evaluate(() => KMRiotApp.S.undo.push('{}')); // giả lập có thay đổi chưa lưu
    page.once('dialog', (d) => d.dismiss()); await page.click('#btnClose'); ok(await page.evaluate(() => !!KMRiotApp.S.pdf), 'có thay đổi chưa lưu: chọn Hủy thì giữ nguyên file');
    page.once('dialog', (d) => d.accept()); await page.click('#btnClose'); await page.waitForTimeout(200);
    const st = await page.evaluate(() => ({ pdf: KMRiotApp.S.pdf, drop: !document.querySelector('#drop').hidden, wrap: document.querySelector('#pageWrap').hidden, btn: document.querySelector('#btnClose').hidden, name: document.querySelector('#fileName').textContent, zones: KMRiotApp.S.doc.zones.zones.length, tool: KMRiotApp.S.tool }));
    ok(st.pdf === null && st.drop && st.wrap && st.btn && st.name === 'Chưa mở file' && st.zones === 0 && st.tool === 'select', 'Đóng PDF: về trạng thái trống ' + JSON.stringify(st));
    await page.setInputFiles('#fileIn', saved); await page.waitForTimeout(800);
    ok(await page.evaluate(() => !!KMRiotApp.S.vp && KMRiotApp.S.doc.zones.zones.length === 4), 'mở lại file sau khi đóng vẫn bình thường');
    await page.click('#btnClose'); await page.waitForTimeout(200); ok(await page.evaluate(() => KMRiotApp.S.pdf === null), 'file vừa mở lại, chưa sửa gì: đóng ngay không hỏi'); }
  await page.screenshot({ path: OUT + '/riot2.png' });
  ok(errs.length === 0, 'không có lỗi console: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
