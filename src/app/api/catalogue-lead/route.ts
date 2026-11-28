import { NextResponse } from "next/server";
import {
  createRateLimiter,
  getClientIp,
  neutralizeSheetFormula,
  readJsonLimited,
  str,
  stripControlChars,
} from "@/lib/api-security";

// NOTE: there is deliberately no GET handler. It used to call the Google Apps
// Script webhook and echo its status/response body to anyone, which disclosed
// internal configuration and let anyone make the server hit the webhook.

const isRateLimited = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxPerKey: 5,
  maxGlobal: 100,
});

const MAX_BODY_BYTES = 4 * 1024;
const MAX_LEN = { name: 120, email: 200, phone: 40, company: 160 };

export async function POST(request: Request) {
  try {
    if (isRateLimited(getClientIp(request))) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 },
      );
    }

    const body = await readJsonLimited(request, MAX_BODY_BYTES);
    if (!body) {
      return NextResponse.json({ error: "Malformed request." }, { status: 400 });
    }

    // Honeypot-free endpoint: type-check every field (a non-string used to
    // throw on .trim() and surface as a 500).
    const name = stripControlChars(str(body.name));
    const email = str(body.email);
    const phone = stripControlChars(str(body.phone));
    const company = stripControlChars(str(body.company));

    if (!name || !email || !phone) {
      return NextResponse.json(
        { error: "Name, email, and phone number are required." },
        { status: 400 },
      );
    }

    if (
      name.length > MAX_LEN.name ||
      email.length > MAX_LEN.email ||
      phone.length > MAX_LEN.phone ||
      company.length > MAX_LEN.company
    ) {
      return NextResponse.json({ error: "One or more fields are too long." }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    if (!/^[0-9+()\-.\s]{5,40}$/.test(phone)) {
      return NextResponse.json(
        { error: "Please provide a valid phone number." },
        { status: 400 },
      );
    }

    const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL?.trim();
    let sheetSynced = false;

    if (webhookUrl) {
      try {
        // Google Apps Script requires following redirects.
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Name/email/company are appended as raw cells, so neutralise
          // leading = + - @ (formula injection). Phone is excluded on purpose:
          // a leading "+" is legitimate and the Apps Script stores that column
          // as plain text (see google-apps-script.js).
          body: JSON.stringify({
            name: neutralizeSheetFormula(name),
            email: neutralizeSheetFormula(email),
            phone,
            company: neutralizeSheetFormula(company),
          }),
          redirect: "follow",
          signal: AbortSignal.timeout(10_000),
        });

        const resText = await res.text();
        if (!res.ok || resText.includes("Script function not found")) {
          console.error("Google Apps Script webhook error:", res.status, resText.slice(0, 300));
        } else {
          sheetSynced = true;
        }
      } catch (err) {
        console.error("Failed to forward lead to Google Sheet webhook:", err);
      }
    } else {
      // No webhook configured: the server log is the only record. Log that a
      // lead arrived but not the visitor's personal details.
      console.warn("GOOGLE_SHEET_WEBHOOK_URL not configured; catalogue lead not stored.");
    }

    return NextResponse.json({
      success: true,
      sheetSynced,
      downloadUrl: "/vardann-tech-brochure.pdf",
    });
  } catch (error) {
    console.error("Error processing catalogue lead:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
