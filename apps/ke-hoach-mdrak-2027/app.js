"use strict";

const $ = (id) => document.getElementById(id);
const fileInput = $("workbook");
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });
let plan;

function dateParts(serial) {
  const date = typeof serial === "number" && XLSX.SSF.parse_date_code(serial);
  if (!date || date.y < 2026 || date.y > 2027) throw new Error("Ngày trong lịch phải nằm trong giai đoạn 2026–2027.");
  return date;
}

function stamp(serial, withDay = true) {
  const { d, m, y } = dateParts(serial);
  const mm = String(m).padStart(2, "0");
  return withDay ? String(d).padStart(2, "0") + "/" + mm + "/" + y : mm + "/" + y;
}

function readRows(book, name, headerA, headerB) {
  const sheet = book.Sheets[name];
  if (!sheet || sheet.B8?.v !== headerA || sheet.C8?.v !== headerB) {
    throw new Error("File thiếu trang tính phù hợp: " + name + ".");
  }
  return XLSX.utils.sheet_to_json(sheet, { range: "B9:O800", header: 1, raw: true, blankrows: false, defval: null })
    .filter(row => row[0] !== null);
}

function amount(number) {
  if (typeof number !== "number" || !Number.isFinite(number)) throw new Error("Cần mở và lưu lại file Excel để cập nhật các ô doanh thu hoặc ngân sách.");
  return number;
}

function readSales(book) {
  const worksheet = "Chỉ tiêu doanh thu";
  if (!book.Sheets[worksheet]) return [];
  const entries = readRows(book, worksheet, "Tháng", "CE mục tiêu (đ)")
    .filter(row => typeof row[0] === "number")
    .map(([period, ce, ict, , installment, ceActual, ictActual, , , , installmentActual, focus]) => {
      const date = dateParts(period);
      return {
        period, date:stamp(period, false), year:date.y, month:date.m,
        ce:amount(ce), ict:amount(ict), target:ce + ict, installment:amount(installment),
        ceActual, ictActual, installmentActual, focus,
        actual:typeof ceActual === "number" && typeof ictActual === "number" ? ceActual + ictActual : null,
      };
    });
  if (entries.length !== 12 || entries.some(row => row.year !== 2027) || new Set(entries.map(row => row.month)).size !== 12) {
    throw new Error("Trang Chỉ tiêu doanh thu cần có đủ 12 tháng của năm 2027.");
  }
  return entries.sort((a,b) => a.period - b.period);
}

function parseWorkbook(buffer) {
  const book = XLSX.read(buffer, { cellDates: false, cellHTML: false, cellFormula: false, sheetRows: 800 });
  const ideaRows = readRows(book, "KPI và Ngân sách", "Mã", "Quý");
  const ideas = new Map(ideaRows.map(r => [
    r[0], { id:r[0], quarter:r[1], name:r[2], measure:r[3], target:r[4], unit:r[5], window:r[6],
      actual:r[7], annual:amount(r[9]), prep:amount(r[10]), budget:amount(r[11]), owner:r[12] },
  ]));
  if (!ideas.size || ideas.size !== ideaRows.length || ideaRows.some(row => !/^YT\d+$/.test(row[0]))) {
    throw new Error("Trang KPI và Ngân sách cần có mã ý tưởng hợp lệ, mỗi mã xuất hiện một lần.");
  }
  const name = id => {
    const idea = ideas.get(id);
    if (!idea) throw new Error("Mã ý tưởng không có trong danh mục: " + id + ".");
    return idea.name;
  };
  const months = readRows(book, "Kế hoạch tháng", "Tháng", "Mã").map(r => ({
    period:r[0], date:stamp(r[0], false), year:dateParts(r[0]).y, id:r[1], name:name(r[1]), task:r[3],
    goal:r[4], budget:amount(r[8]), actual:r[9], status:r[10] || "Chưa cập nhật", note:r[11], owner:r[12],
  }));
  const weeks = readRows(book, "Tuần Tết 2027", "Mã việc", "Đầu tuần").map(r => ({
    id:r[4], code:r[0], period:r[1], date:stamp(r[1]), deadline:stamp(r[3]), name:name(r[4]), task:r[6],
    goal:r[7], owner:r[8], budget:amount(r[9]), status:r[11] || "Chưa cập nhật", note:r[12], phase:r[13],
  }));
  return { ideas:[...ideas.values()], month:months, tet:weeks, sales:readSales(book) };
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function options(select, allLabel, choices) {
  select.replaceChildren(new Option(allLabel, ""));
  for (const [value, label] of choices) select.add(new Option(label, value));
}

function renderOverview() {
  const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
  const facts = [
    ["Ý tưởng", plan.ideas.length],
    ["Dự kiến năm 2027", money.format(sum(plan.ideas, "annual"))],
    ["Chuẩn bị tháng 12/2026", money.format(sum(plan.ideas, "prep"))],
    ["Việc Tết hoàn tất", plan.tet.filter(r => r.status === "Hoàn tất").length + " / " + plan.tet.length],
  ];
  if (plan.sales.length) {
    facts.unshift(["Mục tiêu doanh thu quy đổi", money.format(sum(plan.sales, "target"))]);
    facts.splice(3, 1);
  }
  $("overview").replaceChildren(...facts.map(([label, value]) => {
    const item = node("div");
    item.append(node("dt", label), node("dd", value));
    return item;
  }));
}

function setFilters() {
  const view = $("view").value;
  const isKpi = view === "kpi";
  const isSales = view === "sales";
  const monthly = view === "month" || isSales;
  const items = isKpi ? plan.ideas : plan[view];
  const periods = isKpi
    ? [...new Set(items.map(row => row.quarter))].map(quarter => [quarter, quarter])
    : [...new Map(items.map(row => [row.period, row.date])).entries()].sort((a,b)=>a[0]-b[0]);
  $("period-label").textContent = isKpi ? "Quý khởi động" : monthly ? "Tháng" : "Tuần bắt đầu";
  options($("period"), isKpi ? "Tất cả các quý" : monthly ? "Tất cả các tháng" : "Tất cả các tuần", periods);
  $("status-field").hidden = isKpi || isSales;
  $("search-field").hidden = isSales;
  if (!isKpi && !isSales) options($("status"), "Tất cả trạng thái", [...new Set(items.map(row => row.status))].map(s => [s,s]));
  renderRows();
}

function metric(row, value) {
  if (typeof value !== "number") return "Chưa nhập";
  return row.unit === "%" ? percent.format(value) : value.toLocaleString("vi-VN") + " " + row.unit;
}

function addCell(tr, primary, secondary) {
  const td = node("td", primary);
  if (secondary) td.append(node("span", secondary, "cell-meta"));
  tr.append(td);
}

function normalized(value) {
  return String(value ?? "").toLocaleLowerCase("vi-VN").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").trim();
}

function table(headers, rows) {
  $("columns").replaceChildren(...headers.map(label => {
    const th = node("th", label);
    th.scope = "col";
    return th;
  }));
  $("rows").replaceChildren(...rows);
}

function renderSales(period) {
  const list = plan.sales.filter(row => !period || String(row.period) === period);
  table(["Tháng", "Trọng tâm", "DTQĐ mục tiêu", "CE / ICT mục tiêu", "Trả góp thực", "DTQĐ thực hiện"], list.map(row => {
    const tr = node("tr");
    addCell(tr, row.date);
    addCell(tr, row.focus);
    addCell(tr, money.format(row.target));
    addCell(tr, "CE " + money.format(row.ce), "ICT " + money.format(row.ict));
    addCell(tr, money.format(row.installment), typeof row.installmentActual === "number" ? "Thực hiện " + money.format(row.installmentActual) : null);
    addCell(tr, row.actual === null ? "Chưa đủ CE và ICT" : money.format(row.actual), row.actual !== null && row.target > 0 ? percent.format(row.actual / row.target) + " mục tiêu" : null);
    return tr;
  }));
  $("result-count").textContent = list.length + " tháng · " + money.format(list.reduce((sum,row) => sum + row.target, 0)) + " DTQĐ mục tiêu";
}

function renderRows() {
  if (!plan) return;
  const view = $("view").value;
  const isKpi = view === "kpi";
  const period = $("period").value;
  if (view === "sales") {
    renderSales(period);
    return;
  }
  const status = $("status").value;
  const term = normalized($("search").value);
  const list = (isKpi ? plan.ideas : plan[view]).filter(r =>
    (!period || String(isKpi ? r.quarter : r.period) === period) &&
    (isKpi || !status || r.status === status) &&
    (!term || normalized([r.id, r.code, r.name, r.task, r.measure, r.owner].join(" ")).includes(term))
  );
  const headers = isKpi
    ? ["Quý", "Ý tưởng", "Chỉ số", "Mục tiêu", "Tổng dự kiến", "Thực tế"]
    : [view === "tet" ? "Tuần" : "Tháng", "Ý tưởng", "Việc triển khai", "KPI / đầu ra", "Dự kiến", "Tiến độ"];
  table(headers, list.map(r => {
    const tr = node("tr");
    if (isKpi) {
      addCell(tr, r.quarter);
      addCell(tr, r.name, r.id + " · " + r.owner);
      addCell(tr, r.measure);
      addCell(tr, metric(r,r.target), r.window);
      addCell(tr, money.format(r.budget), r.prep ? "Gồm " + money.format(r.prep) + " chuẩn bị 2026" : null);
      addCell(tr, metric(r,r.actual));
    } else {
      addCell(tr, r.date, r.deadline ? "Hạn " + r.deadline + (r.phase ? " · " + r.phase : "") : null);
      addCell(tr, r.name, r.code ? r.code + " · " + r.id : r.id);
      addCell(tr, r.task, r.owner);
      addCell(tr, r.goal);
      addCell(tr, money.format(r.budget), typeof r.actual === "number" ? "Thực chi " + money.format(r.actual) : null);
      addCell(tr, r.status, r.note);
    }
    return tr;
  }));
  const total = list.reduce((sum,row) => sum + row.budget, 0);
  $("result-count").textContent = list.length
    ? list.length + (isKpi ? " ý tưởng" : " việc") + " trong bộ lọc · " + money.format(total)
    : "Không có kết quả theo bộ lọc.";
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;
  const message = $("message");
  delete message.dataset.error;
  message.textContent = "Đang đọc " + file.name + "…";
  fileInput.disabled = true;
  try {
    if (!/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024) throw new Error("Chọn file .xlsx có dung lượng tối đa 5 MB.");
    const updated = parseWorkbook(await file.arrayBuffer());
    $("sales-option").hidden = !updated.sales.length;
    $("view").value = updated.sales.length ? "sales" : "month";
    $("search").value = "";
    plan = updated;
    $("workspace").hidden = false;
    renderOverview();
    setFilters();
    message.textContent = "Đã mở " + file.name + ". Mở lại bản Excel sau mỗi lần cập nhật để xem số mới.";
  } catch (error) {
    message.dataset.error = "true";
    message.textContent = "Không đọc được file. " + error.message;
  } finally {
    fileInput.disabled = false;
    fileInput.value = "";
  }
});

$("view").addEventListener("change", setFilters);
for (const id of ["period","status"]) $(id).addEventListener("change",renderRows);
$("search").addEventListener("input",renderRows);
