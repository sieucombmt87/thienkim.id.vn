// =============================================
// TK Auth Helpers - exposes session/user APIs to window
// Loaded on every page that needs to read the saved user.
// =============================================

(function() {
  const STORAGE_KEY = "tk_user_session";

  function getSavedUser() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const u = JSON.parse(raw);
      if (!u || !u.username) return null;
      return u;
    } catch (e) {
      return null;
    }
  }

  function saveUser(user, remember) {
    if (!user || !user.username) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      if (remember) {
        localStorage.setItem(STORAGE_KEY + "_remember", "1");
      } else {
        localStorage.removeItem(STORAGE_KEY + "_remember");
      }
    } catch (e) {
      console.warn("saveUser failed", e);
    }
  }

  const TOKEN_KEY = "tk_session_token";

  function getSessionToken() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
  }

  // Legacy login is only a tab-local UI identity. Never use it for privileged APIs.
  const LEGACY_KEY = "tk_tools_tab";
  function legacyUser() {
    try {
      const record = JSON.parse(sessionStorage.getItem(LEGACY_KEY));
      const age = Date.now() - record.at;
      if (age >= 0 && age < 8 * 3600000 && record.user.username === getSavedUser()?.username &&
          record.user.status.toLowerCase() === "active" && !getSessionToken()) {
        return { ...record.user, localOnly: true };
      }
    } catch (_) {}
    return null;
  }

  window.tkLegacyUser = legacyUser;
  window.tkToolIdentity = async () => getSessionToken() ? verifySession() : legacyUser();
  window.tkToolRequest = (action, fields) => apiVipRequest(getSessionToken(), action, fields);

  function clearMediaSession() {
    let session;
    try { session = JSON.parse(sessionStorage.getItem("tk_media_session")); } catch {}
    sessionStorage.removeItem("tk_media_session");
    if (session?.token && typeof tkMediaRequest === "function") {
      tkMediaRequest({action:"logout",token:session.token}).catch(()=>{});
    }
  }
  function saveSession(user, token, remember) {
    clearMediaSession();
    sessionStorage.removeItem(LEGACY_KEY);
    sessionStorage.removeItem("tk_handoff");
    if (!token) sessionStorage.setItem(LEGACY_KEY, JSON.stringify({user, at:Date.now()}));
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    saveUser(user, remember);
  }

  async function verifySession() {
    const token = getSessionToken();
    if (!token) return null;
    const result = await apiSession(token);
    return result.ok ? result.user : null;
  }

  async function logoutSession() {
    const token = getSessionToken();
    clearUser();
    if (token) await apiSession(token, "logout");
  }

  function clearUser() {
    try {
      clearMediaSession();
      sessionStorage.removeItem(LEGACY_KEY);
      sessionStorage.removeItem("tk_handoff");
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY + "_remember");
      localStorage.removeItem("tk_vip_session");
    } catch (e) {}
  }

  const ROLE_LABELS = {
    admin: "ADMIN GATEWAY",
    vip: "KHO BÁU VIP",
    sales: "TAP HOA CHOT DON",
    boss: "Boss",
    leader: "Leader",
    family: "Family",
    truong_ca: "Truong ca",
    tvbh: "TVBH"
  };

  // Expose to window
  window.getSavedUser = getSavedUser;
  window.saveUser = saveUser;
  window.clearUser = clearUser;
  window.saveSession = saveSession;
  window.verifySession = verifySession;
  window.requestVipData = (action, fields) => apiVipRequest(getSessionToken(), action, fields);
  window.logoutSession = logoutSession;
  window.ROLE_LABELS = ROLE_LABELS;
})();