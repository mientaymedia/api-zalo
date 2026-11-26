/**
 * Địa bàn quản lý của Thuế cơ sở 12 tỉnh Phú Thọ.
 *
 * NGUYÊN TẮC: code KHÔNG tự suy diễn việc sáp nhập đơn vị hành chính.
 * Tên đã hết hiệu lực chỉ được ánh xạ sang tên hiện hành khi đơn vị xác nhận
 * bằng văn bản — cho tới lúc đó dòng dữ liệu bị đánh dấu để rà soát thủ công,
 * chứ không được gán bừa vào một xã/phường nào đó.
 */
import { chuanHoaO, khoaSoKhop } from './text.js';

/** 11 xã/phường thuộc địa bàn, theo Quyết định 1378/QĐ-CT ngày 30/6/2025. */
export const DIA_BAN = [
  { ma: 'thong-nhat', ten: 'Phường Thống Nhất' },
  { ma: 'ky-son', ten: 'Phường Kỳ Sơn' },
  { ma: 'hoa-binh', ten: 'Phường Hòa Bình' },
  { ma: 'tan-hoa', ten: 'Phường Tân Hòa' },
  { ma: 'thinh-minh', ten: 'Xã Thịnh Minh' },
  { ma: 'da-bac', ten: 'Xã Đà Bắc' },
  { ma: 'tien-phong', ten: 'Xã Tiền Phong' },
  { ma: 'cao-son', ten: 'Xã Cao Sơn' },
  { ma: 'tan-pheo', ten: 'Xã Tân Pheo' },
  { ma: 'duc-nhan', ten: 'Xã Đức Nhàn' },
  { ma: 'quy-duc', ten: 'Xã Quy Đức' },
];

/**
 * Tên gọi khác đã được xác nhận là cùng một đơn vị.
 * Chỉ thêm vào đây sau khi đơn vị chốt.
 */
export const BI_DANH_DA_XAC_NHAN = {
  // "Xã Tiến Phong" xuất hiện trong danh mục tra cứu, "Xã Tiền Phong" trong dữ liệu.
  // Cùng một xã, chỉ khác cách viết — cần đơn vị chốt chính tả chuẩn.
  'xa tien phong': 'tien-phong',
};

/**
 * Tên đơn vị hành chính cũ gặp trong dữ liệu nhưng CHƯA có ánh xạ được duyệt.
 * Dòng mang tên này vẫn nạp được, nhưng phuongXaMa để trống và bị gắn cảnh báo.
 */
export const CHO_XAC_NHAN = [
  'thi tran ky son',
  'xa dan ha',
  'phuong quynh lam',
  'phuong trung minh',
  'xa dan chu',
];

const THEO_KHOA = new Map();
for (const d of DIA_BAN) THEO_KHOA.set(khoaSoKhop(d.ten), d.ma);
for (const [k, ma] of Object.entries(BI_DANH_DA_XAC_NHAN)) THEO_KHOA.set(k, ma);

const TEN_THEO_MA = new Map(DIA_BAN.map((d) => [d.ma, d.ten]));

/** Bỏ phần ghi chú hết hiệu lực để lấy tên gốc. */
function boGhiChuHetHieuLuc(ten) {
  return chuanHoaO(ten)
    // "(hết hiệu lực)", "(Hết hiệu lưc)" — dữ liệu có cả bản thiếu dấu
    .replace(/\s*\(\s*h[ếê]t\s+hi[ệê]u\s+l[ựư]c\s*\)\s*/giu, ' ')
    .trim();
}

/**
 * @returns {{ma: string|null, ten: string, tenGoc: string, hetHieuLuc: boolean, canRaSoat: boolean, lyDo?: string}}
 */
export function chuanHoaPhuongXa(thoRaw) {
  const tenGoc = chuanHoaO(thoRaw);
  if (!tenGoc) {
    return { ma: null, ten: '', tenGoc: '', hetHieuLuc: false, canRaSoat: true, lyDo: 'trong' };
  }

  const daBoGhiChu = boGhiChuHetHieuLuc(tenGoc);
  const hetHieuLuc = khoaSoKhop(daBoGhiChu) !== khoaSoKhop(tenGoc);
  const khoa = khoaSoKhop(daBoGhiChu);

  const ma = THEO_KHOA.get(khoa) ?? null;
  if (ma) {
    return { ma, ten: TEN_THEO_MA.get(ma), tenGoc, hetHieuLuc, canRaSoat: false };
  }

  const lyDo = CHO_XAC_NHAN.includes(khoa) ? 'cho_xac_nhan_sap_nhap' : 'ngoai_dia_ban';
  return { ma: null, ten: daBoGhiChu, tenGoc, hetHieuLuc, canRaSoat: true, lyDo };
}
