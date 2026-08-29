/**
 * Băm và so sánh an toàn.
 *
 * Dùng WebCrypto (có sẵn trên Node 18+, Cloudflare Workers, Deno, Bun) thay vì
 * node:crypto để backend chạy được trên mọi nền tảng — nơi đặt máy chủ chưa chốt.
 */

const BO_MA = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** HMAC-SHA256, trả về chuỗi hex. */
export async function hmac(khoaBiMat, duLieu) {
  const khoa = await crypto.subtle.importKey(
    'raw', BO_MA.encode(khoaBiMat), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', khoa, BO_MA.encode(String(duLieu))));
}

/** SHA-256, dùng để băm số điện thoại và định danh thiết bị trong nhật ký. */
export async function sha256(duLieu) {
  return hex(await crypto.subtle.digest('SHA-256', BO_MA.encode(String(duLieu))));
}

/**
 * So sánh hai chuỗi hex trong thời gian không phụ thuộc nội dung.
 * Dùng khi đối chiếu OTP: so sánh thường cho phép đoán mã theo thời gian phản hồi.
 */
export function soSanhAnToan(a, b) {
  const x = String(a ?? '');
  const y = String(b ?? '');
  if (x.length !== y.length) return false;
  let khac = 0;
  for (let i = 0; i < x.length; i++) khac |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return khac === 0;
}

/** Chuỗi ngẫu nhiên dạng hex, dùng làm mã phiên và token xem kết quả. */
export function chuoiNgauNhien(soByte = 16) {
  const b = new Uint8Array(soByte);
  crypto.getRandomValues(b);
  return hex(b.buffer);
}

/**
 * Sinh OTP n chữ số bằng nguồn ngẫu nhiên mật mã.
 * Dùng phép loại bỏ (rejection sampling) để mọi mã có xác suất bằng nhau —
 * lấy phần dư trực tiếp sẽ khiến các mã đầu dải xuất hiện nhiều hơn.
 */
export function sinhOtp(soChuSo = 6) {
  const gioiHan = 10 ** soChuSo;
  const nguong = Math.floor(0xffffffff / gioiHan) * gioiHan;
  const b = new Uint32Array(1);
  let v;
  do {
    crypto.getRandomValues(b);
    v = b[0];
  } while (v >= nguong);
  return String(v % gioiHan).padStart(soChuSo, '0');
}
