import { Client } from "pg";

/**
 * Global setup for `pnpm test:db`: one run at a time on the shared Neon
 * "test" branch, across CI and every developer machine. The suites TRUNCATE
 * tables, so two runs at once delete each other's rows and deadlock on
 * TRUNCATE locks. CI's `shared-test-db` concurrency group only orders CI runs
 * among themselves; this session-level advisory lock covers local runs too.
 *
 * Advisory locks live on a session, so this uses the direct (non-pooler)
 * host. The lock goes away when the run ends or its connection drops.
 */
const LOCK_KEY = 72_012_026;
const WAIT_LIMIT_MS = 15 * 60_000;
const RETRY_MS = 5_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function directUrl(url: string): string {
  const parsed = new URL(url);
  parsed.hostname = parsed.hostname.replace("-pooler", "");
  return parsed.toString();
}

export default async function setup(): Promise<(() => Promise<void>) | undefined> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return undefined; // each suite fails with a clear message instead

  const client = new Client({ connectionString: directUrl(url) });
  await client.connect();
  const started = Date.now();
  let warned = false;
  for (;;) {
    const { rows } = await client.query<{ locked: boolean }>("select pg_try_advisory_lock($1) as locked", [LOCK_KEY]);
    if (rows[0]?.locked) break;
    if (!warned) {
      console.warn("[test:db] Another run (CI or a teammate) is using the test database. Waiting for it to finish…");
      warned = true;
    }
    if (Date.now() - started > WAIT_LIMIT_MS) {
      await client.end();
      throw new Error("[test:db] Waited 15 minutes for the shared test database. Try again later.");
    }
    await sleep(RETRY_MS);
  }

  return async () => {
    await client.query("select pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    await client.end();
  };
}
