/* Kiểm thử khung 2 tab (node test/ui/shell.run.js): đổi tab, tab KM riot nạp khi mở lần đầu, giữ trạng thái, chỉ tab đang hiện nhận file mở từ ngoài. */
const http = require('http'), fs = require('fs'), path = require('path');
const NM = '/opt/npm-tools/node_modules'; const { chromium } = require(NM + '/playwright');
const ROOTS = (process.env.KM_ROOTS || [path.resolve(__dirname, '../../src'), '/mnt/user-data/outputs/KM-PDF-Comparison/src', '/mnt/user-data/uploads/KM-PDF-Comparison/src'].join(path.delimiter)).split(path.delimiter);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const stub = { '/vendor/pdf.min.js': '', '/license-pub.js': '', '/license-config.js': 'window.KM_LICENSE_CONFIG={contact:"test"};', '/license.js': 'window.KMLicense={verify:async()=>({ok:true,payload:{n:"T",p:"0"}}),normalizeId:x=>x};' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]); if (stub[u] !== undefined) { res.setHeader('content-type', 'text/javascript'); return res.end(stub[u]); }
  let f = null; if (u === '/vendor/pdf-lib.min.js') f = NM + '/pdf-lib/dist/pdf-lib.min.js';
  else for (const r of ROOTS) { const c = path.join(r, u); if (fs.existsSync(c) && fs.statSync(c).isFile()) { f = c; break; } }
  if (!f) { res.statusCode = 404; return res.end('nf'); } res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
});
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; } else console.log('ok  :', m); };
(async () => {
  await new Promise((r) => server.listen(0, r)); const port = server.address().port;
  const browser = await chromium.launch({ args: ['--no-sandbox'] }); const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto(`http://localhost:${port}/shell.html`); await page.waitForTimeout(600);
  const vis = (sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).display !== 'none', sel);
  ok(await page.locator('.tab').count() === 2, 'có 2 tab');
  ok(await vis('#frCmp') && !(await vis('#frRiot')), 'mở lên: tab So sánh bản vẽ hiện, KM riot ẩn');
  ok(await page.evaluate(() => !document.querySelector('#frRiot').getAttribute('src')), 'tab KM riot chưa nạp (nạp khi mở lần đầu)');
  await page.click('#tabRiot'); await page.waitForTimeout(800);
  ok(!(await vis('#frCmp')) && await vis('#frRiot') && await page.evaluate(() => document.querySelector('#tabRiot').classList.contains('on')), 'bấm tab KM riot: chuyển sang KM riot');
  ok(await page.evaluate(() => !!document.querySelector('#frRiot').contentWindow.KMRiotApp), 'KM riot chạy trong tab');
  await page.evaluate(() => { document.querySelector('#frRiot').contentWindow.KMRiotApp.S.zoom = 1.9; });
  await page.click('#tabCmp'); await page.waitForTimeout(200); await page.click('#tabRiot'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.querySelector('#frRiot').contentWindow.KMRiotApp.S.zoom === 1.9), 'đổi qua lại giữa các tab: trạng thái mỗi tab được giữ nguyên');
  ok(await page.evaluate(() => { const w = document.querySelector('#frRiot').contentWindow, c = document.querySelector('#frCmp').contentWindow; return window.KMShell.isActive(w) && !window.KMShell.isActive(c); }), 'chỉ tab đang hiện được nhận file mở từ ngoài');
  await page.keyboard.press('Control+1'); await page.waitForTimeout(150);
  ok(await vis('#frCmp') && !(await vis('#frRiot')), 'Ctrl+1 về tab So sánh bản vẽ');
  await page.evaluate(() => document.querySelector('#frRiot').contentWindow.focus()); await page.keyboard.press('Control+2'); await page.waitForTimeout(150);
  ok(await vis('#frRiot'), 'Ctrl+2 sang KM riot (cả khi con trỏ đang ở trong trang con)');
  ok(await page.evaluate(() => !document.querySelector('#frRiot').contentDocument.querySelector('a[href="index.html"]') && !document.querySelector('#frCmp').contentDocument.querySelector('a[href="riot.html"]')), 'đã bỏ nút liên kết chéo giữa hai trang (đã có tab)');
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
