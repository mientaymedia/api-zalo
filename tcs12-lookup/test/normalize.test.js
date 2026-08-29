import test from 'node:test';
import assert from 'node:assert/strict';

import { chuanHoaO, khoaSoKhop, coDauHieuCatCut } from '../src/normalize/text.js';
import { chuanHoaMst, hopLeSoKiemTra } from '../src/normalize/mst.js';
import { chuanHoaSdt, cheSdt } from '../src/normalize/phone.js';
import { chuanHoaPhuongXa } from '../src/normalize/wards.js';
import { traTrangThai } from '../src/normalize/status.js';
import { chuanHoaNnt } from '../src/normalize/taxpayer.js';

test('chuanHoaO cắt dấu nháy Excel và gạch đầu dòng', () => {
  assert.equal(chuanHoaO("'- Bán tạp hoá"), 'Bán tạp hoá');
  assert.equal(chuanHoaO('  Tổ   16  '), 'Tổ 16');
  assert.equal(chuanHoaO(null), '');
});

test('khoaSoKhop bỏ dấu tiếng Việt và đ/Đ', () => {
  assert.equal(khoaSoKhop('Phường Hòa Bình'), 'phuong hoa binh');
  assert.equal(khoaSoKhop('Xã Đà Bắc'), 'xa da bac');
});

test('coDauHieuCatCut bắt được chuỗi bị Sheet cắt', () => {
  assert.equal(coDauHieuCatCut('NNT ngừng hoạt động và đã hoàn thành thủ tục chấm dứt hiệu l'), true);
  assert.equal(coDauHieuCatCut('Bán tạp hoá.'), false);
});

// Mã số thuế công khai của tổ chức, dùng để kiểm chứng thuật toán số kiểm tra.
test('hopLeSoKiemTra đúng với MST thật', () => {
  assert.equal(hopLeSoKiemTra('5400226755'), true);
  assert.equal(hopLeSoKiemTra('5400211981'), true);
  assert.equal(hopLeSoKiemTra('5400226756'), false, 'đổi số cuối phải trượt');
});

test('chuanHoaMst xử lý 10 số, 13 số và đầu vào hỏng', () => {
  assert.deepEqual(chuanHoaMst('5400226755'), {
    ok: true, mst: '5400226755', mstDonVi: '5400226755', maChiNhanh: null,
  });
  const chiNhanh = chuanHoaMst('5400226755-001');
  assert.equal(chiNhanh.ok, true);
  assert.equal(chiNhanh.maChiNhanh, '001');
  assert.equal(chuanHoaMst('').loi, 'trong');
  assert.equal(chuanHoaMst('12345').loi, 'do_dai_5');
  assert.equal(chuanHoaMst('5400226756').loi, 'sai_so_kiem_tra');
});

test('chuanHoaSdt gom mọi cách viết về một dạng E.164', () => {
  const mong = '+84912345678';
  for (const vao of ['0912345678', '84912345678', '+84912345678', '0912 345 678', '091.234.5678']) {
    assert.equal(chuanHoaSdt(vao).e164, mong, `trượt ở: ${vao}`);
  }
  assert.equal(chuanHoaSdt('0912345678').bonSoCuoi, '5678');
  assert.equal(chuanHoaSdt('0912345678').diDong, true);
  assert.equal(chuanHoaSdt('02103856123').diDong, false, 'số cố định không phải di động');
  assert.equal(chuanHoaSdt('').ok, false);
  assert.equal(chuanHoaSdt('+33123456789').ok, false, 'số nước ngoài phải bị loại');
});

test('cheSdt giữ lại đủ để nhận ra số của mình mà không lộ cả số', () => {
  const che = cheSdt('+84912345678');
  assert.match(che, /^09\*\* \*\*\* 678$/);
  assert.equal(che.includes('12345'), false);
});

test('chuanHoaPhuongXa khớp 11 địa bàn, không tự suy diễn sáp nhập', () => {
  assert.equal(chuanHoaPhuongXa('Phường Hòa Bình').ma, 'hoa-binh');
  assert.equal(chuanHoaPhuongXa('  phường hoà bình ').ma, 'hoa-binh', 'khác dấu và hoa thường vẫn khớp');

  const cu = chuanHoaPhuongXa('Thị trấn Kỳ Sơn (hết hiệu lực)');
  assert.equal(cu.ma, null, 'tên hết hiệu lực KHÔNG được tự gán về xã/phường nào');
  assert.equal(cu.hetHieuLuc, true);
  assert.equal(cu.lyDo, 'cho_xac_nhan_sap_nhap');

  // Dữ liệu thật có bản thiếu dấu: "(Hết hiệu lưc)"
  assert.equal(chuanHoaPhuongXa('Phường Trung Minh(Hết hiệu lưc)').hetHieuLuc, true);

  const ngoai = chuanHoaPhuongXa('Phường Gò Vấp');
  assert.equal(ngoai.lyDo, 'ngoai_dia_ban');
  assert.equal(chuanHoaPhuongXa('').lyDo, 'trong');
});

test('traTrangThai đọc bảng mã thay vì tin chuỗi trong Sheet', () => {
  const t = traTrangThai('06');
  assert.equal(t.biet, true);
  assert.equal(t.canHanhDong, true);
  assert.equal(traTrangThai('6').ma, '06', 'mã một ký tự phải được đệm 0');
  assert.equal(traTrangThai('99').biet, false);
});

test('chuanHoaNnt coi thiếu số điện thoại là lỗi chặn tra cứu', () => {
  const { banGhi, vanDe } = chuanHoaNnt(
    { mst: '5400226755', tenNnt: 'Công ty A', phuongXa: 'Phường Hòa Bình', trangThai: '06' },
    { loaiNnt: 'DN', dongSo: 9 },
  );
  assert.equal(banGhi.hopLe, false);
  assert.ok(vanDe.some((v) => v.ma === 'sdt.trong' && v.muc === 'loi'));
});

test('chuanHoaNnt cho bản ghi hợp lệ khi có đủ số điện thoại', () => {
  const { banGhi, vanDe } = chuanHoaNnt(
    {
      mst: '5400226755', tenNnt: 'Công ty A', phuongXa: 'Phường Hòa Bình',
      trangThai: '00', sdt: '0912345678', diaChi: 'Số 19, tổ 20',
    },
    { loaiNnt: 'DN', dongSo: 9 },
  );
  assert.equal(banGhi.hopLe, true);
  assert.equal(banGhi.sdtE164, '+84912345678');
  assert.equal(banGhi.sdtBonSoCuoi, '5678');
  assert.equal(banGhi.phuongXaMa, 'hoa-binh');
  assert.deepEqual(vanDe, []);
});

test('chuanHoaNnt không ném lỗi với dòng rỗng hoàn toàn', () => {
  const { banGhi } = chuanHoaNnt({}, { loaiNnt: 'HKD', dongSo: 1 });
  assert.equal(banGhi.hopLe, false);
  assert.equal(banGhi.mst, null);
});
