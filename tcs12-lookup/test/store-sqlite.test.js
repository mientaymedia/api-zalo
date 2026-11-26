import test from 'node:test';
import assert from 'node:assert/strict';

import { KhoSqlite } from '../src/core/store-sqlite.js';
import { CongZnsGiaLap } from '../src/core/zns.js';
import { DichVuTraCuu } from '../src/core/tracuu.js';
import { chuanHoaNnt } from '../src/normalize/taxpayer.js';

const MST = '5400226755';
const SDT = '0912345678';

function banGhiMau(trangThai = '06') {
  const { banGhi } = chuanHoaNnt(
    {
      mst: MST, tenNnt: 'Công ty TNHH Một thành viên xây dựng Minh Hồng',
      maNganh: 'M7110', tenNganh: 'Hoạt động kiến trúc',
      diaChi: 'Số nhà 19, tổ 20', phuongXa: 'Phường Hòa Bình',
      trangThai, sdt: SDT, cccd: '001199012345', congChucQl: 'Nguyễn Văn A',
    },
    { loaiNnt: 'DN', dongSo: 9 },
  );
  return banGhi;
}

function dungBoi() {
  let luc = 1_800_000_000_000;
  const dongHo = () => luc;
  const kho = new KhoSqlite(':memory:', { dongHo });
  kho.napNnt([banGhiMau()]);
  const zns = new CongZnsGiaLap();
  const dichVu = new DichVuTraCuu({ kho, zns, khoaBiMat: 'khoa-test', dongHo });
  return { kho, zns, dichVu, tien: (ms) => { luc += ms; } };
}

test('luồng tra cứu đầy đủ chạy được trên kho SQLite', async () => {
  const { kho, zns, dichVu } = dungBoi();

  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  assert.equal(b1.ok, true);

  const b2 = await dichVu.xacThuc({ maPhien: b1.maPhien, otp: zns.otpGanNhat('+84912345678') });
  assert.equal(b2.ok, true);
  assert.equal(b2.hoSo.mst, MST);
  assert.equal(b2.hoSo.giayToBonSoCuoi, '2345');
  kho.dong();
});

test('hạn mức đếm đúng qua kho SQLite', async () => {
  const { kho, dichVu } = dungBoi();
  for (let i = 0; i < 3; i++) {
    assert.equal((await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: `tb-${i}` })).ok, true);
  }
  const lan4 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-4' });
  assert.equal(lan4.ma, 'qua-nhieu');
  kho.dong();
});

test('phiên hết hạn được kho SQLite dọn đi', async () => {
  const { kho, zns, dichVu, tien } = dungBoi();
  const b1 = await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  const otp = zns.otpGanNhat('+84912345678');
  tien(6 * 60 * 1000);
  assert.equal((await dichVu.xacThuc({ maPhien: b1.maPhien, otp })).ma, 'phien-het-han');
  kho.dong();
});

test('nạp lại cùng MST là cập nhật, không tạo dòng trùng', () => {
  const kho = new KhoSqlite(':memory:');
  kho.napNnt([banGhiMau('06')]);
  kho.napNnt([banGhiMau('00')]);
  assert.equal(kho.soHoSo, 1);
  kho.dong();
});

test('MST biến mất khỏi Sheet bị đánh dấu ngừng hiệu lực, không bị xóa', async () => {
  const kho = new KhoSqlite(':memory:');
  kho.napNnt([banGhiMau()]);
  assert.equal(kho.danhDauNgungHieuLuc('DN', []), 1);
  assert.equal(await kho.timNnt('DN', MST), null, 'không còn tra cứu được');
  assert.equal(
    kho.db.prepare('SELECT COUNT(*) AS n FROM nnt').get().n, 1,
    'nhưng dòng vẫn còn trong bảng để đối chiếu',
  );
  kho.dong();
});

test('số giấy tờ đầy đủ không có chỗ để lưu trong lược đồ', () => {
  const kho = new KhoSqlite(':memory:');
  const cot = kho.db.prepare('SELECT name FROM pragma_table_info(?)').all('nnt').map((c) => c.name);
  assert.equal(cot.includes('giay_to_4so'), true);
  assert.equal(cot.includes('cccd'), false, 'lược đồ không được có cột số giấy tờ đầy đủ');
  assert.equal(cot.includes('ghi_chu'), false, 'ghi chú nội bộ không cần đưa sang hệ thống tra cứu');
  kho.dong();
});

test('don() xóa phiên hết hạn và mốc hạn mức cũ', async () => {
  const { kho, dichVu, tien } = dungBoi();
  await dichVu.batDau({ loaiNnt: 'DN', mst: MST, sdt4so: '5678', thietBi: 'tb-1' });
  tien(26 * 60 * 60 * 1000);
  const kq = kho.don();
  assert.ok(kq.phienDaXoa >= 1);
  assert.ok(kq.mocDaXoa >= 1);
  kho.dong();
});
