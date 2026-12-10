// Единая проверка проекта: npm run check (npm run check:fix — сначала автоисправление).
// Шаги идут по порядку; первая ошибка останавливает прогон.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const bin = path.resolve("node_modules", ".bin");
const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ""}` };
// tests/ — зона QA; пока её нет, границы проверяем только в src.
const cruiseTargets = existsSync("tests") ? "src tests" : "src";

const steps = [
  ["Формат (prettier)", "prettier --check ."],
  ["Линтер + SAST (eslint: strict, security, next, functional)", "eslint --max-warnings 0 ."],
  ["Типы (tsc strict)", "tsc --noEmit"],
  ["Границы модулей (dependency-cruiser)", `depcruise ${cruiseTargets}`],
  ["Размер файлов (300 предупреждение / 400 ошибка)", "node scripts/check-file-size.mjs"],
  ["Тесты (vitest)", "vitest run"],
  ["Уязвимости зависимостей прода (npm audit)", "npm audit --omit=dev"],
];
const fixSteps = ["prettier --write .", "eslint --fix ."];

// Команды фиксированы выше, ввода пользователя нет — shell нужен для .cmd-обёрток Windows.
const run = (command) => spawnSync(command, { stdio: "inherit", shell: true, env }).status ?? 1;

if (process.argv.includes("--fix")) fixSteps.forEach(run);
for (const [index, [title, command]] of steps.entries()) {
  console.log(`\n=== [${index + 1}/${steps.length}] ${title}`);
  if (run(command) !== 0) {
    console.log(`\nПРОВАЛ на шаге «${title}». Исправьте и запустите снова.`);
    process.exit(1);
  }
}
console.log("\nВСЁ ЗЕЛЁНОЕ: check пройден.");
