/**
 * Báo cáo chất lượng dữ liệu sau mỗi lần đồng bộ.
 *
 * Báo cáo này là sản phẩm bàn giao cho đơn vị: nó chỉ đúng những dòng cần sửa
 * trên Sheet, thay vì chỉ báo "đã nạp xong N dòng".
 */
import { TRANG_THAI } from '../normalize/status.js';
import { DIA_BAN } from '../normalize/wards.js';

/**
 * @param {{banGhi: object, vanDe: object[]}[]} daChuanHoa
 */
export function dungBaoCao(daChuanHoa) {
  const tong = daChuanHoa.length;
  const theoLoai = {};
  const theoTrangThai = {};
  const theoDiaBan = {};
  const theoMaVanDe = {};
  const trungMst = new Map();

  for (const { banGhi, vanDe } of daChuanHoa) {
    theoLoai[banGhi.loaiNnt] = (theoLoai[banGhi.loaiNnt] ?? 0) + 1;

    const tt = banGhi.trangThaiMa ?? 'khong-ro';
    theoTrangThai[tt] ??= { DN: 0, HKD: 0 };
    theoTrangThai[tt][banGhi.loaiNnt] = (theoTrangThai[tt][banGhi.loaiNnt] ?? 0) + 1;

    const db = banGhi.phuongXaMa ?? `(ngoài danh mục) ${banGhi.phuongXaTen || 'trống'}`;
    theoDiaBan[db] = (theoDiaBan[db] ?? 0) + 1;

    for (const v of vanDe) {
      theoMaVanDe[v.ma] ??= { muc: v.muc, moTa: v.moTa, soDong: 0, viDu: [] };
      const m = theoMaVanDe[v.ma];
      m.soDong++;
      if (m.viDu.length < 5) m.viDu.push({ dong: banGhi.nguonDong, giaTri: v.giaTri ?? null });
    }

    if (banGhi.mst) {
      trungMst.set(banGhi.mst, (trungMst.get(banGhi.mst) ?? 0) + 1);
    }
  }

  const mstTrungLap = [...trungMst.entries()]
    .filter(([, n]) => n > 1)
    .map(([mst, soLan]) => ({ mst, soLan }));

  const soHopLe = daChuanHoa.filter((r) => r.banGhi.hopLe).length;
  const canHanhDong = daChuanHoa.filter(
    (r) => TRANG_THAI[r.banGhi.trangThaiMa]?.canHanhDong,
  ).length;
  const traCuuDuoc = daChuanHoa.filter((r) => r.banGhi.sdtE164).length;

  return {
    chayLuc: new Date().toISOString(),
    tong,
    soHopLe,
    soKhongHopLe: tong - soHopLe,
    traCuuDuoc,
    canHanhDong,
    theoLoai,
    theoTrangThai,
    theoDiaBan,
    theoMaVanDe,
    mstTrungLap,
  };
}

const TEN_DIA_BAN = new Map(DIA_BAN.map((d) => [d.ma, d.ten]));

/** Kết xuất báo cáo ra markdown để dán vào email/văn bản gửi đơn vị. */
export function baoCaoMarkdown(bc) {
  const d = [];
  d.push('# Báo cáo chất lượng dữ liệu người nộp thuế');
  d.push('');
  d.push(`Chạy lúc: ${bc.chayLuc}`);
  d.push('');
  d.push('## Tổng quan');
  d.push('');
  d.push('| Chỉ tiêu | Số lượng |');
  d.push('|---|---:|');
  d.push(`| Tổng số dòng đọc được | ${bc.tong} |`);
  d.push(`| Doanh nghiệp, tổ chức | ${bc.theoLoai.DN ?? 0} |`);
  d.push(`| Hộ kinh doanh, cá nhân | ${bc.theoLoai.HKD ?? 0} |`);
  d.push(`| Dòng đủ điều kiện nạp | ${bc.soHopLe} |`);
  d.push(`| Dòng còn lỗi phải sửa | ${bc.soKhongHopLe} |`);
  d.push(`| **Tra cứu được (có số điện thoại)** | **${bc.traCuuDuoc}** |`);
  d.push(`| Hồ sơ đang ở trạng thái cần xử lý thủ tục | ${bc.canHanhDong} |`);
  d.push('');

  d.push('## Trạng thái đăng ký thuế');
  d.push('');
  d.push('| Mã | Ý nghĩa | DN | HKD |');
  d.push('|---|---|---:|---:|');
  for (const [ma, n] of Object.entries(bc.theoTrangThai).sort()) {
    d.push(`| ${ma} | ${TRANG_THAI[ma]?.ten ?? 'Chưa có trong bảng mã'} | ${n.DN ?? 0} | ${n.HKD ?? 0} |`);
  }
  d.push('');

  d.push('## Phân bố theo địa bàn');
  d.push('');
  d.push('| Xã/phường | Số hồ sơ |');
  d.push('|---|---:|');
  for (const [ma, n] of Object.entries(bc.theoDiaBan).sort((a, b) => b[1] - a[1])) {
    d.push(`| ${TEN_DIA_BAN.get(ma) ?? ma} | ${n} |`);
  }
  d.push('');

  d.push('## Vấn đề cần sửa trên Sheet');
  d.push('');
  const dsVanDe = Object.entries(bc.theoMaVanDe).sort((a, b) => b[1].soDong - a[1].soDong);
  if (dsVanDe.length === 0) {
    d.push('Không phát hiện vấn đề.');
  } else {
    d.push('| Mức | Vấn đề | Số dòng | Ví dụ (dòng trên Sheet) |');
    d.push('|---|---|---:|---|');
    for (const [ma, v] of dsVanDe) {
      const vd = v.viDu
        .map((x) => (x.giaTri ? `${x.dong}: \`${x.giaTri}\`` : String(x.dong)))
        .join('; ');
      d.push(`| ${v.muc === 'loi' ? 'Lỗi' : 'Cảnh báo'} | ${v.moTa} <br>\`${ma}\` | ${v.soDong} | ${vd} |`);
    }
  }
  d.push('');

  if (bc.mstTrungLap.length) {
    d.push('## Mã số thuế xuất hiện nhiều lần');
    d.push('');
    d.push('| MST | Số lần |');
    d.push('|---|---:|');
    for (const x of bc.mstTrungLap) d.push(`| ${x.mst} | ${x.soLan} |`);
    d.push('');
  }

  return d.join('\n');
}
