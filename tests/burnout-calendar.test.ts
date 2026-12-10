import { describe, expect, it } from "vitest";

import { exportIcs } from "@/modules/burnout_engine";

import { block, planOf, studyTask } from "./mapact-fixtures";

describe("AC-7: RFC 5545 export", () => {
  it("uses CRLF, floating appointments, deterministic unique UIDs and UTC DTSTAMP", () => {
    const exam = studyTask("exam", { deadlineDay: 2 });
    const afterHorizon = studyTask("external", { deadlineDay: 3 });
    const study = block(exam.id, 0, 1350, 90);
    const plan = planOf({
      startDateIso: "2028-02-28",
      horizonDays: 3,
      tasks: [exam, afterHorizon],
      blocks: [study, study],
    });
    const calendar = exportIcs(plan, { calendarName: "MaPact" });
    expect(exportIcs(plan, { calendarName: "MaPact" })).toBe(calendar);
    expect(calendar).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(calendar).toMatch(/\r\nEND:VCALENDAR\r\n$/);
    expect(calendar.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/u);
    expect(calendar).not.toContain("TZID");
    const lines = calendar.split("\r\n");
    expect(lines).toContain("DTSTART:20280228T223000");
    expect(lines).toContain("DTEND:20280229T000000");
    expect(lines).toContain("DTSTART:20280301T090000");
    expect(lines).toContain("DTSTAMP:20280228T000000Z");
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(3);
    expect(calendar).not.toContain("SUMMARY:Exam: external");
    const uids = lines.filter((line) => line.startsWith("UID:"));
    expect(uids).toHaveLength(3);
    expect(new Set(uids).size).toBe(3);
  });

  it("escapes text including bare CR and folds UTF-8 without splitting code points", () => {
    const title = "🔥Урок\u{00E9},".repeat(5) + ";\\ A\r\nB\rC\nD";
    const task = studyTask("unicode", { title, subject: "A, B", isExam: false });
    const plan = planOf({ tasks: [task], blocks: [block(task.id, 0, 420)] });
    const calendar = exportIcs(plan, { calendarName: "MaPact;\nРабота, дома" });
    const encoder = new TextEncoder();
    expect(calendar.split("\r\n").every((line) => encoder.encode(line).length <= 75)).toBe(true);
    expect(calendar).toContain("\r\n ");
    const unfolded = calendar.replaceAll("\r\n ", "");
    expect(unfolded).toContain("X-WR-CALNAME:MaPact\\;\\nРабота\\, дома\r\n");
    expect(unfolded).toContain(
      "SUMMARY:" + "🔥Урокé\\,".repeat(5) + "\\;\\\\ A\\nB\\nC\\nD (A\\, B)\r\n",
    );
  });

  it("exports an empty calendar without fake study appointments", () => {
    const calendar = exportIcs(planOf(), { calendarName: "Empty" });
    expect(calendar).toContain("BEGIN:VFREEBUSY\r\n");
    expect(calendar).not.toContain("BEGIN:VEVENT");
  });
});
