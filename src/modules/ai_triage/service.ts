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
import { onlyKnownNumbers } from "./core/number-guard";
import { parseDecompose, parseTriage } from "./core/parse";
import {
  DECOMPOSE_SYSTEM,
  decomposePrompt,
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
  if (llm !== undefined) {
    const text = await llm({ system: TRIAGE_SYSTEM, prompt: triagePrompt(req), temperature: 0.3 });
    const steps = text === undefined ? undefined : parseTriage(text);
    if (steps !== undefined && onlyKnownNumbers(steps, triageFacts(req)))
      return { aiMode: "gemini", steps };
    if (text !== undefined)
      report("[ai_triage] triage: invented numbers or bad shape, using fallback");
  }
  return { aiMode: "fallback", steps: fallbackTriage(req) };
}
