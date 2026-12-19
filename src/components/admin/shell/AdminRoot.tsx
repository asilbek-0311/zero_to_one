import { NextIntlClientProvider } from "next-intl";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/admin/access";
import { requestNow } from "@/lib/admin/clock";
import { ADMIN_LOCALE_COOKIE, ADMIN_TIME_ZONE, adminMessages, isAdminLocale, resolveAdminLocale } from "@/lib/admin/i18n";
import { SignInScreen } from "../auth/SignInScreen";
import { ToastProvider } from "../ui/Toast";

/**
 * Reads the session once for the whole staff app: picks the language
 * (the user's, else the sign-in cookie, else Uzbek) and shows the sign-in
 * screen when signed out. Pages still check access themselves; this gate
 * is for the UI only.
 */
export async function AdminRoot({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const cookieLocale = (await cookies()).get(ADMIN_LOCALE_COOKIE)?.value;
  const now = await requestNow();
  const locale = user ? resolveAdminLocale(user.locale) : isAdminLocale(cookieLocale) ? cookieLocale : "uz";

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={adminMessages(locale)}
      timeZone={ADMIN_TIME_ZONE}
      now={new Date(now)}
      formats={null}
    >
      <ToastProvider>
        <div lang={locale} className="contents">
          {user ? children : <SignInScreen locale={locale} />}
        </div>
      </ToastProvider>
    </NextIntlClientProvider>
  );
}
