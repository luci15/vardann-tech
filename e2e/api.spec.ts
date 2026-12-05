import { test, expect } from "@playwright/test";

// Each test uses its own X-Forwarded-For so the per-IP rate limit (5 / 10 min)
// never couples tests together.
let n = 0;
const ip = () => ({ "x-forwarded-for": `10.9.${Math.floor(++n / 250)}.${n % 250}` });

const validContact = {
  name: "Test User",
  email: "test@example.com",
  company: "ACME",
  message: "We need ultrasonic testing for a pipeline.",
  consent: true,
  website: "",
};

test.describe("/api/contact", () => {
  test("rejects malformed JSON", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: { ...ip(), "content-type": "application/json" },
      data: "{not json",
    });
    expect(res.status()).toBe(400);
  });

  test("rejects oversized bodies before parsing", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: ip(),
      data: { ...validContact, message: "A".repeat(200_000) },
    });
    expect(res.status()).toBe(400);
  });

  test("rejects JSON arrays / non-objects", async ({ request }) => {
    for (const data of [[1, 2, 3], "text", 42, null]) {
      const res = await request.post("/api/contact", {
        headers: { ...ip(), "content-type": "application/json" },
        data: JSON.stringify(data),
      });
      expect(res.status(), JSON.stringify(data)).toBe(400);
    }
  });

  test("validates required fields, email, lengths and consent", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: ip(),
      data: { name: "", email: "nope", message: "", consent: false },
    });
    expect(res.status()).toBe(422);
    const { errors } = await res.json();
    expect(Object.keys(errors).sort()).toEqual(["consent", "email", "message", "name"]);

    const long = await request.post("/api/contact", {
      headers: ip(),
      data: { ...validContact, name: "x".repeat(500) },
    });
    expect(long.status()).toBe(422);
  });

  test("wrong types do not crash the route", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: ip(),
      data: { name: { a: 1 }, email: ["x"], message: 123, consent: "true", company: null },
    });
    expect(res.status()).toBe(422);
  });

  test("honeypot is silently accepted but nothing is sent", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: ip(),
      data: { ...validContact, website: "http://spam.example" },
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test("valid enquiry without RESEND_API_KEY returns 503 (never silently lost)", async ({ request }) => {
    const res = await request.post("/api/contact", { headers: ip(), data: validContact });
    expect(res.status()).toBe(503);
  });

  test("header-injection attempt in name is neutralised, not a 500", async ({ request }) => {
    const res = await request.post("/api/contact", {
      headers: ip(),
      data: { ...validContact, name: "Eve\r\nBcc: attacker@evil.example" },
    });
    expect([422, 503]).toContain(res.status());
  });

  test("rate limits a single client after 5 requests", async ({ request }) => {
    const headers = { "x-forwarded-for": "203.0.113.77" };
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await request.post("/api/contact", { headers, data: { ...validContact, website: "bot" } });
      statuses.push(r.status());
    }
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });

  test("GET is not allowed", async ({ request }) => {
    expect((await request.get("/api/contact")).status()).toBe(405);
  });
});

test.describe("/api/catalogue-lead", () => {
  const valid = { name: "Rahul Sharma", email: "rahul@example.com", phone: "+91 98765 43210", company: "Acme" };

  test("GET no longer exists (previously leaked webhook status)", async ({ request }) => {
    const res = await request.get("/api/catalogue-lead");
    expect(res.status()).toBe(405);
    expect(await res.text()).not.toMatch(/webhook|configured/i);
  });

  test("accepts a valid lead", async ({ request }) => {
    const res = await request.post("/api/catalogue-lead", { headers: ip(), data: valid });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.downloadUrl).toBe("/vardann-tech-brochure.pdf");
  });

  test("rejects missing/invalid/oversized/typed-wrong fields with 400, never 500", async ({ request }) => {
    const cases: [string, unknown][] = [
      ["missing", { name: "a" }],
      ["bad email", { ...valid, email: "nope" }],
      ["bad phone", { ...valid, phone: "<script>alert(1)</script>" }],
      ["long name", { ...valid, name: "x".repeat(500) }],
      ["object name", { ...valid, name: { $ne: 1 } }],
      ["array email", { ...valid, email: ["a@b.co"] }],
      ["number phone", { ...valid, phone: 9876543210 }],
    ];
    for (const [label, data] of cases) {
      const res = await request.post("/api/catalogue-lead", { headers: ip(), data: data as object });
      expect(res.status(), label).toBe(400);
    }
  });

  test("rejects oversized body", async ({ request }) => {
    const res = await request.post("/api/catalogue-lead", {
      headers: ip(),
      data: { ...valid, company: "A".repeat(50_000) },
    });
    expect(res.status()).toBe(400);
  });

  test("rate limits a single client", async ({ request }) => {
    const headers = { "x-forwarded-for": "203.0.113.88" };
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      statuses.push((await request.post("/api/catalogue-lead", { headers, data: valid })).status());
    }
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });
});
