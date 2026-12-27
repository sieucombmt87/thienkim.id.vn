document.addEventListener("DOMContentLoaded", () => {
  const user = typeof getSavedUser === "function" ? getSavedUser() : null;
  const logout = document.getElementById("logoutBtn");
  const badge = document.getElementById("roleBadge");
  const adminStar = document.getElementById("adminStar");

  function canGoAdmin(u){
    if(!u) return false;
    return u.capabilities?.admin === true || window.tkLegacyUser?.()?.role?.toLowerCase() === "admin";
  }

  if(user){
    if(logout) logout.classList.remove("hidden");
    if(badge){
      const labels = (typeof ROLE_LABELS === "object" && ROLE_LABELS) || {};
      const label = labels[user.role] || user.role || "User";
      badge.textContent = `${label} • ${user.full_name || user.username}`;
      badge.classList.remove("hidden");
      if(canGoAdmin(user)){
        badge.classList.add("admin-return-chip");
        badge.title = "Quay lại trang Admin";
        badge.addEventListener("click", () => location.href = "admin/index.html");
      }
    }

    document.getElementById("enter").hidden = true;
  }

  if(logout){
    logout.addEventListener("click", async () => {
      await logoutSession();
      localStorage.removeItem("tk_vip_session");
      location.href = "index.html";
    });
  }

  if(adminStar){
    adminStar.addEventListener("click", () => {
      if(canGoAdmin(getSavedUser())) location.href = "admin/index.html";
      else location.href = "login.html?mode=admin";
    });
  }

});
