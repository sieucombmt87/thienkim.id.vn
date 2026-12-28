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
    create() {
      const rows = [];
      return {getId:()=> 'notes-private',getSheets:()=>[{...mockSheet(rows),setName(name){sheets[name]=rows;}}]};
    },
    openById: () => spreadsheet, flush() {},
    newDataValidation: () => ({
      requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() {}
    })
  },
  ContentService: {createTextOutput: text => ({setMimeType: () => JSON.parse(text)}), MimeType:{JSON:1}},
  PropertiesService: {getScriptProperties: () => ({getProperties:()=>({...properties}),getProperty: key => properties[key],setProperty: (key,value) => { properties[key]=value; }})},
  LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
  Utilities: {getUuid: crypto.randomUUID, base64Encode: bytes => Buffer.from(bytes).toString('base64')},
  CacheService: {getScriptCache: () => ({
    get: key => cache.get(key), remove: key => cache.delete(key),
    put(key, value, ttl) { assert.equal(ttl, 3600); cache.set(key, value); }
  })},
  DriveApp: {
    Access: {PRIVATE: 'private'},
    getFileById: id => ({
      getEditors:()=>[], getViewers:()=>[], getName: () => id + '.pdf', getMimeType: () => 'application/pdf',
      getSize: () => fileSize, getSharingAccess: () => sharing, isTrashed: () => false,
      getBlob() { reads++; return {getBytes: () => [1,2,3,4]}; }
    })
  }
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../apps-script/Code.gs'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../apps-script/VanHanh.gs'),'utf8'),ctx);
const post = (action, fields = {}) => ctx.doPost({postData:{contents:JSON.stringify({action, ...fields})}});
const login = username => post('login', {username, password:'sample'});
const list = (token, filters = {}) => post('vip_list', {token, ...filters});
const download = (token, id) => post('vip_download', {token,id});
assert.equal(post('ping').version,'vip-1.0');
{
  const a=login('admin').token, b=login('sales').token, c=login('media').token;
  const request=(action,token,owner,fields={})=>post('ops_'+action,{token,owner,...fields});
  const listing=(token,owner)=>request('list',token,owner);
  const save=report=>request('save',a,'admin',{report});
  const link='https://script.google.com/macros/s/'+'x'.repeat(65)+'/exec';
  const base={id:'',revision:0,title:'Tổng kết ca',description:'',category:'Ca làm',url:link,active:false,people:['sales']};
  assert.equal(listing('','sales').code,'session');
  assert.equal(listing(b,'admin').ok,false);
  assert.equal(listing(login('family').token,'family').ok,false);
  assert.equal(request('save',b,'sales',{report:base}).ok,false);
  assert.deepEqual(listing(a,'admin').directory.map(x=>x.username).sort(),['denied','media','outside','sales','vip']);
  for(const url of [link+'?token=x',link+'#secret',link.replace('google.com','google.com.evil.org'),link.replace('/exec','/dev'),'javascript:foo'])assert.equal(save({...base,url}).ok,false);
  assert.equal(save({...base,active:true,people:[]}).ok,false);
  assert.equal(save({...base,people:['locked']}).ok,false);
  const draft=save(base).report;
  assert.ok(draft.id);
  assert.equal(listing(b,'sales').code,'denied');
  assert.equal(request('open',b,'sales',draft).ok,false);
  const published=save({...draft,active:true}).report;
  assert.equal(save(draft).code,'conflict');
  assert.equal(save(base).ok,false);
  const view=listing(b,'sales');
  assert.equal(view.reports[0].id,draft.id);
  assert.equal(view.directory,undefined);
  assert.equal(view.reports[0].people,undefined);
  assert.equal(view.reports[0].url,undefined);
  assert.equal(listing(c,'media').code,'denied');
  assert.equal(request('open',c,'media',published).ok,false);
  assert.equal(request('open',b,'sales',published).url,link);
  users[3][4]='Locked';
  assert.equal(request('open',b,'sales',published).ok,false);
  users[3][4]='Active';
  const hidden=save({...published,active:false}).report;
  assert.equal(request('open',b,'sales',published).ok,false);
  assert.equal(request('open',a,'admin',hidden).url,link);
  delete properties['TK_REPORT_10341_'+draft.id];
  console.log('PASS: report drafts, assigned staff, invalid URLs, conflict, lock, revoke and no leaked URLs.');
}
{
  const admin = login('admin').token, staff = login('denied').token;
  const catalog = post('tool_catalog');
  assert.equal(catalog.notes,true);
  {
  const note = {id:crypto.randomUUID(),at:1,key:'random',kind:'work',text:'=1+1',done:false};
  const notes = fields => post('tool_notes',{token:staff,owner:'denied',...fields});
  assert.equal(notes({token:null}).ok,false);
  assert.equal(notes({owner:'admin'}).ok,false);
  assert.equal(notes({}).revision,0);
  assert.equal(notes({revision:0,notes:[note]}).revision,1);
  assert.equal(notes({}).notes[0].text,note.text);
  assert.equal(notes({token:admin,owner:'admin'}).notes.length,0);
  assert.equal(notes({revision:0,notes:[]}).conflict,true);
  assert.equal(notes({revision:1,notes:[note,note]}).ok,false);
  assert.equal(notes({revision:1,notes:[{...note,text:'x'.repeat(4001)}]}).ok,false);
  sharing = 'anyone';
  assert.equal(notes({}).ok,false);
  sharing = 'private';
  assert.equal(notes({revision:1,notes:[]}).revision,2);
  assert.equal(notes({}).notes.length,0);
  console.log('PASS: private notes, session scope, sharing guard, size, delete and stale revisions.');
  }
  assert.equal(catalog.ai,false);
  assert.equal(post('tool_ai',{token:admin,text:'hello'}).ok,false);
  assert.equal(post('tool_stats',{token:staff}).ok,false);
  const policy = {...catalog.policy,'bao-cao':'vip','ai-video':'off'};
  const config = {revision:0,policy};
  assert.equal(post('tool_save',{...config,token:staff}).ok,false);
  assert.equal(post('tool_save',{...config,token:admin,policy:{...policy,extra:'off'}}).ok,false);
  assert.equal(post('tool_save',{...config,token:admin}).revision,1);
  assert.equal(post('tool_save',{...config,token:admin}).ok,false);
  assert.equal(post('tool_open',{token:staff,key:'bao-cao'}).ok,false);
  assert.equal(post('tool_open',{token:staff,key:'random'}).ok,true);
  assert.equal(post('tool_open',{token:admin,key:'ai-video'}).ok,false);
  assert.equal(post('tool_stats',{token:admin}).usage.random.count,1);
  assert.equal(post('tool_open',{token:login('vip').token,key:'bao-cao'}).ok,true);
  properties.TK_AI_ENABLED = 'true';
  properties.OPENAI_API_KEY = 'mock';
  ctx.Utilities.formatDate = () => '20261225';
  let calls = 0;
  ctx.UrlFetchApp = {fetch(url,opts){
    calls++;
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body = JSON.parse(opts.payload);
    assert.equal(body.store,false);
    if (calls === 1) assert.deepEqual(JSON.parse(body.input),{app:'bao-cao',note:'hello'});
    else {
      assert.match(body.instructions,/Tóm tắt báo cáo ca/);
      assert.deepEqual(JSON.parse(body.input),{app:'bao-cao',note:'shorter',previous:'draft'});
    }
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:'completed',output:[{
      type:'message',content:[{type:'output_text',text:JSON.stringify({key:'bao-cao',text:'draft'})}]
    }]})};
  }};
  const note = {key:'bao-cao',text:'hello'};
  assert.equal(post('tool_ai',{...note,token:staff}).ok,false);
  assert.equal(post('tool_ai',{...note,token:admin,text:'a'.repeat(4001)}).ok,false);
  assert.equal(post('tool_ai',{...note,token:admin}).text,'draft');
  assert.equal(post('tool_ai',{...note,token:admin,task:'__proto__'}).ok,false);
  assert.equal(post('tool_ai',{...note,token:admin,task:'report',previous:'x'.repeat(4001)}).ok,false);
  assert.equal(post('tool_ai',{...note,token:admin,task:'report',text:'shorter',previous:'draft'}).text,'draft');
  properties.TK_AI_USAGE = JSON.stringify({day:'20261225',count:20});
  assert.equal(post('tool_ai',{...note,token:admin}).ok,false);
  delete properties.TK_AI_USAGE;
  users[1][2] = 'TVBH';
  assert.equal(post('tool_ai',{...note,token:admin}).ok,false);
  assert.equal(calls,2);
  users[1][2] = 'Admin';
  delete properties.OPENAI_API_KEY;
  console.log('PASS: tool policy, revocation, counters, AI routing, size and quota limits (mock API).');
}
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
// The old URL must open the reports launcher without loading the VIP repository.
const description = {};
let redirected;
const listeners = [];
const browser = vm.createContext({
  location: { hostname: 'thienkim.id.vn', search: '?module=bi', replace: value => redirected=value },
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
assert.equal(browser.tkGetModule('bi').type,'operations');
assert.equal(browser.tkCanAccess(browser.tkGetModule('bi'),null),false);
assert.ok(browser.adminModules(browser.getSavedUser()).some(row=>row[0]==='operations'));
assert.equal(browser.adminModules(browser.getSavedUser()).some(row => ['vip','reports'].includes(row[0])), false);
Promise.all(listeners.map(listener => listener())).then(() => {
  assert.equal(redirected,'../bi/');
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../pages/module.html'),'utf8'),/vip-data\.js/);
  console.log('PASS: public VIP Data route and Admin shortcuts closed.');
});
console.log('PASS: setup, retry, five pilot groups, external/locked/Family, authentication, search, filtering, downloads, revocation, Drive, duplicate IDs, logout and expiry.');
