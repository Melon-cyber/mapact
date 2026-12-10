import { triage } from "@/modules/ai_triage";
import { TriageRequestSchema } from "@/shared/contracts/ai";

import { aiClientFor, aiReport } from "../_lib/deps";
import { readJson } from "../_lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Отчёт решателя → 3 спокойных шага только из его чисел (AC-6). HTTP 200 и при fallback. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request, TriageRequestSchema);
  if (!body.ok) return body.response;
  return Response.json(await triage(body.data, aiClientFor(request), aiReport));
}
