import { test, expect } from "@playwright/test";

// Page-weight budgets (transferred bytes incl. optimised images). They exist
// because 57 MB of PNG product photos once made first loads very slow on the
// shared host; a regression here should fail loudly.
const BUDGET_KB: Record<string, number> = {
  "/": 2500,
  "/products": 3500,
  "/about": 1500,
  "/services": 2000,
  "/contact": 1200,
};

for (const [route, budget] of Object.entries(BUDGET_KB)) {
  test(`weight budget ${route} <= ${budget}KB, no single image > 600KB, loads < 10s`, async ({ page }) => {
    const t0 = Date.now();
    await page.goto(route, { waitUntil: "load" });
    const loadMs = Date.now() - t0;
    await page.waitForLoadState("networkidle");

    // Scroll through so lazy images load and count towards the budget.
    await page.evaluate(async () => {
      const step = innerHeight * 0.8;
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
    });
    await page.waitForLoadState("networkidle");

    const { totalKB, biggest } = await page.evaluate(() => {
      const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const total = res.reduce((a, r) => a + (r.transferSize || 0), 0);
      const imgs = res.filter((r) => r.initiatorType === "img" || /\/_next\/image|\.(png|jpe?g|webp|avif)/.test(r.name));
      const big = imgs.reduce((m, r) => Math.max(m, r.transferSize || 0), 0);
      return { totalKB: Math.round(total / 1024), biggest: Math.round(big / 1024) };
    });

    expect(loadMs, "load event ms").toBeLessThan(10_000);
    expect(biggest, "largest image KB").toBeLessThanOrEqual(600);
    expect(totalKB, "total transferred KB").toBeLessThanOrEqual(budget);
  });
}

test("images are cached for repeat visits", async ({ request }) => {
  const res = await request.get("/products/calibration-tubes.webp");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("max-age=604800");
  expect(res.headers()["content-type"]).toContain("image/webp");
});
