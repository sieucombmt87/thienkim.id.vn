// Vận Hành - 10341. Each report is a single versioned Script Property.
function vanHanh10341_(action, params) {
  const prefix = 'TK_REPORT_10341_';
  const denied = {ok:false, code:'denied', error:'Bạn chưa được cấp quyền hoặc báo cáo đã tạm ẩn.'};
  const expired = {ok:false, code:'session', error:'Đăng nhập lại để mở báo cáo.'};
  const conflict = {ok:false, code:'conflict', error:'Báo cáo đã thay đổi. Tải lại danh sách trước khi sửa.'};
  const user = sessionUser_(params.token);
  if (!user || params.owner !== user.username) return expired;
  const manager = user.capabilities.admin === true;
  const login = name => normalizeUsername_(clean_(name)).toLowerCase();
  const who = login(user.username);
  const staffRole = role => ['tvbh','sales','media','marketing','leader','truong_ca','boss','staff','employee','vip','nv','nhân viên','nhan vien'].includes(clean_(role).toLowerCase());
  if (!manager && !staffRole(user.role)) return denied;
  const store = PropertiesService.getScriptProperties();
  const validId = id => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);
  const validUrl = url => typeof url === 'string' && /^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[a-z0-9.-]+)\/s\/[A-Za-z0-9_-]{20,250}\/exec$/.test(url);
  const visible = row => manager || (row.active === true && row.people.includes(who));
  const read = (id,raw) => {
    if (!raw) return null;
    const row = JSON.parse(raw);
    if (row.id !== id || !validId(row.id) || !validUrl(row.url) || !Array.isArray(row.people)) throw Error('report');
    return row;
  };
  function directory() {
    const sheet = getUserSheet_(SpreadsheetApp.openById(accountSheetId_()));
    const [head,...rows] = sheet.getDataRange().getValues();
    const cols = head.map(x => clean_(x).toLowerCase());
    const users = new Map();
    for (const row of rows) {
      const field = k => clean_(row[cols.indexOf(k)]);
      const username = login(field('username'));
      if (!username) continue;
      if (users.has(username) || !isActiveAccount_(field('status')) || !staffRole(field('role')) || !field('password')) {
        users.set(username,null);
        continue;
      }
      users.set(username,{username,name:field('full_name'),department:field('department')});
    }
    return [...users.values()].filter(Boolean);
  }
  if (action === 'ops_list') {
    const all = store.getProperties(), reports = [];
    for (const key of Object.keys(all)) {
      if (!key.startsWith(prefix)) continue;
      const r = read(key.slice(prefix.length),all[key]);
      if (!r || !visible(r)) continue;
      reports.push(manager ? r : {id:r.id,title:r.title,category:r.category,description:r.description,revision:r.revision});
    }
    if (!manager && !reports.length) return {ok:false,code:'denied',error:'Tài khoản này chưa được giao báo cáo nào. Hãy liên hệ quản lý.'};
    const response = {ok:true,manager,reports,name:user.full_name || user.username};
    if (manager) response.directory = directory();
    return response;
  }
  if (action === 'ops_open') {
    if (!validId(params.id)) return denied;
    const r = read(params.id,store.getProperty(prefix+params.id));
    if (!r || !visible(r)) return denied;
    return r.revision === params.revision ? {ok:true,url:r.url} : conflict;
  }
  if (action !== 'ops_save' || !manager) return denied;
  const r = params.report;
  const invalid = {ok:false,error:'Kiểm tra tên, nhóm, đường dẫn /exec và người được xem.'};
  if (!r || typeof r !== 'object' || (r.id !== '' && !validId(r.id)) ||
      !Number.isSafeInteger(r.revision) || typeof r.active !== 'boolean' ||
      !Array.isArray(r.people) || r.people.some(x=>typeof x!=='string') ||
      !validUrl(r.url) || !['title','category','description'].every(k=>typeof r[k]==='string')) return invalid;
  const title = clean_(r.title), category = clean_(r.category), description = clean_(r.description);
  const people = [...new Set(r.people.map(login))];
  if (!title || title.length>85 || !category || category.length>44 || description.length>220 ||
      (r.active && !people.length)) return invalid;
  const lock = LockService.getScriptLock();
  lock.waitLock(6000);
  try {
    const admin = sessionUser_(params.token);
    if (!admin || admin.username !== params.owner || !admin.capabilities.admin) return denied;
    const allowed = new Set(directory().map(x=>x.username));
    if (people.some(n=>!allowed.has(n))) return invalid;
    const id = r.id || Utilities.getUuid(), key = prefix+id;
    const existing = read(id,store.getProperty(key));
    if (r.id ? !existing || existing.revision!==r.revision : r.revision!==0 || existing) return conflict;
    const all = store.getProperties();
    if (Object.keys(all).some(k=>k.startsWith(prefix) && k!==key && read(k.slice(prefix.length),all[k]).url===r.url)) {
      return {ok:false,error:'Link này đã có trong danh sách. Hãy sửa báo cáo cũ.'};
    }
    const record = {id,title,category,description,people,url:r.url,active:r.active,revision:r.revision+1,updated:Date.now()};
    const raw = JSON.stringify(record);
    if (encodeURIComponent(raw).replace(/%[0-9a-f]{2}/gi,'_').length>8500) return {ok:false,error:'Danh sách quá dài. Hãy thu gọn mô tả hoặc số người nhận.'};
    store.setProperty(key,raw);
    return {ok:true,report:record};
  } finally { lock.releaseLock(); }
}
