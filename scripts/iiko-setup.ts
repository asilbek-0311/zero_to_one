/**
 * Connect a branch to iiko and register its webhook (SPEC 11.2).
 *
 *   # 1. Store credentials, discover organization + terminal group, make a secret:
 *   pnpm iiko:setup connect <branchId>
 *        (reads IIKO_API_KEY + IIKO_APP_ID + IIKO_CLIENT_SECRET, or IIKO_API_LOGIN)
 *
 *   # 2. List tables so you can fill the branch's table_mapping:
 *   pnpm iiko:setup sections <branchId>
 *
 *   # 3. Point iiko's webhooks at this deployment:
 *   pnpm iiko:setup webhook <branchId> https://joyband.uz
 *
 * (= pnpm tsx --env-file=.env scripts/iiko-setup.ts <command> ...)
 *
 * Needs DATABASE_URL and INTEGRATIONS_ENC_KEY. Secrets are never printed.
 */
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { decryptJson, encryptJson } from "../src/lib/crypto/secret-box";
import { createIikoClient, type IikoCredentials } from "../src/lib/integrations/iiko/client";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function credentialsFromEnv(): IikoCredentials {
  const apiLogin = process.env.IIKO_API_LOGIN;
  if (apiLogin) return { apiLogin };
  const apiKey = process.env.IIKO_API_KEY;
  if (!apiKey) fail("Set IIKO_API_KEY (+ IIKO_APP_ID, IIKO_CLIENT_SECRET) or IIKO_API_LOGIN in .env");
  return { apiKey, appId: process.env.IIKO_APP_ID, clientSecret: process.env.IIKO_CLIENT_SECRET };
}

async function loadIntegration(db: ReturnType<typeof drizzle<typeof schema>>, branchId: string) {
  const [row] = await db
    .select()
    .from(schema.integrations)
    .where(and(eq(schema.integrations.branchId, branchId), eq(schema.integrations.provider, "iiko")))
    .limit(1);
  return row;
}

function clientFor(row: { credentialsEnc: string | null }) {
  if (!row.credentialsEnc) fail("This branch has no stored credentials. Run `connect` first.");
  return createIikoClient(decryptJson<IikoCredentials>(row.credentialsEnc));
}

/** Store credentials, discover organizationId + terminalGroupId, mint a webhook secret. */
async function connect(db: ReturnType<typeof drizzle<typeof schema>>, branchId: string) {
  const [branch] = await db
    .select({ id: schema.branches.id })
    .from(schema.branches)
    .where(eq(schema.branches.id, branchId))
    .limit(1);
  if (!branch) fail(`Branch ${branchId} not found`);

  const credentials = credentialsFromEnv();
  const client = createIikoClient(credentials);

  const organizations = await client.listOrganizations();
  if (organizations.length === 0) fail("iiko returned no organizations for these credentials");
  if (organizations.length > 1) {
    console.warn(`iiko returned ${organizations.length} organizations; using the first (${organizations[0].id}).`);
  }
  const organizationId = organizations[0].id;

  const terminalGroups = await client.listTerminalGroups(organizationId);
  const terminalGroupId = terminalGroups[0]?.id ?? null;
  if (!terminalGroupId) console.warn("No terminal group found; `sections` will not work until one exists.");

  const existing = await loadIntegration(db, branchId);
  const webhookSecret = existing?.webhookSecret ?? randomBytes(24).toString("base64url");
  const values = {
    branchId,
    provider: "iiko" as const,
    organizationId,
    terminalGroupId,
    credentialsEnc: encryptJson(credentials),
    webhookSecret,
  };
  if (existing) {
    await db.update(schema.integrations).set(values).where(eq(schema.integrations.id, existing.id));
  } else {
    await db.insert(schema.integrations).values({ ...values, enabled: false });
  }
  console.info(`Connected branch ${branchId}: organizationId ${organizationId}, terminalGroupId ${terminalGroupId ?? "—"}.`);
  console.info("Stored credentials (encrypted) and a webhook secret. Integration is disabled until you enable it.");
  console.info("Next: `sections` to build the table mapping, then `webhook <baseUrl>`.");
}

/** Print iiko sections and tables so the operator can map them to our tables. */
async function sections(db: ReturnType<typeof drizzle<typeof schema>>, branchId: string) {
  const row = await loadIntegration(db, branchId);
  if (!row) fail("No iiko integration for this branch. Run `connect` first.");
  if (!row.terminalGroupId) fail("No terminalGroupId stored. Re-run `connect`.");
  const list = await clientFor(row).listRestaurantSections(row.terminalGroupId);
  for (const section of list) {
    console.info(`\nSection ${section.name ?? section.id} (${section.id})`);
    for (const table of section.tables) {
      console.info(`  table ${table.number ?? table.name ?? ""}  id=${table.id}`);
    }
  }
  console.info("\nPut these into the branch's integrations.table_mapping as { \"<iiko table id>\": \"<our dining_tables.id>\" }.");
}

/** Register the webhook URL + secret with iiko for this branch's organization. */
async function webhook(db: ReturnType<typeof drizzle<typeof schema>>, branchId: string, base: string | undefined) {
  if (!base) fail("Usage: pnpm iiko:setup webhook <branchId> <baseUrl>");
  let origin: string;
  try {
    origin = new URL(base).origin;
  } catch {
    fail(`Not a URL: ${base}`);
  }
  const row = await loadIntegration(db, branchId);
  if (!row) fail("No iiko integration for this branch. Run `connect` first.");
  if (!row.organizationId || !row.webhookSecret) fail("Integration is missing organizationId or secret. Re-run `connect`.");
  const url = new URL("/api/iiko/webhook", origin).toString();
  await clientFor(row).setWebhook(row.organizationId, url, row.webhookSecret);
  console.info(`Webhook registered with iiko: ${url}`);
}

async function main() {
  const [command, branchId, arg] = process.argv.slice(2);
  if (!command || !branchId) fail("Usage: pnpm iiko:setup <connect|sections|webhook> <branchId> [baseUrl]");

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) fail("DATABASE_URL is not set");
  const pool = new Pool({ connectionString, max: 1 });
  const db = drizzle(pool, { schema, casing: "snake_case" });
  try {
    if (command === "connect") await connect(db, branchId);
    else if (command === "sections") await sections(db, branchId);
    else if (command === "webhook") await webhook(db, branchId, arg);
    else fail(`Unknown command: ${command}`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  // iiko client errors never include credentials or tokens.
  fail(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
});
