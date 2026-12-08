// Sao chép pdf.js và jsPDF từ node_modules vào src/vendor (chạy tự động trước start/dist)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const nm = path.join(root, 'node_modules');
const out = path.join(root, 'src', 'vendor');
fs.mkdirSync(out, { recursive: true });

const files = [
  ['pdfjs-dist/build/pdf.min.js', 'pdf.min.js'],
  ['pdfjs-dist/build/pdf.worker.min.js', 'pdf.worker.min.js'],
  ['jspdf/dist/jspdf.umd.min.js', 'jspdf.umd.min.js'],
  ['pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js']
];
for (const [from, to] of files) {
  const src = path.join(nm, from);
  if (!fs.existsSync(src)) { console.error('Thiếu ' + from + ' — hãy chạy "npm install" trước.'); process.exit(1); }
  fs.copyFileSync(src, path.join(out, to));
}
for (const d of ['cmaps', 'standard_fonts']) {
  const src = path.join(nm, 'pdfjs-dist', d);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(out, d), { recursive: true });
}
console.log('Đã chuẩn bị thư viện vendor.');
