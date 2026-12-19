import { describe, expect, it, vi } from "vitest";
import { createIikoClient, IikoApiError } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** A fetch that returns queued responses and records each request. */
function fakeFetch(responses: Response[]) {
  const calls: { url: string; body: unknown; auth: string | null }[] = [];
  const impl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(url),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: headers.get("authorization"),
    });
    const next = responses.shift();
    if (!next) throw new Error("no more responses queued");
    return next;
  });
  return { impl: impl as unknown as typeof fetch, calls };
}

const creds = { apiKey: "key", appId: "app", clientSecret: "secret" };

describe("createIikoClient", () => {
  it("authenticates at v2 and sends the apiKey, caching the token", async () => {
    const { impl, calls } = fakeFetch([
      jsonResponse({ token: "TOK" }),
      jsonResponse({ organizations: [{ id: "org-1", name: "Place" }] }),
      jsonResponse({ organizations: [{ id: "org-1" }] }),
    ]);
    const client = createIikoClient(creds, { baseUrl: "https://iiko.test", fetchImpl: impl });

    await client.listOrganizations();
    await client.listOrganizations();

    // Token fetched once (cached), then two org calls reuse it.
    expect(calls).toHaveLength(3);
    expect(calls[0].url).toBe("https://iiko.test/api/v2/access_token");
    expect(calls[0].body).toEqual({ appId: "app", clientSecret: "secret", apiKey: "key" });
    expect(calls[1].url).toBe("https://iiko.test/api/1/organizations");
    expect(calls[1].auth).toBe("Bearer TOK");
    expect(calls[2].auth).toBe("Bearer TOK");
  });

  it("uses the v1 endpoint when given an apiLogin", async () => {
    const { impl, calls } = fakeFetch([jsonResponse({ token: "T" }), jsonResponse({ organizations: [] })]);
    const client = createIikoClient({ apiLogin: "login" }, { baseUrl: "https://iiko.test", fetchImpl: impl });
    await client.listOrganizations();
    expect(calls[0].url).toBe("https://iiko.test/api/1/access_token");
    expect(calls[0].body).toEqual({ apiLogin: "login" });
  });

  it("flattens terminal groups and keeps raw tables", async () => {
    const { impl } = fakeFetch([
      jsonResponse({ token: "T" }),
      jsonResponse({ terminalGroups: [{ organizationId: "org-1", items: [{ id: "tg-1", name: "Main" }] }] }),
    ]);
    const client = createIikoClient(creds, { baseUrl: "https://iiko.test", fetchImpl: impl });
    expect(await client.listTerminalGroups("org-1")).toEqual([{ id: "tg-1", organizationId: "org-1", name: "Main" }]);
  });

  it("parses restaurant sections and their tables", async () => {
    const { impl } = fakeFetch([
      jsonResponse({ token: "T" }),
      jsonResponse({
        restaurantSections: [
          { id: "sec-1", name: "Hall", tables: [{ id: "t-1", number: 7, extra: "x" }] },
        ],
      }),
    ]);
    const client = createIikoClient(creds, { baseUrl: "https://iiko.test", fetchImpl: impl });
    const sections = await client.listRestaurantSections("tg-1");
    expect(sections[0].tables[0]).toMatchObject({ id: "t-1", number: 7 });
    expect(sections[0].tables[0].raw).toMatchObject({ extra: "x" });
  });

  it("throws IikoApiError and clears the cached token on 401", async () => {
    const { impl, calls } = fakeFetch([
      jsonResponse({ token: "TOK" }),
      jsonResponse({ error: "expired" }, 401),
      jsonResponse({ token: "TOK2" }),
      jsonResponse({ organizations: [] }),
    ]);
    const client = createIikoClient(creds, { baseUrl: "https://iiko.test", fetchImpl: impl });

    await expect(client.listOrganizations()).rejects.toBeInstanceOf(IikoApiError);
    await client.listOrganizations(); // re-authenticates
    expect(calls.map((c) => c.url)).toEqual([
      "https://iiko.test/api/v2/access_token",
      "https://iiko.test/api/1/organizations",
      "https://iiko.test/api/v2/access_token",
      "https://iiko.test/api/1/organizations",
    ]);
  });
});
