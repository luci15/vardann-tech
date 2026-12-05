import { test, expect } from "@playwright/test";
import { ROUTES } from "./routes";

for (const route of ROUTES) {
  test(`page ${route}: loads clean, has one h1, no overflow, no CSP/console errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(`console: ${m.text()}`);
    });
    page.on("requestfailed", (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on("response", (r) => {
      if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`);
    });

    const res = await page.goto(route, { waitUntil: "load" });
    // "networkidle" alone is brittle (any late prefetch resets the 500ms
    // window), so give it a bounded chance and carry on either way.
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    expect(res?.status()).toBe(200);

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveCount(1);
    expect((await page.title()).length).toBeGreaterThan(5);

    // No horizontal scroll (checks the mobile project too).
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "horizontal overflow px").toBeLessThanOrEqual(1);

    // Every image has alt text (decorative ones use alt="").
    const missingAlt = await page.locator("img:not([alt])").count();
    expect(missingAlt, "images without alt").toBe(0);

    // External links that open a new tab must not leak window.opener.
    const unsafe = await page.locator('a[target="_blank"]:not([rel~="noopener"])').count();
    expect(unsafe, "target=_blank without noopener").toBe(0);

    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("old destructive-testing URL permanently redirects", async ({ request }) => {
  const res = await request.get("/services/destructive-testing", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toContain("/services/metallography-material-analysis");
});

test("unknown URL shows the 404 page with status 404", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist-xyz");
  expect(res?.status()).toBe(404);
  await expect(page.locator("body")).toContainText(/not found|404|doesn.t exist/i);
});

test("brochure pdf is served", async ({ request }) => {
  const res = await request.get("/vardann-tech-brochure.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});
