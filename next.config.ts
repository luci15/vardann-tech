import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy. Next.js injects inline bootstrap scripts, so
// script-src needs 'unsafe-inline' (a nonce-based policy would force every
// page to render dynamically). Everything else is locked to same-origin: fonts
// are self-hosted by next/font, images go through /_next/image, and the only
// network calls the browser makes are to our own /api routes. 'unsafe-eval' is
// dev-only (React/Next dev tooling).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // HTTPS-only; Hostinger terminates TLS. Not sent in dev so localhost isn't pinned.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

const nextConfig: NextConfig = {
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  // Resized product photos are re-used for a month instead of the 4h default,
  // so the (slow, first-hit) image optimiser rarely runs on shared hosting.
  images: { minimumCacheTTL: 60 * 60 * 24 * 30 },
  // Shared hosting (Hostinger) limits processes/memory during `next build`.
  // One build worker keeps it inside those limits.
  experimental: {
    cpus: 1,
  },
  async headers() {
    // Long cache ONLY for real asset files, matched by extension. (An earlier
    // `/products/:path*` rule also matched the /products and /services PAGES,
    // so their HTML got cached for a week and kept pointing at JS chunks that a
    // redeploy had already deleted -> dead menu/links and a static globe.)
    // Image/texture files change by filename (v3, -2k, ...), so a week is safe.
    const assetCache = [
      { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
    ];
    return [
      // HTML pages: always revalidate (cheap, ETag-based). Next's default for
      // prerendered pages is `s-maxage=31536000`, which lets a CDN keep serving
      // old HTML that references JS chunks a redeploy has deleted.
      { source: "/:path*", headers: securityHeaders },
      {
        // Everything except Next's own hashed assets (/_next/*), which keep
        // their immutable one-year cache.
        source: "/((?!_next/).*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
      // API responses are per-request and must never be cached.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      {
        source: "/:file(.+\\.(?:png|jpg|jpeg|webp|avif|svg|gif|ico|pdf))",
        headers: assetCache,
      },
    ];
  },
  async redirects() {
    return [
      {
        // The Destructive Testing page was renamed to Metallography and
        // Material Analysis. Keep the old URL working for anything already
        // linking to or indexing it.
        source: "/services/destructive-testing",
        destination: "/services/metallography-material-analysis",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
