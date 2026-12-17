document.addEventListener("DOMContentLoaded", async () => {
  const user = getSavedUser();
  if (String(user?.role).toLowerCase() !== "admin") return;

  const section = document.getElementById("appSuggestions");
  try {
    const response = await fetch("suggested-apps.json");
    if (!response.ok) return;
    const suggestions = await response.json();
    if (!Array.isArray(suggestions)) return;

    const list = section.querySelector("ul");
    for (const slug of suggestions) {
      if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      const item = document.createElement("li");
      item.textContent = slug;
      list.appendChild(item);
    }
    section.hidden = list.childElementCount === 0;
  } catch (error) {
    console.warn("Không tải được danh sách app gợi ý.", error);
  }
});
