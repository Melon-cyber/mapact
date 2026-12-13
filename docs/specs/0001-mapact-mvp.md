---
type: project
status: active
created: 2026-12-06
updated: 2026-12-13
tags:
  - project
  - spec
  - hackathon
  - wellbeing
  - edtech
aliases:
  - Спецификация Ryze Hacks 2026 — MaPact (0001)
---

# Спецификация 0001: MaPact — Deterministic Student Burnout Simulator & Sleep-Safe Study Rebalancer

> **Статус:** **Утверждена пользователем (2026-12-06)** — передавать в Claude Code и начинать кодинг **СТРОГО не раньше 10 декабря 2026, 13:00 по Астане (`00:00 PST`)** по правилу оригинальности Ryze Hacks!
> **Хакатон:** Ryze Hacks 2026 (`https://ryzehacks.devpost.com/`), трек **Student Wellbeing and Productivity** (+ opt-in **Best Design** и дивизион **Best High School 16–18**; участвует в **Overall Winner**).
> **Окно кодинга:** **10 декабря 13:00 — 18 декабря 12:45 по Астане** (`10 дек 00:00 PST — 17 дек 23:45 PST`) — 7,5 дней.
> **Ryze Submission ID (для формы Devpost):** `RYZE-YR93NU` *(получен 2026-12-06)*.
> **Живой продакшен (ADR 0008):** `https://mapact-study.vercel.app` *(поддомен `mapact.vercel.app` занят чужим проектом)* · **Репозиторий:** `https://github.com/Melon-cyber/mapact`.
> **Размер задачи:** **M** (спека Gemini → каркас/AI/UI Claude → детерминированный симулятор/решатель/ICS и QA ChatGPT → аудит Gemini → слияние и деплой на Vercel Hobby за \$0).

---

## 1. Цель и ценность (по критериям Ryze Hacks: 25 Impact / 25 Tech / 20 Innovation / 15 UX / 15 Demo)

- **Проблема:** Школьники и студенты выгорают не из-за отсутствия списков дел — они выгорают из-за **иллюзии планирования**: вбивают в Notion/Todoist по 12 часов зубрёжки на 5 часах сна, не видят цену переключения между предметами и обваливают запоминание в последнюю ночь перед экзаменом или IELTS. Обычные AI-планировщики просто просят LLM «составить расписание», получая галлюцинированные часы и физически невыполнимые планы.
- **Решение (`MaPact` — *«твой пакт со сном и нагрузкой»*):** Детерминированный симулятор когнитивной нагрузки и выгорания в браузере с мгновенной (`<10 мс`) «что-если» симуляцией, алгоритмом авто-перебалансировки, математическим доказательством перегрузки и AI-декомпозицией размытых задач:
  1. Пользователь выбирает **1 из 3 готовых пресетов** (*Finals Week Collapse*, *IELTS Sprint (7 Days)*, *Hackathon + School Crunch*) или вводит свои задачи (вручную либо свободным текстом через AI *«Brain Dump → Blocks»*).
  2. **Детерминированный движок `burnout_engine` (0% галлюцинаций LLM, чистый TS):** мгновенно рассчитывает **Burnout Risk (0–100)**, **накопленный долг сна**, **тепловую карту перегрузки по дням** и **прогноз запоминания к каждому экзамену (%)** по кривой забывания (интервальные повторения vs ночная зубрёжка).
  3. **Живые ползунки «Что если»:** пользователь двигает ползунок сна (`5.0–9.5 ч`), дневной потолок глубокой работы (`2.0–7.0 ч`) и хронотип (`Morning / Balanced / Night Owl`) — вся симуляция пересчитывается клиент-сайд за `<10 мс`.
  4. **Авто-перебалансировка и доказательство невыполнимости:** кнопка **«Protect Sleep & Rebalance»** перестраивает неделю по алгоритму *EDF + Spaced-Day Diversity*, показывая точный diff *«До → После»*. Если план физически невыполним без жертвы сном, движок **математически доказывает дефицит часов** (`feasible: false`, `deficitHours`) и предлагает детерминированный список задач на сокращение скоупа с минимальной потерей ценности.
  5. **AI-слой (Gemini Free Tier + детерминированный fallback):** декомпозирует пугающие размытые задания (*«подготовиться к IELTS Writing + контрольная по физике»*) в реалистичные 30–60-минутные блоки и формулирует спокойный 3-шаговый план триажа строго на основе цифр решателя.
  6. **Реальный экспорт:** скачивание валидного файла **`.ics` (RFC 5545)** для Google / Apple Calendar + экспорт Markdown Study Pact + сохранение личного плана в `localStorage`.

---

## 2. Границы MVP (7 дней — жёсткий скоуп, без лишнего)

### Входит в MVP
- Веб-приложение на **TypeScript (strict) + Next.js App Router + Tailwind CSS + Zod + Vitest**, деплой на **Vercel Hobby (\$0)**, работа без регистрации и логина.
- **3 встроенных пресета в 1 клик:**
  1. **`Finals Week Collapse` (5 дней):** 3 экзамена (*Calculus*, *Physics*, *World History*) + эссе на 2 000 слов, стартовый сон `5.5 ч` → стартует в зоне `CRITICAL` (риск выгорания ~85–95/100, удержание материала ~50%) и даёт драматичный эффект после нажатия **Auto-Rebalance** + подъёма сна до `8.0 ч`.
  2. **`IELTS Sprint (7 Days)`:** 4 секции (*Listening*, *Reading*, *Writing Task 2*, *Speaking Mock*) на фоне ежедневных школьных уроков (`6.5 ч` сна) → показывает, как интервальное разнесение по 7 дням поднимает прогноз запоминания по сравнению с зубрёжкой в последние 2 дня.
  3. **`Hackathon + School Crunch` (5 дней):** параллельный хакатон-спринт + 2 школьные контрольные (`6.0 ч` сна) → при защите `8.0 ч` сна намеренно срабатывает **Mathematical Infeasibility Proof** (нехватка часов + точный план триажа скоупа).
- **Детерминированное ядро `burnout_engine` (владелец: ChatGPT):**
  - `load_model.ts` — дневная когнитивная нагрузка, налог на переключение контекста, убывающая отдача сверх потолка, накопительный долг сна, штраф за ночную зубрёжку (`>=22:00` или `>50%` объёма в последний день), итоговый `burnoutScore` (0–100) + уровень (`SAFE` / `STRAINED` / `CRITICAL`) + список точных диагностических причин со ссылками на дни и часы.
  - `retention_model.ts` — модель интервальных повторений и кривой забывания `R(t) = exp(-dt / S)` с ростом стабильности памяти `S` при разносе сессий по разным дням и штрафом консолидации памяти при сне `<6.5 ч` → прогноз запоминания `0–100%` по каждому экзамену/цели.
  - `rebalance_solver.ts` — детерминированный планировщик (*EDF + Spaced-Day Diversity + Energy-Curve Slot Assignment*), возвращающий безопасный план + `Before/After` diff, либо строгий отчёт о невыполнимости (`feasible: false`, `deficitHours`, `recommendedCuts[]`).
  - `ics_export.ts` — генератор RFC 5545 `.ics` календаря без внешних зависимостей (корректные `VCALENDAR`/`VEVENT`, «плавающее» локальное время без `TZID`/`Z`, `CRLF`, экранирование).
- **AI-модуль `ai_triage` (владелец: Claude):**
  - `POST /api/decompose` — превращает свободный текст студента в валидированный Zod-массив **задач** (`TaskInput[]`: название, предмет, `requiredHours` с шагом `0.5 ч`, тип нагрузки `deep` / `review` / `admin`, приоритет `1–5`, `deadlineDay`, `notes`). Нарезку на временные блоки делает только детерминированный `rebalance_solver`.
  - `POST /api/triage` — по *готовому* отчёту `burnout_engine` выдаёт спокойную 3-пунктовую стратегию триажа, ссылаясь только на переданные цифры (ни одного выдуманного числа).
  - Оба эндпоинта используют Gemini Free Tier (цепочка моделей + жёсткий таймаут) и **детерминированный fallback** (`aiMode: "fallback"`, HTTP `200`) при `429` или отсутствии `GEMINI_API_KEY`.
- **Студийный UI `src/app/` (владелец: Claude):**
  - Чистая, спокойная палитра (с акцентом на *Best Design* — без кислотного шума, с чёткой иерархией и читаемой типографикой).
  - Панель пресетов + ручное добавление/удаление/редактирование задач + AI *Brain Dump* форма.
  - Блок живых ползунков «Что если» (сон, дневной потолок, хронотип) с мгновенным (`<10 мс`) пересчётом.
  - Визуальный **Burnout Gauge (0–100)**, **7-дневная тепловая карта нагрузки** (с разбивкой блоков по времени суток), **шкалы Exam Retention %** по предметам, панель **Before → After Diff** и карточка **Infeasibility / Triage**.
  - Кнопки **Download `.ics`** и **Copy/Download Markdown Pact** + сохранение пользовательского состояния в `localStorage`.

### НЕ входит в MVP
- Нет регистрации, БД, OAuth-синхронизации с Google Calendar (вместо OAuth — универсальный 1-клик `.ics` экспорт, который работает у любого судьи без логина!).
- Нет мобильного нативного приложения (вместо этого адаптивный web UI с проверкой на `375 / 768 / 1440 px`).
- Нет медицинских диагнозов и советов по психиатрии (на экране короткий честный дисклеймер: образовательный симулятор нагрузки, не медицинский инструмент).

---

## 3. Архитектура (Модульный монолит, раздел 16 `AGENTS.md`)

```text
C:\dev\mapact\
├── AGENTS.md                        # Локальные правила и «Команда агентов»
├── docs/
│   ├── specs/0001-mapact-mvp.md     # Перенесённая утверждённая спека
│   ├── adr/                         # Архитектурные решения (Claude)
│   ├── qa/                          # QA-отчёт ChatGPT
│   ├── audits/                      # Финальный аудит Gemini
│   ├── devpost/                     # Текст подачи + сценарий демо-видео (Gemini)
│   └── ui/0001/                     # Скриншоты 375 / 768 / 1440 px (Claude)
├── src/
│   ├── shared/                      # Общие Readonly-типы, Zod-схемы и 3 пресета (0 бизнес-логики)
│   ├── modules/
│   │   ├── burnout_engine/          # Детерминированное ядро (владелец: ChatGPT)
│   │   │   ├── core/                # Чистые функции (0 IO, 0 Math.random, 0 Date.now):
│   │   │   │                        #   load_model.ts
│   │   │   │                        #   retention_model.ts
│   │   │   │                        #   rebalance_solver.ts
│   │   │   │                        #   ics_export.ts
│   │   │   └── index.ts             # Единая публичная точка входа модуля
│   │   └── ai_triage/               # AI-декомпозиция и триаж (владелец: Claude)
│   │       ├── core/                # Промпты, Zod-парсеры и детерминированный fallback
│   │       ├── adapters/            # Вызов Gemini API (`GEMINI_API_KEY` только на сервере)
│   │       └── index.ts
│   └── app/                         # Next.js App Router: UI симулятора + /api/decompose + /api/triage (Claude)
└── tests/                           # Контрактные, инвариантные и интеграционные QA-тесты (ChatGPT)
```

---

## 4. Формулы и инварианты детерминированного ядра (`burnout_engine`)

Все функции `burnout_engine/core/` обязаны быть **чистыми и воспроизводимыми** (никакого `Math.random()` и скрытого `new Date()` — `startDateIso` передаётся явно):

1. **Веса когнитивной интенсивности:** `deep = 1.0`, `review = 0.65`, `admin = 0.35`.
2. **Индексация дней и дедлайнов:** дни `0 .. horizonDays - 1` (`0` = `startDateIso`). В Zod для пользовательских задач и `/api/decompose` действует **`deadlineDay >= 1`** (`1 .. horizonDays`). Экзамен/дедлайн наступает **в начале `deadlineDay` (`09:00`)**, поэтому `rebalance_solver` раскладывает блоки строго в `[0, deadlineDay - 1]`. На уровне чистых функций движка при передаче `deadlineDay === 0` допустимо только окно `[07:00, 09:00]` (макс. `2 ч`, считается зубрёжкой). В исходных «Before»-пресетах допускаются утренние блоки в `deadlineDay` до `09:00` — `load_model` и `retention_model` считают их зубрёжкой.
3. **Налог на переключение контекста (в день $d$):** если в день $d$ запланировано $k \ge 2$ разных предметов, к эффективной нагрузке дня добавляется `switchTax = min(1.5, (k - 1) * 0.25)` часа.
4. **Накопительный долг сна и КПД (один глобальный ползунок `sleepHours` в MVP):**
   - Дефицит сна дня $d$: `deficit_d = max(0, 8.0 - sleepHours)`.
   - Накопленный долг: `debt_d = debt_{d-1} * 0.5 + deficit_d` (где `debt_{-1} = 0`).
   - Коэффициент когнитивной эффективности: `eff_d = clamp(1 - 0.08 * debt_d, 0.50, 1.0)`.
   - Эффективный безопасный потолок дня: `effectiveCap_d = dailyCapHours * eff_d`.
5. **Перегрузка, зубрёжка и Burnout Risk (`0..100`):**
   - Превышение потолка в день $d$: `over_d = max(0, weightedLoad_d - effectiveCap_d)`.
   - Штраф перегрузки: `overloadPenalty = min(50, max_d(over_d^1.5 * 12) + avg_d(over_d) * 8)`.
   - Штраф сна: `sleepPenalty = min(30, avg_d(debt_d) * 7.5)`.
   - **Штраф зубрёжки (`cramPenalty`, `0..20`):** для каждой задачи $k$ считаем долю запланированных часов в `dayIndex >= task.deadlineDay - 1` (день накануне экзамена + день экзамена). Если эта доля `> 0.5`, все блоки задачи $k$ в `dayIndex >= task.deadlineDay - 1` помечаются как зубрёжка. *(Для задач с `deadlineDay === 1` этот штраф физически неизбежен — остался всего 1 день.)* Также помечается любой блок с `endMinute > 22 * 60` (после `22:00`). По объединению помеченных блоков (без двойного счёта): `cramPenalty = min(20, (flaggedCramHours / totalScheduledHours) * 20)` (при `totalScheduledHours === 0` → `0`).
   - `burnoutScore = clamp(round(overloadPenalty + sleepPenalty + cramPenalty), 0, 100)`.
   - Уровни: `0–39` → `SAFE`, `40–69` → `STRAINED`, `70–100` → `CRITICAL`.
6. **Кривая забывания (`retention_model.ts` — Retention / Readiness):**
   - У каждой задачи есть флаг `isExam: boolean` (в UI подпись шкал — **«Retention / Readiness»** + бейдж `Exam` для `isExam: true`).
   - Для каждой задачи $k$ с `requiredHours > 0` и дедлайном $D_k$:
     - Если блоков по задаче нет: `retentionPct = 0`.
     - Если сессии распределены по $m \ge 1$ **разным дням**, считаем инвариантные к нарезке лишние часы в те же дни: `extraSameDayHours = sum_{day d} max(0, dayHours_d - 1.0)`. Стабильность памяти: $S = \min(14.0,\; 1.5 \cdot 1.85^{m - 1} + \min(0.5,\; 0.10 \cdot \text{extraSameDayHours}))$.
     - Эффективно освоенные часы (с учётом КПД сна в день каждого блока): `effectiveCompletedHours = sum(block.durationHours * eff_{block.dayIndex})`.
     - Покрытие объёма: `coverage = clamp(effectiveCompletedHours / requiredHours, 0, 1)`.
     - Дни с последней сессии до экзамена: `daysSinceLastStudy = max(0, D_k - lastStudyDay_k)` (`0`, если учили в `D_k`; `1`, если накануне `D_k - 1`).
     - Штраф консолидации при недосыпе: `sleepFactor = sleepHours < 6.5 ? 0.88 : 1.0`.
     - `retentionPct = round(100 * coverage * sleepFactor * exp(-daysSinceLastStudy / S))`.
   - **Общий показатель `averageRetentionPct`:** взвешенное по `priority` среднее по всем задачам с `requiredHours > 0`: `round(sum(retentionPct_k * priority_k) / sum(priority_k))`.
   - **Обязательные инварианты для тестов:** (а) 3 сессии в разные дни всегда дают строго более высокий `retentionPct`, чем та же сумма часов в 1 день накануне; (б) стабильность `S` в один день инвариантна к нарезке блоков (0.5 ч vs 1.5 ч).
7. **Решатель перебалансировки (`rebalance_solver.ts`) и «Before → After»:**
   - **Пресеты (Before vs After):** каждый пресет в `src/shared/` задаёт `tasks[]` (в `Finals` и `IELTS` основные экзамены с `deadlineDay >= 2`), `initialConfig` и готовое «Before»-расписание `initialBlocks[]` (со стаками и поздними блоками). «After» — результат `rebalance_solver(tasks, currentConfig)`.
   - **Хронотип и квантованная ёмкость дня:** свободные интервалы дня = `[07:00, 22:00]` минус `fixedBusyWindows`. Интервалы короче `30 мин` отбрасываются; полезное свободное время: `usableFreeHours_d = sum(floor(intervalMinutes_i / 30)) * 0.5`. Окно хронотипа (`Morning: 07:00–11:30`, `Balanced: 15:00–20:30`, `Night Owl: 17:00–21:30`) — **приоритетное**, а не жёсткий запрет (сначала слоты внутри окна хронотипа, затем любые свободные слоты в `[07:00, 22:00]`). Итоговая ёмкость дня (квантованная до `0.5 ч`): `solverDayCapacity_d = min(floor(effectiveCap_d * 2) / 2, usableFreeHours_d)`.
   - **Алгоритм и правило анти-зубрёжки:** нарезает задачи на блоки `0.5–1.5 ч` (шаг `0.5 ч`) и раскладывает в `[0, deadlineDay - 1]` по `EDF` + `Spaced-Day Diversity` в пределах `solverDayCapacity_d`, строго до `22:00`. Для задач с `deadlineDay >= 2` в первом проходе действует мягкий лимит: в день `deadlineDay - 1` кладётся не более `floor(requiredHours * 0.5 * 2) / 2` ч (`<= 50%`), превышение разрешается только если дни `[0, deadlineDay - 2]` полностью заполнены.
   - **Локальные «узкие места» и частичные урезания (`recommendedCuts`):**
     - Префиксный дефицит для каждого дедлайна $D$: `prefixDeficit(D) = max(0, sum_{deadlineDay <= D} requiredHours - sum_{d = 0}^{D - 1} solverDayCapacity_d)`.
     - `deficitHours = ceil(max_D(prefixDeficit(D)) * 2) / 2`.
     - Итеративно берётся **самый ранний** проблемный дедлайн $D^*$ (`prefixDeficit(D^*) > 0`), кандидаты на срез — **только задачи с `deadlineDay <= D^*`** (остаток `>= 0.5 ч`), выбирается минимум по `priority` (при равенстве: `admin` → `review` → `deep`, затем больший `requiredHours`), режется по `0.5 ч` до тех пор, пока все префиксы `<= 0` и решатель не вернёт `feasible: true`.
     - Формат элемента `recommendedCuts[]`: `{ taskId, taskTitle, priority, currentHours, cutHours, newHours, bottleneckDeadlineDay, reasonCode }`, где `reasonCode` ∈ `'lowest_priority_in_bottleneck' | 'admin_task_first' | 'review_before_deep' | 'oversized_scope_in_bottleneck'` (текст для пользователя формирует UI).
8. **Экспорт `.ics` (`ics_export.ts`):** стандарт RFC 5545, **плавающее локальное время** (`DTSTART:YYYYMMDDTHHMMSS` без `TZID` и `Z`), окончания строк `\r\n`, корректное экранирование запятых/точек с запятой/переносов.

---

## 5. Проверяемые критерии приёмки («Дано — Когда — Тогда»)

- **AC-1 (3 пресета в 1 клик без регистрации):**
  *Дано* открытое приложение `MaPact` на Vercel Hobby.
  *Когда* пользователь (судья) переключает пресеты **`Finals Week Collapse`**, **`IELTS Sprint (7 Days)`** и **`Hackathon + School Crunch`**.
  *Тогда* каждый пресет мгновенно загружает реалистичный набор задач, расписание по дням, Burnout Gauge, тепловую карту и шкалы Retention % без логина и без сетевых задержек.

- **AC-2 (Мгновенная «что-если» симуляция `<10 мс`):**
  *Дано* загруженный пресет `Finals Week Collapse` (`sleepHours = 5.5`, статус `CRITICAL`).
  *Когда* пользователь двигает ползунок сна (`5.0 → 8.0 ч`), потолка глубокой работы или переключает хронотип.
  *Тогда* Burnout Score, долг сна, тепловая карта по дням и Retention % пересчитываются детерминированно на клиенте без сетевых запросов; снижение сна монотонно ухудшает/не улучшает `burnoutScore` и `retentionPct`.

- **AC-3 (Инварианты детерминированного ядра в Vitest):**
  *Дано* чистые функции `burnout_engine`.
  *Когда* запускается набор юнит-тестов Vitest.
  *Тогда* подтверждаются: (а) строгая воспроизводимость на одинаковом входе, (б) рост `retentionPct` при разнесении часов на 3 разных дня vs зубрёжка в 1 день, (в) рост штрафа при добавлении переключений контекста и недосыпа, (г) точность `burnoutScore` в границах `0..100`.

- **AC-4 (Авто-перебалансировка с Before → After Diff):**
  *Дано* перегруженный пресет `Finals Week Collapse` (или `IELTS Sprint`) с ночной зубрёжкой.
  *Когда* пользователь нажимает **«Protect Sleep & Rebalance»**.
  *Тогда* `rebalance_solver` строит новый план без блоков после `22:00`, снижает `burnoutScore`, повышает `averageRetentionPct` и показывает наглядный diff *«До → После»*.

- **AC-5 (Математическое доказательство перегрузки + Triage Cut List):**
  *Дано* пресет `Hackathon + School Crunch` (или пользовательский план с физически невыполнимым объёмом часов при защищённом сне `8.0 ч`).
  *Когда* запускается решатель `rebalance_solver`.
  *Тогда* движок возвращает `feasible: false`, точный `deficitHours > 0` и ранжированный список `recommendedCuts[]`, применение которого переводит план в `feasible: true`.

- **AC-6 (AI-декомпозиция и спокойный триаж + защита от 429):**
  *Дано* произвольный текст студента (*«IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday»*) или отчёт о перегрузке.
  *Когда* вызываются `/api/decompose` и `/api/triage`.
  *Тогда* сервер возвращает валидный по Zod JSON; при `429`, таймауте или отсутствии `GEMINI_API_KEY` срабатывает детерминированный fallback (`aiMode: "fallback"`, HTTP `200`), интерфейс не падает, а `GEMINI_API_KEY` отсутствует в клиентском бандле.

- **AC-7 (Валидный экспорт `.ics` и Markdown + локальное сохранение):**
  *Дано* перебалансированный план в `MaPact`.
  *Когда* пользователь нажимает **«Export `.ics`»** или **«Export Study Pact (.md)»**, а затем перезагружает страницу.
  *Тогда* скачивается валидный RFC 5545 `.ics` файл (`BEGIN:VCALENDAR`, `VEVENT`, `DTSTART`/`DTEND`, `CRLF`, проверено тестами), Markdown-резюме копируется/скачивается, а правки пользователя сохраняются в `localStorage`.

- **AC-8 (Адаптивность, доступность и зелёный `npm run check`):**
  *Дано* финальная сборка перед сдачей на Ryze Hacks 2026.
  *Когда* запускается `npm run check` и проверяются скриншоты на `375 / 768 / 1440 px`.
  *Тогда* Prettier, ESLint, `tsc --noEmit` (strict), проверка границ модулей, лимит размера файлов (`<= 300/400` строк), все тесты Vitest и `npm audit --omit=dev` зелёные; на `375 px` нет горизонтального скролла; приложение доступно по публичной ссылке Vercel Hobby.

---

## 6. Карта владения файлами (размер `M` — 7 дней)

| Агент | Ветка | Пишет ТОЛЬКО в |
|---|---|---|
| **Claude (Claude Code)** | `agent/claude/0001-mapact` | `AGENTS.md`, конфиги, `check`, `src/shared/`, `src/modules/ai_triage/`, `src/app/`, `README.md`, `docs/adr/`, `docs/ui/` |
| **ChatGPT (Codex)** | `agent/chatgpt/0001-mapact-engine` и `agent/chatgpt/qa-0001` | `src/modules/burnout_engine/`, `tests/`, `docs/qa/` |
| **Gemini (Antigravity)** | `agent/antigravity/0001-mapact-*` | `docs/specs/`, `docs/audits/`, `docs/devpost/` |

---

## 7. График на 7 дней (10–17 декабря 2026, Астана UTC+5)

- **До 10 дек 13:00 (подготовка без кода):** спека утверждена, `RYZE-YR93NU` получен; прописать `GEMINI_API_KEY` в Vercel при деплое. **Ни строчки кода до 10 дек 13:00!**
- **День 1 (10 дек, после 13:00 Астана):** *Claude* разворачивает `C:\dev\mapact\` через `/new-dev-project`, переносит спеку в `docs/specs/0001-mapact-mvp.md`, создаёт `src/shared/` (типы, Zod, 3 пресета), `npm run check` и каркас Next.js.
- **День 2–3 (11–12 дек):**
  - *ChatGPT* (`agent/chatgpt/0001-mapact-engine`) реализует `src/modules/burnout_engine/` (`load_model`, `retention_model`, `rebalance_solver`, `ics_export`) + полный набор юнит- и инвариантных тестов.
  - *Claude* параллельно реализует `src/modules/ai_triage/` (`/api/decompose`, `/api/triage` + Gemini + fallback) и студийный UI (`src/app/`).
- **День 4 (13 дек):** *Claude* подключает готовый `burnout_engine`, полирует UI (*Best Design*, 375/768/1440 px, живые ползунки, тепловая карта, Before/After diff, `.ics` экспорт) и деплоит на Vercel Hobby (`https://mapact-study.vercel.app`, см. `docs/adr/0008-public-deploy.md`).
- **День 5 (14 дек):** *ChatGPT* (`agent/chatgpt/qa-0001`) прогоняет полный QA против AC-1..AC-8 → `docs/qa/0001-report.md` (`pass`).
- **День 6 (15 дек):** *Gemini* проводит независимый аудит (`docs/audits/0001-mapact-mvp.md`) и готовит текст подачи Devpost (`docs/devpost/0001-submission.md`, включая **60-Second Judge Test**, Submission ID **`RYZE-YR93NU`** и раскрытие AI-инструментов) + собирает 2-минутное демо-видео (1080p, ElevenLabs + живой голос Марата).
- **День 7 (16–17 дек):** *Claude* сливает всё в `main`, обновляет `README.md` и Vercel; Марат проверяет видео, загружает на YouTube и **сдаёт заявку на Ryze Hacks 2026 вечером 17 декабря** (запас ~15 часов до дедлайна 18 дек 12:45 Астана, плюс 2,5 дня отдыха до старта ForgeHacks 20 дек 22:00!).

---

## 8. 60-Second Judge Test (для Devpost и демо-видео)

1. Открой `https://mapact-study.vercel.app` (логин не нужен) — по умолчанию загружен **`Finals Week Collapse`** (3 экзамена + эссе за 5 дней, `5.5 ч` сна): Burnout Risk в красной зоне `CRITICAL`, прогноз запоминания ~50%.
2. Потяни ползунок сна до **`8.0 ч`** и нажми **«Protect Sleep & Rebalance»** — за `<10 мс` увидишь diff *До → После* (резкое падение риска выгорания, рост Exam Retention %, исчезновение ночной зубрёжки) и кнопку **Export `.ics`**.
3. Переключи пресет на **`Hackathon + School Crunch`** (или **`IELTS Sprint`**) — увидишь либо интервальный план по 4 секциям IELTS, либо **математическое доказательство нехватки часов** с точным списком задач для сокращения скоупа.

---

## 9. Блок «Передача» для Claude Code (отправлять СТРОГО после 10 декабря 13:00 по Астане!)

```markdown
## Передача
- Кому: Claude
- Задача: 0001 MaPact — Deterministic Student Burnout Simulator & Sleep-Safe Study Rebalancer (Ryze Hacks 2026, трек Student Wellbeing and Productivity), размер M
- ВАЖНО ПО ПРАВИЛАМ ХАКАТОНА: начинать создание репозитория и писать код СТРОГО не раньше 10 декабря 2026, 13:00 по Астане (00:00 PST).
- Ветка: создать проект `C:\dev\mapact\` через `/new-dev-project`, затем ветка `agent/claude/0001-mapact`
- Прочитать: `C:\Users\super\OneDrive\Документы\Antigravity-workspace\projects\mapact-spec-0001.md` (перенести в `docs/specs/0001-mapact-mvp.md`)
- Сделать:
  1. Развернуть TypeScript (strict) + Next.js App Router + Tailwind + Zod + Vitest репозиторий в `C:\dev\mapact\` с `npm run check` (Prettier, ESLint, tsc, dependency-cruiser, лимит размера файлов, Vitest) и разделом «Команда агентов» в `AGENTS.md` по разделу 6 спеки.
  2. Реализовать `src/shared/` (Readonly-типы, Zod-схемы и 3 пресета: Finals Week Collapse, IELTS Sprint 7 Days, Hackathon + School Crunch), `src/modules/ai_triage/` (`/api/decompose`, `/api/triage` на Gemini Free Tier + детерминированный fallback при 429) и студийный UI `src/app/` (живые ползунки «Что если», Burnout Gauge, 7-дневная тепловая карта, шкалы Retention %, Before/After Diff, карточка Infeasibility/Triage, кнопки Export `.ics` и Markdown, `localStorage`).
  3. Не трогать зону ChatGPT (`src/modules/burnout_engine/` и `tests/`) — подключить `burnout_engine` через контракт `src/modules/burnout_engine/index.ts` (временная минимальная типизированная заглушка до слияния ветки ChatGPT).
- Готово, когда: `npm run check` зелёный, приложение локально запускается на всех 3 пресетах с контрактом `burnout_engine`, и готов блок «Передача» для ChatGPT на реализацию `src/modules/burnout_engine/` и QA (`tests/`).
```

---

## Связи
- Проект: [[ryze-hacks-2026]]
- Сессия: [[voice-sparring-mvp]]
- Знания: [[agent-team]]
- Связанные спецификации: [[frontier-26-spec-0001]] · [[maskgate-spec-0001]]
- Навигация: [[MOC]] · [[projects-index]] · [[AGENTS]]
