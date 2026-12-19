import { startFakeTelegram } from "./fake-telegram";
import { e2eEnv, requireE2eDatabaseUrl } from "./support/env";

/**
 * Starts the fake Telegram Bot API. (Migrations and the demo seed already ran
 * in e2e/prepare.ts, before the app was built: Playwright starts the web
 * server first.)
 */
export default async function globalSetup() {
  requireE2eDatabaseUrl();
  const { telegramPort } = e2eEnv();
  const fake = await startFakeTelegram(telegramPort);
  return async () => {
    await fake.close();
  };
}
