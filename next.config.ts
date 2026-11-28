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
    // Static images/textures change by filename (v3, -2k, ...), so a week of
    // browser/CDN caching is safe and makes repeat visits instant.
    const assetCache = [
      { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/products/:path*", headers: assetCache },
      { source: "/services/:path*", headers: assetCache },
      { source: "/:file(earth-[^/]+)", headers: assetCache },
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
