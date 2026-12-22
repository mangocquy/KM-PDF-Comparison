/* Khung 3 tab: PDF comparison | PDF Tabulation | PDF feng shui. Mỗi tab là một trang riêng chạy trong iframe; đổi tab chỉ ẩn/hiện nên không mất file đang mở. */
(function () {
  'use strict';
  const T = { cmp: { tab: document.getElementById('tabCmp'), fr: document.getElementById('frCmp') }, riot: { tab: document.getElementById('tabRiot'), fr: document.getElementById('frRiot') }, feng: { tab: document.getElementById('tabFeng'), fr: document.getElementById('frFeng') } };
  const KEYMAP = { '1': 'cmp', '2': 'riot', '3': 'feng' };
  let cur = 'cmp';
  function show(name) {
    if (!T[name]) return; cur = name;
    for (const k of Object.keys(T)) { const on = k === name; T[k].tab.classList.toggle('on', on); T[k].tab.setAttribute('aria-selected', on ? 'true' : 'false'); T[k].fr.classList.toggle('on', on); }
    const f = T[name].fr; if (!f.getAttribute('src') && !f.hasAttribute('srcdoc')) { if (f.dataset.src) f.setAttribute('src', f.dataset.src); else if (f.dataset.srcdoc) f.srcdoc = f.dataset.srcdoc; } // tab KM riot chỉ nạp khi mở lần đầu
    try { f.contentWindow.focus(); } catch (e) { /* bỏ qua */ }
  }
  for (const k of Object.keys(T)) T[k].tab.addEventListener('click', () => show(k));
  document.addEventListener('keydown', (e) => { if (e.ctrlKey && KEYMAP[e.key]) { e.preventDefault(); show(KEYMAP[e.key]); } });
  // các trang con gọi: chỉ tab đang hiện mới nhận file mở từ ngoài / thông báo tải xuống
  window.KMShell = { show, current: () => cur, isActive: (win) => T[cur].fr.contentWindow === win };
  // phím Ctrl+1 / Ctrl+2 cũng dùng được khi con trỏ đang ở trong trang con
  for (const k of Object.keys(T)) T[k].fr.addEventListener('load', () => { try { T[k].fr.contentWindow.addEventListener('keydown', (e) => { if (e.ctrlKey && KEYMAP[e.key]) { e.preventDefault(); show(KEYMAP[e.key]); } }, true); } catch (x) { /* bỏ qua */ } });
})();
