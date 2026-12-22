"""The dollhouse verandah at dusk: the front of No. 17 as a model you turn in your hands, with Dad on the step.

    blender -b -P tools/blender/doll_verandah.py -- [--quick] [--preview sw|se|n|<thing>]

Writes assets/build/doll_verandah.glb. --quick bakes small and noisy; --preview renders a still instead.
Blender axes: X east, Y north, Z up (three.js: x = X, y = Z, z = -Y). The street is to the south.

It is the house in the photo on the kitchen fridge (doll_photo.py): cream boards, a teal letterbox on the right, white
pickets, a gate hinged on the left that swings in towards the house. See kit.py for the names the game reads.
Here WALL_n is the front of the house (with a slice of hall behind it), and the gate is modelled shut: the game opens it.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402

lib.reset()
import kit  # noqa: E402
from kit import F, N, add, bl, boards, bx, fine, hit, la, movers, pic, rb, room, tu  # noqa: E402

rnd = random.Random(17)
M = {
    "wall": lib.brick_mat("wall", "#f4e8c8", "#efe1bd", "#dccb9e", 6.0, 9.0, 0.001, 0.0, 0.8, axes="XZ"),
    "inner": F("inner", "#d9c9a4", 0.9),
    "trim": F("trim", "#fffaf0", 0.5),
    "new": F("new", "#e9d3a6", 0.6),
    "cut": F("cut", "#fff8ea", 0.8),
    "deck": boards("deck", ("#a8754a", "#935f38"), 0.105, "XY", "#4f3220"),
    "hall": boards("hall", ("#a86f3f", "#8f5a31"), 0.115, "YX", "#54341c"),
    "plinth": N("plinth", "#a7764a", "#b98757", (2, 30, 30), 3, 0.6),
    "grass": N("grass", "#7f9c4e", "#97b05c", (9, 9, 9), 5, 0.9),
    "con": N("con", "#cbbfa9", "#d9cdb8", (14, 14, 14), 4, 0.9),
    "joint": F("joint", "#a3967f", 0.9),
    "print": F("print", "#9a8d77", 0.9),
    "teal": F("teal", "#4f9a90", 0.5),
    "teal2": F("teal2", "#3f877e", 0.5),
    "np": F("np", "#2f5f63", 0.4),
    "brass": F("brass", "#d9ab55", 0.3),
    "steel": F("steel", "#c9cbc9", 0.3),
    "dark": F("dark", "#3a3532", 0.5),
    "mesh": lib.brick_mat("mesh", "#c08a4c", "#c08a4c", "#8d673c", 0.052, 0.052, 0.0045, 0.0, 0.9, axes="XZ"),
    "pane": F("pane", "#ffd98a", 0.4),
    "bulb": F("bulb", "#fff0c4", 0.4),
    "lace": F("lace", "#fff1d2", 0.9),
    "cane": lib.brick_mat("cane", "#d9ab6a", "#cb9a57", "#9a6d38", 0.035, 0.012, 0.0022, 0.5, 0.8, axes="XZ"),
    "cane2": F("cane2", "#c08d4c", 0.7),
    "cush": lib.brick_mat("cush", "#cf5a48", "#cf5a48", "#f3e2c4", 0.05, 0.05, 0.006, 0.0, 0.9, axes="XY"),
    "boot": F("boot", "#6d4226", 0.5),
    "sole": F("sole", "#33261d", 0.8),
    "elastic": F("elastic", "#2d2724", 0.9),
    "willow": N("willow", "#e3c48d", "#d4b077", (60, 60, 4), 3, 0.5),
    "tape": F("tape", "#efe7d6", 0.8),
    "terra": F("terra", "#c9683f", 0.8),
    "soil": F("soil", "#5b4232", 1.0),
    "leaf": N("leaf", "#55803f", "#74a052", (14, 14, 14), 2, 0.7),
    "leaf2": N("leaf2", "#3f6d3c", "#5b8a48", (14, 14, 14), 2, 0.7),
    "gumleaf": N("gumleaf", "#6d8f63", "#8dab74", (9, 9, 9), 3, 0.8),
    "red": F("red", "#cf4433", 0.6),
    "rose0": F("rose0", "#e58a86", 0.8), "rose1": F("rose1", "#f6d9c9", 0.8), "rose2": F("rose2", "#d9594f", 0.8),
    "enamel": F("enamel", "#fdf6e4", 0.3),
    "blue": F("blue", "#3e5d8a", 0.4),
    "sponge": N("sponge", "#d08a3c", "#b86f28", (30, 30, 30), 3, 0.7),
    "syrup": F("syrup", "#e3a03a", 0.2),
    "tea": lib.brick_mat("tea", "#fbf3e2", "#fbf3e2", "#5c8f9e", 0.045, 0.045, 0.006, 0.0, 0.9, axes="XY"),
    "paper": F("paper", "#ffffff", 0.9),
    "wood": N("wood", "#9a6236", "#b67a48", (3, 38, 38), 4, 0.6),
    "honey": N("honey", "#cf9a58", "#dfb072", (38, 4, 38), 4, 0.6),
    "rug": F("rug", "#a8483a", 0.95), "rug2": F("rug2", "#e6c98f", 0.95),
    # Dad
    "skin": F("skin", "#e3aa86", 0.8),
    "nose": F("nose", "#db9377", 0.8),
    "cheek": F("cheek", "#d68a70", 0.8),
    "hair": F("hair", "#d3cec6", 0.9),
    "tash": F("tash", "#c3bdb4", 0.9),
    "jumper": N("jumper", "#4f7890", "#5a86a0", (60, 60, 60), 1, 0.9),
    "rib": F("rib", "#416a82", 0.9),
    "shirt": lib.brick_mat("shirt", "#f3e6cf", "#f3e6cf", "#7f9fb0", 0.02, 0.02, 0.003, 0.0, 0.9, axes="XZ"),
    "slacks": N("slacks", "#a08a68", "#ab9673", (50, 50, 50), 1, 0.9),
    "sock": F("sock", "#7c3f34", 0.9),
    "eye": F("eye", "#2f2622", 0.3),
}

X0, X1 = -2.2, 2.2
YS, FY = -3.45, -2.85          # the street edge, the fence
DZ, YD, YW, YN = 0.34, 1.4, 1.5, 2.3  # the deck's height; the house wall's two faces; the back of the hall
H = 2.72
PX = 0.5                       # half the path

# ================================================================== the base it all stands on
rb(X0 - 0.14, YS - 0.14, -0.34, X1 + 0.14, YN + 0.14, -0.1, M["plinth"], r=0.03, seg=3, dens=0.5)
bx(X0, FY - 0.16, -0.12, X1, 0.0, -0.004, M["grass"], dens=0.8)
bx(X0, YS, -0.1, X1, FY - 0.16, 0.008, M["con"], dens=0.8)            # the footpath
for x in (-1.1, 1.1):
    bx(x - 0.006, YS, -0.05, x + 0.006, FY - 0.16, 0.0095, M["joint"], dens=0.5)
bx(-PX, FY - 0.17, -0.1, PX, -0.3, 0.012, M["con"])                   # the path
for y in (-2.05, -1.2):
    bx(-PX, y - 0.006, -0.05, PX, y + 0.006, 0.0135, M["joint"], dens=0.5)
# a small handprint, from when it was wet
n0 = len(room)
HX, HY = 0.27, -1.62
turn = 0.35


def dent(dx, dy, rx, ry, a=0.0):
    c, s = math.cos(turn), math.sin(turn)
    o = bl(0, 0, 0, 1, M["print"], scale=(rx, ry, 0.0022), seg=14, dens=1.6)
    o.location, o.rotation_euler = (HX + dx * c - dy * s, HY + dx * s + dy * c, 0.0122), (0, 0, turn + a)


dent(0, 0, 0.036, 0.034)
for i, (dx, ln) in enumerate([(-0.03, 0.026), (-0.0105, 0.031), (0.0105, 0.03), (0.029, 0.023)]):
    dent(dx * 1.25, 0.062 + (0.006 if i in (1, 2) else 0), 0.0085, ln, -dx * 7)
dent(0.05, 0.012, 0.0085, 0.024, -0.9)
fine(n0)

# ================================================================== the deck and its steps
bx(X0, 0.0, -0.05, X1, YW, DZ - 0.03, M["inner"], dens=0.5)
rb(X0, -0.035, DZ - 0.035, X1, YD, DZ, M["deck"], r=0.008, gloss=0.12, dens=1.1)
rb(X0, -0.018, 0.0, X1, 0.002, DZ - 0.035, M["trim"], r=0.004, dens=0.7)
STX = 0.86
rb(-STX, -0.34, 0.0, STX, 0.0, DZ / 2, M["trim"], r=0.012, dens=0.9)
step = rb(-STX - 0.02, -0.37, DZ / 2 - 0.004, STX + 0.02, 0.0, DZ / 2 + 0.028, M["deck"], r=0.01, gloss=0.12)

# ================================================================== the front of the house: weatherboards you could run a thumb over
DX0, DX1, DTOP = -0.44, 0.44, DZ + 2.04            # the door
WX0, WX1, WZ0, WZ1 = 1.05, 1.95, DZ + 0.72, DZ + 1.92  # the window
bx(X0, YD + 0.02, 0.0, DX0, YW, H, M["inner"], g="n", dens=0.6)
bx(DX0, YD + 0.02, DTOP, DX1, YW, H, M["inner"], g="n", dens=0.4)
bx(DX1, YD + 0.02, 0.0, WX0, YW, H, M["inner"], g="n", dens=0.6)
bx(WX1, YD + 0.02, 0.0, X1, YW, H, M["inner"], g="n", dens=0.6)
bx(WX0, YD + 0.02, 0.0, WX1, YW, WZ0, M["inner"], g="n", dens=0.6)
bx(WX0, YD + 0.02, WZ1, WX1, YW, H, M["inner"], g="n", dens=0.4)
row, z = 0.148, DZ
while z < H - 0.01:
    top = min(z + row, H)
    gaps = []
    if z < DTOP - 0.01:
        gaps.append((DX0 - 0.03, DX1 + 0.03))
    if z + row > WZ0 and z < WZ1:
        gaps.append((WX0 - 0.03, WX1 + 0.03))
    x = X0
    for a, b in gaps + [(X1, X1)]:
        # a board leans out at its foot and tucks under the one above
        v = [(x, YD - 0.012, z), (a, YD - 0.012, z), (a, YD + 0.008, top), (x, YD + 0.008, top),
             (x, YD + 0.022, z), (a, YD + 0.022, z), (a, YD + 0.022, top), (x, YD + 0.022, top)]
        add(lib._new_mesh("board", v, [(0, 1, 2, 3), (0, 4, 5, 1), (0, 3, 7, 4), (1, 5, 6, 2), (3, 2, 6, 7)], M["wall"], False), "n", dens=0.9)
        x = b
    z += row
rb(X0 - 0.006, YD - 0.02, H, X1 + 0.006, YW + 0.006, H + 0.025, M["cut"], g="n", r=0.006, dens=0.5)

# the door: architrave, a flyscreen with the hall light behind it
for a in ((DX0 - 0.11, DZ, DX0, DTOP), (DX1, DZ, DX1 + 0.11, DTOP), (DX0 - 0.15, DTOP, DX1 + 0.15, DTOP + 0.13)):
    rb(a[0], YD - 0.045, a[1], a[2], YD + 0.05, a[3], M["trim"], g="n", r=0.008)
rb(DX0, YD - 0.05, DZ - 0.002, DX1, YW, DZ + 0.022, M["wood"], g="n", r=0.006)
bx(DX0 + 0.04, YD + 0.012, DZ + 0.05, DX1 - 0.04, YD + 0.022, DTOP - 0.03, M["mesh"], g="n", dens=1.2)
for a in ((DX0 + 0.004, DZ + 0.024, DX0 + 0.085, DTOP - 0.004), (DX1 - 0.085, DZ + 0.024, DX1 - 0.004, DTOP - 0.004),
          (DX0 + 0.08, DTOP - 0.1, DX1 - 0.08, DTOP - 0.004), (DX0 + 0.08, DZ + 0.024, DX1 - 0.08, DZ + 0.24),
          (DX0 + 0.08, DZ + 0.92, DX1 - 0.08, DZ + 0.99)):
    rb(a[0], YD - 0.018, a[1], a[2], YD + 0.024, a[3], M["teal"], g="n", r=0.007, gloss=0.25)
for s in (-1, 1):  # scrolls in the top corners, a sunburst below
    tu([(s * 0.355, YD - 0.004, DTOP - 0.36), (s * 0.29, YD - 0.004, DTOP - 0.27), (s * 0.23, YD - 0.004, DTOP - 0.19), (s * 0.13, YD - 0.004, DTOP - 0.105)], 0.008, M["teal"], g="n", sides=1)
    tu([(s * 0.355, YD - 0.004, DTOP - 0.2), (s * 0.31, YD - 0.004, DTOP - 0.19), (s * 0.3, YD - 0.004, DTOP - 0.14), (s * 0.335, YD - 0.004, DTOP - 0.13)], 0.006, M["teal"], g="n", sides=1)
for k in range(5):
    a = math.pi * (k + 1) / 6
    tu([(0.0, YD - 0.004, DZ + 0.24), (0.36 * math.cos(a), YD - 0.004, DZ + 0.24 + 0.4 * math.sin(a))], 0.006, M["teal"], g="n", sides=1, res=1)
rb(DX1 - 0.066, YD - 0.05, DZ + 1.0, DX1 - 0.03, YD - 0.012, DZ + 1.12, M["brass"], g="n", r=0.008, gloss=0.9)
# the number, as in the photo
rb(0.68, YD - 0.035, DZ + 1.36, 0.92, YD + 0.0, DZ + 1.58, M["np"], g="n", r=0.012, gloss=0.4)
for pts in ([(0.745, DZ + 1.505), (0.768, DZ + 1.53), (0.768, DZ + 1.41)], [(0.805, DZ + 1.53), (0.868, DZ + 1.53), (0.83, DZ + 1.41)]):
    for a, b in zip(pts, pts[1:]):
        tu([(a[0], YD - 0.037, a[1]), (b[0], YD - 0.037, b[1])], 0.0085, M["trim"], g="n", sides=1, res=1, dens=1.5)

# the porch light: a bracket and a glass globe, to the left of the door
LX, LZ = -0.8, DZ + 1.78
la([(0, 0), (0.055, 0), (0.05, 0.014), (0, 0.018)], 0, 0, 0, M["brass"], g="n", gloss=0.8, seg=20)
o = room[-1]
o.rotation_euler, o.location = (math.pi / 2, 0, 0), (LX, YD - 0.008, LZ + 0.06)
tu([(LX, YD - 0.02, LZ + 0.06), (LX, YD - 0.09, LZ + 0.12), (LX, YD - 0.15, LZ + 0.1), (LX, YD - 0.15, LZ + 0.06)], 0.01, M["brass"], g="n", gloss=0.8, sides=2)
la([(0.03, 0.055), (0.062, 0.05), (0.075, 0.03), (0.04, 0.066), (0, 0.07)], LX, YD - 0.15, LZ, M["brass"], g="n", gloss=0.8, seg=20)
bl(LX, YD - 0.15, LZ - 0.012, 0.066, M["bulb"], g="n", scale=(1, 1, 1.05), seg=20, dens=1.5)

# the window: a lamp on somewhere behind lace curtains
wy = YD + 0.03
bx(WX0, wy + 0.03, WZ0, WX1, wy + 0.04, WZ1, M["pane"], g="n", dens=0.8)
for s in (-1, 1):
    xe = WX0 + 0.02 if s < 0 else WX1 - 0.02
    add(lib.sheet("curt", lambda u, v, s=s, xe=xe: (xe - s * (0.33 * u * (1 - 0.62 * math.exp(-((v - 0.66) / 0.2) ** 2))), wy + 0.018 + 0.006 * math.sin(u * 26), WZ1 - 0.03 - v * 1.12), 22, 12, M["lace"], 0.002), "n")
for a in ((WX0, WZ0, WX0 + 0.045, WZ1), (WX1 - 0.045, WZ0, WX1, WZ1), (WX0, WZ1 - 0.045, WX1, WZ1), (WX0, WZ0, WX1, WZ0 + 0.045)):
    rb(a[0], wy - 0.03, a[1], a[2], wy + 0.012, a[3], M["trim"], g="n", r=0.005)
xm, zm = (WX0 + WX1) / 2, (WZ0 + WZ1) / 2
rb(xm - 0.014, wy - 0.022, WZ0 + 0.04, xm + 0.014, wy + 0.006, WZ1 - 0.04, M["trim"], g="n", r=0.004)
rb(WX0 + 0.04, wy - 0.026, zm - 0.02, WX1 - 0.04, wy + 0.006, zm + 0.02, M["trim"], g="n", r=0.004)
for a in ((WX0 - 0.09, WZ0, WX0, WZ1), (WX1, WZ0, WX1 + 0.09, WZ1), (WX0 - 0.11, WZ1, WX1 + 0.11, WZ1 + 0.1)):
    rb(a[0], YD - 0.04, a[1], a[2], YD + 0.03, a[3], M["trim"], g="n", r=0.008)
rb(WX0 - 0.12, YD - 0.085, WZ0 - 0.045, WX1 + 0.12, YD + 0.03, WZ0, M["trim"], g="n", r=0.012)
# inside the wall, for when it sinks from the other side
rb(X0, YW, DZ, DX0, YW + 0.018, DZ + 0.13, M["trim"], g="n", r=0.006)
rb(DX1, YW, DZ, X1, YW + 0.018, DZ + 0.13, M["trim"], g="n", r=0.006)

# ================================================================== a slice of the hall behind it
bx(X0, YW, -0.05, X1, YN, DZ - 0.02, M["inner"], dens=0.5)
bx(X0, YD, DZ - 0.02, X1, YN, DZ, M["hall"], gloss=0.2, dens=0.9)
for i, (k, m) in enumerate([(0.36, "rug"), (0.31, "rug2"), (0.27, "rug")]):
    bx(-k, YW + 0.06, DZ, k, YN - 0.0005, DZ + 0.007 + i * 0.002, M[m], dens=0.7)
TX = 1.25   # the hall table, with the phone
rb(TX - 0.34, YW + 0.3, DZ + 0.7, TX + 0.34, YW + 0.66, DZ + 0.735, M["honey"], r=0.012, gloss=0.25)
rb(TX - 0.3, YW + 0.33, DZ + 0.58, TX + 0.3, YW + 0.63, DZ + 0.7, M["honey"], r=0.006)
for s in (-1, 1):
    for y in (YW + 0.35, YW + 0.61):
        la([(0.018, 0), (0.014, 0.12), (0.022, 0.3), (0.016, 0.42), (0.024, 0.58)], TX + s * 0.28, y, DZ, M["honey"], seg=12)
QX, QY, QZ = TX - 0.08, YW + 0.48, DZ + 0.735
rb(QX - 0.1, QY - 0.09, QZ, QX + 0.1, QY + 0.09, QZ + 0.055, M["enamel"], r=0.022, seg=4, gloss=0.6)
la([(0, 0), (0.058, 0), (0.055, 0.012), (0.03, 0.014), (0, 0.014)], QX, QY + 0.015, QZ + 0.052, M["dark"], gloss=0.5, seg=24)
la([(0, 0), (0.026, 0), (0.026, 0.004), (0, 0.005)], QX, QY + 0.015, QZ + 0.065, M["enamel"], seg=20)
tu([(QX - 0.12, QY - 0.06, QZ + 0.085), (QX - 0.05, QY - 0.06, QZ + 0.1), (QX + 0.05, QY - 0.06, QZ + 0.1), (QX + 0.12, QY - 0.06, QZ + 0.085)], 0.014, M["enamel"], gloss=0.6)
for s in (-1, 1):
    la([(0, -0.03), (0.027, -0.03), (0.022, 0.0), (0, 0.004)], QX + s * 0.12, QY - 0.06, QZ + 0.09, M["enamel"], gloss=0.6, seg=16)
tu([(QX - 0.1 - 0.018 * i + 0.012 * math.cos(i * 2.2), QY - 0.1 + 0.012 * math.sin(i * 2.2) - 0.004 * i, QZ + 0.012) for i in range(9)], 0.004, M["dark"], sides=1)
la([(0, 0), (0.05, 0), (0.075, 0.025), (0.07, 0.025), (0.045, 0.006), (0, 0.006)], TX + 0.2, YW + 0.47, QZ, M["blue"], gloss=0.5, seg=20)
for i in range(3):
    tu([(TX + 0.18 + i * 0.02, YW + 0.46, QZ + 0.014), (TX + 0.2 + i * 0.022, YW + 0.49 - i * 0.02, QZ + 0.016)], 0.005, M["brass"], sides=1, gloss=0.9, res=1)

# ================================================================== posts, a beam, iron lace and a rail
PY = 0.09
POSTS = (-2.12, -0.98, 0.98, 2.12)
POST = [(0.056, 0), (0.056, 0.62), (0.036, 0.7), (0.05, 0.98), (0.036, 1.4), (0.054, 1.48), (0.054, 2.14)]
ZB = DZ + 2.14
for x in POSTS:
    rb(x - 0.066, PY - 0.066, DZ, x + 0.066, PY + 0.066, DZ + 0.05, M["trim"], r=0.008)
    la(POST, x, PY, DZ, M["trim"], seg=16)
    rb(x - 0.066, PY - 0.066, ZB - 0.06, x + 0.066, PY + 0.066, ZB, M["trim"], r=0.008)
    for s in (-1, 1):
        if X0 < x + s * 0.3 < X1:
            tu([(x, PY, ZB - 0.36), (x + s * 0.1, PY, ZB - 0.15), (x + s * 0.34, PY, ZB - 0.02)], 0.011, M["trim"], sides=1)
            tu([(x + s * 0.03, PY, ZB - 0.2), (x + s * 0.11, PY, ZB - 0.08), (x + s * 0.17, PY, ZB - 0.05), (x + s * 0.16, PY, ZB - 0.1), (x + s * 0.12, PY, ZB - 0.09)], 0.0075, M["trim"], sides=1)
            tu([(x + s * 0.06, PY, ZB - 0.03), (x + s * 0.09, PY, ZB - 0.055), (x + s * 0.05, PY, ZB - 0.08), (x + s * 0.035, PY, ZB - 0.045)], 0.0065, M["trim"], sides=1, cyclic=True)
rb(X0, PY - 0.045, ZB, X1, PY + 0.045, ZB + 0.12, M["trim"], r=0.01)
for a, b in ((POSTS[0], POSTS[1]), (POSTS[2], POSTS[3])):
    rb(a + 0.04, PY - 0.028, DZ + 0.64, b - 0.04, PY + 0.028, DZ + 0.685, M["trim"], r=0.01)
    rb(a + 0.04, PY - 0.018, DZ + 0.09, b - 0.04, PY + 0.018, DZ + 0.12, M["trim"], r=0.006)
    n = 9
    for i in range(1, n):
        x = a + (b - a) * i / n
        rb(x - 0.01, PY - 0.01, DZ + 0.11, x + 0.01, PY + 0.01, DZ + 0.65, M["trim"], r=0.003, seg=1)

# ================================================================== on the deck: a cane chair, boots, a bat, geraniums
CX, CY, ca = -1.5, 0.82, 0.42
n0 = len(room)


def shell(u, v):
    """The chair's round back and arms, woven in one piece."""
    a = math.radians(-28 + 236 * u)
    hh = 0.36 + 0.36 * math.sin(math.pi * u) ** 1.5
    r = 0.29 + 0.05 * v
    return (r * math.cos(a), r * 0.92 * math.sin(a), 0.36 + (hh - 0.36 + 0.24) * v)


add(lib.sheet("shell", shell, 30, 8, M["cane"], 0.016))
tu([(0.34 * math.cos(math.radians(-28 + 236 * i / 14)), 0.34 * 0.92 * math.sin(math.radians(-28 + 236 * i / 14)), 0.6 + 0.36 * math.sin(math.pi * i / 14) ** 1.5) for i in range(15)], 0.021, M["cane2"], sides=2, res=2)
la([(0, 0.3), (0.28, 0.3), (0.3, 0.33), (0.29, 0.37), (0, 0.37)], 0, 0, 0, M["cane"], seg=28)
la([(0, 0.37), (0.2, 0.37), (0.25, 0.4), (0.24, 0.44), (0.18, 0.462), (0, 0.468)], 0, -0.01, 0, M["cush"], seg=28)
for k in range(4):
    a = math.pi / 4 + k * math.pi / 2
    tu([(0.23 * math.cos(a), 0.22 * math.sin(a), 0.32), (0.27 * math.cos(a), 0.26 * math.sin(a), 0.004)], 0.018, M["cane2"], sides=2, res=1)
for o in room[n0:]:
    x, y, z = o.location
    o.location, o.rotation_euler = (CX + x * math.cos(ca) - y * math.sin(ca), CY + x * math.sin(ca) + y * math.cos(ca), DZ + z), (0, 0, ca)


def boot(x, y, a):
    n = len(room)
    la([(0.05, 0.05), (0.052, 0.1), (0.05, 0.2), (0.056, 0.232), (0.049, 0.232), (0.044, 0.2), (0.044, 0.1)], 0, 0.02, 0, M["boot"], gloss=0.35, seg=20)
    bl(0, -0.06, 0.05, 0.056, M["boot"], scale=(0.86, 1.75, 0.82), gloss=0.35, seg=20)
    rb(-0.05, -0.155, 0.0, 0.05, 0.075, 0.016, M["sole"], r=0.007)
    for s in (-1, 1):
        rb(s * 0.0485 - 0.006, 0.0, 0.1, s * 0.0485 + 0.006, 0.045, 0.2, M["elastic"], r=0.003)
    tu([(-0.006, 0.066, 0.21), (-0.004, 0.09, 0.245), (0.004, 0.09, 0.245), (0.006, 0.066, 0.21)], 0.005, M["elastic"], sides=1)
    for o in room[n:]:
        ox, oy, oz = o.location
        o.location, o.rotation_euler = (x + ox * math.cos(a) - oy * math.sin(a), y + ox * math.sin(a) + oy * math.cos(a), DZ + oz), (0, 0, a)


BOX, BOY = 0.8, 1.14
boot(BOX, BOY, 0.12)
boot(BOX + 0.15, BOY + 0.02, -0.1)
# the bat leans on the wall, toe down
n0 = len(room)
rb(-0.054, -0.02, 0.0, 0.054, 0.022, 0.5, M["willow"], r=0.014, seg=3, gloss=0.15)
rb(-0.03, -0.034, 0.06, 0.03, 0.0, 0.42, M["willow"], r=0.016, seg=3)
la([(0.019, 0.49), (0.0165, 0.52), (0.0165, 0.79), (0.02, 0.8), (0.018, 0.81), (0, 0.812)], 0, 0, 0, M["tape"], seg=14)
for i in range(8):
    la([(0.0168, 0), (0.0185, 0.006), (0.0168, 0.012)], 0, 0, 0.55 + i * 0.028, M["red"], seg=14)
for o in room[n0:]:
    x, y, z = o.location
    a = -0.2
    o.rotation_euler, o.location = (a, 0.03, 0), (0.62 + x + z * 0.03, 1.18 - math.sin(a) * z + y * math.cos(a), DZ + 0.004 + z * math.cos(a) + y * math.sin(a))


def geranium(x, y, r, seed):
    la([(0, 0), (r * 0.7, 0), (r * 0.95, r * 1.35), (r * 1.08, r * 1.35), (r * 1.08, r * 1.62), (r * 0.94, r * 1.62), (r * 0.9, r * 1.4), (0, r * 1.4)], x, y, DZ, M["terra"], gloss=0.1, seg=24)
    la([(0, 0), (r * 0.92, 0)], x, y, DZ + r * 1.45, M["soil"], seg=20)
    rr = random.Random(seed)
    for k in range(26):
        a, q, hh = rr.uniform(0, 6.28), rr.uniform(0.1, 1.25), rr.uniform(0.5, 1.5)
        px, py = x + r * q * math.cos(a), y + r * q * math.sin(a)
        pz = DZ + r * (1.5 + hh * (1.35 - 0.55 * q))
        bl(px, py, pz, r * 0.36, M["leaf"] if k % 3 else M["leaf2"], scale=(1, 1, 0.4), rough=0.12, seed=k, seg=8, dens=0.7)
    for k in range(7):
        a, q = k * 0.9 + rr.uniform(-0.3, 0.3), rr.uniform(0.3, 1.0)
        px, py, pz = x + r * q * math.cos(a), y + r * q * math.sin(a), DZ + r * rr.uniform(3.2, 3.9)
        tu([(x, y, DZ + r * 1.6), (px, py, pz)], 0.004, M["leaf2"], sides=0, res=1)
        for j in range(5):
            bl(px + 0.02 * math.cos(j * 1.26), py + 0.02 * math.sin(j * 1.26), pz + 0.008 * (j % 2), 0.02, M["red"] if k % 3 else M["rose0"], seg=8, dens=0.8)


geranium(1.98, 1.1, 0.13, 3)
geranium(1.7, 1.2, 0.1, 4)
geranium(1.2, -0.17 + 0.42, 0.1, 5)

# ================================================================== the pudding, under a tea towel, on the step beside him
PUX, PUY = 0.33, 0.13
la([(0, 0), (0.1, 0), (0.125, 0.05), (0.132, 0.085), (0.138, 0.09), (0.13, 0.092), (0.118, 0.05), (0, 0.02)], PUX, PUY, DZ, M["enamel"], gloss=0.6, seg=32)
la([(0.1335, 0.083), (0.1395, 0.089), (0.1345, 0.0935)], PUX, PUY, DZ, M["blue"], gloss=0.6, seg=32)
la([(0, 0.05), (0.122, 0.05), (0.118, 0.085), (0.09, 0.115), (0.04, 0.127), (0, 0.128)], PUX, PUY, DZ, M["sponge"], gloss=0.3, seg=32)
la([(0, 0.1295), (0.045, 0.128), (0.088, 0.1175), (0.102, 0.105), (0.09, 0.114), (0.04, 0.1265)], PUX, PUY, DZ, M["syrup"], gloss=1.0, seg=26)


def towel(u, v):
    """Folded back off one side of the bowl, and trailing over the edge of the deck."""
    x = PUX + 0.06 + 0.23 * u + 0.012 * math.sin(v * 7)
    y = PUY - 0.17 + 0.32 * v
    d = math.hypot(x - PUX, y - PUY)
    on = max(0.0, min(1.0, (0.165 - d) / 0.05))
    z = 0.006 + 0.13 * on * on * (3 - 2 * on) * (0.84 if d > 0.09 else 1)
    drop = max(0.0, (-0.035 - y)) * 2.6
    return (x, max(y, -0.046), DZ + z - drop + 0.004 * math.sin(u * 19 + v * 5))


add(lib.sheet("towel", towel, 26, 26, M["tea"], 0.004))

# ================================================================== the garden: roses along the deck, grass
for i in range(420):
    x, y = rnd.uniform(X0 + 0.03, X1 - 0.03), rnd.uniform(FY + 0.06, -0.08)
    if abs(x) < PX + 0.02 or (abs(x) < STX + 0.04 and y > -0.4):
        continue
    h, a = rnd.uniform(0.03, 0.075), rnd.uniform(0, 6.28)
    v = [(x - 0.012 * math.cos(a), y - 0.012 * math.sin(a), -0.01), (x + 0.012 * math.cos(a), y + 0.012 * math.sin(a), -0.01),
         (x + rnd.uniform(-0.02, 0.02), y + rnd.uniform(-0.02, 0.02), h)]
    add(lib._new_mesh("blade", v, [(0, 1, 2)], M["leaf"], False), dens=0.7)
for s in (-1, 1):
    bx(min(s * 0.98, s * 2.14), -0.46, -0.02, max(s * 0.98, s * 2.14), -0.05, 0.02, M["soil"], dens=0.5)
    for i in range(17):
        x, y = s * rnd.uniform(1.06, 2.05), rnd.uniform(-0.38, -0.14)
        r = rnd.uniform(0.09, 0.15)
        z = rnd.uniform(0.1, 0.36)
        bl(x, y, z, r, M["leaf"] if i % 3 else M["leaf2"], scale=(1.1, 0.8, 0.85), seg=12, rough=0.14, seed=i, dens=0.6)
        if i % 5 < 3:
            m = M[f"rose{i % 3}"]
            rx, ry, rz = x + rnd.uniform(-0.05, 0.05), y - r * 0.72, z + r * rnd.uniform(0.35, 0.75)
            bl(rx, ry, rz, 0.035, m, seg=10, rough=0.12, seed=i, dens=0.9)
            bl(rx + 0.012, ry - 0.016, rz + 0.012, 0.021, m, seg=8, rough=0.2, seed=i + 9, dens=0.9)

# ================================================================== the fence, and a letterbox whose door faces the house
GX = PX + 0.05
FH = 0.8
for s in (-1, 1):
    n = 12
    for i in range(n):
        x = s * (GX + 0.13 + i * (X1 - GX - 0.17) / (n - 1))
        h = FH + rnd.uniform(-0.006, 0.006)
        m = M["new"] if (s < 0 and i == 4) else M["trim"]
        o = rb(x - 0.036, FY - 0.012, 0.03, x + 0.036, FY + 0.012, h, m, r=0.005, seg=1, dens=0.9)
        v = [(x - 0.036, FY - 0.012, h - 0.004), (x + 0.036, FY - 0.012, h - 0.004), (x + 0.036, FY + 0.012, h - 0.004), (x - 0.036, FY + 0.012, h - 0.004), (x, FY - 0.012, h + 0.05), (x, FY + 0.012, h + 0.05)]
        add(lib._new_mesh("tip", v, [(0, 1, 4), (3, 5, 2), (1, 2, 5, 4), (0, 4, 5, 3)], m, False), dens=0.9)
    for z in (0.2, 0.58):
        rb(min(s * GX, s * X1), FY + 0.012, z, max(s * GX, s * X1), FY + 0.04, z + 0.06, M["trim"], r=0.005, seg=1, dens=0.8)
    rb(s * GX - 0.05, FY - 0.05, 0, s * GX + 0.05, FY + 0.05, 0.96, M["trim"], r=0.012)
    rb(s * GX - 0.062, FY - 0.062, 0.955, s * GX + 0.062, FY + 0.062, 0.985, M["trim"], r=0.008)
    bl(s * GX, FY, 1.03, 0.052, M["trim"], seg=18)
BX, BZ = 0.98, 0.875
n0 = len(room)
BY0, BY1 = FY - 0.2, FY + 0.06
for a in ((BX - 0.19, BY0, BZ, BX + 0.19, BY1, BZ + 0.014), (BX - 0.19, BY0, BZ, BX - 0.176, BY1, BZ + 0.22), (BX + 0.176, BY0, BZ, BX + 0.19, BY1, BZ + 0.22),
          (BX - 0.19, BY0, BZ, BX + 0.19, BY0 + 0.014, BZ + 0.22)):
    rb(*a, M["teal"], r=0.005, gloss=0.35)
v = [(BX - 0.21, BY0 - 0.025, BZ + 0.215), (BX + 0.21, BY0 - 0.025, BZ + 0.215), (BX + 0.21, BY1 + 0.02, BZ + 0.215), (BX - 0.21, BY1 + 0.02, BZ + 0.215)]
ym = (BY0 + BY1) / 2
v += [(BX - 0.21, ym, BZ + 0.3), (BX + 0.21, ym, BZ + 0.3)]
add(lib._new_mesh("lid", v, [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)], M["teal2"], False), gloss=0.35)
rb(BX - 0.12, BY0 - 0.006, BZ + 0.12, BX + 0.12, BY0 + 0.004, BZ + 0.146, M["dark"], r=0.003)
rb(BX - 0.13, BY0 - 0.012, BZ + 0.146, BX + 0.13, BY0 + 0.0, BZ + 0.162, M["teal2"], r=0.004)
# the little door, dropped open on its hinge
rb(BX - 0.172, BY1 - 0.004, BZ - 0.17, BX + 0.172, BY1 + 0.01, BZ + 0.006, M["teal2"], r=0.005, gloss=0.35)
bl(BX, BY1 + 0.02, BZ - 0.14, 0.012, M["brass"], gloss=0.9, seg=12)
# the envelope, propped so you can read it, and a hardware catalogue behind it
rb(BX - 0.13, BY1 - 0.09, BZ + 0.014, BX + 0.15, BY1 - 0.08, BZ + 0.2, F("junk", "#e8b04a", 0.8), r=0.002, seg=1)
pic("letter", BX - 0.005, BY1 - 0.03, BZ + 0.1, 0.27, 0.165, "n")
fine(n0)

# a magpie on the fence, having a good look
GPX, GPZ = -1.35, FH + 0.045
mag, magw = F("mag", "#2b2a30", 0.4), F("magw", "#fbf8f0", 0.8)
n0 = len(room)
bl(0, 0, 0.1, 0.062, mag, scale=(0.82, 1.35, 0.9), gloss=0.4, seg=18)
bl(0, -0.075, 0.165, 0.042, mag, scale=(0.95, 1.05, 1), gloss=0.4, seg=18)
bl(0, -0.03, 0.158, 0.04, magw, scale=(0.95, 0.9, 0.85), seg=14)
for s in (-1, 1):
    bl(s * 0.045, 0.03, 0.115, 0.045, magw, scale=(0.35, 1.0, 0.5), seg=12)
    bl(s * 0.04, 0.05, 0.095, 0.05, mag, scale=(0.4, 1.35, 0.55), gloss=0.4, seg=12)
    bl(s * 0.034, -0.095, 0.178, 0.0075, F("mageye", "#b4552a", 0.3), gloss=1, seg=10, dens=2)
    tu([(s * 0.02, 0.0, 0.055), (s * 0.022, -0.004, 0.0)], 0.005, mag, sides=1, res=1)
la([(0.0125, 0), (0.009, 0.03), (0.0, 0.06)], 0, 0, 0, F("beak", "#c9cdd2", 0.4), gloss=0.4, seg=12)
o = room[-1]
o.rotation_euler, o.location = (math.pi / 2 + 0.12, 0, 0), (0, -0.11, 0.163)
rb(-0.03, 0.07, 0.07, 0.03, 0.2, 0.082, mag, r=0.005, gloss=0.4)
a = 2.5  # it faces the house, more or less
for o in room[n0:]:
    x, y, z = o.location
    e = o.rotation_euler.copy()
    o.location, o.rotation_euler = (GPX + x * math.cos(a) - y * math.sin(a), FY + x * math.sin(a) + y * math.cos(a), GPZ + z), (e.x, e.y, a)

# ================================================================== the gate, shut (its hinge is the left post)
GH = (-GX + 0.055, FY)
G = dict(g="gate", to=movers)
gw = 2 * GX - 0.12
for i in range(7):
    x = GH[0] + 0.02 + (gw - 0.04 - 0.07) * i / 6
    h = FH - 0.03 + 0.11 * math.sin(math.pi * (i + 0.5) / 7)
    rb(x, FY - 0.012, 0.05, x + 0.07, FY + 0.012, h, M["trim"], r=0.006, seg=1, dens=1.2, **G)
for z in (0.2, 0.56):
    rb(GH[0], FY + 0.012, z, GH[0] + gw, FY + 0.038, z + 0.06, M["trim"], r=0.005, seg=1, dens=1.2, **G)
tu([(GH[0] + 0.05, FY + 0.026, 0.25), (GH[0] + gw - 0.05, FY + 0.026, 0.57)], 0.02, M["trim"], sides=1, res=1, dens=1.2, **G)
rb(GH[0] + gw - 0.07, FY - 0.024, 0.6, GH[0] + gw + 0.01, FY - 0.01, 0.63, M["dark"], r=0.004, gloss=0.5, **G)

# ================================================================== the red bag, just inside the gate
BGX, BGY = 0.16, -2.32
kit.red_bag(BGX, BGY, -70)

# ================================================================== Dad, on the edge of the deck with his feet on the path
VX, VY = -0.3, 0.1
D = dict(g="dad", to=movers)
S = DZ + 0.01
# trousers: seat, thighs, shins; boots he polished for the occasion
bl(VX, VY, S + 0.09, 0.19, M["slacks"], scale=(1.02, 0.86, 0.56), seg=28, **D)
for s in (-1, 1):
    hip, knee, foot = (VX + s * 0.09, VY - 0.02, S + 0.085), (VX + s * 0.155, VY - 0.43, S + 0.17), (VX + s * 0.15, VY - 0.53, 0.1)
    tu([hip, ((hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, S + 0.145), knee], 0.083, M["slacks"], sides=5, res=6, **D)
    bl(knee[0], knee[1], knee[2], 0.08, M["slacks"], seg=20, **D)
    tu([knee, ((knee[0] + foot[0]) / 2, knee[1] - 0.05, 0.3), foot], 0.068, M["slacks"], sides=5, res=6, **D)
    tu([(foot[0], foot[1], 0.115), (foot[0], foot[1], 0.05)], 0.046, M["sock"], sides=4, res=1, **D)
    bl(foot[0] + s * 0.012, foot[1] - 0.055, 0.052, 0.06, M["boot"], scale=(0.88, 1.75, 0.74), gloss=0.6, seg=20, **D)
    rb(foot[0] + s * 0.012 - 0.045, foot[1] - 0.148, 0.012, foot[0] + s * 0.012 + 0.045, foot[1] + 0.04, 0.026, M["sole"], r=0.007, **D)
# jumper, a checked collar, leaning forward a little
lean = 0.16
body = [la([(0, 0.02), (0.19, 0.02), (0.205, 0.08), (0.2, 0.2), (0.192, 0.32), (0.188, 0.4), (0.155, 0.48), (0.085, 0.53), (0, 0.54)], 0, 0, 0, M["jumper"], seg=36, **D),
        la([(0.196, 0.03), (0.211, 0.035), (0.211, 0.075), (0.2, 0.082)], 0, 0, 0, M["rib"], seg=36, **D),
        la([(0.088, 0.515), (0.094, 0.53), (0.082, 0.548), (0.07, 0.54)], 0, 0, 0, M["rib"], seg=28, **D),
        la([(0.07, 0.5), (0.06, 0.56), (0.057, 0.64), (0, 0.64)], 0, 0, 0, M["skin"], seg=24, **D),
        la([(0.084, 0.53), (0.088, 0.552), (0.074, 0.572), (0.064, 0.566)], 0, 0, 0, M["shirt"], seg=28, **D)]
for o in body:
    o.rotation_euler, o.location = (lean, 0, 0), (VX, VY, S)


def onbody(x, y, z):
    """A point on the leaning body, in the world."""
    c, s = math.cos(lean), math.sin(lean)
    return (VX + x, VY + y * c - z * s, S + y * s + z * c)


for s in (-1, 1):
    # collar points, lying flat over the neck of the jumper
    v = [(s * 0.004, -0.094, 0.538), (s * 0.05, -0.078, 0.552), (s * 0.085, -0.04, 0.556), (s * 0.078, -0.098, 0.514), (s * 0.05, -0.118, 0.482)]
    o = add(lib._new_mesh("collar", [onbody(*q) for q in v], [(0, 1, 3, 4), (1, 2, 3)], M["shirt"], False), dens=2, **D)
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.007
    # arms: elbows on knees, hands folded in between
    sh, el, ha = onbody(s * 0.165, 0.0, 0.435), (VX + s * 0.225, VY - 0.27, S + 0.27), (VX + s * 0.04, VY - 0.5, S + 0.265)
    tu([sh, ((sh[0] + el[0]) / 2 + s * 0.03, (sh[1] + el[1]) / 2, (sh[2] + el[2]) / 2 + 0.01), el, ((el[0] + ha[0]) / 2 + s * 0.02, (el[1] + ha[1]) / 2, S + 0.258), ha],
       0.052, M["jumper"], sides=4, res=8, **D)
    bl(sh[0] - s * 0.01, sh[1], sh[2] + 0.005, 0.062, M["jumper"], seg=20, **D)
    tu([(ha[0] + s * 0.028, ha[1] + 0.036, ha[2] - 0.002), (ha[0] + s * 0.01, ha[1] + 0.012, ha[2])], 0.057, M["rib"], sides=4, res=1, **D)
    bl(ha[0] - s * 0.012, ha[1] - 0.026, ha[2], 0.044, M["skin"], scale=(0.95, 1.05, 0.85), seg=18, dens=1.5, **D)
    for k in range(4):
        zz = ha[2] + 0.028 - k * 0.018
        tu([(ha[0] - s * 0.005, ha[1] - 0.058, zz), (ha[0] - s * 0.045, ha[1] - 0.066, zz - 0.006), (ha[0] - s * 0.066, ha[1] - 0.05, zz - 0.006)], 0.0115, M["skin"], sides=2, res=3, dens=1.5, **D)
# the head turns, so it is a part of its own
hx, hy, hz = onbody(0, -0.02, 0.735)
NECK = onbody(0, 0, 0.6)
E = dict(g="head", to=movers)
bl(hx, hy, hz, 0.145, M["skin"], scale=(0.94, 0.95, 1.06), seg=32, dens=2, **E)
bl(hx, hy - 0.142, hz - 0.014, 0.0235, M["nose"], scale=(0.95, 1.05, 1.0), seg=16, dens=2, **E)
for s in (-1, 1):
    bl(hx + s * 0.05, hy - 0.1265, hz + 0.024, 0.0125, M["eye"], scale=(0.85, 0.5, 1.1), seg=14, gloss=1.0, dens=2, **E)
    bl(hx + s * 0.08, hy - 0.1, hz - 0.036, 0.027, M["cheek"], scale=(0.9, 0.35, 0.75), seg=16, dens=2, **E)
    bl(hx + s * 0.139, hy + 0.01, hz - 0.004, 0.034, M["skin"], scale=(0.45, 0.8, 1.1), seg=16, dens=2, **E)
    tu([(hx + s * 0.027, hy - 0.138, hz + 0.066), (hx + s * 0.052, hy - 0.133, hz + 0.076), (hx + s * 0.08, hy - 0.115, hz + 0.062)], 0.0088, M["hair"], sides=2, dens=2, **E)
    # wire glasses
    tu([(hx + s * 0.052 + 0.034 * math.cos(q), hy - 0.149 + 0.016 * (math.cos(q) * s) ** 2 * (1 if math.cos(q) * s > 0 else 0), hz + 0.022 + 0.031 * math.sin(q)) for q in [2 * math.pi * i / 10 for i in range(10)]], 0.0032, M["dark"], cyclic=True, sides=1, res=2, dens=2, gloss=0.6, **E)
    tu([(hx + s * 0.085, hy - 0.134, hz + 0.03), (hx + s * 0.125, hy - 0.08, hz + 0.032), (hx + s * 0.14, hy + 0.0, hz + 0.026)], 0.0032, M["dark"], sides=1, dens=2, gloss=0.6, **E)
    # half a moustache
    tu([(hx + s * 0.004, hy - 0.148, hz - 0.042), (hx + s * 0.024, hy - 0.146, hz - 0.043), (hx + s * 0.05, hy - 0.131, hz - 0.051)], 0.0125, M["tash"], sides=3, dens=2, **E)
tu([(hx - 0.018, hy - 0.147, hz + 0.03), (hx, hy - 0.151, hz + 0.036), (hx + 0.018, hy - 0.147, hz + 0.03)], 0.0032, M["dark"], sides=1, dens=2, gloss=0.6, **E)
tu([(hx - 0.038, hy - 0.129, hz - 0.069), (hx, hy - 0.135, hz - 0.086), (hx + 0.038, hy - 0.129, hz - 0.069)], 0.0042, F("lip", "#a8503f", 0.7), sides=1, res=5, dens=2, **E)
for i in range(15):  # what's left of his hair, round the back and sides
    a = math.radians(-8 + i * (196 / 14))
    for dz, rr in ((0.03, 0.036), (-0.03, 0.034)):
        bl(hx + 0.128 * math.cos(a), hy + 0.122 * math.sin(a), hz + dz, rr, M["hair"], seg=12, rough=0.08, seed=i + (40 if dz < 0 else 0), scale=(1, 1, 1.15), **E)

# ================================================================== light: the sun nearly down the street, the porch light on
lib.world("#a9a6cf", 0.62)
lib.sun_towards((0.86, 0.42, -0.36), 5.4, "#ffab5e", 1.6)
lib.point_light("porch", (LX, YD - 0.24, LZ - 0.03), 13, "#ffc170", 0.06)
lib.area_light("hall", (0, YD - 0.03, DZ + 1.1), (0, -1, -0.45), 0.7, 1.7, 7, "#ffc27a")
lib.area_light("lamp", (xm, YD - 0.03, zm), (0, -1, -0.5), 0.8, 1.0, 5, "#ffc983")
lib.area_light("sky", (0, -1.2, 4.6), (0, 0.15, -1), 4.0, 4.0, 62, "#cdbfe6")
lid = lib.box("lid", X0, PY - 0.3, H + 0.03, X1, YN, H + 0.08, M["inner"])  # the verandah roof only shapes the light

# ================================================================== helpers for the game
hit("letter", BX - 0.19, BY1 - 0.1, BZ - 0.17, BX + 0.19, BY1 + 0.03, BZ + 0.23, back="n")
hit("gate", -GX, FY - 0.05, 0, GX, FY + 0.05, 0.95)
hit("gate_open", -GX, FY - 0.05, 0, GX, BGY + 0.26, 0.86)
hit("dad", VX - 0.27, VY - 0.62, 0.3, VX + 0.27, VY + 0.2, hz + 0.17)
hit("door", DX0 - 0.1, YD - 0.05, DZ, DX1 + 0.1, YD + 0.04, DTOP + 0.1, "n")
hit("number", 0.66, YD - 0.05, DZ + 1.34, 0.94, YD, DZ + 1.6, "n")
hit("porchlight", LX - 0.09, YD - 0.24, LZ - 0.09, LX + 0.09, YD, LZ + 0.15, "n")
hit("window", WX0 - 0.1, YD - 0.06, WZ0 - 0.05, WX1 + 0.1, YD + 0.05, WZ1 + 0.1, "n")
hit("seat", CX - 0.36, CY - 0.34, DZ, CX + 0.36, CY + 0.36, DZ + 0.98)
hit("boots", BOX - 0.08, BOY - 0.17, DZ, BOX + 0.22, BOY + 0.12, DZ + 0.25)
hit("bat", 0.55, 1.12, DZ, 0.71, YD, DZ + 0.82)
hit("geraniums", 1.58, 0.96, DZ, 2.14, 1.32, DZ + 0.55)
hit("pudding", PUX - 0.15, PUY - 0.18, DZ, PUX + 0.3, PUY + 0.16, DZ + 0.15)
hit("step", -STX, -0.37, 0, STX, 0, DZ / 2 + 0.03)
hit("handprint", HX - 0.08, HY - 0.07, 0, HX + 0.08, HY + 0.12, 0.03)
hit("roses", 0.98, -0.5, 0, 2.15, -0.04, 0.52)
hit("magpie", GPX - 0.13, FY - 0.14, GPZ, GPX + 0.13, FY + 0.14, GPZ + 0.23)
hit("letterbox", BX - 0.21, BY0 - 0.03, BZ, BX + 0.21, BY1 - 0.1, BZ + 0.3)
hit("fence", X0, FY - 0.02, 0, -GX, FY + 0.05, FH)
hit("phone", TX - 0.34, YW + 0.28, DZ + 0.55, TX + 0.34, YW + 0.68, QZ + 0.12)

# ================================================================== a still, or the real bake
kit.still({"sw": (-22, 36, 13, (0, -0.55, 0.75)), "se": (24, 36, 13, (0, -0.55, 0.75)), "n": (165, 34, 13, (0, -0.5, 0.6)),
           "dad": (14, 6, 3.6, (VX, VY - 0.2, 0.92)), "bag": (-8, 30, 4.0, (0, FY + 0.35, 0.4)), "letter": (180, 12, 2.2, (BX, BY1, BZ + 0.05)),
           "deck": (10, 22, 5.0, (0.0, 1.0, 1.1)), "magpie": (0, 12, 2.0, (GPX, FY, 0.9))},
          {"n": lambda p: p.y > YW + 0.2}, [lid])


def showing(pos, n):
    """Things that glow, and faces that only show once the wall sinks."""
    import numpy as np
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    pane = (x > WX0 + 0.02) & (x < WX1 - 0.02) & (z > WZ0 + 0.02) & (z < WZ1 - 0.02) & (y > wy + 0.011) & (y < wy + 0.032) & (n[..., 1] < -0.3)
    screen = (abs(x) < DX1 - 0.04) & (z > DZ + 0.05) & (z < DTOP - 0.03) & (abs(y - YD - 0.012) < 0.004) & (n[..., 1] < -0.6)
    globe = (x - LX) ** 2 + (y - YD + 0.15) ** 2 + (z - LZ + 0.012) ** 2 < 0.071 ** 2
    out = np.where(pane, 1.0 + 0.55 * np.clip(1 - np.abs(z - zm) / 0.7, 0, 1), 0)
    out = np.where(screen, 0.62 + 0.4 * np.clip((z - DZ) / 2, 0, 1), out)
    out = np.where(globe, 3.2, out)
    under = (z > DZ - 0.022) & (z < DZ + 0.002) & (n[..., 2] > 0.6) & (y > YD - 0.02) & (y < YW + 0.005)
    caps = (z > H - 0.001) & (z < H + 0.03) & (y > YD - 0.03)
    return np.where(under, 0.4, np.where(caps, 0.8, out))


def darkest(pos):
    """Dusk, but nobody's lost in it."""
    import numpy as np
    return np.full(pos.shape[:2], 0.17, np.float32)


# Dad is always there, so his shadow is part of the room; the gate and the bag come and go.
kit.bake("verandah", showing, darkest, {"HEAD_dad": NECK, "PROP_gate": (GH[0], GH[1], 0.0)}, {"gate", "bag"}, exposure=(1.0, 1.3))
