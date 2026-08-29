/**
 * Tầng HTTP, viết bằng Request/Response chuẩn Web.
 *
 * Không phụ thuộc Node: chạy được trên Cloudflare Workers, Vercel, Deno, Bun,
 * và trên Node qua bộ chuyển ở server.js. Nơi đặt máy chủ chưa chốt (có thể
 * phải đặt trong nước), nên tầng này cố ý không khóa vào nền tảng nào.
 */

/**
 * CORS.
 *
 * Widget chạy trong iframe sandbox của Mineflow nên gửi `Origin: null` — đã
 * kiểm chứng bằng thực nghiệm. Không thể whitelist theo origin, và cũng không
 * dùng được cookie. Hệ quả:
 *   - phải mở `*`
 *   - mã phiên đi trong thân yêu cầu, KHÔNG đặt cookie
 *   - mọi kiểm soát lạm dụng phải nằm ở phía máy chủ (xem ratelimit.js)
 */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, x-thiet-bi',
  'access-control-max-age': '86400',
};

const KHONG_LUU = {
  'cache-control': 'no-store, private',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

export function json(duLieu, trangThai = 200) {
  return new Response(JSON.stringify(duLieu), {
    status: trangThai,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...KHONG_LUU },
  });
}

export function traLoiPreflight() {
  return new Response(null, { status: 204, headers: { ...CORS, ...KHONG_LUU } });
}

async function docThanJson(req) {
  try {
    const t = await req.text();
    return t ? JSON.parse(t) : {};
  } catch {
    return null;
  }
}

/**
 * @param {{dichVu: import('../core/tracuu.js').DichVuTraCuu, kho: object}} phuThuoc
 */
export function taoUngDung({ dichVu, kho, widgetHtml = null }) {
  /** @param {Request} req */
  return async function xuLy(req) {
    const url = new URL(req.url);
    const duongDan = url.pathname.replace(/\/+$/, '') || '/';

    if (req.method === 'OPTIONS') return traLoiPreflight();

    // Widget do backend phục vụ, không dán thẳng vào Mineflow: cập nhật giao diện
    // chỉ cần deploy lại backend, mini app không phải sửa. Trang Mineflow chỉ giữ
    // một đoạn nạp ngắn (xem src/widget/nap.html).
    if (duongDan === '/widget' && req.method === 'GET') {
      if (!widgetHtml) return json({ ok: false, thongBao: 'Chưa nạp widget.' }, 404);
      return new Response(widgetHtml, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=300',
          'x-content-type-options': 'nosniff',
        },
      });
    }

    if (duongDan === '/health' && req.method === 'GET') {
      return json({ ok: true, soHoSo: kho.nnt?.size ?? null, luc: new Date().toISOString() });
    }

    const DUONG_DAN_POST = ['/tra-cuu/bat-dau', '/tra-cuu/xac-thuc', '/tra-cuu/gui-lai'];
    if (!DUONG_DAN_POST.includes(duongDan)) {
      return json({ ok: false, thongBao: 'Không có đường dẫn này.' }, 404);
    }
    if (req.method !== 'POST') {
      return json({ ok: false, thongBao: 'Phương thức không được hỗ trợ.' }, 405);
    }

    const than = await docThanJson(req);
    if (than === null) {
      return json({ ok: false, thongBao: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
    }
    // Định danh thiết bị do widget sinh và giữ lại; chỉ dùng để đếm hạn mức.
    const thietBi = req.headers.get('x-thiet-bi') || than.thietBi || 'khong-ro';

    switch (duongDan) {
      case '/tra-cuu/bat-dau': {
        const kq = await dichVu.batDau({ ...than, thietBi });
        return json(kq, kq.ok ? 200 : 200); // luôn 200: mã lỗi nằm trong thân
      }
      case '/tra-cuu/xac-thuc': {
        const kq = await dichVu.xacThuc(than);
        return json(kq);
      }
      case '/tra-cuu/gui-lai': {
        const kq = await dichVu.guiLai(than);
        return json(kq);
      }
      default:
        return json({ ok: false, thongBao: 'Không có đường dẫn này.' }, 404);
    }
  };
}
