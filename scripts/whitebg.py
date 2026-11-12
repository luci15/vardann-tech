"""Clean-white-background pipeline for Vardann studio product photos (v2).

usage:
  python -I scripts/whitebg.py <in.jpg> <out.jpg> <debug.jpg> [exclude|-] [loose]

  exclude: optional forced-background polygons in normalised coords,
           "x,y x,y x,y|x,y ..." (props / clutter in the shot); "-" = none.
  loose:   stronger cast-shadow removal (copper tubes); default is strict,
           which protects smooth bright steel surfaces.

Steps
1. Mask (computed at 1600px): edge-flood background (non-edge pixels
   connected to the border) + colour rescue (copper/brass parts that are out
   of focus have soft edges, so the flood leaks into them; their chroma
   differs clearly from the grey-blue sweep) + hole fill + clean-up.
2. Illumination: background-only normalised convolution -> divide the photo
   by it (flat-field). Removes the vignette and the blue/grey cast from both
   background and product.
3. Enhance at 2400px: light denoise, gentle CLAHE on L (engravings), unsharp.
4. Composite onto pure white with a 1.5px feathered matte.
5. Framing: product fully inside the photo -> centred on a square canvas at
   ~78% of the side. Product running off the photo (close-up) -> the full
   original frame is kept, never cropped further.
"""
import sys
import numpy as np
import cv2
from scipy import ndimage as ndi

src, dst, dbg = sys.argv[1], sys.argv[2], sys.argv[3]
excl = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] != "-" else ""
# "loose" shadow removal for shots with heavy cast shadows next to coloured
# (copper/brass) parts; "strict" (default) protects smooth bright steel.
loose = len(sys.argv) > 5 and sys.argv[5] == "loose"
# "tube": straight-tube shots. Gaps in the matte are closed along the tube
# axis only (frame edge counts as product), which repairs highlight notches
# without ever bridging the background beside/between the tubes.
tube = len(sys.argv) > 6 and sys.argv[6] == "tube"

full = cv2.imread(src, cv2.IMREAD_COLOR)  # applies EXIF orientation
H0, W0 = full.shape[:2]
import os
if os.environ.get("WHITEBG_CROP"):  # optional pre-crop "x0,y0,x1,y1" (0-1)
    cx0, cy0, cx1, cy1 = map(float, os.environ["WHITEBG_CROP"].split(","))
    full = full[int(cy0 * H0):int(cy1 * H0), int(cx0 * W0):int(cx1 * W0)]
    H0, W0 = full.shape[:2]
k = 2000 / max(H0, W0)
big = cv2.resize(full, (round(W0 * k), round(H0 * k)), interpolation=cv2.INTER_AREA)
H, W = big.shape[:2]
ks = 1600 / max(H, W)
img = cv2.resize(big, (round(W * ks), round(H * ks)), interpolation=cv2.INTER_AREA)
h, w = img.shape[:2]
f = img.astype(np.float32)

# ---------------------------------------------------------------- 1. mask
lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
grad = np.zeros((h, w), np.float32)
for c, wt in zip(range(3), (1.0, 2.0, 2.0)):
    ch = cv2.GaussianBlur(lab[:, :, c], (0, 0), 1.6)
    grad = np.maximum(grad, wt * np.hypot(cv2.Sobel(ch, cv2.CV_32F, 1, 0),
                                          cv2.Sobel(ch, cv2.CV_32F, 0, 1)))
thr = max(10.0, 5.0 * float(np.median(grad)))
edge = ndi.binary_dilation(grad > thr, iterations=2)
# near the frame edge, steel highlights can match the backdrop's brightness
# and colour exactly, so the flood leaked in through them. The backdrop is
# smooth; brushed metal is not - use texture as an extra barrier there.
L0 = lab[:, :, 0]
m0 = cv2.blur(L0, (5, 5))
tex = np.sqrt(np.maximum(cv2.blur(L0 * L0, (5, 5)) - m0 * m0, 0))
band = np.zeros((h, w), bool)
bw = int(0.08 * max(h, w))
band[:bw, :] = band[-bw:, :] = True
band[:, :bw] = band[:, -bw:] = True
edge |= ndi.binary_dilation(band & (tex > 2.2), iterations=1)
del L0, m0, tex, band
lbl, _ = ndi.label(~edge)
border = np.unique(np.concatenate([lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]]))
bg = np.isin(lbl, border[border > 0])

forced = np.zeros((h, w), bool)
if excl:
    m = np.zeros((h, w), np.uint8)
    for poly in excl.split("|"):
        pts = np.array([[float(a) * w, float(b) * h] for a, b in
                        (p.split(",") for p in poly.split())], np.int32)
        cv2.fillPoly(m, [pts], 1)
    forced = m.astype(bool)
bg |= forced

# colour rescue: chroma far from the sweep's own chroma
ab = lab[:, :, 1:]
bg_ab = np.median(ab[bg & ~forced], axis=0)
chroma = np.linalg.norm(ab - bg_ab, axis=2)
chroma = cv2.GaussianBlur(chroma, (0, 0), 2)
col = (chroma > 9) & ~forced
lbl, n = ndi.label(col)
if n:
    sz = ndi.sum(col, lbl, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    keep[1:] = sz > 0.003 * h * w
    col = keep[lbl]

obj = (~bg | col) & ~forced
obj = ndi.binary_fill_holes(obj)
lbl, n = ndi.label(obj)
if n:
    sz = ndi.sum(obj, lbl, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    keep[1:] = sz > 0.004 * h * w
    obj = keep[lbl]
obj_base = obj.copy()  # for diagnostics

# illumination from clean background only
bgm = (~obj & ~forced & (chroma < 6)).astype(np.float32)
sig = 60
num = cv2.GaussianBlur(f * bgm[..., None], (0, 0), sig)
den = cv2.GaussianBlur(bgm, (0, 0), sig)[..., None]
gmed = np.median(f[bgm > 0], axis=0)
illum = np.where(den > 0.02, num / np.maximum(den, 1e-3), gmed)

# enclosed islands that look like background (gaps between parts) -> bg
diff = np.abs(f - illum).max(axis=2)
lbl, n = ndi.label((diff < 14) & (grad < thr) & obj & (chroma < 6))
if n:
    sz = ndi.sum(np.ones_like(lbl), lbl, range(1, n + 1))
    drop = np.zeros(n + 1, bool)
    drop[1:] = sz > 1500
    obj &= ~drop[lbl]
cut_island = obj_base & ~obj
# cast shadows: smooth, near-neutral, darker-than-sweep areas hugging the
# product. Their outer penumbra is soft but often trips the edge threshold,
# so they got enclosed in the object. Grow the background into any such
# pixels, using only the product's *strong* outline as the barrier.
L = lab[:, :, 0]
mu = cv2.blur(L, (7, 7))
std = np.sqrt(np.maximum(cv2.blur(L * L, (7, 7)) - mu * mu, 0))
s_edge, s_chroma, s_std = (3.0, 16, 4.5) if loose else (2.4, 13, 2.6)
strong = ndi.binary_dilation(grad > s_edge * thr, iterations=1)
shadowish = obj & ~strong & (chroma < s_chroma) & (std < s_std)
# never start shadow growth at the frame edge: products that run off the
# photo would get notched where they meet the border
bm = int(0.02 * max(h, w))
shadowish[:bm, :] = shadowish[-bm:, :] = False
shadowish[:, :bm] = shadowish[:, -bm:] = False
lbl, _ = ndi.label(shadowish | ~obj)
bg_ids = np.unique(lbl[~obj])
obj &= ~np.isin(lbl, bg_ids[bg_ids > 0])
lbl, n = ndi.label(obj)
if n:
    sz = ndi.sum(obj, lbl, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    keep[1:] = sz > 0.004 * h * w
    obj = keep[lbl]

obj = ndi.binary_opening(obj, iterations=1)
obj = ndi.binary_closing(obj, iterations=2)
obj = ndi.binary_fill_holes(obj)
cut_shadow = obj_base & ~obj & ~cut_island

# optional force-product polygons (WHITEBG_INCLUDE, same format as the
# exclude arg): for spots where a product highlight is the backdrop's exact
# brightness and colour, measured by hand from gridded crops
if os.environ.get("WHITEBG_INCLUDE"):
    m = np.zeros((h, w), np.uint8)
    for poly in os.environ["WHITEBG_INCLUDE"].split("|"):
        pts = np.array([[float(a) * w, float(b) * h] for a, b in
                        (p.split(",") for p in poly.split())], np.int32)
        cv2.fillPoly(m, [pts], 1)
    obj |= m.astype(bool)

if tube:
    ys_, xs_ = np.nonzero(obj)
    cov = np.cov(np.vstack([xs_, ys_]).astype(np.float64))
    evals, evecs = np.linalg.eigh(cov)
    dx, dy = evecs[:, np.argmax(evals)]
    def line_close(length, ux, uy, border):
        L = int(length) | 1
        se = np.zeros((L, L), np.uint8)
        c = L // 2
        cv2.line(se, (int(round(c - ux * c)), int(round(c - uy * c))),
                 (int(round(c + ux * c)), int(round(c + uy * c))), 1, 1)
        m = cv2.copyMakeBorder(obj.astype(np.uint8), L, L, L, L,
                               cv2.BORDER_CONSTANT, value=border)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, se)
        return m[L:-L, L:-L].astype(bool)
    # along the axis (frame edge counts as tube: repairs notches at the
    # border) AND across it (frame edge does not count: the space beyond a
    # tube's end is not enclosed sideways, so tubes are never stretched)
    along = line_close(0.10 * max(h, w), dx, dy, 1)
    across = line_close(0.05 * max(h, w), -dy, dx, 0)
    obj = ndi.binary_fill_holes(obj | (along & across & ~forced))
    del ys_, xs_, along, across

# ----------------------------------------------------- 2-4. full resolution
up = lambda a, interp=cv2.INTER_LINEAR: cv2.resize(a, (W, H), interpolation=interp)
mask = up(obj.astype(np.float32)) > 0.5
alpha = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.5)
illum_b = up(illum.astype(np.float32))

# product look is preserved: only flat-field (cast/vignette), a very light
# denoise and a gentle unsharp — no local-contrast tricks that blotch metal
del full, f, lab, grad
den_img = cv2.fastNlMeansDenoisingColored(big, None, 2, 2, 7, 21)
enh = den_img.astype(np.float32)
del den_img
enh /= np.maximum(illum_b, 1)
enh *= 245.0
del illum_b
blur = cv2.GaussianBlur(enh, (0, 0), 1.2)
enh += 0.35 * (enh - blur)
del blur
# outline fringe test runs on the un-compressed values (backdrop ~245)
mn = enh.min(axis=2)
spread = enh.max(axis=2) - mn
fringe_like = np.clip((mn - 232) / 10, 0, 1) * np.clip((14 - spread) / 6, 0, 1)
# highlight roll-off: the flat-field gain brightens the product too, which
# clipped bright steel to flat white (read as white patches on a white
# page). Soft knee above 195, ceiling 242: the brightest steel stays a
# light grey with shading, never the page's pure white.
k, top = 195.0, 242.0
hi = enh > k
enh[hi] = k + (top - k) * (1 - np.exp(-(enh[hi] - k) / (top - k)))
del hi
np.clip(enh, 0, top, out=enh)

# matte fringe: only the few pixels hugging the outline (edge-mask dilation
# picked up a sliver of backdrop) fade to white - never the product body
dist = ndi.distance_transform_edt(mask)
near = np.clip(1 - dist / 5.0, 0, 1)
bright = fringe_like
del fringe_like
sliver = near * bright
alpha = alpha * (1 - sliver)
sliver_s = cv2.resize(sliver, (W // 3, H // 3), interpolation=cv2.INTER_AREA)
del dist, mn, spread, bright, near, sliver

a3 = alpha[..., None]
out = enh * a3
out += (1 - a3) * 255.0
dbg_small = lambda a: cv2.resize(a, (W // 3, H // 3), interpolation=cv2.INTER_AREA)
enh_s, alpha_s = dbg_small(enh), dbg_small(alpha)
del enh

# ---------------------------------------------------------------- 5. frame
ys, xs = np.where(mask)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
m = 6
touches = y0 <= m or x0 <= m or y1 >= H - 1 - m or x1 >= W - 1 - m
if touches:
    # close-up: never crop into the product. Use the largest square that
    # still holds the whole visible product, else the full original frame.
    # trim 1.2% off the frame: where the product leaves the photo, the
    # outermost pixels are where background-fill leaks start
    t = int(0.012 * max(H, W))
    out = out[t:H - t, t:W - t]
    Ht, Wt = out.shape[:2]
    y0, y1, x0, x1 = max(0, y0 - t), min(Ht - 1, y1 - t), max(0, x0 - t), min(Wt - 1, x1 - t)
    side = min(Ht, Wt)
    cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
    sy = int(np.clip(cy - side // 2, 0, Ht - side))
    sx = int(np.clip(cx - side // 2, 0, Wt - side))
    fits = sy <= y0 and y1 < sy + side and sx <= x0 and x1 < sx + side
    final = out[sy:sy + side, sx:sx + side] if fits else out
    final = cv2.resize(final, (1800, round(final.shape[0] * 1800 / final.shape[1])),
                       interpolation=cv2.INTER_AREA)
else:
    side = int(max(y1 - y0, x1 - x0) / 0.78)
    canvas = np.full((side, side, 3), 255, np.float32)
    oy = side // 2 - (y1 - y0) // 2
    ox = side // 2 - (x1 - x0) // 2
    canvas[oy:oy + (y1 - y0 + 1), ox:ox + (x1 - x0 + 1)] = out[y0:y1 + 1, x0:x1 + 1]
    final = cv2.resize(canvas, (1800, 1800), interpolation=cv2.INTER_AREA)
cv2.imwrite(dst, final.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])

# debug: original | product over navy
import os
if os.environ.get("WHITEBG_DIAG"):
    # product (no matte) with what each stage removed: red = background-like
    # island, orange = shadow growth, cyan = outline sliver fade,
    # magenta = clipped highlight inside the product
    sz = (W // 3, H // 3)
    rs = lambda m: cv2.resize(m.astype(np.uint8), sz, interpolation=cv2.INTER_NEAREST) > 0
    dg = enh_s.copy()
    dg[rs(cut_island)] = (0, 0, 255)
    dg[rs(cut_shadow)] = (0, 140, 255)
    inside = cv2.resize(mask.astype(np.uint8), sz, interpolation=cv2.INTER_NEAREST) > 0
    dg[(sliver_s > 0.3) & inside] = (255, 255, 0)
    dg[inside & (enh_s.min(axis=2) >= 241)] = (255, 0, 255)
    dg[~inside] = (255, 255, 255)
    cv2.imwrite(os.environ["WHITEBG_DIAG"], dg.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 85])

navy = np.array([72, 56, 40], np.float32)
d = alpha_s[..., None] * enh_s + (1 - alpha_s[..., None]) * navy
cv2.imwrite(dbg, np.hstack([dbg_small(big).astype(np.float32), d]).astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 85])
print(f"{src}: {'close-up' if touches else 'square'} {final.shape[1]}x{final.shape[0]}")
