/* Run with node scripts/check-vip.cjs. All Sheets, Drive files and logins are synthetic. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const users = [
  ['username', 'password', 'role', 'department', 'status', 'vip_access'],
  ['admin', 'sample', 'Admin', '', 'Active', ''],
  ['vip', 'sample', 'VIP', '', 'Active', ''],
  ['sales', 'sample', 'TVBH', 'Bán hàng', 'Active', 'Y'],
  ['media', 'sample', 'Media', 'Truyền thông', 'Active', 'Y'],
  ['denied', 'sample', 'TVBH', 'Bán hàng', 'Active', 'N'],
  ['outside', 'sample', 'VIP', 'Bán hàng', 'Active', 'Y'],
  ['locked', 'sample', 'Admin', 'Bán hàng', 'Locked', 'Y'],
  ['family', 'sample', 'Family', '', 'Active', 'Y']
];
const properties = {
  VIP_DATA_PILOTS: 'admin,vip,sales,media,denied',
  VIP_TEST_FILES: 'fileSales,fileMedia',
  VIP_DATA_ENABLED: 'false'
};
const sheets = { Users_Permissions: users };
function mockSheet(rows) {
  return {
    getDataRange() { return this.getRange(1, 1, rows.length, 8); },
    getRange(row, col, count, width) {
      const read = () => rows.slice(row - 1, row - 1 + count).map(r => r.slice(col - 1, col - 1 + width));
      return {
        getValues: read, getDisplayValues: read,
        setValues(values) {
          assert.equal(width, values[0].length);
          assert.equal(count, values.length);
          values.forEach((v, i) => { rows[row - 1 + i] = [...v]; });
          return this;
        },
        setDataValidation() {}, setFontColor() { return this; },
        setFontWeight() { return this; }, setBackground() { return this; }
      };
    },
    getLastRow: () => rows.length, getMaxRows: () => 1000,
    getLastColumn: () => rows[0].length, appendRow: row => rows.push(row),
    setFrozenRows() {}, setColumnWidths() {}, setColumnWidth() {}
  };
}
const spreadsheet = {
  getSheetByName: name => sheets[name] ? mockSheet(sheets[name]) : null,
  insertSheet(name) {
    assert.equal(sheets[name], undefined);
    sheets[name] = [];
    return mockSheet(sheets[name]);
  }
};
const cache = new Map();
let sharing = 'private';
let fileSize = 4;
let reads = 0;
const ctx = vm.createContext({
  SpreadsheetApp: {
    openById: () => spreadsheet, flush() {},
    newDataValidation: () => ({
      requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() {}
    })
  },
  ContentService: {createTextOutput: text => ({setMimeType: () => JSON.parse(text)}), MimeType:{JSON:1}},
  PropertiesService: {getScriptProperties: () => ({getProperty: key => properties[key]})},
  LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
  Utilities: {getUuid: crypto.randomUUID, base64Encode: bytes => Buffer.from(bytes).toString('base64')},
  CacheService: {getScriptCache: () => ({
    get: key => cache.get(key), remove: key => cache.delete(key),
    put(key, value, ttl) { assert.equal(ttl, 3600); cache.set(key, value); }
  })},
  DriveApp: {
    Access: {PRIVATE: 'private'},
    getFileById: id => ({
      getName: () => id + '.pdf', getMimeType: () => 'application/pdf',
      getSize: () => fileSize, getSharingAccess: () => sharing, isTrashed: () => false,
      getBlob() { reads++; return {getBytes: () => [1,2,3,4]}; }
    })
  }
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../apps-script/Code.gs'),'utf8'),ctx);
const post = (action, fields = {}) => ctx.doPost({postData:{contents:JSON.stringify({action, ...fields})}});
const login = username => post('login', {username, password:'sample'});
const list = (token, filters = {}) => post('vip_list', {token, ...filters});
const download = (token, id) => post('vip_download', {token,id});
assert.equal(post('ping').version,'vip-1.0');
assert.equal(ctx.doGet({parameter:{action:'login'}}).ok,false);
ctx.setupVipData();
const docs = sheets.VIP_Documents;
assert.equal(docs.length,5);
docs[1][1] = 'Bảng giá đã sửa';
ctx.setupVipData();
assert.equal(docs[1][1], 'Bảng giá đã sửa');
assert.equal(docs.length,5);
assert.equal(login('locked').ok,false);
assert.equal(post('login',{username:'admin', password:'wrong'}).ok,false);
assert.equal(list(login('outside').token).ok,false);
assert.equal(list(login('family').token).ok,false);
assert.equal(list('fake').ok,false);
for (const [account, ids, files] of [
  ['admin',['TEST-S','TEST-M','TEST-C'],['TEST-S','TEST-M']],
  ['vip',['TEST-C'],[]], ['sales',['TEST-S','TEST-C'],['TEST-S']],
  ['media',['TEST-M','TEST-C'],['TEST-M']], ['denied',[],[]]
]) {
  const result = login(account);
  assert.equal(result.ok,true,account);
  const {token} = result;
  assert.equal(post('session',{token}).user.capabilities.admin,account==='admin');
  const response = list(token,{role:'Admin',department:'Bán hàng'});
  assert.equal(response.ok,account !== 'denied');
  assert.deepEqual((response.documents || []).map(doc => doc.id),ids);
  assert(!JSON.stringify(response).includes('file_id'));
  for (const id of ['TEST-S','TEST-M','TEST-C','TEST-D','missing']) {
    const before = reads;
    const file = download(token,id);
    assert.equal(file.ok,files.includes(id),account+' '+id);
    assert.equal(reads-before,files.includes(id)?1:0);
    if (file.ok) assert.equal(file.base64,'AQIDBA==');
  }
  post('logout',{token});
  assert.equal(list(token).ok,false);
}
const token = login('sales').token;
assert.equal(list(token,{q:'bang gia SKU',category:'sales'}).documents.length,1);
assert.equal(list(token,{category:'media'}).documents.length,0);
users[3][5]='N';
assert.equal(download(token,'TEST-S').ok,false);
users[3][5]='Y';
sharing='public';
assert.equal(download(token,'TEST-S').ok,false);
sharing='private';
fileSize=5242881;
assert.equal(download(token,'TEST-S').ok,false);
fileSize=4;
docs.push([...docs[1]]);
assert.equal(download(token,'TEST-S').ok,false);
assert.throws(()=>ctx.setupVipData(),/ID trùng/);
docs.pop();
properties.VIP_DATA_ENABLED='true';
assert.equal(list(token).ok,false);
assert.equal(download(token,'TEST-S').ok,false);
assert.equal(list(login('outside').token).ok,false);
assert.throws(()=>ctx.setupVipData(),/Kho đang mở/);
cache.clear();
assert.equal(download(token,'TEST-S').ok,false);
// Trang công khai phải dừng trước khi tải phiên và gọi API kho, kể cả khi đã đăng nhập.
const description = {};
const listeners = [];
const browser = vm.createContext({
  location: { hostname: 'thienkim.id.vn', search: '?module=bi' },
  document: {
    body: { dataset: {} },
    addEventListener: (name, listener) => listeners.push(listener),
    getElementById: () => null,
    querySelector: selector => selector === '#moduleDesc' ? description : {}
  },
  URLSearchParams,
  getSavedUser: () => ({role: 'Admin', capabilities: {admin: true, vipData: true}})
});
for (const file of ['config/modules.js', 'assets/js/router.js', 'assets/js/admin.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), browser);
}
assert.equal(browser.tkCanAccess(browser.tkGetModule('bi'), browser.getSavedUser()), false);
assert.equal(browser.adminModules(browser.getSavedUser()).some(row => ['vip','reports'].includes(row[0])), false);
Promise.all(listeners.map(listener => listener())).then(() => {
  assert.equal(description.textContent, 'Module đang tạm dừng.');
  console.log('PASS: public VIP Data route and Admin shortcuts closed.');
});
console.log('PASS: setup, retry, five pilot groups, external/locked/Family, authentication, search, filtering, downloads, revocation, Drive, duplicate IDs, logout and expiry.');
