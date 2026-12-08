/* Kiểm tra key bản quyền (ECDSA P-256, chạy hoàn toàn offline).
   Key: KM1.<payload base64url>.<chữ ký base64url>   — payload: {v,p:số ĐT,n:tên,i:ngày cấp,e?:ngày hết hạn} */
(function (root) {
  'use strict';
  const cryptoObj = (root.crypto && root.crypto.subtle) ? root.crypto : (typeof require === 'function' ? require('crypto').webcrypto : null);

  function normalizePhone(raw) {
    let d = String(raw || '').replace(/[^\d+]/g, '');
    if (d.startsWith('+84')) d = '0' + d.slice(3); else if (d.startsWith('84') && d.length >= 11) d = '0' + d.slice(2);
    return d.replace(/\D/g, '');
  }
  const validPhone = (p) => /^\d{9,15}$/.test(p);
  const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  /* Định danh gắn với key: email (chữ thường) hoặc số điện thoại đã chuẩn hoá */
  function normalizeId(raw) { const t = String(raw || '').trim(); return t.includes('@') ? t.toLowerCase() : normalizePhone(t); }
  const validId = (id) => (id.includes('@') ? validEmail(id) : validPhone(id));
  function b64uToBytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    if (typeof atob === 'function') { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(s, 'base64'));
  }
  const todayISO = (now) => { const d = now || new Date(); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const fail = (code, message) => ({ ok: false, code, message });

  /** opts: {pubKey, now:Date} → {ok, payload} | {ok:false, code, message} */
  async function verify(token, phoneInput, opts) {
    opts = opts || {};
    const pub = opts.pubKey || root.KM_PUBKEY;
    token = String(token || '').replace(/\s+/g, '');
    const phone = normalizeId(phoneInput);
    if (!validId(phone)) return fail('phone-format', 'Số điện thoại hoặc email chưa hợp lệ.');
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== 'KM1') return fail('format', 'Key không đúng định dạng. Hãy dán nguyên văn key nhận được (bắt đầu bằng KM1.).');
    let payload, sig;
    try { payload = JSON.parse(new TextDecoder().decode(b64uToBytes(parts[1]))); sig = b64uToBytes(parts[2]); }
    catch (e) { return fail('format', 'Key bị lỗi hoặc thiếu ký tự. Hãy sao chép lại đầy đủ.'); }
    if (!pub || !cryptoObj) return fail('env', 'Không kiểm tra được key trên thiết bị này.');
    let okSig = false;
    try {
      const key = await cryptoObj.subtle.importKey('jwk', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      okSig = await cryptoObj.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, new TextEncoder().encode(parts[0] + '.' + parts[1]));
    } catch (e) { okSig = false; }
    if (!okSig) return fail('signature', 'Key không hợp lệ (chữ ký không khớp).');
    if (!payload || payload.v !== 1 || typeof payload.p !== 'string') return fail('format', 'Key không hợp lệ.');
    if (payload.p !== phone) return fail('phone', 'Key này không được cấp cho số điện thoại / email đã nhập.');
    if (payload.e && todayISO(opts.now) > payload.e) return fail('expired', 'Key đã hết hạn ngày ' + payload.e + '. Vui lòng xin key mới.');
    return { ok: true, payload };
  }
  const api = { verify, normalizePhone, normalizeId, validId, validPhone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KMLicense = api;
})(typeof self !== 'undefined' ? self : globalThis);
