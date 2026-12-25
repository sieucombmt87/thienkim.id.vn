// No credentials here. The login service validates the Admin session before calling OpenAI.
function tkToolAI({user, catalog, find, show, status, copy, apply}) {
  const el = id => document.getElementById(id);
  const direct = catalog.remote && catalog.ai && tkIsAppManager(user) && !user.localOnly;
  const prompts = {
    draft:"Trả lời câu hỏi hoặc soạn một bản nháp theo yêu cầu.",
    sales:"Viết bài bán hàng có tiêu đề, lợi ích chính và lời mời liên hệ.",
    video:"Soạn kịch bản video ngắn theo từng cảnh, gồm hình ảnh, lời thoại và thời lượng.",
    image:"Viết mô tả tạo ảnh có chủ thể, bố cục, ánh sáng, phong cách và chi tiết cần giữ.",
    report:"Tóm tắt báo cáo ca, phân biệt kết quả, chênh lệch và việc cần bàn giao.",
    plan:"Tách ý tưởng thành các việc có thứ tự ưu tiên và kết quả cần đạt.",
    feature:"Soạn yêu cầu thay đổi ứng dụng gồm vấn đề, thao tác mong muốn, điều kiện kiểm tra và các câu hỏi còn thiếu."
  };
  const targets = {sales:"ai-prompt",video:"ai-video",image:"image-prompt",report:"bao-cao"};
  let result = null;
  let busy = false;
  function toggle(open) {
    el("assistant").hidden = !open;
    el("toggleAI").setAttribute("aria-expanded", String(open));
    el("toggleAI").textContent = open ? "Thu gọn AI" : "✦ Nhờ AI";
  }
  function open() {
    show(true,false);
    toggle(true);
    el("draft").focus();
  }
  el("askAI").onclick = open;
  el("toggleAI").onclick = () => toggle(el("assistant").hidden);
  el("aiMode").textContent = direct ? "OpenAI · Trong trang" : "ChatGPT · Tab riêng";
  el("aiHelp").textContent = direct
    ? "Bấm gửi để chuyển nội dung, yêu cầu và tên app đích đến OpenAI. Khi chỉnh tiếp, chỉ bản nháp AI vừa xem và yêu cầu chỉnh được gửi cùng loại công việc và app đích. Không gửi thông tin riêng tư."
    : "AI trong trang chưa kết nối. Nút dưới sao chép yêu cầu để bạn tự dán và gửi trong ChatGPT. Sau đó có thể dán kết quả về đây. Không gửi thông tin riêng tư.";
  el("chatLink").hidden = !!direct;
  el("pasteAI").hidden = !!direct;
  el("refineBox").hidden = !direct;
  if (direct) el("ai").textContent = "Gửi cho OpenAI";
  const targetFor = task => el("target").value || (find(targets[task]) ? targets[task] : "");
  function preview(text,key,task) {
    result = {text, key:find(key) ? key : "", task};
    el("answer").hidden = false;
    el("output").textContent = text;
    el("refinement").value = "";
    el("answer").scrollIntoView({block:"nearest"});
    status("Hãy kiểm tra kết quả. Chưa chuyển nội dung sang app.");
  }
  el("previewReply").onclick = () => {
    const text = el("manualResult").value.trim();
    if (!text || text.length > 4000) return status("Câu trả lời cần từ 1 đến 4.000 ký tự.");
    const task = el("aiTask").value;
    preview(text,targetFor(task),task);
    el("pasteAI").open = false;
  };
  el("discardReply").onclick = () => {
    result = null;
    el("answer").hidden = true;
    el("output").textContent = el("refinement").value = el("manualResult").value = "";
    status("");
  };
  el("copyOutput").onclick = () => result && copy(result.text);
  el("useOutput").onclick = () => result && apply(result.text,result.key);
  async function request(refine) {
    if (busy || (refine && (!direct || !result))) return;
    const task = refine ? result.task : el("aiTask").value;
    const text = el(refine ? "refinement" : "draft").value.trim();
    const key = refine ? result.key : targetFor(task);
    if (!text) return status(refine ? "Hãy nhập yêu cầu chỉnh." : "Hãy nhập nội dung ở ô trên.");
    if (!direct) {
      const prompt = [prompts[task], "Viết bằng tiếng Việt. Giữ chính xác mã và số liệu. Nêu rõ thông tin còn thiếu, không tự bịa.",
        key ? "Ứng dụng đích: " + find(key).title : "", "", text].join("\n");
      if (await copy(prompt)) {
        window.open("https://chatgpt.com/", "_blank","noopener,noreferrer");
        status("Đã sao chép yêu cầu. Dán vào ChatGPT để gửi.");
      }
      return;
    }
    busy = true;
    const controls = ["ai","refine","discardReply","useOutput","aiTask"].map(el);
    controls.forEach(button => { button.disabled = true; });
    status("Đang chờ OpenAI…");
    try {
      const fields = {task,text,key};
      if (refine) fields.previous = result.text;
      const reply = await tkToolRequest("tool_ai",fields);
      if (!reply.ok) throw Error(reply.error || "AI chưa sẵn sàng.");
      if (typeof reply.text !== "string" || !reply.text.trim() || reply.text.length > 4000) throw Error("Kết quả không hợp lệ.");
      preview(reply.text,key || reply.key,task);
    } catch (err) {
      status(err.message);
    } finally {
      busy = false;
      controls.forEach(button => { button.disabled = false; });
    }
  }
  el("ai").onclick = () => request(false);
  el("refine").onclick = () => request(true);
  return {open};
}
