import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Locale routing for the public site only. Skip API, admin, platform, the public /stats,
  // the Telegram Mini App entry, Next internals and files with a dot.
  matcher: "/((?!api|admin|platform|stats|tg|_next|_vercel|.*\\..*).*)",
};
