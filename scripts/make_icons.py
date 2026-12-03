#!/usr/bin/env python3
"""Regenerate StockPilot PWA icons — v2 "school brand".

Design: green gradient square (brand identity) + AL AMINE school logo
inside a white circle badge at the center + "GOUGLOU LAHCEN" name band
at the bottom (kept from v1).
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import numpy as np
import os

SRC = "/home/z/my-project/public/icons/icon-512.png"  # only to sample gradient colors
LOGO = "/home/z/my-project/public/branding/al-amine-logo.png"
OUT = "/home/z/my-project/public/icons"
FONT_PATH = "/home/z/my-project/public/fonts/Cairo.ttf"
NAME = "GOUGLOU LAHCEN"

# ------------------------------------------------------------ gradient bg ----
src = Image.open(SRC).convert("RGBA")

def sample_green(x0, y0, x1, y1):
    best = None
    for y in range(y0, y1, 4):
        for x in range(x0, x1, 4):
            p = src.getpixel((x, y))
            if p[3] > 240 and p[1] > 90 and p[1] > p[0]:  # opaque green-ish
                best = (p[0], p[1], p[2])
                return best
    return best or (34, 197, 94)

C_TOP = sample_green(40, 40, 200, 110)
C_BOT = sample_green(40, 410, 200, 470)

def gradient(W):
    img = Image.new("RGBA", (W, W))
    dr = ImageDraw.Draw(img)
    for y in range(W):
        t = y / (W - 1)
        col = tuple(int(C_TOP[i] + (C_BOT[i] - C_TOP[i]) * t) for i in range(3))
        dr.line([(0, y), (W, y)], fill=col + (255,))
    return img

# ---------------------------------------------------------- school logo ------
logo = Image.open(LOGO).convert("RGBA")
# the screenshot-extracted logo is a bit washed out — bring colors back to life
logo = ImageEnhance.Color(logo).enhance(1.32)
logo = ImageEnhance.Contrast(logo).enhance(1.12)
LOGO_RATIO = logo.height / logo.width  # 343/468

def draw_badge(img, W, d_ratio, cy_ratio):
    """White circle badge + school logo, with a soft drop shadow."""
    d = int(W * d_ratio)
    r = d // 2
    cx, cy = W // 2, int(W * cy_ratio)

    # soft shadow under the badge
    sh = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    off = int(W * 0.014)
    sd.ellipse([cx - r, cy - r + off, cx + r, cy + r + off], fill=(10, 60, 30, 90))
    sh = sh.filter(ImageFilter.GaussianBlur(int(W * 0.018)))
    img = Image.alpha_composite(img, sh)

    # white circle
    ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 255))
    img = Image.alpha_composite(img, ov)

    # school logo inside the circle (width = 74% of badge diameter)
    lw = int(d * 0.74)
    lh = int(lw * LOGO_RATIO)
    lg = logo.resize((lw, lh), Image.LANCZOS)
    img.alpha_composite(lg, (cx - lw // 2, cy - lh // 2))
    return img

# ---------------------------------------------------------------- builder ----
def draw_tracked_text(dr, xy_center, text, font, tracking_px, fill):
    widths = [dr.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking_px * (len(text) - 1)
    x = xy_center[0] - total / 2
    asc, desc = font.getmetrics()
    y = xy_center[1] - (asc + desc) / 2
    for ch, w in zip(text, widths):
        dr.text((x, y), ch, font=font, fill=fill)
        x += w + tracking_px

def make_icon(size, *, rounded=True, with_text=True, maskable=False, ss=4):
    W = size * ss
    img = gradient(W)

    if with_text:
        # darker name band at the bottom
        band_top = int(W * (0.700 if maskable else 0.715))
        overlay = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        od.rectangle([0, band_top, W, W], fill=(12, 74, 40, 120))
        od.line([(0, band_top), (W, band_top)], fill=(255, 255, 255, 150), width=max(2, int(W * 0.006)))
        img = Image.alpha_composite(img, overlay)
        # school-logo badge in the upper area
        img = draw_badge(img, W, 0.50 if maskable else 0.53, 0.40 if maskable else 0.415)
        # name text
        fpx = int(W * (0.062 if maskable else 0.068))
        font = ImageFont.truetype(FONT_PATH, fpx)
        try:
            font.set_variation_by_name("ExtraBold")  # axes order is [wght, slnt]
        except Exception:
            pass
        d = ImageDraw.Draw(img)
        ty = band_top + (W - band_top) / 2
        draw_tracked_text(d, (W / 2, ty), NAME, font, W * 0.012, (255, 255, 255, 255))
    else:
        # favicon: centered badge, no band
        img = draw_badge(img, W, 0.62, 0.5)

    if rounded:
        rad = int(W * 0.205)
        mask = Image.new("L", (W, W), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, W - 1], radius=rad, fill=255)
        img.putalpha(mask)

    return img.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
make_icon(512).save(f"{OUT}/icon-512.png")
make_icon(192).save(f"{OUT}/icon-192.png")
make_icon(512, rounded=False, with_text=True, maskable=True).save(f"{OUT}/maskable-512.png")
make_icon(192, rounded=False, with_text=True, maskable=True).save(f"{OUT}/maskable-192.png")
make_icon(180, rounded=False, with_text=True).save(f"{OUT}/apple-touch-icon.png")
make_icon(64, with_text=False).save(f"{OUT}/favicon-64.png")
print("icons regenerated:")
for f in sorted(os.listdir(OUT)):
    print("  ", f, os.path.getsize(f"{OUT}/{f}") // 1024, "KB")
