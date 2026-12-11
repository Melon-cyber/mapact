/**
 * Оболочка ai_triage: Gemini → парсинг → защита чисел → детерминированный fallback.
 * LLM-клиент приходит аргументом (undefined — ключа нет); ответ всегда валиден по контракту.
 */
import type {
  DecomposeRequest,
  DecomposeResponse,
  TriageRequest,
  TriageResponse,
} from "@/shared/contracts/ai";

import { fallbackDecompose } from "./core/fallback-decompose";
import { fallbackTriage } from "./core/fallback-triage";
import { coachStepIsSafe, onlyKnownNumbers } from "./core/number-guard";
import { parseCoachStep, parseDecompose, parseTriage } from "./core/parse";
import {
  coachPrompt,
  DECOMPOSE_SYSTEM,
  decomposePrompt,
  TRIAGE_COACH_SYSTEM,
  TRIAGE_SYSTEM,
  triageFacts,
  triagePrompt,
} from "./core/prompts";

export type LlmRequest = Readonly<{ system: string; prompt: string; temperature: number }>;
/** Текст JSON-ответа модели или undefined, если модель недоступна. */
export type LlmClient = (req: LlmRequest) => Promise<string | undefined>;
export type Report = (message: string) => void;

export async function decompose(
  req: DecomposeRequest,
  llm: LlmClient | undefined,
  report: Report = () => undefined,
): Promise<DecomposeResponse> {
  if (llm !== undefined) {
    const text = await llm({
      system: DECOMPOSE_SYSTEM,
      prompt: decomposePrompt(req),
      temperature: 0.2,
    });
    const tasks = text === undefined ? undefined : parseDecompose(text, req.horizonDays);
    if (tasks !== undefined) return { aiMode: "gemini", tasks };
    if (text !== undefined) report("[ai_triage] decompose: unusable model output, using fallback");
  }
  return {
    aiMode: "fallback",
    tasks: fallbackDecompose(req.text, req.horizonDays, req.startDateIso),
  };
}

export async function triage(
  req: TriageRequest,
  llm: LlmClient | undefined,
  report: Report = () => undefined,
): Promise<TriageResponse> {
  const offline = fallbackTriage(req);
  // Невыполнимая неделя: причина и все срезы — из решателя, модель пишет только третий шаг (MPQA-007).
  if (req.rebalance !== undefined && !req.rebalance.feasible) {
    const [cause, cuts, offlineCoach] = offline;
    if (llm === undefined) return { aiMode: "fallback", steps: offline };
    const text = await llm({
      system: TRIAGE_COACH_SYSTEM,
      prompt: coachPrompt(req),
      temperature: 0.3,
    });
    const coach = text === undefined ? undefined : parseCoachStep(text);
    if (coach !== undefined && coachStepIsSafe(coach, req.settings.sleepHours))
      return { aiMode: "gemini", steps: [cause, cuts, coach] };
    if (text !== undefined)
      report("[ai_triage] triage: coach step with numbers or outcome claims, using fallback");
    return { aiMode: "fallback", steps: [cause, cuts, offlineCoach] };
  }
  if (llm !== undefined) {
    const text = await llm({ system: TRIAGE_SYSTEM, prompt: triagePrompt(req), temperature: 0.3 });
    const steps = text === undefined ? undefined : parseTriage(text);
    if (steps !== undefined && onlyKnownNumbers(steps, triageFacts(req)))
      return { aiMode: "gemini", steps };
    if (text !== undefined)
      report("[ai_triage] triage: invented numbers or bad shape, using fallback");
  }
  return { aiMode: "fallback", steps: offline };
}
