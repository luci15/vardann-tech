# Deploy to Hostinger

This is a Next.js 16 app with server API routes (`/api/contact`, `/api/catalogue-lead`).
It needs **Hostinger Node.js hosting** — Business / Cloud web hosting (hPanel → *Websites → Add website → Node.js Apps*) or a VPS.
Plain "Premium/Single" shared hosting cannot run it.

## Option A — Upload zip (no GitHub needed)

1. Use `vardann-tech-hostinger.zip` (project root, source only, ~64 MB, no node_modules/.next/.env.local).
2. hPanel → **Websites → Add website → Node.js Apps → Upload your website files** → pick the zip.
3. Build settings (auto-detected as Next.js; verify):
   - Framework: **Next.js**
   - Node version: **22.x** (20.9+ works)
   - Install: `npm install`
   - Build: `npm run build`
   - Start: `npm run start`
4. Add environment variables (below), then **Deploy**.

## Option B — GitHub

Push the project folder (`.git` already exists) to a GitHub repo → hPanel → **Node.js Apps → Import Git Repository** → same build settings. Auto-redeploys on push.

## Environment variables (set in hPanel, never in the zip)

| Name | Value | Purpose |
|---|---|---|
| `RESEND_API_KEY` | key from resend.com | Contact form email. Empty → form returns 503 and shows mailto fallback |
| `CONTACT_FROM_EMAIL` | `Vardann Tech Website <website@vardanntech.com>` | Must be on a Resend-verified domain |
| `GOOGLE_SHEET_WEBHOOK_URL` | Apps Script Web App URL (`google-apps-script.js`) | Brochure/catalogue lead capture. Empty → leads only in server log |

`.env.local` is intentionally excluded from the zip.

## Domain

hPanel → the app → **Domains** → connect `vardanntech.com` (point DNS to Hostinger nameservers or the A record shown). SSL is issued automatically.

## After deploy — check

- `/`, `/products`, `/services/...` load; images in `/products` render.
- `/services/destructive-testing` 301-redirects to `/services/metallography-material-analysis`.
- Submit the contact form and the brochure popup; confirm email / Sheet row arrives.
- `/api/catalogue-lead` (GET) shows `configured: true`.

## Notes

- Build runs on Hostinger; needs ~2 GB RAM. If the build is killed (out of memory), upgrade plan or build locally and use a VPS.
- `public/products` is ~55 MB of photos; first upload can be slow.
- Redeploy after changing env vars.
- **Turbopack panic on Hostinger** (`creating new process ... node process exited`, from `globals.css`): Turbopack can't spawn its PostCSS process under the host's limits. Fixed: `npm run build` now runs `next build --webpack` and `next.config.ts` sets `experimental.cpus: 1`. Don't change the build command back to plain `next build`.
