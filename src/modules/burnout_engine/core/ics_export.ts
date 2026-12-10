import type { ExportIcs } from "@/shared/contracts/engine";
import { DEADLINE_MINUTE } from "@/shared/contracts/settings";
import { addDaysIso, minutesToClock } from "@/shared/time";

const crlf = "\r\n";
const unicodeText = (text: string) => text.replace(/[\uD800-\uDFFF]/gu, "\uFFFD");

function escapeText(text: string): string {
  return Array.from(unicodeText(text))
    .filter(
      (char) => char === "\t" || char === "\r" || char === "\n" || (char >= " " && char !== "\x7f"),
    )
    .join("")
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r\n|[\r\n]/gu, "\\n");
}

function foldLine(line: string, encoder: TextEncoder): string {
  const folded = Array.from(line).reduce<Readonly<{ text: string; bytes: number }>>(
    ({ text, bytes }, char) => {
      const size = encoder.encode(char).length;
      return bytes + size <= 75
        ? { text: text + char, bytes: bytes + size }
        : { text: text + crlf + " " + char, bytes: 1 + size };
    },
    { text: "", bytes: 0 },
  );
  return folded.text;
}

const compactDate = (iso: string) => iso.replaceAll("-", "");

function timestamp(startDateIso: string, day: number, minute: number): string {
  const iso = addDaysIso(startDateIso, day + Math.floor(minute / 1440));
  const clock = minutesToClock(minute % 1440).replace(":", "");
  return `${compactDate(iso)}T${clock}00`;
}

export const exportIcs: ExportIcs = (plan, { calendarName }) => {
  const tasks = new Map(plan.tasks.map((task) => [task.id, task]));
  // DTSTAMP is UTC as required by RFC 5545; appointment times are floating.
  const dateStamp = `DTSTAMP:${compactDate(plan.startDateIso)}T000000Z`;
  const studyEvents = plan.blocks.flatMap((block, index) => {
    const task = tasks.get(block.taskId);
    if (task === undefined) return [];
    const date = plan.startDateIso;
    const uid = `study-${date}-${task.id}-${encodeURIComponent(unicodeText(block.id))}-${String(index)}@mapact`;
    return [
      "BEGIN:VEVENT",
      `UID:${uid}`,
      dateStamp,
      `DTSTART:${timestamp(date, block.dayIndex, block.startMinute)}`,
      `DTEND:${timestamp(date, block.dayIndex, block.endMinute)}`,
      `SUMMARY:${escapeText(`${task.title} (${task.subject})`)}`,
      "END:VEVENT",
    ];
  });
  const exams = plan.tasks
    .filter((task) => task.isExam && task.deadlineDay < plan.horizonDays)
    .flatMap((task) => [
      "BEGIN:VEVENT",
      `UID:exam-${plan.startDateIso}-${task.id}@mapact`,
      dateStamp,
      `DTSTART:${timestamp(plan.startDateIso, task.deadlineDay, DEADLINE_MINUTE)}`,
      `SUMMARY:${escapeText(`Exam: ${task.title}`)}`,
      "END:VEVENT",
    ]);
  const components = [...studyEvents, ...exams];
  const encoder = new TextEncoder();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MaPact//Study Pact//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    ...(components.length > 0
      ? components
      : ["BEGIN:VFREEBUSY", `UID:empty-${plan.startDateIso}@mapact`, dateStamp, "END:VFREEBUSY"]),
    "END:VCALENDAR",
    "",
  ]
    .map((line) => foldLine(line, encoder))
    .join(crlf);
};
