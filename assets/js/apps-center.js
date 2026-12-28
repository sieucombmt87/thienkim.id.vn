(async function () {
  const el = id => document.getElementById(id);
  const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("đ","d");
  const signIn = "../login.html?mode=vip&next=app";
  const loginFor = app => app.path === "giai-tri" ? "../login.html?mode=vip&next=giai-tri" : signIn;
  const urlFor = app => "./" + (app.path || app.key) + "/";
  const account = el("account");
  try {
    const [user, catalog] = await Promise.all([tkToolIdentity(), tkCatalog()]);
    let apps = tkGetSortedApps(catalog.policy,tkReadUsage(user)).filter(a => a.mode !== "off");
    if (tkIsAppManager(user)) {
      el("manage").textContent = "Chỉnh quyền";
      el("manage").href = "../admin/app-manager.html";
    }
    if (user) {
      el("login").textContent = "Đăng xuất";
      el("login").href = "./";
      el("login").onclick = async event => { event.preventDefault(); await logoutSession(); location.replace("./"); };
    }
    account.textContent = (user ? (user.full_name || user.username) + " · " + user.role : "Khách") +
      (location.search.includes("denied") ? " · Bạn chưa được cấp quyền mở ứng dụng này." : "");
    let opening = false;
    async function launch(event, app, text) {
      event?.preventDefault();
      if (opening) return;
      opening = true;
      try { await openTool(app, text); }
      finally { opening = false; }
    }
    async function openTool(app, text) {
      const [current, settings] = await Promise.all([tkToolIdentity(), tkCatalog()]);
      if (current?.username !== user?.username) return location.reload();
      const item = tkGetAppConfig(settings.policy).find(a => a.key === app.key);
      if (!tkAppAllowed(current, item)) {
        if (!current && item.mode !== "off") return location.assign(loginFor(item));
        account.textContent = "Bạn chưa được cấp quyền mở " + app.title + ".";
        account.scrollIntoView({block:"center"});
        return;
      }
      if (sessionStorage.getItem("tk_handoff")) sessionStorage.removeItem("tk_handoff");
      if (text && TK_INPUTS[app.key]) {
        sessionStorage.setItem("tk_handoff",JSON.stringify({key:app.key, owner:user?.username || null,
          text, expires:Date.now()+120000}));
      }
      if (settings.remote && current) {
        const result = await tkToolRequest("tool_open",{key:item.key});
        if (!result.ok) throw Error(result.error || "Hãy đăng nhập lại.");
      }
      if(!current || current.localOnly) tkTrackAppUse(item.key);
      location.assign(urlFor(item));
    }
    function render() {
      const search = normalize(el("search").value.trim());
      const filter = el("filter").value;
      const list = apps.filter(a => normalize([a.title,a.key,a.desc].join(" ")).includes(search) &&
        ({all:true, allowed:tkAppAllowed(user,a), used:a.count>0, unused:!a.count})[filter]);
      el("summary").textContent = list.length + "/" + apps.length +
        " ứng dụng · Xếp theo lượt mở từ trang này trên trình duyệt hiện tại, từ nhiều đến ít.";
      el("cards").replaceChildren(...list.map(app => {
        const allowed = tkAppAllowed(user,app);
        const card = document.createElement("a");
        card.href = allowed ? urlFor(app) : loginFor(app);
        card.dataset.key = app.key;
        const header = document.createElement("div");
        const footer = document.createElement("div");
        header.className = footer.className = "row";
        const icon = new Image();
        icon.src = "../"+app.icon;
        icon.alt = "";
        const badge = document.createElement("span");
        badge.className = "badge" + (allowed ? "" : " lock");
        badge.textContent = TK_MODES[app.mode];
        const title = document.createElement("b");
        title.textContent = app.title;
        const desc = document.createElement("span");
        desc.textContent = app.desc;
        const count = document.createElement("span");
        count.textContent = tkCountLabel(app);
        footer.append(count, allowed ? "Mở →" : user ? "Chưa có quyền" : "Đăng nhập →");
        header.append(icon,badge);
        card.append(header,title,desc,footer);
        card.onclick = e => launch(e,app).catch(error => {account.textContent = error.message;});
        return card;
      }));
      if (!list.length) el("cards").textContent = "Không có app phù hợp. Thử bỏ bộ lọc hoặc đổi từ khóa.";
    }
    el("search").value = (new URLSearchParams(location.search).get("q") || "").slice(0,80);
    el("search").oninput = el("filter").onchange = render;
    render();
    const refreshTargets = tkNotes(user, apps.filter(a => tkAppAllowed(user,a)), catalog, (app,text) => launch(null, app, text));
    let refreshing = false;
    async function refresh() {
      if (document.hidden || refreshing || opening) return;
      refreshing = true;
      try {
        const latest = await tkCatalog();
        if (latest.revision !== catalog.revision || JSON.stringify(latest.policy) !== JSON.stringify(catalog.policy)) {
          Object.assign(catalog,latest);
          apps = tkGetSortedApps(catalog.policy,tkReadUsage(user)).filter(a => a.mode !== "off");
          render();
          refreshTargets(apps.filter(a => tkAppAllowed(user,a)));
        }
      } catch { account.textContent = "Chưa kiểm tra được quyền mới. Hãy kiểm tra kết nối."; }
      finally { refreshing = false; }
    }
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    if (!catalog.remote) setInterval(refresh,60000);
  } catch (error) { account.textContent = error.message; }
})();
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
window.addEventListener("storage", e => {
  if (!e.key || ["tk_user_session","tk_app_usage"].includes(e.key)||e.key.startsWith("tk.usage.user:")) location.reload();
});
