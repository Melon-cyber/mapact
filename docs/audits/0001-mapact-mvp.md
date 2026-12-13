# 0001. MaPact MVP — независимый аудит

- Аудитор: Gemini (Antigravity) · Дата: 2026-12-13
- Базовая ревизия: `main` `f2b8d7f` (код: `abd77f0`, QA: `c5c9a7b`, спека: `f2b8d7f`)
- Проверенный продакшен: `https://mapact-study.vercel.app` · Репозиторий: `https://github.com/Melon-cyber/mapact`
- **Вердикт: pass**

## Соответствие спеке (`docs/specs/0001-mapact-mvp.md` v1.2 + ADR 0001–0011)

| Критерий приёмки | Где реализован | Чем подтверждён | Ок? |
|---|---|---|---|
| **AC-1** — 3 пресета в 1 клик без регистрации (`Finals Week Collapse`, `IELTS Sprint (7 Days)`, `Hackathon + School Crunch`) | `src/shared/presets/`, `src/app/simulator/` | `src/shared/presets/presets.test.ts` (5 тестов), скриншоты `docs/ui/0001/01..04`, живой GET `https://mapact-study.vercel.app` → `HTTP 200` | **pass** |
| **AC-2** — Мгновенная клиентская симуляция «What if» (`< 10 мс`, без сети) | `src/modules/burnout_engine/core/load_model.ts`, `src/app/simulator/` | `tests/burnout-simulation.test.ts` (8 тестов), QA (`0,1–0,4 мс` на проде, Finals `97 → 67` при `5 → 8 ч` сна) | **pass** |
| **AC-3** — Инварианты ядра (воспроизводимость, интервалы > зубрёжки, инвариантность `S`, налог переключений, 0..100) | `src/modules/burnout_engine/core/` | `tests/burnout-simulation.test.ts`, `tests/burnout-rebalance.test.ts` (11 тестов), `src/modules/burnout_engine/model.test.ts` | **pass** |
| **AC-4** — Авто-перебалансировка с Before → After Diff и 0 ч после 22:00 | `src/modules/burnout_engine/core/rebalance_solver.ts`, `src/app/simulator/` | `tests/burnout-rebalance.test.ts`, скриншоты `02-finals-after-1440.png` (`97 → 9`, `47% → 73%`, `0 h` после 22:00) и `04-ielts-after-1440.png` (`73 → 0`, `59% → 91%`) | **pass** |
| **AC-5** — Префиксное доказательство невыполнимости + `recommendedCuts` и 1-клик `Apply cuts` | `src/modules/burnout_engine/core/rebalance_solver.ts`, `src/app/simulator/triage-card.tsx` | `tests/burnout-rebalance.test.ts`, скриншот `03-hackathon-infeasible-1440.png` (`30 h` против `22.5 h`, дефицит `7.5 h`, 4 среза → после Apply риск `1/100`) | **pass** |
| **AC-6** — `/api/decompose` и `/api/triage` (Gemini + числовая защита ADR 0010/0011 + fallback HTTP 200) | `src/modules/ai_triage/`, `src/app/api/` | `tests/mapact-api.test.ts` (13), `number-guard.test.ts` (30), `service.test.ts` (12), `deficit-steps.test.ts` (4), `fallback.test.ts` (4); живой POST `/api/decompose` на проде → `HTTP 200`, `aiMode: "gemini"`; живые QA-прогоны `/api/triage` на `abd77f0` → 7/9 Gemini без чисел, 2/9 fallback | **pass** |
| **AC-7** — Экспорт RFC 5545 `.ics` (плавающее время, CRLF) и Markdown + `localStorage` | `src/modules/burnout_engine/core/ics_export.ts`, `src/app/simulator/state.ts` | `tests/burnout-calendar.test.ts` (3), `src/app/simulator/state.test.ts` (6), публичный QA (`21–22` события, CRLF, строки ≤ 62 октетов) | **pass** |
| **AC-8** — Адаптивность `375/768/1440 px`, клавиатурная доступность, зелёный `npm run check`, публичный деплой | Весь репозиторий + Vercel Hobby | Личный прогон `npm run check`: **7/7 этапов зелёные** (15 файлов / **114/114 тестов**, 0 уязвимостей); визуальный осмотр 6 скриншотов `docs/ui/0001/` (desktop + 375 px) | **pass** |

## Архитектура

- **Границы модулей:** `dependency-cruiser` проверил **79 модулей и 240 зависимостей — 0 нарушений**. Модули `burnout_engine` и `ai_triage` импортируются строго через `index.ts`; `shared/` не зависит от модулей и `app/`.
- **Чистота ядра:** ESLint (`typescript-eslint` strict + `security` + `next` + `functional`) пройден без единого предупреждения и без единого подавления (`0` вхождений `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `any`).
- **Размер файлов:** проверка `check-file-size.mjs` пройдена (0 файлов выше лимита 300/400 строк).
- **Архитектурные решения:** все ключевые решения и доработки зафиксированы в 11 ADR (`docs/adr/0001..0011`), особенно удачное разделение ответственности в ADR 0010/0011 (факты и срезы формирует только детерминированный код, LLM пишет лишь нечисловой совет-поддержку с контекстным фильтром чисел и римских цифр).

## Безопасность

- **Секреты в git и на клиенте:**
  - `git log --all -S "AIzaSy"` — пусто; в `git ls-files` из `.env*` только `.env.example`.
  - В `src/` нет ни одного `NEXT_PUBLIC_` с секретами.
  - Просканированы HTML и все **7 публичных JS-чанков** с `https://mapact-study.vercel.app` по маркерам `GEMINI_API_KEY`, `AIzaSy`, `generativelanguage.googleapis.com`, `x-goog-api-key` — **0 совпадений**.
- **Заголовки безопасности продакшена (проверено 2026-12-13):** `Permissions-Policy: microphone=(), camera=(), geolocation=()`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`; заголовок `X-Powered-By` отсутствует.
- **Защита API-границ:** невалидные запросы `{}` к `POST /api/decompose` и `POST /api/triage` на проде вернули `HTTP 400`; потоковое чтение тела с жёстким лимитом 64 КиБ (`src/app/api/_lib/http.ts`) и rate-limiter (`12` запросов / 10 мин) покрыты тестами (`http.test.ts`, `rate-limit.test.ts`).
- **Зависимости прода:** `npm audit --omit=dev` → **0 vulnerabilities**.

## Качество тестов и UI

- **Vitest:** 15 тестовых файлов, **114/114 тестов зелёные** за `1,31 с` (включая все 4 теста `http.test.ts` и API-лимитов тела, инварианты решателя, 30 тестов `number-guard.test.ts`, RFC 5545 `.ics` и моки `429`/таймаутов).
- **Визуальная проверка скриншотов (`docs/ui/0001/`):** осмотрены `01-finals-before`, `02-finals-after`, `03-hackathon-infeasible`, `04-ielts-after` на `1440 px` и `01`/`03` на `375 px`. Чёткая визуальная иерархия, читаемая контрастность, мгновенно понятные акценты (дуга риска, красная пунктирная обводка зубрёжки, карточка префиксного доказательства дефицита), на `375 px` вертикальный стек без горизонтального переполнения.

## Замечания (по важности)

1. *(Info, неблокирующее)* В `03-hackathon-infeasible-1440.png` на карточке «This week's burnout risk» в момент невыполнимого плана показывается `0 Safe` с пояснением *«Risk of the blocks that fit. 7.5 h of your tasks still need cuts.»* — это корректно по математике размещённых блоков и честно пояснено подписью, а в `Triage` справа выделена красная карточка дефицита `7.5 h`. При желании в будущей версии v2 можно дополнительно выводить предупредительный бейдж прямо рядом с цифрой `0`, чтобы судья при беглом взгляде не подумал «0 = всё хорошо» до прочтения подписи.
2. *(Info, неблокирующее)* `npm run build` выводит штатное предупреждение Turbopack об отсутствии параметров fallback-метрик шрифта `Atkinson Hyperlegible Next` — на рендер и производительность не влияет.

## Передача

- Кому: пользователю (Марату) и Claude Code
- Задача: 0001 MaPact — финальный аудит MVP перед подачей на Ryze Hacks 2026, размер M. **Вердикт: pass.**
- Ветка: `agent/antigravity/0001-mapact-delivery` (от `main` `f2b8d7f`)
- Прочитать: `docs/audits/0001-mapact-mvp.md`, `docs/devpost/0001-submission.md`
- Сделать: проверить факты в `docs/devpost/0001-submission.md`, после «ок» Марата слить ветку `agent/antigravity/0001-mapact-delivery` в `main` и запушить.
- Готово, когда: `docs/audits/0001-mapact-mvp.md` и `docs/devpost/0001-submission.md` находятся в `main`, `npm run check` зелёный, и Марат отправил заявку на Ryze Hacks 2026 с Submission ID `RYZE-YR93NU`.
