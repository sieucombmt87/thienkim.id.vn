(() => {
  const el = id => document.getElementById(id);
  let questions, index, correct, total;
  function show() {
    const item = questions[index];
    el("score").textContent = "Điểm: " + correct + "/" + total;
    el("q").textContent = item?.[0] || "Hết câu";
    el("opts").replaceChildren();
    if (!item) return;
    item.slice(1,4).forEach((option,i) => {
      const letter = "ABC"[i];
      const b = document.createElement("button");
      b.className = "btn alt";
      b.textContent = letter + ". " + option;
      b.onclick = () => {
        if (letter === item[4].toUpperCase()) correct++;
        index++; total++;
        show();
      };
      el("opts").append(b);
    });
  }
  function load() {
    questions = el("data").value.split(/\n/).map(l=>l.split("|").map(s=>s.trim())).filter(q=>q.length>=5);
    index = correct = total = 0;
    show();
  }
  el("loadBtn").onclick = el("resetBtn").onclick = load;
  el("nextBtn").onclick = () => { index++; show(); };
  load();
})();
