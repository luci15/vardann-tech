# Vardann Tech and Engg LLP — Project Memory

## What this is
Marketing website for Vardann Tech and Engg LLP (NDT / inspection / metallography /
precision manufacturing, est. 2019, formerly Advanced NDT Services LLP). Separate
project from the `leisure` speaker-brand repo — unrelated business, same machine.

## Source of truth for copy
`C:\Users\Lenovo\Downloads\Company Brouchure.pdf` (also copied into this folder).
All service/product/vision/mission text in `src/lib/content.ts` is sourced from it.
Category cards without a specific product (Services, Capabilities) still use
inline SVG line-art icons (`src/components/ui/TechIcon.tsx`) — no photos exist
for those. Actual products DO have real photos, see below.

## Product photography
User supplied 10 real product photos in `Untitled design (2)/1.png..10.png`
(project root, pristine originals — never overwritten) — copied into
`public/products/` under descriptive filenames, identified by visual
inspection (no product-name metadata came with them): welded-specimen-set,
ect-rft-probes, calibration-step-block-a/b, magnetic-yoke, tr-probe,
normal-beam-probe, transducer-cable, weld-scanner (has the real Vardann
logo printed on it), cleaning-bulb. Wired into `bestsellerProducts` in
`content.ts` (each entry has an `image` field), rendered via `next/image`
in `BestsellersCarousel.tsx` and `products/page.tsx` inside an
`aspect-square` box with `object-contain p-6` directly on the graphite
card — no light tile/background box behind them (that read as unwanted
"white space" to the user; don't reintroduce one).

**Background removal — two-pass, not a simple threshold.** The originals
are opaque white studio photos. A single border-seeded flood-fill (Pillow
`ImageDraw.floodfill`, seeded from corners/edge-midpoints) only clears
background *connected to the image edge*; it misses large white regions
fully enclosed by the product (e.g. the gap inside the magnetic yoke's
cable loop) or cut off from the seed points by a soft drop-shadow gradient.
The working pipeline is:
1. Border flood-fill (thresh=26) from ~12 seed points around the edges.
2. `scipy.ndimage.label` on the remaining near-white opaque pixels; any
   connected component over ~1200px is background that pass 1 missed —
   clear it too. Components under that size are left alone (label
   backgrounds like weld-scanner's white-backed "VARDANN TECH" text,
   engraved numbers, etc. — real product detail, not background).
3. Feather the alpha channel (~1.4px Gaussian blur) to soften the cut edge.
4. Auto-crop to the content bounding box (+6% padding) for a tight frame.
Re-run this full pipeline from the *pristine originals* if new photos need
processing — don't reprocess the already-cropped `public/products/` files,
data is lost each pass. Verify by compositing onto a dark background AND by
a live cache-busted (`?v=timestamp`) pixel read through the actual dev
server before trusting it fixed — Next.js's `.next/cache/images` (plus the
browser) will happily keep serving stale pre-removal bytes otherwise; clear
`.next/cache/images` after reprocessing.

**Second batch (Sept 2026):** client supplied a labeled 78-file folder
`IMAGES-20260831T183334Z-1-001/IMAGES/` (real photos + some clean CAD-style
renders, both legitimate — the "AI-generated concept art to exclude" rule
only applies to files with "ChatGPT Image" in the filename, which are not
used). Reviewed all 78, classified ~30 as genuine distinct products vs.
excluded ~48 as service/process photos (people, workshops, ships, training
rooms), duplicate probe-box shots, or the "ChatGPT Image *" files. Final
`bestsellerProducts` grew from 10 to 24 entries — 4 existing entries got a
better replacement photo from this batch (`welded-specimen-set`,
`calibration-step-block-a`, `magnetic-yoke`, `tr-probe`), 14 new products
added (IIW Type 1/V1/V2 calibration blocks, clad step block, radius gauge
set, COD wedge block, PM-50 yoke, gauss meter, UV-A lamp, PWHT thermocouple
wire, mini TR probe, single-element probe, probe membranes, weld pie
gauge). Dropped candidates that were confident-real but produced
unfixable background-removal artifacts (`DC Test Block`) or were
near-duplicates of a kept item (ON-OFF yoke vs. carpet-background MPI
yoke photo — kept the removable-background one and dropped the carpet
one; several nearly-identical TR-probe tin-box photos — kept one).
Metallography microscope/polisher photos in the folder were deliberately
excluded from the product grid — real equipment, but not part of the
company's own manufactured product line per the brochure.

**Background removal — Sept 2026 revision.** The two-pass corner-flood-fill
method above only works when the background is genuinely uniform. This
batch's studio photos have a *radial vignette* (background brightness
varies ~80 units corner-to-center), which broke that method entirely —
verified visually by compositing onto a dark background (see below), not
by eyeballing the raw PNG. Replaced with an edge-aware approach for this
batch (`bg_remove2.py`/`bg_remove3.py` pattern, OpenCV + scipy): Sobel
gradient magnitude thresholded into an edge mask, dilated by ~2px, then
`scipy.ndimage.label` flood-fills every non-edge pixel connected to the
image border — vignette gradients have low local gradient so they connect
straight through, while the product's silhouette edge blocks the fill.
A second cleanup pass reclassifies leftover background-colored islands
that got trapped between object edges and stray text/label edges (common
on the calibration-block renders, which have engraved text and leader-line
annotations) by comparing each stray island's mean color against a
locally-blurred background color estimate — this fixed blocky leftover
patches that the pure edge method left on `v2-calibration-block` and
`clad-step-block`. Textured/dark backgrounds (leather-grain surface behind
`Pie Gauge.png`) don't fit either method (no clean edge ring, no uniform
color) — left that one on its natural background rather than force a bad
cutout.
**Verification pitfall confirmed again:** the Read tool's image preview
ignores the alpha channel entirely and always renders raw RGB, so a
correctly-transparent PNG still looks fully opaque when opened directly —
must composite onto a solid color with PIL (`Image.alpha_composite`) and
read *that* file to see whether removal actually worked. Learned this the
hard way after the first batch attempt looked like a total no-op.
Real proof the pipeline works end-to-end: after wiring the new images into
`content.ts`, `read_network_requests` on the live `/products` page during
verification showed all 24 `_next/image` requests returning 200 (checking
network requests directly, since programmatic `scroll_to`/`scroll` calls
in this sandboxed Browser pane reliably produce blank screenshots on this
page's scroll-triggered sections — same root cause as the rAF/scroll-event
suppression noted below, not a regression from this change).

## Cursor image trail
`src/components/ui/CursorImageTrail.tsx` — click-through sticker-trail
overlay (mounted in `Hero.tsx`, scoped to that section). Tracks via a
`window` mousemove listener rather than listening on the overlay itself,
since the overlay must stay `pointer-events-none` for real click-through.
Spawns are gated by cursor travel distance (`spacing` prop), not raw event
count. Uses the 10 product images cycled in order.

There is no more hero orbit ring — `HeroOrbitCarousel.tsx` was built, then
explicitly removed at the user's request ("remove this circle thing").
Don't re-add a circular product-thumbnail ring to the hero without being
asked again.

## Brand system
**Current (as of the third design pass): light theme, blue/navy/gold — from
the actual logo.** History matters here because the palette has flipped
twice; don't resurrect an earlier one without the user asking again:
1. Original build: dark obsidian bg + blue/gold accents.
2. User said that "looks like AI" → replaced with dark monochrome grey,
   no color at all.
3. **Current**: user supplied an exact brand table derived from the logo
   (engineering blue + lion gold + deep navy on a light ground) and asked
   for it literally, with a specific per-element hierarchy. This is now
   a **light** theme, not dark.

Tokens (`src/app/globals.css` `@theme`): `--color-navy: #283848` (headings,
navbar/footer bg, primary body text default), `--color-vblue: #0057A4`
(primary buttons/links/borders — **updated from #0050A0** in the 16-commit
multi-session merge; grep `globals.css` before trusting any hex quoted here
for vblue, it has moved once already), `--color-vblue-hover: #004583`
(primary button hover — darker), `--color-vblue-bright: #0057A4` (other
hover/highlight accents), `--color-gold: #F8C028` (sparing accent only
— eyebrows, active nav state, numbers; client was explicit: keep it to
~5-10% of the interface, don't overuse), `--color-offwhite: #F8F8F8` (main
section bg), `--color-lightblue: #E0F0F8` (alternating section bg + hover
tints), `--color-body: #4A5560` (body copy), `--color-steel: #7A8A9A`
(tertiary/spec text). `--foreground` defaults to navy now (not white) —
`text-foreground` on a light section is correct; don't assume it's light
text like in the old dark-theme code.

Layout convention: Navbar and Footer are **solid navy with white text**
regardless of the rest of the page being light (`bg-navy`, explicit
`text-white`/`text-white/60` in `Logo.tsx`/`Navbar.tsx`/`Footer.tsx` — they
don't rely on the global `text-foreground` default since that's navy-on-light
now, wrong for a navy bg). General sections alternate `bg-offwhite`/
`bg-lightblue` for rhythm; cards are always `bg-white`. Primary buttons:
`bg-vblue text-white hover:bg-vblue-hover`. Secondary buttons: `bg-white
border-vblue text-vblue hover:bg-lightblue`. The CTA banner
(`CtaSection.tsx`) uses the client's suggested premium gradient
`linear-gradient(135deg,#283848,#0050A0)` with white text and an
inverted white/blue button.
- Fonts: Manrope (body/heading), IBM Plex Mono (eyebrow/technical labels) — unchanged across all three palette passes.
- No light/dark toggle — `layout.tsx` no longer forces a `dark` class (removed when the theme went light); `color-scheme: light` in globals.css.
- Logo is a text lockup (`src/components/layout/Logo.tsx`) — no source logo SVG was supplied, only a raster mark inside the brochure PDF.

## Services section — scroll-driven list + content pane
This went through two designs before landing. (1) User rejected a pill-nav
+ card-grid layout as not premium enough and specced an editorial
scroll-jacked stacked-card deck. (2) That deck had two real bugs on first
look — the active card's number was clipped by the sticky navbar, and the
per-service SVG pattern rendered as a dominant graph-paper texture instead
of a subtle accent — so the user rejected it too and pointed at a
step-list-plus-content-pane reference. **Current** design:
`src/components/sections/ServiceDeck.tsx` (rendered by the one-line
`Services.tsx`) + `src/components/ui/ServicePattern.tsx` (six small 120x120
corner motifs, one per service, ~30% opacity accent — not a full-bleed
texture). Layout is two columns: left is a static list of all 6 services
(always visible, active row gets a white pill + gold dot), right is a
single navy content pane that crossfades per active service. The section
is `420vh` (`6 × 70vh`) tall with a `sticky top-20 h-[calc(100vh-5rem)]`
inner stage — deliberately offset from `top-0` so it pins *below* the
sticky navbar instead of underneath it (that offset is the fix for bug #1
above; don't change it back to `top-0`/`h-screen` without re-checking for
navbar overlap). Scroll position is the source of truth for which service
is active; click optimistically updates state then smooth-scrolls to that
service's band. Don't revert this to a grid, pills, or a stacked-card deck
without being asked again — both of those were explicitly rejected.

**Debugging notes for this environment (both from building this section):**
- Don't gate a scroll/resize handler behind a `requestAnimationFrame`
  "ticking" ref-lock. In this sandboxed session's backgrounded browser
  pane, rAF is suppressed almost entirely — the first scroll event sets the
  lock and its rAF callback may never fire to release it, permanently
  freezing the handler after one tick. Call cheap update logic directly
  from the event instead; a `prev === next` check in `setState` already
  bails out redundant re-renders.
- Don't use Framer Motion's `<AnimatePresence mode="wait">` for content
  that must update reliably (like this pane) — it defers mounting the new
  child until the old child's exit-animation *completion callback* fires,
  which is itself rAF-scheduled. Same suppression as above froze the deck
  on the first card forever, even though the React state updated correctly
  underneath. Use the default mode (`initial={false}`, no `mode` prop) so
  the new child mounts immediately on key change and simply paints over
  the old one — correct regardless of whether the exit animation ever
  completes. This isn't just a sandbox workaround: a genuinely backgrounded
  real tab throttles rAF too, just less severely, so `mode="wait"` was a
  real latent fragility, not only a test artifact.
- `window.scrollTo()` in this harness does not dispatch a native `scroll`
  event at all (confirmed: a bare listener saw zero calls despite
  `window.scrollY` updating). To test scroll-driven UI here, dispatch
  `window.dispatchEvent(new Event('scroll'))` manually right after
  `scrollTo()`, or use the `computer` tool's real scroll action instead of JS.
- When DOM-querying to verify a fix, prefer checking plain DOM properties
  (`.textContent`, `.className`) over `getComputedStyle()` — computed style
  (and CSS transitions specifically) can read back stale/frozen values in
  this backgrounded pane even when the underlying React state and rendered
  className are already correct. Confirmed via a direct `useEffect` that
  mirrored state onto `window` — state was right while `getComputedStyle`
  based checks kept reporting the old value.

## Global Presence / globe
`src/components/sections/GlobalPresence.tsx` + `src/components/ui/cobe-globe-cdn.tsx`.
Just the globe — no region legend, no marker/city text labels, centered as
the sole visual focus (`max-w-xl`, centered). Styled in cobe's **dark**
mode (`dark: 1`, navy `baseColor` [0.157,0.219,0.282], blue `glowColor`) —
flipped from light-mode back to dark when the site palette itself went
light, for contrast against the now-light section background (a light globe
on a light page had no contrast). If the page bg ever goes dark again,
flip the globe back to light mode. It auto-rotates continuously AND picks
up extra rotation from page scroll (a passive `scroll` listener accumulates
into a ref added to `phi` every frame) on top of drag-to-spin. Now `max-w-md`
(~448px, up from 280px) per the user's "globe should be a little big" ask —
re-check it still fits the section's `min-h-[calc(100vh-5rem)]` one-screen
constraint if resized again.

**Markers/arcs are a custom 2D overlay, not cobe's native `markers`/`arcs`
option** — see `project()` in `cobe-globe-cdn.tsx`. cobe@2.0.1's own
marker/arc instancing silently fails to draw anything (no crash, no full
canvas break like earlier — the base sphere still renders — but zero gold
pixels found across a full-canvas scan with valid marker data reaching
`createGlobe`, confirmed via `gl.readPixels`) on the ANGLE/Direct3D11 GL
backend, the default Chrome-on-Windows backend, so re-test before trusting
cobe's native path again. The overlay instead projects each marker's
lat/lon onto the sphere using the *same* `phi`/`theta` the animation loop
already computes (standard spherical-to-screen projection with front/back
culling), then positions absolutely-positioned `<span>` dots and SVG
`<path>` arcs to match — updated imperatively via refs inside the existing
`animate()` rAF loop, not through React state (avoids a 60fps re-render).
The flowing-dash motion on the arcs (`arc-flow` keyframe in `globals.css`)
is deliberately plain CSS `stroke-dashoffset` animation, not JS-driven —
runs on the browser's own animation timeline so it keeps moving smoothly
regardless of rAF health. Region data (India hub + 3 spokes) lives inline
in `GlobalPresence.tsx`, not `content.ts`.

Alignment of the overlay against cobe's own dot-map texture could not be
pixel-verified in this session (no working screenshot tool this session) —
only checked that projected coordinates land within canvas bounds and
cluster sensibly (India/Middle East/Africa/Asia-Pacific projecting close
together, front/back culling consistent between markers and their arcs).
If a user reports the dots looking off-globe or misplaced relative to the
actual landmass, that's the first thing to re-verify with a real screenshot.

### Known library issue — cobe markers/arcs
`cobe@2.0.1` (latest on npm) doesn't draw its own `markers`/`arcs` option
correctly on the ANGLE/Direct3D11 GL backend (see above) — that's why the
custom overlay exists. Re-test cobe's native path if a newer version ships.

Also: this cobe version's `createGlobe` does **not** support an `onRender`
callback (despite the npm README showing one) — grepped `dist/index.esm.js`,
no match. Must drive animation via `globe.update({phi, theta})` inside your own
`requestAnimationFrame` loop.

### CSS overflow-x/overflow-y coupling
Setting only `overflow-x: auto` on an element forces the browser to also
compute `overflow-y` as `auto` (CSS Overflow Module — one axis can't stay
`visible` while the other scrolls). Bit us in `BestsellersCarousel.tsx`:
the horizontally-scrolling track was silently clipping each card's
`hover:-translate-y-1 hover:shadow-xl`. Fix pattern: pad the scroll track
itself, and if a card needs a decorative element that must NOT be clipped
(e.g. a highlight-blob glow), put that element in a non-clipping outer
wrapper around the actual `overflow-hidden` visual card, not inside it.

### Don't add "definition" chrome speculatively
Added a soft box-shadow ring behind the light-mode globe on the theory
that a light globe needs an edge cue against a light page — user flagged
it immediately as an unwanted extra circle. Lesson: a light sphere with
its own shadow/glow is usually enough definition on its own; don't add
a second concentric shape "just in case" without checking a render first.

## Git
Remote `origin` → `https://github.com/millisheth1104/vardann-tech.git`, branch
`main`. Commits land there directly (no PR flow observed so far). Local repo
can drift behind origin from other sessions/collaborators pushing in parallel
(seen a 16-commit gap once) — always `git pull` (or check `git status` for
"behind") before pushing, not just before a destructive op.

## Dev server / environment notes
**Correction (confirmed by the user's own screenshot: Edge on their real
desktop gets `ERR_CONNECTION_REFUSED` on localhost while the sandbox's
server was "running" fine):** the Bash/PowerShell tool and the Browser-pane
preview (`preview_start`) run inside Claude's own sandboxed tool environment,
NOT on the user's physical Windows PC, even though `pwd` shows the same
`C:\Users\Lenovo\...` path. `http://localhost:3010` is only reachable from
inside that sandbox (the `preview_start`/Browser-pane tools) — it is never
reachable from the user's own browser. To preview on their actual machine,
the user must run `npm install` (if needed) and `npm run dev` themselves, in
their own terminal, then open the port their own `next dev` prints (default
3000, or whatever `.claude/launch.json`'s `dev` config/their local port-in-use
resolves to — don't assume it'll be 3010 for them, that's this sandbox's
`launch.json`-configured port). Never claim a `localhost` link will work in
the user's own browser.

After the big multi-session merge (16 commits, see below), `npm run dev`
failed with `Module not found: Can't resolve 'three'` — `three` was listed in
`package.json`/`package-lock.json` (used by the new `DottedWorldMap.tsx`
globe/map components) but `node_modules` hadn't actually been updated on this
machine since that dependency was added. Fixed with a plain `npm install`
(added 8 packages). If a future pull adds/bumps a dependency, run `npm install`
before assuming a "module not found" build error is a code bug.

## Recent visual fixes (Products/bestsellers section)
- `src/components/sections/Products.tsx` had a section-local radial-gradient
  overlay (`radial-gradient(ellipse ... at 85% 10% ...)`) that broke the
  page's single continuous background gradient, showing up as a visible
  lighter band/seam across the top of the section. Removed it — don't
  re-add a section-specific gradient patch here; the continuous background
  wrapper already handles this section.
- `src/components/sections/BestsellersCarousel.tsx` product cards: removed
  the **resting** `shadow-sm` (was creating an unwanted shadow band under the
  cards at rest) but kept `hover:shadow-xl` — user explicitly wants shadow
  on hover only, not at rest. Don't remove the hover shadow too.

## Structure
- `src/lib/content.ts` — all copy/data (services, products, capabilities).
- `src/components/sections/*` — one file per homepage section.
- `src/components/ui/*` — shadcn primitives + TechIcon + SectionHeading/PageHeader +
  GlobeCdn + CursorImageTrail.
- Pages: `/`, `/about`, `/services`, `/products`, `/contact` — all verified render
  correctly and `npm run build` passes cleanly (static export, 6 routes).

## Client correction list (Correction.docx) — applied 2026-09-10

The client sent a 14-section correction document. All of it is applied
**except §12 (contact details) and §13 (contact form)** — the user said
verbatim: *"please just dont do anything for contact page"*. Those two
sections are still outstanding and are the client's, not ours, to unblock.

Decisions the user made when asked:
- New service page name: **"Metallography and Material Analysis"** (not
  "Metallography & Material Analysis").
- Methods that appear in two disciplines (PMI / OES / ISM / PWHT) are
  **cross-listed on both** pages — the duplication is deliberate.
- Abbreviations: **MPT** and **LPT** (not MT / PT).

Service count went 5 → 6. Slugs, `serviceMeta.id`, `capabilities.id` and the
route directory names are now all the same string, so nav/footer/mega-menu/
gallery/deck all derive their hrefs as `/services/${id}`. The hand-maintained
`SERVICE_HREFS` table in `ServiceDeck.tsx` is gone — it had drifted and was
pointing two different cards at the same page. Don't reintroduce it.

`/services/destructive-testing` → `/services/metallography-material-analysis`
is a permanent redirect in `next.config.ts`.

### Claims that were deliberately weakened — do not "restore" them
The client explicitly asked for these because they can't be substantiated:
- RFT no longer claims "wall thinning up to 12 mm" (not verified for a
  specific probe/equipment range).
- Training is "aligned with applicable ASNT recommended practices" with
  **in-house** certification — not "certified as per ASNT standards".
- No NABL/NPL claim anywhere as a *manufacturing* standard. Products are
  "manufactured in accordance with applicable ASME, ASTM, ISO or
  customer-specified requirements, with calibration and dimensional
  traceability available where applicable".
- "Global Presence" → **"Global Supply Footprint"**: the company has no
  office in the 14 listed countries, it has *supplied* them.

### Product images
`IMAGES-20260831T183334Z-1-001/IMAGES/` is the client's own product
photography. Use it as the source for any new product card — do not download
stock images from the web for this commercial site, and do not upscale the
photos containing real employees (tried aura-sr and esrgan; both mangled a
face). Product count went 24 → 39 to cover the §9 required categories.

Products now deep-link: homepage bestseller cards point at
`/products#<product-id>`, and `ProductGrid` opens that product's modal from
the hash. Each modal has a per-product `mailto:` enquiry link built from
`company.email`.

## Contact page (2026-09-11)

§12 and §13 are now done — the earlier "dont do anything for contact page"
instruction was lifted when the user said "make a contact page".

Contact details live in `contactDetails` in `content.ts`, not hardcoded in
the page. Phone hrefs are E.164 (`tel:+919664050993`) while `display` keeps
the brochure's spacing — keep both fields if you add a number.

`POST /api/contact` sends via **Resend over plain `fetch`** — deliberately no
SDK dependency. It needs `RESEND_API_KEY` plus `CONTACT_FROM_EMAIL` on a
domain verified with Resend. **Without the key the route returns 503 on
purpose** and the form shows a prefilled `mailto:` — don't "fix" that by
making it fake a success. Recipients are info@ and admin@vardanntech.com.

Spam protection is three layers: an off-screen honeypot named `website`, a
2.5s minimum fill time (`renderedAt` from the client), and a 5-per-10-minute
per-IP throttle. The honeypot and fill-time checks return **200** so a bot
learns nothing — that's intentional, not a bug.

Privacy Policy: was open here; now done (see "Website Corrections" below).

## Product image sources (2026-09-11)

Two sources, both the client's own — never stock photography:
1. `IMAGES-20260831T183334Z-1-001/IMAGES/` — supplied photo set.
2. `FINAL-COMPANY CATALOUGE.docx` → `word/media/image*.png`. Extract with
   zipfile; the inline ones can be mapped to captions by walking
   `word/document.xml` for `<w:t>` runs and `r:embed` attributes in order.
   Many are floating/anchored and won't appear in that walk — images 28-50
   are the ultrasonic test blocks, 5-16 the tubes/probes/wedges.

**Always view an image before wiring it.** Filenames lie: `ect-rft-probes.png`
was a photo of AWS *angle beam* probes, and shipped under the wrong product
name until it was actually looked at. The catalogue images have engraved
block names ("V1/5 (A2) Test Block", "DSC TEST BLOCK") which is the reliable
way to identify them.

Block standards (ISO 2400, BS 2704, ASTM E164, AWS 6.16.1B etc.) come from
the catalogue's own "Block Type / Standard / Material Option" spec lines —
don't invent standards for a block.

Note: V2 **is** the IIW Type 2 block (BS 2704 A4 / ISO 7963), sold under
both names. The user asked for them as two separate products, so there are
two cards — `v2-calibration-block` and `iiw-type2-block` — carrying two
different photographs of the same object. **That is deliberate, not an
accidental duplicate**; don't merge them.


## Typography (2026-09-11)

**DM Serif Display** (headings) / **Lato** (sub-headings, eyebrow labels) /
**Poppins** (body), mapped to `--font-display` / `--font-heading` /
`--font-sans`. Replaced Russo One after a five-way proof
(https://claude.ai/code/artifact/e25630f0-8e78-4797-bffa-c62e1a92e525 —
Instrument Serif, DM Serif Display, Libre Bodoni, Italiana, Cormorant
Infant, set on real Vardann headings).

**Why this face won:** every heading is two-tone, with the accent word
italic in engineering blue (`Company <em>Profile.</em>`). A face with no
drawn italic makes that a browser-synthesized slant on every page — which
is what Russo One was doing, and why Italiana was ruled out.

Two things about `.font-display` in globals.css:
- It pins `font-weight: 400` because the face has one weight, so
  `font-bold` would be synthesized. It is **deliberately unlayered** so it
  beats the `tracking-*` / `font-bold` utilities.
- It must **never set `font-style`** — that would kill the accent italic.

Tracking is `-0.012em` (was `-0.005em` for Russo One) to tighten this
face's wider sidebearings at heading sizes.

The logo is a PNG, so the wordmark doesn't follow the display face.


## Vercel (2026-09-11)

Project is **milli2/vardann-tech**, connected to the GitHub repo, so every
push to `main` auto-deploys to production. No `.vercel` dir locally and the
CLI is **logged out** — `vercel login` is needed before any CLI deploy.

- Production, public: **https://vardann-tech.vercel.app**
- Branch previews get `vardann-tech-git-<branch>-milli2.vercel.app`

**Preview deployments are behind Vercel Authentication.** A preview URL
302s to `vercel.com/sso-api`, so it is NOT shareable with a client until
Deployment Protection is turned off for Preview (or a protection-bypass
secret is used). Production is unprotected. Check this before promising
anyone a preview link — `curl -I` the URL and look for the 302; following
redirects with `curl -L` returns 200 from the *login page* and hides the
problem.

Branch `font/russo-one` exists only to show the client the old display face
side by side with production. It reverts the font swap and nothing else.
**Do not merge it** — delete it once the face is settled.


## Website Corrections.docx (2026-09-30)

A second client document: 15 numbered fixes plus an "Approved About Us
Replacement". Done, with these outcomes worth remembering:

- **Leadership / "Know the Owners" is gone** — section, `OwnersSection.tsx`,
  and the `owners` / `Owner` placeholder data all deleted. Replaced by
  `AboutVardann.tsx` fed from `aboutVardann` in `content.ts` (approved copy,
  verbatim). The older "Who We Are" band above still says overlapping things
  (2019, formerly ADVANCED NDT, regions served); left in place, flagged.
- **Brochure is now a plain link** (`company.brochureHref`, opens in a new
  tab). The old lead-capture modal + 2-minute auto-popup were deleted — the
  modal validated name/email/phone and then **discarded them** (nothing was
  ever sent), and scripted `a.click()` downloads are what mobile browsers
  block. To ship a newer PDF, replace `/public/vardann-tech-brochure.pdf`.
- **The brochure PDF itself still contains the claims the client had us
  remove from the site**: NABL/NPL (pp. 2, 7), "3-6" days (p. 2), "as per
  ASNT" (p. 10). Linking it publishes them. Needs a corrected PDF from the
  client — we can't edit it.
- **Privacy Policy + Terms & Conditions** exist at `/privacy-policy` and
  `/terms-and-conditions`, copy in `src/lib/legal.ts`. **Drafted by us, not
  supplied by the client or a lawyer**, written to match what the site
  really does (contact form -> email, hosting provider, no analytics, no
  cookies). If an analytics tool, CRM or newsletter is ever added, the
  policy must change with it. Governing law/jurisdiction (India, Mumbai
  courts) is our assumption from the HQ address.
- **Delivery claims**: the "3-6 days" line is gone everywhere (angle beam
  probes, weld scanner, calibration tubes, products subtitle, manufacturing
  page), not just the three places the doc named — same unverified claim.
  The long text lives in `Product.deliveryNote` (modal only); the carousel
  clamps `spec` and would otherwise cut the sentence mid-way. Carousel
  spec clamp is now 3 lines / `min-h-[3.3rem]` on every card.
- **Contact form email delivery is NOT live.** Production has zero
  environment variables, so `/api/contact` returns 503 and the form shows
  the mailto fallback. Needs `RESEND_API_KEY` + `CONTACT_FROM_EMAIL` on a
  Resend-verified domain. Never been tested end to end.

## Git remotes / merge notes (2026-11-12)
- origin = luci15/vardann-tech (own fork); upstream = millisheth1104/vardann-tech (teammate, source of corrections).
- Decision: lead-capture brochure popup (Google Sheets via /api/catalogue-lead) is KEPT over upstream's plain-link button. Re-apply it when merging future upstream changes to BrochureFloatingButton.tsx / ProductGrid.tsx.
- Upstream renamed services/destructive-testing -> metallography-material-analysis; clear .next if tsc shows validator errors.

## Product photos - white-background pipeline (2026-11-12)
- Site product cards/modal/hero fan are bg-white, so new real photos are shipped as JPEG on pure white (not transparent PNG). Script: edge mask (max Sobel over Lab) -> border-connected non-edge = bg; fill holes + give back bg-coloured islands; divide by inpainted bg illumination (removes vignette + colour cast); feather alpha 1.1px; square canvas unless product runs off-frame (then crop flush).
- Per-image fixes needed: exclusion polygons for props (photo 12: black mat bottom-left + glass top-left; photo 9: bowl at right edge), crop for ragged tube end (photo 14). Always check by compositing onto navy.
- Product.gallery (optional) = extra photos as modal thumbnails. Originals: source-photos/2026-11-12/.
- calibration-step-block-b and iiw-type2-block still use renders (no matching real photo yet).
- Pipeline script saved at scripts/whitebg.py (args: in out debug [edge_scale] [crop x0,y0,x1,y1 or -] [exclude polys]).
- v2 (same day): user rejected v1 for ragged copper tube + cropped framing + altered product look. Rules now: never CLAHE/local-contrast on product (blotches metal); keep shadows out via shadow-growth (strict default, 'loose' only for copper tube shots 9/11/14 - loose eats smooth steel on 7/13/15); never crop into product; prefer full-product photo as card image, close-ups go to gallery. Files are *-hd.jpg. Low RAM machine (~0.7 GB free) - script works at 2000px and frees arrays.
- v3 (same day, user: 'white patches on product'): never let product reach 255 (knee 195, ceiling 242); outline fade max 5px; use WHITEBG_DIAG=<path> to see what each stage removed (red island, orange shadow, cyan fade, magenta clipped). Per-image invocations are recorded in BUILD_LOG.md; files now *-v3.jpg. Machine RAM is very low - run photos one at a time and retry on MemoryError.
- WHITEBG_INCLUDE=<polys> forces product where a highlight equals the backdrop (used on #13 instead of cropping). Prefer this over cropping - user rejects trade-offs.
- Source images can contain a baked-in checkerboard (not real alpha): PIL shows mode RGB, alpha 255. Detect by sampling corner pixel values (two tones). mini-tr-probe is a one-off script.

## Hosting / deployment (Hostinger)
- Host: Hostinger Business web hosting with Node.js (Next.js) apps. See `HOSTINGER-DEPLOY.md`.
- Deploy settings: Next.js preset, Node 22, `npm install` / `npm run build` / `npm run start`.
- Env vars set in hPanel only: `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `GOOGLE_SHEET_WEBHOOK_URL`. `.env.local` never goes in the zip.
- Regenerate upload zip: stage source (exclude node_modules, .next, .git, .env.local, public/.next, source-photos, originals) then `tar.exe -a -c -f vardann-tech-hostinger.zip -C <stage> <top-level names>`. Never use PowerShell `Compress-Archive`/.NET `CreateFromDirectory` (backslash paths break on Linux).
- `public/.next/` is a stray build cache - keep it out of git/zip.
- Hostinger build must use webpack: Turbopack panics there (PostCSS process spawn fails). `package.json` build = `next build --webpack`, `next.config.ts` experimental.cpus = 1. If webpack build is OOM-killed, next step is building locally / VPS.
- Security: no `shadcn` npm dependency (its CLI deps caused ~72 audit findings); its CSS is vendored in `src/app/shadcn-tailwind.css`. `next` pinned at 16.4.6 (16.0-16.4.4 critical). Keep `npm audit` at 0.
- Preloader: first load per session on any page + hard refresh of Home only (sessionStorage `vt_preloader_seen`, gate script in layout.tsx, constants in preloader-gate.ts - keep non-client). Don't re-add waiting on window `load`.
- About hero globe: CSS glow + static orb fallback under WebGL `GlobalGlobe`; globe loop pauses offscreen. Built-in browser has no WebGL, test the real globe in Chrome.

## Security / testing (2026-11-28)
- Run `npm run build && npm run test:e2e` before pushing (Playwright on production build, port 3100). Expect 91 pass / 2 skip. Don't launch Chromium with swiftshader flags (flaky stalls).
- Headers/CSP live in next.config.ts; API helpers in src/lib/api-security.ts. `/api/catalogue-lead` has no GET on purpose.
- Product photos are WebP (`public/products/*.webp`); add new photos as WebP/JPEG <=1536px (<300KB). Page-weight budgets in e2e/perf.spec.ts.
- Globe NEVER refuses software WebGL anymore: software/low-core devices get a light mode (0.6 pixel ratio, no AA, fewer polygons, ~20fps, Lambert-free but cheaper) - the user's device was being shown only the static orb. `data-globe-mode` on the mount div = full | low-power | software. Unused files with lint errors: DottedWorldMap, HalfGlobe, cobe-globe-cdn(+textureGenerator).
- Cache rules (next.config.ts): NEVER use `/dir/:path*` header sources for assets - they also match the pages at `/dir`. Pages = max-age=0 must-revalidate (CDN-safe), /_next/static immutable, assets by file extension, /api no-store. Tested in e2e/security.spec.ts.
- Timeline: phones (<768px) use MobileTimeline list; md+ uses serpentine SVG. The globe needs real GPU to verify: use Playwright `chromium.launch({ channel: "chrome" })`.
- Globe perf rule: compile shaders with `renderer.compileAsync` and keep materials Lambert (not Standard/PBR) - Windows/D3D shader compile blocks the main thread for seconds. Fire onReady only after first rendered frame.
- Never dispose a three.js renderer while compileAsync is pending (StrictMode/unmount throws 'isReady'). Placeholder orb spins via .orb-strip CSS. This PC is often out of RAM: serve prod build locally, not `next dev`.
- USER RULE: do NOT change the About-page globe (GlobalGlobe.tsx / AboutHero.tsx) visuals or behaviour without being explicitly asked. They are restored byte-for-byte from e72ccd8; the user wants the original with all country pins. Any perf idea must be offered first.
- Globe architecture (2026-11-30): AboutHero probes WebGL in a worker (src/lib/probe-webgl.ts) -> 3D GlobalGlobe (visuals untouched) or GlobeFallback2D (CPU canvas, same look). GlobalGlobe.onFail hands over on software GL/context loss/slow frames/compile >12s. Keep 2D canvases `willReadFrequently`. The user's PC: Chrome GPU crashed 3x, RAM exhausted - needs a reboot; re-run full e2e after reboot.

- **Logo files (2026-12-05)**: `public/logo-color.png` (navbar, light bg)
  and `public/logo-footer.png` (navy bg: footer + preloader; V mark and
  lettering recoloured white, gold lion untouched), both 1057x254 cropped
  from the client's approved 1563px logo. Renamed from logo-light/logo.png
  to bust the Next image cache. Favicon is now `src/app/icon.png` (the V
  + lion mark); the default Next `favicon.ico` was removed.
- **Brochure subtitle** ("VARDANN TECH AND ENGG LLP Capabilities Overview")
  lives inside the PDF, not the code; it needs a re-exported PDF.
- **Photos still pending from the client**: third-party/vendor inspection
  (Specialized hero), and real photos to replace the stand-ins built from
  existing assets: ECT tube probes (cropped from
  product-calibration-tubes-probes.jpg), calibration blocks composite
  (`services/calibration-blocks.jpg`), PWHT group (`services/group-pwht.jpg`).
- Product cut-outs: do them from the pristine originals in IMAGES-20260831T183334Z-1-001/IMAGES (never re-process the shipped webp). COD wedge pair uses scripts/cod-wedge-cutout.py (hand outline + GrabCut). Output white bg, ~80% width, WebP; use a new filename (-v2) so the Next image cache refreshes.
