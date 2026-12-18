/**
 * Tiny structured logger for cron jobs. It only accepts a step name, counts
 * and an error's name and message, so payloads (names, phones, chat ids)
 * cannot end up in logs by accident.
 */
type Counts = Record<string, number>;

function describeError(error: unknown): { name: string; message: string } {
  if (error instanceof Error) return { name: error.name, message: error.message.slice(0, 300) };
  return { name: "UnknownError", message: "" };
}

export const jobLog = {
  info(step: string, counts: Counts): void {
    console.info(JSON.stringify({ level: "info", job: step, ...counts }));
  },
  error(step: string, error: unknown): void {
    console.error(JSON.stringify({ level: "error", job: step, ...describeError(error) }));
  },
};
