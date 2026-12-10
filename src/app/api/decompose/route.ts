import { decompose } from "@/modules/ai_triage";
import { DecomposeRequestSchema } from "@/shared/contracts/ai";

import { aiClientFor, aiReport } from "../_lib/deps";
import { readJson } from "../_lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Brain dump → TaskInput[] (AC-6). HTTP 200 и при fallback. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request, DecomposeRequestSchema);
  if (!body.ok) return body.response;
  return Response.json(await decompose(body.data, aiClientFor(request), aiReport));
}
