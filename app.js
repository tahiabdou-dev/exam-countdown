"use strict";

const STORAGE_KEY = "exam-countdown";
const UNDO_SECONDS = 8;
const TIP_WAIT_MS = 4000;

// Used when /api/tip does not answer.
const LOCAL_TIPS = [
  "Study the hardest topic first.",
  "Take a 5-minute break after 25 minutes of work.",
  "Close your notes and write what you remember.",
  "Do one past exam with a clock next to you.",
  "Explain the lesson to a friend in simple words.",
  "Sleep well the night before the exam.",
  "Do exercises. Reading the answers is not enough."
];

const $ = (id) => document.getElementById(id);
const form = $("exam-form");

let exams = loadExams();
let messageTimer;
let lastView = "";

/* ---------- Saving ---------- */

function loadExams() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter((exam) =>
      exam && typeof exam.id === "string" && typeof exam.module === "string" &&
      !Number.isNaN(examMoment(exam).getTime()));
  } catch {
    return [];
  }
}

function saveExams() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
    $("storage-error").textContent = "";
  } catch {
    $("storage-error").textContent =
      "Your browser cannot save the exams. They will be lost when you close this page.";
  }
}

/* ---------- Dates ---------- */

// An exam has date "2027-01-15" and time "08:30", both in local time.
function examMoment(exam) {
  return new Date(`${exam.date}T${exam.time}`);
}

function toDateText(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Count calendar days, not blocks of 24 hours.
function daysLeft(exam, now) {
  const [year, month, day] = exam.date.split("-").map(Number);
  const examDay = Date.UTC(year, month - 1, day);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((examDay - today) / 86400000);
}

function daysText(exam, now) {
  if (examMoment(exam) <= now) return "Passed";
  const days = daysLeft(exam, now);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days left`;
}

function dateLine(exam) {
  const date = examMoment(exam).toLocaleDateString("en-GB", {
    weekday: "short", day: "2-digit", month: "2-digit", year: "numeric"
  });
  return `${date} at ${exam.time}`;
}

/* ---------- Showing the lists ---------- */

function addElement(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text; // textContent keeps typed HTML as plain text
  parent.append(element);
  return element;
}

function makeCard(exam, now) {
  const card = document.createElement("li");
  const passed = examMoment(exam) <= now;
  card.className = "exam";
  if (exam.done) card.classList.add("done");
  else if (passed) card.classList.add("passed");
  else if (daysLeft(exam, now) <= 3) card.classList.add("soon");

  addElement(card, "p", "days", exam.done ? "Done" : daysText(exam, now));
  addElement(card, "h3", "", exam.module);
  addElement(card, "p", "", dateLine(exam));
  if (exam.room) addElement(card, "p", "", `Room: ${exam.room}`);

  const actions = addElement(card, "div", "actions", "");
  const doneText = exam.done ? "Undo" : "Done";
  const doneButton = addElement(actions, "button", "", doneText);
  doneButton.type = "button";
  doneButton.setAttribute("aria-label", `${doneText}: ${exam.module}`);
  doneButton.addEventListener("click", () => toggleDone(exam));

  const deleteButton = addElement(actions, "button", "delete", "Delete");
  deleteButton.type = "button";
  deleteButton.setAttribute("aria-label", `Delete: ${exam.module}`);
  deleteButton.addEventListener("click", () => deleteExam(exam));
  return card;
}

function render() {
  const now = new Date();
  $("date").min = toDateText(now);

  // Do nothing if the screen would look the same (this keeps keyboard focus).
  const view = JSON.stringify(exams.map((exam) => [exam, daysText(exam, now)]));
  if (view === lastView) return;
  lastView = view;

  const sorted = [...exams].sort((a, b) => examMoment(a) - examMoment(b));
  const open = sorted.filter((exam) => !exam.done);
  const coming = open.filter((exam) => examMoment(exam) > now);
  const passed = open.filter((exam) => examMoment(exam) <= now);
  const done = sorted.filter((exam) => exam.done);

  $("exam-list").replaceChildren(...[...coming, ...passed].map((exam) => makeCard(exam, now)));
  $("done-list").replaceChildren(...done.map((exam) => makeCard(exam, now)));
  $("empty").hidden = open.length > 0;
  $("done-section").hidden = done.length === 0;
}

/* ---------- Actions ---------- */

function update() {
  saveExams();
  render();
}

function toggleDone(exam) {
  exam.done = !exam.done;
  update();
  $("exams-title").focus({ preventScroll: true });
  showMessage(exam.done ? `Done: ${exam.module}` : `Back in the list: ${exam.module}`);
}

function deleteExam(exam) {
  exams = exams.filter((other) => other.id !== exam.id);
  update();
  $("exams-title").focus({ preventScroll: true });
  showMessage(`Deleted: ${exam.module}`, () => {
    exams.push(exam);
    update();
  });
}

function hideMessage() {
  clearTimeout(messageTimer);
  $("message").classList.remove("show");
}

function showMessage(text, undo) {
  clearTimeout(messageTimer);
  $("message-text").textContent = text;
  $("message-undo").hidden = !undo;
  $("message-undo").onclick = undo ? () => { undo(); hideMessage(); } : null;
  $("message").classList.add("show");
  messageTimer = setTimeout(hideMessage, undo ? UNDO_SECONDS * 1000 : 3000);
}

/* ---------- Form ---------- */

function setError(field, text) {
  $(`${field}-error`).textContent = text;
  $(field).setAttribute("aria-invalid", text ? "true" : "false");
}

function checkForm(exam, now) {
  const errors = { module: "", date: "", time: "" };
  const today = toDateText(now);

  if (!exam.module) errors.module = "Write the module name.";

  if (!exam.date) errors.date = "Choose a full date.";
  else if (exam.date.length !== 10) errors.date = "Check the year.";
  else if (exam.date < today) errors.date = "This date is in the past.";

  if (!exam.time) errors.time = "Choose a time.";
  else if (exam.date === today && examMoment(exam) <= now) {
    errors.time = "This time has passed.";
  }
  return errors;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const exam = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    module: $("module").value.trim(),
    date: $("date").value,
    time: $("time").value,
    room: $("room").value.trim(),
    done: false
  };

  const errors = checkForm(exam, new Date());
  for (const field in errors) setError(field, errors[field]);
  const firstError = Object.keys(errors).find((field) => errors[field]);
  if (firstError) {
    $(firstError).focus();
    return;
  }

  exams.push(exam);
  update();
  form.reset();
  showMessage(`Added: ${exam.module}`);
});

for (const field of ["module", "date", "time"]) {
  $(field).addEventListener("input", () => setError(field, ""));
}

/* ---------- Study tip ---------- */

function localTip() {
  const now = new Date();
  const dayNumber = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  return LOCAL_TIPS[dayNumber % LOCAL_TIPS.length];
}

async function fetchTip() {
  // A page opened with a double-click has no server to ask.
  if (location.protocol === "file:") throw new Error("No server");
  const response = await fetch("/api/tip", { signal: AbortSignal.timeout(TIP_WAIT_MS) });
  if (!response.ok) throw new Error(`Tip error ${response.status}`);
  const { tip } = await response.json();
  if (typeof tip !== "string" || !tip.trim()) throw new Error("No tip in the answer");
  return tip;
}

async function showTip() {
  let tip;
  let offline = false;
  try {
    tip = await fetchTip();
  } catch {
    tip = localTip();
    offline = true;
  }
  $("tip-text").textContent = tip;
  $("tip-badge").hidden = !offline;
}

/* ---------- Start ---------- */

// Keep two open tabs the same.
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    exams = loadExams();
    render();
  }
});

// Keep the days correct if the page stays open.
setInterval(render, 30000);
document.addEventListener("visibilitychange", render);

render();
showTip();

// Save the app for offline use. This needs a website, not a double-clicked file.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch((error) => {
    console.warn("Offline mode is not available:", error);
  });
}
