import { jobLog } from "./log";

export type StepResult = Record<string, number>;

export interface StepsReport {
  ok: boolean;
  results: Record<string, StepResult>;
  failed: string[];
}

/**
 * Run cron steps in order. A failing step is logged and reported by name but
 * does not stop the next one (expiring holds must not wait on Telegram).
 */
export async function runSteps(steps: Record<string, () => Promise<StepResult>>): Promise<StepsReport> {
  const results: Record<string, StepResult> = {};
  const failed: string[] = [];
  for (const [name, run] of Object.entries(steps)) {
    try {
      results[name] = await run();
      jobLog.info(name, results[name]);
    } catch (error) {
      failed.push(name);
      jobLog.error(name, error);
    }
  }
  return { ok: failed.length === 0, results, failed };
}

export function stepsResponse(report: StepsReport): Response {
  return Response.json(report, { status: report.ok ? 200 : 500 });
}
