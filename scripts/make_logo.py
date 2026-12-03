#!/usr/bin/env python3
"""Extract the official AL AMINE school logo from the screenshot in logo 2.docx,
clean the background, upscale and save it as a site asset."""
from PIL import Image, ImageFilter
import os

SRC = "/tmp/logox/logo2/word/media/image1.png"
OUT = "/home/z/my-project/public/branding/al-amine-logo.png"
os.makedirs(os.path.dirname(OUT), exist_ok=True)

img = Image.open(SRC).convert("RGB")

# ---- 1. rough region of the logo cell (from the Word window screenshot) ----
x0, y0, x1, y1 = 338, 198, 458, 308
region = img.crop((x0, y0, x1, y1))

# ---- 2. auto-trim: find the inner box between the gray table borders ----
# border pixels are grayish (r≈g≈b, value < 210); content is red/green/white
px = region.load()
w, h = region.size

def is_border_row(y):
    cnt = 0
    for x in range(w):
        r, g, b = px[x, y]
        if abs(r - g) < 18 and abs(g - b) < 18 and 100 < (r + g + b) / 3 < 205:
            cnt += 1
    return cnt > w * 0.5

def is_border_col(x):
    cnt = 0
    for y in range(h):
        r, g, b = px[x, y]
        if abs(r - g) < 18 and abs(g - b) < 18 and 100 < (r + g + b) / 3 < 205:
            cnt += 1
    return cnt > h * 0.5

top = 0
while top < h - 1 and is_border_row(top):
    top += 1
bot = h - 1
while bot > top and is_border_row(bot):
    bot -= 1
left = 0
while left < w - 1 and is_border_col(left):
    left += 1
right = w - 1
while right > left and is_border_col(right):
    right -= 1

core = region.crop((left + 1, top + 1, right, bot))
print("core size:", core.size)

# ---- 3. upscale 4x + clean near-white background to pure white ----
big = core.resize((core.width * 4, core.height * 4), Image.LANCZOS)
big = big.filter(ImageFilter.UnsharpMask(radius=2, percent=80, threshold=2))
bpx = big.load()
bw, bh = big.size
for y in range(bh):
    for x in range(bw):
        r, g, b = bpx[x, y]
        if r > 238 and g > 238 and b > 238:
            bpx[x, y] = (255, 255, 255)

# ---- 4. remove remaining dark horizontal border rows (dark edge bands) ----
while True:
    bpx = big.load()
    bw, bh = big.size
    if bh < 40:
        break
    trimmed = False
    for yy in (0, bh - 1):
        vals = [sum(bpx[x, yy]) / 3 for x in range(0, bw, 3)]
        mean = sum(vals) / len(vals)
        dark = sum(1 for v in vals if v < 175) / len(vals)
        if mean < 215 or dark > 0.4:
            big = big.crop((0, 3, bw, bh)) if yy == 0 else big.crop((0, 0, bw, bh - 3))
            trimmed = True
            break
    if not trimmed:
        break

# ---- 5. trim to content bbox with small padding, save ----
from PIL import ImageChops
bg = Image.new("RGB", big.size, (255, 255, 255))
bbox = ImageChops.difference(big, bg).getbbox()
print("bbox:", bbox)
if bbox:
    pad = 6
    l = max(0, bbox[0] - pad); t = max(0, bbox[1] - pad)
    r = min(bw, bbox[2] + pad); b = min(bh, bbox[3] + pad)
    big = big.crop((l, t, r, b))

big.save(OUT, optimize=True)
print("saved:", OUT, big.size)
