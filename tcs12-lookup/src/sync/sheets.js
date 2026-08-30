/**
 * Đọc lưới ô từ Google Sheets API v4.
 *
 * Dùng valueRenderOption=FORMATTED_VALUE để nhận đúng thứ cán bộ nhìn thấy trên
 * Sheet, và dateTimeRenderOption=FORMATTED_STRING để ngày không biến thành số
 * sê-ri của bảng tính.
 */

const GOC = 'https://sheets.googleapis.com/v4/spreadsheets';

/**
 * @param {{spreadsheetId: string, range: string, accessToken: string}} tham
 * @param {{fetch?: typeof globalThis.fetch}} [tuyChon]
 * @returns {Promise<string[][]>} lưới ô, đã đệm cho các dòng ngắn
 */
export async function docLuoi({ spreadsheetId, range, accessToken }, { fetch: nap = globalThis.fetch } = {}) {
  const url = `${GOC}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`
    + '?valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING';

  const res = await nap(url, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!res.ok) {
    const than = await res.text();
    if (res.status === 403) {
      throw new Error(
        'Google từ chối đọc Sheet (403). Kiểm tra đã chia sẻ Sheet cho client_email '
        + `của tài khoản dịch vụ ở quyền Viewer chưa. Chi tiết: ${than}`,
      );
    }
    if (res.status === 404) {
      throw new Error(`Không tìm thấy Sheet hoặc dải ô (404): ${spreadsheetId} / ${range}`);
    }
    throw new Error(`Đọc Sheet thất bại (HTTP ${res.status}): ${than}`);
  }

  const j = await res.json();
  const luoi = j.values ?? [];
  // Sheets API cắt bỏ ô rỗng ở cuối dòng; đệm lại cho mọi dòng bằng nhau để
  // việc ánh xạ cột theo chỉ số không bị lệch.
  const rong = luoi.reduce((m, d) => Math.max(m, d.length), 0);
  return luoi.map((d) => {
    const o = d.map((c) => String(c ?? ''));
    while (o.length < rong) o.push('');
    return o;
  });
}
