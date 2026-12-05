// Small shared helpers for the public form endpoints (/api/contact,
// /api/catalogue-lead). No dependencies on purpose.

/** Best-effort client IP behind the host's proxy. Spoofable, so never the only defence. */
export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

type Limiter = (key: string) => boolean;

/**
 * In-memory sliding-window limiter. Returns true when `key` is over its limit.
 *
 * Two layers: per-key (per IP) and a global ceiling. The global ceiling matters
 * because X-Forwarded-For can be forged, so a bot rotating fake IPs would
 * otherwise get a fresh per-IP allowance every request and flood the inbox /
 * Google Sheet. The tracked-key map is also size-capped so forged IPs can't
 * grow it without bound.
 */
export function createRateLimiter(opts: {
  windowMs: number;
  maxPerKey: number;
  maxGlobal: number;
  maxKeys?: number;
}): Limiter {
  const { windowMs, maxPerKey, maxGlobal, maxKeys = 5000 } = opts;
  const perKey = new Map<string, number[]>();
  let global: number[] = [];

  return (key: string) => {
    const now = Date.now();

    global = global.filter((t) => now - t < windowMs);
    global.push(now);
    if (global.length > maxGlobal) return true;

    if (perKey.size >= maxKeys) {
      for (const [k, times] of perKey) {
        if (times.every((t) => now - t >= windowMs)) perKey.delete(k);
      }
      // Still full of live keys: drop the oldest insertions.
      while (perKey.size >= maxKeys) {
        const oldest = perKey.keys().next().value;
        if (oldest === undefined) break;
        perKey.delete(oldest);
      }
    }

    const recent = (perKey.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    perKey.set(key, recent);
    return recent.length > maxPerKey;
  };
}

/**
 * Read a JSON body with a hard size cap. `request.json()` alone buffers
 * whatever the client sends, before any field-length validation runs.
 * Returns null when the body is too large or not valid JSON object.
 */
export async function readJsonLimited(
  request: Request,
  maxBytes: number,
): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;

  let text: string;
  try {
    text = await request.text();
  } catch {
    return null;
  }
  if (text.length > maxBytes) return null;

  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Trimmed string, or "" for anything that isn't a string. */
export function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Remove CR/LF and other control characters (header / log / subject injection). */
export function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s{2,}/g, " ").trim();
}

/**
 * Neutralise spreadsheet formula injection. A cell value starting with
 * = + - @ (or tab / CR) is evaluated as a formula by Google Sheets / Excel,
 * which lets a form submission run IMPORTXML/HYPERLINK-style formulas for
 * whoever opens the sheet. A leading apostrophe forces plain text.
 */
export function neutralizeSheetFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
