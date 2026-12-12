/**
 * Защита от выдуманных чисел: каждое число в тексте триажа должно встречаться в фактах,
 * переданных модели (или быть днём/часом из разрешённого набора). Иначе — fallback.
 */

/** Все числа из вложенного JSON фактов (рекурсивно), округлённые до 0.1. */
export function numbersIn(value: unknown): ReadonlySet<number> {
  const walk = (v: unknown): readonly number[] => {
    if (typeof v === "number") return [v];
    if (Array.isArray(v)) return v.flatMap(walk);
    if (v !== null && typeof v === "object") return Object.values(v).flatMap(walk);
    return [];
  };
  return new Set(walk(value).map(norm));
}

const norm = (n: number): number => Math.round(n * 10) / 10;

/** Числа, которые всегда можно упоминать: 22:00 (граница вечера), 3 шага, 0. */
const ALWAYS_ALLOWED: readonly number[] = [0, 1, 2, 3, 22];

/** Числа в тексте: "4.5", "22:00" → 22 и 0, "85%" → 85. */
export function numbersInText(text: string): readonly number[] {
  return (text.match(/\d+\.?\d*/g) ?? []).map(Number).map(norm);
}

export function onlyKnownNumbers(texts: readonly string[], facts: unknown): boolean {
  const known = new Set([...numbersIn(facts), ...ALWAYS_ALLOWED]);
  return texts.every((t) => numbersInText(t).every((n) => known.has(n)));
}

/** Слова-обещания про исход: в совете для невыполнимой недели их быть не должно (MPQA-007). */
const OUTCOME_CLAIM = /\b(risk|score|readiness|ready|guarantee[sd]?|percent)\b|%/i;

/** Числительные английского: из них собираются составные («twenty-two», «one hundred and sixty»). */
const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TEENS = [
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES = ["hundred", "thousand", "million", "billion"];
/** Неправильные порядковые; остальные — кардинал + «th», десятки — «-ty» → «-tieth». */
const IRREGULAR_ORDINALS = ["first", "second", "third", "fifth", "eighth", "ninth", "twelfth"];
/** Количества и кратности, которые тоже называют число. «once» не берём: чаще это союз «как только». */
const QUANTITIES = [
  "half",
  "halves",
  "quarter",
  "dozen",
  "couple",
  "pair",
  "single",
  "double",
  "triple",
  "quadruple",
  "twice",
  "thrice",
];

const ordinalOf = (w: string): string => (w.endsWith("ty") ? `${w.slice(0, -1)}ieth` : `${w}th`);
const CARDINALS = [...UNITS, ...TEENS, ...TENS, ...SCALES];
const ORDINALS = [
  ...IRREGULAR_ORDINALS,
  ...CARDINALS.filter(
    (w) => !["one", "two", "three", "five", "eight", "nine", "twelve"].includes(w),
  ).map(ordinalOf),
];
const NUMBER_WORDS: ReadonlySet<string> = new Set(
  [...CARDINALS, ...ORDINALS, ...QUANTITIES].flatMap((w) => [w, `${w}s`]),
);

/** Корректное римское число (I…MMMCMXCIX): «iv», «XII», «mix»; но не «did», «civil», «dim», «mid». */
const ROMAN = /^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;
/** Слова, за которыми идёт номер: «chapter iv», «Part I», «unit ii» (MPQA-008, ретест 14e98ba). */
const NUMBERED_NOUNS = new Set(
  [
    "chapter",
    "part",
    "unit",
    "section",
    "lesson",
    "module",
    "volume",
    "vol",
    "book",
    "act",
    "scene",
    "appendix",
    "phase",
    "stage",
    "week",
    "day",
    "level",
    "step",
    "page",
    "problem",
    "exercise",
    "question",
    "task",
    "lab",
    "topic",
    "lecture",
    "paper",
    "quiz",
    "exam",
    "test",
    "article",
    "figure",
    "table",
  ].flatMap((w) => [w, `${w}s`]),
);

/**
 * Римское число как число, а не как слово:
 * - заглавными от двух знаков, где угодно: «Algebra II», «XIV»;
 * - любым регистром, даже одной буквой, после слова-номера: «chapter iv», «Part I»;
 * - любым регистром как пункт списка: «(iv)», «ii)».
 * Строчные «i», «mix», «did», «civil» в обычном тексте числом не считаются.
 */
function hasRomanNumeral(text: string): boolean {
  return [...text.matchAll(/[A-Za-z]+/g)].some((m, i, all) => {
    const word = m[0];
    if (!ROMAN.test(word)) return false;
    if (word.length >= 2 && word === word.toUpperCase()) return true;
    const prev = i > 0 ? all[i - 1]?.[0].toLowerCase() : undefined;
    if (prev !== undefined && NUMBERED_NOUNS.has(prev)) return true;
    const after = text.charAt(m.index + word.length);
    return after === ")";
  });
}

/** Число словами где угодно в тексте: «sixty minute break», «twenty-two», «a third of», «chapter iv». */
export function hasNumberWord(text: string): boolean {
  const words = text.toLowerCase().split(/[^a-z]+/);
  return words.some((w) => NUMBER_WORDS.has(w)) || hasRomanNumeral(text);
}

/** Любой числовой символ Юникода: цифры, «½», «²», арабские и прочие цифры. */
const NUMERIC_CHAR = /\p{N}/u;

/** Совет без единого числа (цифрами, словами или римскими), без времени и без обещаний про риск (MPQA-008). */
export function coachStepIsSafe(step: string): boolean {
  return !OUTCOME_CLAIM.test(step) && !NUMERIC_CHAR.test(step) && !hasNumberWord(step);
}
