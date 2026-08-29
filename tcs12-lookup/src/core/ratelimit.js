/**
 * Hạn mức chống dò.
 *
 * Mã số thuế KHÔNG phải thông tin bí mật — MST doanh nghiệp tra được công khai.
 * Nếu chỉ cần nhập MST là gửi được OTP thì người ngoài có thể dò lần lượt để
 * biết hồ sơ nào nằm trong danh sách của đơn vị. Hai lớp bảo vệ:
 *   1. Bước khởi tạo bắt buộc có MST kèm 4 số cuối điện thoại (ở tầng handler)
 *   2. Các hạn mức dưới đây
 */

const GIO = 60 * 60 * 1000;
const NGAY = 24 * GIO;

export const HAN_MUC = {
  otpMoiMst:      { cuaSo: GIO,  toiDa: 3,  khoa: GIO },
  otpMoiSdt:      { cuaSo: GIO,  toiDa: 5,  khoa: GIO },
  luotMoiThietBi: { cuaSo: GIO,  toiDa: 20, khoa: GIO },
  doSaiMoiThietBi:{ cuaSo: NGAY, toiDa: 10, khoa: NGAY },
};

export const SO_LAN_SAI_OTP_TOI_DA = 5;
export const HAN_PHIEN_MS = 5 * 60 * 1000;      // OTP sống 5 phút
export const CHO_GUI_LAI_MS = 60 * 1000;        // nút gửi lại mở sau 60 giây
export const HAN_TOKEN_XEM_MS = 15 * 60 * 1000; // phiên xem kết quả 15 phút

/**
 * Ghi nhận một lượt và cho biết đã vượt hạn mức chưa.
 * @returns {Promise<{vuot: boolean, daDung: number, toiDa: number}>}
 */
export async function ghiNhanLuot(kho, ten, dinhDanh) {
  const hm = HAN_MUC[ten];
  if (!hm) throw new Error(`Hạn mức không tồn tại: ${ten}`);
  const daDung = await kho.demVaTang(`${ten}:${dinhDanh}`, hm.cuaSo);
  return { vuot: daDung > hm.toiDa, daDung, toiDa: hm.toiDa };
}

/** Kiểm tra mà không tiêu tốn lượt. */
export async function dangBiKhoa(kho, ten, dinhDanh) {
  const hm = HAN_MUC[ten];
  return (await kho.dem(`${ten}:${dinhDanh}`, hm.cuaSo)) >= hm.toiDa;
}
