import { describe, expect, it } from "vitest";

import { coachStepIsSafe, hasNumberWord } from "./core/number-guard";

describe("hasNumberWord (MPQA-008)", () => {
  it.each([
    "Take a sixty minute break.",
    "Protect your eight hours of sleep.",
    "Rest for twenty-two minutes.",
    "Study for one hundred and ten minutes.",
    "Spend a third of the evening on review.",
    "Do the ninetieth flashcard last.",
    "Take seventeen breaks.",
    "Plan the first block carefully.",
    "Rest half an hour.",
    "A dozen flashcards is enough.",
    "Do a couple of short reviews.",
    "Review twice before bed.",
    "Finish Algebra II before the evening stop.",
    "Thousands of students feel this way.",
  ])("finds the number in %s", (text) => {
    expect(hasNumberWord(text)).toBe(true);
  });

  it.each([
    "Start with the task you dread most and stop at your evening stop.",
    "Once you finish a block, stand up and stretch.",
    "Keep a full night of sleep and take short breaks.",
    "I know this is a lot; be kind to yourself.",
    "Tenacity matters, but so does rest.",
  ])("finds no number in %s", (text) => {
    expect(hasNumberWord(text)).toBe(false);
  });
});

describe("coachStepIsSafe", () => {
  it("rejects digits, other numeric characters, number words and outcome claims", () => {
    for (const step of [
      "Wrap up by 22:00.",
      "Rest for ½ an hour.",
      "Take a sixty minute break before your evening stop.",
      "This keeps your risk low.",
    ])
      expect(coachStepIsSafe(step)).toBe(false);
  });

  it("accepts plain advice", () => {
    expect(
      coachStepIsSafe(
        "Start each day with the task you dread most and keep your evening stop and a full night of sleep.",
      ),
    ).toBe(true);
  });
});
