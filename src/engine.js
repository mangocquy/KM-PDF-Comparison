/* KM PDF Comparison - engine so sánh ảnh bản vẽ (chạy được trong Web Worker và Node) */
(function (root) {
  'use strict';

  /** RGBA -> "mực" (0 = giấy trắng, 255 = nét đậm). Tự nhận nền giấy (scan nền xám/đen). */
  function paperOf(rgba, n) {
    const hist = new Uint32Array(256);
    for (let i = 0, j = 0; i < n; i++, j += 4) hist[(rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8]++;
    let mode = 255, best = -1;
    for (let v = 0; v < 256; v++) if (hist[v] > best) { best = hist[v]; mode = v; }
    return mode;
  }

  function rgbaToInk(rgba, n, forcedPaper) {
    const gray = new Uint8Array(n);
    const hist = new Uint32Array(256);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const g = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
      gray[i] = g;
      hist[g]++;
    }
    let mode = 255, best = -1;
    for (let v = 0; v < 256; v++) if (hist[v] > best) { best = hist[v]; mode = v; }
    if (forcedPaper != null) mode = forcedPaper;
    const ink = gray; // dùng lại bộ nhớ
    if (mode >= 128) {
      const k = 255 / Math.max(1, mode);
      for (let i = 0; i < n; i++) { const v = (mode - gray[i]) * k; ink[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    } else {
      const k = 255 / Math.max(1, 255 - mode);
      for (let i = 0; i < n; i++) { const v = (gray[i] - mode) * k; ink[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    }
    return ink;
  }

  /** Thu nhỏ 2x bằng trung bình hộp. */
  function half(src, w, h) {
    const nw = Math.ceil(w / 2), nh = Math.ceil(h / 2);
    const out = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) {
      const y0 = y * 2, y1 = Math.min(h, y0 + 2);
      for (let x = 0; x < nw; x++) {
        const x0 = x * 2, x1 = Math.min(w, x0 + 2);
        let s = 0, c = 0;
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { s += src[yy * w + xx]; c++; }
        out[y * nw + x] = s / c;
      }
    }
    return { data: out, w: nw, h: nh };
  }

  /** Tìm dịch chuyển (dx,dy) sao cho b[x-dx,y-dy] khớp a[x,y]. Chi phí = sai khác tuyệt đối trung bình. */
  function searchShift(a, b, w, h, cx, cy, r, minOverlap) {
    let best = Infinity, bdx = cx, bdy = cy;
    for (let dy = cy - r; dy <= cy + r; dy++) {
      for (let dx = cx - r; dx <= cx + r; dx++) {
        const x0 = Math.max(0, dx), x1 = Math.min(w, w + dx);
        const y0 = Math.max(0, dy), y1 = Math.min(h, h + dy);
        const cnt = (x1 - x0) * (y1 - y0);
        if (cnt <= 0 || cnt < minOverlap * w * h) continue;
        let s = 0;
        for (let y = y0; y < y1; y++) {
          let ia = y * w + x0, ib = (y - dy) * w + (x0 - dx);
          for (let x = x0; x < x1; x++, ia++, ib++) { const d = a[ia] - b[ib]; s += d < 0 ? -d : d; }
        }
        s /= cnt;
        if (s < best) { best = s; bdx = dx; bdy = dy; }
      }
    }
    return { dx: bdx, dy: bdy, cost: best };
  }

  /** Tự căn chỉnh tịnh tiến theo kim tự tháp (thô -> mịn). Trả về {dx,dy} để dịch B sang phải/xuống. */
  function alignTranslation(inkA, inkB, w, h, maxShift) {
    const la = [{ data: inkA, w, h }], lb = [{ data: inkB, w, h }];
    while (Math.max(la[la.length - 1].w, la[la.length - 1].h) > 200) {
      const pa = la[la.length - 1], pb = lb[lb.length - 1];
      la.push(half(pa.data, pa.w, pa.h));
      lb.push(half(pb.data, pb.w, pb.h));
    }
    const L = la.length - 1;
    let rad = Math.min(24, Math.ceil(0.1 * Math.max(la[L].w, la[L].h)));
    if (maxShift != null) rad = Math.min(rad, Math.ceil(maxShift / Math.pow(2, L)) + 1);
    let res = searchShift(la[L].data, lb[L].data, la[L].w, la[L].h, 0, 0, rad, 0.6);
    for (let l = L - 1; l >= 0; l--) {
      const big = la[l].w * la[l].h > 4e6;
      res = searchShift(la[l].data, lb[l].data, la[l].w, la[l].h, res.dx * 2, res.dy * 2, big ? 1 : 2, 0.6);
    }
    // chỉ chấp nhận nếu tốt hơn rõ rệt so với không dịch ở độ phân giải đầy đủ
    const cost0 = searchShift(la[0].data, lb[0].data, la[0].w, la[0].h, 0, 0, 0, 0.5).cost;
    if (!(res.cost < cost0 * 0.97) || (maxShift != null && (Math.abs(res.dx) > maxShift || Math.abs(res.dy) > maxShift))) return { dx: 0, dy: 0, cost: cost0, confident: false };
    return { dx: res.dx, dy: res.dy, cost: res.cost, confident: true };
  }

  function shiftArray(src, w, h, dx, dy) {
    if (!dx && !dy) return src;
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const sy = y - dy;
      if (sy < 0 || sy >= h) continue;
      const x0 = Math.max(0, dx), x1 = Math.min(w, w + dx);
      if (x1 <= x0) continue;
      out.set(src.subarray(sy * w + x0 - dx, sy * w + x1 - dx), y * w + x0);
    }
    return out;
  }

  /** Giãn nhị phân hình vuông bán kính r (O(N)). */
  function dilate(mask, w, h, r) {
    if (r <= 0) return mask;
    const tmp = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const o = y * w; let last = -1e9;
      for (let x = 0; x < w; x++) { if (mask[o + x]) last = x; if (x - last <= r) tmp[o + x] = 1; }
      let next = 1e9;
      for (let x = w - 1; x >= 0; x--) { if (mask[o + x]) next = x; if (next - x <= r) tmp[o + x] = 1; }
    }
    const out = new Uint8Array(w * h);
    const last = new Int32Array(w).fill(-1e9);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) { if (tmp[o + x]) last[x] = y; if (y - last[x] <= r) out[o + x] = 1; }
    }
    const next = new Int32Array(w).fill(1e9);
    for (let y = h - 1; y >= 0; y--) {
      const o = y * w;
      for (let x = 0; x < w; x++) { if (tmp[o + x]) next[x] = y; if (next[x] - y <= r) out[o + x] = 1; }
    }
    return out;
  }

  /**
   * So sánh hai ảnh mực đã căn chỉnh.
   * flags: 1 = có nét ở A, 2 = có nét ở B, 4 = chỉ có ở A (đã xoá), 8 = chỉ có ở B (thêm mới)
   */
  function computeDiff(inkA, inkB, w, h, p) {
    const n = w * h;
    const t = p.threshold;
    const maskA = new Uint8Array(n), maskB = new Uint8Array(n);
    for (let i = 0; i < n; i++) { maskA[i] = inkA[i] >= t ? 1 : 0; maskB[i] = inkB[i] >= t ? 1 : 0; }
    const dA = dilate(maskA, w, h, p.tol), dB = dilate(maskB, w, h, p.tol);
    const flags = new Uint8Array(n);
    const m = Math.max(0, p.marginPx | 0);
    for (let y = 0; y < h; y++) {
      const inY = y >= m && y < h - m;
      for (let x = 0, i = y * w; x < w; x++, i++) {
        let f = 0;
        if (maskA[i]) f |= 1;
        if (maskB[i]) f |= 2;
        if (inY && x >= m && x < w - m) {
          if (maskA[i] && !dB[i]) f |= 4;
          if (maskB[i] && !dA[i]) f |= 8;
        }
        flags[i] = f;
      }
    }

    // --- gom vùng thay đổi ---
    const bs = Math.max(4, Math.round(Math.max(w, h) / 500));
    const gw = Math.ceil(w / bs), gh = Math.ceil(h / bs);
    const remB = new Uint32Array(gw * gh), addB = new Uint32Array(gw * gh);
    for (let y = 0; y < h; y++) {
      const by = ((y / bs) | 0) * gw;
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const f = flags[i];
        if (f & 12) { const b = by + ((x / bs) | 0); if (f & 4) remB[b]++; if (f & 8) addB[b]++; }
      }
    }
    const active = new Uint8Array(gw * gh);
    for (let i = 0; i < active.length; i++) active[i] = (remB[i] + addB[i]) > 0 ? 1 : 0;
    const rb = Math.max(1, Math.ceil((p.cluster || 24) / (2 * bs)));
    const grown = dilate(active, gw, gh, rb);
    const label = new Int32Array(gw * gh).fill(-1);
    const regions = [];
    const stack = [];
    for (let s = 0; s < grown.length; s++) {
      if (!grown[s] || label[s] >= 0) continue;
      const id = regions.length;
      const reg = { rem: 0, add: 0, minX: 1e9, minY: 1e9, maxX: -1, maxY: -1 };
      label[s] = id; stack.push(s);
      while (stack.length) {
        const c = stack.pop();
        const cx = c % gw, cy = (c / gw) | 0;
        if (active[c]) {
          reg.rem += remB[c]; reg.add += addB[c];
          if (cx < reg.minX) reg.minX = cx; if (cx > reg.maxX) reg.maxX = cx;
          if (cy < reg.minY) reg.minY = cy; if (cy > reg.maxY) reg.maxY = cy;
        }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const ni = ny * gw + nx;
          if (grown[ni] && label[ni] < 0) { label[ni] = id; stack.push(ni); }
        }
      }
      regions.push(reg);
    }

    const out = [];
    const pad = 6, minPx = p.minPixels || 0;
    for (const r of regions) {
      const x0 = Math.max(0, r.minX * bs), y0 = Math.max(0, r.minY * bs);
      const x1 = Math.min(w, (r.maxX + 1) * bs), y1 = Math.min(h, (r.maxY + 1) * bs);
      if (r.rem + r.add < minPx) { // bỏ nhiễu nhỏ: xoá cờ trong vùng
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) flags[y * w + x] &= 3;
        continue;
      }
      const hi = Math.max(r.rem, r.add), lo = Math.min(r.rem, r.add);
      const type = lo / hi > 0.25 ? 'changed' : (r.add > r.rem ? 'added' : 'removed');
      out.push({
        x: Math.max(0, x0 - pad), y: Math.max(0, y0 - pad),
        w: Math.min(w, x1 + pad) - Math.max(0, x0 - pad),
        h: Math.min(h, y1 + pad) - Math.max(0, y0 - pad),
        removed: r.rem, added: r.add, type
      });
    }
    const band = Math.max(1, h * 0.04);
    out.sort((a, b) => (Math.round(a.y / band) - Math.round(b.y / band)) || (a.x - b.x));
    out.forEach((r, i) => { r.id = i + 1; });

    let union = 0, diff = 0, remPx = 0, addPx = 0;
    for (let i = 0; i < n; i++) {
      const f = flags[i];
      if (f & 3) union++;
      if (f & 4) { diff++; remPx++; }
      if (f & 8) { diff++; addPx++; }
    }
    const similarity = union === 0 ? 100 : Math.max(0, 100 * (1 - diff / union));
    return { flags, regions: out, stats: { union, diff, remPx, addPx, similarity } };
  }

  /** Pipeline đầy đủ: RGBA -> ink -> (căn chỉnh) -> diff. */
  function compare(rgbaA, rgbaB, w, h, params) {
    const n = w * h;
    const paperA = paperOf(rgbaA, n), paperB = paperOf(rgbaB, n);
    const inkA = rgbaToInk(rgbaA, n, paperA);
    let inkB = rgbaToInk(rgbaB, n, paperB);
    let shift = { dx: 0, dy: 0, confident: false };
    if (params.auto) {
      shift = alignTranslation(inkA, inkB, w, h);
      if (shift.dx || shift.dy) inkB = shiftArray(inkB, w, h, shift.dx, shift.dy);
    }
    const d = computeDiff(inkA, inkB, w, h, params);
    return { w, h, paperA, paperB, inkA, inkB, flags: d.flags, regions: d.regions, stats: d.stats, shift: { dx: shift.dx, dy: shift.dy, confident: shift.confident } };
  }

  const api = { paperOf, rgbaToInk, alignTranslation, shiftArray, dilate, computeDiff, compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDFCompareEngine = api;
})(typeof self !== 'undefined' ? self : this);
