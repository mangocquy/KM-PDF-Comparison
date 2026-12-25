/* Khung 3 tab: PDF comparison | PDF Tabulation | PDF feng shui. Mỗi tab là một trang riêng chạy trong iframe; đổi tab chỉ ẩn/hiện nên không mất file đang mở. */
(function () {
  'use strict';
  const T = { cmp: { tab: document.getElementById('tabCmp'), fr: document.getElementById('frCmp') }, riot: { tab: document.getElementById('tabRiot'), fr: document.getElementById('frRiot') }, feng: { tab: document.getElementById('tabFeng'), fr: document.getElementById('frFeng') }, bim: { tab: document.getElementById('tabBim'), fr: document.getElementById('frBim') } };
  const KEYMAP = { '1': 'bim', '2': 'cmp', '3': 'riot', '4': 'feng' };
  let cur = 'bim';
  function show(name) {
    if (!T[name]) return; cur = name;
    for (const k of Object.keys(T)) { const on = k === name; T[k].tab.classList.toggle('on', on); T[k].tab.setAttribute('aria-selected', on ? 'true' : 'false'); T[k].fr.classList.toggle('on', on); }
    const f = T[name].fr; if (!f.getAttribute('src') && !f.hasAttribute('srcdoc')) { if (f.dataset.src) f.setAttribute('src', f.dataset.src); else if (f.dataset.srcdoc) f.srcdoc = f.dataset.srcdoc; } // tab KM riot chỉ nạp khi mở lần đầu
    try { f.contentWindow.focus(); } catch (e) { /* bỏ qua */ }
  }
  for (const k of Object.keys(T)) T[k].tab.addEventListener('click', () => show(k));
  show('bim'); // mặc định mở tab BIM tool 3D mỗi lần tải lại (Ctrl+F5)
  document.addEventListener('keydown', (e) => { if (e.ctrlKey && KEYMAP[e.key]) { e.preventDefault(); show(KEYMAP[e.key]); } });
  // nút toàn màn hình: phóng cả khung (thanh tab + các tab) lên toàn màn hình; bấm lại để thu nhỏ
  const fsBtn = document.getElementById('btnFs'), de = document.documentElement;
  function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function fsSync() {
    fsBtn.classList.toggle('on', fsOn()); fsBtn.title = fsOn() ? 'Thoát toàn màn hình (hoặc giữ Esc khoảng 1 giây)' : 'Toàn màn hình (giữ Esc khoảng 1 giây để thoát)';
    // trong toàn màn hình, xin trình duyệt chuyển phím Esc cho trang (để Esc còn dùng kết thúc lệnh vẽ); giữ Esc ~1 giây mới thoát
    try { if (navigator.keyboard) { if (fsOn()) navigator.keyboard.lock(['Escape']); else navigator.keyboard.unlock(); } } catch (e) { /* bỏ qua */ }
    try { T[cur].fr.contentWindow.focus(); } catch (e) { /* bỏ qua */ }
  }
  fsBtn.addEventListener('click', () => {
    try {
      if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { const r = de.requestFullscreen || de.webkitRequestFullscreen; if (r) { const pr = r.call(de); if (pr && pr.catch) pr.catch(() => { /* bị chặn */ }); } }
    } catch (e) { /* bỏ qua */ }
  });
  document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);
  // các trang con gọi: chỉ tab đang hiện mới nhận file mở từ ngoài / thông báo tải xuống
  window.KMShell = { show, current: () => cur, isActive: (win) => T[cur].fr.contentWindow === win };
  // phím Ctrl+1 / Ctrl+2 cũng dùng được khi con trỏ đang ở trong trang con
  for (const k of Object.keys(T)) T[k].fr.addEventListener('load', () => { try { T[k].fr.contentWindow.addEventListener('keydown', (e) => { if (e.ctrlKey && KEYMAP[e.key]) { e.preventDefault(); show(KEYMAP[e.key]); } }, true); } catch (x) { /* bỏ qua */ } });
})();
