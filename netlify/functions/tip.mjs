// GET /api/tip returns one study tip per day, for example:
// { "date": "2026-12-22", "tip": "Start with the hardest topic." }

const TIPS = [
  "Start with the hardest topic, while your mind is fresh.",
  "Study for 25 minutes, then rest for 5 minutes.",
  "Close your notes and write what you remember.",
  "Do one past exam with a clock next to you.",
  "Explain the lesson to a friend in simple words.",
  "Put your phone in another room when you study.",
  "Sleep well. Your brain keeps lessons better after sleep.",
  "Review today's lesson again tomorrow for 10 minutes.",
  "Write a one-page summary for each chapter.",
  "Do exercises. Reading the answers is not enough.",
  "Make a list of your mistakes and read it before the exam.",
  "Drink water and take a short walk between two lessons.",
  "Mix two modules in one day so you stay awake.",
  "Prepare your student card and pens the night before."
];

// Today's date in Algeria, as "2026-12-22". Netlify servers use UTC.
function todayInAlgeria() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Algiers", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export default async () => {
  const date = todayInAlgeria();
  const dayNumber = Date.parse(date) / 86400000;
  return Response.json(
    { date, tip: TIPS[dayNumber % TIPS.length] },
    { headers: { "Cache-Control": "no-store" } }
  );
};

export const config = { path: "/api/tip" };
