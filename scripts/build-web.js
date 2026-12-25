// Đóng gói bản web một file (docs/index.html) cho GitHub Pages từ thư mục src/.
// Chạy: node scripts/build-web.js   (cần node_modules có pdfjs-dist và pdf-lib)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src');
const nm = path.join(root, 'node_modules');
const out = path.join(root, 'docs', 'index.html');

const read = (p) => fs.readFileSync(p, 'utf8');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// pdf.js được nạp qua blob URL từ trang cha (window.__KMLIB), không nhúng trực tiếp
const PDFJS_SKIP = 'vendor/pdf.min.js';
// Các file nằm trong src/ nhưng cố ý không đóng gói (file không tồn tại thì bỏ qua)
const MISSING_OK = ['vendor/jspdf.umd.min.js'];

// Id dùng trong trang cmp: mỗi script được nhúng dạng text/plain rồi nạp lại khi chạy
const CMP_IDS = {
  'vendor/pdf-lib.min.js': 's_pdflib',
  'engine.js': 's_eng',
  'app.js': 's_app',
};


// Nạp pdf.js chạy song song (không chặn giao diện); các chỗ mở file chờ window.__pdfReady
const PDF_READY = "window.__pdfReady=(async()=>{let L;for(let i=0;i<800&&!(L=parent.__KMLIB);i++)await new Promise(r=>setTimeout(r,25));if(!L)throw new Error('Không nạp được thư viện đọc PDF (pdf.js)');await import(L.pdf);const lib=window.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=L.worker;window.pdfjsLib=lib;})();";
// Thanh báo lỗi nhỏ ở đáy trang để biết ngay nếu có lỗi chạy trên trình duyệt
const ERR_BANNER = "(function(){function show(m){try{if(!m||/cancelled|ResizeObserver/i.test(String(m)))return;var d=document.getElementById('__kmerr');if(!d){d=document.createElement('div');d.id='__kmerr';d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#5a1d1d;color:#fff;font:12px/1.4 system-ui,sans-serif;padding:6px 10px;white-space:pre-wrap;cursor:pointer';d.title='Bấm để ẩn';d.onclick=function(){d.remove()};document.body.appendChild(d);}d.textContent='Lỗi: '+m;}catch(e){}}addEventListener('error',function(e){show(e.message||e)});addEventListener('unhandledrejection',function(e){show(e.reason&&e.reason.message||e.reason)});})();";

function inlineStyles(html) {
  return html.replace(/<link rel="stylesheet" href="([^"]+)">/g,
    (_, f) => `<style>\n${read(path.join(src, f))}\n</style>`);
}

// Bản web chạy script inline và nạp pdf.js qua blob URL, nên CSP trong trang con phải cho phép điều đó.
// (Bản Electron không có vấn đề này vì không dùng srcdoc.)
function allowInlineAndBlob(html) {
  return html.replace(/script-src 'self';/, () => "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:;");
}

// Bản web: worker và pdf.js được nạp từ blob URL trong trang cha, không phải file cạnh index.html
function webText(f, text) {
  if (f === 'worker.js') {
    // engine.js đã được ghép sẵn vào cùng blob worker, nên bỏ importScripts('engine.js')
    if (!text.includes("importScripts('engine.js');")) throw new Error('worker.js đã đổi');
    return text.split("importScripts('engine.js');").join('');
  }
  if (f !== 'app.js') return text;
  const rules = [
    ['new Worker(this.url)', 'new Worker(window.__WORKER_URL || this.url)'],
    ["pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';", ''],
  ];
  for (const [from, to] of rules) {
    if (!text.includes(from)) throw new Error('Không tìm thấy đoạn cần vá trong app.js: ' + from);
    text = text.split(from).join(to);
  }
  return text;
}

function buildCmp(html) {
  const ids = [];
  let doc = allowInlineAndBlob(inlineStyles(html));
  doc = doc.replace(/<script src="([^"]+)"><\/script>\n?/g, (m, f) => {
    if (f === PDFJS_SKIP || MISSING_OK.includes(f)) return '';
    const id = CMP_IDS[f];
    if (!id) throw new Error('Chưa khai báo id cho ' + f);
    ids.push(id);
    return `<script type="text/plain" id="${id}">${webText(f, readAny(f))}</script>\n`;
  });
  // worker dùng engine + worker.js, nằm trong cùng khối
  doc = doc.replace('</body>', () => `<script type="text/plain" id="s_wk">${webText('worker.js', read(path.join(src, 'worker.js')))}</script>\n</body>`);
  const loader = `<script>
${ERR_BANNER}
${PDF_READY}
const T=(id)=>document.getElementById(id).textContent;
window.__WORKER_URL=URL.createObjectURL(new Blob([T('s_eng')+'\\n'+T('s_wk')],{type:'text/javascript'}));
for(const id of ${JSON.stringify(ids)}){const s=document.createElement('script');s.textContent=T(id);document.body.appendChild(s);}
</script>`;
  return doc.replace('</body>', () => loader + '\n</body>');
}

function buildRiot(html) {
  let doc = allowInlineAndBlob(inlineStyles(html));
  doc = doc.replace(/<script src="([^"]+)"><\/script>\n?/g, (m, f) => {
    if (f === PDFJS_SKIP || MISSING_OK.includes(f)) return '';
    return `<script>${readAny(f)}</script>\n`;
  });
  const loader = '<script>' + ERR_BANNER + PDF_READY + '</script>';
  return doc.replace('</body>', () => loader + '\n</body>');
}

function buildPlain(html) {
  let doc = allowInlineAndBlob(inlineStyles(html));
  doc = doc.replace(/<script src="([^"]+)"><\/script>\n?/g, (m, f) => {
    if (f === PDFJS_SKIP || MISSING_OK.includes(f)) return '';
    return `<script>${readAny(f)}</script>\n`;
  });
  // pdf.js lấy từ trang cha (cùng cách với tab Tabulation)
  const loader = '<script>' + ERR_BANNER + PDF_READY + '</script>';
  return doc.replace('</body>', () => loader + '\n</body>');
}

function readAny(f) {
  return f.startsWith('vendor/') ? read(findVendor(f)) : read(path.join(src, f));
}

function findVendor(f) {
  const map = {
    'vendor/pdf-lib.min.js': path.join(nm, 'pdf-lib', 'dist', 'pdf-lib.min.js'),
    'vendor/three.min.js': path.join(nm, 'three', 'build', 'three.min.js'),
  };
  if (!map[f]) throw new Error('Không biết file vendor ' + f);
  return map[f];
}

function buildBim(html) {
  let doc = allowInlineAndBlob(inlineStyles(html));
  doc = doc.replace(/<script src="([^"]+)"><\/script>\n?/g, (m, f) => `<script>${readAny(f)}</script>\n`);
  return doc.replace('</body>', () => '<script>' + ERR_BANNER + '</script>\n</body>');
}

function buildOuter() {
  const shell = allowInlineAndBlob(read(path.join(src, 'shell.html')));
  const cmp = buildCmp(read(path.join(src, 'index.html')));
  const riot = buildRiot(read(path.join(src, 'riot.html')));
  const feng = buildPlain(read(path.join(src, 'fengshui.html')));
  const bim = buildBim(read(path.join(src, 'bim.html')));
  const libs = `<script>
const b=(s)=>{const a=atob(s),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:"text/javascript"}));};
window.__KMLIB={pdf:b("${b64(path.join(nm, 'pdfjs-dist', 'build', 'pdf.min.js'))}"),worker:b("${b64(path.join(nm, 'pdfjs-dist', 'build', 'pdf.worker.min.js'))}")};
</script>`;
  let html = shell.replace(/<link rel="stylesheet" href="shell.css">/, () => `<style>\n${read(path.join(src, 'shell.css'))}\n</style>`);
  html = html.replace('<iframe id="frCmp" class="fr" title="So sánh bản vẽ" data-src="index.html"></iframe>',
    () => `<iframe id="frCmp" class="fr" title="So sánh bản vẽ" data-srcdoc="${esc(cmp)}"></iframe>`);
  html = html.replace('<iframe id="frRiot" class="fr" title="KM riot" data-src="riot.html"></iframe>',
    () => `<iframe id="frRiot" class="fr" title="KM riot" data-srcdoc="${esc(riot)}"></iframe>`);
  html = html.replace('<iframe id="frFeng" class="fr" title="PDF feng shui" data-src="fengshui.html"></iframe>',
    () => `<iframe id="frFeng" class="fr" title="PDF feng shui" data-srcdoc="${esc(feng)}"></iframe>`);
  html = html.replace('<iframe id="frBim" class="fr on" title="BIM tool 3D" data-src="bim.html"></iframe>',
    () => `<iframe id="frBim" class="fr on" title="BIM tool 3D" data-srcdoc="${esc(bim)}"></iframe>`);
  html = html.replace('<script src="shell.js"></script>', () => libs + `\n<script>${read(path.join(src, 'shell.js'))}</script>`);
  if (html.includes('src="index.html"') || html.includes('data-src="riot.html"') || html.includes('data-src="fengshui.html"') || html.includes('data-src="bim.html"')) throw new Error('Thiếu iframe trong shell.html');
  return html;
}

fs.writeFileSync(out, buildOuter(), 'utf8');
console.log('Đã tạo ' + path.relative(root, out) + ' (' + fs.statSync(out).size + ' bytes)');
