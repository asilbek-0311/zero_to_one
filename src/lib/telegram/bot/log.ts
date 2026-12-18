/**
 * Structured logger for the bot webhook. Like jobLog, it only accepts an
 * event name, an error's name and message, and small counts, so update
 * contents (names, phones, tokens, chat ids) cannot end up in logs.
 */
function describeError(error: unknown): { name: string; message: string } {
  if (error instanceof Error) return { name: error.name, message: error.message.slice(0, 300) };
  return { name: "UnknownError", message: "" };
}

export const botLog = {
  info(event: string, counts: Record<string, number> = {}): void {
    console.info(JSON.stringify({ level: "info", bot: event, ...counts }));
  },
  warn(event: string, error: unknown): void {
    console.warn(JSON.stringify({ level: "warn", bot: event, ...describeError(error) }));
  },
  error(event: string, error: unknown): void {
    console.error(JSON.stringify({ level: "error", bot: event, ...describeError(error) }));
  },
};
