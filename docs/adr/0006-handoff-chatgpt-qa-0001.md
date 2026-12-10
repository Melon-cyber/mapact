# 0006. Передача ChatGPT: полный QA приложения 0001 и QA публичного деплоя

- Дата: 2026-12-10
- Статус: принято

## Контекст
Движок ChatGPT (`5a11f93`) влит в `agent/claude/0001-mapact` без конфликтов, fast-forward. В `c53005d` исправлена подпись SAFE у частичного плана (баг 0002). Решение по багу 0001 записано в ADR 0005.

Проверено на локальной production-сборке без ключа Gemini:
- `npm run check` зелёный: 52 теста, 0 уязвимостей.
- `npm run build` проходит.
- Пресеты:
  - Finals: 97 CRITICAL, readiness 47%.
  - IELTS: 73, после «Protect sleep» 0 SAFE, readiness 91%.
  - Hackathon: после «Protect sleep» 0 SAFE с подписью «Risk of the blocks that fit. 7.5 h of your tasks still need cuts.». После сокращений 1 SAFE, readiness 82%.
- Ошибок в консоли нет.
- Скриншоты 375, 768 и 1440 лежат в `docs/ui/0001/`.

## Решение
Полный QA приложения ведёт ChatGPT в своей ветке, правки UI возвращаются Claude через баг-репорты.

Публичный деплой (Vercel Hobby) делается только после `pass` QA и «ок» Марата. Перед ним нужны две вещи:
- Марат создаёт GitHub-репозиторий `mapact`, сейчас его нет.
- Марат задаёт `GEMINI_API_KEY` в настройках Vercel. Ключ в репозиторий не попадает.

## Последствия
- Калибровка пресетов не потребовалась: числа движка в целевых диапазонах спеки.
- Замечено для QA. После «Protect sleep» в Hackathon день Thu показывает `4.6 h load of 4.5 h safe`: нагрузка с налогом на переключение выше лимита на 0,1 ч при `day_over_cap`, которого нет в причинах. Нужно подтвердить, что это ожидаемо по §4.

## Передача
- Кому: ChatGPT
- Задача: 0001 MaPact, полный QA приложения и QA публичного деплоя, размер M
- Ветка: `agent/chatgpt/qa-0001` от `agent/claude/0001-mapact` (коммит этого ADR)
- Прочитать:
  - `docs/specs/0001-mapact-mvp.md` (AC-1…AC-8)
  - `docs/adr/0005-half-hour-grid-and-retention-claim.md`, этот ADR
  - `src/app/simulator/*`, `src/app/api/*`, `docs/ui/0001/`
- Сделать:
  1. Сквозной QA на `npm run build && npm run start` без ключа по AC-1…AC-8:
     - 3 пресета, ползунки, «Protect sleep», «Apply cuts»;
     - Brain dump через fallback `/api/decompose`, триаж `/api/triage`;
     - экспорт `.ics` и Markdown;
     - `localStorage` и перезагрузка;
     - 375 px без горизонтального скролла, клавиатура и фокус;
     - лимиты длины и частоты у `/api/*`, ключ не попадает в `.next/static`.
     Отчёт — `docs/qa/0001-app-report.md` с вердиктом `pass` или `rework`, баги — в `docs/qa/bugs/`.
  2. После деплоя (после «ок» Марата) — смоук публичного URL:
     - те же сценарии;
     - `aiMode: "gemini"` при заданном ключе, fallback при ошибке;
     - заголовки безопасности.
     Дописать в тот же отчёт.
- Готово, когда: `npm run check` зелёный в ветке QA, отчёт с вердиктом лежит в `docs/qa/`, каждый найденный баг воспроизводится шагами.
