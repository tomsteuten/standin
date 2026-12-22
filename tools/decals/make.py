"""Printed and handwritten pictures for the dollhouse: the calendar, the list, the card, the mug's name, the envelope.

    python3 tools/decals/make.py        (needs Pillow with WebP)

Each is ink on white. The game multiplies it over blank paper baked by tools/blender/doll_*.py, so the
paper keeps the room's light and the words stay sharp close up. Writes public/img/doll_*.webp.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "img")
INK, RED, GREY, TEAL = "#2f4a78", "#c0392b", "#6a625a", "#1f6b67"


def font(name, size):
    return ImageFont.truetype(os.path.join(HERE, "fonts", name + ".ttf"), size)


def hand(size):
    return font("caveat-latin-700-normal", size)


def printed(size):
    return font("bitter-latin-600-normal", size)


def centre(d, x, y, text, f, fill):
    d.text((x, y), text, font=f, fill=fill, anchor="mm")


def save(img, name, q=82):
    p = os.path.join(OUT, f"doll_{name}.webp")
    img.convert("RGB").save(p, "WEBP", quality=q, method=6)
    print(p, os.path.getsize(p) // 1024, "KB")


def ring(d, cx, cy, rx, ry, seed, width=6):
    """A pen circle: not quite round, and it overshoots where it closes."""
    r = random.Random(seed)
    a0, k = r.uniform(0, 6), r.uniform(0.04, 0.08)
    pts = []
    for i in range(80):
        a = a0 + i / 79 * (2 * math.pi + 0.5)
        s = 1 + k * math.sin(a * 2 + seed) + 0.03 * i / 79
        pts.append((cx + rx * s * math.cos(a), cy + ry * s * math.sin(a)))
    d.line(pts, fill=RED, width=width, joint="curve")


def gumtree(w, h):
    """The calendar's picture: a gum on a dry hill, late in the day."""
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip((150, 196, 214), (252, 222, 176))))
    d.ellipse((w * 0.68, h * 0.30, w * 0.82, h * 0.30 + w * 0.14), fill="#fff3d2")
    d.polygon([(0, h * 0.62), (w * 0.3, h * 0.52), (w * 0.62, h * 0.6), (w, h * 0.5), (w, h), (0, h)], fill="#a9b48a")
    d.polygon([(0, h * 0.78), (w * 0.45, h * 0.66), (w, h * 0.76), (w, h), (0, h)], fill="#d9b56c")
    r = random.Random(4)
    for _ in range(260):
        x, y = r.uniform(0, w), r.uniform(h * 0.78, h)
        d.line([(x, y), (x + r.uniform(-3, 3), y - r.uniform(6, 16))], fill=r.choice(["#c39a4f", "#e6c883", "#b98f49"]), width=2)
    tx, ty = w * 0.34, h * 0.84
    for pts, wd in [([(tx, ty), (tx + 8, h * 0.6), (tx - 6, h * 0.4), (tx + 14, h * 0.22)], 20),
                    ([(tx + 2, h * 0.52), (tx + 60, h * 0.36), (tx + 86, h * 0.24)], 11),
                    ([(tx - 4, h * 0.46), (tx - 62, h * 0.32), (tx - 84, h * 0.24)], 10)]:
        d.line(pts, fill="#f0e6d8", width=wd, joint="curve")
        d.line([(x + wd * 0.3, y) for x, y in pts], fill="#c5b49c", width=max(2, wd // 3), joint="curve")
    for cx, cy, s in [(tx + 14, h * 0.18, 1.2), (tx + 90, h * 0.2, 1.0), (tx - 88, h * 0.21, 0.95), (tx - 34, h * 0.13, 0.9), (tx + 56, h * 0.1, 0.85)]:
        for _ in range(70):
            a, q = r.uniform(0, 6.3), r.uniform(0, 1) ** 0.6
            x, y, e = cx + 62 * s * q * math.cos(a), cy + 30 * s * q * math.sin(a), r.uniform(7, 15)
            d.ellipse((x - e, y - e * 0.6, x + e, y + e * 0.6), fill=r.choice(["#5f7d4c", "#6f8f56", "#4e6b42", "#86a366"]))
    return im


def calendar():
    w, h = 720, 1000
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    im.paste(gumtree(w - 60, 440), (30, 34))
    centre(d, w / 2, 508, "GUM TREES OF THE DISTRICT", printed(24), GREY)
    x0, y0, cw, ch = 34, 560, (w - 68) / 7, 82
    for i, n in enumerate("MTWTFSS"):
        centre(d, x0 + (i + 0.5) * cw, y0 - 16, n, printed(22), GREY)
    for r in range(6):
        d.line([(x0, y0 + r * ch), (w - x0, y0 + r * ch)], fill="#b9afa2", width=2)
    for c in range(8):
        d.line([(x0 + c * cw, y0), (x0 + c * cw, y0 + 5 * ch)], fill="#b9afa2", width=2)
    # Today is a Thursday, the seventeenth.
    for i in range(1, 32):
        c, r = (i) % 7, (i) // 7
        if r > 4:
            continue
        d.text((x0 + c * cw + 8, y0 + r * ch + 4), str(i), font=printed(21), fill="#4a433c")
        if i < 17:
            d.line([(x0 + c * cw + 16, y0 + (r + 1) * ch - 12), (x0 + (c + 1) * cw - 14, y0 + r * ch + 34)], fill="#9fb0cc", width=4)
    c, r = 17 % 7, 17 // 7
    cx, cy = x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch
    centre(d, cx + 4, cy + 12, "Dad", hand(48), INK)
    ring(d, cx, cy, cw * 0.62, ch * 0.62, 1)
    ring(d, cx + 2, cy + 1, cw * 0.70, ch * 0.70, 3, 5)
    d.text((cx + cw * 0.78, cy - 34), "6. The good", font=hand(56), fill=INK)
    d.text((cx + cw * 0.84, cy + 14), "plates!", font=hand(56), fill=INK)
    save(im, "calendar")


def shopping():
    w, h = 460, 800
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    for i in range(9):
        d.line([(0, 120 + i * 82), (w, 120 + i * 82)], fill="#c9d5e8", width=3)
    d.line([(62, 0), (62, h)], fill="#e9b7ae", width=3)
    for i, t in enumerate(["milk", "bread", "cream (Dad)", "STAMPS, for", "  the letter!!", "water Val's", "  tomatoes"]):
        d.text((80 + (i * 7) % 11, 52 + i * 82), t, font=hand(76), fill=INK)
    d.line([(76, 100), (188, 92)], fill=INK, width=5)
    save(im, "list")


def card():
    w, h = 640, 420
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w, 62), fill="#2f8f8a")
    centre(d, w / 2, 32, "OTHERWHERE TRAVEL CO.", printed(30), "white")
    centre(d, w / 2, 112, "Stand-In Services", printed(40), "#2f2b28")
    centre(d, w / 2, 164, "Account 0017", printed(26), "#b85a38")
    for i, t in enumerate(["Keep to their day.", "If anyone asks, you are them.", "You very nearly are."]):
        centre(d, w / 2, 236 + i * 56, t, printed(32), "#3d3832")
    save(im, "card")


def mug():
    w, h = 640, 190
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    f = font("patrick-hand-latin-400-normal", 150)
    x = 40
    for i, ch in enumerate("SPARROW"):
        d.text((x, 92 + [0, 5, -3, 4, -2, 3, 0][i]), ch, font=f, fill="#23404a", anchor="lm", stroke_width=5, stroke_fill="#23404a")
        x += f.getlength(ch) + 9
    save(im, "mug")


def letter():
    """The envelope in the letterbox: one word on it, and an empty corner where the stamp should be."""
    w, h = 648, 396
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = w - 128, 28, w - 34, 138
    for a in range(x0, x1, 16):
        for y in (y0, y1):
            d.line([(a, y), (a + 8, y)], fill="#c9bfae", width=3)
    for b in range(y0, y1, 16):
        for x in (x0, x1):
            d.line([(x, b), (x, b + 8)], fill="#c9bfae", width=3)
    centre(d, w / 2 - 30, h / 2 + 20, "Dad", hand(230), INK)
    d.line([(w / 2 - 170, h / 2 + 128), (w / 2 + 120, h / 2 + 116)], fill=INK, width=7)
    save(im, "letter")


for f in (calendar, shopping, card, mug, letter):
    f()
