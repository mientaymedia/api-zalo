-- Lược đồ cơ sở dữ liệu cho dịch vụ tra cứu người nộp thuế.
--
-- Viết theo cú pháp SQLite vì bản tự vận hành dùng SQLite và Cloudflare D1 cũng
-- là SQLite. Chuyển sang PostgreSQL chỉ cần đổi INTEGER PRIMARY KEY AUTOINCREMENT
-- thành BIGSERIAL và kiểu thời gian.
--
-- LƯU Ý VỀ DỮ LIỆU CÁ NHÂN: bảng nnt KHÔNG có cột số giấy tờ đầy đủ. Bộ chuẩn
-- hóa cắt còn 4 số cuối trước khi ghi, vì không chức năng nào cần số đầy đủ.

CREATE TABLE IF NOT EXISTS nnt (
  loai_nnt        TEXT    NOT NULL,          -- DN | HKD
  mst             TEXT    NOT NULL,
  mst_don_vi      TEXT,
  ma_chi_nhanh    TEXT,
  ten_nnt         TEXT    NOT NULL,
  ma_nganh        TEXT,
  ten_nganh       TEXT,
  dia_chi         TEXT,
  phuong_xa_ma    TEXT,                      -- NULL = chưa khớp được, cần rà soát
  phuong_xa_ten   TEXT,
  phuong_xa_goc   TEXT,
  nganh_nghe_kd   TEXT,
  trang_thai_ma   TEXT,
  sdt_e164        TEXT,                      -- bắt buộc phải có thì mới tra cứu được
  sdt_bon_so_cuoi TEXT,
  giay_to_4so     TEXT,                      -- CHỈ 4 số cuối
  cong_chuc_ql    TEXT,
  nguon_dong      INTEGER,                   -- vị trí dòng trên Sheet, để đối chiếu
  hop_le          INTEGER NOT NULL DEFAULT 0,
  ngung_hieu_luc  INTEGER NOT NULL DEFAULT 0,-- dòng biến mất khỏi Sheet: đánh dấu, không xóa
  cap_nhat_luc    TEXT    NOT NULL,
  PRIMARY KEY (loai_nnt, mst)
);

CREATE INDEX IF NOT EXISTS nnt_sdt      ON nnt (sdt_e164);
CREATE INDEX IF NOT EXISTS nnt_phuongxa ON nnt (phuong_xa_ma);

CREATE TABLE IF NOT EXISTS phien_otp (
  ma_phien      TEXT    PRIMARY KEY,
  loai_nnt      TEXT    NOT NULL,
  mst           TEXT    NOT NULL,
  sdt_e164      TEXT    NOT NULL,
  otp_bam       TEXT    NOT NULL,            -- HMAC, không lưu mã gốc
  so_lan_sai    INTEGER NOT NULL DEFAULT 0,
  tao_luc       INTEGER NOT NULL,
  gui_lan_cuoi  INTEGER NOT NULL,
  het_han_luc   INTEGER NOT NULL,
  thiet_bi_bam  TEXT
);

CREATE INDEX IF NOT EXISTS phien_het_han ON phien_otp (het_han_luc);

-- Cửa sổ trượt cho hạn mức chống dò. Mỗi lượt là một dòng; dọn định kỳ.
CREATE TABLE IF NOT EXISTS han_muc (
  khoa TEXT    NOT NULL,
  luc  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS han_muc_khoa_luc ON han_muc (khoa, luc);

-- Nhật ký tra cứu: giữ tối thiểu 12 tháng để đối chiếu khi có khiếu nại.
-- Định danh thiết bị đã băm; không lưu số điện thoại.
CREATE TABLE IF NOT EXISTS nhat_ky_tra_cuu (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  thoi_diem    TEXT NOT NULL,
  mst          TEXT,
  ket_qua      TEXT NOT NULL,
  kenh         TEXT,
  thiet_bi_bam TEXT
);

CREATE INDEX IF NOT EXISTS nhat_ky_thoi_diem ON nhat_ky_tra_cuu (thoi_diem);
