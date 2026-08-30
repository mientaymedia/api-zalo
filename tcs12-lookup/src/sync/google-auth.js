/**
 * Lấy access token của Google bằng tài khoản dịch vụ (service account).
 *
 * Tự ký JWT bằng WebCrypto thay vì kéo thư viện googleapis: chỉ cần đúng một
 * luồng RS256, và giữ được tính chạy-mọi-nền-tảng của phần còn lại (Workers,
 * Deno, Bun, Node đều có WebCrypto).
 *
 * Tài khoản dịch vụ chỉ cần quyền CHỈ ĐỌC trên Sheet. Chia sẻ Sheet cho địa chỉ
 * client_email của nó ở quyền Viewer — đừng dùng tài khoản cá nhân của cán bộ.
 */

const DIEM_TOKEN = 'https://oauth2.googleapis.com/token';
const PHAM_VI = 'https://www.googleapis.com/auth/spreadsheets.readonly';

function b64url(buf) {
  const s = typeof buf === 'string' ? buf : String.fromCharCode(...new Uint8Array(buf));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** PEM PKCS#8 -> ArrayBuffer DER. */
function pemSangDer(pem) {
  const than = String(pem)
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const tho = atob(than);
  const b = new Uint8Array(tho.length);
  for (let i = 0; i < tho.length; i++) b[i] = tho.charCodeAt(i);
  return b.buffer;
}

/**
 * @param {{client_email: string, private_key: string}} taiKhoan - nội dung JSON khóa tài khoản dịch vụ
 * @param {{fetch?: typeof globalThis.fetch, dongHo?: () => number}} [tuyChon]
 * @returns {Promise<{accessToken: string, hetHanLuc: number}>}
 */
export async function layAccessToken(taiKhoan, { fetch: nap = globalThis.fetch, dongHo = () => Date.now() } = {}) {
  if (!taiKhoan?.client_email || !taiKhoan?.private_key) {
    throw new Error('Thiếu client_email hoặc private_key trong khóa tài khoản dịch vụ');
  }

  const giay = Math.floor(dongHo() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: taiKhoan.client_email,
    scope: PHAM_VI,
    aud: DIEM_TOKEN,
    iat: giay,
    exp: giay + 3600,
  }));

  const khoa = await crypto.subtle.importKey(
    'pkcs8',
    pemSangDer(taiKhoan.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const chuKy = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5', khoa, new TextEncoder().encode(`${header}.${claims}`),
  );
  const jwt = `${header}.${claims}.${b64url(chuKy)}`;

  const res = await nap(DIEM_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }).toString(),
  });

  if (!res.ok) {
    throw new Error(`Không lấy được access token của Google (HTTP ${res.status}): ${await res.text()}`);
  }
  const j = await res.json();
  return { accessToken: j.access_token, hetHanLuc: dongHo() + (j.expires_in ?? 3600) * 1000 };
}
