/** Нарушено бизнес-правило. Ядро бросает, оболочка превращает в ответ пользователю. */
export class DomainError extends Error {
  override readonly name = "DomainError";
}
