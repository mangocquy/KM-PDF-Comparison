/* KM riot - mô hình tài liệu: tỉ lệ theo trang, các mục đo/markup, zone, vị trí bảng; lưu/đọc JSON */
(function (root) {
  'use strict';
  const need = (n) => (typeof require === 'function' ? require('./' + n + '.js') : root.KMRiot[n]);
  const Cal = need('calibration'), Shp = need('shapes'), Grp = need('groups'), Zn = need('zones');
  const VERSION = 1;

  class RiotDoc {
    constructor() { this.nextId = 1; this.cals = {}; this._items = {}; this.zones = new Zn.ZoneRegistry(); this.table = {}; this.ptable = {}; this.ltable = {}; this.wtable = {}; this.otable = {}; this.tblOpt = { area: true, points: true, total: true }; this.wallGroups = []; this.wallSeq = 0; this.openGroups = []; this.openSeq = 0; this.wallOpacity = 60; this.lineSeq = 0; this.groups = []; }

    getCal(page) { return this.cals[page] || null; }
    setCal(page, cal) { this.cals[page] = { mmPerUnit: cal.mmPerUnit }; }
    copyCalToAll(numPages, fromPage) {
      const src = this.getCal(fromPage || 1); if (!src) return;
      for (let p = 1; p <= numPages; p++) this.cals[p] = { mmPerUnit: src.mmPerUnit };
    }

    setGroup(name, color) { const g = this.groups.find((x) => x.name === name); if (g) { g.color = color; for (const page of Object.keys(this._items)) for (const it of this._items[page]) if (it.type === 'measure' && it.group === name) it.color = color; } else this.groups.push({ name, color }); } // đổi màu nhóm thì mọi đối tượng trong nhóm đổi theo

    items(page) { return (this._items[page] || []).slice(); }
    // bảng thống kê: mỗi trang một bảng (map trang -> {page,x,y}); bảng 'all' (trang thêm cuối file) tính toàn bộ file
    _pg(pg) { const a = this.pagesWithItems(); return pg == null ? a : a.filter((p) => p === +pg); }
    pagesWithItems() { return Object.keys(this._items).map(Number).sort((a, b) => a - b); }
    addItem(page, item) { const it = { ...item, id: this.nextId++, page }; if (it.type === 'measure' && it.kind === 'length' && !it.name) it.name = 'Line ' + (++this.lineSeq);  /* tên Line tự đặt, không bao giờ dùng lại */ (this._items[page] = this._items[page] || []).push(it); return it; }
    findItem(id) {
      for (const p of Object.keys(this._items)) { const it = this._items[p].find((x) => x.id === id); if (it) return it; }
      return null;
    }
    removeItem(id) { for (const p of Object.keys(this._items)) this._items[p] = this._items[p].filter((x) => x.id !== id && !(x.kind === 'opening' && x.host === id)); /* xóa tường thì xóa luôn cửa gắn trên tường */ }

    // gán nhóm / màu cho nhiều điểm cùng lúc (nhóm chưa có thì tạo mới với màu `color`)
    setItemsGroup(ids, name, color) {
      let g = this.groups.find((x) => x.name === name); if (!g) { g = { name, color: color || '#185FA5' }; this.groups.push(g); }
      for (const id of ids) { const it = this.findItem(id); if (it) { it.group = g.name; it.color = g.color; } }
      return g;
    }
    setItemsColor(ids, color) { for (const id of ids) { const it = this.findItem(id); if (it) it.color = color; } }
    // bảng thống kê điểm: số điểm theo nhóm trên mọi trang
    pointTable(pg) {
      const PG = this._pg(pg), acc = new Map();
      for (const page of PG) for (const it of this._items[page]) {
        if (it.type !== 'measure' || it.kind !== 'count') continue;
        const key = it.name || it.group; // điểm chưa đặt tên riêng thì thống kê theo tên nhóm
        const a = acc.get(key) || { name: key, count: 0, color: null }; a.count += it.count || 1; if (!a.color) a.color = it.color; acc.set(key, a);
      }
      const order = this.groups.map((g) => g.name), rows = Array.from(acc.values()).map((r) => { const g = this.groups.find((x) => x.name === r.name); return { name: r.name, count: r.count, color: g ? g.color : r.color }; });
      rows.sort((a, b) => { const ia = order.indexOf(a.name), ib = order.indexOf(b.name); return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib); });
      // dạng phẳng để vẽ bảng: tiêu đề nhóm (tên nhóm + tổng điểm), điểm đã đặt tên riêng hiện thành dòng con
      const flat = [], gorder = this.groups.map((g) => g.name), items = [];
      for (const page of PG) for (const it of this._items[page]) if (it.type === 'measure' && it.kind === 'count') { items.push(it); if (!gorder.includes(it.group)) gorder.push(it.group); }
      for (const gname of gorder) {
        const is = items.filter((i) => i.group === gname); if (!is.length) continue; const grp = this.groups.find((g) => g.name === gname), m = new Map(); let un = 0;
        for (const i of is) { const c = i.count || 1; if (i.name && i.name !== gname) { const a = m.get(i.name) || { header: false, name: i.name, color: i.color, count: 0 }; a.count += c; m.set(i.name, a); } else un += c; }
        flat.push({ header: true, name: gname, color: grp ? grp.color : is[0].color, count: is.reduce((t, i) => t + (i.count || 1), 0) });
        if (m.size) { for (const a of m.values()) flat.push(a); if (un) flat.push({ header: false, name: '(chưa đặt tên)', color: is[0].color, count: un }); }
      }
      // dạng danh sách theo nhóm: mỗi (nhóm, tên) một dòng gộp các điểm cùng tên, kèm ids để đổi tên / chuyển nhóm
      const entries = [], em = new Map();
      for (const i of items) { const k = i.group + '\u0001' + (i.name || ''); let e = em.get(k); if (!e) { e = { group: i.group, name: i.name || '', color: i.color, count: 0, ids: [] }; em.set(k, e); entries.push(e); } e.count += i.count || 1; e.ids.push(i.id); }
      return { rows, flat, entries, total: rows.reduce((t, r) => t + r.count, 0) };
    }

    // đổi tên nhóm đo: cập nhật cả các đối tượng thuộc nhóm; trả về chuỗi lỗi hoặc null nếu thành công
    renameGroup(oldName, newName) {
      const nw = String(newName || '').trim(), g = this.groups.find((x) => x.name === oldName);
      if (!g) return 'Không tìm thấy nhóm'; if (!nw) return 'Tên nhóm không được để trống'; if (nw === oldName) return null;
      if (this.groups.some((x) => x.name === nw)) return 'Đã có nhóm tên "' + nw + '"';
      g.name = nw; for (const page of Object.keys(this._items)) for (const it of this._items[page]) if (it.group === oldName) it.group = nw; return null;
    }
    // đặt tên cho nhiều điểm/đường cùng lúc (ids), hoặc đổi tên mọi điểm đang mang tên oldName
    setItemsName(ids, name) { const nw = String(name || '').trim(); if (!nw) return 'Tên không được để trống'; for (const id of ids) { const it = this.findItem(id); if (it && (it.kind === 'count' || it.kind === 'length')) it.name = nw; } return null; }
    renamePoints(oldName, newName) {
      const nw = String(newName || '').trim(); if (!nw) return 'Tên không được để trống';
      for (const page of Object.keys(this._items)) for (const it of this._items[page]) if (it.type === 'measure' && it.kind === 'count' && (it.name || it.group) === oldName) it.name = nw; return null;
    }
    // đổi tên đường line (cho phép nhiều đường cùng tên, ví dụ "1.5mm": bảng thống kê gộp chiều dài theo tên)
    renameLine(id, newName) {
      const it = this.findItem(id), nw = String(newName || '').trim(); if (!it || it.kind !== 'length') return 'Không tìm thấy đường line'; if (!nw) return 'Tên không được để trống'; if (nw === it.name) return null;
      it.name = nw; return null;
    }
    // bảng thống kê đường line: mỗi đường một dòng (chiều dài mm theo tỉ lệ của trang), tổng cuối bảng
    /* ---- tường: nhóm tường có độ dày + chiều cao; diện tích tường = tổng chiều dài × chiều cao ---- */
    addWallGroup(o) {
      const g = Object.assign({ name: 'Tường ' + ((o && o.thickMm) || 220), color: '#8e5a2b', thickMm: 220, heightMm: 3000, nameCustom: false }, o || {}); g.id = ++this.wallSeq;
      this.wallGroups.push(g); return g;
    }
    wallGroup(id) { return this.wallGroups.find((g) => g.id === id) || null; }
    removeWallGroup(id) { if (this.wallItemsOf(id).length) return false; this.wallGroups = this.wallGroups.filter((g) => g.id !== id); return true; }
    wallItemsOf(id) { const out = []; for (const p of Object.keys(this._items)) for (const it of this._items[p]) if (it.type === 'measure' && it.kind === 'wall' && it.wall === id) out.push(it); return out; }
    setWallGroup(id, patch) {
      const g = this.wallGroup(id); if (!g) return;
      const oldT = g.thickMm;
      if (patch.name !== undefined) g.nameCustom = true;              /* tự gõ tên → không chạy theo độ dày nữa */
      Object.assign(g, patch);
      if (patch.thickMm && patch.thickMm !== oldT && patch.name === undefined) {
        const m = /\d+(?:[.,]\d+)?/.exec(g.name || '');
        const auto = g.nameCustom === false || (g.nameCustom === undefined && m && /^Tường/.test(g.name) && parseFloat(m[0].replace(',', '.')) === oldT);
        if (auto && m) { g.name = 'Tường ' + patch.thickMm; g.nameCustom = false; }   /* bỏ luôn hậu tố (2) */
      }
      if (patch.color) for (const it of this.wallItemsOf(id)) it.color = patch.color;
      if (patch.thickMm) for (const o of this.openingsOf(id)) this.rebuildOpening(o);
    }
    /* ---- lỗ mở tường: cửa đi / cửa sổ, rộng × cao (mm), dày bằng tường nên không cần tính; trừ khỏi diện tích tường ---- */
    openingsOf(id) { const out = []; for (const p of Object.keys(this._items)) for (const it of this._items[p]) if (it.type === 'measure' && it.kind === 'opening' && it.wall === id) out.push(it); return out; }
    /* nhóm cửa: mỗi nhóm có loại (cửa đi / cửa sổ), rộng × cao; cửa thuộc nhóm nào thì lấy kích thước của nhóm đó.
       Nhóm tường của cửa tự lấy theo tường chứa nó. */
    addOpenGroup(o) {
      const g = Object.assign({ otype: 'door', wMm: 900, hMm: 2100 }, o || {}); g.otype = g.otype === 'window' ? 'window' : 'door';
      if (!g.name) g.name = (g.otype === 'window' ? 'Cửa sổ ' : 'Cửa đi ') + (this.openGroups.filter((x) => x.otype === g.otype).length + 1);
      g.id = ++this.openSeq; this.openGroups.push(g); return g;
    }
    openGroup(id) { return this.openGroups.find((g) => g.id === id) || null; }
    openGroupsOf(otype) { return this.openGroups.filter((g) => g.otype === otype); }
    ensureOpenGroup(otype) { return this.openGroupsOf(otype)[0] || this.addOpenGroup(otype === 'window' ? { otype: 'window', wMm: 1200, hMm: 1200 } : { otype: 'door', wMm: 900, hMm: 2100 }); }
    allOpenings() { const out = []; for (const p of Object.keys(this._items)) for (const it of this._items[p]) if (it.type === 'measure' && it.kind === 'opening') out.push(it); return out.sort((a, b) => a.id - b.id); }
    normOpenings() { // cửa cũ / cửa chưa có nhóm: gom vào nhóm cùng loại + kích thước (tạo nhóm nếu chưa có)
      for (const it of this.allOpenings()) {
        if (it.ogrp && this.openGroup(it.ogrp)) continue; const o = it.otype === 'window' ? 'window' : 'door';
        const g = this.openGroups.find((x) => x.otype === o && x.wMm === it.wMm && x.hMm === it.hMm) || this.addOpenGroup({ otype: o, wMm: it.wMm, hMm: it.hMm }); it.ogrp = g.id;
      }
    }
    refreshOpenings() { // kích thước theo nhóm cửa, nhóm tường theo tường chứa nó
      this.normOpenings();
      for (const it of this.allOpenings()) { const g = this.openGroup(it.ogrp); if (g) { it.wMm = g.wMm; it.hMm = g.hMm; it.otype = g.otype; } const h = it.host ? this.findItem(it.host) : null; if (h && h.kind === 'wall') it.wall = h.wall; }
    }
    setOpenGroup(id, patch) { const g = this.openGroup(id); if (!g) return; Object.assign(g, patch); this.refreshOpenings(); for (const it of this.allOpenings()) if (it.ogrp === id) this.rebuildOpening(it); }
    removeOpenGroup(id) { const g = this.openGroup(id); if (!g) return false; if (this.allOpenings().some((it) => it.ogrp === id)) return false; if (this.openGroupsOf(g.otype).length <= 1) return false; this.openGroups = this.openGroups.filter((x) => x.id !== id); return true; }
    /* thống kê theo nhóm cửa: STT | nhóm (mã CĐ1, CS1…) | kích thước | số lượng */
    openTypes(pg) {
      this.refreshOpenings(); const out = [];
      for (const o of ['door', 'window']) this.openGroupsOf(o).forEach((g, i) => out.push({ key: o + '|' + g.id, id: g.id, otype: o, wMm: g.wMm, hMm: g.hMm, no: i + 1, code: (o === 'window' ? 'CS' : 'CĐ') + (i + 1), name: g.name, count: this.allOpenings().filter((it) => it.ogrp === g.id && (pg == null || it.page === +pg)).length, areaEach: (g.wMm / 1000) * (g.hMm / 1000), areaTotal: 0 }));
      for (const t of out) t.areaTotal = t.areaEach * t.count; return out;
    }
    openType(it) { return this.openTypes().find((t) => t.id === it.ogrp) || null; }
    rebuildOpening(it) {
      const g = this.wallGroup(it.wall), cal = this.getCal(it.page), mpu = (cal && cal.mmPerUnit) || it.mpu || 1, hw = it.wMm / 2 / mpu, ht = (g ? g.thickMm : 200) / 2 / mpu;
      const u = [Math.cos(it.ang || 0), Math.sin(it.ang || 0)], n = [-u[1], u[0]], c = it.pos;
      const P = (a, b) => [c[0] + u[0] * a + n[0] * b, c[1] + u[1] * a + n[1] * b];
      const q = [P(-hw, -ht), P(hw, -ht), P(hw, ht), P(-hw, ht)];
      it.path = Shp.path([Shp.seg(q[0], q[1]), Shp.seg(q[1], q[2]), Shp.seg(q[2], q[3]), Shp.seg(q[3], q[0])], true);
    }
    wallTable(pg) {
      this.refreshOpenings();
      const uncal = new Set(), groups = this.wallGroups.map((g) => ({ ...g, lengthMm: 0, areaM2: 0, volM3: 0, count: 0, doorCount: 0, doorAreaM2: 0, winCount: 0, winAreaM2: 0, netAreaM2: 0 }));
      for (const page of this._pg(pg)) for (const it of this._items[page]) {
        if (it.type !== 'measure' || it.kind !== 'wall') continue;
        const cal = this.getCal(page), r = groups.find((x) => x.id === it.wall); if (!r) continue;
        if (!cal) { uncal.add(page); continue; }
        const mm = Cal.toMm(cal, Shp.pathLength(it.path)); r.lengthMm += mm; r.count++;
      }
      for (const page of this._pg(pg)) for (const it of this._items[page]) {
        if (it.type !== 'measure' || it.kind !== 'opening') continue;
        const r = groups.find((x) => x.id === it.wall); if (!r) continue; const k = it.otype === 'window' ? 'win' : 'door';
        r[k + 'Count'] += 1; r[k + 'AreaM2'] += (it.wMm / 1000) * (it.hMm / 1000);
      }
      for (const r of groups) { r.areaM2 = (r.lengthMm / 1000) * (r.heightMm / 1000); r.netAreaM2 = Math.max(0, r.areaM2 - r.doorAreaM2 - r.winAreaM2); r.volM3 = r.netAreaM2 * (r.thickMm / 1000); }
      return { groups, totalLengthMm: groups.reduce((a, r) => a + r.lengthMm, 0), totalAreaM2: groups.reduce((a, r) => a + r.areaM2, 0), totalOpenM2: groups.reduce((a, r) => a + r.doorAreaM2 + r.winAreaM2, 0), totalNetAreaM2: groups.reduce((a, r) => a + r.netAreaM2, 0), totalVolM3: groups.reduce((a, r) => a + r.volM3, 0), uncalibratedPages: Array.from(uncal).sort((a, b) => a - b) };
    }

    lineTable(pg) {
      const rows = [], uncalibratedLines = [];
      for (const page of this._pg(pg)) for (const it of this._items[page]) {
        if (it.type !== 'measure' || it.kind !== 'length') continue;
        const cal = this.getCal(page); if (!cal) { uncalibratedLines.push(it.name); continue; }
        rows.push({ id: it.id, name: it.name, group: it.group, color: it.color, mm: Cal.toMm(cal, Shp.pathLength(it.path)), page });
      }
      const by = new Map(); for (const r of rows) { const a = by.get(r.name) || { name: r.name, color: r.color, mm: 0, count: 0 }; a.mm += r.mm; a.count++; by.set(r.name, a); }
      // dạng phẳng để vẽ bảng: dòng tiêu đề nhóm (tên nhóm + tổng nhóm) rồi các đường cùng tên gộp lại trong nhóm đó
      const flat = [], order = this.groups.map((g) => g.name); for (const r of rows) if (!order.includes(r.group)) order.push(r.group);
      for (const gname of order) {
        const rs = rows.filter((r) => r.group === gname); if (!rs.length) continue; const grp = this.groups.find((g) => g.name === gname), gcol = grp ? grp.color : rs[0].color, m = new Map();
        for (const r of rs) { const a = m.get(r.name) || { header: false, name: r.name, color: r.color, mm: 0, count: 0 }; a.mm += r.mm; a.count++; m.set(r.name, a); }
        flat.push({ header: true, name: gname, color: gcol, mm: rs.reduce((t, r) => t + r.mm, 0) }); for (const a of m.values()) flat.push(a);
      }
      return { rows, byName: Array.from(by.values()), flat, totalMm: rows.reduce((t, r) => t + r.mm, 0), uncalibratedLines };
    }

    addZone(page, outer, holes, color) {
      const z = this.zones.add(outer, holes, color); z.id = this.nextId++; z.page = page; return z;
    }
    removeZone(id) { const z = this.zones.zones.find((x) => x.id === id); if (z) this.zones.remove(z); }
    /** điểm đánh số của zone: viền ngoài từ điểm đầu theo thứ tự vẽ (chữ nhật: 1 = góc bấm đầu, 2 = góc kề theo chiều ngang, 3 = góc đối diện, 4 = góc còn lại), các lỗ đánh số tiếp; kèm cạnh i–(i+1) và độ dài (đơn vị PDF). Hình tròn không có điểm. */
    zonePoints(z) {
      const points = [], edges = []; let n = 0;
      for (const P of [z.outer].concat(z.holes || [])) {
        const segs = Shp.withClosing(P); if (!segs.length || segs.every((s) => s.type === 'arc') && segs.length <= 2) continue;
        const first = n + 1;
        segs.forEach((sg, i) => { n++; points.push({ n, p: sg.a.slice() }); const to = i === segs.length - 1 ? first : n + 1; edges.push({ from: n, to, label: n + '–' + to, len: Shp.pathLength(Shp.path([sg], false)) }); });
      }
      return { points, edges };
    }
    zoneTable(pg) {
      const rows = [], uncalibratedZones = [];
      for (const z of this.zones.zones) {
        if (pg != null && z.page !== +pg) continue;
        const cal = this.getCal(z.page);
        if (!cal) { uncalibratedZones.push(z.name); continue; }
        rows.push({ name: z.name, color: z.color, areaM2: Cal.toM2(cal, Shp.regionArea(z.outer, z.holes)), textColor: Zn.textColorFor(z.color), page: z.page, edges: this.zonePoints(z).edges.map((e) => ({ label: e.label, m: Cal.toMm(cal, e.len) / 1000 })) });
      }
      return { rows, total: rows.reduce((a, r) => a + r.areaM2, 0), uncalibratedZones };
    }

    groupSummary() {
      const groups = {}, uncal = new Set();
      for (const page of this.pagesWithItems()) {
        const measures = this._items[page].filter((i) => i.type === 'measure');
        const cal = this.getCal(page);
        const usable = measures.filter((i) => i.kind === 'count' || cal);
        if (measures.some((i) => i.kind !== 'count') && !cal) uncal.add(page);
        const part = Grp.summarize(usable.map((i) => ({ group: i.group, kind: i.kind, path: i.path || null, count: i.count || 1 })), cal || { mmPerUnit: 1 });
        for (const [g, t] of Object.entries(part)) {
          const a = groups[g] || (groups[g] = { lengthMm: 0, areaM2: 0, count: 0 });
          a.lengthMm += t.lengthMm; a.areaM2 += t.areaM2; a.count += t.count;
        }
      }
      return { groups, uncalibratedPages: Array.from(uncal).sort((a, b) => a - b) };
    }

    toJSON() { return { version: VERSION, nextId: this.nextId, cals: this.cals, items: this._items, zones: this.zones.toJSON(), table: this.table, ptable: this.ptable, ltable: this.ltable, wtable: this.wtable, otable: this.otable, tblOpt: this.tblOpt, wallGroups: this.wallGroups, wallSeq: this.wallSeq, openGroups: this.openGroups, openSeq: this.openSeq, wallOpacity: this.wallOpacity, lineSeq: this.lineSeq, groups: this.groups }; }
    static fromJSON(data) {
      const d = new RiotDoc();
      if (!data || data.version !== VERSION) return d;
      d.nextId = data.nextId || 1; d.cals = data.cals || {}; d._items = data.items || {}; d.zones = Zn.ZoneRegistry.fromJSON(data.zones); d.table = normTbl(data.table); d.ptable = normTbl(data.ptable); d.ltable = normTbl(data.ltable); d.wtable = normTbl(data.wtable); d.otable = normTbl(data.otable); d.tblOpt = Object.assign({ area: true, points: true, total: true }, data.tblOpt || {}); d.wallGroups = data.wallGroups || []; d.wallSeq = data.wallSeq || 0; d.wallOpacity = Number.isFinite(data.wallOpacity) ? data.wallOpacity : 60; d.openGroups = data.openGroups || []; d.openSeq = data.openSeq || 0; d.normOpenings(); d.lineSeq = data.lineSeq || 0; d.groups = Array.isArray(data.groups) ? data.groups : [];
      return d;
    }
  }
  // bản cũ lưu 1 bảng duy nhất {page,x,y}; bản mới là map trang -> bảng
  function normTbl(v) { if (!v) return {}; if (typeof v.x === 'number' && typeof v.y === 'number') { const o = {}; o[v.newPage ? 'new' : v.page] = v; return o; } return v; }
  /** dòng bảng Zone: dòng zone rồi các dòng cạnh "Điểm 1–2" (độ dài m) */
  function zoneFlat(zt, fmtA, fmtL, opt) { const o = Object.assign({ area: true, points: true, total: true }, opt || {}), out = []; for (const r of zt.rows) { out.push({ name: r.name, color: r.color, value: o.area ? fmtA(r.areaM2) : '', header: true }); if (o.points) for (const e of r.edges || []) out.push({ name: '  Điểm ' + e.label, color: r.color, value: fmtL(e.m), sub: true }); } return out; }
  /** bảng thống kê tường: Nhóm tường | Dày | Dài | Cao | Diện tích thực (đã trừ cửa); fmt2(v) định dạng số 2 lẻ */
  function wallSpec(wt, f2) {
    const rows = wt.groups.filter((r) => r.count).map((r) => ({ color: r.color, cells: [r.name, String(r.thickMm), f2(r.lengthMm / 1000), f2(r.heightMm / 1000), f2(r.netAreaM2)] }));
    return { cols: [88, 48, 46, 42, 66], align: ['l', 'r', 'r', 'r', 'r'], headers: ['Nhóm tường', 'Dày (mm)', 'Dài (m)', 'Cao (m)', 'DT thực (m²)'], rows, total: ['Tổng', '', f2(wt.totalLengthMm / 1000), '', f2(wt.totalNetAreaM2)] };
  }
  /** bảng thống kê cửa: STT | Loại cửa (mã) | Kích thước | Số lượng — chỉ các nhóm có cửa */
  function openSpec(types) {
    const used = types.filter((t) => t.count), rows = used.map((t, i) => ({ color: t.otype === 'window' ? '#3b82c4' : '#d9822b', cells: [String(i + 1), t.name + ' (' + t.code + ')', t.wMm + ' x ' + t.hMm, String(t.count)] }));
    return { cols: [28, 112, 70, 40], align: ['l', 'l', 'r', 'r'], headers: ['STT', 'Loại cửa', 'Kích thước', 'SL'], rows, total: ['Tổng', '', '', String(used.reduce((a, t) => a + t.count, 0))] };
  }
  const api = { RiotDoc, VERSION, zoneFlat, wallSpec, openSpec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.KMRiot = root.KMRiot || {}).model = api;
})(typeof self !== 'undefined' ? self : globalThis);
