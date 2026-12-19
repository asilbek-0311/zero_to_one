/**
 * Register the bot webhook, the command menu and the Mini App menu button.
 *
 *   pnpm telegram:setup https://joyband.vercel.app
 *   (= pnpm tsx --env-file=.env scripts/telegram-setup.ts <baseUrl>)
 *
 * Needs TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET. Never prints either.
 */
import { createBotApi } from "../src/lib/telegram/bot-api";
import { miniAppUrl } from "../src/lib/telegram/mini-app";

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

/** Setup-only Bot API calls (not in BotApi). The token never appears in any output. */
async function callBotApi(token: string, method: string, params: Record<string, unknown>, label: string) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => fail(`${label}: request failed`));
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!body.ok) fail(`${label} failed: ${body.description ?? response.status}`);
}

function setMyCommands(token: string, commands: readonly { command: string; description: string }[], languageCode?: string) {
  const params = { commands, ...(languageCode ? { language_code: languageCode } : {}) };
  return callBotApi(token, "setMyCommands", params, `setMyCommands(${languageCode ?? "default"})`);
}

/** The menu button next to the message field opens the Mini App (default chat menu, all users). */
function setMiniAppMenuButton(token: string, url: string) {
  const menuButton = { type: "web_app", text: "Joyband", web_app: { url } };
  return callBotApi(token, "setChatMenuButton", { menu_button: menuButton }, "setChatMenuButton");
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

  // Uzbek is the default; the app switches to the user's language after sign-in.
  const appUrl = miniAppUrl(process.argv[2], "uz");
  if (!appUrl) {
    console.warn("Menu button skipped: the Mini App needs an https site URL");
    return;
  }
  await setMiniAppMenuButton(token, appUrl);
  console.info(`Menu button set: ${appUrl}`);
}

main().catch((error: unknown) => {
  // BotApi errors never contain the token or the request URL.
  fail(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
});
