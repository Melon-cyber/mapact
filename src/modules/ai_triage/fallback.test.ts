import { describe, expect, it } from "vitest";

import { fallbackDecompose } from "./core/fallback-decompose";
import { numbersInText, onlyKnownNumbers } from "./core/number-guard";

describe("fallbackDecompose", () => {
  it("splits the spec example into three tasks with a shared Friday deadline", () => {
    // 2026-12-14 — понедельник, пятница = день 4.
    const tasks = fallbackDecompose(
      "IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday",
      7,
      "2026-12-14",
    );
    expect(tasks.map((t) => [t.subject, t.isExam, t.deadlineDay])).toEqual([
      ["IELTS", false, 4],
      ["IELTS", true, 4],
      ["Physics", true, 4],
    ]);
    expect(tasks[2]?.title).toBe("Physics quiz");
  });

  it("reads explicit hours, tomorrow and admin chores", () => {
    const [chore, essay] = fallbackDecompose(
      "- print the lab form tomorrow\n- history essay 3.5h",
      5,
      "2026-12-14",
    );
    expect(chore).toMatchObject({ cognitiveType: "admin", deadlineDay: 1, requiredHours: 0.5 });
    expect(essay).toMatchObject({
      cognitiveType: "deep",
      requiredHours: 3.5,
      subject: "History",
      deadlineDay: 5,
    });
  });
});

describe("number guard", () => {
  it("extracts numbers from clock times and percentages", () => {
    expect(numbersInText("Stop by 22:00, you are 85% ready after 4.5 h")).toEqual([22, 0, 85, 4.5]);
  });

  it("accepts known numbers and rejects invented ones", () => {
    const facts = { burnoutScore: 91, days: [{ overHours: 2.25 }] };
    expect(onlyKnownNumbers(["Risk 91, Day 2 is 2.3 h over."], facts)).toBe(true);
    expect(onlyKnownNumbers(["Risk 97."], facts)).toBe(false);
  });
});
