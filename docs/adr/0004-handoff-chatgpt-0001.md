# 0004. Передача ChatGPT: движок burnout_engine и QA задачи 0001

- Дата: 2026-12-10
- Статус: принято

## Контекст
Каркас, контракты, пресеты, `ai_triage` и UI готовы в ветке `agent/claude/0001-mapact`; движок пока заглушка (ADR 0003).
Числа заглушки на пресетах (не по формулам спеки, только для сборки UI): Finals 97 CRITICAL → 8 SAFE после «Protect sleep»;
IELTS 73 → 0; Hackathon при 8 ч сна — `feasible: false`, дефицит 7.5 ч, после сокращений — `feasible: true`.

## Решение
Движок и QA делает ChatGPT по блоку «Передача» ниже. Калибровку пресетов под настоящий движок делает Claude в день 4.

## Последствия
- Мелочи спеки М1 (префикс при `deadlineDay = 0`) и М2 (`deadlineDay = horizonDays` — экзамен утром после горизонта):
  М1 через Zod не возникает; М2 UI показывает как «Due the morning after», `.ics` событие экзамена не создаёт.

## Передача
- Кому: ChatGPT
- Задача: 0001 MaPact — детерминированный движок `burnout_engine` + QA, размер M
- Ветка: `agent/chatgpt/0001-mapact-engine` от `agent/claude/0001-mapact` (коммит d46f3f2); QA позже — `agent/chatgpt/qa-0001` от ветки Claude после слияния движка
- Прочитать: `docs/specs/0001-mapact-mvp.md` (разделы 4–5), `src/shared/contracts/*` (особенно `engine.ts`, `report.ts`, `rebalance.ts`),
  `src/shared/presets/*`, `docs/adr/0003-engine-contract.md`, `AGENTS.md`
- Сделать:
  1. Заменить заглушку `src/modules/burnout_engine/index.ts` целиком: те же экспорты `simulate`, `rebalance`, `applyCuts`, `exportIcs`
     и `burnoutEngine: BurnoutEngine`; чистые функции в `core/` (`load_model.ts`, `retention_model.ts`, `rebalance_solver.ts`, `ics_export.ts`)
     строго по разделу 4 спеки v1.2: веса типов, `switchTax`, долг сна и `eff_d`, `overloadPenalty`/`sleepPenalty`/`cramPenalty`
     (окно `dayIndex >= deadlineDay - 1` при доле > 50 % и любой блок с `endMinute > 22:00`), уровни; Retention с
     `S = min(14, 1.5·1.85^(m−1) + min(0.5, 0.10·extraSameDayHours))`, `averageRetentionPct` по `priority`; решатель EDF + Spaced-Day Diversity,
     окно хронотипа — приоритет, `solverDayCapacity_d = min(floor(effectiveCap_d·2)/2, Σ floor(interval/30)·0.5)`, блоки 0.5–1.5 ч
     в `[0, deadlineDay − 1]` до 22:00, мягкий лимит ≤ 50 % в день `deadlineDay − 1`; `deficitHours`, `prefixChecks`, `recommendedCuts`
     по префиксам дедлайнов с `bottleneckDeadlineDay` и `reasonCode`; `.ics` RFC 5545 — плавающее время, CRLF, экранирование, свёртка строк 75 октетов,
     детерминированные UID. Заполнить поля отчёта, которые требует контракт: `days[].byPart`, `cramBlockIds`, `flaggedCramHours`, `reasons[]` (коды из `REASON_CODES`).
  2. Тесты в `tests/`: инварианты AC-3 (воспроизводимость, разнесение на 3 дня > зубрёжка, рост штрафа от переключений и недосыпа, `0..100`),
     AC-5 (`applyCuts(recommendedCuts)` → `feasible: true`), AC-7 (`.ics`: CRLF, без `TZID`/`Z` в `DTSTART`, экранирование), решатель не ставит блоков
     после 22:00 и в день экзамена, S не зависит от нарезки, ожидания пресетов (Finals CRITICAL при 5.5 ч; Hackathon infeasible при 8 ч; IELTS: после
     `rebalance` readiness выше), `simulate` на любом пресете < 10 мс. Все результаты движка проходят `BurnoutReportSchema` / `RebalanceResultSchema`.
  3. Нужна правка контракта (`src/shared/*`) — не менять самому: баг-репорт в `docs/qa/bugs/` и «Передача» Claude.
- Готово, когда: `npm run check` зелёный, в `src/modules/burnout_engine/index.ts` нет строки `// STUB`, AC-3 и AC-5 подтверждены тестами,
  приложение (`npm run dev`) работает на всех 3 пресетах без правок `src/app/`.
