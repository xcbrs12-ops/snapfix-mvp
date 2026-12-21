#!/usr/bin/env python3
"""Generate SnapFix app icon / adaptive icon / splash / store graphics.

Run from the repo root:
    python3 store-assets/tools/make_graphics.py
Requires Pillow and the Noto Sans CJK KR font (for the feature graphic text).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
APP_ASSETS = ROOT / "app" / "assets"
STORE_ASSETS = ROOT / "store-assets"
APP_ASSETS.mkdir(parents=True, exist_ok=True)
STORE_ASSETS.mkdir(parents=True, exist_ok=True)

FONT_KR = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"

BG_DARK = (15, 17, 21, 255)        # #0F1115
WHITE = (246, 247, 249, 255)       # #F6F7F9
GREEN = (34, 197, 94, 255)         # #22C55E
GREEN_SOFT = (74, 222, 128, 255)   # #4ADE80

SS = 4  # supersampling factor


def _scaled(points, size, x0, y0, w):
    """Map unit-square mark coordinates into a pixel box."""
    return [(x0 + px * w, y0 + py * w) for px, py in points]


def draw_mark(draw: ImageDraw.ImageDraw, size: int, box: tuple, bracket_color, pulse_color, width_scale=1.0):
    """Draw the SnapFix mark (viewfinder brackets + diagnostic pulse) inside box=(x0,y0,w)."""
    x0, y0, w = box
    lw = max(1, int(round(w * 0.052 * width_scale)))
    L = 0.26 * w
    r = lw / 2
    corners = [
        [(0.14, 0.14 + 0.26), (0.14, 0.14), (0.14 + 0.26, 0.14)],  # top-left
        [(0.86 - 0.26, 0.14), (0.86, 0.14), (0.86, 0.14 + 0.26)],  # top-right
        [(0.14, 0.86 - 0.26), (0.14, 0.86), (0.14 + 0.26, 0.86)],  # bottom-left
        [(0.86 - 0.26, 0.86), (0.86, 0.86), (0.86, 0.86 - 0.26)],  # bottom-right
    ]
    for pts in corners:
        px = _scaled(pts, size, x0, y0, w)
        draw.line(px, fill=bracket_color, width=lw, joint="curve")
        for p in (px[0], px[-1]):
            draw.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=bracket_color)

    pulse = [
        (0.21, 0.53),
        (0.38, 0.53),
        (0.45, 0.34),
        (0.54, 0.70),
        (0.61, 0.53),
        (0.79, 0.53),
    ]
    pp = _scaled(pulse, size, x0, y0, w)
    plw = max(1, int(round(w * 0.055 * width_scale)))
    pr = plw / 2
    draw.line(pp, fill=pulse_color, width=plw, joint="curve")
    for p in (pp[0], pp[-1]):
        draw.ellipse([p[0] - pr, p[1] - pr, p[0] + pr, p[1] + pr], fill=pulse_color)


def render_square_icon(px: int, mark_fraction: float = 0.78, rounded: bool = False):
    """Full-bleed dark tile with the mark, rendered at `px` via supersampling."""
    big = px * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # subtle vertical gradient background (#12161C -> #0B0D10)
    top = (21, 25, 32)
    bot = (10, 12, 15)
    for y in range(big):
        t = y / max(1, big - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        d.line([(0, y), (big, y)], fill=c)
    # soft green glow behind the pulse
    glow = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([big * 0.18, big * 0.30, big * 0.82, big * 0.72], fill=(34, 197, 94, 46))
    glow = glow.filter(ImageFilter.GaussianBlur(big * 0.10))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    w = big * mark_fraction
    off = (big - w) / 2
    draw_mark(d, big, (off, off, w), WHITE, GREEN)
    if rounded:
        mask = Image.new("L", (big, big), 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.22), fill=255)
        img.putalpha(mask)
    return img.resize((px, px), Image.LANCZOS)


def render_adaptive_foreground(px: int = 1024):
    big = px * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Keep the mark within the 66% adaptive-icon safe zone.
    w = big * 0.56
    off = (big - w) / 2
    draw_mark(d, big, (off, off, w), WHITE, GREEN)
    return img.resize((px, px), Image.LANCZOS)


def render_splash(px: int = 1024):
    big = px * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    tile = int(big * 0.52)
    x0 = (big - tile) // 2
    mask = Image.new("L", (big, big), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([x0, x0, x0 + tile, x0 + tile], radius=int(tile * 0.23), fill=255)
    layer = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle([x0, x0, x0 + tile, x0 + tile], radius=int(tile * 0.23), fill=BG_DARK)
    mw = tile * 0.76
    moff = x0 + (tile - mw) / 2
    draw_mark(ld, big, (moff, moff, mw), WHITE, GREEN)
    img.paste(layer, (0, 0), mask)
    return img.resize((px, px), Image.LANCZOS)


def fit_text(draw, text, font_path, max_width, start_size, min_size=14, stroke=0):
    size = start_size
    while size > min_size:
        f = ImageFont.truetype(font_path, size)
        box = draw.textbbox((0, 0), text, font=f, stroke_width=stroke)
        if box[2] - box[0] <= max_width:
            return f
        size -= 2
    return ImageFont.truetype(font_path, min_size)


def render_feature_graphic():
    W, H = 1024, 500
    S = 2
    img = Image.new("RGBA", (W * S, H * S), (10, 12, 15, 255))
    d = ImageDraw.Draw(img)
    # diagonal dark gradient
    for y in range(H * S):
        t = y / (H * S - 1)
        c = (
            int(18 + 6 * t),
            int(22 + 8 * t),
            int(29 + 10 * t),
            255,
        )
        d.line([(0, y), (W * S, y)], fill=c)
    # green glow
    glow = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([W * S * 0.52, -H * S * 0.25, W * S * 1.15, H * S * 1.25], fill=(34, 197, 94, 52))
    glow = glow.filter(ImageFilter.GaussianBlur(90 * S))
    img = Image.alpha_composite(img, glow)

    # icon tile on the left
    icon = render_square_icon(260, mark_fraction=0.78, rounded=True)
    img.alpha_composite(icon, (64 * S, (H // 2 - 130) * S))
    d = ImageDraw.Draw(img)

    x = 372 * S
    y = 96 * S
    f_brand = ImageFont.truetype(FONT_KR, 92 * S)
    f_head = fit_text(d, "One photo. Exact fix.", FONT_KR, 560 * S, 46 * S, stroke=1 * S)
    f_sub = fit_text(d, "Equipment & field-service AI debugger", FONT_KR, 580 * S, 27 * S)
    f_kr = fit_text(
        d,
        "사진 한 장으로 장비 고장 원인과 조치를 바로",
        FONT_KR,
        590 * S,
        25 * S,
    )
    f_tag = fit_text(d, "Industrial · Medical/MRI · Lab · CNC · HVAC · 3D Print", FONT_KR, 590 * S, 20 * S)

    d.text((x, y), "SnapFix", font=f_brand, fill=WHITE, stroke_width=2 * S, stroke_fill=WHITE)
    d.text((x + 4 * S, y + 116 * S), "One photo. Exact fix.", font=f_head, fill=GREEN_SOFT, stroke_width=1 * S, stroke_fill=GREEN_SOFT)
    d.text((x + 4 * S, y + 182 * S), "Equipment & field-service AI debugger", font=f_sub, fill=(209, 213, 219, 255))
    d.text((x + 4 * S, y + 236 * S), "사진 한 장으로 장비 고장 원인과 조치를 바로", font=f_kr, fill=(229, 231, 235, 255))
    d.text((x + 4 * S, y + 292 * S), "Industrial · Medical/MRI · Lab · CNC · HVAC · 3D Print", font=f_tag, fill=(148, 163, 184, 255))

    # bottom accent bar
    d.rounded_rectangle(
        [64 * S, (H - 34) * S, 64 * S + 120 * S, (H - 28) * S],
        radius=3 * S,
        fill=GREEN,
    )
    return img.resize((W, H), Image.LANCZOS).convert("RGB")


def main():
    icon = render_square_icon(1024)
    icon.save(APP_ASSETS / "icon.png")
    icon.resize((512, 512), Image.LANCZOS).save(STORE_ASSETS / "play-icon-512.png")
    icon.resize((48, 48), Image.LANCZOS).save(APP_ASSETS / "favicon.png")
    render_adaptive_foreground(1024).save(APP_ASSETS / "adaptive-icon.png")
    render_splash(1024).save(APP_ASSETS / "splash-icon.png")
    render_feature_graphic().save(STORE_ASSETS / "feature-graphic-1024x500.png")
    print("generated:")
    for p in [
        APP_ASSETS / "icon.png",
        APP_ASSETS / "adaptive-icon.png",
        APP_ASSETS / "splash-icon.png",
        APP_ASSETS / "favicon.png",
        STORE_ASSETS / "play-icon-512.png",
        STORE_ASSETS / "feature-graphic-1024x500.png",
    ]:
        im = Image.open(p)
        print(f"  {p.relative_to(ROOT)}  {im.size} {im.mode}")


if __name__ == "__main__":
    main()
