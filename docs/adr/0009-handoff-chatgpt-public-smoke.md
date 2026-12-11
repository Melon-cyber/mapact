# 0009. Передача ChatGPT: публичный смоук https://mapact-study.vercel.app

- Дата: 2026-12-11
- Статус: принято

## Контекст
Марат задеплоил `main` (`f82c341`) на Vercel Hobby, проект `mapact-study`, `GEMINI_API_KEY` задан в Production. Адрес — https://mapact-study.vercel.app/.

## Решение
Перед передачей Claude сделал быструю проверку живого сайта:
- **Заголовки.** HTML отдаёт 200 с `Permissions-Policy: microphone=(), camera=(), geolocation=()`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, а также HSTS от Vercel. Заголовка `X-Powered-By` нет. API отдаёт `DENY` и `nosniff`.
- **Ключ.** Все 6 JS-чанков и CSS, которые грузит страница, и сам HTML проверены. В них нет `AIza…`, `GEMINI_API_KEY`, `generativelanguage` и `x-goog-api-key`. Браузер обращается только к своему домену.
- **API.**
  - `/api/decompose` вернул 200 с `aiMode: "gemini"` и 3 задачами.
  - Текст длиной 2001 символ и битый JSON вернули 400.
  - Тело ≈ 68 КБ вернуло 413 и с `Content-Length`, и потоком.
- **Браузер, 360 px контента, Chromium.** Ошибок в консоли нет, ширина везде 360/360.
  - Finals: 97 Critical, после Protect 9 Safe, готовность 73%.
  - IELTS: 73, после Protect 0 Safe, готовность 91%.
  - Hackathon: 90, после Protect 0 Safe с подписью «Risk of the blocks that fit. 7.5 h…». После Apply cuts 1 Safe, готовность 82%.
  - Триаж Hackathon: «Written by Gemini from the solver's numbers». Срезы в тексте (2 + 2 + 3 + 0,5 = 7,5 ч) совпадают с дефицитом.

## Последствия
- Ссылка `mapact.vercel.app` в спеке устарела. Gemini меняет её на `https://mapact-study.vercel.app`.
- Лимит 12 запросов к AI за 10 минут считается в памяти одного экземпляра функции. На Vercel экземпляров может быть несколько, поэтому лимит мягкий. Это известное ограничение MVP.

## Передача
- Кому: ChatGPT
- Задача: 0001 MaPact — публичный смоук деплоя, размер M
- Ветка: `agent/chatgpt/qa-0001` от `agent/claude/0001-mapact` (коммит этого ADR); проверяемая ревизия — `main` `f82c341` на https://mapact-study.vercel.app/
- Прочитать: этот ADR, `docs/adr/0008-public-deploy.md`, `docs/qa/0001-app-report.md` (раздел «Публичный деплой»)
- Сделать:
  1. Пройти на живом URL те же сценарии AC-1…AC-8:
     - 3 пресета, What if, Protect, Apply cuts;
     - Brain dump и триаж с `aiMode: "gemini"`;
     - экспорт `.ics` и `.md`, сохранение после перезагрузки;
     - 375 / 768 / 1440 px.
  2. Проверить заголовки HTML и API, 400 и 413, отсутствие ключа в статике.
     Fallback при отказе провайдера проверить только тестами или на согласованной конфигурации, ключ в продакшене не трогать.
  3. Дописать результаты в раздел «Публичный деплой» `docs/qa/0001-app-report.md` с вердиктом.
- Готово, когда: в отчёте есть вердикт публичного смоука на `f82c341`, а найденные баги лежат в `docs/qa/bugs/` с шагами воспроизведения.
