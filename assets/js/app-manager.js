(async function () {
  const el = id => document.getElementById(id);
  const scope = el("scope");
  try {
    const user = await tkToolIdentity();
    if (!user) return location.replace("../login.html?mode=admin&next=manager");
    if (!tkIsAppManager(user)) {
      scope.textContent = "Chỉ tài khoản Admin được chỉnh quyền. Hãy đăng nhập lại bằng tài khoản Admin.";
      const link = document.createElement("a");
      link.href = "../login.html?mode=admin&next=manager";
      link.textContent = "Đổi tài khoản";
      scope.after(link);
      return;
    }
    let catalog = await tkCatalog();
    scope.textContent = catalog.remote ? "Thay đổi áp dụng cho trang Ứng dụng trên mọi thiết bị." :
      "Chỉ lưu trên trình duyệt này. Máy chủ đăng nhập hiện chưa bật đồng bộ quyền.";
    let usage;
    if (catalog.remote) {
      const result = await tkToolRequest("tool_stats",{});
      if (result.ok && result.usage) {
        usage = result.usage;
        el("statsScope").textContent = "Lượt mở từ trang Ứng dụng của tài khoản đã đăng nhập trên các thiết bị, tính từ khi bật đồng bộ.";
      }
    }
    el("manager").hidden = false;
    function render() {
      el("rows").replaceChildren(...tkGetSortedApps(catalog.policy,usage).map((app, i) => {
        const row = document.createElement("div");
        row.className = "entry";
        const icon = new Image();
        icon.src = "../" + app.icon;
        icon.alt = "";
        const info = document.createElement("div");
        const title = document.createElement("b");
        title.textContent = (i+1) + ". " + app.title;
        const count = document.createElement("small");
        count.textContent = tkCountLabel(app);
        info.append(title, count);
        const pick = document.createElement("select");
        pick.name = app.key;
        pick.setAttribute("aria-label", "Quyền " + app.title);
        for (const [value, title] of Object.entries(TK_MODES)) pick.add(new Option(title,value));
        pick.value = app.mode;
        row.append(icon, info, pick);
        return row;
      }));
      el("save").disabled = true;
    }
    render();
    el("rows").onchange = () => {
      el("save").disabled = false;
      el("msg").textContent = "Chưa lưu";
    };
    el("reset").onclick = () => { render(); el("msg").textContent = "Đã bỏ thay đổi."; };
    el("save").onclick = async () => {
      const picks = [...el("rows").querySelectorAll("select")];
      const policy = Object.fromEntries(picks.map(p => [p.name,p.value]));
      const controls = [el("reset"), ...picks];
      for (const c of controls) c.disabled = true;
      el("save").disabled = true;
      el("msg").textContent = "Đang kiểm tra quyền…";
      try {
        const current = await tkToolIdentity();
        if (!tkIsAppManager(current) || current.username !== user.username) throw Error("Cần đăng nhập lại bằng tài khoản Admin.");
        if (catalog.remote) {
          const result = await tkToolRequest("tool_save", {policy,revision:catalog.revision});
          if (!result.ok) throw Error(result.error || "Không lưu được quyền.");
          catalog = {...result, remote:true};
        } else {
          if (JSON.stringify(tkStored("tk_app_config")) !== JSON.stringify(catalog.policy)) {
            throw Error("Quyền đã thay đổi ở tab khác. Hãy tải lại trang.");
          }
          localStorage.setItem("tk_app_config", JSON.stringify(policy));
          catalog.policy = policy;
        }
        el("msg").textContent = catalog.remote ? "Đã lưu trên máy chủ." : "Đã lưu trên trình duyệt này.";
      } catch (error) {
        el("msg").textContent = error.message;
        el("save").disabled = false;
      } finally {
        for (const c of controls) c.disabled = false;
      }
    };
    await tkAppSuggestions(el("suggestions"));
  } catch (error) { scope.textContent = error.message; }
})();
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
window.addEventListener("storage", e => { if (!e.key || e.key === "tk_user_session") location.reload(); });
