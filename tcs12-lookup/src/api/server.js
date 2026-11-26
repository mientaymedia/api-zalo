#!/usr/bin/env node
/**
 * Chạy API tại máy để phát triển và kiểm thử.
 *
 *   TCS12_KHOA_BI_MAT=... node src/api/server.js [cong] [file-ban-ghi.json]
 *
 * Dùng cổng ZNS giả lập: mã OTP in ra màn hình thay vì gửi tin thật.
 * KHÔNG dùng bản này cho môi trường thật.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { KhoTrongBoNho } from '../core/store.js';
import { CongZnsGiaLap } from '../core/zns.js';
import { DichVuTraCuu } from '../core/tracuu.js';
import { taoUngDung } from './http.js';

const cong = Number(process.argv[2] ?? 8787);
const fileBanGhi = process.argv[3];
const khoaBiMat = process.env.TCS12_KHOA_BI_MAT;

if (!khoaBiMat) {
  console.error('Thiếu biến môi trường TCS12_KHOA_BI_MAT.');
  process.exit(1);
}

const kho = new KhoTrongBoNho();
if (fileBanGhi) {
  const n = kho.napNnt(JSON.parse(readFileSync(fileBanGhi, 'utf8')));
  console.log(`Đã nạp ${n} hồ sơ từ ${fileBanGhi}`);
}

const thuMuc = dirname(fileURLToPath(import.meta.url));
const widgetHtml = readFileSync(join(thuMuc, '../widget/tra-cuu.html'), 'utf8');

const zns = new CongZnsGiaLap({ nhatKyRa: (d) => console.log(d) });
const xuLy = taoUngDung({ dichVu: new DichVuTraCuu({ kho, zns, khoaBiMat }), kho, widgetHtml });

createServer(async (yc, tl) => {
  const url = `http://${yc.headers.host ?? 'localhost'}${yc.url}`;
  const doan = [];
  for await (const c of yc) doan.push(c);
  const req = new Request(url, {
    method: yc.method,
    headers: yc.headers,
    body: ['GET', 'HEAD'].includes(yc.method) ? undefined : Buffer.concat(doan),
  });

  const res = await xuLy(req);
  tl.writeHead(res.status, Object.fromEntries(res.headers));
  tl.end(Buffer.from(await res.arrayBuffer()));
}).listen(cong, () => {
  console.log(`API tra cứu chạy tại http://localhost:${cong}`);
  console.log('  POST /tra-cuu/bat-dau   { loaiNnt, mst, sdt4so }');
  console.log('  POST /tra-cuu/xac-thuc  { maPhien, otp }');
  console.log('  POST /tra-cuu/gui-lai   { maPhien }');
  console.log('  GET  /widget            giao diện tra cứu');
  console.log('  GET  /health');
});
