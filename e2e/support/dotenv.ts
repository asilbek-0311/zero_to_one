import { config } from "dotenv";

/** Load .env without overriding variables that are already set (CI passes secrets as env). */
export function loadDotEnv(): void {
  config({ path: ".env", quiet: true });
}
