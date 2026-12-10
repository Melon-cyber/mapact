/** Публичный интерфейс модуля ai_triage (владелец — Claude). Только для серверного кода. */
export { createGeminiClient, type GeminiDeps, type GeminiFailure } from "./adapters/gemini";
export { decompose, type LlmClient, type LlmRequest, type Report, triage } from "./service";
