#!/usr/bin/env node
/**
 * Đồng bộ dữ liệu người nộp thuế từ Google Sheet vào cơ sở dữ liệu.
 *
 *   TCS12_SA_KEY=/duong/dan/service-account.json \
 *   TCS12_SHEET_ID=<spreadsheetId> \
 *   TCS12_SHEET_RANGE='Sheet1!A1:Z10000' \
 *   TCS12_DB=/duong/dan/tcs12.db \
 *   node src/cli/sync.js [--bo-qua-chot-chan]
 *
 * Chạy theo lịch 15 phút một lần. Kết thúc bằng mã khác 0 nếu chốt chặn an toàn
 * chặn lại, để bộ lập lịch báo động thay vì âm thầm bỏ qua.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { layAccessToken } from '../sync/google-auth.js';
import { docLuoi } from '../sync/sheets.js';
import { dongBo } from '../sync/dong-bo.js';
import { baoCaoMarkdown } from '../sync/report.js';
import { KhoSqlite } from '../core/store-sqlite.js';

const duongDanKhoa = process.env.TCS12_SA_KEY;
const spreadsheetId = process.env.TCS12_SHEET_ID;
const range = process.env.TCS12_SHEET_RANGE ?? 'A1:Z20000';
const duongDanDb = process.env.TCS12_DB;
const boQuaChotChan = process.argv.includes('--bo-qua-chot-chan');

for (const [ten, gt] of [['TCS12_SA_KEY', duongDanKhoa], ['TCS12_SHEET_ID', spreadsheetId], ['TCS12_DB', duongDanDb]]) {
  if (!gt) { console.error(`Thiếu biến môi trường ${ten}.`); process.exit(2); }
}

const taiKhoan = JSON.parse(readFileSync(duongDanKhoa, 'utf8'));
const { accessToken } = await layAccessToken(taiKhoan);
const luoi = await docLuoi({ spreadsheetId, range, accessToken });
console.log(`Đọc được ${luoi.length} dòng lưới từ Sheet.`);

mkdirSync(dirname(duongDanDb), { recursive: true });
const kho = new KhoSqlite(duongDanDb);
const kq = dongBo({ luoi, kho, boQuaChotChan });

const duongDanBaoCao = process.env.TCS12_BAO_CAO;
if (duongDanBaoCao) {
  mkdirSync(dirname(duongDanBaoCao), { recursive: true });
  writeFileSync(duongDanBaoCao, baoCaoMarkdown(kq.baoCao), 'utf8');
  console.log(`Đã ghi báo cáo chất lượng dữ liệu: ${duongDanBaoCao}`);
}

if (!kq.daGhi) {
  console.error('DỪNG, KHÔNG GHI ĐÈ:');
  for (const c of kq.canhBao) console.error(`  - ${c}`);
  console.error('Kiểm tra lại Sheet. Nếu sụt giảm là đúng thực tế, chạy lại với --bo-qua-chot-chan.');
  kho.dong();
  process.exit(1);
}

for (const c of kq.canhBao) console.warn(`Cảnh báo: ${c}`);
console.log(`Đã nạp ${kq.soDaNap} hồ sơ, đánh dấu ngừng hiệu lực ${kq.soNgungHieuLuc}.`);
console.log(`  Tra cứu được (có số điện thoại): ${kq.baoCao.traCuuDuoc}`);
console.log(`  Còn lỗi phải sửa trên Sheet: ${kq.baoCao.soKhongHopLe}`);
const don = kho.don();
console.log(`Dọn: xóa ${don.phienDaXoa} phiên hết hạn, ${don.mocDaXoa} mốc hạn mức cũ.`);
kho.dong();
