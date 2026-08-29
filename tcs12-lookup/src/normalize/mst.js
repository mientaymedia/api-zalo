/**
 * Mã số thuế Việt Nam.
 *
 * Dạng 10 chữ số cho đơn vị độc lập, 13 chữ số (10 + 3) cho đơn vị trực thuộc.
 * Chữ số thứ 10 là số kiểm tra, tính từ 9 chữ số đầu theo bộ trọng số của
 * ngành thuế — dùng để bắt lỗi gõ sai trước khi đưa vào cơ sở dữ liệu.
 */

const TRONG_SO = [31, 29, 23, 19, 17, 13, 7, 5, 3];

/** Chỉ giữ chữ số. */
export function chiSo(s) {
  return String(s ?? '').replace(/\D/g, '');
}

/** Kiểm tra số kiểm tra của phần 10 chữ số. */
export function hopLeSoKiemTra(mst10) {
  if (!/^\d{10}$/.test(mst10)) return false;
  let tong = 0;
  for (let i = 0; i < 9; i++) tong += Number(mst10[i]) * TRONG_SO[i];
  const soKiemTra = 10 - (tong % 11);
  if (soKiemTra > 9) return false; // 10 hoặc 11 => không tồn tại MST hợp lệ
  return soKiemTra === Number(mst10[9]);
}

/**
 * Chuẩn hóa MST.
 * @returns {{ok: boolean, mst?: string, mstDonVi?: string, maChiNhanh?: string|null, loi?: string}}
 */
export function chuanHoaMst(thoRaw) {
  const so = chiSo(thoRaw);
  if (!so) return { ok: false, loi: 'trong' };
  if (so.length !== 10 && so.length !== 13) {
    return { ok: false, loi: `do_dai_${so.length}` };
  }
  const donVi = so.slice(0, 10);
  if (!hopLeSoKiemTra(donVi)) {
    return { ok: false, mst: so, mstDonVi: donVi, loi: 'sai_so_kiem_tra' };
  }
  return {
    ok: true,
    mst: so,
    mstDonVi: donVi,
    maChiNhanh: so.length === 13 ? so.slice(10) : null,
  };
}
