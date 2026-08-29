/**
 * Lọc trường trước khi trả hồ sơ ra ngoài.
 *
 * Lọc ở TẦNG NÀY, không lọc ở giao diện: giao diện chỉ quyết định hiển thị gì,
 * còn thứ đã ra khỏi máy chủ thì coi như đã lộ.
 *
 * Danh sách trắng, không phải danh sách đen — thêm cột mới vào cơ sở dữ liệu sẽ
 * không vô tình rò ra API.
 */
import { traTrangThai } from '../normalize/status.js';

export function locHoSo(bg) {
  if (!bg) return null;
  const tt = traTrangThai(bg.trangThaiMa);

  return {
    mst: bg.mst,
    loaiNnt: bg.loaiNnt,
    tenNnt: bg.tenNnt,
    nganhNghe: {
      ma: bg.maNganh || null,
      ten: bg.tenNganh || null,
      moTa: bg.nganhNgheKd || null,
    },
    // Địa chỉ trả đầy đủ cho chính chủ đã xác thực: với trạng thái 06
    // ("không hoạt động tại địa chỉ đã đăng ký") người nộp thuế cần thấy đúng
    // địa chỉ đang được ghi nhận thì mới biết phải cập nhật cái gì.
    diaChi: {
      chiTiet: bg.diaChi || null,
      phuongXa: bg.phuongXaTen || null,
    },
    trangThai: {
      ma: tt.ma,
      ten: tt.ten ?? 'Chưa xác định',
      mucDo: tt.mucDo ?? 'khong-ro',
      canHanhDong: tt.canHanhDong ?? false,
      thongDiep: tt.thongDiep ?? 'Vui lòng liên hệ Thuế cơ sở 12 để được hướng dẫn.',
    },
    congChucQl: bg.congChucQl || null,
    // Chỉ 4 số cuối, đủ để chính chủ nhận ra giấy tờ của mình.
    giayToBonSoCuoi: bg.cccd ? String(bg.cccd).replace(/\D/g, '').slice(-4) : null,
  };
}

/**
 * Các trường KHÔNG BAO GIỜ ra khỏi máy chủ. Liệt kê ở đây để test khóa lại,
 * tránh việc sửa locHoSo sau này vô tình mở ra.
 */
export const TRUONG_KHONG_TRA_RA = [
  'ghiChu',        // ghi chú nội bộ của cán bộ
  'sdtE164',       // số điện thoại đầy đủ
  'sdtBonSoCuoi',
  'cccd',          // số giấy tờ đầy đủ
  'hoTenNddPl',
  'nguonDong',     // vị trí dòng trên Sheet
  'phuongXaGoc',
];
