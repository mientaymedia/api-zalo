/**
 * Kho dữ liệu.
 *
 * Bản trong bộ nhớ này dùng cho phát triển và kiểm thử. Bản chính thức
 * (Postgres, D1, hoặc CSDL đặt trong nước tùy kết luận về nơi đặt máy chủ)
 * chỉ cần cài cùng bộ phương thức dưới đây.
 */

export class KhoTrongBoNho {
  constructor({ dongHo = () => Date.now() } = {}) {
    this.dongHo = dongHo;
    this.nnt = new Map();       // `${loaiNnt}:${mst}` -> bản ghi
    this.phien = new Map();     // maPhien -> phiên OTP
    this.demHanMuc = new Map(); // khóa -> mốc thời gian các lượt
    this.nhatKy = [];
  }

  /** Nạp danh sách bản ghi đã chuẩn hóa. */
  napNnt(danhSach) {
    for (const bg of danhSach) {
      if (!bg.mst) continue;
      this.nnt.set(`${bg.loaiNnt}:${bg.mst}`, bg);
    }
    return this.nnt.size;
  }

  async timNnt(loaiNnt, mst) {
    return this.nnt.get(`${loaiNnt}:${mst}`) ?? null;
  }

  async luuPhien(p) { this.phien.set(p.maPhien, p); }
  async layPhien(maPhien) {
    const p = this.phien.get(maPhien);
    if (!p) return null;
    if (p.hetHanLuc <= this.dongHo()) { this.phien.delete(maPhien); return null; }
    return p;
  }
  async xoaPhien(maPhien) { this.phien.delete(maPhien); }

  /**
   * Đếm số lượt trong cửa sổ trượt và ghi thêm lượt hiện tại.
   * @returns {number} số lượt đã dùng TÍNH CẢ lượt này
   */
  async demVaTang(khoa, cuaSoMs) {
    const bayGio = this.dongHo();
    const cu = (this.demHanMuc.get(khoa) ?? []).filter((t) => t > bayGio - cuaSoMs);
    cu.push(bayGio);
    this.demHanMuc.set(khoa, cu);
    return cu.length;
  }

  /** Đếm mà không ghi thêm — dùng để kiểm tra trạng thái khóa. */
  async dem(khoa, cuaSoMs) {
    const bayGio = this.dongHo();
    return (this.demHanMuc.get(khoa) ?? []).filter((t) => t > bayGio - cuaSoMs).length;
  }

  async ghiNhatKy(ban) { this.nhatKy.push(ban); }
}
