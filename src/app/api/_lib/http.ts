/** Общие помощники роутов: чтение JSON с лимитом размера и проверкой по Zod. */
import type { z } from "zod";

const MAX_BODY_BYTES = 64 * 1024;

export type Parsed<T> =
  Readonly<{ ok: true; data: T }> | Readonly<{ ok: false; response: Response }>;

const problem = (status: number, error: string): Response => Response.json({ error }, { status });

/** Тело запроса строкой; null — если байтов больше лимита (поток обрывается, не дочитывая). */
async function readLimitedText(request: Request, limit: number): Promise<string | null> {
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel();
      return null;
    }
    parts.push(decoder.decode(value, { stream: true }));
  }
  parts.push(decoder.decode());
  return parts.join("");
}

export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<Parsed<z.output<S>>> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, response: problem(413, "payload_too_large") };
  const raw = await readLimitedText(request, MAX_BODY_BYTES);
  if (raw === null) return { ok: false, response: problem(413, "payload_too_large") };
  try {
    const parsed = schema.safeParse(JSON.parse(raw) as unknown);
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, response: problem(400, "invalid_request") };
  } catch {
    return { ok: false, response: problem(400, "invalid_json") };
  }
}

/** Заголовки с адресом клиента по убыванию доверия: первые два Vercel ставит сам и клиент их не подменит. */
const CLIENT_IP_HEADERS = ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"] as const;

/** Идентификатор клиента для ограничения частоты: первый адрес из самого надёжного заголовка. */
export function clientIdOf(request: Request): string {
  const address = CLIENT_IP_HEADERS.map((name) =>
    request.headers.get(name)?.split(",")[0]?.trim(),
  ).find((value) => value !== undefined && value !== "");
  return address ?? "local";
}
