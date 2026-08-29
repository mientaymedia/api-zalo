/**
 * Tách dữ liệu thô của Google Sheet thành các dòng đã ánh xạ theo tên cột.
 *
 * Sheet của Thuế cơ sở 12 đặt HAI khối dữ liệu trong cùng một tab, mỗi khối có
 * dòng tiêu đề riêng, phân cách bằng dòng "DANH SÁCH …". Parser bám vào dòng
 * phân cách và dòng tiêu đề chứ không bám vào số thứ tự dòng, để Sheet có thêm
 * bớt dòng trống ở đầu thì vẫn chạy đúng.
 */
import { khoaSoKhop } from '../normalize/text.js';

/** Tên cột chấp nhận được, ánh xạ về tên trường trong bản ghi. */
const BI_DANH_COT = {
  mst: ['nguoi nop thue', 'mst', 'mst nnt', 'ma so thue'],
  tenNnt: ['ten nnt', 'ten to chuc', 'ten nguoi nop thue'],
  maNganh: ['ma nganh nghe kd chinh', 'ma nganh'],
  tenNganh: ['ten nganh nghe kd chinh', 'ten nganh'],
  diaChi: ['dcts so nha duong pho', 'dia chi', 'so nha duong pho'],
  phuongXa: ['dcts ten phuong xa', 'phuong xa', 'ten phuong xa'],
  nganhNgheKd: ['nganh nghe kinh doanh chinh'],
  trangThai: ['trang thai dkt to chuc', 'trang thai dkt', 'trang thai'],
  tenTrangThai: ['ten trang thai dkt to chuc', 'ten trang thai dkt'],
  // Chưa có trong Sheet hiện tại — khai sẵn để khi đơn vị bổ sung là chạy được ngay.
  sdt: ['so dien thoai', 'sdt', 'dien thoai', 'so dt'],
  congChucQl: ['cong chuc quan ly', 'cong chuc ql'],
  cccd: ['giay to tuy than cccd cmnd', 'so ddcn ndd pl', 'cccd', 'cmnd'],
  hoTenNddPl: ['ho ten ndd pl'],
  ghiChu: ['ghi chu'],
};

const KHOA_TOI_TRUONG = new Map();
for (const [truong, danhSach] of Object.entries(BI_DANH_COT)) {
  for (const bd of danhSach) KHOA_TOI_TRUONG.set(bd, truong);
}

const MOC_KHOI = [
  { khoa: 'danh sach doanh nghiep', loaiNnt: 'DN' },
  { khoa: 'danh sach ho kinh doanh', loaiNnt: 'HKD' },
];

/** Dòng này có phải dòng phân cách khối không? */
function nhanDienKhoi(o) {
  const gop = khoaSoKhop(o.join(' '));
  for (const m of MOC_KHOI) if (gop.includes(m.khoa)) return m.loaiNnt;
  return null;
}

/** Dòng này có phải dòng tiêu đề không? Nhận diện bằng số cột khớp bí danh. */
function nhanDienTieuDe(o) {
  let khop = 0;
  for (const c of o) if (KHOA_TOI_TRUONG.has(khoaSoKhop(c))) khop++;
  return khop >= 4 ? o.map((c) => KHOA_TOI_TRUONG.get(khoaSoKhop(c)) ?? null) : null;
}

/**
 * @param {string[][]} oLuoi - lưới ô, dạng values của Google Sheets API
 * @returns {{loaiNnt: string, dongSo: number, tho: Record<string,string>}[]}
 */
export function tachDongTuLuoi(oLuoi) {
  const ketQua = [];
  let loaiHienTai = null;
  let anhXa = null;

  for (let i = 0; i < oLuoi.length; i++) {
    const o = (oLuoi[i] ?? []).map((c) => String(c ?? ''));

    const khoi = nhanDienKhoi(o);
    if (khoi) {
      loaiHienTai = khoi;
      anhXa = null; // tiêu đề của khối mới sẽ xuất hiện ngay sau
      continue;
    }

    const tieuDe = nhanDienTieuDe(o);
    if (tieuDe) {
      anhXa = tieuDe;
      continue;
    }

    if (!loaiHienTai || !anhXa) continue;

    const tho = {};
    let coDuLieu = false;
    for (let c = 0; c < anhXa.length; c++) {
      const truong = anhXa[c];
      if (!truong) continue;
      const gt = (o[c] ?? '').trim();
      tho[truong] = gt;
      if (gt) coDuLieu = true;
    }
    if (!coDuLieu) continue;
    // Dòng phải có gì đó trông như MST, nếu không thì là dòng ghi chú/tổng cộng
    if (!/\d{9,}/.test(tho.mst ?? '')) continue;

    ketQua.push({ loaiNnt: loaiHienTai, dongSo: i + 1, tho });
  }

  return ketQua;
}

/**
 * Chuyển bản kết xuất dạng bảng markdown (định dạng mà connector Google Drive
 * trả về) thành lưới ô. Chỉ dùng cho dữ liệu demo — bản chính thức đọc thẳng
 * values từ Google Sheets API rồi gọi tachDongTuLuoi.
 */
export function luoiTuBangMarkdown(vanBan) {
  return String(vanBan)
    .split('\n')
    .filter((d) => d.includes('|'))
    .filter((d) => !/^\s*\|[\s:|-]*\|\s*$/.test(d)) // bỏ dòng kẻ ngang
    .map((d) => d.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim()));
}
