function tkNotes(user, apps, catalog, launch) {
  const el = id => document.getElementById(id);
  const box = el("draft"), target = el("target"), kind = el("kind");
  const owner = user ? "user:" + user.username : "guest";
  const storage = "tk_notes_v1:" + owner;
  const current = () => tkStored(storage);
  const saved = current();
  let notes = Array.isArray(saved.notes) ? saved.notes : [];
  let editing = saved.editing || null;
  let manual = saved.manual || "";
  let version = saved.version;
  const status = text => { el("noteStatus").textContent = text; };
  const find = key => apps.find(a => a.key === key);
  const rules = [
    ["kiem-ke", /kiem ke|ton kho|kiem kho|imei/], ["kiem-quy", /kiem quy|tien mat/],
    ["tinh-tra-gop", /tra gop|lai suat/], ["qr-code", /\bqr\b|ma vach|barcode/],
    ["bai-test", /trac nghiem|bai test|cau hoi/], ["bao-cao", /bao cao|doanh so|doanh thu/],
    ["ai-video", /video|kich ban|clip/], ["image-prompt", /\banh\b|hinh minh hoa/],
    ["doc-truyen", /doc truyen/], ["kho-phan-mem", /phan mem/],
    ["ai-prompt", /prompt|bai dang|noi dung|quang cao|caption/]
  ];
  function suggest() {
    const text = box.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("đ","d");
    const match = rules.find(([key, regex]) => find(key) && regex.test(text));
    target.value = manual || match?.[0] || "";
    const canFill = !!TK_INPUTS[target.value];
    el("send").disabled = !target.value || !box.value.trim() || kind.value === "idea";
    el("send").textContent = canFill ? "Lưu và điền vào app" : "Lưu và mở app";
    el("saveNote").textContent = editing ? "Cập nhật ghi chú" : "Lưu ghi chú";
    el("draftStatus").textContent = (manual ? "Đã chọn app" : target.value ? "Gợi ý theo từ khóa" : "Chọn app sau cũng được") +
      (target.value && !canFill ? " · App này không tự điền" : "");
  }

  function persist() {
    try {
      if (current().version !== version) {
        status("Ghi chú đã thay đổi ở tab khác. Sao chép nội dung rồi tải lại để tránh ghi đè.");
        return false;
      }
      const next = (version || 0) + 1;
      localStorage.setItem(storage, JSON.stringify({notes, draft:box.value, kind:kind.value, manual, editing, version:next}));
      version = next;
      return true;
    } catch {
      status("Không lưu được trên máy. Hãy sao chép nội dung trước khi rời trang.");
      return false;
    }
  }
  function show(open, focus) {
    el("capture").hidden = !open;
    el("quick").setAttribute("aria-expanded",String(open));
    if (open && focus) box.focus();
    if (!open && location.hash === "#ghinhan") history.replaceState(null,"",location.pathname+location.search);
    if (!open && listening) recognition.stop();
  }
  el("quick").onclick = () => show(true,true);
  el("hideNote").onclick = () => show(false);
  el("privacy").textContent = "Tự lưu trên trình duyệt này" + (user ? " theo tài khoản" : " ở chế độ khách") +
    ". Người dùng chung máy có thể đọc. Tránh ghi mật khẩu hoặc dữ liệu riêng tư.";
  target.add(new Option("Chưa phân loại",""));
  apps.forEach(a => target.add(new Option(a.title,a.key)));
  if (!find(manual)) manual = "";
  box.value = saved.draft || "";
  kind.value = saved.kind === "idea" ? "idea" : "work";
  function input() {
    suggest();
    if (persist()) el("draftStatus").textContent += " · Đã lưu nháp";
  }
  box.oninput = () => { status(""); input(); };
  target.onchange = () => { manual = target.value; input(); };
  kind.onchange = input;

  function commit() {
    const text = box.value.trim();
    if (!text) { status("Hãy nhập nội dung trước."); return false; }
    const note = {id:editing || crypto.randomUUID(), at:Date.now(), key:target.value, kind:kind.value, text, done:false};
    const old = notes;
    notes = [note,...notes.filter(n => n.id !== editing)];
    const state = [editing,manual,box.value,kind.value];
    editing = null; manual = ""; box.value = ""; kind.value = "work";
    if (!persist()) {
      [editing,manual,box.value,kind.value] = state;
      notes = old;
      return false;
    }
    suggest();
    render();
    status("Đã lưu trên máy.");
    return true;
  }
  el("saveNote").onclick = commit;
  el("send").onclick = async () => {
    const app = find(target.value), text = box.value.trim();
    if (!app || kind.value === "idea" || !commit()) return;
    try { await launch(app, text); } catch (err) { status(err.message); }
  };
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); status("Đã sao chép."); return true; }
    catch { status("Trình duyệt chặn sao chép. Hãy chọn và sao chép nội dung bằng tay."); return false; }
  }
  function render() {
    const pending = notes.filter(n => !n.done).length;
    el("quick").textContent = "＋ Ghi nhanh" + (pending ? " (" + pending + ")" : "");
    el("inboxTitle").textContent = "Ghi chú đã lưu · " + pending + " cần xử lý";
    el("inbox").replaceChildren(...notes.slice().sort((a,b)=>Number(a.done)-Number(b.done)).map(n => {
      const article = document.createElement("article");
      article.className = "note";
      const meta = document.createElement("small");
      meta.textContent = [n.done ? "Đã xong" : n.kind === "idea" ? "Đề xuất" : "Cần xử lý",
        find(n.key)?.title || "Chưa phân loại", new Date(n.at).toLocaleString("vi-VN")].join(" · ");
      const body = document.createElement("p");
      body.textContent = n.text;
      const actions = document.createElement("div");
      actions.className = "actions";
      function button(label, onClick) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = onClick;
        actions.append(b);
      }
      button("Sửa / chuyển app", () => {
        if (box.value && !confirm("Thay bản nháp hiện tại bằng ghi chú này?")) return;
        editing = n.id;
        manual = find(n.key)?.key || "";
        kind.value = n.kind;
        box.value = n.text;
        input(); box.focus();
      });
      button("Sao chép", () => copy(n.text));
      button(n.done ? "Mở lại" : "Xong", () => {
        n.done = !n.done;
        if (persist()) render(); else n.done = !n.done;
      });
      button("Xóa", () => {
        if (!confirm("Xóa ghi chú này trên máy?")) return;
        const old = notes;
        notes = notes.filter(item => item.id !== n.id);
        if (editing === n.id) editing = null;
        if (persist()) { render(); suggest(); } else notes = old;
      });
      article.append(meta,body,actions);
      return article;
    }));
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition, listening = false;
  if (Speech) {
    el("voice").onclick = () => {
      if (listening) return recognition.stop();
      try {
        recognition = new Speech();
        recognition.lang = "vi-VN";
        recognition.onresult = event => {
          box.value = (box.value + " " + event.results[0][0].transcript).trim().slice(0,4000);
          input();
        };
        recognition.onerror = () => status("Chưa nhận được giọng nói. Dùng nút mic trên bàn phím hoặc nhập bằng tay.");
        recognition.onend = () => {
          if (el("noteStatus").textContent.startsWith("Đang nghe")) status("Đã dừng nghe. Kiểm tra lại nội dung trước khi lưu.");
          listening = false; el("voice").textContent = "🎙 Nói tiếng Việt"; };
        recognition.start();
        listening = true;
        el("voice").textContent = "Dừng nghe";
        status("Đang nghe qua dịch vụ nhận giọng nói của trình duyệt…");
      } catch { status("Hãy dùng nút mic trên bàn phím."); }
    };
  } else {
    el("voice").hidden = true;
    el("privacy").append(" Có thể dùng mic trên bàn phím để nhập.");
  }
  const api = catalog.remote && catalog.ai && tkIsAppManager(user) && !user.localOnly;
  el("aiHelp").textContent = api ? "Chỉ gửi nội dung ô trên cho OpenAI khi bấm nút. Kiểm tra kết quả trước khi dùng." :
    "ChatGPT mở ở tab riêng. Bạn tự dán và gửi nội dung. AI trong trang chưa được kết nối.";
  if (api) el("ai").textContent = "Gửi nội dung cho OpenAI";
  el("ai").onclick = async () => {
    const text = box.value.trim();
    if (!text) return status("Hãy nhập nội dung trước.");
    if (!api) {
      if (await copy(text)) window.open("https://chatgpt.com/","_blank","noopener,noreferrer");
      return;
    }
    el("ai").disabled = true;
    status("Đang xử lý…");
    try {
      const result = await tkToolRequest("tool_ai",{text, key:target.value});
      if (!result.ok) throw Error(result.error || "AI chưa sẵn sàng.");
      el("answer").hidden = false;
      el("output").textContent = result.text;
      el("useOutput").onclick = () => {
        if (box.value && !confirm("Thay bản nháp bằng kết quả AI?")) return;
        box.value = result.text;
        if (find(result.key)) manual = result.key;
        input();
      };
      status("Đã có gợi ý. Chưa chuyển sang app.");
    } catch (err) { status(err.message); }
    finally { el("ai").disabled = false; }
  };
  render(); suggest();
  if (location.hash === "#ghinhan" || saved.draft) show(true,false);
  window.addEventListener("hashchange", () => { if (location.hash === "#ghinhan") show(true,true); });
}
