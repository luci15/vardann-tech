import { NextResponse } from "next/server";

export async function GET() {
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.trim() === "") {
    return NextResponse.json({
      configured: false,
      message: "GOOGLE_SHEET_WEBHOOK_URL is not configured.",
    });
  }

  try {
    const res = await fetch(webhookUrl.trim(), {
      method: "GET",
      redirect: "follow",
    });

    const text = await res.text();
    return NextResponse.json({
      configured: true,
      status: res.status,
      online: res.ok,
      response: text.slice(0, 200),
    });
  } catch (error: any) {
    return NextResponse.json({
      configured: true,
      error: error.message || String(error),
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, company } = body;

    // Basic validation
    if (!name || !email || !phone) {
      return NextResponse.json(
        { error: "Name, email, and phone number are required." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    // Leading "+" (like +91) causes Google Sheets to treat phone numbers as formulas,
    // which throws a "#ERROR!" (Formula parse error) unless the column/cell is formatted
    // as Plain Text or handled as text.
    const cleanPhone = phone.trim();

    const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
    let sheetSynced = false;

    if (webhookUrl && webhookUrl.trim() !== "") {
      try {
        // Google Apps Script requires follow redirects
        const res = await fetch(webhookUrl.trim(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            phone: cleanPhone,
            company: (company || "").trim(),
          }),
          redirect: "follow",
        });

        const resText = await res.text();
        if (!res.ok || resText.includes("Script function not found")) {
          console.error(
            "Google Apps Script webhook error or missing doPost:",
            resText.slice(0, 300)
          );
        } else {
          sheetSynced = true;
          console.log("Catalogue lead successfully sent to Google Sheet.");
        }
      } catch (err) {
        console.error("Failed to forward lead to Google Sheet webhook:", err);
      }
    } else {
      console.warn(
        "GOOGLE_SHEET_WEBHOOK_URL not configured. Lead recorded locally in server logs:",
        { name, email, phone: cleanPhone, company }
      );
    }

    return NextResponse.json({
      success: true,
      sheetSynced,
      downloadUrl: "/vardann-tech-brochure.pdf",
    });
  } catch (error) {
    console.error("Error processing catalogue lead:", error);
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
