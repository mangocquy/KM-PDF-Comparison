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

async function heavyPdf() {
  const d = await PDFLib.PDFDocument.create(), p = d.addPage([2384, 1684]); let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60000; i++) p.drawLine({ start: { x: R() * 2300, y: R() * 1600 }, end: { x: R() * 2300, y: R() * 1600 }, thickness: 0.3 });
  return d.save();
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
  const pdfPath = path.join(OUT, 'sample.pdf'); fs.writeFileSync(pdfPath, await heavyPdf());
  await page.setInputFiles('#fileIn', pdfPath); await page.waitForFunction(() => window.KMRiotApp.S.vp && !document.querySelector('#pageWrap').hidden, null, { timeout: 8000 }).catch(async (e) => { console.error('open failed', errs, await page.evaluate(() => ({lic: !!KMRiotApp.S.license, pdf: !!KMRiotApp.S.pdf, num: KMRiotApp.S.num})), await page.locator('#toasts').innerText()); throw e; });
  ok(true, 'mở PDF');
  await page.evaluate(async () => { KMRiotApp.S.zoom = 0.3; KMRiotApp.S.recenter = true; await KMRiotApp.render(); });
  const T = async (z) => page.evaluate(async (z) => { const t0 = performance.now(); KMRiotApp.S.zoom = z; await KMRiotApp.render(); return Math.round(performance.now() - t0); }, z);
  for (const z of [0.1, 0.2, 0.5, 1, 2, 4]) console.log('render zoom', z, await T(z), 'ms');
  // 30 nấc wheel liên tiếp
  const [cx, cy] = await page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.evaluate(async () => { KMRiotApp.S.zoom = 0.3; await KMRiotApp.render(); }); await page.mouse.move(cx, cy); const t0 = Date.now(); for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(16); }
  await page.waitForTimeout(250); await page.evaluate(async () => { await KMRiotApp.S.chain; }); console.log('20 wheel ticks until settled', Date.now() - t0, 'ms');
  await browser.close(); server.close();
})();
