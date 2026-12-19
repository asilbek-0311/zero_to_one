/**
 * Structured logger for the iiko integration. Like the cron logger, it takes
 * only a step name, counts/ids that are safe to log, and an error's name and
 * message — never guest names, phones or bill contents (SPEC 13).
 */
type Fields = Record<string, string | number | boolean | undefined>;

function describeError(error: unknown): { name: string; message: string } {
  if (error instanceof Error) return { name: error.name, message: error.message.slice(0, 300) };
  return { name: "UnknownError", message: "" };
}

export const iikoLog = {
  info(step: string, fields: Fields = {}): void {
    console.info(JSON.stringify({ level: "info", iiko: step, ...fields }));
  },
  error(step: string, error: unknown): void {
    console.error(JSON.stringify({ level: "error", iiko: step, ...describeError(error) }));
  },
};
