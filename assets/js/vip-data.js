async function mountVipData(container) {
  container.innerHTML = `
    <form>
      <label for="vipQuery">Tìm tài liệu</label>
      <input id="vipQuery" type="search" maxlength="160" placeholder="Tên sản phẩm, SKU, chiến dịch…">
      <label for="vipCategory">Nhóm tài liệu</label>
      <select id="vipCategory">
        <option value="">Tất cả</option>
        <option value="sales">Bán hàng</option>
        <option value="media">Truyền thông</option>
      </select>
      <button type="submit">Tìm kiếm</button>
    </form>
    <p role="status" aria-live="polite"></p>
    <ul></ul>`;

  const form = container.querySelector("form");
  const query = container.querySelector("#vipQuery");
  const category = container.querySelector("#vipCategory");
  const status = container.querySelector("[role=status]");
  const results = container.querySelector("ul");
  let searchVersion = 0;

  async function search() {
    const version = ++searchVersion;
    status.textContent = "Đang tìm tài liệu…";
    results.replaceChildren();
    const response = await requestVipData("vip_list", { q: query.value, category: category.value });
    if (version !== searchVersion) return;
    if (!response.ok) {
      status.textContent = response.error || "Không tải được danh mục.";
      return;
    }
    status.textContent = response.documents.length
      ? `${response.documents.length} tài liệu`
      : "Không tìm thấy tài liệu phù hợp.";

    for (const doc of response.documents) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = doc.title;
      const details = document.createElement("p");
      const group = doc.category === "sales" ? "Bán hàng" : "Truyền thông";
      details.textContent = doc.keywords ? `${group} · ${doc.keywords}` : group;
      item.append(title, details);
      if (!doc.downloadable) {
        details.textContent += " · Chỉ xem thông tin";
      }
      if (doc.downloadable) {
        const download = document.createElement("button");
        download.type = "button";
        download.textContent = "Tải tài liệu";
        download.setAttribute("aria-label", `Tải ${doc.title}`);
        download.addEventListener("click", async () => {
          download.disabled = true;
          try {
            status.textContent = "Đang tải tài liệu…";
            const file = await requestVipData("vip_download", { id: doc.id });
            if (!file.ok) {
              if (file.code === "session") results.replaceChildren();
              status.textContent = file.error || "Không tải được tài liệu.";
              return;
            }
            const bytes = Uint8Array.from(atob(file.base64), byte => byte.charCodeAt(0));
            const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = file.name;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            status.textContent = "Đã gửi tệp tới trình duyệt.";
          } catch {
            status.textContent = "Không tải được tài liệu. Vui lòng thử lại.";
          } finally {
            download.disabled = false;
          }
        });
        item.append(download);
      }
      results.append(item);
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    search();
  });
  category.addEventListener("change", search);
  await search();
}
