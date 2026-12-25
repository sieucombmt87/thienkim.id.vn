function tkNewSuggestions(keys) {
    const known = new Set([...TK_APP_TOOLS.map(app => app.key), ...Object.keys(TK_APP_ALIAS), "edu-lab"]);
    return [...new Set(keys)].filter(key => typeof key === "string" &&
      /^[a-z0-9]+(-[a-z0-9]+)*$/.test(key) && !known.has(key));
}
async function tkAppSuggestions(list) {
    try {
      const response = await fetch("../apps/suggested-apps.json", {cache:"no-store"});
      const suggestions = tkNewSuggestions(await response.json());
      list.textContent = suggestions.length ? "Chỉ xem thử trước khi thêm vào danh mục." : "Chưa có ứng dụng mới.";
      for (const slug of suggestions) {
        const p = document.createElement("p");
        const link = document.createElement("a");
        link.href = "../apps/" + slug + "/";
        link.textContent = slug + " ↗";
        link.target = "_blank";
        link.rel = "noopener";
        p.append(link);
        list.append(p);
      }
    } catch { list.textContent = "Không tải được danh sách đề xuất."; }
}
