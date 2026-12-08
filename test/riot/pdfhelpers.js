let PDFLib; try { PDFLib = require('pdf-lib'); } catch (e) { PDFLib = require('/opt/npm-tools/node_modules/pdf-lib'); }
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
const calls = [];
async function renderText(text, o) { calls.push({ text, o }); return { png: PNG, wPt: Math.max(8, text.length * (o.sizePt || 9) * 0.55), hPt: (o.sizePt || 9) * 1.3 }; }
async function makePdf(pages = 2) { const d = await PDFLib.PDFDocument.create(); for (let i = 0; i < pages; i++) d.addPage([600, 800]); return d.save(); }
function decodeText(v) { return v && v.decodeText ? v.decodeText() : v && v.asString ? v.asString() : String(v); }
async function annots(bytes, pageIdx) {
  const d = await PDFLib.PDFDocument.load(bytes); const page = d.getPage(pageIdx); const A = page.node.Annots(); const out = [];
  if (!A) return out;
  for (let i = 0; i < A.size(); i++) {
    const dict = d.context.lookup(A.get(i)); const N = (k) => dict.lookup(PDFLib.PDFName.of(k));
    const sub = N('Subtype'); const nm = N('NM'); const c = N('Contents');
    out.push({ dict, subtype: sub && sub.asString().slice(1), nm: nm ? decodeText(nm) : '', contents: c ? decodeText(c) : '', get: N, ctx: d.context });
  }
  return out;
}
module.exports = { PDFLib, PNG, calls, renderText, makePdf, annots };
