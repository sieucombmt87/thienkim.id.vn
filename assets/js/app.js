document.addEventListener("DOMContentLoaded", () => {
  const user = typeof getSavedUser === "function" ? getSavedUser() : null;
  const logout = document.getElementById("logoutBtn");
  const adminStar = document.getElementById("adminStar");

  function canGoAdmin(u){
    if(!u) return false;
    return u.capabilities?.admin === true || window.tkLegacyUser?.()?.role?.toLowerCase() === "admin";
  }

  if(user){
    if(logout) logout.classList.remove("hidden");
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
