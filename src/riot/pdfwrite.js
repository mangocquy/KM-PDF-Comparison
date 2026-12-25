/* KM riot - ghi markup/đo đạc/zone vào PDF bằng pdf-lib (annotation chuẩn có AP) và đọc lại.
   Toạ độ mô hình = toạ độ trang PDF (gốc dưới-trái, đơn vị 1/72 inch). */
(function (root) {
  'use strict';
  const need = (n) => (typeof require === 'function' ? require('./' + n + '.js') : root.KMRiot[n]);
  const Cal = need('calibration'), Shp = need('shapes'), Lab = need('labels'), Zn = need('zones'), Model = need('model'), Dm = need('dimension');
  const ZONE_ALPHA = 0.35, PREFIX = 'KMRIOT:', DATA_KEY = 'KMRiotData', TABLE_NM = PREFIX + 'ZONE_TABLE', POINT_TABLE_NM = PREFIX + 'POINT_TABLE', LINE_TABLE_NM = PREFIX + 'LINE_TABLE', WALL_TABLE_NM = PREFIX + 'WALL_TABLE', OPEN_TABLE_NM = PREFIX + 'OPEN_TABLE';

  const n2 = (v) => (Math.round(v * 1000) / 1000).toString();
  const rgb = (hex) => { const h = String(hex || '#ff0000').replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
  const rgbOps = (hex, stroke) => rgb(hex).map(n2).join(' ') + (stroke ? ' RG' : ' rg');

  // điểm của đường (lấy mẫu cung)
  function points(P, steps) {
    const out = [];
    for (const s of P.segments) {
      if (s.type === 'arc') {
        const { c, r, ta, delta } = Shp.sweep(s);
        for (let i = 0; i < steps; i++) { const t = ta + delta * i / steps; out.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); }
      } else out.push(s.a);
    }
    if (P.segments.length) {
      const last = P.segments[P.segments.length - 1].b, first = P.segments[0].a;
      if (!P.closed || Math.hypot(last[0] - first[0], last[1] - first[1]) > 1e-9) out.push(last);
    }
    return out;
  }
  const bounds = (pts, pad) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
  };
  const polyOps = (pts, close) => pts.map((p, i) => n2(p[0]) + ' ' + n2(p[1]) + (i ? ' l' : ' m')).join('\n') + (close ? '\nh' : '');
  const flat = (pts) => pts.reduce((a, p) => a.concat(p), []);

  async function writeRiot(PDFLib, bytes, doc, opts) {
    opts = opts || {};
    const { PDFName, PDFString, PDFHexString, PDFDict, PDFArray } = PDFLib;
    const pdf = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    const ctx = pdf.context, pages = pdf.getPages();
    const author = opts.author || 'KM riot';
    // xuất "như đang xem": phủ một lớp trắng trong suốt lên nội dung PDF gốc (dưới các nét đo/markup) cho khớp độ đậm PDF nền đã chọn
    if (typeof opts.bgOpacity === 'number' && opts.bgOpacity < 1) {
      for (const page of pages) { const mb = page.getMediaBox(); page.drawRectangle({ x: mb.x, y: mb.y, width: mb.width, height: mb.height, color: PDFLib.rgb(1, 1, 1), opacity: 1 - Math.max(0, opts.bgOpacity), borderWidth: 0 }); }
    }
    const txt = (s) => PDFHexString.fromText(String(s));

    // 1. gỡ annotation cũ của KM riot (và AP, ảnh, dữ liệu mô hình)
    const purge = (ref) => {
      if (!ref) return;
      const o = ctx.lookup(ref); if (o && o.dict) { /* stream */ }
      ctx.delete(ref);
    };
    for (const page of pages) {
      const A = page.node.Annots(); if (!A) continue;
      const keep = [];
      for (let i = 0; i < A.size(); i++) {
        const raw = A.get(i), d = ctx.lookup(raw);
        const nm = d instanceof PDFDict ? d.lookup(PDFName.of('NM')) : null;
        const name = nm && nm.decodeText ? nm.decodeText() : '';
        if (!name.startsWith(PREFIX)) { keep.push(raw); continue; }
        const ap = d.lookup(PDFName.of('AP')); const nref = ap instanceof PDFDict ? ap.get(PDFName.of('N')) : null;
        if (nref) {
          const st = ctx.lookup(nref); const res = st && st.dict ? st.dict.lookup(PDFName.of('Resources')) : null;
          const xo = res instanceof PDFDict ? res.lookup(PDFName.of('XObject')) : null;
          if (xo instanceof PDFDict) for (const k of xo.keys()) {
            const iref = xo.get(k); const im = ctx.lookup(iref);
            if (im && im.dict) { const sm = im.dict.get(PDFName.of('SMask')); if (sm) purge(sm); }
            purge(iref);
          }
          purge(nref);
        }
        if (raw && raw.tag !== undefined) purge(raw);
      }
      page.node.set(PDFName.of('Annots'), ctx.obj(keep));
    }
    const oldData = pdf.catalog.get(PDFName.of(DATA_KEY)); if (oldData) { purge(oldData); }

    // 2. tạo annotation mới
    const imgCache = new Map();
    async function image(text, o) {
      const key = text + '|' + (o.sizePt || '') + '|' + (o.color || '') + '|' + (o.bold ? 1 : 0) + '|' + (o.halo ? 1 : 0);
      if (!imgCache.has(key)) {
        const r = await opts.renderText(text, o); const img = await pdf.embedPng(r.png);
        imgCache.set(key, { ref: img.ref, wPt: r.wPt, hPt: r.hPt });
      }
      return imgCache.get(key);
    }
    const pageRot = (pi) => { try { return ((pages[pi].getRotation().angle % 360) + 360) % 360; } catch (e) { return 0; } };
    const newRefs = new Map(); // pageIdx -> [ref]
    let seq = 0;
    function annotate(pageIdx, o) {
      const nm = o.nm || (PREFIX + (++seq));
      const res = ctx.obj({ ...(o.imgs ? { XObject: o.imgs } : {}), ...(o.gs ? { ExtGState: o.gs } : {}) });
      const ap = ctx.register(ctx.stream(o.content, { Type: 'XObject', Subtype: 'Form', BBox: o.bbox || o.rect, ...(o.matrix ? { Matrix: o.matrix } : {}), Resources: res }));
      const dict = {
        Type: 'Annot', Subtype: o.sub, Rect: o.rect, F: 4, NM: PDFString.of(nm), T: txt(author),
        Contents: txt(o.contents || ''), AP: { N: ap }, ...(o.color ? { C: rgb(o.color) } : {}), ...(o.extra || {}),
      };
      const ref = ctx.register(ctx.obj(dict));
      if (!newRefs.has(pageIdx)) newRefs.set(pageIdx, []);
      newRefs.get(pageIdx).push(ref);
    }
    const GS = (ca, extra) => ctx.obj({ GS: { Type: 'ExtGState', ca, CA: 1, ...(extra || {}) } });

    async function textAnnot(pageIdx, text, cx, cy, angleDeg, o, contents) {
      const R = pageRot(pageIdx); if (angleDeg === 'up') angleDeg = R; else if (R) { let d = ((angleDeg || 0) - R) % 360; if (d > 180) d -= 360; if (d <= -180) d += 360; if (d > 90) d -= 180; if (d <= -90) d += 180; angleDeg = d + R; } // chữ đọc thẳng theo chiều đang hiển thị
      const im = await image(text, o); const a = (+angleDeg || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const hx = (im.wPt * Math.abs(c) + im.hPt * Math.abs(s)) / 2, hy = (im.wPt * Math.abs(s) + im.hPt * Math.abs(c)) / 2;
      const rect = [cx - hx, cy - hy, cx + hx, cy + hy];
      annotate(pageIdx, {
        sub: 'FreeText', rect, contents: contents == null ? text : contents, imgs: { Im: im.ref },
        content: `q ${n2(c)} ${n2(s)} ${n2(-s)} ${n2(c)} ${n2(cx)} ${n2(cy)} cm ${n2(im.wPt)} 0 0 ${n2(im.hPt)} ${n2(-im.wPt / 2)} ${n2(-im.hPt / 2)} cm /Im Do Q`,
        extra: { DA: PDFString.of('/Helv 9 Tf 0 g'), Q: 1 },
      });
    }

    const clampPage = (p) => (p >= 1 && p <= pages.length ? p - 1 : -1);

    for (const pageNo of doc.pagesWithItems()) {
      const pi = clampPage(pageNo); if (pi < 0) continue;
      const cal = doc.getCal(pageNo);
      for (const it of doc.items(pageNo)) {
        const nm = PREFIX + 'I' + it.id;
        if (it.type === 'measure') await writeMeasure(pi, it, cal, nm);
        else if (it.type === 'markup') await writeMarkup(pi, it, nm);
      }
    }

    async function writeMeasure(pi, it, cal, nm) {
      const wg = (it.kind === 'wall' || it.kind === 'opening') ? doc.wallGroup(it.wall) : null;
      const color = (it.kind === 'wall' && wg && wg.color) || it.color || '#185FA5', group = wg ? wg.name : (it.group || 'Đo'), w = it.kind === 'wall' ? 2 : it.kind === 'opening' ? 1.2 : (it.width || 1.5);
      const labelOpts = { sizePt: it.labelSizePt || 8, color, halo: true };
      const showLabels = it.showLabels !== false;
      if (it.kind === 'count') {
        const [x, y] = it.pos || [0, 0], r = 5;
        annotate(pi, { nm, sub: 'Circle', rect: [x - r, y - r, x + r, y + r], contents: group, color, extra: { IC: rgb(color) },
          content: `${rgbOps(color)}\n${rgbOps(color, true)}\n${n2(x + r)} ${n2(y)} m ${n2(x + r)} ${n2(y + r * 0.5523)} ${n2(x + r * 0.5523)} ${n2(y + r)} ${n2(x)} ${n2(y + r)} c ${n2(x - r * 0.5523)} ${n2(y + r)} ${n2(x - r)} ${n2(y + r * 0.5523)} ${n2(x - r)} ${n2(y)} c ${n2(x - r)} ${n2(y - r * 0.5523)} ${n2(x - r * 0.5523)} ${n2(y - r)} ${n2(x)} ${n2(y - r)} c ${n2(x + r * 0.5523)} ${n2(y - r)} ${n2(x + r)} ${n2(y - r * 0.5523)} ${n2(x + r)} ${n2(y)} c f` });
        return;
      }
      if (it.kind === 'dim') {
        const g = Dm.geometry(it.a, it.b, it.off || 0), all = [it.a, it.b, g.p1, g.p2, ...g.ext.map((e) => e[1]), ...g.ticks.flat()];
        const rect = bounds(all, w + 2), seg = (q) => `${n2(q[0][0])} ${n2(q[0][1])} m ${n2(q[1][0])} ${n2(q[1][1])} l S`;
        const ops = [seg([g.p1, g.p2]), ...g.ext.map(seg), ...g.ticks.map(seg)].join('\n');
        const mm = cal ? Cal.toMm(cal, g.len) : null;
        annotate(pi, { nm, rect, contents: group + (cal ? ': ' + Lab.formatLengthMm(mm) + ' mm' : ''), color, sub: 'PolyLine',
          extra: { Vertices: flat([g.p1, g.p2]), BS: { W: w }, LE: ['None', 'None'] }, content: `${rgbOps(color, true)}\n${n2(w)} w 1 J 1 j\n${ops}` });
        if (cal && showLabels) await textAnnot(pi, Lab.formatLengthMm(mm), g.text[0], g.text[1], g.angleDeg, labelOpts);
        return;
      }
      if (it.kind === 'opening') { doc.refreshOpenings(); doc.rebuildOpening(it); }
      const P = it.path; if (!P || !P.segments || !P.segments.length) return;
      const pts = points(P, 48), rect = bounds(pts, w + 1);
      const closed = it.kind === 'area' || it.kind === 'opening';
      let contents = group;
      const ot = it.kind === 'opening' ? doc.openType(it) : null;
      if (it.kind === 'opening') contents = `${ot ? ot.name + ' (' + ot.code + ')' : it.otype === 'window' ? 'Cửa sổ' : 'Cửa đi'}: ${it.wMm}×${it.hMm} mm = ${(it.wMm * it.hMm / 1e6).toFixed(2).replace('.', ',')} m² (trừ khỏi ${group})`;
      if (it.kind === 'opening') { /* giữ contents riêng */ }
      else if (wg && cal) { const lm = Cal.toMm(cal, Shp.pathLength(P)) / 1000; contents = `${group}: dài ${lm.toFixed(2).replace('.', ',')} m × cao ${(wg.heightMm / 1000).toFixed(2).replace('.', ',')} m = ${(lm * wg.heightMm / 1000).toFixed(2).replace('.', ',')} m² (dày ${wg.thickMm} mm)`; }
      else if (cal) {
        contents += ': ' + (closed ? Lab.formatAreaM2(Cal.toM2(cal, Shp.pathArea(P)))
          : Lab.formatLengthMm(Cal.toMm(cal, Shp.pathLength(P))) + ' mm');
      }
      const base = { nm, rect, contents, color };
      if (closed) {
        annotate(pi, { ...base, sub: 'Polygon', gs: GS(0.15), extra: { Vertices: flat(pts), IC: rgb(color), BS: { W: w }, CA: 0.15 },
          content: `/GS gs\n${rgbOps(color)}\n${rgbOps(color, true)}\n${n2(w)} w\n${polyOps(pts, true)}\nB` });
      } else {
        annotate(pi, { ...base, sub: 'PolyLine', extra: { Vertices: flat(pts), BS: { W: w }, LE: ['None', 'None'] },
          content: `${rgbOps(color, true)}\n${n2(w)} w 1 J 1 j\n${polyOps(pts, false)}\nS` });
      }
      if (it.kind === 'opening') {
        const c = it.pos; await textAnnot(pi, ot ? ot.code : (it.otype === 'window' ? 'CS' : 'CĐ'), c[0], c[1], 'up', { ...labelOpts, sizePt: 7 });
      } else if (cal && showLabels) {
        for (const l of Lab.edgeLabels(P, cal)) await textAnnot(pi, l.text, l.x, l.y, l.angleDeg, labelOpts);
        if (closed) { const l = Lab.areaLabel(P, cal); await textAnnot(pi, l.text, l.x, l.y, 'up', { ...labelOpts, sizePt: (labelOpts.sizePt || 8) + 1, bold: true }); }
      }
    }

    async function writeMarkup(pi, it, nm) {
      const color = it.color || '#ff0000', w = it.width || 1.5;
      const R = it.rect && [Math.min(it.rect[0], it.rect[2]), Math.min(it.rect[1], it.rect[3]), Math.max(it.rect[0], it.rect[2]), Math.max(it.rect[1], it.rect[3])];
      const pad = (r, d) => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
      const stroke = `${rgbOps(color, true)}\n${n2(w)} w 1 J 1 j`;
      const base = { nm, color, contents: it.text || '' };
      // hình kín: viền đặc + (nếu fill > 0) màu tô cùng màu viền với độ đậm fill; fill = 0 thì không tô
      const fa = Math.max(0, Math.min(1, Number(it.fill) || 0));
      const shape = (sub, rect, ex, path) => annotate(pi, { ...base, sub, rect, ...(fa > 0 ? { gs: GS(fa) } : {}), extra: { BS: { W: w }, ...(fa > 0 ? { IC: rgb(color) } : {}), ...ex },
        content: (fa > 0 ? `q /GS gs\n${rgbOps(color)}\n${path}\nf Q\n` : '') + `${stroke}\n${path}\nS` });
      switch (it.tool) {
        case 'rect':
          return shape('Square', pad(R, w), {}, `${n2(R[0])} ${n2(R[1])} ${n2(R[2] - R[0])} ${n2(R[3] - R[1])} re`);
        case 'ellipse': {
          const cx = (R[0] + R[2]) / 2, cy = (R[1] + R[3]) / 2, rx = (R[2] - R[0]) / 2, ry = (R[3] - R[1]) / 2, k = 0.5523;
          return shape('Circle', pad(R, w), {}, `${n2(cx + rx)} ${n2(cy)} m ${n2(cx + rx)} ${n2(cy + ry * k)} ${n2(cx + rx * k)} ${n2(cy + ry)} ${n2(cx)} ${n2(cy + ry)} c ${n2(cx - rx * k)} ${n2(cy + ry)} ${n2(cx - rx)} ${n2(cy + ry * k)} ${n2(cx - rx)} ${n2(cy)} c ${n2(cx - rx)} ${n2(cy - ry * k)} ${n2(cx - rx * k)} ${n2(cy - ry)} ${n2(cx)} ${n2(cy - ry)} c ${n2(cx + rx * k)} ${n2(cy - ry)} ${n2(cx + rx)} ${n2(cy - ry * k)} ${n2(cx + rx)} ${n2(cy)} c`);
        }
        case 'cloud': {
          const corners = [[R[0], R[1]], [R[2], R[1]], [R[2], R[3]], [R[0], R[3]]]; const step = Math.max(10, it.scallop || 14);
          let ops = `${n2(corners[0][0])} ${n2(corners[0][1])} m\n`, bulge = 0;
          for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
            const n = Math.max(1, Math.round(L / step)), nx = (it.inv ? -dy : dy) / L, ny = (it.inv ? dx : -dx) / L, h = (L / n) * 0.5; bulge = Math.max(bulge, h * 0.75);
            for (let j = 0; j < n; j++) {
              const p = [a[0] + dx * j / n, a[1] + dy * j / n], q = [a[0] + dx * (j + 1) / n, a[1] + dy * (j + 1) / n];
              ops += `${n2(p[0] + nx * h)} ${n2(p[1] + ny * h)} ${n2(q[0] + nx * h)} ${n2(q[1] + ny * h)} ${n2(q[0])} ${n2(q[1])} c\n`;
            }
          }
          return shape('Polygon', pad(R, bulge + w), { Vertices: flat(corners), BE: { S: 'C', I: 1 } }, `${ops}h`);
        }
        case 'arrow': {
          const a = it.a, b = it.b, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = 8 + 3 * w, sp = Math.PI / 7;
          const h1 = [b[0] - hl * Math.cos(ang - sp), b[1] - hl * Math.sin(ang - sp)], h2 = [b[0] - hl * Math.cos(ang + sp), b[1] - hl * Math.sin(ang + sp)];
          return annotate(pi, { ...base, sub: 'Line', rect: bounds([a, b, h1, h2], w + 1), extra: { L: [a[0], a[1], b[0], b[1]], LE: ['None', 'OpenArrow'], BS: { W: w } },
            content: `${stroke}\n${n2(a[0])} ${n2(a[1])} m ${n2(b[0])} ${n2(b[1])} l S\n${n2(h1[0])} ${n2(h1[1])} m ${n2(b[0])} ${n2(b[1])} l ${n2(h2[0])} ${n2(h2[1])} l S` });
        }
        case 'highlight':
          return annotate(pi, { ...base, sub: 'Highlight', rect: R, gs: GS(0.4, { BM: 'Multiply' }), extra: { QuadPoints: [R[0], R[3], R[2], R[3], R[0], R[1], R[2], R[1]], CA: 0.4 },
            content: `/GS gs\n${rgbOps(color)}\n${n2(R[0])} ${n2(R[1])} ${n2(R[2] - R[0])} ${n2(R[3] - R[1])} re f` });
        case 'ink': {
          const pts = it.points || []; if (pts.length < 2) return;
          return annotate(pi, { ...base, sub: 'Ink', rect: bounds(pts, w + 1), extra: { InkList: [flat(pts)], BS: { W: w } },
            content: `${stroke}\n${polyOps(pts, false)}\nS` });
        }
        case 'textbox': case 'callout': {
          // khung chữ trắng viền màu; callout có thêm mũi tên chỉ từ khung tới đầu mũi tên it.a
          const im = await image(it.text || '', { sizePt: it.sizePt || 11, color });
          const bw = it.w || im.wPt + 2, bh = it.h || im.hPt + 2, x0 = it.pos[0], y1 = it.pos[1], y0 = y1 - bh, x1 = x0 + bw;
          const L = it.tool === 'callout' ? Shp.calloutLeader({ ...it, w: bw, h: bh }) : null; let lead = '', pts = [[x0, y0], [x1, y1]], extra = { DA: PDFString.of('/Helv 11 Tf 0 g'), BS: { W: w } };
          if (L) {
            const a = L[L.length - 1], pv = L[L.length - 2], ang = Math.atan2(a[1] - pv[1], a[0] - pv[0]), hl = 8 + 3 * w, sp = Math.PI / 7;
            const h1 = [a[0] - hl * Math.cos(ang - sp), a[1] - hl * Math.sin(ang - sp)], h2 = [a[0] - hl * Math.cos(ang + sp), a[1] - hl * Math.sin(ang + sp)];
            lead = L.map((q, k) => `${n2(q[0])} ${n2(q[1])} ${k ? 'l' : 'm'}`).join(' ') + ` S\n${n2(h1[0])} ${n2(h1[1])} m ${n2(a[0])} ${n2(a[1])} l ${n2(h2[0])} ${n2(h2[1])} l S\n`;
            pts = pts.concat(L, [h1, h2]); extra = { ...extra, IT: 'FreeTextCallout', CL: L.slice().reverse().flatMap((q) => [q[0], q[1]]) };
          }
          return annotate(pi, { ...base, sub: 'FreeText', rect: bounds(pts, w + 1), imgs: { Im: im.ref }, extra,
            content: `1 1 1 rg\n${n2(x0)} ${n2(y0)} ${n2(bw)} ${n2(bh)} re f\n${stroke}\n${n2(x0)} ${n2(y0)} ${n2(bw)} ${n2(bh)} re S\n${lead}q ${n2(im.wPt)} 0 0 ${n2(im.hPt)} ${n2(x0 + 1)} ${n2(y1 - 1 - im.hPt)} cm /Im Do Q` });
        }
        case 'text': {
          const o = { sizePt: it.sizePt || 11, color }; const im = await image(it.text || '', o);
          const x = it.pos[0], y = it.pos[1], rect = [x, y - im.hPt, x + im.wPt, y];
          return annotate(pi, { ...base, sub: 'FreeText', rect, imgs: { Im: im.ref }, extra: { DA: PDFString.of('/Helv 11 Tf 0 g') },
            content: `q ${n2(im.wPt)} 0 0 ${n2(im.hPt)} ${n2(x)} ${n2(y - im.hPt)} cm /Im Do Q` });
        }
        default: return undefined;
      }
    }

    // 3. zone: tô màu + nhãn; bảng thống kê
    for (const z of doc.zones.zones) {
      const pi = clampPage(z.page); if (pi < 0) continue;
      const cal = doc.getCal(z.page); const pts = points(z.outer, 48), rect = bounds(pts, 1);
      const holePts = (z.holes || []).map((h) => points(h, 48));
      const areaTxt = cal ? Lab.formatAreaM2(Cal.toM2(cal, Shp.regionArea(z.outer, z.holes))) : '';
      const contents = cal ? `${z.name} · ${areaTxt}` : z.name;
      const ops = [polyOps(pts, true)].concat(holePts.map((h) => polyOps(h, true))).join('\n');
      annotate(pi, { nm: PREFIX + 'Z' + z.id, sub: 'Polygon', rect, contents, color: z.color, gs: GS(ZONE_ALPHA),
        extra: { Vertices: flat(pts), IC: rgb(z.color), BS: { W: 1 }, CA: ZONE_ALPHA },
        content: `/GS gs\n${rgbOps(z.color)}\n${ops}\nf*\nq ${rgbOps(z.color, true)} 1 w\n${ops}\nS Q` });
      if (cal) {
        for (const l of Lab.edgeLabels(z.outer, cal)) await textAnnot(pi, l.text, l.x, l.y, l.angleDeg, { sizePt: 8, color: '#222222', halo: true });
        const [x, y] = Shp.labelAnchor(z.outer);
        // tên và diện tích tách thành 2 dòng; "lên" theo chiều đang nhìn (trang có /Rotate thì đổi hướng)
        const up = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] }[pageRot(pi)] || [0, 1], d = 5.6;
        await textAnnot(pi, z.name, x + up[0] * d, y + up[1] * d, 'up', { sizePt: 9, color: '#000000', bold: true, halo: true }, contents);
        if (areaTxt) await textAnnot(pi, areaTxt, x - up[0] * d, y - up[1] * d, 'up', { sizePt: 9, color: '#000000', bold: true, halo: true }, contents);
      }
      // điểm đánh số 1, 2, 3… (khớp bảng thống kê "Điểm 1–2"): vòng tròn trắng viền màu zone + số
      for (const pt of doc.zonePoints(z).points) {
        const [px, py] = pt.p, r = pt.n > 9 ? 6.2 : 5.4, k = 0.5523 * r, c = (x2, y2) => `${n2(x2)} ${n2(y2)}`;
        const circ = `${c(px + r, py)} m ${c(px + r, py + k)} ${c(px + k, py + r)} ${c(px, py + r)} c ${c(px - k, py + r)} ${c(px - r, py + k)} ${c(px - r, py)} c ${c(px - r, py - k)} ${c(px - k, py - r)} ${c(px, py - r)} c ${c(px + k, py - r)} ${c(px + r, py - k)} ${c(px + r, py)} c h`;
        annotate(pi, { nm: PREFIX + 'ZP' + z.id + '_' + pt.n, sub: 'Circle', rect: [px - r, py - r, px + r, py + r], contents: 'Điểm ' + pt.n, color: z.color,
          content: `1 1 1 rg\n${rgbOps(z.color, true)} 0.9 w\n${circ} B`, extra: { BS: { W: 0.9 }, IC: [1, 1, 1] } });
        await textAnnot(pi, String(pt.n), px, py, 'up', { sizePt: pt.n > 9 ? 6.2 : 7, color: '#000000', bold: true }, 'Điểm ' + pt.n);
      }
    }

    // bảng thống kê 2 cột: dòng tô đúng màu (độ trong suốt như vùng zone), nền trắng đặc phía dưới để che nét bản vẽ
    async function statTable(pos, nm, contents, headers, rows, totalText, spec) {
      const ti = clampPage(pos.page); if (ti < 0) return;
      const cols = (spec && spec.cols) || [110, 100], W = cols.reduce((a2, b2) => a2 + b2, 0), rowH = 18, hdrH = 20, alg = (spec && spec.align) || ['l', 'r'];
      const hasTot = totalText != null, H = hdrH + rowH * rows.length + (hasTot ? rowH : 0), R = pageRot(ti);
      // trang có /Rotate: dựng bảng ở toạ độ cục bộ (gốc = góc trên-trái theo chiều nhìn) rồi xoay về hệ toạ độ trang bằng Matrix
      const DIR = { 0: [1, 0, 0, 1], 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0] }[R] || [1, 0, 0, 1];
      const x0 = R ? 0 : pos.x, yTop = R ? 0 : pos.y;
      const imgs = {}; let ims = 0, fills = '', lines = '', texts = '';
      async function cell(text, colIdx, yRowTop, h, bold, right) {
        const im = await image(text, { sizePt: 9, color: '#000000', bold });
        const key = 'I' + (ims++); imgs[key] = im.ref;
        const cx0 = x0 + cols.slice(0, colIdx).reduce((a2, b2) => a2 + b2, 0);
        const tx = right ? cx0 + cols[colIdx] - 5 - im.wPt : cx0 + 5, ty = yRowTop - h / 2 - im.hPt / 2;
        texts += `q ${n2(im.wPt)} 0 0 ${n2(im.hPt)} ${n2(tx)} ${n2(ty)} cm /${key} Do Q\n`;
      }
      let yy = yTop;
      for (let c = 0; c < headers.length; c++) await cell(headers[c], c, yy, hdrH, true, alg[c] === 'r'); yy -= hdrH;
      for (const r of rows) {
        if (r.color) fills += `${rgbOps(r.color)}\n${n2(x0)} ${n2(yy - rowH)} ${n2(W)} ${n2(rowH)} re f\n`;
        if (r.color && r.header) fills += `${n2(x0)} ${n2(yy - rowH)} ${n2(W)} ${n2(rowH)} re f\n`; // tiêu đề nhóm đậm hơn
        const cs = r.cells || [r.name, r.value]; for (let c = 0; c < cs.length; c++) await cell(cs[c], c, yy, rowH, !!r.header, alg[c] === 'r'); yy -= rowH;
      }
      if (hasTot) { const tc = Array.isArray(totalText) ? totalText : ['Tổng', totalText]; for (let c = 0; c < tc.length; c++) if (tc[c] !== '') await cell(tc[c], c, yy, rowH, true, alg[c] === 'r'); yy -= rowH; }
      lines += `0.55 0.55 0.55 RG 0.5 w\n${n2(x0)} ${n2(yy)} ${n2(W)} ${n2(H)} re S\n`;
      for (let i = 1; i <= rows.length + (hasTot ? 1 : 0); i++) { const ly = yTop - hdrH - (i - 1) * rowH; lines += `${n2(x0)} ${n2(ly)} m ${n2(x0 + W)} ${n2(ly)} l S\n`; }
      for (let c = 1, cx = 0; c < cols.length; c++) { cx += cols[c - 1]; lines += `${n2(x0 + cx)} ${n2(yTop)} m ${n2(x0 + cx)} ${n2(yy)} l S\n`; }
      const corners = [[x0, yTop - H], [x0 + W, yTop]], uc = R ? [[0, 0], [W, 0], [0, -H], [W, -H]].map(([lx, ly]) => [pos.x + lx * DIR[0] + ly * DIR[2], pos.y + lx * DIR[1] + ly * DIR[3]]) : null;
      const rect = R ? [Math.min(...uc.map((q) => q[0])), Math.min(...uc.map((q) => q[1])), Math.max(...uc.map((q) => q[0])), Math.max(...uc.map((q) => q[1]))] : [x0, yTop - H, x0 + W, yTop];
      annotate(ti, { nm, sub: 'Square', rect, contents, imgs, gs: GS(ZONE_ALPHA),
        content: (R ? `q ${DIR[0]} ${DIR[1]} ${DIR[2]} ${DIR[3]} ${n2(pos.x)} ${n2(pos.y)} cm\n` : '') + `1 1 1 rg\n${n2(x0)} ${n2(yy)} ${n2(W)} ${n2(H)} re f\nq /GS gs\n${fills}Q\n${lines}${texts}` + (R ? '\nQ' : ''), extra: { BS: { W: 0 } } });
    }
    const fmtA = (v) => Lab.formatAreaM2(v).replace(/\s*m²$/, ''), fmtL = (mm) => (mm / 1000).toFixed(2).replace('.', ',');
    // mỗi trang một bảng, chỉ thống kê đối tượng của chính trang đó (bảng ở trang thêm cuối file: tổng toàn file)
    const scope = (t) => (t.all ? null : t.page);
    for (const t of Object.values(doc.table || {})) { const tab = doc.zoneTable(scope(t)), o = doc.tblOpt || { area: true, points: true, total: true }; if (tab.rows.length) await statTable(t, TABLE_NM + ':' + t.page, 'Bảng thống kê Zone', ['Zone', o.area ? 'Diện tích (m²)' : o.points ? 'Chiều dài (m)' : ''], Model.zoneFlat(tab, fmtA, (m) => m.toFixed(2).replace('.', ',') + ' m', o), o.area && o.total ? fmtA(tab.total) : null); }
    for (const t of Object.values(doc.ptable || {})) { const pt = doc.pointTable(scope(t)); if (pt.rows.length) await statTable(t, POINT_TABLE_NM + ':' + t.page, 'Bảng thống kê điểm', ['Nhóm điểm', 'Số lượng'], pt.flat.map((r) => ({ header: r.header, name: r.name, color: r.color, value: String(r.count) })), String(pt.total)); }
    for (const t of Object.values(doc.ltable || {})) { const lt = doc.lineTable(scope(t)); if (lt.rows.length) await statTable(t, LINE_TABLE_NM + ':' + t.page, 'Bảng thống kê đường line', ['Đường line', 'Chiều dài (m)'], lt.flat.map((r) => ({ header: r.header, name: r.name, color: r.color, value: fmtL(r.mm) })), fmtL(lt.totalMm)); }

    for (const t of Object.values(doc.wtable || {})) { const wt = doc.wallTable(scope(t)), sp = Model.wallSpec(wt, (v) => v.toFixed(2).replace('.', ',')); if (sp.rows.length) await statTable(t, WALL_TABLE_NM + ':' + t.page, 'Bảng thống kê tường', sp.headers, sp.rows, sp.total, sp); }
    for (const t of Object.values(doc.otable || {})) { const sp = Model.openSpec(doc.openTypes(scope(t))); if (sp.rows.length) await statTable(t, OPEN_TABLE_NM + ':' + t.page, 'Bảng thống kê cửa', sp.headers, sp.rows, sp.total, sp); }

    for (const [pi, refs] of newRefs) {
      const node = pages[pi].node, cur = node.Annots(); const list = [];
      if (cur) for (let i = 0; i < cur.size(); i++) list.push(cur.get(i));
      node.set(PDFName.of('Annots'), ctx.obj(list.concat(refs)));
    }

    // 4. lưu mô hình
    const json = new TextEncoder().encode(JSON.stringify(doc.toJSON()));
    pdf.catalog.set(PDFName.of(DATA_KEY), ctx.register(ctx.flateStream(json)));
    return pdf.save();
  }

  async function readRiot(PDFLib, bytes) {
    const pdf = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    const st = pdf.context.lookup(pdf.catalog.get(PDFLib.PDFName.of(DATA_KEY)));
    if (!st) return null;
    let data;
    try { data = PDFLib.decodePDFRawStream(st).decode(); } catch (e) { data = st.getContents(); }
    try { return Model.RiotDoc.fromJSON(JSON.parse(new TextDecoder().decode(data))); } catch (e) { return null; }
  }

  const api = { writeRiot, readRiot, points, PREFIX, TABLE_NM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).pdfwrite = api;
})(typeof self !== 'undefined' ? self : globalThis);
