/**
 * iikoCloud / iikoTransport client (SPEC 11.2).
 *
 * Base URL: https://api-ru.iiko.services (override with IIKO_API_BASE).
 * Auth: POST /api/v2/access_token returns a Bearer `token` valid ~1 hour; the
 * deprecated /api/1/access_token took an `apiLogin` instead. We send whichever
 * credential shape the branch has and cache the token until just before it
 * lapses. A 401 clears the cache so the next call re-authenticates.
 *
 * Docs: https://api.iiko.help/docs/en/guides/quick-start/
 */

export interface IikoCredentials {
  /** v2: API key created in iikoWeb → Integrations → API keys. */
  apiKey?: string;
  /** v2: app id and secret from the developer portal (sent with apiKey). */
  appId?: string;
  clientSecret?: string;
  /** v1 (deprecated): single apiLogin for /api/1/access_token. */
  apiLogin?: string;
}

export interface IikoOrganization {
  id: string;
  name?: string;
}

export interface IikoTerminalGroup {
  id: string;
  organizationId: string;
  name?: string;
}

/** A table as iiko reports it; field names beyond `id` vary, so the raw object is kept. */
export interface IikoTable {
  id: string;
  number?: number;
  name?: string;
  raw: Record<string, unknown>;
}

export interface IikoRestaurantSection {
  id: string;
  name?: string;
  tables: IikoTable[];
}

export interface IikoClient {
  /** Fetch (and cache) a Bearer token. */
  getToken(): Promise<string>;
  listOrganizations(): Promise<IikoOrganization[]>;
  listTerminalGroups(organizationId: string): Promise<IikoTerminalGroup[]>;
  /** Tables for mapping, grouped by restaurant section. */
  listRestaurantSections(terminalGroupId: string): Promise<IikoRestaurantSection[]>;
  /** Register this app's webhook URL and shared secret for an organization. */
  setWebhook(organizationId: string, webhookUri: string, authToken: string): Promise<void>;
}

export const DEFAULT_IIKO_BASE = "https://api-ru.iiko.services";
/** Refresh a little before iiko's ~1h expiry so an in-flight call never races it. */
const TOKEN_TTL_MS = 50 * 60_000;

export interface IikoClientOptions {
  baseUrl?: string;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export class IikoApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly body: string,
  ) {
    super(`iiko ${path} -> ${status}`);
    this.name = "IikoApiError";
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function createIikoClient(credentials: IikoCredentials, options: IikoClientOptions = {}): IikoClient {
  const base = (options.baseUrl ?? process.env.IIKO_API_BASE ?? DEFAULT_IIKO_BASE).replace(/\/$/, "");
  const doFetch = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => Date.now());

  let cached: { token: string; expiresAt: number } | null = null;

  async function post(path: string, body: unknown, token?: string): Promise<unknown> {
    const response = await doFetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      if (response.status === 401) cached = null;
      throw new IikoApiError(response.status, path, await response.text().catch(() => ""));
    }
    return response.json();
  }

  async function getToken(): Promise<string> {
    if (cached && cached.expiresAt > now()) return cached.token;
    // apiLogin is the legacy v1 credential; otherwise use the v2 fields.
    const path = credentials.apiLogin ? "/api/1/access_token" : "/api/v2/access_token";
    const authBody = credentials.apiLogin
      ? { apiLogin: credentials.apiLogin }
      : { appId: credentials.appId, clientSecret: credentials.clientSecret, apiKey: credentials.apiKey };
    const token = str(asRecord(await post(path, authBody)).token);
    if (!token) throw new IikoApiError(200, path, "no token in response");
    cached = { token, expiresAt: now() + TOKEN_TTL_MS };
    return token;
  }

  async function authedPost(path: string, body: unknown): Promise<unknown> {
    return post(path, body, await getToken());
  }

  return {
    getToken,

    async listOrganizations() {
      const data = asRecord(await authedPost("/api/1/organizations", {}));
      return asArray(data.organizations)
        .map(asRecord)
        .map((o) => ({ id: str(o.id) ?? "", name: str(o.name) }))
        .filter((o) => o.id);
    },

    async listTerminalGroups(organizationId) {
      const data = asRecord(await authedPost("/api/1/terminal_groups", { organizationIds: [organizationId] }));
      // Shape: { terminalGroups: [{ organizationId, items: [{ id, name }] }] }
      return asArray(data.terminalGroups).flatMap((groupValue) => {
        const group = asRecord(groupValue);
        const orgId = str(group.organizationId) ?? organizationId;
        return asArray(group.items)
          .map(asRecord)
          .map((item) => ({ id: str(item.id) ?? "", organizationId: orgId, name: str(item.name) }))
          .filter((g) => g.id);
      });
    },

    async listRestaurantSections(terminalGroupId) {
      const data = asRecord(
        await authedPost("/api/1/reserve/available_restaurant_sections", {
          terminalGroupIds: [terminalGroupId],
        }),
      );
      return asArray(data.restaurantSections)
        .map(asRecord)
        .map((section) => ({
          id: str(section.id) ?? "",
          name: str(section.name),
          tables: asArray(section.tables)
            .map(asRecord)
            .map((table) => ({
              id: str(table.id) ?? "",
              number: typeof table.number === "number" ? table.number : undefined,
              name: str(table.name),
              raw: table,
            }))
            .filter((table) => table.id),
        }))
        .filter((section) => section.id);
    },

    async setWebhook(organizationId, webhookUri, authToken) {
      await authedPost("/api/1/webhooks/update_settings", {
        organizationId,
        webHooksUri: webhookUri,
        authToken,
      });
    },
  };
}
