// Run with node scripts/check-tools.cjs from the site root. Uses synthetic browser state.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = new Map(), tab = new Map();
const store = map => ({
  getItem:k => map.get(k) ?? null, setItem:(k,v) => map.set(k,v), removeItem:k => map.delete(k)
});
const context = vm.createContext({localStorage:store(data),sessionStorage:store(tab)});
context.window = context;
const run = code => vm.runInContext(code,context);
for (const f of ["config/modules.js","assets/js/tk-auth.js"]) run(fs.readFileSync(f,"utf8"));
run(fs.readFileSync("assets/js/app-suggestions.js","utf8"));
assert.deepEqual([...context.tkNewSuggestions(["random-race","random","edu-lab","create-video",
  "kiem-quy","giai-tri","tool-moi","tool-moi","../hidden",42])],["tool-moi"]);
const tools = run("TK_APP_TOOLS"), inputs = run("TK_INPUTS");
assert.equal(new Set(tools.map(a=>a.key)).size,tools.length);
for (const app of tools) {
  assert.ok(fs.existsSync(app.icon),app.icon);
  const html = fs.readFileSync("apps/"+(app.path||app.key)+"/index.html","utf8");
  if (app.key !== "kiem-ke") assert.ok(html.includes('data-tool="'+app.key+'"'),app.key);
  if (inputs[app.key]) assert.ok(html.includes('id="'+inputs[app.key]+'"'),app.key);
}
const media=tools.find(x=>x.key==="doc-truyen");
assert.equal(media.title,"Giải trí");
assert.equal(media.path,"giai-tri");
for(const f of ["index.html","giai-tri.html"]){
  assert.ok(fs.readFileSync("apps/doc-truyen/"+f,"utf8").includes('location.replace("../giai-tri/")'));
}
const script = vm.createContext({});
vm.runInContext(fs.readFileSync("apps-script/Code.gs","utf8"),script);
const defaults = vm.runInContext("TOOL_DEFAULTS_",script);
assert.equal(Object.keys(defaults).length,tools.length);
const published = JSON.parse(fs.readFileSync("config/tool-policy.json","utf8"));
assert.ok(context.tkValidCatalog(published));
assert.deepEqual(Object.keys(defaults).sort(),Object.keys(published.policy).sort());
assert.ok(!context.tkValidCatalog({...published,policy:{...published.policy,extra:"off"}}));
const admin = {username:"A",role:"Admin",status:"active"};
const user = {username:"B",role:"TVBH",status:"active"};
const vip = {...user,role:"VIP"};
context.saveUser(admin,true);
assert.equal(context.tkLegacyUser(),null);
context.saveSession(admin,null,false);
assert.equal(context.tkIsAppManager(context.tkLegacyUser()),true);
context.saveSession(user,null,false);
assert.equal(context.tkIsAppManager(context.tkLegacyUser()),false);
context.clearUser();
assert.equal(context.tkLegacyUser(),null);
const allow = context.tkAppAllowed;
assert.equal(allow(null,{mode:"member"}),false);
assert.equal(allow(user,{mode:"member"}),true);
assert.equal(allow(user,{mode:"vip"}),false);
assert.equal(allow({...user,qr_code:"Y"},{mode:"vip",feature_column:"qr_code"}),true);
assert.equal(allow(vip,{mode:"admin"}),false);
assert.equal(allow(vip,{mode:"vip"}),true);
assert.equal(allow({...admin,capabilities:{admin:true}},{mode:"off"}),false);
data.set("tk_app_config",JSON.stringify({"bao-cao":{vip:true,title:"ignore",key:"x"}}));
assert.equal(context.tkGetAppConfig(context.tkStored("tk_app_config")).find(a=>a.key==="bao-cao").mode,"vip");
data.set("tk_app_usage",JSON.stringify({random:{count:2,last_used:1},"random-race":5,"ai-video":6,"ai-prompt":"[object Object]111"}));
assert.equal(context.tkGetSortedApps()[0].count,7);
context.tkTrackAppUse("ai-video");
assert.equal(context.tkGetSortedApps()[0].key,"ai-video");
assert.equal(context.tkGetSortedApps()[0].count,7);
assert.equal(context.tkGetSortedApps().find(a=>a.key==="ai-prompt").count,0);
console.log("PASS: "+tools.length+" tool modules, icons, note targets, server defaults, roles, logout and usage migration.");
