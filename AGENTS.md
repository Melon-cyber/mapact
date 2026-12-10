# mapact — инструкция для агентов

Коротко и по делу. Полный свод правил — `knowledge/dev-principles.md` в базе Claude-Workspace.
Спека MVP — `docs/specs/0001-mapact-mvp.md` (v1.2).

## Назначение
MaPact — детерминированный симулятор выгорания студента и планировщик учёбы без урезания сна: Burnout Risk,
долг сна, тепловая карта нагрузки, Retention / Readiness к экзаменам, авто-перебалансировка и доказательство
нехватки часов; Gemini только разбирает свободный текст в задачи и пишет триаж по готовым цифрам.
Ryze Hacks 2026, трек Student Wellbeing and Productivity.

## Стек
Node.js 24+, TypeScript strict, Next.js 16 (App Router), React 19, Tailwind CSS v4, Zod v4 (контракты), Vitest; деплой — Vercel Hobby.
БД и логина нет: план живёт в браузере (`localStorage`, ключ `mapact:v1`). Проверки: prettier, eslint (typescript-eslint strict,
security, Next.js, React Hooks, functional для ядра), tsc, dependency-cruiser, размер файлов, vitest, `npm audit --omit=dev`.

## Карта папок
```
src/
  app/                         Next.js: страница симулятора, компоненты UI, роуты app/api/** (тонкая оболочка)
    simulator/                 клиентский UI: состояние, ползунки, Gauge, неделя, Retention, Diff, триаж, экспорт
    api/_lib/                  серверные помощники роутов: deps (env → клиенты, server-only), http, лимит запросов
  shared/                      общее без бизнес-логики; модули и app НЕ импортирует
    contracts/                 Zod-контракты: task, plan, settings, report, rebalance, preset, ai, engine (сигнатуры движка)
    presets/                   3 пресета: Finals Week Collapse, IELTS Sprint (7 Days), Hackathon + School Crunch
    time.ts, config.ts         формат времени и дат; настройки сервера из env
  modules/<модуль>/
    index.ts                   ЕДИНСТВЕННЫЙ публичный интерфейс модуля
    core/                      чистое ядро: Readonly-типы, без let/мутаций/IO/сети/времени/случайности; из npm — только zod
    adapters/                  внешние API (fetch) — зависимости аргументами
  modules/burnout_engine/      детерминированное ядро: load_model, retention_model, rebalance_solver, ics_export (ChatGPT)
  modules/ai_triage/           /api/decompose и /api/triage: Gemini, парсинг, защита чисел, fallback (Claude)
tests/                         контрактные, инвариантные и сценарные тесты QA (ChatGPT); юнит-тесты Claude — рядом с кодом
scripts/                       check.mjs (единая проверка), check-file-size.mjs
docs/                          specs, adr, qa, audits, devpost, ui
```
Импорты внутри src — через алиас `@/` без расширения (`@/shared/contracts/plan`); `enum` и `namespace` запрещены.

## Команды
```powershell
npm install                  # зависимости по package-lock.json
npm run check                # ЕДИНАЯ проверка (Definition of Done)
npm run check:fix            # сначала prettier --write и eslint --fix
npm run dev                  # локально http://localhost:3000 (GEMINI_API_KEY — из .env.local, он в .gitignore)
npm run build                # продакшен-сборка, как на Vercel
```
Без ключа приложение работает целиком: `/api/decompose` и `/api/triage` отвечают детерминированным fallback (`aiMode: "fallback"`).
`package.json → overrides` закрывает уязвимость `deepmerge-ts` в `eslint-plugin-functional`; убрать, когда плагин обновит зависимость.

## Архитектура (обязательно)
- **Модули** — `modules/<модуль>/`. Соседи и `app/` импортируют модуль **только** через его `index.ts`.
- **Контракт движка** — `shared/contracts/engine.ts` (ADR 0003): `simulate`, `rebalance`, `applyCuts`, `exportIcs`.
  Движок их реализует, UI вызывает на клиенте (`< 10 мс`, без сети). Причины в отчёте — коды, фразы собирает UI.
- **Ядро** (`core/`) — чистые функции: без IO, сети, логов, `process`, `Date.now()`, `new Date()`, `Math.random()`;
  `startDateIso` и настройки — аргументами. Zod в ядре можно.
- **Адаптеры** (`adapters/`) — единственное место с `fetch` к внешним API.
- **Роуты** `app/api/**/route.ts` — тонкие: `readJson(request, Schema)` → лимит запросов → функция модуля → JSON.
  Ключ — только `loadSettings(process.env)` в `app/api/_lib/deps.ts` (`server-only`); никаких `NEXT_PUBLIC_` для секретов.
- **`shared/`** не импортирует модули и `app/`; модули не импортируют `app/`.

## Definition of Done
1. `npm run check` зелёный.
2. У каждой новой функции ядра — юнит-тест рядом с кодом; адаптеры — тест с подменённым `fetch`.
3. UI-изменение — скриншоты 375 / 768 / 1440 в `docs/ui/0001/`, без горизонтального скролла на 375.
4. Архитектурное решение → ADR в `docs/adr/` (шаблон `0000-template.md`).
5. Файл не длиннее 300 строк (с 400 — ошибка). В диффе нет секретов, `.env*` не закоммичены.

## Команда агентов (задача 0001, спека — раздел 6)
| Агент | Роль | Пишет ТОЛЬКО в | Ветка |
|---|---|---|---|
| Claude (Claude Code) | главный разработчик, UI-инженер | `AGENTS.md`, конфиги, `check`, `src/shared/`, `src/modules/ai_triage/`, `src/app/`, `README.md`, `docs/adr/`, `docs/ui/` | `agent/claude/0001-mapact` |
| ChatGPT (Codex) | дебаггер, алгоритмист, QA-лид | `src/modules/burnout_engine/`, `tests/`, `docs/qa/` | `agent/chatgpt/0001-mapact-engine`, `agent/chatgpt/qa-0001` |
| Gemini (Antigravity) | стратег, ресерчер, аудитор | `docs/specs/`, `docs/audits/`, `docs/devpost/` | `agent/antigravity/0001-mapact-*` |

- Читать можно всё; чужие файлы не править — замечание в свой артефакт. В `main` не коммитить; пушить — только по просьбе пользователя.
- Исключение по «Передаче» задачи 0001: Claude создал заглушку `src/modules/burnout_engine/index.ts` (первая строка `// STUB`);
  ChatGPT заменяет её целиком, ответвившись от коммита Claude.
- Контракт (`src/shared/contracts/*`) меняет только Claude; нужна правка — баг-репорт в `docs/qa/` и «Передача».
- **Размер задачи:** S (баг, мелочь) — исполнитель → `check`; M (фича) — спека → код → QA;
  L (модуль, проект) — ресёрч + спека → код → QA → аудит. Сомнение — больший размер.
- **Этапы:** спека `docs/specs/NNNN-<фича>.md` (утверждает пользователь) → ветка Claude, `check` зелёный, скриншоты в `docs/ui/NNNN/`
  → движок и QA ChatGPT в ветках от ветки Claude → аудит Gemini → слияние в `main` делает Claude после `pass` и «ок» пользователя.
  `rework` — возврат на этап; больше двух кругов — решает пользователь.
- **Баг:** сначала падающий тест в `tests/` и диагноз (`docs/qa/bugs/`). Логика/алгоритмы — правит ChatGPT; UI/архитектура — Claude.
- Шаблоны артефактов — `0000-template.md` в каждой папке `docs/*/`.
- **Передача:** каждый этап заканчивается блоком (в чате и в конце артефакта):
  ```
  ## Передача
  - Кому: <Gemini | Claude | ChatGPT | пользователю>
  - Задача: NNNN <название>, размер S/M/L
  - Ветка: agent/<имя>/<задача> (коммит <hash>)
  - Прочитать: <файлы>
  - Сделать: <1–3 пункта>
  - Готово, когда: <проверяемый критерий>
  ```

## Процедуры (локальные скиллы)
- Новая операция в модуле — `.claude/skills/add-slice/SKILL.md`.
- Новый модуль — `.claude/skills/add-module/SKILL.md`.

## Чего НЕ делать
- Не импортировать внутренности чужого модуля — только его `index.ts`.
- Не вызывать время, случайность, `fetch`, `process` в `core/`.
- Не отдавать ключ Gemini в браузер и не логировать его; не снимать лимиты длины текста и частоты запросов у `/api/*`.
- Не ослаблять строгость (`any`, `@ts-expect-error`, `eslint-disable`) без комментария «почему» и строки в ADR.
- Не отключать и не обходить проверки `check`, не править их конфиги ради зелёного прогона.
- Не хардкодить пути к секретам и сами секреты.
<!-- Сюда — по одному короткому правилу после каждого промаха агента. -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
