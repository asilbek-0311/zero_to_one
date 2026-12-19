import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { SignInScreen } from "@/components/admin/auth/SignInScreen";
import { requestNow } from "@/lib/admin/clock";
import { ADMIN_TIME_ZONE, resolveAdminLocale } from "@/lib/admin/locales";
import { getPlatformUser } from "@/lib/platform/access";
import { platformGate } from "@/lib/platform/guard";
import { platformClientMessages } from "@/lib/platform/i18n";
import { PlatformToastProvider } from "../ui/PlatformToast";
import { PlatformForbidden } from "./PlatformForbidden";

/**
 * Reads the session once for /platform: picks the language (users.locale,
 * default Uzbek), shows the Telegram sign-in when signed out and a 403 to
 * anyone without `is_platform_admin`. Pages and Server Actions check again.
 */
export async function PlatformRoot({ children }: { children: ReactNode }) {
  const user = await getPlatformUser();
  const locale = resolveAdminLocale(user?.locale);
  const gate = platformGate(user);
  // Pass every provider prop explicitly: a missing one makes next-intl read the
  // public site's request config, which 404s outside the [locale] tree.
  const now = await requestNow();

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={platformClientMessages(locale)}
      timeZone={ADMIN_TIME_ZONE}
      now={new Date(now)}
      formats={null}
    >
      <PlatformToastProvider>
        <div lang={locale} className="contents">
          {gate === "signed_out" && <SignInScreen locale={locale} />}
          {gate === "forbidden" && <PlatformForbidden locale={locale} />}
          {gate === "allowed" && children}
        </div>
      </PlatformToastProvider>
    </NextIntlClientProvider>
  );
}
