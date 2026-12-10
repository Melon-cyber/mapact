/** Чистые хелперы формата времени: минуты ↔ "HH:MM", день горизонта → дата. Без «сегодня». */

const pad = (n: number): string => String(n).padStart(2, "0");

/** "HH:MM" → минуты от 00:00. */
export function clockToMinutes(clock: string): number {
  const [h = "0", m = "0"] = clock.split(":");
  return Number(h) * 60 + Number(m);
}

/** Минуты от 00:00 → "HH:MM" (24:00 остаётся 24:00 — конец дня). */
export function minutesToClock(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** "YYYY-MM-DD" + dayIndex → "YYYY-MM-DD" (календарная арифметика в UTC, без часовых поясов). */
export function addDaysIso(startDateIso: string, dayIndex: number): string {
  const [y = 1970, m = 1, d = 1] = startDateIso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + dayIndex));
  return `${String(date.getUTCFullYear())}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Короткое имя дня недели для даты "YYYY-MM-DD". */
export function weekdayOf(dateIso: string): string {
  const [y = 1970, m = 1, d = 1] = dateIso.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "";
}

/** Локальная дата браузера/сервера в "YYYY-MM-DD" — вызывает только оболочка (UI). */
export function localDateIso(now: Date): string {
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Часы с шагом 0.5 без хвостов плавающей точки. */
export const roundHalf = (hours: number): number => Math.round(hours * 2) / 2;
