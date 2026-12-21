"use strict";

const waterPage = document.getElementById("waterPage");
const diaryPage = document.getElementById("diaryPage");
const waterGoal = document.getElementById("waterGoal");
const waterAdd = document.getElementById("waterAdd");
const waterStorageKey = "v-kletku:water:1";
const waterElement = (id) => document.getElementById(id);

const waterDateInput = waterElement("waterDateInput");
let selectedWaterDate = "";

function readWater() {
  try {
    return (
      JSON.parse(localStorage.getItem(waterStorageKey)) ?? {
        goal: null,
        days: {},
      }
    );
  } catch {
    return { goal: null, days: {} };
  }
}

function updateWater(change) {
  try {
    const data = readWater();
    change(data);
    localStorage.setItem(waterStorageKey, JSON.stringify(data));
    waterElement("waterError").textContent = "";
    renderWater();
    return true;
  } catch {
    waterElement("waterError").textContent =
      "Не удалось сохранить запись на телефоне.";
    return false;
  }
}

function renderWater() {
  const data = readWater();
  const today = localDay();
  const day = selectedWaterDate || today;
  const isToday = day === today;
  const entries = data.days[day] ?? [];
  waterDateInput.max = today;
  waterDateInput.value = day;
  waterElement("addGlass").hidden = !isToday;
  waterAdd.hidden = !isToday;
  waterGoal.hidden = !isToday;
  waterElement("waterHistoryTitle").textContent = isToday
    ? "Сегодня"
    : new Date(day + "T12:00:00").toLocaleDateString("ru", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
  const total = entries.reduce((sum, entry) => sum + entry.volume, 0);
  const fraction = data.goal ? total / data.goal : 0;
  waterElement("liquid").style.setProperty(
    "--level",
    Math.min(1, fraction) * 100 + "%",
  );
  waterElement("waterAmount").textContent =
    total + " мл" + (data.goal ? " / " + data.goal + " мл" : "");
  waterElement("waterStatus").textContent = data.goal
    ? Math.round(fraction * 100) +
      "% · " +
      (total >= data.goal
        ? "Цель достигнута"
        : "Осталось " + (data.goal - total) + " мл")
    : "Укажите дневную цель, чтобы увидеть прогресс";
  if (document.activeElement !== waterGoal.elements.goal)
    waterGoal.elements.goal.value = data.goal ?? "";
  const history = waterElement("waterHistory");
  history.replaceChildren();
  if (!entries.length) {
    const item = document.createElement("li");
    item.textContent = "Записей пока нет";
    history.append(item);
  }
  for (const entry of [...entries].reverse()) {
    const item = document.createElement("li");
    const summary = document.createElement("span");
    summary.textContent = entry.time + " · " + entry.volume + " мл";
    const remove = document.createElement("button");
    remove.textContent = "Удалить";
    remove.onclick = () =>
      updateWater((current) => {
        current.days[localDay()] = (current.days[localDay()] ?? []).filter(
          ({ id }) => id !== entry.id,
        );
      });
    item.append(summary);
    if (isToday) item.append(remove);
    history.append(item);
  }
}

function addWater(volume) {
  return updateWater((data) => {
    const entries = (data.days[localDay()] ??= []);
    const time = new Date().toLocaleTimeString("ru", {
      hour: "2-digit",
      minute: "2-digit",
    });
    entries.push({ id: crypto.randomUUID(), time, volume });
  });
}

function routeWater() {
  const isWater = location.hash === "#water";
  waterPage.hidden = !isWater;
  diaryPage.hidden = isWater;
  if (isWater) renderWater();
  else {
    alignDays();
    draw();
  }
  window.scrollTo(0, 0);
}

waterElement("openWater").onclick = () => {
  location.hash = "water";
};
waterElement("backDiary").onclick = () => {
  location.hash = "";
};
waterDateInput.onchange = () => {
  if (waterDateInput.validity.valid) selectedWaterDate = waterDateInput.value;
  renderWater();
};
waterElement("waterYesterday").onclick = () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  selectedWaterDate =
    yesterday.getFullYear() +
    "-" +
    pad(yesterday.getMonth() + 1) +
    "-" +
    pad(yesterday.getDate());
  renderWater();
};
waterElement("waterToday").onclick = () => {
  selectedWaterDate = "";
  renderWater();
};
waterElement("addGlass").onclick = () => addWater(200);
waterAdd.onsubmit = (event) => {
  event.preventDefault();
  if (addWater(waterAdd.elements.volume.valueAsNumber)) waterAdd.reset();
};
waterGoal.onsubmit = (event) => {
  event.preventDefault();
  updateWater((data) => {
    data.goal = waterGoal.elements.goal.valueAsNumber;
  });
};
window.addEventListener("hashchange", routeWater);
window.addEventListener("pageshow", () => {
  if (!waterPage.hidden) renderWater();
});
document.addEventListener("visibilitychange", () => {
  if (!waterPage.hidden && !document.hidden) renderWater();
});
let displayedWaterDay = localDay();
setInterval(() => {
  if (!waterPage.hidden && displayedWaterDay !== localDay()) {
    displayedWaterDay = localDay();
    renderWater();
  }
}, 15000);
routeWater();
