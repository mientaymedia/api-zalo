#!/usr/bin/env node
/**
 * Chạy chuẩn hóa trên một bản kết xuất của Google Sheet và sinh báo cáo.
 *
 *   node src/cli/normalize.js <file-vao> [thu-muc-ra]
 *
 * File vào chấp nhận:
 *   - .json  : { fileContent: "<bảng markdown>" } hoặc mảng lưới ô [[...]]
 *   - .md/.txt: bảng markdown thuần
 *
 * Kết xuất ra thư mục (mặc định ./out):
 *   ban-ghi.json  — bản ghi đã chuẩn hóa, dùng để nạp vào cơ sở dữ liệu
 *   bao-cao.md    — báo cáo chất lượng dữ liệu gửi đơn vị
 *
 * LƯU Ý: cả hai file đều chứa dữ liệu cá nhân. Thư mục out/ đã được gitignore,
 * đừng đưa lên repo hay gửi qua kênh không kiểm soát.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tachDongTuLuoi, luoiTuBangMarkdown } from '../sync/parse-sheet.js';
import { chuanHoaNnt } from '../normalize/taxpayer.js';
import { dungBaoCao, baoCaoMarkdown } from '../sync/report.js';

function docLuoi(duongDan) {
  const tho = readFileSync(duongDan, 'utf8');
  if (duongDan.endsWith('.json')) {
    const j = JSON.parse(tho);
    if (Array.isArray(j)) return j;
    if (typeof j.fileContent === 'string') return luoiTuBangMarkdown(j.fileContent);
    if (Array.isArray(j.values)) return j.values;
    throw new Error('JSON không nhận dạng được: cần mảng lưới, .values hoặc .fileContent');
  }
  return luoiTuBangMarkdown(tho);
}

const [, , fileVao, thuMucRa = 'out'] = process.argv;
if (!fileVao) {
  console.error('Thiếu tham số. Dùng: node src/cli/normalize.js <file-vao> [thu-muc-ra]');
  process.exit(1);
}

const luoi = docLuoi(fileVao);
const dong = tachDongTuLuoi(luoi);
const daChuanHoa = dong.map((d) => chuanHoaNnt(d.tho, { loaiNnt: d.loaiNnt, dongSo: d.dongSo }));
const baoCao = dungBaoCao(daChuanHoa);

mkdirSync(thuMucRa, { recursive: true });
writeFileSync(
  join(thuMucRa, 'ban-ghi.json'),
  JSON.stringify(daChuanHoa.map((r) => r.banGhi), null, 2),
  'utf8',
);
writeFileSync(join(thuMucRa, 'bao-cao.md'), baoCaoMarkdown(baoCao), 'utf8');

console.log(`Đọc ${luoi.length} dòng lưới, nhận ra ${dong.length} dòng người nộp thuế.`);
console.log(`  Doanh nghiệp: ${baoCao.theoLoai.DN ?? 0}   Hộ kinh doanh: ${baoCao.theoLoai.HKD ?? 0}`);
console.log(`  Đủ điều kiện nạp: ${baoCao.soHopLe}   Còn lỗi: ${baoCao.soKhongHopLe}`);
console.log(`  Tra cứu được (có SĐT): ${baoCao.traCuuDuoc}`);
console.log(`Đã ghi ${thuMucRa}/ban-ghi.json và ${thuMucRa}/bao-cao.md`);
