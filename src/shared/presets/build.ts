/** Компактная запись данных пресетов: интервалы "HH:MM" режутся на блоки по 30–90 минут. */
import type { BusyWindow, StudyBlock } from "../contracts/plan";
import { clockToMinutes } from "../time";

const MAX_CHUNK = 90;

/** Блоки задачи в день dayIndex на отрезке [from, to): куски по 90 мин, остаток в конце. */
export function blocks(taskId: string, dayIndex: number, from: string, to: string): StudyBlock[] {
  const start = clockToMinutes(from);
  const end = clockToMinutes(to);
  const count = Math.ceil((end - start) / MAX_CHUNK);
  return Array.from({ length: count }, (_, i) => {
    const s = start + i * MAX_CHUNK;
    const e = Math.min(end, s + MAX_CHUNK);
    return {
      id: `${taskId}-d${String(dayIndex)}-${String(s)}`,
      taskId,
      dayIndex,
      startMinute: s,
      endMinute: e,
    };
  });
}

/** Одинаковая занятость в несколько дней (школа, клуб, экзамен). */
export function busy(
  days: readonly number[],
  from: string,
  to: string,
  label: string,
): BusyWindow[] {
  return days.map((dayIndex) => ({
    dayIndex,
    startMinute: clockToMinutes(from),
    endMinute: clockToMinutes(to),
    label,
  }));
}
