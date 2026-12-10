// Лимит строк на файл: предупреждение с WARN, ошибка с FAIL. Тесты не считаются.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const WARN = 300;
const FAIL = 400;
const ROOTS = ["src", "scripts"];
const isTest = (file) => /\.test\.tsx?$/.test(file) || file.split(path.sep).includes("tests");

const files = ROOTS.flatMap((root) =>
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- корни из фиксированного ROOTS
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|tsx|mjs|js|css)$/.test(e.name))
    .map((e) => path.join(e.parentPath, e.name)),
);

let failed = false;
for (const file of files.filter((f) => !isTest(f))) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- файлы из обхода ROOTS
  const lines = readFileSync(file, "utf8").trimEnd().split(/\r?\n/).length;
  if (lines >= FAIL) {
    failed = true;
    console.log(`ОШИБКА ${file}: ${lines} строк (максимум ${FAIL - 1})`);
  } else if (lines > WARN) {
    console.log(`ВНИМАНИЕ ${file}: ${lines} строк — пора делить по смыслу`);
  }
}
process.exit(failed ? 1 : 0);
