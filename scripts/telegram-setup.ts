/**
 * Register the bot webhook and command menu.
 *
 *   pnpm telegram:setup https://joyband.vercel.app
 *   (= pnpm tsx --env-file=.env scripts/telegram-setup.ts <baseUrl>)
 *
 * Needs TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET. Never prints either.
 */
import { createBotApi } from "../src/lib/telegram/bot-api";

const COMMANDS = {
  uz: [
    { command: "start", description: "Boshlash" },
    { command: "my", description: "Mening bronlarim" },
    { command: "help", description: "Yordam" },
  ],
  ru: [
    { command: "start", description: "Начать" },
    { command: "my", description: "Мои брони" },
    { command: "help", description: "Помощь" },
  ],
} as const;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function webhookUrl(base: string | undefined): string {
  if (!base) fail("Usage: pnpm telegram:setup <baseUrl>, e.g. https://joyband.vercel.app");
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    fail(`Not a URL: ${base}`);
  }
  if (url.protocol !== "https:") fail("Telegram webhooks need an https URL");
  return new URL("/api/telegram/webhook", url.origin).toString();
}

/** setMyCommands is not in BotApi; call it directly and keep the token out of any output. */
async function setMyCommands(token: string, commands: readonly { command: string; description: string }[], languageCode?: string) {
  const response = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ commands, ...(languageCode ? { language_code: languageCode } : {}) }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => fail("setMyCommands: request failed"));
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!body.ok) fail(`setMyCommands(${languageCode ?? "default"}) failed: ${body.description ?? response.status}`);
}

async function main() {
  const url = webhookUrl(process.argv[2]);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token) fail("TELEGRAM_BOT_TOKEN is not set");
  if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
    fail("TELEGRAM_WEBHOOK_SECRET must be 1-256 characters of A-Z, a-z, 0-9, _ or -");
  }

  const bot = createBotApi({ token });
  await bot.setWebhook({ url, secretToken: secret, allowedUpdates: ["message", "callback_query"] });
  console.info(`Webhook set: ${url}`);

  await setMyCommands(token, COMMANDS.uz);
  await setMyCommands(token, COMMANDS.uz, "uz");
  await setMyCommands(token, COMMANDS.ru, "ru");
  console.info("Commands set for default, uz and ru");
}

main().catch((error: unknown) => {
  // BotApi errors never contain the token or the request URL.
  fail(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
});
