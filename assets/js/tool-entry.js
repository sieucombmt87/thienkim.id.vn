// Shared UI guard for static modules. No application data is sent to the login API.
(async function (key, next) {
  try {
    const [user, catalog] = await Promise.all([tkToolIdentity(), tkCatalog()]);
    const app = tkGetAppConfig(catalog.policy).find(a => a.key === key);
    if (!tkAppAllowed(user,app)) {
      return location.replace(user || app?.mode === "off" ? "../?denied=1" : "../../login.html?mode=vip&next=" + (next === "giai-tri" ? next : "app"));
    }
    if(user?.username&&!user.localOnly&&getSavedUser()?.username===user.username){
      window.tkVerifiedViewer=user.username;
      const opened='tk.open:'+user.username+':'+key;
      try{
        const previous=Number(sessionStorage.getItem(opened));
        if(Date.now()-previous>10000)tkTrackAppUse(key,user);
        sessionStorage.setItem(opened,String(Date.now()));
      }catch{}
    }
    document.documentElement.removeAttribute("data-check-tools");
    const raw = sessionStorage.getItem("tk_handoff");
    if (!raw) return;
    sessionStorage.removeItem("tk_handoff");
    const note = JSON.parse(raw);
    if (note?.key !== key || note.owner !== (user?.username || null) ||
        !(note.expires > Date.now()) || typeof note.text !== "string") return;
    const fill = () => {
      const field = document.getElementById(TK_INPUTS[key]);
      if (!field || (field.value.trim() && !confirm("Thay nội dung trong ô này bằng ghi chú đã lưu?"))) return;
      field.value = note.text;
      field.dispatchEvent(new Event("input", {bubbles:true}));
      field.focus();
    };
    if (document.readyState === "complete") fill();
    else window.addEventListener("load",fill,{once:true});
  } catch {
    location.replace("../?denied=1");
  }
})(document.currentScript.dataset.tool, document.currentScript.dataset.next);
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
window.addEventListener("storage", e => {
  if (!e.key || e.key === "tk_user_session") location.reload();
});
