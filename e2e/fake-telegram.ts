import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

/**
 * A tiny fake of the Telegram Bot API. The app is pointed at it through
 * TELEGRAM_API_BASE, so the bot's outgoing calls (sendMessage, editMessageText,
 * answerCallbackQuery) are recorded instead of leaving the machine.
 *
 * Tests read the recording over HTTP (GET /__calls), because the server lives
 * in the Playwright main process and the tests run in workers.
 */

export interface RecordedCall {
  /** Monotonic sequence number. */
  seq: number;
  method: string;
  params: Record<string, unknown>;
  /** message_id handed back for sendMessage. */
  messageId?: number;
}

const MAX_BODY_BYTES = 256 * 1024;

function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("body too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (error) {
        reject(error);
      }
    });
    request.on("error", reject);
  });
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/** The shape Telegram returns for a sent message (what bot-api.ts expects). */
function sentMessage(params: Record<string, unknown>, messageId: number) {
  const chatId = Number(params.chat_id);
  return {
    message_id: messageId,
    chat: { id: chatId, type: chatId < 0 ? "supergroup" : "private" },
    date: Math.floor(Date.now() / 1000),
    text: params.text,
  };
}

export interface FakeTelegram {
  port: number;
  close(): Promise<void>;
}

export async function startFakeTelegram(port: number): Promise<FakeTelegram> {
  const calls: RecordedCall[] = [];
  let seq = 0;
  let nextMessageId = 5000;

  const server: Server = createServer((request, response) => {
    void handle(request, response).catch(() => send(response, 400, { ok: false, description: "bad request" }));
  });

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? "/", "http://fake.local");

    if (request.method === "GET" && url.pathname === "/__calls") {
      return send(response, 200, calls);
    }
    if (request.method === "POST" && url.pathname === "/__reset") {
      calls.length = 0;
      return send(response, 200, { ok: true });
    }

    const match = /^\/bot[^/]+\/([A-Za-z]+)$/.exec(url.pathname);
    if (request.method !== "POST" || !match) return send(response, 404, { ok: false, description: "not found" });

    const method = match[1];
    const params = await readJson(request);
    const call: RecordedCall = { seq: ++seq, method, params };
    calls.push(call);

    switch (method) {
      case "sendMessage":
        call.messageId = nextMessageId++;
        return send(response, 200, { ok: true, result: sentMessage(params, call.messageId) });
      case "editMessageText":
        return send(response, 200, { ok: true, result: sentMessage(params, Number(params.message_id) || nextMessageId++) });
      default:
        // answerCallbackQuery, setWebhook, ...
        return send(response, 200, { ok: true, result: true });
    }
  }

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
