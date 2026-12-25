#!/usr/bin/env python3
"""Generate TSBR favicon.ico and PNG sizes from the brand SVG design."""

import math
import shutil
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

SLATE = "#141b26"
COPPER_LIGHT = "#c9785a"
COPPER = "#b8653a"
CREAM = "#f7f6f3"
SLATE_MID = "#1e293b"


def lerp_color(a: str, b: str, t: float) -> tuple[int, int, int]:
    def parse(hex_color: str) -> tuple[int, int, int]:
        hex_color = hex_color.lstrip("#")
        return tuple(int(hex_color[i : i + 2], 16) for i in (0, 2, 4))

    ar, ag, ab = parse(a)
    br, bg, bb = parse(b)
    return (
        int(ar + (br - ar) * t),
        int(ag + (bg - ag) * t),
        int(ab + (bb - ab) * t),
    )


def draw_icon(size: int, *, apple: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    s = size

    if apple:
        radius = int(s * 0.22)
        for y in range(s):
            t = y / max(s - 1, 1)
            color = lerp_color(SLATE_MID, SLATE, t)
            draw.line([(0, y), (s, y)], fill=(*color, 255))
        draw.rounded_rectangle((0, 0, s - 1, s - 1), radius=radius, fill=None, outline=None)
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=radius, fill=255)
        bg = Image.new("RGBA", (s, s), SLATE)
        img = Image.composite(img, bg, mask)
        draw = ImageDraw.Draw(img)
        cx, cy, r = s / 2, s * 0.478, s * 0.30
    else:
        radius = int(s * 0.22)
        draw.rounded_rectangle((0, 0, s - 1, s - 1), radius=radius, fill=SLATE)
        cx, cy, r = s / 2, s / 2, s * 0.375

    bbox = (cx - r, cy - r, cx + r, cy + r)
    for y in range(int(bbox[1]), int(bbox[3]) + 1):
        t = (y - bbox[1]) / max(bbox[3] - bbox[1], 1)
        color = lerp_color(COPPER_LIGHT, COPPER, t)
        draw.ellipse((bbox[0], y, bbox[2], y + 1), fill=(*color, 255))

    scale = s / 32.0
    ox = cx - 16 * scale
    oy = cy - 16 * scale

    def pt(x: float, y: float) -> tuple[float, float]:
        return (ox + x * scale, oy + y * scale)

    tower = [
        pt(9.5, 22.5),
        pt(9.5, 13.6),
        pt(11.1, 10.8),
        pt(12.8, 11.2),
        pt(12.8, 22.5),
    ]
    draw.polygon(tower, fill=CREAM)

    windows = [
        (14.2, 12.5, 3.6, 2.0),
        (18.4, 12.5, 4.1, 2.0),
        (14.2, 15.5, 3.6, 2.0),
        (18.4, 15.5, 4.1, 2.0),
        (14.2, 18.5, 3.6, 2.0),
        (18.4, 18.5, 4.1, 2.0),
        (14.2, 21.5, 8.3, 2.0),
    ]
    radius = max(1, int(0.3 * scale))
    for x, y, w, h in windows:
        x0, y0 = pt(x, y)
        draw.rounded_rectangle(
            (x0, y0, x0 + w * scale, y0 + h * scale),
            radius=radius,
            fill=CREAM,
        )

    return img


def save_ico(images: list[Image.Image], path: Path) -> None:
    images[0].save(
        path,
        format="ICO",
        sizes=[(im.width, im.height) for im in images],
        append_images=images[1:],
    )


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)

    sizes = [(16, "favicon-16.png"), (32, "favicon-32.png"), (48, "favicon-48.png")]
    ico_images = []

    for size, name in sizes:
        out = ASSETS / name
        icon = draw_icon(size)
        icon.save(out, format="PNG", optimize=True)
        ico_images.append(icon)
        print(f"  wrote {out.relative_to(ROOT)}")

    apple = draw_icon(180, apple=True)
    apple_path = ASSETS / "apple-touch-icon.png"
    apple.save(apple_path, format="PNG", optimize=True)
    print(f"  wrote {apple_path.relative_to(ROOT)}")

    ico_path = ASSETS / "favicon.ico"
    save_ico(ico_images, ico_path)
    print(f"  wrote {ico_path.relative_to(ROOT)}")

    for dest in (ROOT / "favicon.ico", ROOT / "blog" / "img" / "favicon.ico"):
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ico_path, dest)
        print(f"  wrote {dest.relative_to(ROOT)}")


if __name__ == "__main__":
    print("=== Generating TSBR favicon assets ===")
    main()
    print("Done.")