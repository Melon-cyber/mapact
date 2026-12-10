/** Клиентские вызовы /api/*: ответ проверяется по Zod; сбой сети — понятная ошибка для UI. */
import {
  type DecomposeRequest,
  type DecomposeResponse,
  DecomposeResponseSchema,
  type TriageRequest,
  type TriageResponse,
  TriageResponseSchema,
} from "@/shared/contracts/ai";

async function post<T>(
  url: string,
  body: unknown,
  parse: (data: unknown) => T | undefined,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => undefined)) as unknown;
  const parsed = response.ok ? parse(data) : undefined;
  if (parsed === undefined)
    throw new Error(response.status === 400 ? "invalid_request" : "unavailable");
  return parsed;
}

export const requestDecompose = (req: DecomposeRequest): Promise<DecomposeResponse> =>
  post("/api/decompose", req, (d) => DecomposeResponseSchema.safeParse(d).data);

export const requestTriage = (req: TriageRequest): Promise<TriageResponse> =>
  post("/api/triage", req, (d) => TriageResponseSchema.safeParse(d).data);
