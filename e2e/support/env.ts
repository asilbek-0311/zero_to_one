import { execFileSync } from "node:child_process";

/**
 * Shared E2E configuration. Loaded by playwright.config.ts (main process and
 * every worker), so everything here is derived from process.env and the first
 * evaluation pins the chosen ports into process.env for the workers.
 */

const FAKE_ENV = {
  /** Never a real bot: the Bot API base points at the local fake. */
  botToken: "123456:e2e-dummy-token",
  botUsername: "joyband_e2e_bot",
  webhookSecret: "e2e-webhook-secret",
  /** A negative id, like a Telegram supergroup. */
  staffChatId: "-1009876543210",
} as const;

function endpoint(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace("-pooler", "");
  } catch {
    return undefined;
  }
}

/**
 * The e2e suite seeds (and repopulates) demo data and writes bookings. Refuse
 * to run unless E2E_DATABASE_URL is set and is not the app or the DB-test database.
 */
export function requireE2eDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.E2E_DATABASE_URL;
  if (!url) {
    throw new Error("E2E_DATABASE_URL is not set (Neon branch \"e2e\"). Refusing to run the E2E suite.");
  }
  const others = [env.DATABASE_URL, env.DATABASE_URL_UNPOOLED, env.TEST_DATABASE_URL].filter(Boolean) as string[];
  const sameUrl = others.includes(url);
  const sameEndpoint = others.some((other) => endpoint(other) !== undefined && endpoint(other) === endpoint(url));
  if (sameUrl || sameEndpoint) {
    throw new Error(
      "E2E_DATABASE_URL points at DATABASE_URL, DATABASE_URL_UNPOOLED or TEST_DATABASE_URL. " +
        "Refusing to run: the E2E suite needs its own database.",
    );
  }
  return url;
}

/** A free TCP port, found synchronously (config files cannot await). */
function freePort(): number {
  const script =
    "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})";
  return Number(execFileSync(process.execPath, ["-e", script], { encoding: "utf8" }).trim());
}

function pinnedPort(name: string): number {
  const existing = process.env[name];
  if (existing) return Number(existing);
  const port = freePort();
  process.env[name] = String(port);
  return port;
}

export function e2eEnv() {
  const appPort = pinnedPort("E2E_APP_PORT");
  const telegramPort = pinnedPort("E2E_TELEGRAM_PORT");
  return {
    ...FAKE_ENV,
    appPort,
    telegramPort,
    baseURL: `http://127.0.0.1:${appPort}`,
    fakeTelegramUrl: `http://127.0.0.1:${telegramPort}`,
  };
}
