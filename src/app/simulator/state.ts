/**
 * Состояние симулятора: план недели, ползунки, снимок «До» для diff и последний результат решателя.
 * Редьюсер чистый; движок вызывает simulator.tsx и передаёт сюда готовые результаты.
 */
import { z } from "zod";

import { TriageResponseSchema } from "@/shared/contracts/ai";
import {
  BusyWindowSchema,
  IsoDateSchema,
  type Plan,
  StudyBlockSchema,
} from "@/shared/contracts/plan";
import { type Preset, PresetIdSchema } from "@/shared/contracts/preset";
import { RebalanceResultSchema } from "@/shared/contracts/rebalance";
import { type SimSettings, SimSettingsSchema } from "@/shared/contracts/settings";
import { MAX_TASKS, type Task, type TaskInput, TaskSchema } from "@/shared/contracts/task";

const BaselineSchema = z
  .object({
    tasks: z.array(TaskSchema).readonly(),
    blocks: z.array(StudyBlockSchema).readonly(),
    settings: SimSettingsSchema,
  })
  .strict()
  .readonly();
export type Baseline = z.infer<typeof BaselineSchema>;

export const SimStateSchema = z
  .object({
    presetId: PresetIdSchema.nullable(),
    startDateIso: IsoDateSchema,
    horizonDays: z.number().int().min(3).max(7),
    tasks: z.array(TaskSchema).max(MAX_TASKS).readonly(),
    blocks: z.array(StudyBlockSchema).readonly(),
    busy: z.array(BusyWindowSchema).readonly(),
    settings: SimSettingsSchema,
    /** План студента до первого «Protect sleep & rebalance» — левая сторона diff. */
    baseline: BaselineSchema.nullable(),
    /** Последний ответ решателя: при feasible = false на нём держится карточка доказательства. */
    lastRebalance: RebalanceResultSchema.nullable(),
    triage: TriageResponseSchema.nullable(),
  })
  .strict()
  .readonly();
export type SimState = z.infer<typeof SimStateSchema>;

export type Action =
  | Readonly<{ type: "load-preset"; preset: Preset; startDateIso: string }>
  | Readonly<{ type: "restore"; state: SimState }>
  | Readonly<{ type: "set-start-date"; startDateIso: string }>
  | Readonly<{ type: "set-settings"; settings: Partial<SimSettings> }>
  | Readonly<{
      type: "rebalanced";
      plan: Plan;
      settings: SimSettings;
      result: SimState["lastRebalance"];
    }>
  | Readonly<{ type: "update-task"; id: string; patch: Partial<TaskInput> }>
  | Readonly<{ type: "remove-task"; id: string }>
  | Readonly<{ type: "add-tasks"; tasks: readonly TaskInput[] }>
  | Readonly<{ type: "set-triage"; triage: SimState["triage"] }>;

export function planOf(state: SimState): Plan {
  return {
    startDateIso: state.startDateIso,
    horizonDays: state.horizonDays,
    tasks: state.tasks,
    blocks: state.blocks,
    fixedBusyWindows: state.busy,
  };
}

export function stateFromPreset(preset: Preset, startDateIso: string): SimState {
  return {
    presetId: preset.id,
    startDateIso,
    horizonDays: preset.horizonDays,
    tasks: preset.tasks,
    blocks: preset.initialBlocks,
    busy: preset.fixedBusyWindows,
    settings: preset.initialConfig,
    baseline: null,
    lastRebalance: null,
    triage: null,
  };
}

/** Детерминированный id новой задачи: slug названия + порядковый номер, без случайности. */
export function nextTaskId(existing: readonly Task[], title: string): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "task";
  const taken = new Set(existing.map((t) => t.id));
  const candidates = Array.from({ length: existing.length + 2 }, (_, i) =>
    i === 0 ? slug : `${slug}-${String(i + 1)}`,
  );
  return candidates.find((id) => !taken.has(id)) ?? `${slug}-${String(existing.length + 100)}`;
}

/** Правка задач сбрасывает пресет и триаж; блоки удалённых задач уходят вместе с ними. */
function edited(state: SimState, tasks: readonly Task[]): SimState {
  const ids = new Set(tasks.map((t) => t.id));
  return {
    ...state,
    presetId: null,
    tasks,
    blocks: state.blocks.filter((b) => ids.has(b.taskId)),
    lastRebalance: null,
    triage: null,
  };
}

/** Сколько задач из пачки поместится в план: всего не больше MAX_TASKS, лишние — с конца пачки. */
export function acceptedTasks(
  existing: readonly Task[],
  incoming: readonly TaskInput[],
): readonly TaskInput[] {
  return incoming.slice(0, Math.max(0, MAX_TASKS - existing.length));
}

const LooseStoredSchema = z
  .object({
    tasks: z.array(z.looseObject({ id: z.string() })),
    blocks: z.array(z.looseObject({ taskId: z.string() })),
  })
  .loose();

/**
 * Починка плана, сохранённого до лимита задач (MPQA-004): больше MAX_TASKS задач — оставляем первые,
 * их блоки и настройки; результат решателя, триаж и снимок «До» отбрасываем, их пересчитает пользователь.
 */
export function repairStored(value: unknown): unknown {
  const loose = LooseStoredSchema.safeParse(value);
  if (!loose.success || loose.data.tasks.length <= MAX_TASKS) return value;
  const tasks = loose.data.tasks.slice(0, MAX_TASKS);
  const kept = new Set(tasks.map((t) => t.id));
  return {
    ...loose.data,
    tasks,
    blocks: loose.data.blocks.filter((b) => kept.has(b.taskId)),
    baseline: null,
    lastRebalance: null,
    triage: null,
  };
}

export function reducer(state: SimState, action: Action): SimState {
  switch (action.type) {
    case "load-preset":
      return stateFromPreset(action.preset, action.startDateIso);
    case "restore":
      return action.state;
    case "set-start-date":
      return { ...state, startDateIso: action.startDateIso };
    case "set-settings": {
      const settings = { ...state.settings, ...action.settings };
      const same = (Object.keys(settings) as (keyof SimSettings)[]).every(
        (k) => settings[k] === state.settings[k],
      );
      if (same) return state;
      // Доказательство и срезы посчитаны на прежних настройках: с новыми они устарели (MPQA-003).
      return { ...state, settings, lastRebalance: null, triage: null };
    }
    case "rebalanced":
      return {
        ...state,
        tasks: action.plan.tasks,
        blocks: action.plan.blocks,
        settings: action.settings,
        baseline: state.baseline ?? {
          tasks: state.tasks,
          blocks: state.blocks,
          settings: state.settings,
        },
        lastRebalance: action.result,
        triage: null,
      };
    case "update-task":
      return edited(
        state,
        state.tasks.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      );
    case "remove-task":
      return edited(
        state,
        state.tasks.filter((t) => t.id !== action.id),
      );
    case "add-tasks":
      return edited(
        state,
        acceptedTasks(state.tasks, action.tasks).reduce<readonly Task[]>(
          (acc, input) => [...acc, { ...input, id: nextTaskId(acc, input.title) }],
          state.tasks,
        ),
      );
    case "set-triage":
      return { ...state, triage: action.triage };
  }
}

/** Часы задач, для которых в плане ещё нет блоков (по сырой длине блоков, без КПД сна). */
export function unplacedHours(tasks: readonly Task[], blocks: SimState["blocks"]): number {
  const placed = blocks.reduce<ReadonlyMap<string, number>>(
    (acc, b) =>
      new Map(acc).set(b.taskId, (acc.get(b.taskId) ?? 0) + (b.endMinute - b.startMinute) / 60),
    new Map(),
  );
  return tasks.reduce((sum, t) => sum + Math.max(0, t.requiredHours - (placed.get(t.id) ?? 0)), 0);
}
