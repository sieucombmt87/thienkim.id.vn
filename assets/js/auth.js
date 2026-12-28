document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode") || "vip";
  const next = params.get("next") || "";
  const media = next === "giai-tri" && mode === "vip" && !!TK_MEDIA_API;

  const modeChip = document.getElementById("loginModeChip");
  const loginStar = document.getElementById("loginStarLogo");
  const form = document.getElementById("loginForm");
  const msg = document.getElementById("loginMessage");
  const clock = document.getElementById("adminLoginClock");

  const MODE_LABELS = {
    admin: "ADMIN GATEWAY",
    vip: "CỔNG ĐĂNG NHẬP",
    sales: "CỔNG ĐĂNG NHẬP"
  };

  if(modeChip){
    modeChip.textContent = next === "bi" ? "VẬN HÀNH - 10341" : media ? "GIẢI TRÍ · TÀI KHOẢN THIÊN KIM" : MODE_LABELS[mode] || "THIENKIM LOGIN";
  }

  // Logo ngôi sao trong cổng VIP/Sales sẽ chuyển thẳng sang cổng Admin.
  // Ở cổng Admin thì click logo chỉ làm sáng lại form.
  if(loginStar){
    loginStar.addEventListener("click", () => {
      if(mode === "vip" || mode === "sales"){
        location.href = "login.html?mode=admin";
      }else{
        loginStar.classList.add("pulse");
        setTimeout(() => loginStar.classList.remove("pulse"), 650);
      }
    });
  }

  function updateClock(){
    if(!clock) return;
    const now = new Date();
    clock.textContent = "🕒 " + now.toLocaleTimeString("vi-VN");
  }

  updateClock();
  setInterval(updateClock, 1000);

  if(!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if(!msg) return;
    msg.className = "login-message";
    msg.textContent = "Đang kết nối Google Sheet...";

    try{
      const username = document.getElementById("username").value.trim();
      const password = document.getElementById("password").value;
      const remember = document.getElementById("remember").checked;

      const data = media
        ? await tkMediaRequest({action:"login", username, password})
        : await apiLogin(username, password);
      if (media && (!data.ok || !data.user?.username || !/^[a-f0-9]{64}$/.test(data.mediaToken))) {
        msg.className = "login-message error";
        msg.textContent = data.code === "denied" ? "Kiểm tra tài khoản, mật khẩu và quyền Giải trí." :
          data.code === "slow" ? "Vui lòng chờ hai phút rồi thử lại." : "Chưa kết nối được thư viện. Hãy thử lại sau.";
        return;
      }

      if(!data.ok){
        msg.className = "login-message error";
        msg.textContent = data.error || "Đăng nhập thất bại.";
        return;
      }

      const admin = data.token ? data.user.capabilities?.admin === true :
        String(data.user.role).trim().toLowerCase() === "admin";
      if((mode === "admin" || next === "manager") && !admin){
        msg.className = "login-message error";
        msg.textContent = "Cổng này chỉ dành cho Admin.";
        return;
      }

      saveSession(data.user, data.token, remember);
      if (media) sessionStorage.setItem("tk_media_session", JSON.stringify({
        owner:data.user.username, token:data.mediaToken, until:Date.now()+21600000
      }));
      msg.className = "login-message success";
      msg.textContent = "Đăng nhập thành công. Đang chuyển trang...";

      setTimeout(() => {
        if(next === "giai-tri"){
          location.href = "apps/giai-tri/";
        }else if(next === "app"){
          location.href = "apps/index.html";
        }else if(next === "bi"){
          location.href = "bi/index.html";
        }else if(next === "manager" && admin){
          location.href = "admin/app-manager.html";
        }else if(admin){
          location.href = "admin/index.html";
        }else{
          location.href = "index.html";
        }
      }, 650);
    }catch(err){
      msg.className = "login-message error";
      console.error('[AUTH DEBUG] CATCH err:', err);
      msg.textContent = "Không kết nối được dịch vụ đăng nhập. Vui lòng thử lại."; console.error(err);
    }
  });
});
