/**
 * Kho dữ liệu trên SQLite — bản dùng được thật, khác với KhoTrongBoNho chỉ
 * sống trong một tiến trình và mất sạch khi khởi động lại.
 *
 * Chọn SQLite vì bản tự vận hành (máy chủ đặt trong nước) chạy được ngay, và
 * Cloudflare D1 cũng là SQLite nên lược đồ dùng lại không phải sửa. Chuyển sang
 * PostgreSQL thì chỉ cần viết lớp tương đương với đúng bộ phương thức dưới đây.
 *
 * node:sqlite còn ở diện thử nghiệm trong Node 22 — chạy cần cờ
 * --no-warnings hoặc chấp nhận một dòng cảnh báo. Nếu không muốn phụ thuộc vào
 * đó, thay bằng better-sqlite3 với cùng chữ ký phương thức.
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const THU_MUC = dirname(fileURLToPath(import.meta.url));

export class KhoSqlite {
  /**
   * @param {string} duongDan - đường dẫn tệp CSDL, hoặc ':memory:' khi kiểm thử
   * @param {{dongHo?: () => number}} [tuyChon]
   */
  constructor(duongDan, { dongHo = () => Date.now() } = {}) {
    this.dongHo = dongHo;
    this.db = new DatabaseSync(duongDan);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec(readFileSync(join(THU_MUC, 'schema.sql'), 'utf8'));
  }

  dong() { this.db.close(); }

  // ---------- hồ sơ người nộp thuế ----------

  /** Nạp hoặc cập nhật theo (loai_nnt, mst). Trả về số dòng đã ghi. */
  napNnt(danhSach) {
    const cau = this.db.prepare(`
      INSERT INTO nnt (
        loai_nnt, mst, mst_don_vi, ma_chi_nhanh, ten_nnt, ma_nganh, ten_nganh,
        dia_chi, phuong_xa_ma, phuong_xa_ten, phuong_xa_goc, nganh_nghe_kd,
        trang_thai_ma, sdt_e164, sdt_bon_so_cuoi, giay_to_4so, cong_chuc_ql,
        nguon_dong, hop_le, ngung_hieu_luc, cap_nhat_luc
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)
      ON CONFLICT (loai_nnt, mst) DO UPDATE SET
        mst_don_vi=excluded.mst_don_vi, ma_chi_nhanh=excluded.ma_chi_nhanh,
        ten_nnt=excluded.ten_nnt, ma_nganh=excluded.ma_nganh,
        ten_nganh=excluded.ten_nganh, dia_chi=excluded.dia_chi,
        phuong_xa_ma=excluded.phuong_xa_ma, phuong_xa_ten=excluded.phuong_xa_ten,
        phuong_xa_goc=excluded.phuong_xa_goc, nganh_nghe_kd=excluded.nganh_nghe_kd,
        trang_thai_ma=excluded.trang_thai_ma, sdt_e164=excluded.sdt_e164,
        sdt_bon_so_cuoi=excluded.sdt_bon_so_cuoi, giay_to_4so=excluded.giay_to_4so,
        cong_chuc_ql=excluded.cong_chuc_ql, nguon_dong=excluded.nguon_dong,
        hop_le=excluded.hop_le, ngung_hieu_luc=0,
        cap_nhat_luc=excluded.cap_nhat_luc
    `);
    const luc = new Date(this.dongHo()).toISOString();
    let n = 0;
    this.db.exec('BEGIN');
    try {
      for (const b of danhSach) {
        if (!b.mst) continue;
        cau.run(
          b.loaiNnt, b.mst, b.mstDonVi ?? null, b.maChiNhanh ?? null, b.tenNnt ?? '',
          b.maNganh ?? null, b.tenNganh ?? null, b.diaChi ?? null,
          b.phuongXaMa ?? null, b.phuongXaTen ?? null, b.phuongXaGoc ?? null,
          b.nganhNgheKd ?? null, b.trangThaiMa ?? null, b.sdtE164 ?? null,
          b.sdtBonSoCuoi ?? null, b.giayTo4So ?? null, b.congChucQl ?? null,
          b.nguonDong ?? null, b.hopLe ? 1 : 0, luc,
        );
        n++;
      }
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return n;
  }

  /** Đánh dấu ngừng hiệu lực những MST không còn trong lần đồng bộ này. */
  danhDauNgungHieuLuc(loaiNnt, mstConHieuLuc) {
    const con = new Set(mstConHieuLuc);
    const tatCa = this.db.prepare('SELECT mst FROM nnt WHERE loai_nnt = ? AND ngung_hieu_luc = 0').all(loaiNnt);
    const cau = this.db.prepare('UPDATE nnt SET ngung_hieu_luc = 1 WHERE loai_nnt = ? AND mst = ?');
    let n = 0;
    for (const d of tatCa) {
      if (!con.has(d.mst)) { cau.run(loaiNnt, d.mst); n++; }
    }
    return n;
  }

  async timNnt(loaiNnt, mst) {
    const d = this.db.prepare(
      'SELECT * FROM nnt WHERE loai_nnt = ? AND mst = ? AND ngung_hieu_luc = 0',
    ).get(loaiNnt, mst);
    if (!d) return null;
    return {
      mst: d.mst, mstDonVi: d.mst_don_vi, maChiNhanh: d.ma_chi_nhanh,
      loaiNnt: d.loai_nnt, tenNnt: d.ten_nnt,
      maNganh: d.ma_nganh, tenNganh: d.ten_nganh,
      diaChi: d.dia_chi, phuongXaMa: d.phuong_xa_ma,
      phuongXaTen: d.phuong_xa_ten, phuongXaGoc: d.phuong_xa_goc,
      nganhNgheKd: d.nganh_nghe_kd, trangThaiMa: d.trang_thai_ma,
      sdtE164: d.sdt_e164, sdtBonSoCuoi: d.sdt_bon_so_cuoi,
      giayTo4So: d.giay_to_4so, congChucQl: d.cong_chuc_ql,
      nguonDong: d.nguon_dong, hopLe: !!d.hop_le,
    };
  }

  get soHoSo() {
    return this.db.prepare('SELECT COUNT(*) AS n FROM nnt WHERE ngung_hieu_luc = 0').get().n;
  }

  // ---------- phiên OTP ----------

  async luuPhien(p) {
    this.db.prepare(`
      INSERT INTO phien_otp (ma_phien, loai_nnt, mst, sdt_e164, otp_bam,
        so_lan_sai, tao_luc, gui_lan_cuoi, het_han_luc, thiet_bi_bam)
      VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT (ma_phien) DO UPDATE SET
        otp_bam=excluded.otp_bam, so_lan_sai=excluded.so_lan_sai,
        gui_lan_cuoi=excluded.gui_lan_cuoi, het_han_luc=excluded.het_han_luc
    `).run(
      p.maPhien, p.loaiNnt, p.mst, p.sdtE164, p.otpBam,
      p.soLanSai ?? 0, p.taoLuc, p.guiLanCuoi, p.hetHanLuc, p.thietBiBam ?? null,
    );
  }

  async layPhien(maPhien) {
    const d = this.db.prepare('SELECT * FROM phien_otp WHERE ma_phien = ?').get(maPhien);
    if (!d) return null;
    if (d.het_han_luc <= this.dongHo()) {
      this.db.prepare('DELETE FROM phien_otp WHERE ma_phien = ?').run(maPhien);
      return null;
    }
    return {
      maPhien: d.ma_phien, loaiNnt: d.loai_nnt, mst: d.mst, sdtE164: d.sdt_e164,
      otpBam: d.otp_bam, soLanSai: d.so_lan_sai, taoLuc: d.tao_luc,
      guiLanCuoi: d.gui_lan_cuoi, hetHanLuc: d.het_han_luc, thietBiBam: d.thiet_bi_bam,
    };
  }

  async xoaPhien(maPhien) {
    this.db.prepare('DELETE FROM phien_otp WHERE ma_phien = ?').run(maPhien);
  }

  // ---------- hạn mức ----------

  async demVaTang(khoa, cuaSoMs) {
    const bayGio = this.dongHo();
    this.db.prepare('INSERT INTO han_muc (khoa, luc) VALUES (?, ?)').run(khoa, bayGio);
    return this.db.prepare('SELECT COUNT(*) AS n FROM han_muc WHERE khoa = ? AND luc > ?')
      .get(khoa, bayGio - cuaSoMs).n;
  }

  async dem(khoa, cuaSoMs) {
    return this.db.prepare('SELECT COUNT(*) AS n FROM han_muc WHERE khoa = ? AND luc > ?')
      .get(khoa, this.dongHo() - cuaSoMs).n;
  }

  // ---------- nhật ký ----------

  async ghiNhatKy(ban) {
    this.db.prepare(`
      INSERT INTO nhat_ky_tra_cuu (thoi_diem, mst, ket_qua, kenh, thiet_bi_bam)
      VALUES (?,?,?,?,?)
    `).run(ban.thoiDiem, ban.mst ?? null, ban.ketQua, ban.kenh ?? null, ban.thietBiBam ?? null);
  }

  /** Dọn phiên hết hạn và mốc hạn mức cũ. Gọi định kỳ. */
  don({ giuHanMucMs = 25 * 60 * 60 * 1000 } = {}) {
    const bayGio = this.dongHo();
    const phien = this.db.prepare('DELETE FROM phien_otp WHERE het_han_luc <= ?').run(bayGio);
    const muc = this.db.prepare('DELETE FROM han_muc WHERE luc <= ?').run(bayGio - giuHanMucMs);
    return { phienDaXoa: phien.changes, mocDaXoa: muc.changes };
  }
}
