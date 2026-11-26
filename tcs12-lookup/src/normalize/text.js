/**
 * Chuẩn hóa chuỗi thô lấy từ Google Sheet.
 *
 * Dữ liệu do cán bộ nhập tay qua nhiều năm nên có khá nhiều rác:
 * dấu nháy đơn dán từ Excel, gạch đầu dòng, khoảng trắng kép,
 * ký tự xuống dòng lẫn trong ô.
 */

/** Bỏ khoảng trắng thừa, gộp khoảng trắng liên tiếp thành một. */
export function gonKhoangTrang(s) {
  if (s == null) return '';
  return String(s).replace(/\s+/g, ' ').trim();
}

/**
 * Chuẩn hóa một ô văn bản thường.
 * Cắt dấu nháy đơn đầu ô (Excel dùng để ép kiểu text) và gạch đầu dòng.
 */
export function chuanHoaO(s) {
  let t = gonKhoangTrang(s);
  t = t.replace(/^['`‘’]+/, '');
  t = t.replace(/^[-–—•*]+\s*/, '');
  return t.trim();
}

/** Khóa so khớp: bỏ dấu tiếng Việt, thường hóa, bỏ ký tự không phải chữ/số. */
export function khoaSoKhop(s) {
  return chuanHoaO(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Chuỗi có dấu hiệu bị cắt cụt giữa chừng (Sheet cắt theo độ rộng cột). */
export function coDauHieuCatCut(s, doDaiNghiNgo = 60) {
  const t = chuanHoaO(s);
  if (t.length < doDaiNghiNgo) return false;
  // Kết thúc bằng chữ cái mà không có dấu câu, và từ cuối quá ngắn so với bình thường
  return /[a-zà-ỹ]$/i.test(t) && !/[.!?)…]$/.test(t);
}
