import test from 'node:test';
import assert from 'node:assert/strict';

import { KhoTrongBoNho } from '../src/core/store.js';
import { CongZnsGiaLap } from '../src/core/zns.js';
import { DichVuTraCuu } from '../src/core/tracuu.js';
import { chuanHoaNnt } from '../src/normalize/taxpayer.js';
import { locHoSo, TRUONG_KHONG_TRA_RA } from '../src/core/loc-ho-so.js';
import { HAN_PHIEN_MS, CHO_GUI_LAI_MS } from '../src/core/ratelimit.js';

const SDT = '0912345678';
const MST = '5400226755';

function dungBoi({ trangThai = '06' } = {}) {
  let luc = 1_800_000_000_000;
  const dongHo = () => luc;
  const kho = new KhoTrongBoNho({ dongHo });

  const { banGhi } = chuanHoaNnt(
    {
      mst: MST, tenNnt: 'Công ty TNHH Một thành viên xây dựng Minh Hồng',
      maNganh: 'M7110', tenNganh: 'Hoạt động kiến trúc',
      diaChi: 'Số nhà 19, tổ 20', phuongXa: 'Phường Hòa Bình',
      nganhNgheKd: 'XD nhà các loại', trangThai, sdt: SDT, cccd: '001199012345',
    },
    { loaiNnt: 'DN', dongSo: 9 },
  );
  banGhi.congChucQl = 'Nguyễn Văn A';
  banGhi.ghiChu = 'GHI CHÚ NỘI BỘ KHÔNG ĐƯỢC LỘ';
  kho.napNnt([banGhi]);

  const zns = new CongZnsGiaLap();
  const dichVu = new DichVuTraCuu({ kho, zns, khoaBiMat: 'khoa-test', dongHo });
  return { kho, zns, dichVu, banGhi, tien: (ms) => { luc += ms; }, gio: () => luc };
}

test('luồng đầy đủ: nhập đúng MST + 4 số cuối, nhận OTP, xác thực, ra hồ sơ', async () => {
  const { zns, dichVu } = dungBoi();

  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  assert.equal(b1.ok, true);
  assert.match(b1.sdtDaChe, /^09\*\* \*\*\* 678$/);
  assert.equal(b1.sdtDaChe.includes('12345'), false, 'không được lộ cả số');

  const otp = zns.otpGanNhat('+84912345678');
  assert.match(otp, /^\d{6}$/);

  const b2 = await dichVu.xacThuc({ maPhien: b1.maPhien, otp });
  assert.equal(b2.ok, true);
  assert.equal(b2.hoSo.mst, MST);
  assert.equal(b2.hoSo.trangThai.ma, '06');
  assert.equal(b2.hoSo.trangThai.canHanhDong, true);
  assert.match(b2.hoSo.trangThai.thongDiep, /khôi phục hoặc cập nhật địa chỉ/);
});

test('phiên chỉ dùng được một lần', async () => {
  const { zns, dichVu } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  const otp = zns.otpGanNhat('+84912345678');
  assert.equal((await dichVu.xacThuc({ maPhien: b1.maPhien, otp })).ok, true);
  const lai = await dichVu.xacThuc({ maPhien: b1.maPhien, otp });
  assert.equal(lai.ok, false);
  assert.equal(lai.ma, 'phien-het-han');
});

test('MST không tồn tại và 4 số cuối sai trả về THÔNG BÁO GIỐNG HỆT NHAU', async () => {
  const { dichVu } = dungBoi();
  const khongCo = await dichVu.batDau({ loaiNnt: 'DN', mst: '5400211981', sdt4so: '5678', thietBi: 'tb-a' });
  const saiSo = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '0000', thietBi: 'tb-b' });

  assert.equal(khongCo.ok, false);
  assert.equal(saiSo.ok, false);
  assert.equal(khongCo.ma, saiSo.ma, 'mã lỗi phải giống nhau');
  assert.equal(khongCo.thongBao, saiSo.thongBao, 'thông báo phải giống nhau, nếu không sẽ dò được danh sách');
});

test('không gửi OTP khi chưa nhập 4 số cuối', async () => {
  const { zns, dichVu } = dungBoi();
  const kq = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '', thietBi: 'tb-1' });
  assert.equal(kq.ok, false);
  assert.equal(kq.ma, 'thieu-4-so');
  assert.equal(zns.daGui.length, 0, 'chưa xác minh 4 số cuối thì tuyệt đối không được gửi tin');
});

test('sai OTP 5 lần thì hủy phiên', async () => {
  const { zns, dichVu } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  const dung = zns.otpGanNhat('+84912345678');
  const sai = dung === '000000' ? '111111' : '000000';

  for (let i = 1; i <= 4; i++) {
    const kq = await dichVu.xacThuc({ maPhien: b1.maPhien, otp: sai });
    assert.equal(kq.ma, 'sai-otp');
    assert.equal(kq.conLai, 5 - i);
  }
  const lan5 = await dichVu.xacThuc({ maPhien: b1.maPhien, otp: sai });
  assert.equal(lan5.ma, 'phien-bi-huy');

  const sauDo = await dichVu.xacThuc({ maPhien: b1.maPhien, otp: dung });
  assert.equal(sauDo.ok, false, 'mã đúng cũng không dùng được sau khi phiên bị hủy');
});

test('OTP hết hạn sau 5 phút', async () => {
  const { zns, dichVu, tien } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  const otp = zns.otpGanNhat('+84912345678');
  tien(HAN_PHIEN_MS + 1000);
  const kq = await dichVu.xacThuc({ maPhien: b1.maPhien, otp });
  assert.equal(kq.ma, 'phien-het-han');
});

test('hạn mức: tối đa 3 OTP cho một MST trong một giờ', async () => {
  const { dichVu } = dungBoi();
  for (let i = 0; i < 3; i++) {
    const kq = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: `tb-${i}` });
    assert.equal(kq.ok, true, `lượt ${i + 1} phải được phép`);
  }
  const lan4 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-4' });
  assert.equal(lan4.ok, false);
  assert.equal(lan4.ma, 'qua-nhieu');
});

test('hạn mức: thiết bị dò sai 10 lần thì bị khóa', async () => {
  const { dichVu } = dungBoi();
  for (let i = 0; i < 10; i++) {
    const kq = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '0000', thietBi: 'ke-do' });
    assert.equal(kq.ma, 'khong-khop');
  }
  const bịKhoa = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'ke-do' });
  assert.equal(bịKhoa.ma, 'qua-nhieu', 'kể cả nhập đúng cũng bị chặn sau khi dò quá nhiều');

  const thietBiKhac = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'nguoi-khac' });
  assert.equal(thietBiKhac.ok, true, 'khóa theo thiết bị, không được chặn nhầm người khác');
});

test('gửi lại mã phải đợi hết khoảng chờ', async () => {
  const { dichVu, tien } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });

  const som = await dichVu.guiLai({ maPhien: b1.maPhien });
  assert.equal(som.ma, 'cho-them');

  tien(CHO_GUI_LAI_MS + 1);
  const duoc = await dichVu.guiLai({ maPhien: b1.maPhien });
  assert.equal(duoc.ok, true);
});

test('gửi lại làm mã cũ hết hiệu lực', async () => {
  const { zns, dichVu, tien } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  const maCu = zns.otpGanNhat('+84912345678');

  tien(CHO_GUI_LAI_MS + 1);
  await dichVu.guiLai({ maPhien: b1.maPhien });
  const maMoi = zns.otpGanNhat('+84912345678');

  assert.notEqual(maCu, maMoi);
  assert.equal((await dichVu.xacThuc({ maPhien: b1.maPhien, otp: maCu })).ok, false);
  assert.equal((await dichVu.xacThuc({ maPhien: b1.maPhien, otp: maMoi })).ok, true);
});

test('số giấy tờ đầy đủ không bao giờ vào bản ghi, chỉ còn 4 số cuối', () => {
  const { banGhi } = dungBoi();
  assert.equal(banGhi.giayTo4So, '2345');
  assert.equal(Object.hasOwn(banGhi, 'cccd'), false, 'bản ghi không được mang số giấy tờ đầy đủ');
  assert.equal(JSON.stringify(banGhi).includes('001199012345'), false);
});

test('hồ sơ trả ra không chứa trường nội bộ', async () => {
  const { banGhi } = dungBoi();
  const ra = locHoSo(banGhi);
  const phang = JSON.stringify(ra);

  assert.equal(phang.includes('GHI CHÚ NỘI BỘ'), false, 'ghi chú nội bộ bị lộ');
  assert.equal(phang.includes('+84912345678'), false, 'số điện thoại đầy đủ bị lộ');
  assert.equal(phang.includes('001199012345'), false, 'số giấy tờ đầy đủ bị lộ');
  assert.equal(ra.giayToBonSoCuoi, '2345', 'chỉ giữ 4 số cuối');

  for (const truong of TRUONG_KHONG_TRA_RA) {
    assert.equal(Object.hasOwn(ra, truong), false, `trường ${truong} không được có mặt`);
  }
});

test('nhật ký ghi lại cả lượt thành công lẫn lượt thất bại', async () => {
  const { kho, zns, dichVu } = dungBoi();
  await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '0000', thietBi: 'tb-1' });
  const b = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  await dichVu.xacThuc({ maPhien: b.maPhien, otp: zns.otpGanNhat('+84912345678') });

  const ketQua = kho.nhatKy.map((n) => n.ketQua);
  assert.deepEqual(ketQua, ['khong-khop', 'da-gui-otp', 'tra-cuu-thanh-cong']);
  assert.equal(kho.nhatKy.every((n) => n.thoiDiem && n.thietBiBam), true);
  assert.equal(JSON.stringify(kho.nhatKy).includes('tb-1'), false, 'thiết bị phải được băm trong nhật ký');
});

test('hồ sơ trạng thái 03 nhận đúng thông điệp việc cần làm', async () => {
  const { banGhi } = dungBoi({ trangThai: '03' });
  const ra = locHoSo(banGhi);
  assert.equal(ra.trangThai.canHanhDong, true);
  assert.match(ra.trangThai.thongDiep, /chấm dứt hiệu lực/);
});

test('không cho khởi tạo dịch vụ khi thiếu khóa bí mật', () => {
  assert.throws(
    () => new DichVuTraCuu({ kho: new KhoTrongBoNho(), zns: new CongZnsGiaLap(), khoaBiMat: '' }),
    /khoaBiMat/,
  );
});
