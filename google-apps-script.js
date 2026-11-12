/**
 * ============================================================================
 * VARDANN TECH - GOOGLE APPS SCRIPT FOR BROCHURE LEADS
 * ============================================================================
 * 
 * WHY THE PHONE NUMBER SHOWS "#ERROR!" (Formula parse error):
 * -------------------------------------------------------------
 * When a phone number starts with a plus sign (e.g., "+91 98765 43210"),
 * Google Sheets and Excel interpret the leading "+" as an arithmetic formula
 * (like "= +91 98765 43210"). Because of the spaces, Google Sheets cannot
 * calculate it as math and throws "#ERROR! (Formula parse error)".
 *
 * HOW THIS SCRIPT FIXES IT:
 * 1. It explicitly sets the Phone column/cell format to Plain Text ('@').
 * 2. It sets the phone value directly as text so it is never evaluated as a formula.
 * 3. It includes a built-in helper function `fixExistingPhoneErrors()` to fix
 *    any rows that already have "#ERROR!" in your sheet.
 * 
 * ============================================================================
 * STEP-BY-STEP SETUP / UPDATE INSTRUCTIONS:
 * ============================================================================
 * 
 * 1. Open your Google Sheet in your web browser.
 * 2. In the top menu, click on: Extensions > Apps Script
 * 3. Delete any code currently in the editor (Code.gs).
 * 4. Paste this ENTIRE file into the editor.
 * 5. Click the floppy disk icon ("Save project") or press Ctrl + S.
 * 
 * --- HOW TO FIX EXISTING "#ERROR!" ROWS ALREADY IN YOUR SHEET ---
 * 6. In the Apps Script toolbar (next to "Debug"), select "fixExistingPhoneErrors"
 *    from the function dropdown, then click "Run".
 *    (Accept Google's permission prompt if asked).
 *    All existing broken phone cells will immediately become clean plain text!
 * 
 * --- CRITICAL DEPLOYMENT STEP (Required for new submissions) ---
 * 7. In the top right corner, click on "Deploy" > "Manage deployments".
 *    - Click the pencil icon (Edit) next to your active deployment.
 *    - In the "Version" dropdown, select "New version".
 *    - Ensure "Execute as" is set to: "Me (your email)".
 *    - Ensure "Who has access" is set to: "Anyone".
 *    - Click "Deploy".
 *    (Note: If you don't select "New version", Google continues running the old code!)
 * 8. If you created a new deployment instead, copy the new "Web app URL" (ends with /exec)
 *    and update GOOGLE_SHEET_WEBHOOK_URL in .env.local.
 * ============================================================================
 */

function doPost(e) {
  var lock = LockService.getScriptLock();
  // Wait up to 10 seconds for other processes to finish to avoid concurrency locks
  lock.tryLock(10000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getActiveSheet();

    // If the sheet is empty, automatically add headers
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["Timestamp", "Name", "Email", "Phone", "Company"]);
      sheet.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#f3f4f6");
      sheet.getRange("D:D").setNumberFormat("@");
    }

    var data = {};
    if (e && e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (err) {
        data = e.parameter || {};
      }
    } else if (e && e.parameter) {
      data = e.parameter;
    }

    var timestamp = new Date();
    var name = (data.name || "").toString().trim();
    var email = (data.email || "").toString().trim();
    var rawPhone = (data.phone || "").toString().trim();
    var company = (data.company || "").toString().trim();

    // Clean up any leading apostrophe if passed
    var cleanPhone = rawPhone.replace(/^'+/, "").trim();

    // Append row with blank phone first, then set formatted phone cell as Plain Text '@'
    // This prevents Google Sheets from parsing leading "+" as a formula
    sheet.appendRow([timestamp, name, email, "", company]);
    var newRow = sheet.getLastRow();
    sheet.getRange(newRow, 4).setNumberFormat("@").setValue(cleanPhone);

    return ContentService.createTextOutput(
      JSON.stringify({ status: "success", message: "Lead added successfully" })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ status: "error", error: error.toString() })
    ).setMimeType(ContentService.MimeType.JSON);

  } finally {
    lock.releaseLock();
  }
}

// Optional GET handler so you can open the Web App URL in your browser to verify it is online
function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: "ready",
      message: "Vardann Tech Google Sheet Webhook is active and responding."
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

/**
 * ONE-CLICK FIX FOR EXISTING ROWS IN YOUR GOOGLE SHEET:
 * ----------------------------------------------------
 * Select this function in the Apps Script dropdown menu and click "Run".
 * It iterates through Column D (Phone) and repairs all existing cells
 * showing #ERROR! or formula-parsed "+..." numbers into clean Plain Text.
 */
function fixExistingPhoneErrors() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  // Format entire column D as Plain Text
  sheet.getRange("D:D").setNumberFormat("@");

  for (var r = 2; r <= lastRow; r++) {
    var cell = sheet.getRange(r, 4);
    var formula = cell.getFormula();
    var displayVal = cell.getDisplayValue();
    var rawVal = cell.getValue();

    // Check if cell has a formula like "=+91 98765 43210" or "=91 98765 43210"
    if (formula && formula.length > 1) {
      var repaired = formula.replace(/^=\+?/, "+");
      cell.setNumberFormat("@").setValue(repaired);
    } else if (displayVal === "#ERROR!" || String(rawVal).indexOf("#ERROR") !== -1) {
      if (formula) {
        var repaired = formula.replace(/^=\+?/, "+");
        cell.setNumberFormat("@").setValue(repaired);
      }
    }
  }
}
