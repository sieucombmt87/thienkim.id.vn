// Chỉ mở bản thử trên máy phát triển với URL Apps Script riêng.
const TK_MODULE_STATUS = Object.freeze({
  academy: false,
  store: false,
  bi: ["localhost", "127.0.0.1", "[::1]"].includes(globalThis.location?.hostname)
    && !!globalThis.TK_LOCAL_CONFIG?.TK_GOOGLE_SHEET_API_EXEC
});

const TK_MODULES = {
  me: {
    title: "Flex Profile Chủ Tịch 😎",
    domain: "me.thienkim.id.vn",
    description: "Trang giới thiệu bản thân, hành trình, sở thích, hình ảnh và portfolio của Thiên Kim.",
    access: "public",
    type: "profile"
  },
  academy: {
    title: "Vũ Trụ Cày Cuốc 📚",
    domain: "academy.thienkim.id.vn",
    url: "/apps/edu-lab/",
    description: "Khu vực học tập: tài liệu, ghi chú, khóa học, SOP và nội dung đào tạo.",
    access: "public",
    enabled: TK_MODULE_STATUS.academy,
    type: "academy"
  },
  bi: {
    title: "Kho Báu VIP 🔐",
    domain: "bi.thienkim.id.vn",
    description: "Khu dữ liệu VIP, dashboard, báo cáo và dữ liệu quan trọng theo phân quyền.",
    access: "login",
    enabled: TK_MODULE_STATUS.bi,
    type: "bi"
  },
  store: {
    title: "Tạp Hóa Chốt Đơn 🛒",
    domain: "store.thienkim.id.vn",
    description: "Khu bán hàng: nước hoa, son, combo, phân phối và quản lý đơn.",
    access: "login",
    enabled: TK_MODULE_STATUS.store,
    type: "store"
  },
  app: {
    title: "Bảo Bối Mì Ăn Liền 🛠️",
    domain: "app.thienkim.id.vn",
    description: "App Center dùng nhanh: báo cáo, kiểm quỹ, QR, random, bài test và nhiều tiện ích khác.",
    access: "public",
    type: "app"
  },
  vault: {
    title: "Vault",
    domain: "vault.thienkim.id.vn",
    description: "Kho dữ liệu đặc quyền. Chỉ user 0947924444 được nhìn thấy và truy cập.",
    access: "vault",
    type: "vault"
  },
  admin: {
    title: "Admin",
    domain: "admin.thienkim.id.vn",
    description: "Khu quản trị hệ thống dành riêng cho Admin.",
    access: "admin",
    type: "admin"
  },
  reserve: {
    title: "Kho Dự Trữ",
    domain: "reserve.thienkim.id.vn",
    description: "Danh sách các miền con chưa sử dụng và các module tương lai để không bị quên.",
    access: "admin",
    type: "reserve"
  },
  crm: {
    title: "CRM",
    domain: "crm.thienkim.id.vn",
    description: "Quản lý khách hàng, lịch sử chăm sóc, phân loại lead và pipeline bán hàng.",
    access: "admin",
    type: "reserveItem"
  },
  ai: {
    title: "AI",
    domain: "ai.thienkim.id.vn",
    description: "Công cụ AI, prompt, trợ lý nội bộ và automation.",
    access: "admin",
    type: "reserveItem"
  },
  erp: {
    title: "ERP",
    domain: "erp.thienkim.id.vn",
    description: "Quản trị vận hành, kho, tài chính và quy trình nội bộ.",
    access: "admin",
    type: "reserveItem"
  },
  hr: {
    title: "HR",
    domain: "hr.thienkim.id.vn",
    description: "Nhân sự, ca làm, KPI, đào tạo và hồ sơ đội ngũ.",
    access: "admin",
    type: "reserveItem"
  },
  wiki: {
    title: "Wiki",
    domain: "wiki.thienkim.id.vn",
    description: "Kho tri thức nội bộ, checklist, hướng dẫn và tài liệu chuẩn.",
    access: "admin",
    type: "reserveItem"
  }
};

const TK_APP_TOOLS = [
  { key:"kho-phan-mem", title:"Kho Phần Mềm", desc:"Lưu trữ & chia sẻ phần mềm Android, Windows dễ dàng.", icon:"assets/images/app-icons/kho-phan-mem.svg", vip:false },
  { key:"random", title:"Random Race", desc:"Mở trò chơi đua ngẫu nhiên cho đội nhóm.", icon:"assets/images/app-icons/random-race.svg", vip:false },
  { key:"bao-cao", title:"Báo Cáo", desc:"Tổng hợp nhanh báo cáo ngày, tuần, tháng.", icon:"assets/images/app-icons/bao-cao.jpg", vip:false },
  { key:"bai-test", title:"Bài Test", desc:"Nhập câu hỏi trắc nghiệm, chọn đáp án và xem điểm.", icon:"assets/images/app-icons/bai-test.jpg", vip:false },
  { key:"bau-cua", title:"Bầu Cua", desc:"Mini game/tiện ích random vui vẻ cho đội nhóm.", icon:"assets/images/app-icons/bau-cua.jpg", vip:false },
  { key:"doc-truyen", path:"giai-tri", title:"Giải trí", desc:"Đọc truyện, nghe truyện audio, nghe nhạc và xem phim từ Google Drive.", icon:"apps/giai-tri/icon.svg", vip:true },
  { key:"kiem-ke", title:"Kiểm kê chung", desc:"Tạo kỳ từ Excel, vào bằng QR, kiểm theo kệ và theo dõi trên Google Sheets.", icon:"apps/kiem-ke/icon.svg", vip:false },
  { key:"qr-code", title:"QR Code", desc:"Tạo và quét mã QR, mã vạch, chạy danh sách mã.", icon:"assets/images/app-icons/qr-code.jpg", vip:true, feature_column:"qr_code" },
  { key:"kiem-quy", title:"Kiểm Quỹ", desc:"Kiểm quỹ nhanh, mobile mode, voice count và lịch sử.", icon:"assets/images/app-icons/kiem-quy.jpg", vip:true, feature_column:"kiem_quy" },
  { key:"tinh-tra-gop", title:"Tính Trả Góp", desc:"Tính khoản trả góp, lãi suất và kế hoạch thanh toán.", icon:"assets/images/app-icons/tinh-tra-gop.jpg", vip:true, feature_column:"tinh_tra_gop" },
  { key:"ai-video", title:"AI Video", desc:"Tạo prompt video/hình ảnh bán hàng bằng Gemini/Grok.", icon:"assets/images/app-icons/create-video.jpg", vip:true, feature_column:"ai_video" },
  { key:"ai-prompt", title:"AI Prompt", desc:"Soạn câu lệnh AI theo mục tiêu, dữ liệu và phong cách.", icon:"assets/images/app-icons/ai-prompt.jpg", vip:true, feature_column:"ai_prompt" },
  { key:"image-prompt", title:"Prompt từ Ảnh", desc:"Upload ảnh mẫu, AI đọc nội dung, tạo prompt để bạn đưa sang ChatGPT/Gemini/Grok.", icon:"assets/images/app-icons/ai-prompt.jpg", vip:true, feature_column:"image_prompt" }
];

const TK_RESERVE_DOMAINS = [
  { domain:"crm.thienkim.id.vn", module:"CRM", status:"Dự trữ", note:"Quản lý khách hàng và pipeline." },
  { domain:"ai.thienkim.id.vn", module:"AI", status:"Dự trữ", note:"AI tools, prompt, automation." },
  { domain:"erp.thienkim.id.vn", module:"ERP", status:"Dự trữ", note:"Vận hành, kho, tài chính." },
  { domain:"hr.thienkim.id.vn", module:"HR", status:"Dự trữ", note:"Nhân sự, ca làm, KPI." },
  { domain:"wiki.thienkim.id.vn", module:"Wiki", status:"Dự trữ", note:"Kho tri thức nội bộ." },
  { domain:"docs.thienkim.id.vn", module:"Docs", status:"Tương lai", note:"Tài liệu chính thức." },
  { domain:"media.thienkim.id.vn", module:"Media", status:"Tương lai", note:"Hình ảnh, video, brand kit." },
  { domain:"team.thienkim.id.vn", module:"Team", status:"Tương lai", note:"Không gian đội nhóm." },
  { domain:"lab.thienkim.id.vn", module:"Lab", status:"Tương lai", note:"Thử nghiệm sản phẩm/module mới." }
];

function tkGetModule(key){
  return TK_MODULES[key] || null;
}

function tkCanAccess(module, user){
  if(!module || module.enabled === false) return false;

  const username = String(user?.username || "").toLowerCase();
  const role = String(user?.role || "").toLowerCase();

  // Vault: chỉ user 0947924444
  if(module.access === "vault"){
    return !!user && username === "0947924444";
  }

  // Family: được viết/sửa Flex Profile và Academy, xem app public
  if(user && role === "family"){
    return ["profile","academy","app"].includes(module.type) || module.access === "public";
  }

  if(module.access === "public") return true;
  if(module.access === "login") return !!user;
  if(module.access === "admin") return !!user && role === "admin";
  return false;
}

// Public HTML is a launcher. Privileged actions always re-check the server session.
const TK_TOOL_REMOTE = true; // Authenticated writes require a server session.
const TK_MODES = Object.freeze({public:"Công khai", member:"Đã đăng nhập", vip:"VIP hoặc được cấp", admin:"Chỉ Admin", off:"Tạm ẩn"});
const TK_INPUTS = Object.freeze({"bao-cao":"content", "ai-prompt":"data", "ai-video":"shortDesc",
  "image-prompt":"imageNote", "qr-code":"createInput"});
const TK_APP_ALIAS = {"giai-tri":"doc-truyen","random-race":"random","create-video":"ai-video"};

function tkStored(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}

function tkIsAppManager(user) {
  return user?.role?.trim().toLowerCase() === "admin" &&
    (user.capabilities?.admin === true || user.localOnly === true);
}
function tkIsAdminBackUser(user) { return tkIsAppManager(user); }

function tkAppAllowed(user, app) {
  if (!app || app.mode === "off") return false;
  if (app.mode === "public" || tkIsAppManager(user)) return true;
  if (!user || app.mode === "admin") return false;
  if (app.mode === "member") return true;
  const yes = value => ["y","yes","1","true","vip","active","có","co"].includes(String(value).trim().toLowerCase());
  return app.mode === "vip" && (["vip","boss"].includes(user.role?.trim().toLowerCase()) ||
    yes(user.vip_access) || !!app.feature_column && yes(user[app.feature_column]) ||
    app.key === "ai-video" && yes(user.create_video));
}

function tkGetAppConfig(policy = {}) {
  return TK_APP_TOOLS.map(app => {
    const alias = Object.keys(TK_APP_ALIAS).find(key => TK_APP_ALIAS[key] === app.key);
    const record = policy[app.key] ?? policy[alias];
    const mode = typeof record === "string" && Object.hasOwn(TK_MODES, record)
      ? record : (typeof record?.vip === "boolean" ? record.vip : app.vip) ? "vip" : "public";
    return {...app, mode};
  });
}

// All devices read the published catalog. Old per-browser overrides never change access.
function tkValidCatalog(record) {
  return record && Number.isSafeInteger(record.revision) && record.revision >= 0 &&
    record.policy && Object.keys(record.policy).length === TK_APP_TOOLS.length &&
    TK_APP_TOOLS.every(({key}) => typeof record.policy[key] === "string" && Object.hasOwn(TK_MODES,record.policy[key]));
}

async function tkCatalog() {
  let result;
  if (TK_TOOL_REMOTE) {
    result = await apiVipRequest(null, "tool_catalog");
    if (!result.ok) throw new Error("Máy chủ chưa trả quyền ứng dụng. Vui lòng tải lại.");
  } else {
    const reply = await fetch("/config/tool-policy.json",{cache:"no-store",credentials:"omit"});
    if (!reply.ok) throw new Error("Chưa đọc được quyền chung. Kiểm tra kết nối rồi tải lại.");
    result = await reply.json();
  }
  if (!tkValidCatalog(result)) throw new Error("Danh mục quyền chưa khớp với phiên bản ứng dụng. Hãy tải lại trang.");
  return {...result, remote:TK_TOOL_REMOTE};
}

function tkUsageKey(user){
  return user?.username&&!user.localOnly ? "tk.usage.user:"+user.username : "tk_app_usage";
}
function tkReadUsage(user) {
  const usage = {};
  for (const [key, value] of Object.entries(tkStored(tkUsageKey(user)))) {
    const id = TK_APP_ALIAS[key] || key;
    if (!TK_APP_TOOLS.some(a => a.key === id)) continue;
    const count = value?.count ?? value;
    if (!Number.isSafeInteger(count) || count < 0) continue;
    const previous = usage[id] || {count:0, last_used:0};
    usage[id] = {count:previous.count + count,
      last_used:Math.max(previous.last_used, Number(value?.last_used) || 0)};
  }
  return usage;
}

function tkTrackAppUse(key,user) {
  const usage = tkReadUsage(user);
  usage[key] = {count:(usage[key]?.count || 0) + 1, last_used:Date.now()};
  try { localStorage.setItem(tkUsageKey(user), JSON.stringify(usage)); } catch {}
}

function tkGetSortedApps(policy, usage = tkReadUsage()) {
  return tkGetAppConfig(policy).map(app => ({...app, count:usage[app.key]?.count || 0,
    last:usage[app.key]?.last_used || 0})).sort((a,b) => b.count - a.count || b.last - a.last);
}

function tkCountLabel(app) {
  return app.count ? app.count.toLocaleString("vi-VN") + " lượt mở" : "Chưa ghi nhận";
}
