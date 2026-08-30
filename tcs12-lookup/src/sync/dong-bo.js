/**
 * Tác vụ đồng bộ: đọc Sheet, chuẩn hóa, nạp vào kho, sinh báo cáo.
 *
 * Tách khỏi phần gọi mạng để kiểm thử được: hàm nhận sẵn lưới ô, còn việc lấy
 * lưới từ Google là của cli/sync.js.
 */
import { tachDongTuLuoi } from './parse-sheet.js';
import { chuanHoaNnt } from '../normalize/taxpayer.js';
import { dungBaoCao } from './report.js';

/** Ngưỡng an toàn: số dòng giảm quá mức này so với lần trước thì dừng, không ghi đè. */
export const NGUONG_SUT_GIAM = 0.2;

/**
 * @param {object} p
 * @param {string[][]} p.luoi - lưới ô đọc từ Sheet
 * @param {object} p.kho - kho có napNnt / danhDauNgungHieuLuc / timNnt
 * @param {boolean} [p.boQuaChotChan] - bỏ qua chốt chặn sụt giảm (chỉ dùng khi cố ý)
 */
export function dongBo({ luoi, kho, boQuaChotChan = false }) {
  const dong = tachDongTuLuoi(luoi);
  const daChuanHoa = dong.map((d) => chuanHoaNnt(d.tho, { loaiNnt: d.loaiNnt, dongSo: d.dongSo }));
  const baoCao = dungBaoCao(daChuanHoa);

  // --- Chốt chặn an toàn ---
  // Cán bộ lỡ tay xóa hoặc lọc mất dữ liệu trên Sheet là chuyện xảy ra được, và
  // nếu cứ thế ghi đè thì cơ sở dữ liệu hỏng theo. Sụt giảm quá ngưỡng thì dừng.
  const dangCo = demTheoLoaiTrongKho(kho);
  const canhBao = [];
  for (const loai of ['DN', 'HKD']) {
    const cu = dangCo[loai] ?? 0;
    const moi = baoCao.theoLoai[loai] ?? 0;
    if (cu > 0 && moi < cu * (1 - NGUONG_SUT_GIAM)) {
      canhBao.push(
        `${loai}: Sheet chỉ còn ${moi} dòng trong khi kho đang có ${cu}. `
        + `Sụt quá ${Math.round(NGUONG_SUT_GIAM * 100)}% — nhiều khả năng Sheet bị lọc hoặc xóa nhầm.`,
      );
    }
  }

  if (canhBao.length && !boQuaChotChan) {
    return {
      daGhi: false,
      lyDoDung: 'sut-giam-bat-thuong',
      canhBao,
      baoCao,
      soDaNap: 0,
      soNgungHieuLuc: 0,
    };
  }

  const soDaNap = kho.napNnt(daChuanHoa.map((r) => r.banGhi));

  let soNgungHieuLuc = 0;
  if (typeof kho.danhDauNgungHieuLuc === 'function') {
    for (const loai of ['DN', 'HKD']) {
      const mst = daChuanHoa
        .filter((r) => r.banGhi.loaiNnt === loai && r.banGhi.mst)
        .map((r) => r.banGhi.mst);
      // Khối vắng mặt hoàn toàn trong lần đọc này thì không đụng tới, tránh
      // việc đọc thiếu một khối lại quét sạch khối đó.
      if (mst.length) soNgungHieuLuc += kho.danhDauNgungHieuLuc(loai, mst);
    }
  }

  return { daGhi: true, canhBao, baoCao, soDaNap, soNgungHieuLuc };
}

function demTheoLoaiTrongKho(kho) {
  if (typeof kho.demTheoLoai === 'function') return kho.demTheoLoai();
  if (kho.db?.prepare) {
    const d = kho.db
      .prepare('SELECT loai_nnt AS loai, COUNT(*) AS n FROM nnt WHERE ngung_hieu_luc = 0 GROUP BY loai_nnt')
      .all();
    return Object.fromEntries(d.map((r) => [r.loai, r.n]));
  }
  // KhoTrongBoNho
  const dem = {};
  for (const b of kho.nnt?.values() ?? []) dem[b.loaiNnt] = (dem[b.loaiNnt] ?? 0) + 1;
  return dem;
}
