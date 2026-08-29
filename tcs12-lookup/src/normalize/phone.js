/**
 * Số điện thoại Việt Nam, chuẩn hóa về E.164 (+84…).
 *
 * Bắt buộc phải chuẩn hóa ngay khi nạp: nếu để lẫn 0912…, 84912… và
 * +84912… trong cơ sở dữ liệu thì bước đối chiếu OTP sẽ trượt dù số đúng.
 */

// Đầu số di động đang lưu hành (sau mã quốc gia): 3x 5x 7x 8x 9x
const DAU_SO_DI_DONG = /^[35789]\d{8}$/;

/**
 * @returns {{ok: boolean, e164?: string, bonSoCuoi?: string, diDong?: boolean, loi?: string}}
 */
export function chuanHoaSdt(thoRaw) {
  let s = String(thoRaw ?? '').replace(/[^\d+]/g, '');
  if (!s) return { ok: false, loi: 'trong' };

  if (s.startsWith('+84')) s = s.slice(3);
  else if (s.startsWith('84') && s.length >= 11) s = s.slice(2);
  else if (s.startsWith('0')) s = s.slice(1);
  else if (s.startsWith('+')) return { ok: false, loi: 'khong_phai_so_viet_nam' };

  if (!/^\d+$/.test(s)) return { ok: false, loi: 'ky_tu_la' };
  // 9 chữ số cho di động, 9–10 cho cố định có mã vùng
  if (s.length < 9 || s.length > 10) return { ok: false, loi: `do_dai_${s.length}` };

  const e164 = '+84' + s;
  return {
    ok: true,
    e164,
    bonSoCuoi: s.slice(-4),
    diDong: DAU_SO_DI_DONG.test(s),
  };
}

/** Che số để hiển thị: +84912345678 -> 09** *** 678 */
export function cheSdt(e164) {
  const s = String(e164 ?? '').replace(/^\+84/, '');
  if (s.length < 7) return '***';
  return `0${s.slice(0, 1)}** *** ${s.slice(-3)}`;
}
