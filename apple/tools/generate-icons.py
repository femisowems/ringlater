#!/usr/bin/env python3
"""Generate RingLater app-icon PNGs into the asset catalog.

Icon PNGs are not committed (repo pushes are text-only), so CI runs this
before xcodebuild. Draws the Compact Modern mark: gradient-teal rounded
square, white open ring-clock, amber picked-moment dot.
Requires Pillow (pip install pillow).
"""
import math
import os
import sys

from PIL import Image, ImageDraw

SIZES = [16, 20, 29, 32, 40, 58, 60, 64, 76, 80, 87, 120, 128, 152, 167, 180, 256, 512, 1024]
SS = 4  # supersample factor


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def render(size):
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    # Diagonal teal gradient, masked to rounded rect.
    top, bottom = (20, 138, 125), (10, 89, 84)  # #148a7d -> #0a5954
    grad = Image.new("RGB", (s, s))
    gd = ImageDraw.Draw(grad)
    for y in range(s):
        gd.line([(0, y), (s, y)], fill=lerp(top, bottom, y / max(s - 1, 1)))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.24), fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    cx = cy = s / 2
    r = s * 0.31
    w = max(2, int(s * 0.10))
    # Open ring: gap at upper right where the amber dot sits.
    d.arc([cx - r, cy - r, cx + r, cy + r], start=-35, end=325, fill=(255, 255, 255, 255), width=w)
    for ang in (-35, 325):
        x, y = cx + r * math.cos(math.radians(ang)), cy + r * math.sin(math.radians(ang))
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=(255, 255, 255, 255))
    # Clock hands: up, then down-right.
    hw = max(2, int(s * 0.09))
    d.line([(cx, cy - s * 0.18), (cx, cy)], fill=(255, 255, 255, 255), width=hw)
    d.line([(cx, cy), (cx + s * 0.13, cy + s * 0.09)], fill=(255, 255, 255, 255), width=hw)
    d.ellipse([cx - hw / 2, cy - hw / 2, cx + hw / 2, cy + hw / 2], fill=(255, 255, 255, 255))
    # Amber picked-moment dot at the ring gap.
    ang = math.radians(-35)
    x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
    dr = s * 0.075
    d.ellipse([x - dr, y - dr, x + dr, y + dr], fill=(245, 158, 11, 255),
              outline=(255, 255, 255, 255), width=max(1, int(s * 0.03)))
    return img.resize((size, size), Image.LANCZOS)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "RingLaterApple", "Assets.xcassets", "AppIcon.appiconset")
    os.makedirs(out, exist_ok=True)
    for size in SIZES:
        render(size).save(os.path.join(out, f"icon-{size}.png"))
    print(f"wrote {len(SIZES)} icons to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
