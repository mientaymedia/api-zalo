/**
 * Mã trạng thái đăng ký thuế, kèm thông điệp hiển thị cho người nộp thuế.
 *
 * Diễn giải trong Sheet hay bị cắt cụt theo độ rộng cột, nên luôn tra bảng này
 * thay vì hiển thị lại chuỗi lấy từ Sheet.
 */

export const TRANG_THAI = {
  '00': {
    ten: 'NNT đang hoạt động',
    mucDo: 'binh-thuong',
    canHanhDong: false,
    thongDiep: 'Hồ sơ đang hoạt động bình thường.',
  },
  '01': {
    ten: 'NNT ngừng hoạt động và đã hoàn thành thủ tục chấm dứt hiệu lực mã số thuế',
    mucDo: 'ket-thuc',
    canHanhDong: false,
    thongDiep: 'Mã số thuế đã chấm dứt hiệu lực. Không còn nghĩa vụ kê khai.',
  },
  '03': {
    ten: 'NNT ngừng hoạt động nhưng chưa hoàn thành thủ tục chấm dứt hiệu lực mã số thuế',
    mucDo: 'can-xu-ly',
    canHanhDong: true,
    thongDiep:
      'Cần hoàn thành thủ tục chấm dứt hiệu lực mã số thuế. Liên hệ công chức quản lý để được hướng dẫn hồ sơ.',
  },
  '05': {
    ten: 'NNT tạm ngừng kinh doanh có thời hạn',
    mucDo: 'theo-doi',
    canHanhDong: false,
    thongDiep: 'Đang tạm ngừng kinh doanh có thời hạn. Lưu ý mốc hết hạn tạm ngừng.',
  },
  '06': {
    ten: 'NNT không hoạt động tại địa chỉ đã đăng ký',
    mucDo: 'can-xu-ly',
    canHanhDong: true,
    thongDiep:
      'Đang ghi nhận không hoạt động tại địa chỉ đã đăng ký. Cần làm thủ tục khôi phục hoặc cập nhật địa chỉ.',
  },
};

/** @returns {{ma: string|null, biet: boolean, ...}} */
export function traTrangThai(thoRaw) {
  const ma = String(thoRaw ?? '').trim().padStart(2, '0');
  const t = TRANG_THAI[ma];
  if (!t) return { ma: ma || null, biet: false };
  return { ma, biet: true, ...t };
}
