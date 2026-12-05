"""Clean cut-out of the COD wedge pair from the pristine studio photo.

    python -I scripts/cod-wedge-cutout.py <src.png> <out.webp> [debug_dir]

The photo is two black/grey translucent wedges on a grey vignetted backdrop with
soft shadows; the pale grey faces are close to the backdrop colour, so a plain
colour threshold goes ragged (leftover shadow blobs, torn edges). Approach:
  1. hand-placed outline polygon per wedge (coordinates below, in source pixels)
  2. GrabCut seeded from those outlines: sure-FG = outline eroded, band around the
     outline = "probable", everything farther out = sure background
  3. clamp to the outline dilated by a few px (kills shadow leakage), keep the two
     biggest blobs, fill holes, smooth, feather
  4. composite on pure white, centre on a square canvas (~80% width)
"""
import sys

import cv2
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
DBG = sys.argv[3] if len(sys.argv) > 3 else None

# Outline polygons in SOURCE pixel coordinates (measured on a 50px grid).
OX, OY = 120, 220  # crop offset used while measuring
LEFT = [(50, 212), (180, 155), (330, 85), (497, 37), (612, 85), (625, 200), (623, 305),
        (560, 332), (500, 352), (440, 385), (390, 430), (340, 470), (313, 480),
        (300, 468), (180, 350), (55, 232)]
RIGHT = [(753, 170), (900, 125), (1048, 87), (1100, 95), (1158, 103), (1152, 200),
         (1143, 285), (1088, 372), (1082, 450), (1078, 528), (1030, 520), (950, 500),
         (880, 472), (800, 455), (700, 450), (650, 455), (648, 425), (700, 300)]


def poly_mask(shape, pts):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [np.array([(x + OX, y + OY) for x, y in pts], np.int32)], 255)
    return m


def grow(m, px):
    """Dilate by px (>0) or erode by -px (<0)."""
    if px == 0:
        return m
    r = abs(px)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    return cv2.dilate(m, k) if px > 0 else cv2.erode(m, k)


img = cv2.imread(SRC, cv2.IMREAD_COLOR)
H, W = img.shape[:2]
outline = cv2.bitwise_or(poly_mask(img.shape, LEFT), poly_mask(img.shape, RIGHT))

sure_fg = grow(outline, -16)
prob_fg = grow(outline, 10)
prob_bg = grow(outline, 46)

gc = np.full((H, W), cv2.GC_BGD, np.uint8)
gc[prob_bg > 0] = cv2.GC_PR_BGD
gc[prob_fg > 0] = cv2.GC_PR_FGD
gc[sure_fg > 0] = cv2.GC_FGD

bgd = np.zeros((1, 65), np.float64)
fgd = np.zeros((1, 65), np.float64)
cv2.grabCut(img, gc, None, bgd, fgd, 10, cv2.GC_INIT_WITH_MASK)
mask = np.where((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)

# Never trust anything farther than a few px beyond the hand outline (shadows).
mask = cv2.bitwise_and(mask, grow(outline, 5))
# ...and never lose the object: the hand outline is accurate to a few px, so
# everything inside it (shrunk by 5px) is object. This stops GrabCut from
# notching the soft, blurry edge of the translucent faces.
mask = cv2.bitwise_or(mask, grow(outline, -5))

# Two biggest blobs only, holes filled, edges smoothed.
n, lab, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
keep = np.zeros_like(mask)
for i in sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])[:2]:
    keep[lab == i] = 255
mask = keep
contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
filled = np.zeros_like(mask)
cv2.drawContours(filled, contours, -1, 255, -1)
mask = filled
k5 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k5)
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k5)
# smooth the contour, then pull in ~1px so no backdrop fringe survives
soft = cv2.GaussianBlur(mask, (0, 0), 4.5)
mask = (soft > 132).astype(np.uint8) * 255
mask = grow(mask, -1)
alpha = cv2.GaussianBlur(mask, (0, 0), 1.0).astype(np.float32) / 255.0

# Defringe: pull edge colours from inside the object so no grey backdrop halo remains.
core = grow(mask, -4)
inpaint_src = img.copy()
inpaint_src[core == 0] = 0
dist_fill = cv2.inpaint(img, cv2.bitwise_not(core), 6, cv2.INPAINT_TELEA)
edge_zone = ((alpha > 0) & (alpha < 1)) | (cv2.bitwise_and(mask, cv2.bitwise_not(core)) > 0)
rgb = img.astype(np.float32)
rgb[edge_zone] = dist_fill[edge_zone].astype(np.float32)

white = np.full_like(rgb, 255.0)
comp = rgb * alpha[..., None] + white * (1 - alpha[..., None])
comp = comp.clip(0, 255).astype(np.uint8)

# Crop to the product, centre on a square white canvas at ~80% width.
ys, xs = np.where(mask > 0)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
pad = 6
crop = comp[max(0, y0 - pad):y1 + pad + 1, max(0, x0 - pad):x1 + pad + 1]
CANVAS = 1600
scale = (CANVAS * 0.80) / crop.shape[1]
crop = cv2.resize(crop, (int(crop.shape[1] * scale), int(crop.shape[0] * scale)), interpolation=cv2.INTER_AREA)
canvas = np.full((CANVAS, CANVAS, 3), 255, np.uint8)
cy = (CANVAS - crop.shape[0]) // 2
cx = (CANVAS - crop.shape[1]) // 2
canvas[cy:cy + crop.shape[0], cx:cx + crop.shape[1]] = crop

if DBG:
    import os
    os.makedirs(DBG, exist_ok=True)
    overlay = img.copy()
    cv2.drawContours(overlay, cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, (0, 255, 0), 2)
    cv2.polylines(overlay, [np.array([(x + OX, y + OY) for x, y in LEFT], np.int32),
                            np.array([(x + OX, y + OY) for x, y in RIGHT], np.int32)], True, (0, 0, 255), 1)
    cv2.imwrite(os.path.join(DBG, "overlay.png"), overlay)
    cv2.imwrite(os.path.join(DBG, "mask.png"), mask)

cv2.imwrite(OUT, canvas, [cv2.IMWRITE_WEBP_QUALITY, 92])
print("wrote", OUT, canvas.shape)
