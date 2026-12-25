(() => {
  const el = id => document.getElementById(id);
  const stamp = () => new Date().toLocaleString("vi-VN");
  const read = () => {
    try {
      const list = JSON.parse(localStorage.tk_baocao || "[]");
      if (Array.isArray(list)) return list;
    } catch {}
    return [];
  };
  function make() {
    el("result").textContent = [el("title").value,"Thời gian: "+stamp(),"","Nội dung:",
      el("content").value,"","Ghi chú:",el("note").value].join("\n");
    return el("result").textContent;
  }
  function render() {
    el("history").replaceChildren(...read().map(item => {
      const row = document.createElement("div");
      row.className = "row";
      const copy = document.createElement("button");
      copy.className = "btn alt";
      copy.textContent = "Copy";
      copy.onclick = () => navigator.clipboard.writeText(item.v);
      row.append(item.t,copy);
      return row;
    }));
  }
  el("makeBtn").onclick = make;
  el("copyBtn").onclick = () => navigator.clipboard.writeText(el("result").textContent);
  el("saveBtn").onclick = () => {
    localStorage.tk_baocao = JSON.stringify([{t:stamp(),v:make()},...read()].slice(0,20));
    render();
  };
  render();
})();
