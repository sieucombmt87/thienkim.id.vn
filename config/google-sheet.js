/**
 * Google Sheet + backend config
 * Điểm gọi login/user qua Apps Script web app.
 */

// Dùng URL /exec của dự án đăng nhập. Khi thử, cấu hình riêng trong config/local.js.
const TK_GOOGLE_SHEET_API_DEV = 'https://script.google.com/macros/s/AKfycbwevK4LQgr8jLASGHTSt7g89No4qNSxM_c-lodATS4/dev';
const TK_GOOGLE_SHEET_API_EXEC = 'https://script.google.com/macros/s/AKfycbwuDjQMAu_BvE-KrgZTccodGDGohrpeCPtsJIQR5mLLft6XyFeskh7M1yv0pyP6qu3zUQ/exec';

function tkResolveApiUrl_() {
  // 1. Ưu tiên config cục bộ (config/local.js — gitignored)
  if (typeof window !== 'undefined' && window.TK_LOCAL_CONFIG && window.TK_LOCAL_CONFIG.TK_GOOGLE_SHEET_API_EXEC) {
    const localUrl = String(window.TK_LOCAL_CONFIG.TK_GOOGLE_SHEET_API_EXEC).trim();
    if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(localUrl)) return localUrl;
    return '';
  }
  // 2. Hằng số TK_GOOGLE_SHEET_API_EXEC trong file này
  if (TK_GOOGLE_SHEET_API_EXEC) return TK_GOOGLE_SHEET_API_EXEC;
  // 3. Fallback dev (chỉ chủ script truy cập được — dùng để smoke test)
  return TK_GOOGLE_SHEET_API_DEV;
}

const TK_GOOGLE_SHEET_API = tkResolveApiUrl_();

if (typeof window !== 'undefined') {
  window.TK_GOOGLE_SHEET_API = TK_GOOGLE_SHEET_API;
  window.TK_GOOGLE_SHEET_API_EXEC = TK_GOOGLE_SHEET_API_EXEC;
  window.TK_GOOGLE_SHEET_API_DEV = TK_GOOGLE_SHEET_API_DEV;
}

// Dedicated VIP library service. No other sign-in flow sends credentials here.
const TK_MEDIA_API = 'https://script.google.com/macros/s/AKfycbwp2bx8Fx-JyELv4b_yxsMJoU0WiGBnPohJjsxp1AECt-SAMhylbc-R5gAjDpHhSDYO0A/exec';
async function tkMediaRequest(body) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(TK_MEDIA_API)) return {ok:false,code:"setup"};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), body.action==="refresh"?330000:35000);
  try {
    const res = await fetch(TK_MEDIA_API, {
      method:"POST", credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer",
      headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(body),
      signal:controller.signal
    });
    if (res.ok) return await res.json();
  } catch (_) {
    // Reconnect when the library becomes visible again.
  } finally { clearTimeout(timer); }
  return {ok:false,code:"network"};
}

async function tkLoginWithSheet(username, password) {
  if (!TK_GOOGLE_SHEET_API) return { ok: false, error: 'Kiểm tra URL /exec trong config/local.js.' };
  const ping = await fetchWithSheetPost(TK_GOOGLE_SHEET_API, { action: 'ping' });
  const legacy = ping.version === '0.0.8' && TK_GOOGLE_SHEET_API === TK_GOOGLE_SHEET_API_EXEC;
  if (!ping.ok || (!legacy && ping.version !== 'vip-1.0')) {
    return { ok: false, error: 'Cần backend vip-1.0. Kiểm tra URL /exec và quyền truy cập bản triển khai.' };
  }
  const result = await fetchWithSheetPost(TK_GOOGLE_SHEET_API, { action: 'login', username, password });
  if (!result.ok) return result;
  if (legacy) {
    // API cũ chỉ xác thực danh tính, không cấp token cho Admin hay VIP Data.
    const { username, full_name, role, department, status, permissions } = result.user || {};
    if (!username || String(status).toLowerCase() !== "active") {
      return { ok: false, error: "Tài khoản chưa hoạt động." };
    }
    const user = { username, full_name, role, department, status };
    for (const key of ["vip_access", "family_access", "ai_prompt", "create_video", "ai_video", "image_prompt", "qr_code", "kiem_quy", "tinh_tra_gop", "app_order"]) {
      user[key] = result.user[key] ?? permissions?.[key];
    }
    return { ok: true, user };
  }
  if (!result.user?.capabilities || !/^[a-f0-9]{64}$/.test(result.token)) {
    return { ok: false, error: 'Backend chưa cấp phiên đăng nhập hợp lệ.' };
  }
  return result;
}

const apiLogin = tkLoginWithSheet;
window.apiLogin = apiLogin;

async function fetchWithSheetPost(url, body) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    if (!res.ok) return { ok: false, error: 'Lỗi dịch vụ HTTP ' + res.status };
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (_) {
      return { ok: false, error: 'Kiểm tra quyền truy cập ứng dụng web Apps Script.' };
    }
  } catch (e) {
    return { ok: false, error: 'Lỗi mạng :: ' + (e && e.message ? e.message : e) };
  }
}

async function apiSession(token, action = "session") {
  return fetchWithSheetPost(TK_GOOGLE_SHEET_API, { action, token });
}
async function apiVipRequest(token, action, fields = {}) {
  return fetchWithSheetPost(TK_GOOGLE_SHEET_API, { ...fields, action, token });
}
