import sys
import numpy as np, cv2
from scipy import ndimage as ndi
src, out, dbg = sys.argv[1:4]
img = cv2.imread(src, cv2.IMREAD_COLOR)
h, w = img.shape[:2]
f = img.astype(np.float32)
mn = f.min(axis=2); mx = f.max(axis=2)
# checker tones are 238-255, neutral. A pixel is "checker" if bright + neutral.
checker = (mn >= 226) & ((mx - mn) <= 8)
# flood from the border through checker-like pixels only
lbl, n = ndi.label(checker)
border = np.unique(np.concatenate([lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]]))
bg = np.isin(lbl, border[border > 0])
obj = ~bg
obj = ndi.binary_fill_holes(obj)
lbl, n = ndi.label(obj)
sz = ndi.sum(obj, lbl, range(1, n + 1))
keep = np.zeros(n + 1, bool); keep[1:] = sz > 2000
obj = keep[lbl]
# baked-in soft drop shadow: grey, neutral, never darker than ~215 and never
# coloured. Scan each column upward from the bottom to the first genuine
# product pixel (dark or coloured) - everything below is shadow.
# left probe's dark underside fades straight into its floor shadow, so it
# needs a stricter darkness test than the right probe's flat grey metal
xs_grid = np.arange(w)[None, :]
dark_lim = np.where(xs_grid < 600, 70, 128)
prod = ((mn < dark_lim) | ((mx - mn) > 24)) & obj
prod = ndi.binary_opening(prod, iterations=1)  # ignore specks
below = np.zeros_like(obj)
for x in range(w):
    ys_ = np.flatnonzero(prod[:, x])
    if ys_.size:
        below[ys_.max() + 1:, x] = True
    else:
        below[:, x] = True
# smooth the contour a little so single-column dropouts don't notch the edge
cont = np.array([np.flatnonzero(~below[:, x]).max() if (~below[:, x]).any() else -1 for x in range(w)], np.float32)
cont = ndi.median_filter(cont, size=5)
# gap between the left probe's two connectors: the underside ends at y~566,
# everything under it is floor shadow (measured on a gridded crop)
cont[354:402] = np.minimum(cont[354:402], 561)
yy = np.arange(h)[:, None]
below = yy > cont[None, :]
obj = obj & ~below
obj = ndi.binary_opening(obj, iterations=1)
# even out stair-steps and tiny notches left by the column scan
obj = cv2.medianBlur(obj.astype(np.uint8) * 255, 7) > 127
lbl, n = ndi.label(obj)
sz = ndi.sum(obj, lbl, range(1, n + 1))
keep = np.zeros(n + 1, bool); keep[1:] = sz > 2000
obj = keep[lbl]
# take 1px off the outline: edge pixels still carry checker colour
obj = ndi.binary_erosion(obj, iterations=1)
alpha = cv2.GaussianBlur(obj.astype(np.float32), (0, 0), 0.9)
# decontaminate edge colour: pull edge pixels toward the interior colour
inner = ndi.binary_erosion(obj, iterations=3)
col = f.copy()
fill = cv2.inpaint(img, (~inner).astype(np.uint8) * 255, 3, cv2.INPAINT_TELEA).astype(np.float32)
edge = (alpha > 0.02) & ~inner
col[edge] = fill[edge]
res = col * alpha[..., None] + 255.0 * (1 - alpha[..., None])
ys, xs = np.where(obj)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
side = int(max(y1 - y0, x1 - x0) / 0.78)
cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
canvas = np.full((side, side, 3), 255, np.float32)
oy, ox = side // 2 - (y1 - y0) // 2, side // 2 - (x1 - x0) // 2
canvas[oy:oy + (y1 - y0 + 1), ox:ox + (x1 - x0 + 1)] = res[y0:y1 + 1, x0:x1 + 1]
final = cv2.resize(canvas, (1400, 1400), interpolation=cv2.INTER_LANCZOS4)
final = np.clip(final, 0, 255)
cv2.imwrite(out, final.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
navy = np.array([80, 50, 40], np.float32)
d = col * alpha[..., None] + navy * (1 - alpha[..., None])
cv2.imwrite(dbg, np.hstack([img.astype(np.float32), d]).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 85])
print("object bbox", x0, y0, x1, y1, "side", side)
