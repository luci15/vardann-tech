import { test, expect } from "@playwright/test";

test("security headers on pages", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-powered-by"]).toBeUndefined();
  const csp = h["content-security-policy"];
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("base-uri 'self'");
  expect(csp).not.toContain("unsafe-eval");
});

test("security headers also on API and static assets", async ({ request }) => {
  for (const url of ["/api/contact", "/vardann-tech-brochure.pdf"]) {
    const res = await request.get(url);
    expect(res.headers()["x-content-type-options"], url).toBe("nosniff");
    expect(res.headers()["content-security-policy"], url).toBeTruthy();
  }
});

test("sensitive files are not served", async ({ request }) => {
  for (const url of [
    "/.env",
    "/.env.local",
    "/.git/config",
    "/package.json",
    "/next.config.ts",
    "/google-apps-script.js",
    "/memory.md",
    "/BUILD_LOG.md",
    "/.next/BUILD_ID",
    "/_next/../package.json",
  ]) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(404);
  }
});

test("reflected input is not executed (XSS probe in query + path)", async ({ page }) => {
  let dialog = false;
  page.on("dialog", async (d) => {
    dialog = true;
    await d.dismiss();
  });
  await page.goto('/contact?name="><img src=x onerror=alert(1)>&q=<script>alert(1)</script>');
  await page.goto("/%3Cscript%3Ealert(1)%3C%2Fscript%3E");
  expect(dialog).toBe(false);
});

test("CSP blocks inline event handlers / foreign scripts injected into the page", async ({ page }) => {
  await page.goto("/");
  const violations: string[] = [];
  await page.exposeFunction("report", (v: string) => violations.push(v));
  await page.evaluate(() => {
    const report = (window as unknown as { report: (v: string) => void }).report;
    document.addEventListener("securitypolicyviolation", (e) => report(e.violatedDirective));
    const s = document.createElement("script");
    s.src = "https://evil.example/x.js";
    document.head.appendChild(s);
    const i = document.createElement("img");
    i.src = "https://evil.example/pixel.png";
    document.body.appendChild(i);
  });
  await expect.poll(() => violations.length).toBeGreaterThanOrEqual(2);
  expect(violations.join()).toContain("script-src");
  expect(violations.join()).toContain("img-src");
});

test.describe("cache rules (stale HTML after a redeploy kills hydration: dead menu/links, static globe)", () => {
  test("HTML pages always revalidate; never long-cached", async ({ request }) => {
    for (const url of ["/", "/about", "/products", "/services", "/services/advanced-ndt", "/contact"]) {
      const cc = (await request.get(url)).headers()["cache-control"] ?? "";
      expect(cc, url).toContain("max-age=0");
      expect(cc, url).toContain("must-revalidate");
      expect(cc, url).not.toMatch(/s-maxage=\d{4,}|max-age=[1-9]\d{2,}/);
    }
  });

  test("hashed JS chunks stay immutable, image/PDF files are cached for a week, API is no-store", async ({ request }) => {
    const html = await (await request.get("/about")).text();
    const chunk = html.match(/\/_next\/static\/chunks\/[^"]+\.js/)?.[0];
    expect(chunk).toBeTruthy();
    expect((await request.get(chunk!)).headers()["cache-control"]).toContain("immutable");

    for (const url of ["/products/calibration-tubes.webp", "/services/manufacturing-hero.jpg", "/earth-vector-countries-2k.png", "/vardann-tech-brochure.pdf"]) {
      expect((await request.get(url)).headers()["cache-control"], url).toContain("max-age=604800");
    }
    expect((await request.get("/api/contact")).headers()["cache-control"]).toBe("no-store");
  });
});
