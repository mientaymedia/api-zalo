import test from 'node:test';
import assert from 'node:assert/strict';
import { tachDongTuLuoi, luoiTuBangMarkdown } from '../src/sync/parse-sheet.js';

const TIEU_DE = [
  'STT', 'Người nộp thuế', 'Tên NNT', 'Mã ngành nghề KD chính', 'Tên ngành nghề KD chính',
  'ĐCTS Số nhà/Đường phố', 'ĐCTS Tên Phường/Xã', 'Ngành nghề kinh doanh chính',
  'Trạng thái ĐKT tổ chức', 'Tên trạng thái ĐKT tổ chức',
];

test('tachDongTuLuoi nhận ra hai khối trong cùng một tab', () => {
  const luoi = [
    ['THUẾ CƠ SỞ 12 TỈNH PHÚ THỌ', '', '', '', '', '', '', '', '', ''],
    ['', '4.193', '', '', 'DANH SÁCH DOANH NGHIỆP TỔ CHỨC', '', '', '', '', ''],
    TIEU_DE,
    ['1', '5400226755', 'Công ty A', 'M7110', 'Kiến trúc', 'Tổ 20', 'Phường Hòa Bình', 'XD', '06', 'Không hoạt động'],
    ['', '2.431', '', '', 'DANH SÁCH HỘ KINH DOANH 03-06', '', '', '', '', ''],
    TIEU_DE,
    ['1', '5400211981', 'Nguyễn Văn B', 'G4719', 'Bán lẻ', 'Tổ 5', 'Phường Kỳ Sơn', 'Tạp hoá', '03', 'Ngừng HĐ'],
  ];
  const dong = tachDongTuLuoi(luoi);
  assert.equal(dong.length, 2);
  assert.equal(dong[0].loaiNnt, 'DN');
  assert.equal(dong[0].tho.mst, '5400226755');
  assert.equal(dong[0].tho.phuongXa, 'Phường Hòa Bình');
  assert.equal(dong[1].loaiNnt, 'HKD');
  assert.equal(dong[1].tho.tenNnt, 'Nguyễn Văn B');
});

test('tachDongTuLuoi bỏ qua dòng trang trí và dòng không có MST', () => {
  const luoi = [
    ['', '', 'DANH SÁCH DOANH NGHIỆP TỔ CHỨC', '', '', '', '', '', '', ''],
    TIEU_DE,
    ['', '', '', '', '', '', '', '', '', ''],
    ['Cộng', '', '', '', '', '', '', '', '', ''],
    ['1', '5400226755', 'Công ty A', '', '', '', 'Phường Hòa Bình', '', '00', ''],
  ];
  assert.equal(tachDongTuLuoi(luoi).length, 1);
});

test('tachDongTuLuoi bắt được cột số điện thoại khi đơn vị bổ sung', () => {
  const luoi = [
    ['', '', 'DANH SÁCH HỘ KINH DOANH', '', ''],
    ['STT', 'MST', 'Tên NNT', 'ĐCTS Tên Phường/Xã', 'Số điện thoại'],
    ['1', '5400226755', 'Trần Thị C', 'Xã Đà Bắc', '0912345678'],
  ];
  const dong = tachDongTuLuoi(luoi);
  assert.equal(dong.length, 1);
  assert.equal(dong[0].tho.sdt, '0912345678');
});

test('luoiTuBangMarkdown bỏ dòng kẻ ngang và tách đúng ô', () => {
  const md = ['| a | b |', '| :-: | :-: |', '| 1 | 2 |'].join('\n');
  assert.deepEqual(luoiTuBangMarkdown(md), [['a', 'b'], ['1', '2']]);
});
