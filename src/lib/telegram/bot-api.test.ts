import { describe, expect, it, vi } from "vitest";
import {
  createBotApi,
  MissingBotTokenError,
  TelegramApiError,
  TelegramNetworkError,
  TelegramRateLimitError,
} from "./bot-api";

const TOKEN = "123456:SECRET-token-value";

function fakeFetch(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe("createBotApi", () => {
  it("throws a clear error when the token is missing", () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    expect(() => createBotApi()).toThrow(MissingBotTokenError);
    vi.unstubAllEnvs();
  });

  it("posts JSON and drops undefined fields", async () => {
    const fetch = fakeFetch({ ok: true, result: { message_id: 1, chat: { id: 5, type: "private" }, date: 0 } });
    const bot = createBotApi({ token: TOKEN, fetch });
    const message = await bot.sendMessage(5, "hi", { parseMode: "HTML" });
    expect(message.message_id).toBe(1);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(JSON.parse(String(init?.body))).toEqual({ chat_id: 5, text: "hi", parse_mode: "HTML" });
  });

  it("surfaces 429 retry_after as a typed error", async () => {
    const fetch = fakeFetch(
      { ok: false, error_code: 429, description: "Too Many Requests: retry after 7", parameters: { retry_after: 7 } },
      429,
    );
    const error = await createBotApi({ token: TOKEN, fetch })
      .sendMessage(5, "hi")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelegramRateLimitError);
    expect((error as TelegramRateLimitError).retryAfterSeconds).toBe(7);
  });

  it("maps other failures to TelegramApiError without the token", async () => {
    const fetch = fakeFetch({ ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" }, 403);
    const error = await createBotApi({ token: TOKEN, fetch })
      .sendMessage(5, "hi")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelegramApiError);
    expect((error as TelegramApiError).errorCode).toBe(403);
    expect(String((error as Error).message)).not.toContain(TOKEN);
  });

  it("never leaks the token or URL from network errors", async () => {
    const failingFetch = vi.fn<typeof globalThis.fetch>(async () => {
      throw new TypeError(`fetch failed for https://api.telegram.org/bot${TOKEN}/sendMessage`);
    });
    const error = await createBotApi({ token: TOKEN, fetch: failingFetch })
      .sendMessage(5, "hi")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelegramNetworkError);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).cause).toBeUndefined();
  });
});
