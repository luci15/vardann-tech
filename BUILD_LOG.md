# Build Log

## 2026-08-10 — Hero fan redesign
- Removed CursorImageTrail (ghost sticker scroll effect) from Hero.tsx and deleted the component + its CSS keyframes (unused after removal).
- Redesigned HeroFan.tsx: 7-card spread (was 5), radial glow + gold pivot point, gradient top accent, elevated center card with "Precision Built" badge, spring hover lift.
- Verified hero fits one screen at 1366x768 (heroH 688px vs 701px available below navbar) — no scroll needed for hero section.
- Source images confirmed at Untitled design (2)/*.png — already mirrored in public/products/, no new asset import needed.

## 2026-09-01 — Product catalogue expansion from IMAGES folder
- Reviewed all 78 files in `IMAGES-20260831T183334Z-1-001/IMAGES/` (real client
  photo dump). Classified real/distinct products vs. excluded service photos,
  training/workshop shots, duplicate probe-box renders, and all "ChatGPT
  Image *" AI concept art files.
- `bestsellerProducts` in `src/lib/content.ts` grew 10 → 24 entries: 4
  existing entries got a better replacement photo (welded-specimen-set,
  calibration-step-block-a, magnetic-yoke, tr-probe); 14 new products added
  (IIW Type 1 / V1 / V2 calibration blocks, stainless-clad step block,
  radius reference gauge set, COD wedge block, PM-50 permanent yoke, gauss
  meter, UV-A inspection lamp, PWHT thermocouple wire, miniature TR probe,
  single element probe, probe wedges & membranes, weld pie gauge).
- New photos copied into `public/products/*.png` (kebab-case filenames);
  raw source folder left untouched, nothing from it committed directly.
- Studio-background photos needed transparency to match the existing card
  style — built an edge-aware (Sobel + border flood-fill via
  scipy.ndimage.label) background-removal pipeline in Python/OpenCV to
  handle this batch's radial-vignette backgrounds, since the prior
  corner-flood-fill approach (see memory.md) doesn't handle a gradient bg.
  One image (Pie Gauge, textured leather background) was left on its
  natural background — no clean automatic cutout was achievable.
- `npm run build` passes cleanly (static export, all 10 routes, no
  TypeScript errors); confirmed all 24 image paths referenced in
  `content.ts` exist on disk; confirmed all 24 `/products` page image
  requests return 200 via a live dev-server check.

## 2026-11-12 - Merged upstream/main (millisheth1104)
- Merged 14 upstream commits (corrections register, new pages, legal pages, product images).
- Conflicts: BrochureFloatingButton.tsx (kept lead-capture popup), ProductGrid.tsx (kept upstream enquiry button + deliveryNote; Download Brochure now opens popup via open-brochure-modal event).
- Backup of pre-merge state: branch backup/pre-upstream-merge.
- Cleared stale .next cache; dev server runs on :3000.

## 2026-11-12 - Real product photos (white background) + modal gallery
- 15 client studio photos processed to clean white bg (edge-aware bg mask, flat-field vignette/cast correction, light contrast + sharpen), 1400px JPEG, saved in public/products/*.jpg.
- Originals kept pristine in source-photos/2026-11-12/ (1-15.jpg).
- Mapped: calibration-tubes (closeup main + 6-photo gallery, old collage last), angle-beam-probes (+1), normal-beam-probe (+1), tr-probe, v2-calibration-block, calibration-step-block-a (carbon steel wedge).
- NEW product calibration-step-block-ss (stainless wedges; copy only from engravings).
- Product.gallery?: string[] added; ProductGrid modal shows thumbnails; modal image panel bg-offwhite -> bg-white.
- Verified: tsc + eslint clean; /products 200; all new images in HTML; image optimizer 200.

## 2026-11-12 - Product photos v2 (user feedback: ragged copper tube, cropped look, product altered)
- scripts/whitebg.py v2: colour-rescue mask (soft-focus copper no longer lost), cast-shadow growth (strict default / 'loose' for 9,11,14), near-outline sliver whitening, flat-field only + light denoise/unsharp (CLAHE removed - it blotched metal).
- Framing: whole products centred square at ~78%; close-ups keep full frame or largest square holding the whole visible product - no cropping into product.
- Output 1800px q92, renamed *-hd.jpg (avoids Next image cache). Calibration Tubes main photo -> full-length pair (#12).
- Verified: tsc clean, /products 200, no missing image files, optimizer 200.

## 2026-11-12 - Product photos v3 (user: white patches on products)
- Diagnosed per-stage with WHITEBG_DIAG overlay. Causes: (1) flat-field gain clipped bright steel to 255 = white patch on white page; (2) 2%-wide outline fade whitened steel near edges; (3) bg flood leaked into steel highlights at frame edges (11/13/15); (4) exclusion polygons sliced tube ends (9/12).
- Fixes in scripts/whitebg.py: soft-knee highlight roll-off, ceiling 242 (product never page-white); outline fade limited to 5px; texture barrier in 8% frame band; shadow growth never seeded at frame edge; 'tube' mode = gap closing along tube axis AND across it; close-up frames trimmed 1.2%; WHITEBG_CROP pre-crop (used on 13: x>=0.13).
- Per-image args: 7 & 13 shadow exclusions; 9/12 exclusions re-measured on gridded crops; loose shadows 9,14; tube mode 9,11-15.
- Output renamed *-v3.jpg. Verified visually all 15 + /products 200, optimizer 200, no missing files.
- Exact v3 invocations (python -I scripts/whitebg.py <src> <out> <debug> <exclude|-> <strict|loose> [tube]):
  - 1-6, 8, 10: - strict
  - 7: "0.05,0.62 0.235,0.665 0.27,0.712 0.31,0.742 0.35,0.765 0.35,0.9 0.05,0.9" strict
  - 9: "0.92,0 1,0 1,0.5 0.92,0.5" loose tube
  - 11, 15: - strict tube
  - 12: "0,0.69 0.9,1 0,1|0,0 0.165,0 0.165,0.21 0,0.21|0.993,0 1,0 1,0.922 0.993,0.922|0.965,0.922 1,0.922 1,1 0.965,1" strict tube
  - 13 (final, no crop): WHITEBG_INCLUDE="0,0.157 0.1,0.227 0.2,0.294 0.2,0.50 0.1,0.436 0,0.378" and "0,0.472 0.0805,0.517 0.0805,0.65 0,0.65" strict tube
  - 14: - loose tube
- #13 trade-off removed: full frame restored; WHITEBG_INCLUDE (force-product polygon, measured from gridded crops) keeps the steel tube intact at the frame edge. Output calibration-tubes-closeup-v4.jpg.

## 2026-11-17 - Miniature TR Probe background
- Old mini-tr-probe.png had a checkerboard 'fake transparency' baked into the pixels (tones 254/239) plus a baked soft drop shadow. Cut out with scripts/cutout-mini-tr-probe.py: border flood through bright-neutral pixels, then per-column scan from the bottom to drop the shadow (dark limit 70 for left probe x<600, 128 for right; gap between left connectors clamped at y=561), median-smoothed mask, 1px erode + 0.9px feather, white square canvas, 1400px q92 -> mini-tr-probe-v3.jpg.

## 2026-11-25 - Hostinger deployment prep
- Target: Hostinger Business web hosting (Node.js / Next.js apps). Needs Node server because of `/api/contact` and `/api/catalogue-lead`; no static export.
- `npm run build` passes (Next 16.3.0 Turbopack, 18 routes, 2 dynamic API routes).
- Added `engines.node >=20.9.0` to package.json; added `GOOGLE_SHEET_WEBHOOK_URL` to `.env.example`.
- Found `public/.next/` (108 MB stray build cache, 214 files tracked in git) - would be served publicly. Untracked from git index (`git rm --cached`, not committed), added to `.gitignore`, excluded from zip. Folder still on disk; safe to delete.
- Produced `vardann-tech-hostinger.zip` (63.8 MB, 228 files, forward-slash paths via `tar -a`; .NET `CreateFromDirectory` writes backslashes - don't use). Excludes node_modules, .next, .git, .env.local, source-photos, docx/brochure originals, scripts.
- Wrote `HOSTINGER-DEPLOY.md` (zip/GitHub steps, env vars, domain, post-deploy checks).
- Not done: actual upload/deploy, env vars on Hostinger, domain DNS.

## 2026-11-25 - Hostinger build failure fix
- Hostinger build failed: Turbopack panic 'Failed to write app endpoint /page ... globals.css ... creating new process ... node process exited' (PostCSS child process blocked by host limits; install OK, build died after ~2 min).
- Fix: `build` script -> `next build --webpack`; `experimental.cpus: 1` in next.config.ts. Local build passes (18 routes, webpack, 1 worker). Not yet re-verified on Hostinger.
- Rebuilt `vardann-tech-hostinger.zip` with the fix.

## 2026-11-28 - Fixed all 78 reported vulnerabilities
- Source: 72 of 78 came from the `shadcn` CLI (runtime dependency) pulling hono, @modelcontextprotocol/sdk, undici, systeminformation, proxy-addr, etc. App only used its CSS (`@import "shadcn/tailwind.css"`).
- Fix: copied `node_modules/shadcn/dist/tailwind.css` to `src/app/shadcn-tailwind.css`, import now `./shadcn-tailwind.css`, `npm uninstall shadcn`. components.json left as is.
- `npm audit fix` for the rest (zod, brace-expansion, source-map-js, etc.).
- `next` + `eslint-config-next` 16.3.0 -> 16.4.6 (pinned exact; 16.0.0-16.4.4 had critical RCE advisories).
- Result: `npm audit` = 0 vulnerabilities; `npm run build` (webpack) passes, 18 routes.
- If you re-add shadcn components later, use `npx shadcn@latest add ...` (don't re-add it as a dependency).

## 2026-11-28 - Speed + About hero glow + preloader rules
- About hero right side was empty (screenshot): the WebGL globe renders nothing until Three.js loads, and never if WebGL is blocked. Added a CSS radial-gradient glow plus a static orb (`earth-vector-countries.png`) in `AboutHero.tsx`; the orb fades out once `GlobalGlobe` calls `onReady`. Glow is gradients only (no filter/blur).
- `GlobalGlobe.tsx`: render loop now pauses when offscreen (IntersectionObserver) or tab hidden; pixel ratio cap 2 -> 1.5; sphere segments 64 -> 48 (atmosphere 32); new `onReady` prop.
- Preloader: was held until window `load` + min 900ms (up to 4s) on every page load. Now 250ms flash + 300ms fade.
- Preloader rule (requested): shows on first load of a session (any page) and on hard refresh of Home; hidden on refresh of any other page. Implemented with `sessionStorage` key `vt_preloader_seen`, inline gate script in `layout.tsx` (sets `data-skip-preloader` on `<html>` before paint) and CSS `html[data-skip-preloader] .preloader-root {display:none}`. Constants live in `src/components/layout/preloader-gate.ts` (must stay a non-"use client" file).
- Navbar: removed `backdrop-blur-xl` on the 95%-opaque pill (repaints on every scroll frame, no visible effect).
- Verified locally: first visit shows overlay; refresh on /about hides it; refresh on / shows it. WebGL itself could not be tested (in-app browser has no WebGL), only the fallback orb.
- Pre-existing lint errors not touched: StatsGrid.tsx (setState in effect), BrochureFloatingButton.tsx (handleOpen before declaration), GlobalGlobe.tsx (any/prefer-const).

## 2026-11-28 - Security hardening, Playwright suite, image weight, globe fallback
**Security**
- Added security headers + CSP in `next.config.ts` (CSP default-src 'self', no unsafe-eval in prod, frame-ancestors none, object-src none; nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP, HSTS in prod); `poweredByHeader: false`.
- `src/lib/api-security.ts`: shared rate limiter (per-IP + global ceiling, size-capped map), body-size cap (`readJsonLimited`), control-char stripping, spreadsheet-formula neutraliser.
- `/api/contact`: global rate ceiling (X-Forwarded-For is forgeable), 16KB body cap, CR/LF stripped from name (email subject).
- `/api/catalogue-lead`: REMOVED the GET handler (leaked webhook status/body to anyone); added rate limit, 4KB cap, type/length/phone validation (non-strings used to 500), formula-injection guard for Sheet cells, 10s webhook timeout, no PII in logs.
- `target="_blank"` privacy link in ContactForm got `rel="noopener noreferrer"`.
- Stray `public/.next/` (old build cache) was publicly downloadable locally (`/.next/BUILD_ID` -> 200); deleted from disk (already untracked; in git history of d1125b1).
- No secrets found in tracked files or history; `.env.local` is gitignored and was never committed. `npm audit`: 0 vulnerabilities (incl. Playwright dev dep).
**Tests** (`npm run test:e2e`, Playwright, desktop + mobile, runs the production build on port 3100): 13 routes load clean (no console/CSP errors, 1 h1, no horizontal overflow, alt text, noopener), 308 redirect, 404, security headers, sensitive-file probes, XSS probes, CSP enforcement, API validation/rate-limit/oversize/type-confusion/honeypot, contact + brochure forms, preloader rules, nav, About globe fallback, page-weight budgets. Result: 91 passed, 2 skipped (globe render-loop test needs hardware WebGL).
**Performance**
- Product photos: 41 PNGs (53.8MB) -> WebP (4.5MB), same dimensions; `content.ts` refs updated; PNGs deleted (recoverable from git). `/products` dir 57MB -> 7.7MB.
- Globe texture 4096x2048 -> 2048x1024 palette PNG (`earth-vector-countries-2k.png`, 75KB).
- 7-day cache headers for /products, /services, /earth-*; image optimiser cache TTL 30 days.
- Globe: not started on software-rendered WebGL (SwiftShader/llvmpipe) — shows the glowing orb instead; mounts on idle; adaptive quality; pauses offscreen.
- Lint: fixed active-file errors (ContactForm, FlatWorldMap, SerpentineTimeline, StatsGrid, BrochureFloatingButton, GlobalGlobe). Remaining 7 errors are only in UNUSED files (DottedWorldMap, HalfGlobe, cobe-globe-cdn) - candidates for deletion.
**Test-env lesson:** launching Playwright Chromium with `--use-angle=swiftshader` caused random 15-50s stalls (software GPU startup); plain Chromium is stable. Don't add those flags back.

## 2026-11-28 - Timeline on phones + cache bug that broke menu/links/globe after redeploys
- **My bug:** the asset-cache header rules `/products/:path*` and `/services/:path*` also matched the `/products` and `/services` PAGES (`:path*` matches zero segments), so their HTML was cached for 7 days. After a redeploy that stale HTML references JS chunks that no longer exist -> no hydration -> dead mobile/tablet menu + links, static globe, no markers. Fixed: asset caching now matches by file extension only.
- Next's default for prerendered pages is `Cache-Control: s-maxage=31536000`, which lets Hostinger's CDN keep old HTML for a year after a deploy (same failure). Now all non-`/_next/` routes send `public, max-age=0, must-revalidate`; `/_next/static/*` stays immutable 1 year; `/api/*` is `no-store`. Verified per-URL with curl + e2e tests (`security.spec.ts` "cache rules").
- Timeline (`SerpentineTimeline.tsx`): below 768px the serpentine road squeezed the text (copy overlapped the road and next circle). Phones now get a vertical timeline (`MobileTimeline`: numbered markers on a road line that fills on scroll; year pill, title, subtitle, text left-aligned). Tablet/desktop keep the serpentine road + truck. `getTotalLength()` is wrapped in try/catch because the SVG is display:none on phones.
- Verified locally with real-GPU Chrome (Intel UHD, channel:"chrome"): globe canvas mounts and rotates, 13 country chips visible, tap navigation works on Pixel 7 / iPhone 14 / iPad portrait+landscape. Software-GL (SwiftShader) intentionally shows the static orb.
- Tests: 82 passed, 2 skipped (security, perf, pages, ui specs). New: timeline layout test (no overlap, no overflow on phones; serpentine on md+), cache rules test.
- LIVE SITE: at the time of writing https://obliging-red-tiger-27.hostingersite.com resets every connection (curl: Recv failure: Connection was reset) -> Node app not running on Hostinger. Needs Hostinger runtime logs; cannot be diagnosed from the repo. Not pushed yet.

## 2026-11-28 - Globe static on user's device: root cause + fix
- Root cause: my earlier change refused to start WebGL when the renderer string looked like software (SwiftShader/llvmpipe/Basic Render) and showed the static CSS orb instead. A slow/no-GPU device (which is what made the site feel slow) therefore only ever got a non-rotating picture with no markers.
- Fix (`GlobalGlobe.tsx`): probe the GPU first; software or <=2-core devices get a LIGHT version of the same globe - antialias off, pixel ratio 0.6 (software) / 1 (low-power), 24/32 sphere segments, fewer marker polygons, loop capped ~20fps from the start. `data-globe-mode` + `console.info("[globe] mode ...")` added for diagnosis.
- Measured under SwiftShader (headless): globe appears in ~5s, rotates, 12 markers visible, page 60fps, longest main-thread block 2.1s once (was 13s block / 7fps). Real GPU Chrome: unchanged (rotating, 13 markers). 72 e2e passed incl. globe-loop test.
- If it is STILL static on the user's device: open DevTools console and look for `[globe] mode:`; no line = JS not running (stale cached HTML / chunk 404 - see cache fix above) or WebGL fully disabled.

## 2026-11-29 - Globe works on phones but not PCs: shader compile froze the page
- Cause (PC-only): the globe's graphics programs were compiled synchronously. Windows browsers go through ANGLE -> Direct3D, where compiling `MeshStandardMaterial` + 3 lights is slow; the page froze for many seconds (measured on a real Intel UHD PC: globe visible after 30-54s, one 17-21s main-thread block) and the static orb stayed up meanwhile. Phone GL drivers compile fast, so it "worked" there.
- Fix (`GlobalGlobe.tsx`): (1) `renderer.compileAsync(scene, camera)` (KHR_parallel_shader_compile) before the first frame, 8s safety timer; (2) `onReady` (which fades the orb) now fires after the FIRST rendered frame instead of on canvas append; (3) earth + marker dots use `MeshLambertMaterial` instead of `MeshStandardMaterial` (much smaller shader; looks the same on this line-art globe).
- Measured, real-GPU Chrome with a warm GPU process (like a user's running browser): globe visible ~2s, blocks <=0.2s after the first visit (first visit ~5s with a 1.9s block). Cold GPU-process launches on this memory-starved dev PC still vary a lot (not representative).
- 84 e2e passed (ui, pages, security, perf).
- If a PC STILL shows only the static picture: DevTools console -> `[globe] mode:` line (full/low-power/software) tells GPU + mode; no line = JS not running (stale cached HTML) or WebGL disabled in that browser.

## 2026-11-29 - Localhost globe: crash on unmount + frozen placeholder
- Dev (StrictMode mount/unmount/mount) and any mid-compile navigation threw "Cannot read properties of undefined (reading 'isReady')": `renderer.dispose()` ran while `compileAsync` was still polling. Fix: dispose only after compile settles (`compileSettled`).
- Placeholder orb (shown until first real frame / when WebGL is off) now slowly turns (CSS `orb-spin`, two-copy map strip, compositor only) instead of being a static picture. Markers: `data-glow`, `data-orb`.
- Tests added: placeholder turns without WebGL; leaving /about mid-compile throws no errors. UI spec 30 passed.
- Dev machine is memory-starved (free RAM ~20-90MB of 7.9GB, 3.7GB in memory compression) -> `next dev` first-load compile takes 25-75s and WebGL init is slow; use the production build locally (`npm run build && npm start` on :3000) for realistic checks.

## 2026-11-29 - "Globe not showing on PC": the user's Chrome GPU process had crashed 3x
- User saw only the placeholder (spinning flat map), never the 3D globe, on their PC (localhost + earlier live), while phones worked.
- Diagnosis: the user's Chrome (default profile) GPU process reported `--gpu-recent-crash-count=3`. After repeated GPU-process crashes Chrome turns hardware graphics/WebGL off for the session until a full restart, so the 3D globe cannot start and only the placeholder shows. No driver-reset events in the Windows log. The PC is also out of RAM (free ~20-800MB of 7.9GB, 3.7GB compression), the likely trigger (Intel iGPU shares system RAM).
- Code resilience added: globe now reports `webglcontextlost` (placeholder comes back instead of a blank/black area) and `webglcontextrestored` (globe returns). New e2e test drives lose/restore. Globe+placeholder tests: 10 passed.
- User action: fully quit Chrome (all chrome.exe incl. background) and reopen, close heavy apps/tabs; check chrome://gpu (WebGL must be "Hardware accelerated"); or test in Edge/Firefox.

## 2026-11-29 - REVERTED all my globe changes to the original (user request)
- User wanted the exact original globe (all country pins/tags, arcs, HQ) that worked on Vercel, not my glow layers / placeholder orb / lighter materials / pause logic / 2k texture.
- `GlobalGlobe.tsx` and `AboutHero.tsx` restored byte-for-byte from e72ccd8 (identical to 1582104 / 0cbdb7f, the last upstream versions). Removed my `orb-spin` CSS and `earth-vector-countries-2k.png`. Original texture `/earth-vector-countries.png` is used again.
- Globe tests rewritten for the original (canvas appears with tags, no page errors; leaving page mid-start throws nothing). 84 e2e passed. Verified with real-GPU Chrome: 13 country tags, rotating, no errors.
- Known trade-offs of the original (NOT changed, per request): on slow/Windows PCs the first draw can freeze the page for many seconds (shader compile); if Chrome's GPU process has crashed 3x (this user's Chrome: crashes=3) WebGL is off until Chrome is fully restarted and no 3D globe can show.
- 5 lint errors remain in the original GlobalGlobe.tsx (any / prefer-const); build is unaffected.

## 2026-11-30 - Globe on every device: 3D where it works, identical 2D globe everywhere else
- Root cause on the user's PC: Chrome's GPU process crashed 3x (`gpu-recent-crash-count=3`) so WebGL is off; and in a wedged-GPU state even `canvas.getContext('webgl')` on a blank page hangs the tab (reproduced: >25s). The PC also has ~20-800MB free RAM of 7.9GB.
- New `src/components/sections/GlobeFallback2D.tsx`: same globe drawn on the CPU with a 2D canvas (`willReadFrequently` = software canvas, no GPU channel): world map from the same texture, atmosphere glow, graticule, 13 country pins + tag chips (same styling and de-overlap), route arcs with travelling pulses, slow rotation, drag-to-rotate, hover tooltip (capital / HQ ORIGIN), paused offscreen/hidden tab, 30fps cap.
- New `src/lib/probe-webgl.ts`: probes WebGL in a Web Worker (OffscreenCanvas: context + clear/readPixels + tiny program link). Verified: when the worker's GPU call hangs the main thread still answers in ms. Result "bad" (no WebGL / software renderer / no answer in 4s) -> 2D globe; "ok" -> 3D; "unknown" (no worker/OffscreenCanvas) -> 3D with its own safeguards.
- `GlobalGlobe.tsx` (3D scene/visuals UNCHANGED, still MeshStandard + original texture): added `onFail` (called on: no WebGL, software renderer, WebGL init error, `webglcontextlost`, first 40 frames averaging >90ms, shader compile not finished in 12s), `renderer.compileAsync` before the first frame (non-blocking shader compile, was freezing Windows/D3D PCs), dispose only after compile settles (fixes 'isReady' crash on unmount/StrictMode).
- `AboutHero.tsx`: probing -> 3d | 2d, `onFail` swaps to 2D.
- Verified: headless/software (SwiftShader): 2D globe in ~2s, 12-13 tags, rotates, drags, HQ tooltip, no errors. Installed Chrome with `--disable-gpu` (models user's Chrome): load 1.4s, 2D globe at 2.3s, 12 tags, rotating, no errors. Forced 3D path under SwiftShader with faked GPU name: canvas at 13s, no errors, slow-frame guard handed over to 2D. 7/8 globe e2e tests passed; the 8th (desktop, wedged-GPU) failed at 0ms because the PC had ~29MB free RAM (browser could not launch); same test passed on the mobile project.
- NOT verified: the real hardware 3D path on this PC (its GPU Chrome hangs right now). Full suite not re-run after this change (PC out of memory) - re-run `npm run build && npm run test:e2e` after a reboot.

## 2026-12-05 - Patched Hostinger scanner findings (cross-spawn, flatted, minimatch)
- Findings: cross-spawn 7.0.6 (1 critical + 2 high, Windows command/argument injection), flatted 3.4.4 (2 high + 1 unknown, parse() DoS), minimatch 11.0.9 (low).
- All three are dev-only transitive packages (eslint / typescript-eslint); none ship to the live site.
- Fix: `npm update cross-spawn flatted minimatch` -> cross-spawn 7.1.2, flatted 3.6.1, minimatch 11.0.10 (lockfile only, 9 lines; package.json untouched). `npm audit`: 0 vulnerabilities.
- Verified: tsc clean, lint clean (outside the known unused files), `npm run build` passes, api + security e2e 22 passed.
- Deployed by pushing to origin/main (Hostinger builds from GitHub).

## 2026-12-05 — Remote sync check
- Fetched origin (millisheth1104/vardann-tech). Local `main` = `origin/main` = `5c6d7ea`; 0 ahead / 0 behind. `font/russo-one` also matches its remote. Nothing pulled.

## 2026-12-05 — New logo + VARDANN_Final_Website_Corrections.docx
- Logo: replaced blurry PNGs with sharp crops of the approved logo; white
  high-contrast footer version; real favicon (`src/app/icon.png`).
- Common: "Training & Certification" -> "NDT Training" (cards, service,
  page title/eyebrow, group); safety headings -> "No Compromise on Safety."
- Home/About: new intro and Who We Are copy (no "globally recognized");
  training card copy; timeline heading "Company Journey and Milestones."
- Advanced NDT: ECT/RFT/IRIS labels, IRIS/NFT/LRUT/PECT copy, duplicate
  tube intro removed, Pipeline image -> LRUT/PECT photo, CTA alt text.
- Conventional NDT: HTTG/LPT/Hardness copy, HTTG badge, PWHT moved to
  "Supporting Heat-Treatment Service" group.
- Specialized: hero alt text. Metallography: PMI badge, hero -> microscope
  photo + alt. Training: intro, single course intro, enquiry line.
- Manufacturing: new intro (repeat removed), calibration-blocks photo,
  gallery alt text per operation.
- Products: ECT/RFT/NFT name, copy, spec and tube-probe photo; TR probe,
  transducer cable, unit spacing, metallography camera, PWHT panel copy.
- Not done: brochure PDF subtitle (inside PDF); Specialized hero needs a real
  TPI photo from the client.
- `npm run build` passes; dev-server check of logo and service pages.

## 2026-12-05 - COD wedge product photo re-cut (ragged background)
- Problem: `cod-wedge-block.webp` had torn edges and leftover white/shadow fragments around the two black wedges (the pale grey faces are close to the grey vignetted backdrop, so a colour threshold went ragged).
- Fix: new `scripts/cod-wedge-cutout.py` (OpenCV). Cuts from the pristine original `IMAGES-20260831T183334Z-1-001/IMAGES/COD-Wedges.png`: hand-placed outline per wedge -> GrabCut seeded from the outlines -> clamp to outline (+5px) and force outline interior (-5px) as object -> keep the 2 biggest blobs, fill holes, smooth (sigma 4.5), defringe -> pure white, centred on a 1600x1600 canvas at 80% width. Output `public/products/cod-wedge-block-v2.webp` (36KB; new name busts the image cache); old file removed; `content.ts` points to v2.
- Verified visually (clean white, smooth edges, both wedges whole, no shadow blobs) and on the live products card; products page + weight-budget tests pass.
- Re-run: `python -I scripts/cod-wedge-cutout.py "IMAGES-20260831T183334Z-1-001/IMAGES/COD-Wedges.png" public/products/cod-wedge-block-v2.webp [debug_dir]`.
