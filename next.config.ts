import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // geolocation=(self): the "Near me" chip asks for the guest's position on our own pages only.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  // Set by the Dockerfile only; `next start` (e2e) does not support standalone output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Dev only: let phones on the same Wi-Fi (private LAN addresses) load dev assets.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Restaurant photos live in a private Neon bucket and are served through
    // /api/media/<key> (see src/app/api/media). External https links stored by
    // the platform admin are rendered unoptimized, so no remotePatterns.
    localPatterns: [{ pathname: "/api/media/**", search: "" }],
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // X-Frame-Options is left out on purpose: Telegram Web and Desktop load the
  // Mini App (the whole site, opened with ?tgwa=1) in an iframe.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
