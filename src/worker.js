/* Web Worker: chạy so sánh nặng ngoài luồng giao diện */
importScripts('engine.js');
self.onmessage = (e) => {
  const { id, rgbaA, rgbaB, w, h, params } = e.data;
  try {
    const r = self.PDFCompareEngine.compare(new Uint8ClampedArray(rgbaA), new Uint8ClampedArray(rgbaB), w, h, params);
    self.postMessage({ id, result: r }, [r.inkA.buffer, r.inkB.buffer, r.flags.buffer].filter((b, i, a) => a.indexOf(b) === i));
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
