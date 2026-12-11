# 0008. Публичный деплой MaPact на Vercel Hobby

- Дата: 2026-12-11
- Статус: предложено, ждёт «ок» Марата

## Контекст
Повторный QA (`docs/qa/0001-app-report.md`, `15c69d0`) прошёл локально по AC-1…AC-8 с вердиктом `pass`.

Адрес из спеки `https://mapact.vercel.app` занят: он отвечает 301 на `https://mapact.net/`, это чужой продукт.

На 2026-12-11:
- репозитория `github.com/Melon-cyber/mapact` нет;
- Vercel CLI на машине не установлен.

## Решение
- **Имя проекта Vercel — `mapact-study`**, адрес `https://mapact-study.vercel.app`. На 2026-12-11 поддомен свободен: ответ `404 DEPLOYMENT_NOT_FOUND`. Запасные имена `mapact-planner` и `mapact-app` тоже свободны. Проверка не резервирует имя.
- **Путь деплоя — импорт репозитория GitHub в Vercel**, а не CLI. Каждый push даёт превью, `main` уходит в production, ключ хранится только в настройках Vercel.
- **Порядок после «ок» Марата:**
  1. Марат создаёт пустой репозиторий `mapact` на GitHub, без README и лицензии.
  2. Claude добавляет `origin` и сливает `agent/claude/0001-mapact` в `main` (fast-forward).
  3. Claude пушит `main` и ветки агентов. Вход в GitHub на машине Марат делает сам, если его попросят.
  4. Марат в Vercel:
     - Add New → Project → Import `mapact`;
     - имя `mapact-study`, пресет Next.js;
     - переменная `GEMINI_API_KEY` для Production;
     - Deploy.
  5. ChatGPT делает смоук публичного URL и дописывает его в `docs/qa/0001-app-report.md`.
- **Смоук:**
  - 3 пресета;
  - Protect и Apply cuts;
  - Brain dump и триаж с `aiMode: "gemini"`;
  - экспорт `.ics` и `.md`;
  - 375 px без горизонтального скролла;
  - заголовки безопасности HTML и API;
  - 413 и 400 у `/api/*`;
  - отсутствие ключа в статике.
- Отброшено: `vercel --prod` с машины. Нужен вход в Vercel CLI, и без репозитория нет превью и истории.

## Последствия
- Ссылка в спеке (§день 4 и сценарий демо) устарела. Обновить её на фактический URL должен Gemini, это его зона.
- `engines.node: ">=24"` — Vercel возьмёт Node 24.
- Ключ Gemini в репозиторий не попадает: `.env*` в `.gitignore` и `.vercelignore`.
