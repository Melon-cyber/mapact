// Линтер + SAST: typescript-eslint (strict, с типами), eslint-plugin-security, правила Next.js и React Hooks;
// для чистого ядра (src/**/core/**) — eslint-plugin-functional и запрет времени/случайности/IO.
import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig } from "eslint/config";
import functional from "eslint-plugin-functional";
import reactHooks from "eslint-plugin-react-hooks";
import security from "eslint-plugin-security";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["node_modules/", "coverage/", "dist/", ".next/", "next-env.d.ts"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  security.configs.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [nextPlugin.configs["core-web-vitals"], reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // Правило не видит типов: в TS ключи — union-литералы (Mode, Level, SpeechLanguage) и индексы
      // массивов под noUncheckedIndexedAccess, произвольной строки-ключа от пользователя нет. ADR 0002.
      "security/detect-object-injection": "off",
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/**/core/**/*.ts"],
    plugins: { functional },
    rules: {
      "functional/no-let": "error",
      "functional/immutable-data": "error",
      "functional/type-declaration-immutability": [
        "error",
        { rules: [{ identifiers: ".+", immutability: "ReadonlyShallow", comparator: "AtLeast" }] },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "Текущее время в ядре запрещено — передайте now аргументом.",
        },
        {
          selector: "MemberExpression[object.name='Date'][property.name='now']",
          message: "Date.now() в ядре запрещён — передайте now аргументом.",
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: "Случайность в ядре запрещена — передайте rng аргументом.",
        },
        {
          selector: "Identifier[name='process']",
          message: "process (env, IO) в ядре запрещён — это оболочка.",
        },
        {
          selector: "Identifier[name='fetch']",
          message: "Сеть в ядре запрещена — это адаптер.",
        },
      ],
    },
  },
);
