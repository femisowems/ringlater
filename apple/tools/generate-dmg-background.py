#!/usr/bin/env python3
"""Generate the RingLater DMG installer background (Direction A · Teal Ring).

Light mint background, concentric ring-clock rings, dotted drag arrow
RingLater -> Applications, quiet uninstall pill bottom-right, footer note
instead of a README. Window is 660x420 pt; writes background.png (660x420)
and background@2x.png (1320x840) into the given directory.
Icon positions (pt, must match package-macos.sh AppleScript):
  RingLater.app {170, 195}   Applications {490, 195}   Uninstall {578, 330}
Requires Pillow.
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

W, H = 660, 420
SS = 2  # render at 2x, downscale for 1x

FONT_CANDIDATES = [
    "/System/Library/Fonts/SFNS.ttf",
    "/System/Library/Fonts/HelveticaNeue.ttc",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


def font(size, bold=False):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size * SS)
            except OSError:
                continue
    return ImageFont.load_default()


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def render():
    w, h = W * SS, H * SS
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img, "RGBA")
    # Mint gradient: #eefaf6 top -> #d9f2e9 bottom.
    for y in range(h):
        d.line([(0, y), (w, y)], fill=lerp((238, 250, 246), (217, 242, 233), y / h))
    # Concentric ring-clock rings, top centre behind the title.
    cx, cy = w // 2, int(58 * SS)
    for r, alpha in [(150, 26), (118, 38), (86, 52)]:
        rr = r * SS
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr],
                  outline=(20, 138, 125, alpha), width=2 * SS)
    # Amber picked-moment dot on the outer ring, upper right.
    ang = math.radians(-18)
    x, y = cx + 118 * SS * math.cos(ang), cy + 118 * SS * math.sin(ang)
    dr = 7 * SS
    d.ellipse([x - dr, y - dr, x + dr, y + dr], fill=(245, 158, 11, 255),
              outline=(255, 255, 255, 255), width=2 * SS)
    # Title + tagline.
    d.text((cx, 40 * SS), "RingLater", font=font(30, bold=True),
           fill=(10, 89, 84), anchor="mm")
    d.text((cx, 72 * SS), "Tap a number. Pick when it rings.",
           font=font(14), fill=(52, 110, 102), anchor="mm")
    # Dotted drag arrow between the two icons (centres y=195pt).
    ay = 195 * SS
    x0, x1 = 252 * SS, 398 * SS
    dot_r, gap = 3 * SS, 16 * SS
    x = x0
    while x < x1:
        d.ellipse([x - dot_r, ay - dot_r, x + dot_r, ay + dot_r],
                  fill=(20, 138, 125, 220))
        x += gap
    # Arrow head.
    d.polygon([(404 * SS, ay), (382 * SS, ay - 11 * SS), (382 * SS, ay + 11 * SS)],
              fill=(20, 138, 125, 255))
    d.text((330 * SS, 150 * SS), "Drag to install", font=font(13, bold=True),
           fill=(10, 89, 84), anchor="mm")
    # Quiet uninstall pill behind the Uninstall icon (bottom-right).
    d.rounded_rectangle([500 * SS, 272 * SS, 652 * SS, 404 * SS],
                        radius=18 * SS, fill=(255, 255, 255, 150),
                        outline=(20, 138, 125, 90), width=1 * SS)
    # Footer note (replaces README.txt in the DMG).
    d.text((24 * SS, 388 * SS),
           "First launch: right-click RingLater in Applications → Open.",
           font=font(12), fill=(52, 110, 102), anchor="lm")
    d.text((24 * SS, 406 * SS), "A StarterDev product · menu-bar app, no Dock icon",
           font=font(11), fill=(110, 150, 142), anchor="lm")
    return img


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(out, exist_ok=True)
    img = render()
    img.save(os.path.join(out, "background@2x.png"))
    img.resize((W, H), Image.LANCZOS).save(os.path.join(out, "background.png"))
    print(f"wrote DMG backgrounds to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
