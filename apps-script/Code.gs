/**
 * VIP 1.0 - Google Sheet Login API
 * Đọc đúng schema file Users_ThienKim.id.vn.xlsx.
 *
 * Sheet chính: "Users_Permissions" - bảng user gộp luôn permission.
 *  Cột chuẩn:
 *    user_id, username, password, full_name, role, department, status,
 *    family_access, vip_access, vault_access, create_video, ai_prompt,
 *    app_order, mood_tracking, created_at, last_login, notes, email, phone
 *
 * Sheet phụ:
 *   - "App_Permissions"  : danh sách app + gate VIP
 *   - "Role_Matrix"      : ma trận quyền theo role
 *   - "khaibaothidua"    : danh sách khai báo thi đua
 *   - "Login_Audit"      : log login (auto tạo)
 *   - "api_status"       : log trạng thái API (auto tạo)
 *
 * Changelog:
 *   v0.0.6 → normalizeUsername_ thêm '0' đầu cho SĐT VN bị cắt số 0.
 *   v0.0.7 → status guard dùng keyword lock/inactive/... thay vì so sánh cứng;
 *            clean_() strip \r \n \t.
 *   v0.0.8 → Ưu tiên sheet "Users_Permissions" (đúng schema file mới);
 *            fallback về SHEET_GID nếu không tìm thấy.
 *            Đọc permission thẳng từ row user (gộp sẵn trong bảng),
 *            đồng thời vẫn hỗ trợ nối sang sheet "user_permissions" cũ.
 *            Thêm action: 'app_permissions', 'login_audit'.
 *            Thêm audit log tự động vào sheet "Login_Audit".
 *            Cho phép login khi status = "Active" (đúng schema file Excel).
 */

const SPREADSHEET_ID = '11vvybEWeClcJFCZIchZ12MsClXDPJ-39iRNQtWGpRDs';
function accountSheetId_() {
  return PropertiesService.getScriptProperties().getProperty('TK_ACCOUNT_SHEET_ID') || SPREADSHEET_ID;
}
const SHEET_GID = 1334014683;
const USER_SHEET_NAME = 'Users_Permissions';
const PERM_SHEET_NAME = 'user_permissions';
const APP_SHEET_NAME = 'App_Permissions';
const AUDIT_SHEET_NAME = 'Login_Audit';
const DEFAULT_PAGE_SIZE = 200;
const MAX_PAGE_SIZE = 500;

function doGet(e) {
  return handleRequest_(e);
}

function doPost(e) {
  return handleRequest_(e);
}

function handleRequest_(e) {
  try {
    const params = parseParams_(e);
    const action = String(params.action || '').toLowerCase().trim();

    if (!action) {
      return json_({ ok: false, error: 'Thiếu action.' });
    }

    if (action === 'ping') {
      return json_({ ok: true, message: 'TK API OK', version: 'vip-1.0', time: new Date().toISOString() });
    }

    if (!e || !e.postData) {
      return json_({ ok: false, error: 'Yêu cầu POST.' });
    }
    if (['skin_get','skin_set','wall_list','wall_image','wall_add'].includes(action)) return json_(personalRequest_(action,params));
    if (['tool_catalog','tool_save','tool_ai','tool_stats','tool_open','tool_notes'].includes(action)) return toolRequest_(action, params);
    if (['ops_list','ops_save','ops_open'].includes(action)) return json_(vanHanh10341_(action, params));
    if (action === 'login') return login_(params);
    if (action === 'logout') {
      if (validSessionToken_(params.token)) sessionCache_().remove('auth:' + params.token);
      return json_({ ok: true });
    }
    if (action === 'session') {
      const user = sessionUser_(params.token);
      return user
        ? json_({ ok: true, user })
        : json_({ ok: false, error: 'Phiên đăng nhập đã hết hạn.' });
    }
    if (action === 'vip_list' || action === 'vip_download') return vipRequest_(action, params);
    if (['get_users', 'set_user_permissions', 'app_permissions', 'login_audit'].includes(action)) {
      return json_({ ok: false, error: 'API quản trị đang tạm khóa.' });
    }

    return json_({ ok: false, error: 'Action không hợp lệ.' });
  } catch (err) {
    return json_({
      ok: false,
      error: 'Dịch vụ đang gặp lỗi. Vui lòng thử lại.'
    });
  }
}

function parseParams_(e) {
  const params = {};
  if (e && e.parameter) {
    Object.keys(e.parameter).forEach(k => { params[k] = e.parameter[k]; });
  }
  if (e && e.postData && e.postData.contents) {
    const raw = e.postData.contents;
    try {
      const body = JSON.parse(raw);
      if (body && typeof body === 'object') {
        Object.keys(body).forEach(k => { params[k] = body[k]; });
      }
    } catch (err) {
      try {
        const body = JSON.parse(raw.replace(/&/g, '&').replace(/"/g, '\"'));
        if (body && typeof body === 'object') {
          Object.keys(body).forEach(k => { params[k] = body[k]; });
        }
      } catch (err2) { /* fallback */ }
    }
  }
  return params;
}

function login_(params) {
  const username = clean_(params.username);
  const password = typeof params.password === 'string' ? params.password : '';
  if (!username || !password) {
    return json_({ ok: false, error: 'Thiếu username hoặc password.' });
  }

  const targetUsername = normalizeUsername_(username).toLowerCase();
  if (!targetUsername) return json_({ ok: false, error: 'Tên tài khoản không hợp lệ.' });
  const targetPassword = password;

  let ss;
  try {
    ss = SpreadsheetApp.openById(accountSheetId_());
  } catch (err) {
    return json_({ ok: false, error: 'Không mở được Google Sheet. Kiểm tra quyền truy cập.' });
  }

  const sheet = getUserSheet_(ss);
  if (!sheet) {
    return json_({ ok: false, error: 'Không tìm thấy sheet user (Users_Permissions).' });
  }
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return json_({ ok: false, error: 'Sheet chưa có dữ liệu user.' });
  }

  const lastCol = sheet.getLastColumn();
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(h => clean_(h).toLowerCase());

  const idx = {
    user_id: headers.indexOf('user_id'),
    username: headers.indexOf('username'),
    password: headers.indexOf('password'),
    role: headers.indexOf('role'),
    department: headers.indexOf('department'),
    full_name: headers.indexOf('full_name'),
    status: headers.indexOf('status'),
    family_access: headers.indexOf('family_access'),
    vip_access: headers.indexOf('vip_access'),
    vault_access: headers.indexOf('vault_access'),
    create_video: headers.indexOf('create_video'),
    ai_prompt: headers.indexOf('ai_prompt'),
    app_order: headers.indexOf('app_order'),
    mood_tracking: headers.indexOf('mood_tracking'),
    email: headers.indexOf('email'),
    phone: headers.indexOf('phone')
  };

  if (idx.username < 0 || idx.password < 0 || idx.role < 0) {
    logAudit_(ss, username, 'FAIL', 'Thiếu cột bắt buộc trong sheet user');
    return json_({
      ok: false,
      error: 'Sheet thiếu cột bắt buộc: username, password, role.'
    });
  }

  let matchedUser = null;
  let failReason = 'Không tìm thấy user hoặc sai mật khẩu.';

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const rowUsername = clean_(row[idx.username]);
    if (!rowUsername) continue;
    const rowPassword = String(row[idx.password] ?? '');
    const rowUsernameNorm = normalizeUsername_(rowUsername).toLowerCase();

    if (rowUsernameNorm === targetUsername && rowPassword === targetPassword) {
      const statusRaw = idx.status >= 0 ? clean_(row[idx.status]) : 'Active';
      const status = statusRaw.toLowerCase();
      if (!isActiveAccount_(status)) {
        logAudit_(ss, rowUsername, 'LOCKED', 'Tài khoản bị khóa theo status=' + statusRaw);
        return json_({ ok: false, error: 'Tài khoản đang bị khóa hoặc chưa active.' });
      }

      matchedUser = {
        user_id: idx.user_id >= 0 ? row[idx.user_id] : '',
        username: rowUsername,
        full_name: idx.full_name >= 0 ? clean_(row[idx.full_name]) : rowUsername,
        role: clean_(row[idx.role]) || 'TVBH',
        department: idx.department >= 0 ? clean_(row[idx.department]) : '',
        status: 'active',
        email: idx.email >= 0 ? clean_(row[idx.email]) : '',
        phone: idx.phone >= 0 ? clean_(row[idx.phone]) : '',
        source: 'google_sheet'
      };

      const permInline = {
        family_access: idx.family_access >= 0 ? clean_(row[idx.family_access]) : '',
        vip_access: idx.vip_access >= 0 ? clean_(row[idx.vip_access]) : '',
        vault_access: idx.vault_access >= 0 ? clean_(row[idx.vault_access]) : '',
        create_video: idx.create_video >= 0 ? clean_(row[idx.create_video]) : '',
        ai_prompt: idx.ai_prompt >= 0 ? clean_(row[idx.ai_prompt]) : '',
        app_order: idx.app_order >= 0 ? clean_(row[idx.app_order]) : '[]',
        mood_tracking: idx.mood_tracking >= 0 ? clean_(row[idx.mood_tracking]) : ''
      };
      matchedUser.permissions = permInline;
      break;
    } else if (rowUsernameNorm === targetUsername) {
      failReason = 'Sai mật khẩu cho user ' + rowUsername + '.';
    }
  }

  if (!matchedUser) {
    logAudit_(ss, username, 'FAIL', failReason);
    return json_({ ok: false, error: 'Thông tin đăng nhập không hợp lệ.' });
  }

  // Nếu sheet Users_Permissions để trống các cột permission,
  // nối sang sheet "user_permissions" cũ (giữ tương thích ngược).
  const hasAnyInlinePerm = Object.values(matchedUser.permissions).some(v => v && v !== '[]');
  if (!hasAnyInlinePerm) {
    const legacy = readLegacyPermission_(ss, matchedUser.username);
    if (legacy) {
      for (const key of Object.keys(matchedUser.permissions)) {
        if (legacy[key] !== undefined) matchedUser.permissions[key] = legacy[key];
      }
    }
  }

  // Thông tin vault/Admin đặc biệt cho SĐT 0947924444
  const specialVault = normalizeUsername_(matchedUser.username);
  if (specialVault === '0947924444') {
    matchedUser.permissions.vault_access = 'Y';
    matchedUser.special = 'vault_admin';
  }

  const currentUser = sessionAccountFromRows_(values, targetUsername);
  if (!currentUser) return json_({ ok: false, error: 'Tài khoản chưa được kích hoạt hoặc bị trùng.' });

  // Leave the source directory untouched during a pilot.
  if (PropertiesService.getScriptProperties().getProperty('TK_ACCOUNT_READ_ONLY') !== 'true') try {
    const userRowIdx = values.findIndex((row, i) => i > 0 && normalizeUsername_(clean_(row[idx.username])).toLowerCase() === targetUsername);
    if (userRowIdx > 0) {
      const tsCol = headers.indexOf('last_login');
      if (tsCol >= 0) {
        sheet.getRange(userRowIdx + 1, tsCol + 1).setValue(new Date());
      }
    }
  } catch (e) { /* best-effort */ }

  logAudit_(ss, matchedUser.username, 'OK', 'role=' + matchedUser.role);
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  sessionCache_().put('auth:' + token, targetUsername, 3600);
  return json_({ ok: true, token, user: { ...matchedUser, ...currentUser } });
}

function getUsers_(params) {
  const requester = clean_(params.requester_username);
  if (!requester) return json_({ ok: false, error: 'Thiếu requester_username.' });

  const ss = SpreadsheetApp.openById(accountSheetId_());
  const userSheet = getUserSheet_(ss);
  if (!userSheet) return json_({ ok: false, error: 'Không tìm thấy sheet user.' });

  const lastCol = Math.min(userSheet.getLastColumn(), 25);
  const values = userSheet.getRange(1, 1, userSheet.getLastRow(), lastCol).getValues();
  const headers = (values[0] || []).map(h => clean_(h).toLowerCase());

  const users = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const username = normalizeUsername_(clean_(row[headers.indexOf('username')]));
    if (!username) continue;
    const obj = { username };
    headers.forEach((h, j) => {
      if (!h) return;
      if (h === 'password' || h === 'pass' || h === 'pwd') return;
      obj[h] = clean_(row[j]);
    });
    users.push(obj);
  }
  return json_({ ok: true, users });
}

function setUserPermissions_(params) {
  const requester = clean_(params.requester_username);
  const targetUsername = clean_(params.username);
  if (!requester || !targetUsername) return json_({ ok: false, error: 'Thiếu requester_username hoặc username.' });

  const ss = SpreadsheetApp.openById(accountSheetId_());
  const sheet = getUserSheet_(ss);
  if (!sheet) return json_({ ok: false, error: 'Không tìm thấy sheet user.' });

  const values = sheet.getRange(1, 1, sheet.getLastRow(), Math.min(sheet.getLastColumn(), 25)).getValues();
  const headers = values[0].map(h => clean_(h).toLowerCase());
  const cols = ['vip_access','create_video','ai_prompt','family_access','vault_access','app_order','mood_tracking'];
  const colIdx = {};
  cols.forEach(c => { colIdx[c] = headers.indexOf(c); });

  let rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    if (normalizeUsername_(clean_(values[i][headers.indexOf('username')])).toLowerCase() === targetUsername.toLowerCase()) {
      rowIndex = i + 1;
      break;
    }
  }
  if (rowIndex < 0) return json_({ ok: false, error: 'Không tìm thấy user ' + targetUsername });

  cols.forEach(c => {
    const j = colIdx[c];
    if (j >= 0 && params[c] !== undefined) {
      sheet.getRange(rowIndex, j + 1).setValue(clean_(params[c]));
    }
  });

  return json_({ ok: true, message: 'Đã cập nhật quyền user ' + targetUsername });
}

function getAppPermissions_(params) {
  const ss = SpreadsheetApp.openById(accountSheetId_());
  const sh = ss.getSheetByName(APP_SHEET_NAME);
  if (!sh) return json_({ ok: true, apps: [] });
  const values = sh.getDataRange().getValues();
  const headers = (values[0] || []).map(h => clean_(h).toLowerCase());
  const apps = values.slice(1)
    .filter(r => r.some(c => c !== '' && c !== null))
    .map(r => {
      const obj = {};
      headers.forEach((h, i) => { if (h) obj[h] = clean_(r[i]); });
      return obj;
    });
  return json_({ ok: true, apps });
}

function getLoginAudit_(params) {
  const limit = Math.max(1, Math.min(parseInt(params.limit, 10) || 50, 500));
  const ss = SpreadsheetApp.openById(accountSheetId_());
  const sh = ss.getSheetByName(AUDIT_SHEET_NAME);
  if (!sh) return json_({ ok: true, rows: [] });
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return json_({ ok: true, rows: [] });
  const headers = values[0].map(h => clean_(h).toLowerCase());
  const rows = values.slice(-limit).reverse().map(r => {
    const o = {};
    headers.forEach((h, i) => { if (h) o[h] = clean_(r[i]); });
    return o;
  });
  return json_({ ok: true, rows });
}

function readLegacyPermission_(ss, username) {
  const permSheet = ss.getSheetByName(PERM_SHEET_NAME);
  if (!permSheet) return null;
  const values = permSheet.getDataRange().getValues();
  if (values.length < 2) return null;
  const headers = values[0].map(h => clean_(h).toLowerCase());
  for (let i = 1; i < values.length; i++) {
    if (normalizeUsername_(clean_(values[i][0])).toLowerCase() === String(username).toLowerCase()) {
      const obj = {};
      headers.forEach((h, idx) => { if (h) obj[h] = clean_(values[i][idx]); });
      return obj;
    }
  }
  return null;
}

function logAudit_(ss, username, status, detail) {
  if (PropertiesService.getScriptProperties().getProperty('TK_ACCOUNT_READ_ONLY') === 'true') return;
  try {
    const sh = ensureSheet_(ss, AUDIT_SHEET_NAME, ['timestamp','username','status','detail']);
    sh.appendRow([new Date(), String(username).replace(/^=/, "'="), status, detail || '']);
  } catch (e) { /* never throw from audit */ }
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(headers);
  return sh;
}

function getUserSheet_(ss) {
  const preferred = ss.getSheetByName(USER_SHEET_NAME);
  if (preferred) return preferred;
  const sheets = ss.getSheets();
  for (const sh of sheets) {
    if (sh.getSheetId() === SHEET_GID) return sh;
  }
  return null;
}

function clean_(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeUsername_(value) {
  const s = String(value || '').trim();
  if (/^[35789]\d{8}$/.test(s)) return '0' + s;
  return s;
}

function json_(obj) {
  const json = JSON.stringify(obj);
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function sessionCache_() {
  return CacheService.getScriptCache();
}

function validSessionToken_(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}

function sessionUser_(token) {
  if (!validSessionToken_(token)) return null;
  const username = sessionCache_().get('auth:' + token);
  return username ? accountForSession_(username) : null;
}

function isActiveAccount_(status) {
  return ['active', 'hoạt động'].includes(clean_(status).toLowerCase());
}

function accountForSession_(username) {
  const sheet = getUserSheet_(SpreadsheetApp.openById(accountSheetId_()));
  if (!sheet) return null;

  return sessionAccountFromRows_(sheet.getDataRange().getValues(), username);
}

function sessionAccountFromRows_([header, ...rows], username) {
  if (!header || !username) return null;
  const columns = header.map(value => clean_(value).toLowerCase());
  const usernameColumn = columns.indexOf('username');
  if (!['username', 'password', 'role', 'status'].every(key => columns.filter(name => name === key).length === 1)) return null;
  if (['department', 'vip_access'].some(key => columns.filter(name => name === key).length > 1)) return null;

  const matches = rows.filter(row =>
    normalizeUsername_(clean_(row[usernameColumn])).toLowerCase() === username
  );
  if (matches.length !== 1) return null;

  const row = matches[0];
  const read = key => clean_(row[columns.indexOf(key)]);
  if (!isActiveAccount_(read('status')) || !read('password')) return null;

  const role = read('role').toLowerCase();
  const department = read('department');
  return {
    username: read('username'),
    full_name: read('full_name'),
    department,
    role: read('role'),
    status: 'active',
    vip_access:read('vip_access'), qr_code:read('qr_code'), kiem_quy:read('kiem_quy'),
    tinh_tra_gop:read('tinh_tra_gop'), ai_video:read('ai_video'), create_video:read('create_video'),
    ai_prompt:read('ai_prompt'), image_prompt:read('image_prompt'),
    capabilities: {
      admin: role === 'admin',
      vipData: role === 'admin' || role === 'vip' || (
        ['tvbh', 'sales', 'media', 'marketing', 'leader', 'truong_ca', 'boss', 'staff', 'employee'].includes(role)
        && ['y', 'yes', 'true', '1'].includes(read('vip_access').toLowerCase())
      )
    }
  };
}

function vipRequest_(action, params) {
  const user = sessionUser_(params.token);
  if (!user) return json_({ ok: false, code: 'session', error: 'Phiên đăng nhập đã hết hạn.' });
  if (!user.capabilities.vipData) {
    return json_({ ok: false, error: 'Tài khoản chưa được cấp quyền vào kho.' });
  }
  const properties = PropertiesService.getScriptProperties();
  // Chỉ bản thử có danh sách tài khoản cụ thể được truy cập trước khi xác minh đăng nhập thật.
  const enabled = properties.getProperty('VIP_DATA_ENABLED') === 'true';
  if (enabled && !VIP_DATA_RELEASED) {
    return json_({ ok: false, error: 'Kho VIP Data đang tạm đóng.' });
  }
  const pilots = vipPilots_(properties);
  if (!enabled && !pilots.includes(normalizeUsername_(user.username).toLowerCase())) {
    return json_({ ok: false, error: 'Kho VIP Data đang tạm đóng.' });
  }

  const sheet = SpreadsheetApp.openById(accountSheetId_()).getSheetByName('VIP_Documents');
  const documents = vipDocuments_(sheet);
  if (!documents) return json_({ ok: false, error: 'Kiểm tra tiêu đề VIP_Documents.' });
  const visible = documents.filter(doc => vipVisible_(doc, user));

  if (action === 'vip_list') {
    const query = vipSearchText_(clean_(params.q).slice(0, 160)).split(/\s+/).filter(Boolean);
    const category = clean_(params.category);
    const results = visible.filter(doc => {
      const index = vipSearchText_(doc.title + ' ' + doc.keywords);
      return (!category || category === doc.category) && query.every(word => index.includes(word));
    });
    return json_({ ok: true, documents: results.map(doc => ({
      id: doc.id, title: doc.title, category: doc.category, keywords: doc.keywords,
      downloadable: doc.download === 'yes'
    })) });
  }

  const id = clean_(params.id);
  const matches = documents.filter(doc => doc.id === id);
  const doc = matches.length === 1 && visible.find(item => item.id === id);
  if (!doc || doc.download !== 'yes' || !/^[\w-]+$/.test(doc.file_id)) {
    return json_({ ok: false, error: 'Tài liệu không khả dụng để tải.' });
  }

  const file = vipFile_(doc.file_id);
  if (!file) return json_({ ok: false, error: 'Tệp chưa sẵn sàng. Vui lòng liên hệ quản trị viên.' });
  const bytes = file.getBlob().getBytes();
  if (bytes.length > VIP_MAX_BYTES) return json_({ ok: false, error: 'Tệp vượt quá 5 MiB.' });
  return json_({ ok: true, name: file.getName(), base64: Utilities.base64Encode(bytes) });
}

function vipSearchText_(value) {
  return clean_(value).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

const VIP_DATA_RELEASED = false;
const VIP_MAX_BYTES = 5 * 1024 * 1024;
const VIP_USER_HEADERS = ['username', 'password', 'role', 'department', 'status', 'vip_access'];
const VIP_HEADERS = ['id', 'title', 'category', 'keywords', 'status', 'audience', 'download', 'file_id'];

function vipPilots_(properties) {
  return (properties.getProperty('VIP_DATA_PILOTS') || '').split(',')
    .map(value => normalizeUsername_(value).toLowerCase()).filter(Boolean);
}

function vipDocuments_(sheet) {
  if (!sheet) return null;
  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  if (!headers || !VIP_HEADERS.every(key => headers.filter(h => h === key).length === 1)) return null;
  const documents = rows.map((row, index) => {
    const doc = { line: index + 2 };
    for (const key of VIP_HEADERS) doc[key] = clean_(row[headers.indexOf(key)]);
    return doc;
  }).filter(doc => VIP_HEADERS.some(key => doc[key]));
  const ids = new Set();
  const duplicates = new Set();
  for (const doc of documents) {
    if (ids.has(doc.id)) duplicates.add(doc.id);
    ids.add(doc.id);
  }
  for (const doc of documents) doc.duplicate = duplicates.has(doc.id);
  return documents;
}

function vipVisible_(doc, user) {
  if (!user.capabilities.vipData || !doc.id || doc.duplicate || !doc.title) return false;
  if (doc.status !== 'approved' || !['sales', 'media'].includes(doc.category)) return false;
  const groups = doc.audience.split(',').map(vipSearchText_).filter(Boolean);
  const department = vipSearchText_(user.department);
  return groups.length > 0 && (user.capabilities.admin || groups.includes('*') || groups.includes(department));
}

function vipFile_(id) {
  if (!/^[\w-]+$/.test(id)) return null;
  try {
    const file = DriveApp.getFileById(id);
    if (file.isTrashed() || file.getSharingAccess() !== DriveApp.Access.PRIVATE) return null;
    if (file.getSize() > VIP_MAX_BYTES || file.getMimeType().startsWith('application/vnd.google-apps.')) return null;
    return file;
  } catch (error) {
    return null;
  }
}

// Chạy từ trình chỉnh sửa Apps Script. Không đăng ký hàm này làm API.
function setupVipData() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const properties = PropertiesService.getScriptProperties();
    if (properties.getProperty('VIP_DATA_ENABLED') === 'true') {
      throw new Error('Kho đang mở. Đặt VIP_DATA_ENABLED=false trước khi chuẩn bị thử.');
    }
    const ss = SpreadsheetApp.openById(accountSheetId_());
    const users = getUserSheet_(ss);
    if (!users) throw new Error('Không tìm thấy Users_Permissions. Kiểm tra SPREADSHEET_ID.');
    const accounts = users.getDataRange().getValues();
    const columns = accounts[0].map(value => clean_(value).toLowerCase());
    const invalid = VIP_USER_HEADERS.filter(key => columns.filter(col => col === key).length !== 1);
    if (invalid.length) throw new Error('Users_Permissions thiếu hoặc trùng cột: ' + invalid.join(', '));

    const sheet = ss.getSheetByName('VIP_Documents') || ss.insertSheet('VIP_Documents');
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, VIP_HEADERS.length).setValues([VIP_HEADERS])
        .setBackground('#17314d').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
      sheet.setColumnWidths(1, 8, 145);
      sheet.setColumnWidth(2, 290);
      sheet.setColumnWidth(8, 320);
      for (const [column, options] of [[3, ['sales', 'media']], [5, ['draft', 'approved']], [7, ['yes', 'no']]]) {
        const rule = SpreadsheetApp.newDataValidation().requireValueInList(options, true).setAllowInvalid(false).build();
        sheet.getRange(2, column, sheet.getMaxRows() - 1, 1).setDataValidation(rule);
      }
    }
    const tests = (properties.getProperty('VIP_TEST_FILES') || '').split(',').map(clean_).filter(Boolean);
    if (sheet.getLastRow() === 1 && tests.length) {
      const header = sheet.getRange(1, 1, 1, 8).getDisplayValues()[0];
      if (!VIP_HEADERS.every((key, i) => key === header[i])) throw new Error('Kiểm tra thứ tự A1:H1 trước khi tạo mẫu.');
      if (tests.length !== 2 || tests[0] === tests[1] || !tests.every(id => vipFile_(id))) {
        throw new Error('VIP_TEST_FILES cần hai ID khác nhau, tệp riêng tư đọc được, tối đa 5 MiB mỗi tệp.');
      }
      sheet.getRange(2, 1, 4, 8).setValues([
        ['TEST-S', 'Bảng giá thử', 'sales', 'SKU-TEST', 'approved', 'Bán hàng', 'yes', tests[0]],
        ['TEST-M', 'Ảnh chiến dịch thử', 'media', 'Chiến dịch', 'approved', 'Truyền thông', 'yes', tests[1]],
        ['TEST-C', 'Thông báo chung thử', 'sales', 'Chung', 'approved', '*', 'no', ''],
        ['TEST-D', 'Bản nháp thử', 'media', 'Nháp', 'draft', '*', 'no', '']
      ]);
    }
    SpreadsheetApp.flush();
    const docs = vipDocuments_(sheet);
    if (!docs) throw new Error('Kiểm tra tên cột VIP_Documents: ' + VIP_HEADERS.join(', '));
    const issues = [];
    const pilots = vipPilots_(properties);
    if (!pilots.length) issues.push('Chưa cấu hình VIP_DATA_PILOTS.');
    if (!docs.length) issues.push('Chưa có tài liệu. Thêm dòng hoặc đặt VIP_TEST_FILES rồi chạy lại.');
    for (const doc of docs) {
      if (!doc.id || doc.duplicate || !doc.title || !['sales','media'].includes(doc.category)
          || !['approved','draft'].includes(doc.status) || !doc.audience.split(',').some(clean_)
          || !['yes','no'].includes(doc.download)) {
        issues.push('VIP_Documents dòng ' + doc.line + ': thiếu dữ liệu, ID trùng hoặc giá trị sai.');
      }
      if (doc.status === 'approved' && doc.download === 'yes' && !vipFile_(doc.file_id)) {
        issues.push('VIP_Documents dòng ' + doc.line + ': kiểm tra ID, quyền Drive, loại hoặc dung lượng tệp.');
      }
    }
    const coverage = new Set();
    const sampleIds = ['TEST-S', 'TEST-M', 'TEST-C', 'TEST-D'];
    const usingSamples = sampleIds.every(id => docs.some(doc => doc.id === id));
    pilots.forEach((username, i) => {
      const user = sessionAccountFromRows_(accounts, username);
      const label = 'Tài khoản thử thứ ' + (i + 1);
      if (!user) {
        issues.push(label + ': thiếu, trùng, mật khẩu trống hoặc không hoạt động.');
        return;
      }

      const role = user.role.toLowerCase();
      const section = vipSearchText_(user.department);
      if (!user.capabilities.vipData) coverage.add('không có quyền');
      else if (role === 'admin' || role === 'vip') coverage.add(role);
      else if (section === 'ban hang' || section === 'truyen thong') coverage.add(section);
      const allowed = docs.filter(doc => vipVisible_(doc, user));
      const downloads = allowed.filter(doc => doc.download === 'yes');
      if (usingSamples) {
        const visibleIds = allowed.filter(doc => sampleIds.includes(doc.id)).map(doc => doc.id).sort();
        const expectedDownloads = [];
        if (user.capabilities.vipData) {
          if (user.capabilities.admin || section === 'ban hang') expectedDownloads.push('TEST-S');
          if (user.capabilities.admin || section === 'truyen thong') expectedDownloads.push('TEST-M');
        }
        const expectedVisible = user.capabilities.vipData ? [...expectedDownloads, 'TEST-C'] : [];
        const downloadIds = downloads.filter(doc => sampleIds.includes(doc.id)).map(doc => doc.id).sort();
        if (visibleIds.join() !== expectedVisible.sort().join() || downloadIds.join() !== expectedDownloads.sort().join()) {
          issues.push(label + ': quyền xem hoặc tải mẫu khác dự kiến.');
        }
      }
      console.log(label + ' (' + user.role + ', ' + user.department + '): xem ' + allowed.length + ', tải ' + downloads.length);
    });
    for (const group of ['admin', 'vip', 'ban hang', 'truyen thong', 'không có quyền']) {
      if (!coverage.has(group)) issues.push('Thiếu tài khoản thử nhóm ' + group);
    }
    if (issues.length) throw new Error(issues.join('\n'));
    console.log('ĐẠT KIỂM TRA CẤU HÌNH. Kho vẫn đóng với người ngoài danh sách thử. Tiếp tục đăng nhập thật.');
  } finally {
    lock.releaseLock();
  }
}

// App Center is independent of VIP Data. Deploy only to the login web app.
const TOOL_DEFAULTS_ = {
  "kho-phan-mem": "public",
  "random": "public",
  "bao-cao": "off",
  "bai-test": "off",
  "bau-cua": "public",
  "doc-truyen": "vip",
  "kiem-ke": "off",
  "qr-code": "public",
  "kiem-quy": "public",
  "tinh-tra-gop": "off",
  "ai-video": "off",
  "ai-prompt": "off",
  "image-prompt": "off"
};
const TOOL_KEYS_ = Object.keys(TOOL_DEFAULTS_);
function toolCatalog_(props) {
  const saved = JSON.parse(props.getProperty('TK_TOOL_POLICY') || '{}');
  return {
    ok:true, revision:saved.revision || 0,
    policy:Object.assign({}, TOOL_DEFAULTS_, saved.policy || {}),
    notes:true,
    ai:!!props.getProperty('OPENAI_API_KEY') && props.getProperty('TK_AI_ENABLED') === 'true'
  };
}

function toolAllowed_(user, mode, key) {
  if (mode === 'off') return false;
  if (user.capabilities.admin || ['public','member'].includes(mode)) return true;
  const yes = raw => ['y','yes','1','true','vip','active','có','co'].includes(clean_(raw).toLowerCase());
  return mode === 'vip' && (['vip','boss'].includes(clean_(user.role).toLowerCase()) ||
    yes(user.vip_access) || yes(user[key.replace(/-/g,'_')]) || (key === 'ai-video' && yes(user.create_video)));
}

const TOOL_AI_TASKS_ = {
  draft:'Trả lời câu hỏi hoặc soạn bản nháp theo yêu cầu.',
  sales:'Viết bài bán hàng có tiêu đề, lợi ích và lời mời liên hệ. Không tự thêm giá hay ưu đãi.',
  video:'Soạn kịch bản video ngắn theo cảnh, hình ảnh, lời thoại và thời lượng.',
  image:'Soạn mô tả tạo ảnh có chủ thể, bố cục, ánh sáng, phong cách và các chi tiết cần giữ.',
  report:'Tóm tắt báo cáo ca gồm kết quả, chênh lệch và việc cần bàn giao.',
  plan:'Tách ý tưởng thành các việc có thứ tự ưu tiên và kết quả cần đạt.',
  feature:'Viết yêu cầu cải tiến ứng dụng có vấn đề, thao tác mong muốn, điều kiện kiểm tra và các câu hỏi còn thiếu.'
};
// Called inside the script lock. A dedicated private spreadsheet keeps notes
// separate from the shared account directory. The client never supplies a row.
function toolNotes_(user, params, props) {
  const account = 'user:' + normalizeUsername_(user.username).toLowerCase();
  const invalid = {ok:false,error:'Ghi chú không hợp lệ hoặc quá dài. Dữ liệu trên máy vẫn được giữ.'};
  if (params.owner !== user.username) return {ok:false,error:'Tài khoản đã đổi. Hãy tải lại trang.'};
  const writing = Object.prototype.hasOwnProperty.call(params,'notes');
  let payload;
  if (writing) {
    const seen = new Set();
    if (!Number.isSafeInteger(params.revision) || !Array.isArray(params.notes) || params.notes.length > 500) return invalid;
    const clean = [];
    for (const n of params.notes) {
      if (!n || typeof n.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(n.id) || seen.has(n.id) ||
          !Number.isSafeInteger(n.at) || n.at < 0 || typeof n.done !== 'boolean' ||
          !['idea','work'].includes(n.kind) || (n.key !== '' && !TOOL_KEYS_.includes(n.key)) ||
          typeof n.text !== 'string' || n.text.length > 4000 || !n.text.trim()) return invalid;
      seen.add(n.id);
      clean.push({id:n.id,at:n.at,key:n.key,kind:n.kind,text:n.text,done:n.done});
    }
    payload = JSON.stringify({notes:clean});
    if (payload.length > 45000) return invalid;
  }
  let id = props.getProperty('TK_NOTES_SHEET_ID');
  const empty = {ok:true,revision:0,notes:[]};
  if (!id) {
    if (!writing) return empty;
    if (params.revision !== 0) return {ok:false,conflict:true};
    const book = SpreadsheetApp.create('Thiên Kim · Ghi chú ứng dụng');
    id = book.getId();
    const tab = book.getSheets()[0];
    tab.setName('Notes');
    tab.getRange(1,1,1,3).setValues([['account','revision','data']]);
    SpreadsheetApp.flush();
    props.setProperty('TK_NOTES_SHEET_ID',id);
  }
  const file = DriveApp.getFileById(id);
  if (file.getSharingAccess() !== DriveApp.Access.PRIVATE || file.getEditors().length || file.getViewers().length)
    return {ok:false,error:'Tệp ghi chú cần đặt riêng tư, chỉ chủ dự án có quyền truy cập.'};
  const sheet = SpreadsheetApp.openById(id).getSheetByName('Notes');
  const last = sheet.getLastRow();
  if (last < 1) throw Error('Notes');
  const accounts = last > 1 ? sheet.getRange(2,1,last-1,1).getValues().map(row=>row[0]) : [];
  const i = accounts.indexOf(account);
  if (i !== accounts.lastIndexOf(account)) throw Error('Notes');
  const row = i < 0 ? last+1 : i+2;
  const previous = i < 0 ? [0,'{"notes":[]}'] : sheet.getRange(row,2,1,2).getValues()[0];
  const revision = previous[0];
  if (!Number.isSafeInteger(revision) || revision < 0) throw Error('Notes');
  if (!writing) return {ok:true,revision,notes:JSON.parse(previous[1]).notes};
  if (params.revision !== revision) return {ok:false,conflict:true};
  sheet.getRange(row,1,1,3).setValues([[account,revision+1,payload]]);
  SpreadsheetApp.flush();
  return {ok:true,revision:revision+1};
}

function toolRequest_(action, params) {
  const props = PropertiesService.getScriptProperties();
  if (action === 'tool_catalog') return json_(toolCatalog_(props));
  const user = sessionUser_(params.token);
  const denied = {ok:false, error:'Phiên hết hạn hoặc tài khoản chưa được cấp quyền.'};
  if (!user || (!['tool_open','tool_notes'].includes(action) && !user.capabilities.admin)) return json_(denied);
  const lock = LockService.getScriptLock();
  lock.waitLock(6000);
  try {
    if (action === 'tool_notes') return json_(toolNotes_(user,params,props));
    const catalog = toolCatalog_(props);
    if (action === 'tool_save') {
      if (params.revision !== catalog.revision) return json_({ok:false,error:'Danh mục đã đổi. Hãy tải lại trang.'});
      const p = params.policy;
      if (!p || typeof p !== 'object' || Array.isArray(p) || Object.keys(p).length !== TOOL_KEYS_.length ||
          !TOOL_KEYS_.every(key => ['public','member','vip','admin','off'].includes(p[key]))) {
        return json_({ok:false, error:'Danh mục hoặc quyền không hợp lệ.'});
      }
      props.setProperty('TK_TOOL_POLICY', JSON.stringify({revision:catalog.revision+1, policy:p}));
      return json_(toolCatalog_(props));
    }
    if (action === 'tool_stats' || action === 'tool_open') {
      const usage = JSON.parse(props.getProperty('TK_TOOL_STATS') || '{}');
      if (action === 'tool_stats') {
        let dashboard=null;
        try { dashboard=dashboard_(props); } catch (_) {}
        return json_({ok:true, usage, dashboard});
      }
      const key = params.key;
      if (!TOOL_KEYS_.includes(key) || !toolAllowed_(user, catalog.policy[key], key)) return json_(denied);
      usage[key] = {count:(usage[key]?.count || 0)+1,last_used:Date.now()};
      props.setProperty('TK_TOOL_STATS', JSON.stringify(usage));
      return json_({ok:true});
    }
    if (action !== 'tool_ai' || !catalog.ai || typeof params.text !== 'string' ||
        !params.text.trim() || params.text.length > 4000 ||
        (params.task !== undefined && (typeof params.task !== 'string' ||
          !Object.prototype.hasOwnProperty.call(TOOL_AI_TASKS_, params.task))) ||
        (params.previous !== undefined && (typeof params.previous !== 'string' ||
          !params.previous.trim() || params.previous.length > 4000 || params.text.length > 1000)) ||
        (params.key && (!TOOL_KEYS_.includes(params.key) || catalog.policy[params.key] === 'off'))) {
      return json_({ok:false, error:'Kiểm tra nội dung, app đích và cấu hình AI.'});
    }
    const day = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd');
    const quota = JSON.parse(props.getProperty('TK_AI_USAGE') || '{}');
    const count = quota.day === day ? quota.count : 0;
    if (count >= 20) return json_({ok:false, error:'Đã hết 20 lượt yêu cầu AI hôm nay.'});
    props.setProperty('TK_AI_USAGE', JSON.stringify({day, count:count+1}));
  } finally { lock.releaseLock(); }
  return json_(toolAI_(props, params));
}

function toolAI_(props, params) {
  const catalog = toolCatalog_(props);
  const keys = TOOL_KEYS_.filter(key => catalog.policy[key] !== 'off').concat(['']);
  const payload = {
    model:props.getProperty('TK_OPENAI_MODEL') || 'gpt-6-luna', store:false, max_output_tokens:1100,
    instructions:[
      TOOL_AI_TASKS_[params.task || 'draft'],
      'Viết ngắn gọn bằng tiếng Việt. Giữ nguyên mã, số lượng và dữ kiện. Nếu có previous, chỉnh bản nháp này theo note.',
      'Không tự bịa hoặc tuyên bố đã thực hiện thao tác. Ưu tiên app đã chọn hoặc gợi ý app phù hợp, dùng chuỗi rỗng khi chưa rõ.'
    ].join(' '),
    input:JSON.stringify({app:params.key || '',note:params.text,previous:params.previous}),
    text:{format:{type:'json_schema',name:'tool_note',strict:true,schema:{
      type:'object',additionalProperties:false,required:['key','text'],
      properties:{key:{type:'string',enum:keys},text:{type:'string'}}
    }}}
  };
  const response = UrlFetchApp.fetch('https://api.openai.com/v1/responses',{
    method:'post',contentType:'application/json',muteHttpExceptions:true,followRedirects:false,
    headers:{Authorization:'Bearer ' + props.getProperty('OPENAI_API_KEY')},payload:JSON.stringify(payload)
  });
  const unavailable = {ok:false,error:'Chưa nhận được bản nháp AI. Kiểm tra cấu hình hoặc thử lại sau.'};
  if (response.getResponseCode() !== 200) return unavailable;
  const body = JSON.parse(response.getContentText());
  if (body.status !== 'completed') return unavailable;
  const message = (body.output || []).find(item => item.type === 'message');
  const part = (message?.content || []).find(item => item.type === 'output_text');
  if (!part) return unavailable;
  const draft = JSON.parse(part.text);
  if (!keys.includes(draft.key) || typeof draft.text !== 'string' || !draft.text.trim() || draft.text.length > 4000) return unavailable;
  return {ok:true,key:draft.key,text:draft.text};
}

// Account settings are kept outside the public tool catalog.
const TK_SKINS_ = ['portal','suong','hoa','moc','cucquang','lam','ngoc','keo','nhung','sac','nhatthuc'];

function personalRequest_(action,p) {
  const user = sessionUser_(p.token);
  if (!user || p.owner !== user.username) return {ok:false,error:'Hãy đăng nhập lại để đồng bộ.'};
  if (action === 'skin_get' || action === 'skin_set') {
    const props=PropertiesService.getScriptProperties();
    const key='skin.'+encodeURIComponent(normalizeUsername_(user.username).toLowerCase());
    if (action==='skin_get') return {ok:true,skin:props.getProperty(key)||''};
    if (!TK_SKINS_.includes(p.skin)) return {ok:false,error:'Giao diện không hợp lệ.'};
    props.setProperty(key,p.skin);
    return {ok:true,skin:p.skin};
  }
  if (!user.capabilities.admin) return {ok:false,error:'Chỉ Admin được mở album Drive.'};
  if (PropertiesService.getScriptProperties().getProperty('TK_WALL_ENABLED')!=='yes') return {ok:false,error:'Album Drive chưa bật.'};
  try {
    const folder=DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('TK_ALBUM_FOLDER'));
    if (folder.isTrashed()) throw Error('folder');
    const shared=folder.getSharingAccess()!==DriveApp.Access.PRIVATE;
    if (action==='wall_list') {
      const start=Number.isSafeInteger(p.start)&&p.start>=0?p.start:0;
      const files=folder.getFiles(), rows=[];
      while(files.hasNext()){
        const f=files.next(),name=f.getName();
        if(!/^TK-[0-9a-f-]{36}\.jpg$/.test(name)||f.getMimeType()!=='image/jpeg'||f.getSize()>4000000)continue;
        const at=f.getDateCreated().getTime();
        const d=Utilities.formatDate(new Date(at),'Asia/Ho_Chi_Minh','yyyy-M');
        if(p.year && p.year!=='all' && d.split('-')[0]!==String(p.year)) continue;
        if(p.month && p.month!=='all' && d.split('-')[1]!==String(p.month)) continue;
        rows.push({name,at,f});
      }
      rows.sort((a,b)=>b.at-a.at || a.name.localeCompare(b.name));
      const items=rows.slice(start,start+9).map(({name,at,f})=>{
        let thumb='';
        try{
          const blob=f.getThumbnail();
          if(blob && /^image\/(jpeg|png)$/.test(blob.getContentType()) && blob.getBytes().length<=150000)
            thumb='data:'+blob.getContentType()+';base64,'+Utilities.base64Encode(blob.getBytes());
        }catch(_){}
        return {name,at,thumb};
      });
      return {ok:true,items,total:rows.length,shared};
    }
    if(action==='wall_image' && /^TK-[0-9a-f-]{36}\.jpg$/.test(p.name)){
      const list=folder.getFilesByName(p.name);
      if(list.hasNext()){
        const f=list.next();
        if(f.getMimeType()==='image/jpeg' && f.getSize()<=4000000)
          return {ok:true,image:Utilities.base64Encode(f.getBlob().getBytes())};
      }
      return {ok:false,error:'Ảnh không còn trong thư mục.'};
    }
    if(action!=='wall_add'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(p.id))||
       typeof p.data!=='string'||p.data.length>5333336||!p.data.startsWith('/9j/'))
      return {ok:false,error:'Cần ảnh JPEG dưới 4 MB.'};
    if(shared && p.acceptLink!==true)return {ok:false,error:'Quyền chia sẻ đã thay đổi. Hãy tải lại album.'};
    const bytes=Utilities.base64Decode(p.data);
    if(bytes.length<100||bytes.length>4000000||bytes[bytes.length-2]!==-1||bytes[bytes.length-1]!==-39)
      return {ok:false,error:'Ảnh không hợp lệ.'};
    const name='TK-'+p.id+'.jpg';
    const lock=LockService.getScriptLock();
    lock.waitLock(6000);
    try{
      if(!folder.getFilesByName(name).hasNext())folder.createFile(Utilities.newBlob(bytes,'image/jpeg',name));
      return {ok:true,name};
    }finally{lock.releaseLock()}
  }catch(_){return {ok:false,error:'Chưa truy cập được thư mục Flex-ThienKim. Kiểm tra quyền Drive hoặc thử lại.'}}
}
