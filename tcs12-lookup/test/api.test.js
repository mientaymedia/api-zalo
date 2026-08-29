import test from 'node:test';
import assert from 'node:assert/strict';

import { KhoTrongBoNho } from '../src/core/store.js';
import { CongZnsGiaLap } from '../src/core/zns.js';
import { DichVuTraCuu } from '../src/core/tracuu.js';
import { taoUngDung } from '../src/api/http.js';
import { chuanHoaNnt } from '../src/normalize/taxpayer.js';

const GOC = 'https://api.example.vn';

function dungBoi() {
  const kho = new KhoTrongBoNho();
  const { banGhi } = chuanHoaNnt(
    {
      mst: '5400226755', tenNnt: 'Công ty A', phuongXa: 'Phường Hòa Bình',
      trangThai: '00', sdt: '0912345678', diaChi: 'Số 19, tổ 20',
    },
    { loaiNnt: 'DN', dongSo: 9 },
  );
  kho.napNnt([banGhi]);
  const zns = new CongZnsGiaLap();
  const xuLy = taoUngDung({ dichVu: new DichVuTraCuu({ kho, zns, khoaBiMat: 'khoa-test' }), kho });
  return { xuLy, zns };
}

function post(duongDan, than, tieuDe = {}) {
  return new Request(`${GOC}${duongDan}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...tieuDe },
    body: JSON.stringify(than),
  });
}

test('preflight trả CORS mở cho origin null của iframe Mineflow', async () => {
  const { xuLy } = dungBoi();
  const res = await xuLy(new Request(`${GOC}/tra-cuu/bat-dau`, {
    method: 'OPTIONS', headers: { origin: 'null' },
  }));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('access-control-allow-headers'), /x-thiet-bi/);
  assert.equal(res.headers.get('access-control-allow-credentials'), null,
    'không được bật credentials: iframe sandbox không dùng cookie');
});

test('không đặt cookie và không cho lưu đệm', async () => {
  const { xuLy } = dungBoi();
  const res = await xuLy(post('/tra-cuu/bat-dau', { loaiNnt: 'DN', mst: '5400226755', sdt4so: '5678' }));
  assert.equal(res.headers.get('set-cookie'), null);
  assert.match(res.headers.get('cache-control'), /no-store/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('luồng HTTP đầy đủ từ bắt đầu tới hồ sơ', async () => {
  const { xuLy, zns } = dungBoi();

  const r1 = await xuLy(post('/tra-cuu/bat-dau',
    { loaiNnt: 'DN', mst: '5400226755', sdt4so: '5678' }, { 'x-thiet-bi': 'tb-1' }));
  const j1 = await r1.json();
  assert.equal(j1.ok, true);

  const r2 = await xuLy(post('/tra-cuu/xac-thuc',
    { maPhien: j1.maPhien, otp: zns.otpGanNhat('+84912345678') }));
  const j2 = await r2.json();
  assert.equal(j2.ok, true);
  assert.equal(j2.hoSo.tenNnt, 'Công ty A');
});

test('/health cho biết đã nạp bao nhiêu hồ sơ', async () => {
  const { xuLy } = dungBoi();
  const j = await (await xuLy(new Request(`${GOC}/health`))).json();
  assert.equal(j.ok, true);
  assert.equal(j.soHoSo, 1);
});

test('thân yêu cầu hỏng trả 400 chứ không sập', async () => {
  const { xuLy } = dungBoi();
  const res = await xuLy(new Request(`${GOC}/tra-cuu/bat-dau`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{khong-phai-json',
  }));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).ok, false);
});

test('đường dẫn lạ trả 404, phương thức sai trên đường dẫn có thật trả 405', async () => {
  const { xuLy } = dungBoi();
  assert.equal((await xuLy(post('/khong-co-duong-dan-nay', {}))).status, 404);
  assert.equal((await xuLy(new Request(`${GOC}/favicon.ico`))).status, 404,
    'GET vào đường dẫn không tồn tại là 404, không phải 405');
  assert.equal((await xuLy(new Request(`${GOC}/tra-cuu/bat-dau`))).status, 405);
});

test('/widget phục vụ giao diện tra cứu cho iframe Mineflow', async () => {
  const kho = new KhoTrongBoNho();
  const xuLy = taoUngDung({
    dichVu: new DichVuTraCuu({ kho, zns: new CongZnsGiaLap(), khoaBiMat: 'k' }),
    kho,
    widgetHtml: '<!doctype html><p>xin chào',
  });
  const res = await xuLy(new Request(`${GOC}/widget`));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(await res.text(), /xin chào/);
});

test('lỗi nghiệp vụ trả HTTP 200, mã lỗi nằm trong thân', async () => {
  const { xuLy } = dungBoi();
  const res = await xuLy(post('/tra-cuu/bat-dau', { loaiNnt: 'DN', mst: '5400226755', sdt4so: '0000' }));
  assert.equal(res.status, 200, 'dùng mã HTTP để phân biệt sẽ giúp kẻ dò lọc kết quả nhanh hơn');
  const j = await res.json();
  assert.equal(j.ok, false);
  assert.equal(j.ma, 'khong-khop');
});
