/**
 * Chuẩn hóa một dòng người nộp thuế từ Google Sheet thành bản ghi sạch,
 * kèm danh sách vấn đề phát hiện được trên chính dòng đó.
 *
 * Hàm này không bao giờ ném lỗi và không bao giờ loại bỏ dòng: dòng có vấn đề
 * vẫn trả về bản ghi, chỉ kèm cảnh báo. Việc quyết định có nạp hay không nằm ở
 * tầng đồng bộ, để cán bộ luôn nhìn thấy toàn bộ dữ liệu lỗi thay vì bị giấu đi.
 */
import { chuanHoaO, coDauHieuCatCut } from './text.js';
import { chuanHoaMst } from './mst.js';
import { chuanHoaSdt } from './phone.js';
import { chuanHoaPhuongXa } from './wards.js';
import { traTrangThai } from './status.js';

/** @typedef {'DN'|'HKD'} LoaiNnt */

function vanDe(muc, ma, moTa, giaTri) {
  return { muc, ma, moTa, giaTri };
}

/**
 * @param {Record<string, unknown>} tho - dòng thô đã ánh xạ theo tên cột
 * @param {{loaiNnt: LoaiNnt, dongSo: number}} nguon
 */
export function chuanHoaNnt(tho, nguon) {
  const vd = [];
  const { loaiNnt, dongSo } = nguon;

  // --- Mã số thuế: bắt buộc, có kiểm tra số kiểm tra ---
  const mst = chuanHoaMst(tho.mst);
  if (!mst.ok) {
    const moTa = {
      trong: 'Thiếu mã số thuế',
      sai_so_kiem_tra: 'Mã số thuế sai số kiểm tra — nhiều khả năng gõ nhầm',
    }[mst.loi] ?? `Mã số thuế không đúng định dạng (${mst.loi})`;
    vd.push(vanDe('loi', `mst.${mst.loi}`, moTa, chuanHoaO(tho.mst)));
  }

  // --- Tên người nộp thuế: bắt buộc ---
  const tenNnt = chuanHoaO(tho.tenNnt);
  if (!tenNnt) vd.push(vanDe('loi', 'ten.trong', 'Thiếu tên người nộp thuế'));

  // --- Địa bàn ---
  const px = chuanHoaPhuongXa(tho.phuongXa);
  if (px.canRaSoat) {
    const moTa = {
      trong: 'Thiếu phường/xã',
      cho_xac_nhan_sap_nhap: 'Tên đơn vị hành chính đã hết hiệu lực, chưa có ánh xạ được duyệt',
      ngoai_dia_ban: 'Phường/xã không thuộc 11 địa bàn của Thuế cơ sở 12',
    }[px.lyDo] ?? 'Phường/xã cần rà soát';
    vd.push(vanDe('canh-bao', `phuongXa.${px.lyDo}`, moTa, px.tenGoc));
  }

  // --- Trạng thái đăng ký thuế ---
  const tt = traTrangThai(tho.trangThai);
  if (!tt.biet) {
    vd.push(vanDe('canh-bao', 'trangThai.la', 'Mã trạng thái chưa có trong bảng mã', tt.ma));
  }

  // --- Số điện thoại: chưa có trong Sheet hiện tại, nhưng là điều kiện để gửi OTP ---
  let sdt = null;
  if (tho.sdt == null || chuanHoaO(tho.sdt) === '') {
    vd.push(vanDe('loi', 'sdt.trong', 'Thiếu số điện thoại — không gửi được OTP, hồ sơ này không tra cứu được'));
  } else {
    const kq = chuanHoaSdt(tho.sdt);
    if (!kq.ok) {
      vd.push(vanDe('loi', `sdt.${kq.loi}`, 'Số điện thoại không hợp lệ', chuanHoaO(tho.sdt)));
    } else {
      if (!kq.diDong) {
        vd.push(vanDe('canh-bao', 'sdt.khong-di-dong', 'Số cố định — ZNS chỉ gửi được tới số di động', kq.e164));
      }
      sdt = kq;
    }
  }

  // --- Các trường mô tả ---
  const nganhNgheKd = chuanHoaO(tho.nganhNgheKd);
  if (coDauHieuCatCut(nganhNgheKd)) {
    vd.push(vanDe('canh-bao', 'nganhNgheKd.cat-cut', 'Mô tả ngành nghề có dấu hiệu bị cắt cụt'));
  }

  const banGhi = {
    mst: mst.mst ?? null,
    mstDonVi: mst.mstDonVi ?? null,
    maChiNhanh: mst.maChiNhanh ?? null,
    loaiNnt,
    tenNnt,
    maNganh: chuanHoaO(tho.maNganh),
    tenNganh: chuanHoaO(tho.tenNganh),
    diaChi: chuanHoaO(tho.diaChi),
    phuongXaMa: px.ma,
    phuongXaTen: px.ten,
    phuongXaGoc: px.tenGoc,
    nganhNgheKd,
    trangThaiMa: tt.ma,
    sdtE164: sdt?.e164 ?? null,
    sdtBonSoCuoi: sdt?.bonSoCuoi ?? null,
    congChucQl: chuanHoaO(tho.congChucQl),
    // Chỉ giữ 4 số cuối giấy tờ. Không có chức năng nào cần số đầy đủ, nên cắt
    // ngay tại đây để số đầy đủ không bao giờ được ghi xuống cơ sở dữ liệu.
    giayTo4So: (() => {
      const so = String(tho.cccd ?? '').replace(/\D/g, '');
      return so.length >= 4 ? so.slice(-4) : null;
    })(),
    nguonDong: dongSo,
    hopLe: !vd.some((v) => v.muc === 'loi'),
  };

  return { banGhi, vanDe: vd };
}
