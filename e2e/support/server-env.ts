import { e2eEnv, requireE2eDatabaseUrl } from "./env";

/**
 * Environment for everything that talks to the app database (migrations, seed,
 * `next build`, `next start`). Both database variables are forced to the E2E
 * branch so a developer's own DATABASE_URL can never leak in.
 */
export function serverEnv(): NodeJS.ProcessEnv {
  const databaseUrl = requireE2eDatabaseUrl();
  const env = e2eEnv();
  return {
    ...process.env,
    DATABASE_URL: databaseUrl,
    DATABASE_URL_UNPOOLED: databaseUrl,
    TELEGRAM_BOT_TOKEN: env.botToken,
    TELEGRAM_BOT_USERNAME: env.botUsername,
    TELEGRAM_WEBHOOK_SECRET: env.webhookSecret,
    TELEGRAM_STAFF_CHAT_ID: env.staffChatId,
    TELEGRAM_API_BASE: env.fakeTelegramUrl,
    NEXT_PUBLIC_SITE_URL: env.baseURL,
    SHOW_DEMO: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    // Set only after requireE2eDatabaseUrl() passed in the Playwright process.
    E2E_GUARD_OK: "1",
  };
}
