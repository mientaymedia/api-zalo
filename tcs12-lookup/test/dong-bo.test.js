import test from 'node:test';
import assert from 'node:assert/strict';

import { KhoSqlite } from '../src/core/store-sqlite.js';
import { dongBo, NGUONG_SUT_GIAM } from '../src/sync/dong-bo.js';
import { layAccessToken } from '../src/sync/google-auth.js';
import { docLuoi } from '../src/sync/sheets.js';

const TIEU_DE = [
  'STT', 'Người nộp thuế', 'Tên NNT', 'Mã ngành nghề KD chính', 'Tên ngành nghề KD chính',
  'ĐCTS Số nhà/Đường phố', 'ĐCTS Tên Phường/Xã', 'Ngành nghề kinh doanh chính',
  'Trạng thái ĐKT tổ chức', 'Tên trạng thái ĐKT tổ chức', 'Số điện thoại',
];

// Mã số thuế tổ chức công khai, hợp lệ theo số kiểm tra.
const MST = ['5400226755', '5400211981', '5400205829', '5400205836', '5400188027'];

function luoiDn(soDong, batDau = 0) {
  const d = [
    ['', '', '', '', 'DANH SÁCH DOANH NGHIỆP TỔ CHỨC', '', '', '', '', '', ''],
    TIEU_DE,
  ];
  for (let i = 0; i < soDong; i++) {
    const k = batDau + i;
    d.push([
      String(k + 1), MST[k % MST.length], `Đơn vị ${k}`, 'M7110', 'Kiến trúc',
      'Tổ 20', 'Phường Hòa Bình', 'XD', '00', 'Đang hoạt động', `09123456${String(k % 100).padStart(2, '0')}`,
    ]);
  }
  return d;
}

test('đồng bộ nạp được dữ liệu vào kho SQLite', async () => {
  const kho = new KhoSqlite(':memory:');
  const kq = dongBo({ luoi: luoiDn(5), kho });
  assert.equal(kq.daGhi, true);
  assert.equal(kq.soDaNap, 5);
  assert.equal(kq.baoCao.traCuuDuoc, 5, 'có cột số điện thoại nên tra cứu được');
  assert.ok(await kho.timNnt('DN', MST[0]));
  kho.dong();
});

test('chốt chặn: sụt giảm bất thường thì DỪNG, không ghi đè', () => {
  const kho = new KhoSqlite(':memory:');
  dongBo({ luoi: luoiDn(5), kho });
  const truoc = kho.soHoSo;

  // Mô phỏng cán bộ lỡ lọc mất dữ liệu: Sheet chỉ còn 1 dòng
  const kq = dongBo({ luoi: luoiDn(1), kho });
  assert.equal(kq.daGhi, false);
  assert.equal(kq.lyDoDung, 'sut-giam-bat-thuong');
  assert.match(kq.canhBao[0], /Sụt quá/);
  assert.equal(kho.soHoSo, truoc, 'kho phải giữ nguyên');
  kho.dong();
});

test('chốt chặn bỏ qua được khi sụt giảm là đúng thực tế', () => {
  const kho = new KhoSqlite(':memory:');
  dongBo({ luoi: luoiDn(5), kho });
  const kq = dongBo({ luoi: luoiDn(1), kho, boQuaChotChan: true });
  assert.equal(kq.daGhi, true);
  assert.ok(kq.canhBao.length, 'vẫn phải cảnh báo dù đã cho phép ghi');
  kho.dong();
});

test('chốt chặn không cản lần nạp đầu tiên', () => {
  const kho = new KhoSqlite(':memory:');
  const kq = dongBo({ luoi: luoiDn(1), kho });
  assert.equal(kq.daGhi, true);
  kho.dong();
});

test('sụt giảm nhỏ hơn ngưỡng thì vẫn ghi bình thường', () => {
  const kho = new KhoSqlite(':memory:');
  dongBo({ luoi: luoiDn(5), kho });
  // 5 -> 5 dòng, không sụt
  const kq = dongBo({ luoi: luoiDn(5), kho });
  assert.equal(kq.daGhi, true);
  assert.deepEqual(kq.canhBao, []);
  assert.ok(NGUONG_SUT_GIAM > 0 && NGUONG_SUT_GIAM < 1);
  kho.dong();
});

test('khối vắng mặt hoàn toàn không bị quét sạch', async () => {
  const kho = new KhoSqlite(':memory:');
  // nạp một hộ kinh doanh
  kho.napNnt([{ loaiNnt: 'HKD', mst: '5400211981', tenNnt: 'Bà B', sdtE164: '+84912345678', sdtBonSoCuoi: '5678', hopLe: true }]);
  // lần đồng bộ sau chỉ có khối doanh nghiệp
  dongBo({ luoi: luoiDn(5), kho, boQuaChotChan: true });
  assert.ok(await kho.timNnt('HKD', '5400211981'), 'hộ kinh doanh phải còn nguyên');
  kho.dong();
});

test('layAccessToken ký JWT đúng chuẩn RS256 và xác minh lại được', async () => {
  const cap = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify'],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', cap.privateKey));
  const pem = '-----BEGIN PRIVATE KEY-----\n'
    + btoa(String.fromCharCode(...pkcs8)).match(/.{1,64}/g).join('\n')
    + '\n-----END PRIVATE KEY-----\n';

  let daGui = null;
  const napGia = async (url, opt) => {
    daGui = { url, than: new URLSearchParams(opt.body) };
    return new Response(JSON.stringify({ access_token: 'tok-abc', expires_in: 3600 }), {
      headers: { 'content-type': 'application/json' },
    });
  };

  const kq = await layAccessToken(
    { client_email: 'sa@du-an.iam.gserviceaccount.com', private_key: pem },
    { fetch: napGia, dongHo: () => 1_800_000_000_000 },
  );
  assert.equal(kq.accessToken, 'tok-abc');
  assert.equal(daGui.url, 'https://oauth2.googleapis.com/token');
  assert.equal(daGui.than.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');

  const [h, c, s] = daGui.than.get('assertion').split('.');
  const doc = (x) => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/')));
  assert.deepEqual(doc(h), { alg: 'RS256', typ: 'JWT' });
  const claims = doc(c);
  assert.equal(claims.iss, 'sa@du-an.iam.gserviceaccount.com');
  assert.equal(claims.aud, 'https://oauth2.googleapis.com/token');
  assert.match(claims.scope, /spreadsheets\.readonly$/, 'chỉ xin quyền chỉ đọc');
  assert.equal(claims.exp - claims.iat, 3600);

  const chuKy = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
  const hopLe = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', cap.publicKey, chuKy, new TextEncoder().encode(`${h}.${c}`),
  );
  assert.equal(hopLe, true, 'chữ ký phải xác minh được bằng khóa công khai tương ứng');
});

test('docLuoi đệm các dòng ngắn cho bằng nhau', async () => {
  const napGia = async () => new Response(
    JSON.stringify({ values: [['a', 'b', 'c'], ['d'], []] }),
    { headers: { 'content-type': 'application/json' } },
  );
  const luoi = await docLuoi({ spreadsheetId: 'x', range: 'A1:C3', accessToken: 't' }, { fetch: napGia });
  assert.deepEqual(luoi, [['a', 'b', 'c'], ['d', '', ''], ['', '', '']]);
});

test('docLuoi báo lỗi 403 kèm cách khắc phục', async () => {
  const napGia = async () => new Response('forbidden', { status: 403 });
  await assert.rejects(
    () => docLuoi({ spreadsheetId: 'x', range: 'A1', accessToken: 't' }, { fetch: napGia }),
    /chia sẻ Sheet cho client_email/,
  );
});
