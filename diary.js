"use strict";
const $ = (s) => document.getElementById(s);
const pad = (n) => String(n).padStart(2, "0");
const localDay = () => {
  const t = new Date();
  return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate());
};
const prefix = "v-kletku:month:1:";
let today = localDay(),
  month = today.slice(0, 7),
  focusDay = +today.slice(-2),
  book,
  edit,
  rowId;
const key = () => prefix + month;
const dateOf = (d) => month + "-" + pad(d);
const at = (d = 1) => new Date(+month.slice(0, 4), +month.slice(5) - 1, d, 12);
const count = () =>
  new Date(at().getFullYear(), at().getMonth() + 1, 0).getDate();
const other = (n) => {
  const t = at();
  t.setMonth(t.getMonth() + n);
  return t.getFullYear() + "-" + pad(t.getMonth() + 1);
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const full = (d) =>
  at(d).toLocaleDateString("ru", { day: "numeric", month: "long" });
const clock = (n) =>
  Math.floor(n / 60) + " ч" + (n % 60 ? " " + (n % 60) + " мин" : "");
const symbols = ["", "check", "cross", "rest"],
  colors = ["", "yes", "no", "off"],
  names = ["Нет отметки", "Готово", "Пропуск", "Отдых"];
function load(m) {
  try {
    const current = JSON.parse(localStorage.getItem(prefix + m)) || {
      rows: [],
      sleep: {},
    };
    if (current.rows.length || current.tasksSaved) return current;

    const earlierMonths = Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix) && key.slice(prefix.length) < m)
      .sort()
      .reverse();
    for (const key of earlierMonths) {
      const previous = JSON.parse(localStorage.getItem(key));
      if (previous?.rows.length || previous?.tasksSaved) {
        current.rows = previous.rows.map(({ id, name, color }) => ({
          id,
          name,
          color,
          marks: {},
        }));
        break;
      }
    }
    return current;
  } catch {
    $("warn").hidden = false;
    return { rows: [], sleep: {} };
  }
}
function save() {
  try {
    localStorage.setItem(key(), JSON.stringify(book));
    if (!save.requested) {
      save.requested = true;
      navigator.storage?.persist?.().catch(() => {});
    }
    $("warn").hidden = true;
  } catch {
    $("warn").hidden = false;
  }
}
function openMonth(m) {
  stopGridMomentum();
  month = m;
  book = load(month);
  focusDay =
    month === today.slice(0, 7)
      ? +today.slice(-2)
      : month < today.slice(0, 7)
        ? count()
        : 1;
  $("month").textContent = cap(
    at().toLocaleDateString("ru", { month: "long" }),
  );
  $("year").textContent = month.slice(0, 4);
  $("prev").disabled = month <= "1900-01";
  $("next").disabled = month >= "2200-12";
  renderGrid(true);
  draw();
}
function renderGrid(move = false) {
  const box = $("gridBox"),
    g = $("grid"),
    n = count(),
    offset = box.scrollLeft,
    top = box.scrollTop;
  g.innerHTML = "<thead><tr><th>Задачи</th></tr></thead><tbody></tbody>";
  const header = g.tHead.rows[0];
  for (let d = 1; d <= n; d++) {
    const cell = header.insertCell();
    cell.innerHTML =
      "<small>" +
      ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][at(d).getDay()] +
      "</small>" +
      d;
    if (dateOf(d) === today) cell.className = "now";
  }
  const body = g.tBodies[0];
  for (let i = 0; i < Math.max(book.rows.length, 3); i++) {
    const row = book.rows[i],
      tr = body.insertRow(),
      th = document.createElement("th");
    tr.append(th);
    if (row) {
      const b = document.createElement("button");
      b.className = "name";
      if (isTaskColor(row.color)) {
        th.style.backgroundColor = `color-mix(in srgb, ${row.color} 27%, var(--paper))`;
      }
      b.textContent = row.name;
      b.onclick = () => task(row);
      th.append(b);
    } else {
      tr.onclick = () => task();
    }
    for (let d = 1; d <= n; d++) {
      const td = tr.insertCell();
      if (dateOf(d) === today) td.className = "now";
      if (!row) continue;
      const b = document.createElement("button");
      const paint = () => {
        const v = row.marks[d] || 0;
        b.className = colors[v];
        b.setAttribute(
          "aria-label",
          row.name + ", " + full(d) + ". " + names[v],
        );
        b.innerHTML = v ? '<svg><use href="#' + symbols[v] + '"/></svg>' : "";
      };
      b.onclick = () => {
        $("markTitle").textContent = row.name;
        $("markDate").textContent = full(d);
        for (const option of $("markOptions").querySelectorAll("[data-mark]")) {
          option.setAttribute(
            "aria-pressed",
            String(+option.dataset.mark === (row.marks[d] || 0)),
          );
          option.onclick = () => {
            const value = +option.dataset.mark;
            if (value) row.marks[d] = value;
            else delete row.marks[d];
            save();
            paint();
            $("markSheet").close();
          };
        }
        $("markSheet").showModal();
      };
      td.append(b);
      paint();
    }
  }
  alignDays(move, offset);
  box.scrollTop = move ? 0 : top;
}
function alignDays(jumpToDay = false, offset = $("gridBox").scrollLeft) {
  const box = $("gridBox"),
    cells = $("grid").tHead.rows[0].cells;
  const room = box.clientWidth - cells[0].getBoundingClientRect().width;
  const visible = Math.max(1, Math.round(room / 40));
  const width = room / visible;
  box.style.setProperty("--cell", width + "px");
  const currentMonth = month === today.slice(0, 7);
  const targetDay = currentMonth ? +today.slice(-2) : focusDay;
  const followingDays = cells.length - 1 - targetDay;
  const extraDays = currentMonth ? Math.max(0, visible - 1 - followingDays) : 0;
  box.style.setProperty("--day-padding", extraDays * width + "px");

  if (!jumpToDay) {
    box.scrollLeft = offset;
    return;
  }
  const firstDay = currentMonth
    ? targetDay
    : Math.max(1, targetDay - visible + 1);
  box.scrollLeft = cells[firstDay].offsetLeft - cells[1].offsetLeft;
}
const fresh = (name) => ({ id: crypto.randomUUID(), name, marks: {} });
$("closeMark").onclick = () => $("markSheet").close();
$("prev").onclick = () => openMonth(other(-1));
$("next").onclick = () => openMonth(other(1));
$("today").onclick = () => {
  today = localDay();
  openMonth(today.slice(0, 7));
};
$("add").onclick = () => task();
function popup(mode, title, remove) {
  edit = mode;
  $("taskColors").hidden = mode !== "task";
  if (mode !== "task") $("insertAfter").hidden = true;
  $("title").textContent = title;
  $("taskFields").hidden = mode !== "task";
  $("sleepFields").hidden = mode !== "sleep";
  for (const el of $("form").querySelectorAll("input"))
    el.disabled = !!el.closest("[hidden]");
  $("remove").hidden = !remove;
  $("error").textContent = "";
  $("sheet").showModal();
}
const taskGrid = $("gridBox");
let gridGesture;
let scrollFrame;

function stopGridMomentum() {
  cancelAnimationFrame(scrollFrame);
}

function continueGridScroll(gesture) {
  if (
    !gesture?.axis ||
    performance.now() - gesture.lastMove > 80 ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const property = gesture.axis === "x" ? "scrollLeft" : "scrollTop";
  const max =
    gesture.axis === "x"
      ? taskGrid.scrollWidth - taskGrid.clientWidth
      : taskGrid.scrollHeight - taskGrid.clientHeight;
  let position = taskGrid[property];
  let velocity = Math.max(-2.2, Math.min(2.2, gesture.velocity));
  let lastFrame = performance.now();

  function tick(now) {
    const elapsed = Math.min(32, now - lastFrame);
    lastFrame = now;
    const decay = Math.exp(-elapsed / 180);
    const distance = velocity * 180 * (1 - decay);
    position = Math.max(0, Math.min(max, position + distance));
    taskGrid[property] = position;
    velocity *= decay;
    if (Math.abs(velocity) > 0.045 && position > 0 && position < max) {
      scrollFrame = requestAnimationFrame(tick);
    }
  }

  scrollFrame = requestAnimationFrame(tick);
}
taskGrid.addEventListener(
  "touchstart",
  (event) => {
    stopGridMomentum();
    const touch = event.touches[0];
    gridGesture =
      event.touches.length === 1
        ? {
            x: touch.clientX,
            y: touch.clientY,
            left: taskGrid.scrollLeft,
            top: taskGrid.scrollTop,
            axis: null,
            velocity: 0,
            lastMove: performance.now(),
            distance: 0,
          }
        : null;
  },
  { passive: true },
);
taskGrid.addEventListener(
  "touchmove",
  (event) => {
    if (!gridGesture || event.touches.length !== 1 || !event.cancelable) return;
    // Cancel native panning before it can move either axis.
    event.preventDefault();
    const dx = event.touches[0].clientX - gridGesture.x;
    const dy = event.touches[0].clientY - gridGesture.y;
    if (!gridGesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) {
      gridGesture.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? "x" : "y";
    }
    if (!gridGesture.axis) return;
    const distance = gridGesture.axis === "x" ? -dx : -dy;
    const now = performance.now();
    const elapsed = Math.max(8, now - gridGesture.lastMove);
    const speed = (distance - gridGesture.distance) / elapsed;
    gridGesture.velocity =
      elapsed > 80 ? speed : 0.35 * gridGesture.velocity + 0.65 * speed;
    gridGesture.distance = distance;
    gridGesture.lastMove = now;

    if (gridGesture.axis === "x") {
      taskGrid.scrollLeft = gridGesture.left - dx;
    } else if (gridGesture.axis === "y") {
      taskGrid.scrollTop = gridGesture.top - dy;
    }
  },
  { passive: false },
);
taskGrid.addEventListener("touchend", () => {
  continueGridScroll(gridGesture);
  gridGesture = null;
});
taskGrid.addEventListener("touchcancel", () => {
  gridGesture = null;
  stopGridMomentum();
});

const customTaskColor = $("customTaskColor");
const isTaskColor = (color) =>
  typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color);
let chosenTaskColor = "";
function selectTaskColor(color) {
  chosenTaskColor = isTaskColor(color) ? color : "";
  customTaskColor.value = chosenTaskColor || "#1f3763";
  for (const button of $("taskColors").querySelectorAll("button")) {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.color === chosenTaskColor),
    );
  }
}
customTaskColor.oninput = () => selectTaskColor(customTaskColor.value);
customTaskColor.onchange = customTaskColor.oninput;
$("taskColors").onclick = (event) => {
  const button = event.target.closest("button[data-color]");
  if (button) selectTaskColor(button.dataset.color);
};

let insertAfterId;
$("insertAfter").onclick = () => {
  insertAfterId = rowId;
  rowId = undefined;
  selectTaskColor("");
  $("name").value = "";
  $("title").textContent = "Новая задача";
  $("remove").hidden = true;
  $("insertAfter").hidden = true;
  $("error").textContent = "";
  $("name").focus();
};
function task(row) {
  selectTaskColor(row?.color || "");
  insertAfterId = undefined;
  $("insertAfter").hidden = !row;
  rowId = row?.id;
  $("name").value = row?.name || "";
  popup("task", row ? "Изменить задачу" : "Новая задача", !!row);
  $("name").focus();
}
function night() {
  $("date").value = dateOf(focusDay);
  $("date").max = month + "-" + pad(count());
  $("date").min = month + "-01";
  nightFields();
  popup("sleep", "Сколько спал?", book.sleep[focusDay] != null);
}
function nightFields() {
  const n = book.sleep[+$("date").value.slice(-2)];
  $("hours").value = n == null ? "" : Math.floor(n / 60);
  $("minutes").value = n == null ? "" : n % 60;
  $("remove").hidden = n == null;
}
$("date").onchange = nightFields;
$("record").onclick = night;
$("close").onclick = () => $("sheet").close();
$("remove").onclick = () => {
  if (
    !confirm(
      edit === "task"
        ? "Удалить задачу и её отметки за этот месяц?"
        : "Удалить запись сна?",
    )
  )
    return;
  if (edit === "task") {
    book.tasksSaved = true;
    book.rows = book.rows.filter((r) => r.id !== rowId);
    renderGrid();
  } else {
    delete book.sleep[+$("date").value.slice(-2)];
    draw();
  }
  save();
  $("sheet").close();
};
$("form").onsubmit = (e) => {
  e.preventDefault();
  if (edit === "task") {
    const name = $("name").value.trim();
    if (!name) {
      $("error").textContent = "Введите название задачи";
      return;
    }
    const row = book.rows.find((r) => r.id === rowId);
    const afterIndex = book.rows.findIndex((r) => r.id === insertAfterId);
    if (row) row.name = name;
    else if (afterIndex >= 0) book.rows.splice(afterIndex + 1, 0, fresh(name));
    else book.rows.push(fresh(name));
    const savedRow =
      row || (afterIndex >= 0 ? book.rows[afterIndex + 1] : book.rows.at(-1));
    savedRow.color = chosenTaskColor;
    book.tasksSaved = true;
    save();
    renderGrid();
    if (!row && afterIndex < 0) taskGrid.scrollTop = taskGrid.scrollHeight;
  } else {
    const h = $("hours").value,
      m = $("minutes").value,
      total = +h * 60 + +m;
    if (!$("date").value || (!h && !m) || total > 1440) {
      $("error").textContent =
        "Выберите дату и укажите длительность сна до 24 часов.";
      return;
    }
    focusDay = +$("date").value.slice(-2);
    book.sleep[focusDay] = total;
    save();
    draw();
  }
  $("sheet").close();
};
let sc;
function draw() {
  const graph = $("graph"),
    n = count(),
    w = graph.clientWidth,
    x0 = 27,
    right = w - 12,
    step = (right - x0) / (n - 1);
  const vals = Object.values(book.sleep),
    max = Math.max(10, Math.ceil(Math.max(0, ...vals) / 120) * 2);
  const x = (d) => x0 + (d - 1) * step,
    y = (v) => 166 - (151 * v) / max;
  sc = (pos) =>
    Math.max(
      1,
      Math.min(
        n,
        Math.round((pos - graph.getBoundingClientRect().left - x0) / step) + 1,
      ),
    );
  let svg = '<svg aria-hidden="true" viewBox="0 0 ' + w + ' 195">';
  function line(a, b, c, d, stroke = "#d9dfe5", width = 1, dash = "") {
    svg +=
      '<line x1="' +
      a +
      '" y1="' +
      b +
      '" x2="' +
      c +
      '" y2="' +
      d +
      '" stroke="' +
      stroke +
      '" stroke-width="' +
      width +
      '" stroke-dasharray="' +
      dash +
      '"/>';
  }
  function text(a, b, t, anchor = "middle", fill = "#667387") {
    svg +=
      '<text x="' +
      a +
      '" y="' +
      b +
      '" fill="' +
      fill +
      '" text-anchor="' +
      anchor +
      '">' +
      t +
      "</text>";
  }
  for (let v = 0; v <= max; v++) {
    line(x0, y(v), right, y(v));
    if (v % (max > 14 ? 4 : 2) === 0) text(x0 - 8, y(v) + 4, v, "end");
  }
  for (let d = 1; d <= n; d++) {
    line(x(d), 15, x(d), 166, "#e1e5eb", 0.8);
    if (d === 1 || d === n || (d % 5 === 0 && d <= n - 3)) text(x(d), 184, d);
  }
  line(x0, 15, x0, 166, "#91a1b6");
  line(x0, 166, right, 166, "#91a1b6");
  line(x(focusDay), 12, x(focusDay), 167, "#638ad2", 1.4, "3 4");
  let prev = 0;
  for (let d = 1; d <= n; d++) {
    const m = book.sleep[d];
    if (m == null) continue;
    if (prev)
      line(
        x(prev),
        y(book.sleep[prev] / 60),
        x(d),
        y(m / 60),
        "#2956ad",
        2.2,
        d - prev > 1 ? "4 5" : "",
      );
    prev = d;
  }
  for (let d = 1; d <= n; d++)
    if (book.sleep[d] != null) {
      svg +=
        '<circle cx="' +
        x(d) +
        '" cy="' +
        y(book.sleep[d] / 60) +
        '" r="' +
        (d === focusDay ? 5 : 3.6) +
        '" fill="#204b9c" stroke="#fcfbf6" stroke-width="1.2"/>';
    }
  graph.innerHTML =
    svg +
    "</svg>" +
    (!vals.length
      ? '<span class="empty">Здесь появится график сна</span>'
      : "");
  $("average").innerHTML = vals.length
    ? "В среднем <b>" +
      clock(Math.round(vals.reduce((a, b) => a + b) / vals.length)) +
      "</b>"
    : "В часах";
  const v = book.sleep[focusDay];
  $("night").innerHTML =
    (dateOf(focusDay) === today ? "Сегодня, " : "") +
    full(focusDay) +
    "<b>" +
    (v == null ? "Нет записи" : clock(v)) +
    "</b>";
  $("record").textContent = "Записать сон";
  renderSleepHistory();
}
function renderSleepHistory() {
  const list = $("sleepHistory");
  list.replaceChildren();
  $("sleepEmpty").hidden = Object.keys(book.sleep).length > 0;
  for (const day of Object.keys(book.sleep)
    .map(Number)
    .sort((a, b) => b - a)) {
    const item = document.createElement("li");
    const summary = document.createElement("div");
    const duration = document.createElement("strong");
    duration.textContent = clock(book.sleep[day]);
    summary.append(full(day), duration);
    const change = document.createElement("button");
    change.textContent = "Изменить";
    change.onclick = () => {
      focusDay = day;
      night();
    };
    const remove = document.createElement("button");
    remove.className = "no";
    remove.textContent = "Удалить";
    remove.onclick = () => {
      if (!confirm("Удалить запись сна за " + full(day) + "?")) return;
      delete book.sleep[day];
      save();
      draw();
    };
    item.append(summary, change, remove);
    list.append(item);
  }
}
let startX = null,
  dragged = false;
$("graph").onpointerdown = (e) => {
  startX = e.clientX;
  dragged = false;
  $("graph").setPointerCapture(e.pointerId);
};
$("graph").onpointermove = (e) => {
  if (startX == null || (Math.abs(e.clientX - startX) < 4 && !dragged)) return;
  dragged = true;
  focusDay = sc(e.clientX);
  draw();
};
$("graph").onpointercancel = () => {
  startX = null;
};
$("graph").onpointerup = (e) => {
  if (startX == null) return;
  startX = null;
  focusDay = sc(e.clientX);
  draw();
};
window.addEventListener("resize", () => {
  alignDays();
  draw();
});
function refresh() {
  if ($("sheet").open) return;
  const was = today;
  today = localDay();
  if (!$("sheet").open && was !== today && month === was.slice(0, 7))
    openMonth(today.slice(0, 7));
}
document.addEventListener("visibilitychange", refresh);
window.addEventListener("pageshow", refresh);
window.addEventListener("storage", (e) => {
  if (e.key === key()) {
    book = load(month);
    renderGrid();
    draw();
  }
});
setInterval(refresh, 30000);
openMonth(month);
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
