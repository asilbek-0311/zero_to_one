import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import * as rootParams from "next/root-params";
import { notFound } from "next/navigation";
import { routing, type Locale } from "./routing";

type Messages = Record<string, unknown>;

async function loadMessages(locale: Locale): Promise<Messages> {
  const own = (await import(`../../messages/${locale}.json`)).default as Messages;
  if (locale !== "en") return own;
  // English copy ships later: fall back to Russian for missing keys (SPEC-MVP 5).
  const ru = (await import("../../messages/ru.json")).default as Messages;
  return deepMerge(ru, own);
}

function deepMerge(base: Messages, over: Messages): Messages {
  const result: Messages = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const prev = result[key];
    result[key] =
      isObject(prev) && isObject(value) ? deepMerge(prev, value) : value;
  }
  return result;
}

function isObject(value: unknown): value is Messages {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default getRequestConfig(async ({ locale }) => {
  let resolved = locale;
  if (!resolved) {
    const param = await rootParams.locale();
    if (!hasLocale(routing.locales, param)) notFound();
    resolved = param;
  }
  if (!hasLocale(routing.locales, resolved)) notFound();

  return {
    locale: resolved,
    timeZone: "Asia/Tashkent",
    messages: await loadMessages(resolved),
  };
});
