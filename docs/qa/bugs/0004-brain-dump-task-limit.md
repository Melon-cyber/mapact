# MPQA-004 — Brain dump создаёт план сверх лимита, который теряется после перезагрузки

- Критерии — AC-6, AC-7. Серьёзность — высокая: сбрасывается локальный план.
- Ревизия — `24eb876`, локальная production-сборка без ключа.

## Воспроизведение

1. Выбрать Hackathon + School Crunch с шестью задачами.
2. Через Brain dump отправить десять отдельных строк из первого списка ниже, затем десять из второго. На каждую отправку карточка сообщает о добавлении десяти задач.
3. В плане 26 задач. Нажать `Write my calm plan`, затем `Protect sleep & rebalance`. Перезагрузить вкладку.

Первый список:

```text
Review algebra notes
Revise chemistry lab
Read English chapter
Outline history essay
Draft physics summary
Practice French verbs
Study music theory
Review statistics examples
Organize robotics notes
Plan biology revision
```

Второй список:

```text
Write geography summary
Practice debate opening
Review theatre script
Read astronomy chapter
Study art history
Practice reading aloud
Outline economics essay
Complete geometry exercise
Review Spanish verbs
Sketch architecture plan
```

**Ожидание** — все способы добавления соблюдают лимит 24, лишние задачи явно обозначены. Триаж и восстановление продолжают работать.

**Факт** — импорт создаёт 26 задач, общий лимит блокирует только кнопку `Add a task`. Триаж показывает «The plan service did not answer» из-за ограничения 24 на сервере. После Protect и reload вместо 26 задач остаются пять из дефолтного Finals. После решателя сохранённый `lastRebalance` содержит план сверх лимита и отклоняется при чтении.

**Код** — `src/app/simulator/state.ts:151`, `src/app/simulator/simulator.tsx:219`, `src/app/simulator/use-persisted-state.ts:22`, `src/shared/contracts/ai.ts:40`, `src/shared/contracts/plan.ts:57`.

## Передача

- Кому — Claude Code.
- Сделать — соблюдать лимит 24 при пакетном импорте и согласовать восстановление уже записанных планов со сверхлимитными задачами.
- Готово, когда — в сценарии выше триаж принимает итоговый план, а перезагрузка сохраняет его задачи и настройки.
