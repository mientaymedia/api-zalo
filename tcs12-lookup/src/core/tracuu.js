/**
 * Dịch vụ tra cứu: khởi tạo phiên, gửi OTP, xác thực, trả hồ sơ.
 *
 * Toàn bộ quy tắc nghiệp vụ nằm ở đây, tách khỏi tầng HTTP để kiểm thử được
 * mà không cần dựng máy chủ.
 */
import { hmac, sha256, soSanhAnToan, chuoiNgauNhien, sinhOtp } from './hash.js';
import { cheSdt } from '../normalize/phone.js';
import { chuanHoaMst } from '../normalize/mst.js';
import { locHoSo } from './loc-ho-so.js';
import {
  ghiNhanLuot, dangBiKhoa, SO_LAN_SAI_OTP_TOI_DA,
  HAN_PHIEN_MS, CHO_GUI_LAI_MS,
} from './ratelimit.js';

/**
 * Thông báo DUY NHẤT cho mọi trường hợp không khớp.
 * Không được phân biệt "MST không có" với "4 số cuối sai": phân biệt được là
 * dò được danh sách hồ sơ của đơn vị.
 */
const KHONG_KHOP =
  'Không tìm thấy hồ sơ khớp với thông tin bạn nhập. Vui lòng kiểm tra lại mã số thuế ' +
  'và 4 số cuối điện thoại đã đăng ký với cơ quan thuế.';

const QUA_NHIEU =
  'Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại, hoặc liên hệ trực tiếp Thuế cơ sở 12.';

export class DichVuTraCuu {
  /**
   * @param {object} p
   * @param {import('./store.js').KhoTrongBoNho} p.kho
   * @param {object} p.zns - cổng ZNS
   * @param {string} p.khoaBiMat - khóa băm OTP, lấy từ biến môi trường
   * @param {() => number} [p.dongHo]
   */
  constructor({ kho, zns, khoaBiMat, dongHo = () => Date.now() }) {
    if (!khoaBiMat) throw new Error('Thiếu khoaBiMat — không được chạy với khóa mặc định');
    this.kho = kho;
    this.zns = zns;
    this.khoaBiMat = khoaBiMat;
    this.dongHo = dongHo;
  }

  async #ghiNhatKy(ban) {
    await this.kho.ghiNhatKy({ thoiDiem: new Date(this.dongHo()).toISOString(), ...ban });
  }

  /**
   * Bước 1: nhận MST + 4 số cuối, gửi OTP tới số đã đăng ký.
   * @param {{loaiNnt: string, mst: string, sdt4so: string, thietBi: string}} vao
   */
  async batDau({ loaiNnt, mst, sdt4so, thietBi }) {
    const tb = String(thietBi || 'khong-ro');
    const tbBam = await sha256(tb);

    if (await dangBiKhoa(this.kho, 'doSaiMoiThietBi', tb)) {
      await this.#ghiNhatKy({ ketQua: 'khoa-thiet-bi', thietBiBam: tbBam });
      return { ok: false, ma: 'qua-nhieu', thongBao: QUA_NHIEU };
    }
    if ((await ghiNhanLuot(this.kho, 'luotMoiThietBi', tb)).vuot) {
      await this.#ghiNhatKy({ ketQua: 'vuot-han-muc-thiet-bi', thietBiBam: tbBam });
      return { ok: false, ma: 'qua-nhieu', thongBao: QUA_NHIEU };
    }

    if (loaiNnt !== 'DN' && loaiNnt !== 'HKD') {
      return { ok: false, ma: 'du-lieu-sai', thongBao: 'Chưa chọn nhóm đối tượng tra cứu.' };
    }
    const kqMst = chuanHoaMst(mst);
    const bon = String(sdt4so ?? '').replace(/\D/g, '');

    // Sai định dạng vẫn tính là một lượt dò, nhưng báo lỗi cụ thể vì không lộ gì.
    if (!kqMst.ok) {
      await ghiNhanLuot(this.kho, 'doSaiMoiThietBi', tb);
      return {
        ok: false, ma: 'mst-sai-dinh-dang',
        thongBao: 'Mã số thuế phải gồm 10 hoặc 13 chữ số. Vui lòng kiểm tra lại.',
      };
    }
    if (bon.length !== 4) {
      return {
        ok: false, ma: 'thieu-4-so',
        thongBao: 'Vui lòng nhập 4 số cuối của điện thoại đã đăng ký với cơ quan thuế.',
      };
    }

    const bg = await this.kho.timNnt(loaiNnt, kqMst.mst);
    const khop = bg && bg.sdtE164 && soSanhAnToan(bg.sdtBonSoCuoi ?? '', bon);

    if (!khop) {
      await ghiNhanLuot(this.kho, 'doSaiMoiThietBi', tb);
      await this.#ghiNhatKy({ mst: kqMst.mst, ketQua: 'khong-khop', thietBiBam: tbBam });
      return { ok: false, ma: 'khong-khop', thongBao: KHONG_KHOP };
    }

    if ((await ghiNhanLuot(this.kho, 'otpMoiMst', kqMst.mst)).vuot
      || (await ghiNhanLuot(this.kho, 'otpMoiSdt', bg.sdtE164)).vuot) {
      await this.#ghiNhatKy({ mst: kqMst.mst, ketQua: 'vuot-han-muc-otp', thietBiBam: tbBam });
      return { ok: false, ma: 'qua-nhieu', thongBao: QUA_NHIEU };
    }

    const otp = sinhOtp(6);
    const maPhien = chuoiNgauNhien(16);
    const bayGio = this.dongHo();

    await this.kho.luuPhien({
      maPhien,
      loaiNnt, mst: kqMst.mst,
      sdtE164: bg.sdtE164,
      otpBam: await hmac(this.khoaBiMat, `${maPhien}:${otp}`),
      soLanSai: 0,
      taoLuc: bayGio,
      guiLanCuoi: bayGio,
      hetHanLuc: bayGio + HAN_PHIEN_MS,
      thietBiBam: tbBam,
    });

    const gui = await this.zns.guiOtp(bg.sdtE164, otp, Math.round(HAN_PHIEN_MS / 60000));
    if (!gui.ok) {
      await this.kho.xoaPhien(maPhien);
      await this.#ghiNhatKy({ mst: kqMst.mst, ketQua: 'zns-that-bai', thietBiBam: tbBam });
      return {
        ok: false, ma: 'khong-gui-duoc',
        thongBao: 'Chưa gửi được mã xác thực tới số điện thoại đã đăng ký. '
          + 'Vui lòng thử lại sau hoặc liên hệ trực tiếp Thuế cơ sở 12.',
      };
    }

    await this.#ghiNhatKy({ mst: kqMst.mst, ketQua: 'da-gui-otp', thietBiBam: tbBam });
    return {
      ok: true,
      maPhien,
      sdtDaChe: cheSdt(bg.sdtE164),
      hetHanLuc: bayGio + HAN_PHIEN_MS,
      guiLaiSau: CHO_GUI_LAI_MS,
    };
  }

  /** Bước 2: đối chiếu OTP, trả hồ sơ đã lọc trường. */
  async xacThuc({ maPhien, otp }) {
    const p = await this.kho.layPhien(String(maPhien ?? ''));
    if (!p) {
      return {
        ok: false, ma: 'phien-het-han',
        thongBao: 'Mã xác thực đã hết hạn. Vui lòng tra cứu lại từ đầu.',
      };
    }

    const nhap = String(otp ?? '').replace(/\D/g, '');
    const dung = soSanhAnToan(p.otpBam, await hmac(this.khoaBiMat, `${maPhien}:${nhap}`));

    if (!dung) {
      p.soLanSai++;
      const conLai = SO_LAN_SAI_OTP_TOI_DA - p.soLanSai;
      if (conLai <= 0) {
        await this.kho.xoaPhien(maPhien);
        await this.#ghiNhatKy({ mst: p.mst, ketQua: 'sai-otp-huy-phien', thietBiBam: p.thietBiBam });
        return {
          ok: false, ma: 'phien-bi-huy',
          thongBao: 'Bạn đã nhập sai quá số lần cho phép. Vui lòng tra cứu lại từ đầu.',
        };
      }
      await this.kho.luuPhien(p);
      return {
        ok: false, ma: 'sai-otp', conLai,
        thongBao: `Mã xác thực không đúng. Bạn còn ${conLai} lần thử.`,
      };
    }

    const bg = await this.kho.timNnt(p.loaiNnt, p.mst);
    await this.kho.xoaPhien(maPhien);
    await this.#ghiNhatKy({ mst: p.mst, ketQua: 'tra-cuu-thanh-cong', thietBiBam: p.thietBiBam });

    // Không phát thêm token phiên xem: sẽ không có chỗ nào kiểm tra nó, mà một
    // chuỗi trông như chứng chỉ nhưng không được xác thực chỉ dẫn người viết tiếp
    // xây nhầm lên trên. Hồ sơ trả một lần, muốn xem lại thì xác thực lại.
    return { ok: true, hoSo: locHoSo(bg) };
  }

  /** Gửi lại mã, có khoảng chờ và vẫn chịu hạn mức. */
  async guiLai({ maPhien }) {
    const p = await this.kho.layPhien(String(maPhien ?? ''));
    if (!p) {
      return { ok: false, ma: 'phien-het-han', thongBao: 'Phiên đã hết hạn. Vui lòng tra cứu lại từ đầu.' };
    }
    const bayGio = this.dongHo();
    const conCho = p.guiLanCuoi + CHO_GUI_LAI_MS - bayGio;
    if (conCho > 0) {
      return {
        ok: false, ma: 'cho-them', conChoMs: conCho,
        thongBao: `Vui lòng đợi ${Math.ceil(conCho / 1000)} giây trước khi gửi lại.`,
      };
    }
    if ((await ghiNhanLuot(this.kho, 'otpMoiSdt', p.sdtE164)).vuot) {
      return { ok: false, ma: 'qua-nhieu', thongBao: QUA_NHIEU };
    }

    const otp = sinhOtp(6);
    p.otpBam = await hmac(this.khoaBiMat, `${maPhien}:${otp}`);
    p.guiLanCuoi = bayGio;
    p.hetHanLuc = bayGio + HAN_PHIEN_MS;
    await this.kho.luuPhien(p);

    const gui = await this.zns.guiOtp(p.sdtE164, otp, Math.round(HAN_PHIEN_MS / 60000));
    if (!gui.ok) {
      return { ok: false, ma: 'khong-gui-duoc', thongBao: 'Chưa gửi lại được mã xác thực.' };
    }
    return { ok: true, hetHanLuc: p.hetHanLuc, guiLaiSau: CHO_GUI_LAI_MS };
  }
}
