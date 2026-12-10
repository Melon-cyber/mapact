# 0002. Next.js App Router; модули с core/ и adapters/ вместо срезов с БД

- Дата: 2026-12-10 (перенесено из MaSpar, ADR 0002 от 2026-12-05)
- Статус: принято

## Контекст
Спека 0001 требует Next.js App Router, Tailwind и деплой на Vercel Hobby; БД и регистрации в MVP нет.
Базовый TS-шаблон рассчитан на Node без сборки (`src/main.ts`, `node:sqlite`, импорты с `.ts`, срезы `features/<срез>/{schema,core,repo,handler}`).

## Решение
- Next.js 16 + React 19 + Tailwind v4; `tsconfig`: `moduleResolution: bundler`, `jsx: react-jsx`, алиас `@/` → `src/`,
  импорты без расширения. Next при сборке сам дописывает `esModuleInterop` и `include` для `.next/types` — принимаем.
- Модуль = `index.ts` + `core/` (чистое ядро) + `adapters/` (внешние API). Срезов с `repo`/`db` нет: нет БД.
  Оболочка — роуты `src/app/api/**/route.ts`.
- dependency-cruiser: `shared/` ↛ модули и `app/`; модули ↛ `app/`; чужой модуль — только `index.ts`;
  `core/` ↛ node-модули и npm-пакеты, кроме `zod` (чистая валидация); `core/` → только своё ядро и `shared/`.
- eslint: правила Next.js (`core-web-vitals`) и React Hooks для `src/**`; для `src/**/core/**` — functional
  и запрет `Date`, `Math.random`, `process`, `fetch`.
- `security/detect-object-injection` выключено для `src/**/*.{ts,tsx}` (2026-12-05): правило без типов
  помечает каждый доступ `RECORD[key]`, хотя ключи — union-литералы контрактов, а индексы массивов проверяет
  `noUncheckedIndexedAccess`. Остальные правила `eslint-plugin-security` действуют.
- Ключи — только `loadSettings(process.env)` в серверных роутах (`app/api/_lib/deps.ts` с `import "server-only"`).
  Локально Next читает `.env.local` (в `.gitignore`).
- В `check` добавлен шаг `npm audit --omit=dev` (AC-8 спеки MaPact).
- Юнит-тесты ядра — рядом с кодом (`src/**/*.test.ts`), сценарные и контрактные — в `tests/` (зона QA).

Отброшено: Vite + отдельный сервер (два деплоя, спека требует Next); срезы `features/` с пустыми `repo` (церемония без пользы);
Pages Router (устаревает).

## Последствия
- `npm run build` дополнительно проверяет сборку как на Vercel; `check` его не запускает (долго) — запускать перед слиянием.
- Если появится БД — новый ADR и возврат к срезам с `repo`.
