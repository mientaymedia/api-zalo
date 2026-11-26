/**
 * Cổng gửi tin Zalo.
 *
 * QUAN TRỌNG — chọn đúng sản phẩm:
 *
 *   ZBS Template Message (`v3.0/oa/message/transaction`, xem
 *   references/02-messaging.md) gửi tới `user_id` và đòi người nhận đã tương
 *   tác với OA trong 1 năm gần nhất. KHÔNG dùng được ở đây: người nộp thuế tra
 *   cứu có thể chưa từng liên hệ OA, và ta chỉ có số điện thoại chứ không có
 *   user_id.
 *
 *   ZNS (Zalo Notification Service) gửi theo SỐ ĐIỆN THOẠI, không đòi người
 *   nhận quan tâm OA. Đây mới là thứ luồng OTP cần.
 *
 * Repo chưa có tài liệu tham chiếu cho ZNS, nên lớp CongZnsZalo bên dưới cố ý
 * chưa cài đặt: cần tài liệu ZNS chính thức, OA đã xác thực, và hai mẫu tin đã
 * được Zalo duyệt (mẫu Mã xác thực, mẫu Kết quả tra cứu). Không đoán cấu trúc
 * request — đoán sai thì lỗi chỉ lộ ra khi đã chạy thật.
 */
import { cheSdt } from '../normalize/phone.js';

/** @typedef {{guiOtp(sdtE164: string, otp: string, phutHieuLuc: number): Promise<{ok: boolean, maTin?: string, loi?: string}>}} CongZns */

/** Bản giả lập cho phát triển và kiểm thử: không gửi gì, chỉ ghi lại. */
export class CongZnsGiaLap {
  constructor({ nhatKyRa = null } = {}) {
    this.daGui = [];
    this.nhatKyRa = nhatKyRa;
  }

  async guiOtp(sdtE164, otp, phutHieuLuc) {
    const ban = { loai: 'otp', sdtE164, otp, phutHieuLuc, luc: new Date().toISOString() };
    this.daGui.push(ban);
    if (this.nhatKyRa) this.nhatKyRa(`[ZNS giả lập] ${cheSdt(sdtE164)} <- mã ${otp} (${phutHieuLuc} phút)`);
    return { ok: true, maTin: `gialap-${this.daGui.length}` };
  }

  async guiKetQua(sdtE164, tomTat) {
    this.daGui.push({ loai: 'ket-qua', sdtE164, tomTat, luc: new Date().toISOString() });
    return { ok: true, maTin: `gialap-${this.daGui.length}` };
  }

  /** Tiện cho test: mã gần nhất gửi tới một số. */
  otpGanNhat(sdtE164) {
    for (let i = this.daGui.length - 1; i >= 0; i--) {
      const b = this.daGui[i];
      if (b.loai === 'otp' && b.sdtE164 === sdtE164) return b.otp;
    }
    return null;
  }
}

/** Bản thật — chờ tài liệu ZNS và mẫu tin được duyệt. */
export class CongZnsZalo {
  constructor(cauHinh) { this.cauHinh = cauHinh; }
  async guiOtp() {
    throw new Error(
      'Cổng ZNS thật chưa cài đặt: cần tài liệu ZNS chính thức, OA đã xác thực ' +
      'và mẫu tin Mã xác thực đã được Zalo duyệt.',
    );
  }
  async guiKetQua() {
    throw new Error('Cổng ZNS thật chưa cài đặt: cần mẫu tin Kết quả tra cứu đã được duyệt.');
  }
}
