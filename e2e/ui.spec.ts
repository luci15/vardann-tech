import { test, expect } from "@playwright/test";

test.describe("preloader rules", () => {
  test("first visit shows it; refresh of /contact hides it; refresh of / shows it", async ({ page }) => {
    const html = page.locator("html");

    await page.goto("/contact");
    await expect(html).not.toHaveAttribute("data-skip-preloader", "");
    // It auto-dismisses within ~0.6s, so don't assert it is still attached
    // (racy); the server-rendered HTML proves it is part of the first load.
    await expect(page.locator(".preloader-root")).toBeHidden({ timeout: 3000 });

    await page.reload();
    await expect(html).toHaveAttribute("data-skip-preloader", "");
    await expect(page.locator(".preloader-root")).toBeHidden();

    await page.goto("/");
    await expect(html).not.toHaveAttribute("data-skip-preloader", "");
    await page.reload();
    await expect(html).not.toHaveAttribute("data-skip-preloader", "");
  });

  test("first-visit HTML includes the preloader and the gate script", async ({ request }) => {
    const html = await (await request.get("/contact")).text();
    expect(html).toContain("preloader-root");
    expect(html).toContain("vt_preloader_seen");
  });

  test("preloader never blocks the page for long (<1.5s)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".preloader-root")).toBeHidden({ timeout: 1500 });
  });
});

test.describe("navigation", () => {
  test("header links navigate (desktop) / menu works (mobile)", async ({ page, isMobile }) => {
    await page.goto("/");
    const scope = page.locator("header");
    if (isMobile) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(page.getByRole("button", { name: "Close menu" })).toBeVisible();
    }
    await scope.getByRole("link", { name: /^products$/i }).first().click();
    await expect(page).toHaveURL(/\/products$/);
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await scope.getByRole("link", { name: /^contact us$/i }).first().click();
    await expect(page).toHaveURL(/\/contact$/);
  });

  test("footer renders with legal links", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: /privacy/i }).first()).toBeVisible();
    await expect(footer.getByRole("link", { name: /terms/i }).first()).toBeVisible();
  });
});

test.describe("contact form", () => {
  test("client-side validation blocks an empty submit", async ({ page }) => {
    let posted = false;
    await page.route("**/api/contact", (r) => {
      posted = true;
      return r.fulfill({ status: 200, json: { ok: true } });
    });
    await page.goto("/contact");
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator("form").getByText(/required|valid|accept/i).first()).toBeVisible();
    expect(posted).toBe(false);
  });

  test("honeypot field is invisible to people", async ({ page }) => {
    await page.goto("/contact");
    const hp = page.locator("#contact-website");
    const visible = await hp.isVisible();
    const box = await hp.boundingBox();
    expect(!visible || !box || box.width < 2 || box.x < -500 || box.y < -500).toBe(true);
    expect(await hp.getAttribute("tabindex")).toBe("-1");
  });

  test("valid submit posts expected payload and shows success", async ({ page }) => {
    let payload: Record<string, unknown> = {};
    await page.route("**/api/contact", async (r) => {
      payload = r.request().postDataJSON();
      await r.fulfill({ status: 200, json: { ok: true } });
    });
    await page.goto("/contact");
    await page.locator("#contact-name").fill("Test User");
    await page.locator("#contact-email").fill("test@example.com");
    await page.locator("#contact-company").fill("ACME");
    await page.locator("#contact-message").fill("Need NDT inspection.");
    await page.locator("#contact-consent").check();
    await page.waitForTimeout(2700); // anti-bot minimum fill time
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("Message sent.")).toBeVisible();
    expect(payload).toMatchObject({ name: "Test User", email: "test@example.com", consent: true, website: "" });
  });

  test("server 503 falls back gracefully (no crash, no false success)", async ({ page }) => {
    await page.route("**/api/contact", (r) =>
      r.fulfill({ status: 503, json: { error: "Email delivery is not configured.", fallback: true } }),
    );
    await page.goto("/contact");
    await page.locator("#contact-name").fill("Test User");
    await page.locator("#contact-email").fill("test@example.com");
    await page.locator("#contact-message").fill("Hello there.");
    await page.locator("#contact-consent").check();
    await page.waitForTimeout(2700);
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('[role="alert"]').first()).toBeVisible();
    await expect(page.getByText("Message sent.")).toHaveCount(0);
  });
});

test.describe("brochure modal", () => {
  test("opens and submits a lead", async ({ page }) => {
    let body: Record<string, string> = {};
    await page.route("**/api/catalogue-lead", async (r) => {
      body = r.request().postDataJSON();
      await r.fulfill({ status: 200, json: { success: true } });
    });
    await page.goto("/about");
    await page.getByRole("button", { name: "Download Company Brochure" }).click();
    await expect(page.getByText("Download Official Brochure")).toBeVisible();

    await page.getByPlaceholder("e.g. Rahul Sharma").fill("Rahul Sharma");
    await page.getByPlaceholder("e.g. name@gmail.com").fill("rahul@example.com");
    await page.getByPlaceholder("98765 43210").fill("98765 43210");
    await page.getByPlaceholder("e.g. Acme Engineering Services").fill("Acme");
    const consent = page.locator('input[type="checkbox"]').first();
    if (await consent.count()) await consent.check();
    await page.getByRole("button", { name: /Next & Download Brochure/ }).click();
    await expect.poll(() => body.email).toBe("rahul@example.com");
    expect(body.phone).toMatch(/98765 43210$/);
  });
});

test.describe("About hero globe", () => {
  test("glow + orb are visible immediately; the live globe takes over (also on software WebGL); no errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/about");
    await expect(page.locator("h1")).toContainText("Company");

    const glow = page.locator("[data-glow]");
    const orb = page.locator("[data-orb]");
    await expect(glow).toBeAttached();
    await expect(orb).toBeAttached();

    // Give the idle-mounted globe time to decide. With a GPU (or software GL) a canvas
    // appears and the orb fades out; without WebGL the orb stays. Either way the right-hand side is never empty.
    await page.waitForTimeout(2500);
    const canvases = await page.locator("canvas").count();
    if (canvases === 0) {
      await expect(orb).toHaveCSS("opacity", "1");
    } else {
      await expect(orb).toHaveCSS("opacity", "0", { timeout: 5000 });
    }
    expect(errors).toEqual([]);
  });

  test("globe render loop pauses when scrolled offscreen ", async ({ page }) => {
    await page.goto("/about");
    await page.waitForTimeout(2500);
    test.skip((await page.locator("canvas").count()) === 0, "no hardware WebGL in this environment");
    const counts = await page.evaluate(async () => {
      let frames = 0;
      const orig = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => {
        frames++;
        return orig(cb);
      };
      const sample = () =>
        new Promise<number>((res) => {
          frames = 0;
          setTimeout(() => res(frames), 2000);
        });
      const visible = await sample();
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((r) => setTimeout(r, 400));
      const hidden = await sample();
      return { visible, hidden };
    });
    test.skip(counts.visible < 5, `render loop starved (visible=${counts.visible})`);
    expect(counts.hidden).toBeLessThan(counts.visible);
  });

  test("without WebGL the placeholder globe still turns (never a frozen picture)", async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (orig as any).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto("/about");
    const strip = page.locator("[data-orb] .orb-strip");
    await expect(strip).toBeAttached();
    await expect(page.locator("[data-orb]")).toHaveCSS("opacity", "1");
    const t1 = await strip.evaluate((e) => getComputedStyle(e).transform);
    await page.waitForTimeout(2500);
    const t2 = await strip.evaluate((e) => getComputedStyle(e).transform);
    expect(t2, "orb strip transform must change over time").not.toBe(t1);
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("leaving the page while the globe is still compiling throws no errors", async ({ page, isMobile }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/about");
    await page.waitForTimeout(1500); // globe mounted on idle, shaders compiling
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator("header").getByRole("link", { name: /^contact us$/i }).first().click();
    await expect(page).toHaveURL(/\/contact$/);
    await page.waitForTimeout(3000);
    expect(errors).toEqual([]);
  });

  test("if the GPU drops the WebGL context the placeholder returns, and the globe recovers", async ({ page }) => {
    await page.goto("/about");
    const canvas = page.locator("canvas").first();
    await canvas.waitFor({ timeout: 30000 });
    await expect(page.locator("[data-orb]")).toHaveCSS("opacity", "0", { timeout: 30000 });

    await canvas.evaluate((c: HTMLCanvasElement) => {
      const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext;
      (window as unknown as { __lose: WEBGL_lose_context | null }).__lose = gl.getExtension("WEBGL_lose_context");
      (window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext();
    });
    await expect(page.locator("[data-orb]")).toHaveCSS("opacity", "1", { timeout: 5000 });

    await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext());
    await expect(page.locator("[data-orb]")).toHaveCSS("opacity", "0", { timeout: 15000 });
  });
});

test.describe("About timeline layout", () => {
  test("phones get the vertical list (no overlap); tablets/desktops get the serpentine road", async ({ page, viewport }) => {
    await page.goto("/about");
    const list = page.locator('ol[class~="md:hidden"]');
    const road = page.locator('div[class*="aspect-[1000/1500]"]');
    const phone = (viewport?.width ?? 1280) < 768;

    if (phone) {
      await list.scrollIntoViewIfNeeded();
      await expect(list).toBeVisible();
      await expect(road).toBeHidden();
      // Scroll slowly so every step animates in, then check geometry.
      for (let i = 0; i < 20; i++) {
        await page.mouse.wheel(0, 150);
        await page.waitForTimeout(80);
      }
      const items = list.locator("> li");
      await expect(items).toHaveCount(4);
      await expect(items.nth(3)).toHaveCSS("opacity", "1", { timeout: 5000 });
      const boxes = await items.evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right };
        }),
      );
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].top, `step ${i + 1} must start below step ${i}`).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
      }
      for (const b of boxes) expect(b.right, "step stays inside the viewport").toBeLessThanOrEqual((viewport?.width ?? 0) + 1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    } else {
      await expect(list).toBeHidden();
      await expect(road).toBeAttached();
      await expect(road).toBeVisible();
    }
  });
});
