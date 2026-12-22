"""The dollhouse kitchen: No. 17's kitchen as a model you turn in your hands, with Val's side of the fence behind it.

    blender -b -P tools/blender/doll_kitchen.py -- [--quick] [--preview se|sw|ne|nw|<thing>]

Writes assets/build/doll_kitchen.glb. --quick bakes small and noisy; --preview renders a still instead.
Blender axes: X east, Y north, Z up (three.js: x = X, y = Z, z = -Y).

What the game reads (src/doll/room.ts):
  BASE           the floor, furniture and yard: always there.
  WALL_<side>    n, s, e, w, and y (the hedge behind Val). Sinks into the base when it's between you and the room.
  ACTOR_val      Val, standing at the fence, with ARM_val (its "pivot" is her shoulder).
  PROP_bag       the red bag.
  PIC_<name>     blank paper planes the game prints on (public/img/doll_*.webp and the fridge photo).
  INT_<id>       invisible hit boxes; "wall" says which wall they go down with.
Vertex colour red is gloss: how much the surface catches the window as you turn the room.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
import bpy  # noqa: E402
import time  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

QUICK = bool(lib.arg("quick"))
PREVIEW = lib.arg("preview")
scene = lib.reset()
rnd = random.Random(17)

F, N = lib.mat, lib.noise_mat
M = {
    "wall": F("wall", "#f1e5cb", 0.9),
    "sage": F("wall_sage", "#c3cda9", 0.9),
    "panel_x": lib.brick_mat("panel_x", "#a9bb98", "#a4b693", "#86997a", 0.09, 4.0, 0.0035, 0.0, 0.6, axes="YZ"),
    "panel_y": lib.brick_mat("panel_y", "#a9bb98", "#a4b693", "#86997a", 0.09, 4.0, 0.0035, 0.0, 0.6, axes="XZ"),
    "trim": F("trim", "#fbf6ea", 0.5),
    "cut": F("cut", "#fff8ea", 0.8),
    "floor": None,
    "tile": lib.brick_mat("tile", "#efc25c", "#e6b44c", "#fbf1da", 0.1, 0.1, 0.0035, 0.0, 0.3, axes="XZ"),
    "cab": F("cab", "#7d9c78", 0.6),
    "cab2": F("cab2", "#89a883", 0.6),
    "top": N("top", "#cf7850", "#d98660", (60, 60, 60), 2, 0.4),
    "brass": F("brass", "#d9ab55", 0.3),
    "steel": F("steel", "#c9cbc9", 0.3),
    "steel2": F("steel2", "#8f9493", 0.3),
    "dark": F("dark", "#3a3532", 0.5),
    "glass": F("glass", "#54605e", 0.2),
    "enamel": F("enamel", "#fdf6e4", 0.3),
    "mint": F("mint", "#a9d3c4", 0.3),
    "wood": N("wood", "#9a6236", "#b67a48", (3, 38, 38), 4, 0.6),
    "wood_v": N("wood_v", "#9a6236", "#b67a48", (38, 38, 3), 4, 0.6),
    "honey": N("honey", "#cf9a58", "#dfb072", (38, 4, 38), 4, 0.6),
    "honey_v": N("honey_v", "#cf9a58", "#dfb072", (38, 38, 4), 4, 0.6),
    "red": F("red", "#cf4433", 0.4),
    "bag": N("bag", "#c13a2c", "#cf4838", (90, 90, 90), 2, 0.9),
    "bag_d": F("bag_d", "#7d2219", 0.8),
    "blue": F("blue", "#3d8494", 0.4),
    "navy": F("navy", "#3e5d8a", 0.4),
    "paper": F("paper", "#ffffff", 0.9),
    "lemon": F("lemon", "#f7cf4a", 0.5),
    "leaf": N("leaf", "#55803f", "#74a052", (14, 14, 14), 2, 0.7),
    "leaf2": N("leaf2", "#3f6d3c", "#5b8a48", (14, 14, 14), 2, 0.7),
    "gumleaf": N("gumleaf", "#6d8f63", "#8dab74", (9, 9, 9), 3, 0.8),
    "bark": N("bark", "#e9ddcb", "#cbb79d", (9, 9, 3), 3, 0.9),
    "terra": F("terra", "#c9683f", 0.8),
    "soil": F("soil", "#5b4232", 1.0),
    "grass": N("grass", "#87a953", "#a0be63", (9, 9, 9), 5, 0.9),
    "fence": None,
    "plinth": N("plinth", "#a7764a", "#b98757", (2, 30, 30), 3, 0.6),
    "vinyl": F("vinyl", "#e2bb4e", 0.4),
    "formica": N("formica", "#f3ead6", "#e9dcc2", (26, 26, 26), 3, 0.3),
    "cloth": F("cloth", "#fbf3e2", 0.9),
    "check": lib.brick_mat("check", "#fbf3e2", "#fbf3e2", "#cf5a48", 0.045, 0.045, 0.007, 0.0, 0.9, axes="XZ"),
    "skin": F("skin", "#e9b795", 0.8),
    "cheek": F("cheek", "#dd8f78", 0.8),
    "hair": F("hair", "#dcd6cc", 0.9),
    "cardi": N("cardi", "#8f6fa0", "#9b7cac", (60, 60, 60), 1, 0.9),
    "dress": F("dress", "#f3e4d2", 0.9),
    "straw": lib.brick_mat("straw", "#efd48c", "#e8ca7c", "#cfae62", 0.03, 0.012, 0.002, 0.5, 0.9, axes="XZ"),
    "band": F("band", "#2f8f8a", 0.7),
    "glove": F("glove", "#3f9a90", 0.9),
    "cuff": F("cuff", "#f0e2c0", 0.9),
    "eye": F("eye", "#2f2622", 0.3),
}


def boards(name, cols, w, axes, line):
    """Boards that each have their own colour and grain."""
    m = lib.brick_mat(name, cols[0], cols[1], line, 1.35, w, 0.0022, 0.37, 0.5, axes=axes)
    nt = m.node_tree
    bsdf, br = nt.nodes["Principled BSDF"], nt.nodes["Brick Texture"]
    tc = nt.nodes["Texture Coordinate"]
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (2.2, 42, 42) if axes[0] == "X" else (42, 42, 2.2)
    no = nt.nodes.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = 1
    no.inputs["Detail"].default_value = 5
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "OVERLAY"
    mix.inputs[0].default_value = 0.42
    nt.links.new(tc.outputs["Object"], mp.inputs[0])
    nt.links.new(mp.outputs[0], no.inputs["Vector"])
    nt.links.new(br.outputs["Color"], mix.inputs[6])
    nt.links.new(no.outputs["Fac"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return m


M["floor"] = boards("floor", ("#c98d55", "#b3743f"), 0.115, "XY", "#6d4426")
M["fence"] = boards("fence", ("#cdb795", "#b8a07c"), 4.0, "ZX", "#8a7557")

X0, X1, Y0, Y1, H, T = -2.1, 2.1, -1.8, 1.8, 2.5, 0.1
YN = 5.15   # the back of Val's strip
FY = 3.7    # the fence
room, movers = [], []


def add(o, grp="core", gloss=0.0, dens=1.0, to=None, g=None):
    grp = g or grp
    o["grp"], o["gloss"], o["dens"] = grp, gloss, dens
    (room if to is None else to).append(o)
    return o


def fine(first):
    """Everything added since `first` is seen close up: keep every curve (scripts/assets.mjs leaves BASE_fine alone)."""
    for o in room[first:]:
        if o["grp"] == "core":
            o["grp"] = "fine"


def rb(*a, r=0.008, seg=2, g="core", gloss=0.0, dens=1.0, to=None):
    """rb(x0, y0, z0, x1, y1, z1, material)"""
    return add(lib.rbox("b", *a, r=r, seg=seg), g, gloss, dens, to)


def bx(*a, g="core", gloss=0.0, dens=1.0):
    return add(lib.box("b", *a), g, gloss, dens)


def la(profile, x, y, z, m, g="core", gloss=0.0, dens=1.0, seg=28, to=None):
    return add(lib.lathe("l", profile, x, y, z, m, seg), g, gloss, dens, to)


def tu(pts, r, m, g="core", gloss=0.0, dens=1.0, res=4, cyclic=False, sides=2, to=None):
    return add(lib.tube("t", pts, r, m, res, cyclic, sides), g, gloss, dens, to)


def bl(x, y, z, r, m, g="core", gloss=0.0, dens=1.0, to=None, **kw):
    return add(lib.ball("s", x, y, z, r, m, **kw), g, gloss, dens, to)


# ================================================================== the base it all stands on
rb(X0 - T - 0.12, Y0 - T - 0.12, -0.34, X1 + T + 0.12, YN + 0.12, -0.10, M["plinth"], r=0.03, seg=3, dens=0.5)
bx(X0 - T, Y0 - T, -0.12, X1 + T, Y1 + T, -0.004, M["cut"], dens=0.8)
bx(X0, Y0, -0.02, X1, Y1, 0.0, M["floor"], gloss=0.22, dens=1.25)
bx(X0 - T, Y1 + T, -0.12, X1 + T, YN, -0.02, M["grass"], dens=0.8)

# ================================================================== walls (each sinks on its own)
WX0, WX1, WZ0, WZ1 = -0.62, 1.02, 1.04, 2.06
wn = lib.cut(lib.box("wn", X0 - T, Y1, 0, X1 + T, Y1 + T, H, M["wall"]), WX0, Y1 - 0.1, WZ0, WX1, Y1 + T + 0.1, WZ1)
add(wn, "n")
bx(X0 - T, Y0 - T, 0, X1 + T, Y0, H, M["sage"], g="s")
bx(X1, Y0, 0, X1 + T, Y1, H, M["wall"], g="e")
DY0, DY1, DZ = -1.3, -0.45, 2.04
bx(X0 - T, Y0, 0, X0, Y1, H, M["wall"], g="w")
# painted timber caps: the cut edge of the model
for g, a in {"n": (X0 - T, Y1, X1 + T, Y1 + T), "s": (X0 - T, Y0 - T, X1 + T, Y0), "e": (X1, Y0, X1 + T, Y1),
             "w": (X0 - T, Y0, X0, Y1)}.items():
    rb(a[0] - 0.006, a[1] - 0.006, H, a[2] + 0.006, a[3] + 0.006, H + 0.025, M["cut"], g=g, r=0.006, dens=0.5)
# lining boards to dado height, a rail and a skirting, on the west and east walls
for g, x, s in (("w", X0, 1), ("e", X1, -1)):
    spans = [(Y0, DY0 - 0.08), (DY1 + 0.08, Y1)] if g == "w" else [(Y0, Y1)]
    for a, b in spans:
        x2 = x + s * 0.012
        bx(min(x, x2), a, 0, max(x, x2), b, 1.0, M["panel_x"], g=g)
        x3 = x + s * 0.03
        rb(min(x, x3), a, 1.0, max(x, x3), b, 1.045, M["trim"], g=g, r=0.01)
        rb(min(x, x3), a, 0, max(x, x3), b, 0.12, M["trim"], g=g, r=0.008)
bx(X0, Y0, 0, X1, Y0 + 0.012, 1.0, M["panel_y"], g="s")
rb(X0, Y0, 1.0, X1, Y0 + 0.03, 1.045, M["trim"], g="s", r=0.01)
rb(X0, Y0, 0, X1, Y0 + 0.03, 0.12, M["trim"], g="s", r=0.008)

# the hall door: four panels, in a proper architrave
dm = F("door", "#4f9a90", 0.5)
dm2 = F("door2", "#469086", 0.5)
rb(X0 - 0.02, DY0, 0.005, X0 + 0.022, DY1, DZ, dm, g="w", r=0.004, gloss=0.25)
ymid = (DY0 + DY1) / 2
for a, b in ((DY0 + 0.1, ymid - 0.045), (ymid + 0.045, DY1 - 0.1)):
    for z0, z1 in ((0.2, 0.86), (1.02, 1.9)):
        rb(X0 + 0.018, a, z0, X0 + 0.028, b, z1, dm2, g="w", r=0.008, seg=2, gloss=0.25)
        rb(X0 + 0.02, a + 0.035, z0 + 0.035, X0 + 0.037, b - 0.035, z1 - 0.035, dm, g="w", r=0.012, gloss=0.25)
for a, b in ((DY0 - 0.085, DY0), (DY1, DY1 + 0.085)):
    rb(X0, a, 0, X0 + 0.036, b, DZ, M["trim"], g="w", r=0.01)
rb(X0, DY0 - 0.1, DZ, X0 + 0.042, DY1 + 0.1, DZ + 0.1, M["trim"], g="w", r=0.01)
bl(X0 + 0.075, DY1 - 0.07, 0.98, 0.028, M["brass"], g="w", gloss=0.9)
la([(0.0, 0), (0.026, 0), (0.026, 0.004), (0, 0.004)], X0 + 0.036, DY1 - 0.07, 0.976, M["brass"], g="w")

# ================================================================== window: a wide clear pane between two narrow ones
wf = Y1 + 0.03
for x0, x1 in ((WX0, WX0 + 0.05), (WX1 - 0.05, WX1), (-0.3, -0.26), (0.66, 0.70)):
    rb(x0, wf - 0.004, WZ0, x1, wf + 0.049, WZ1, M["trim"], g="n", r=0.006)
for z0, z1 in ((WZ0, WZ0 + 0.05), (WZ1 - 0.05, WZ1)):
    rb(WX0, wf, z0, WX1, wf + 0.045, z1, M["trim"], g="n", r=0.006)
for a, b in ((WX0 + 0.05, -0.3), (0.70, WX1 - 0.05)):
    rb(a, wf + 0.01, 1.53, b, wf + 0.035, 1.555, M["trim"], g="n", r=0.004)
rb(WX0 - 0.08, Y1 - 0.09, WZ0 - 0.035, WX1 + 0.08, Y1 + 0.03, WZ0, M["trim"], g="n", r=0.012)
for a, b in ((WX0 - 0.075, WX0), (WX1, WX1 + 0.075)):
    rb(a, Y1 - 0.025, WZ0, b, Y1, WZ1, M["trim"], g="n", r=0.008)
rb(WX0 - 0.09, Y1 - 0.03, WZ1, WX1 + 0.09, Y1, WZ1 + 0.085, M["trim"], g="n", r=0.008)
# cafe curtains: a gathered pelmet and two tied sides
curt = lib.brick_mat("curt", "#fffaf0", "#fffaf0", "#e58a6b", 0.07, 0.07, 0.006, 0.0, 0.9, axes="XZ")
tu([(WX0 - 0.13, Y1 - 0.075, 2.172), (0.2, Y1 - 0.075, 2.172), (WX1 + 0.13, Y1 - 0.075, 2.172)], 0.009, M["brass"], "n", 0.8)


def pelmet(u, v):
    x = WX0 - 0.08 + u * (WX1 - WX0 + 0.16)
    return (x, Y1 - 0.075 + 0.022 * math.sin(u * 60) * (0.5 + v), 2.155 - v * (0.24 + 0.018 * math.sin(u * 60 + 1)))


def side(s, u, v):
    xe = WX0 - 0.09 if s < 0 else WX1 + 0.09
    pinch = 1 - 0.62 * math.exp(-((v - 0.68) / 0.2) ** 2)
    wd = 0.27 * pinch
    return (xe - s * wd * u, Y1 - 0.06 + 0.02 * math.sin(u * 26) * pinch, 2.14 - v * 1.12)


add(lib.sheet("pelmet", pelmet, 96, 3, curt), "n")
for s in (-1, 1):
    add(lib.sheet("curtain", lambda u, v, s=s: side(s, u, v), 26, 14, curt), "n")
    xe = WX0 - 0.04 if s < 0 else WX1 + 0.04
    rb(xe - 0.065, Y1 - 0.09, 1.355, xe + 0.065, Y1 - 0.03, 1.385, M["red"], g="n", r=0.01)

# ================================================================== the bench along the north wall
BX0, BX1, BY = -1.46, 1.28, Y1 - 0.6
bx(BX0, BY + 0.07, 0, BX1, Y1 - 0.02, 0.1, M["dark"])
rb(BX0, BY + 0.03, 0.1, BX1, Y1 - 0.005, 0.86, M["cab"], r=0.004)
rb(BX0 - 0.005, BY - 0.012, 0.86, BX1 + 0.02, Y1 - 0.002, 0.9, M["top"], r=0.012, seg=3, gloss=0.4)
rb(BX0, Y1 - 0.022, 0.9, BX1 + 0.02, Y1 - 0.002, 0.915, M["top"], r=0.004)


def door(x0, x1, z0, z1, y, knob=None, drawer=False, g="core"):
    """A framed door with a sunk panel and a brass knob."""
    rb(x0, y - 0.02, z0, x1, y, z1, M["cab2"], r=0.004, gloss=0.18, g=g)
    if not drawer:
        rb(x0 + 0.055, y - 0.022, z0 + 0.055, x1 - 0.055, y - 0.0195, z1 - 0.055, M["cab"], r=0.001, seg=1, g=g)
        for a in ((x0 + 0.05, z0 + 0.05, x1 - 0.05, z0 + 0.058), (x0 + 0.05, z1 - 0.058, x1 - 0.05, z1 - 0.05),
                  (x0 + 0.05, z0 + 0.05, x0 + 0.058, z1 - 0.05), (x1 - 0.058, z0 + 0.05, x1 - 0.05, z1 - 0.05)):
            rb(a[0], y - 0.027, a[1], a[2], y - 0.0195, a[3], M["cab2"], r=0.003, seg=1, g=g)
    if knob:
        bl(knob[0], y - 0.04, knob[1], 0.016, M["brass"], gloss=0.9, seg=12, g=g)


w = (BX1 - BX0) / 6
for i in range(6):
    a, b = BX0 + i * w + 0.008, BX0 + (i + 1) * w - 0.008
    if i in (0, 5):  # a stack of drawers at each end
        for z0, z1 in ((0.12, 0.37), (0.385, 0.62), (0.635, 0.845)):
            door(a, b, z0, z1, BY + 0.03, ((a + b) / 2, (z0 + z1) / 2), True)
    else:
        door(a, b, 0.12, 0.845, BY + 0.03, ((b - 0.03) if i % 2 else (a + 0.03), 0.72))
# splashback
for a, b, t in ((X0, WX0 - 0.075, 1.5), (WX0 - 0.075, WX1 + 0.075, WZ0 - 0.035), (WX1 + 0.075, BX1 + 0.04, 1.5)):
    bx(a, Y1 - 0.008, 0.9, b, Y1, t, M["tile"], g="n", gloss=0.45, dens=1.3)

# sink: a pressed-steel top with a real bowl, a drainer, a swan-neck tap
SX0, SX1, SY0, SY1 = -0.22, 0.72, BY + 0.09, Y1 - 0.1
top = next(o for o in room if o.data.materials and o.data.materials[0] == M["top"])
cab = next(o for o in room if o.data.materials and o.data.materials[0] == M["cab"])
for o in (top, cab):
    lib.cut(o, 0.19, SY0 + 0.04, 0.7, 0.67, SY1 - 0.03, 1.2)
rim = add(lib.rbox("rim", SX0, SY0, 0.895, SX1, SY1, 0.908, M["steel"], r=0.005), gloss=0.9)
lib.cut(rim, 0.2, SY0 + 0.05, 0.7, 0.66, SY1 - 0.04, 1.2)


def bowl(u, v):
    """The bowl: a rounded square going down, then in to the plughole."""
    a = 2 * math.pi * u
    k = min(1, v / 0.55)
    d = max(0, (v - 0.55) / 0.45)
    c, q = math.cos(a), math.sin(a)
    sq = (abs(c) ** 7 + abs(q) ** 7) ** (-1 / 7)
    m = (1 - 0.05 * k) * (1 - d)
    return (0.43 + (0.233 * m) * c * sq, (SY0 + SY1 + 0.01) / 2 + (0.5 * (SY1 - SY0 - 0.09) + 0.003) * m * q * sq, 0.905 - 0.155 * k ** 0.8 - 0.004 * d)


add(lib.sheet("bowl", bowl, 32, 9, M["steel"], 0.002), gloss=0.7)
la([(0, 0), (0.03, 0), (0.03, 0.003), (0, 0.003)], 0.43, BY + 0.295, 0.748, M["steel2"])
for i in range(7):
    rb(SX0 + 0.03, SY0 + 0.05 + i * 0.055, 0.907, 0.16, SY0 + 0.062 + i * 0.055, 0.911, M["steel"], r=0.002, seg=1, gloss=0.9)
tu([(0.43, Y1 - 0.075, 0.9), (0.43, Y1 - 0.075, 1.09), (0.43, Y1 - 0.12, 1.17), (0.43, Y1 - 0.2, 1.17), (0.43, Y1 - 0.235, 1.1)],
   0.011, M["steel"], gloss=1.0, sides=4, res=8)
for s, m in ((-1, M["red"]), (1, M["navy"])):
    la([(0.016, 0), (0.016, 0.035), (0.0, 0.04)], 0.43 + s * 0.09, Y1 - 0.075, 0.905, M["steel"], gloss=0.9, seg=14)
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        tu([(0.43 + s * 0.09, Y1 - 0.075, 0.95), (0.43 + s * 0.09 + 0.03 * math.cos(a), Y1 - 0.075 + 0.03 * math.sin(a), 0.95)],
           0.005, M["steel"], gloss=0.9, sides=1)
    bl(0.43 + s * 0.09, Y1 - 0.075, 0.955, 0.008, m, seg=10)

CUP = [(0, 0), (0.026, 0), (0.03, 0.004), (0.038, 0.03), (0.042, 0.075), (0.039, 0.075), (0.035, 0.03), (0.0, 0.008)]
PLATE = [(0, 0), (0.06, 0), (0.115, 0.014), (0.12, 0.017), (0.114, 0.018), (0.06, 0.005), (0, 0.005)]


def plate_up(x, y, z, r, tilt, axis, g="core", blue=True, dens=1.0):
    """A plate standing on edge, with the blue rim."""
    parts = [lib.lathe("plate", [(a * r / 0.12, h) for a, h in PLATE], 0, 0, 0, M["enamel"], 32)]
    if blue:
        parts.append(lib.lathe("prim", [(r * 0.86, 0.0105), (r * 0.97, 0.0178), (r * 0.965, 0.0188), (r * 0.86, 0.0116)], 0, 0, 0, M["navy"], 32))
    for o in parts:
        o.rotation_euler = (0, math.pi / 2 - tilt, 0) if axis == "x" else (math.pi / 2 - tilt, 0, 0)
        if axis == "-x":
            o.rotation_euler = (0, -(math.pi / 2 - tilt), 0)
        o.location = (x, y, z + r)
        add(o, g, 0.5, dens)


# one plate, one cup, on the drainer
plate_up(-0.1, BY + 0.24, 0.915, 0.1, 0.18, "x")
for s in (-1, 1):
    tu([(-0.16, BY + 0.24 + s * 0.05, 0.912), (-0.12, BY + 0.24 + s * 0.05, 0.99), (-0.06, BY + 0.24 + s * 0.05, 0.912)], 0.004, M["steel"], gloss=0.8, sides=1)
la(CUP, 0.05, BY + 0.27, 0.912, M["mint"], gloss=0.5, seg=20)

# overhead cupboards
UX1 = WX0 - 0.16
rb(X0 + 0.01, Y1 - 0.31, 1.52, UX1, Y1, 2.24, M["cab"], g="n", r=0.006)
rb(X0 + 0.005, Y1 - 0.35, 2.24, UX1 + 0.02, Y1, 2.275, M["cab2"], g="n", r=0.008)
uw = (UX1 - X0 - 0.01) / 3
for i in range(3):
    a = X0 + 0.01 + i * uw
    door(a + 0.007, a + uw - 0.007, 1.535, 2.225, Y1 - 0.31, (a + (uw - 0.035 if i != 2 else 0.035), 1.62), g="n")

# ---- cooker: cream enamel, solid hotplates, a tea towel over the rail
KX0, KX1, KY = -2.07, -1.49, BY - 0.02
rb(KX0, KY, 0.05, KX1, Y1 - 0.03, 0.89, M["enamel"], r=0.02, seg=4, gloss=0.6)
rb(KX0, Y1 - 0.07, 0.88, KX1, Y1 - 0.03, 1.12, M["enamel"], r=0.02, seg=4, gloss=0.6)
rb(KX0 + 0.02, KY + 0.02, 0.888, KX1 - 0.02, Y1 - 0.08, 0.898, M["steel2"], r=0.004, gloss=0.6)
for x in (KX0 + 0.16, KX1 - 0.16):
    for y in (KY + 0.15, KY + 0.4):
        la([(0, 0), (0.085, 0), (0.085, 0.01), (0.078, 0.014), (0, 0.014)], x, y, 0.896, M["dark"], gloss=0.15)
        la([(0.05, 0.0141), (0.054, 0.0155), (0.058, 0.0141)], x, y, 0.896, M["steel2"], seg=24)
rb(KX0 + 0.06, KY - 0.018, 0.2, KX1 - 0.06, KY + 0.01, 0.68, M["enamel"], r=0.015, seg=3, gloss=0.6)
rb(KX0 + 0.13, KY - 0.022, 0.3, KX1 - 0.13, KY - 0.01, 0.54, M["glass"], r=0.02, gloss=1.0)
tu([(KX0 + 0.1, KY - 0.015, 0.63), (KX0 + 0.1, KY - 0.055, 0.635), ((KX0 + KX1) / 2, KY - 0.058, 0.635), (KX1 - 0.1, KY - 0.055, 0.635), (KX1 - 0.1, KY - 0.015, 0.63)],
   0.009, M["steel"], gloss=1.0)
for i in range(5):
    x = KX0 + 0.09 + i * 0.1
    o = la([(0, 0), (0.024, 0), (0.02, 0.022), (0, 0.024)], 0, 0, 0, M["dark"], gloss=0.4, seg=16)
    o.rotation_euler, o.location = (math.pi / 2, 0, 0), (x, KY + 0.002, 0.78)


def towel(u, v):
    x = KX0 + 0.2 + u * 0.24
    a = v * 1.5 - 0.5
    fold = 0.007 * math.sin(u * 13 + 1) * abs(a)
    y = KY - 0.058 + (0.016 if a < 0 else -0.016) * min(1, abs(a) * 9) + (-fold if a > 0 else 0)
    return (x, y, 0.648 - abs(a) * 0.33 + (0.0 if abs(a) > 0.08 else -0.004))


add(lib.sheet("towel", towel, 16, 20, M["check"], 0.006))

# ---- on the bench: kettle, mug, toaster, canisters, lemons
KTX, KTY = -1.27, 1.52
la([(0, 0), (0.085, 0), (0.095, 0.012), (0.09, 0.08), (0.066, 0.135), (0.045, 0.15), (0.045, 0.156), (0.02, 0.166), (0, 0.168)], KTX, KTY, 0.902, M["red"], gloss=0.8)
bl(KTX, KTY, 1.082, 0.014, M["dark"], seg=12)
tu([(KTX - 0.07, KTY, 1.02), (KTX - 0.06, KTY, 1.1), (KTX, KTY, 1.135), (KTX + 0.06, KTY, 1.1), (KTX + 0.07, KTY, 1.02)], 0.009, M["dark"], res=6)
tu([(KTX + 0.07, KTY - 0.03, 0.97), (KTX + 0.115, KTY - 0.05, 1.0), (KTX + 0.13, KTY - 0.057, 1.045)], 0.014, M["red"], gloss=0.8, sides=3)
MX, MY = -0.93, 1.36
n0 = len(room)
la([(0, 0), (0.044, 0), (0.05, 0.006), (0.05, 0.112), (0.047, 0.115), (0.044, 0.112), (0.044, 0.02), (0, 0.016)], MX, MY, 0.902, M["blue"], gloss=0.6, dens=1.5, seg=40)
tu([(MX + 0.047, MY + 0.008, 0.99), (MX + 0.085, MY + 0.02, 0.985), (MX + 0.088, MY + 0.02, 0.945), (MX + 0.047, MY + 0.008, 0.925)], 0.0075, M["blue"], gloss=0.6, sides=3, res=6)


def band(rr, z0, z1, a0, a1, name, x=MX, y=MY, n=20):
    v, f, uv = [], [], []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        for z in (z0, z1):
            v.append((x + rr * math.cos(a), y + rr * math.sin(a), z))
    for i in range(n):
        f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    o = lib._new_mesh(name, v, f)
    l = o.data.uv_layers.new(name="UVMap")
    for p in o.data.polygons:
        for li in p.loop_indices:
            vi = o.data.loops[li].vertex_index
            l.data[li].uv = ((vi // 2) / n, vi % 2)
    return o


mb = band(0.0504, 0.935, 0.982, -158, -22, "mugband")
mb.data.materials.append(M["paper"])
add(mb, dens=2)
fine(n0)
pics = [band(0.0507, 0.935, 0.982, -158, -22, "PIC_mug")]
rb(-0.72, 1.5, 0.915, -0.46, 1.66, 1.09, M["steel"], r=0.035, seg=5, gloss=1.0)
rb(-0.725, 1.495, 0.902, -0.455, 1.665, 0.925, M["dark"], r=0.008)
for y in (1.55, 1.61):
    rb(-0.69, y - 0.012, 1.086, -0.49, y + 0.012, 1.0925, M["dark"], r=0.004)
rb(-0.455, 1.565, 1.0, -0.435, 1.595, 1.015, M["dark"], r=0.004)
for i, (r_, h, m) in enumerate([(0.055, 0.17, "mint"), (0.05, 0.14, "mint"), (0.045, 0.11, "mint")]):
    x = 0.82 + i * 0.115 - 0.02
    la([(0, 0), (r_, 0), (r_, h), (0, h)], x, 1.68, 0.902, M[m], gloss=0.4, seg=24)
    la([(0, 0), (r_ + 0.004, 0), (r_ + 0.004, 0.018), (r_ - 0.01, 0.026), (0, 0.028)], x, 1.68, 0.902 + h, M["honey"], seg=24)
    bl(x, 1.68, 0.902 + h + 0.034, 0.01, M["honey"], seg=10)
LX, LY = 1.02, 1.4
la([(0, 0), (0.05, 0), (0.055, 0.008), (0.12, 0.05), (0.145, 0.075), (0.138, 0.075), (0.11, 0.05), (0.05, 0.016), (0, 0.014)], LX, LY, 0.902, M["wood"], gloss=0.2)
for i, (dx, dy, dz) in enumerate([(-0.05, -0.02, 0.055), (0.05, -0.03, 0.055), (0.0, 0.055, 0.055), (0.005, 0.0, 0.105)]):
    o = bl(LX + dx, LY + dy, 0.902 + dz, 0.042, M["lemon"], scale=(1.18, 0.95, 0.95), gloss=0.3, seg=18)
    bl(LX + dx + 0.05, LY + dy, 0.902 + dz, 0.008, M["lemon"], seg=8)
# herbs on the sill
for x, m in ((-0.46, "terra"), (0.86, "mint")):
    la([(0, 0), (0.035, 0), (0.048, 0.07), (0.052, 0.07), (0.052, 0.085), (0.044, 0.085), (0.042, 0.075), (0, 0.072)], x, Y1 - 0.03, WZ0, M[m], g="n", gloss=0.1, seg=20)
    for i in range(14):
        a, e = rnd.uniform(0, 6.28), rnd.uniform(0.2, 1)
        hh = rnd.uniform(0.05, 0.13)
        px, py = x + 0.055 * e * math.cos(a), Y1 - 0.03 + 0.03 * e * math.sin(a)
        bl(px, py, WZ0 + 0.08 + hh, 0.019, M["leaf"], g="n", scale=(1.1, 0.8, 0.5), seg=8)
        tu([(x, Y1 - 0.03, WZ0 + 0.07), (px, py, WZ0 + 0.08 + hh)], 0.002, M["leaf2"], g="n", sides=0, res=1)

# ================================================================== fridge: round-shouldered, a chrome handle, two magnets
FX0, FX1, FY0, FY1, FZ = 1.38, 2.05, 1.08, 1.75, 1.72
rb(FX0, FY0 + 0.07, 0.05, FX1, FY1, FZ, M["enamel"], r=0.09, seg=7, gloss=0.5)
rb(FX0, FY0, 0.1, FX1, FY0 + 0.075, FZ - 0.005, M["enamel"], r=0.05, seg=6, gloss=0.6)
for x in (FX0 + 0.08, FX1 - 0.08):
    for y in (FY0 + 0.14, FY1 - 0.08):
        la([(0, 0), (0.02, 0), (0.02, 0.06), (0, 0.06)], x, y, 0, M["dark"], seg=12)
bx(FX0 + 0.01, FY0 - 0.001, 1.175, FX1 - 0.01, FY0 + 0.01, 1.182, M["steel2"])
for z0, z1 in ((0.78, 1.1), (1.25, 1.5)):
    tu([(FX1 - 0.075, FY0, z0), (FX1 - 0.075, FY0 - 0.04, z0 + 0.03), (FX1 - 0.075, FY0 - 0.045, (z0 + z1) / 2), (FX1 - 0.075, FY0 - 0.04, z1 - 0.03), (FX1 - 0.075, FY0, z1)],
       0.011, M["steel"], gloss=1.0, sides=3, res=6)


def pic(name, x, y, z, w, h, facing, paper=0.0, g=None, rot=None):
    """Blank paper (baked) with a printable plane just proud of it."""
    rz = {"s": 0, "n": math.pi}[facing]
    s = -1 if facing == "s" else 1
    rb(x - w / 2 - paper, min(y, y + s * 0.003), z - h / 2 - paper, x + w / 2 + paper, max(y, y + s * 0.003), z + h / 2 + paper, M["paper"], r=0.001, seg=1, g=g or "core", dens=1.5)
    p = lib.plane("PIC_" + name, x, y + s * 0.0045, z, w, h, None, rot=(math.pi / 2, 0, rz))
    if g:
        p["wall"] = g
    pics.append(p)


PHX, PHZ = 1.64, 1.44
n0 = len(room)
pic("photo", PHX, FY0, PHZ, 0.25, 0.315, "s", 0.014)
pic("list", 1.545, FY0, 0.93, 0.2, 0.348, "s")
for x, z, m in ((PHX, PHZ + 0.165, "blue"), (1.545, 1.095, "red")):
    o = la([(0, 0), (0.018, 0), (0.016, 0.01), (0, 0.012)], 0, 0, 0, M[m], gloss=0.6, seg=16)
    o.rotation_euler, o.location = (math.pi / 2, 0, 0), (x, FY0 - 0.004, z)

fine(n0)
# ================================================================== table, chairs, rug
TX, TY = 0.02, -0.5
for i in range(9):  # a braided oval rug
    k = 1 - i / 9.2
    c = [("rug_a", "#c8573f"), ("rug_b", "#f0dcb4"), ("rug_c", "#4f8f8c"), ("rug_b", "#f0dcb4"), ("rug_d", "#e0a745")][i % 5]
    pts = [(TX + 1.12 * k * math.cos(a), TY + 0.82 * k * math.sin(a), 0.006) for a in [2 * math.pi * j / 28 for j in range(28)]]
    o = tu(pts, 0.053, F(c[0], c[1], 0.95), cyclic=True, res=1, sides=1)
    for v in o.data.vertices:
        v.co.z = 0.012 + (v.co.z - 0.006) * 0.2
rb(TX - 0.58, TY - 0.38, 0.715, TX + 0.58, TY + 0.38, 0.75, M["formica"], r=0.012, seg=3, gloss=0.5, dens=1.1)
o = lib.rbox("edge", TX - 0.588, TY - 0.388, 0.722, TX + 0.588, TY + 0.388, 0.744, M["steel"], r=0.008)
add(o, gloss=1.0)
for sx in (-1, 1):
    for sy in (-1, 1):
        tu([(TX + sx * 0.5, TY + sy * 0.3, 0.72), (TX + sx * 0.53, TY + sy * 0.33, 0.3), (TX + sx * 0.55, TY + sy * 0.35, 0.004)], 0.015, M["steel"], gloss=1.0, sides=3)
        la([(0, 0), (0.02, 0), (0.02, 0.02), (0, 0.02)], TX + sx * 0.55, TY + sy * 0.35, 0.0, M["dark"], seg=12)


def chair(cx, cy, ang, seat="vinyl"):
    """A chrome-tube kitchen chair with a padded seat; ang turns it (0: you'd sit facing north)."""
    parts = []
    n0 = len(room)
    rb(-0.2, -0.19, 0.43, 0.2, 0.2, 0.475, M[seat], r=0.022, seg=4, gloss=0.35)
    rb(-0.185, -0.232, 0.66, 0.185, -0.202, 0.86, M[seat], r=0.03, seg=4, gloss=0.35)
    for s in (-1, 1):
        tu([(s * 0.17, 0.19, 0.004), (s * 0.175, 0.185, 0.25), (s * 0.18, 0.16, 0.42), (s * 0.18, 0.0, 0.425), (s * 0.18, -0.15, 0.43),
            (s * 0.18, -0.2, 0.52), (s * 0.18, -0.24, 0.85)], 0.0115, M["steel"], gloss=1.0, sides=3, res=5)
        tu([(s * 0.175, -0.15, 0.425), (s * 0.175, -0.18, 0.25), (s * 0.18, -0.22, 0.004)], 0.0115, M["steel"], gloss=1.0, sides=3)
    parts = room[n0:]
    c, s = math.cos(ang), math.sin(ang)
    for o in parts:
        x, y, z = o.location
        o.location, o.rotation_euler = (cx + x * c - y * s, cy + x * s + y * c, z), (0, 0, ang)


chair(TX + 0.2, TY + 0.55, math.pi + 0.12)
chair(TX + 0.86, TY + 0.02, math.pi / 2 - 0.1)
chair(TX - 0.2, TY - 0.74, 0.35)  # pulled out, as if for you

# on the table: the card, a key, a cup and saucer, the paper
CX, CY = TX - 0.17, TY - 0.12
n0 = len(room)
card_paper = rb(CX - 0.105, CY - 0.069, 0.7515, CX + 0.105, CY + 0.069, 0.7535, M["paper"], r=0.0005, seg=1, dens=1.5)
cp = lib.plane("PIC_card", CX, CY, 0.7545, 0.21, 0.138, None, rot=(0, 0, 0))
pics.append(cp)
tu([(CX + 0.17, CY - 0.02, 0.756), (CX + 0.2, CY + 0.012, 0.756), (CX + 0.17, CY + 0.034, 0.756), (CX + 0.145, CY + 0.008, 0.756)], 0.004, M["brass"], gloss=1.0, cyclic=True, sides=1)
rb(CX + 0.165, CY - 0.09, 0.7515, CX + 0.175, CY - 0.018, 0.758, M["brass"], r=0.002, seg=1, gloss=1.0)
la([(0, 0), (0.045, 0), (0.078, 0.01), (0.08, 0.013), (0.045, 0.006), (0, 0.006)], TX + 0.32, TY + 0.02, 0.751, M["enamel"], gloss=0.6)
la(CUP, TX + 0.32, TY + 0.02, 0.757, M["enamel"], gloss=0.6)
la([(0, 0.0), (0.0385, 0.0)], TX + 0.32, TY + 0.02, 0.757 + 0.058, F("tea", "#8a5a34"), seg=20)
tu([(TX + 0.36, TY + 0.02, 0.82), (TX + 0.385, TY + 0.02, 0.81), (TX + 0.38, TY + 0.02, 0.785), (TX + 0.355, TY + 0.02, 0.782)], 0.005, M["enamel"], gloss=0.6)
fine(n0)
for i in range(3):
    news = rb(-0.13, -0.09, 0.7515 + i * 0.004, 0.13, 0.09, 0.755 + i * 0.004, F("news", "#e9e4d8", 0.95), r=0.001, seg=1)
    news.rotation_euler, news.location = (0, 0, 0.35 + i * 0.02), (news.location.x + TX + 0.2, news.location.y + TY - 0.2, news.location.z)
for i in range(6):
    l = bx(-0.105, 0.06 - i * 0.026, 0.7634, 0.105 - (0.03 * (i % 3)), 0.069 - i * 0.026, 0.7655, F("print", "#a19b90", 0.95), dens=2)
    l.rotation_euler, l.location = (0, 0, 0.39), (TX + 0.2 + (l.location.x * math.cos(0.39) - l.location.y * math.sin(0.39)),
                                                 TY - 0.2 + (l.location.x * math.sin(0.39) + l.location.y * math.cos(0.39)), l.location.z)

# ================================================================== east wall: the dresser and the good plates
EX, EY0, EY1 = X1 - 0.03, -1.16, 0.06
rb(EX - 0.4, EY0, 0.06, EX, EY1, 0.84, M["honey_v"], r=0.01)
rb(EX - 0.42, EY0 - 0.02, 0.84, EX, EY1 + 0.02, 0.87, M["honey"], r=0.012, gloss=0.25)
rb(EX - 0.38, EY0 + 0.02, 0, EX - 0.02, EY1 - 0.02, 0.07, M["wood"], r=0.006)
dw = (EY1 - EY0) / 3
for i in range(3):
    a, b = EY0 + i * dw + 0.02, EY0 + (i + 1) * dw - 0.02
    rb(EX - 0.415, a, 0.66, EX - 0.398, b, 0.81, M["honey"], r=0.006, gloss=0.2)
    rb(EX - 0.415, a, 0.1, EX - 0.398, b, 0.63, M["honey_v"], r=0.006, gloss=0.2)
    rb(EX - 0.419, a + 0.05, 0.15, EX - 0.414, b - 0.05, 0.58, M["wood_v"], r=0.002, seg=1)
    bl(EX - 0.43, (a + b) / 2, 0.735, 0.015, M["brass"], gloss=0.9, seg=12)
    bl(EX - 0.43, b - 0.035 if i != 2 else a + 0.035, 0.4, 0.013, M["brass"], gloss=0.9, seg=12)
for y in (EY0, EY1 - 0.025):
    rb(EX - 0.2, y, 0.87, EX, y + 0.025, 1.86, M["honey_v"], r=0.006)
rb(EX - 0.014, EY0 + 0.02, 0.87, EX, EY1 - 0.02, 1.84, F("dback", "#8fae9f", 0.8), r=0.001, seg=1)
rb(EX + 0.001, EY0, 0.02, EX + 0.013, EY1, 1.86, M["honey_v"], r=0.002, seg=1)
for z in (1.2, 1.52):
    rb(EX - 0.19, EY0 + 0.02, z, EX, EY1 - 0.02, z + 0.02, M["honey"], r=0.004)
rb(EX - 0.24, EY0 - 0.03, 1.86, EX, EY1 + 0.03, 1.9, M["honey"], r=0.014)
for z in (1.22, 1.54):
    for i in range(5):
        plate_up(EX - 0.075, EY0 + 0.15 + i * 0.23, z + 0.002, 0.105 if z < 1.5 else 0.11, 0.2, "-x")
    rb(EX - 0.12, EY0 + 0.03, z, EX - 0.11, EY1 - 0.03, z + 0.012, M["wood"], r=0.002, seg=1)
for i in range(6):
    y = EY0 + 0.12 + i * 0.196
    o = la(CUP, 0, 0, 0, M["enamel"] if i % 2 else M["mint"], gloss=0.5, seg=18)
    o.rotation_euler, o.location = (0.5, 0.35, 0), (EX - 0.15, y, 1.115)
    tu([(EX - 0.13, y + 0.02, 1.2), (EX - 0.13, y + 0.02, 1.185), (EX - 0.145, y + 0.01, 1.175)], 0.003, M["brass"], sides=1)
# the radio, and a jug of wattle
RY = -0.86
rb(EX - 0.31, RY - 0.17, 0.872, EX - 0.16, RY + 0.17, 1.07, F("radio", "#e88a5a", 0.4), r=0.035, seg=5, gloss=0.6)
rb(EX - 0.316, RY - 0.145, 0.9, EX - 0.304, RY + 0.03, 1.045, M["cloth"], r=0.01)
for i in range(8):
    rb(EX - 0.319, RY - 0.135, 0.912 + i * 0.0165, EX - 0.314, RY + 0.02, 0.917 + i * 0.0165, F("grille", "#b07c56"), r=0.001, seg=1)
for z in (0.93, 1.0):
    o = la([(0, 0), (0.028, 0), (0.024, 0.016), (0, 0.018)], 0, 0, 0, M["enamel"], gloss=0.6, seg=18)
    o.rotation_euler, o.location = (0, -math.pi / 2, 0), (EX - 0.308, RY + 0.095, z + 0.01)
JY = -0.2
la([(0, 0), (0.05, 0), (0.064, 0.05), (0.05, 0.12), (0.038, 0.16), (0.048, 0.18), (0.044, 0.18), (0.033, 0.16), (0, 0.15)], EX - 0.25, JY, 0.872, M["enamel"], gloss=0.6)
for i in range(9):
    a, l = rnd.uniform(0, 6.28), rnd.uniform(0.6, 1)
    tip = (EX - 0.27 + 0.12 * l * math.cos(a), JY + 0.17 * l * math.sin(a), 1.2 + 0.14 * rnd.random())
    tu([(EX - 0.25, JY, 1.03), ((EX - 0.26 + tip[0]) / 2, (JY + tip[1]) / 2, 1.16), tip], 0.0035, M["leaf2"], sides=1)
    for k in range(9):
        t = 0.4 + 0.075 * k
        bl(EX - 0.25 + (tip[0] - EX + 0.25) * t + rnd.uniform(-0.018, 0.018), JY + (tip[1] - JY) * t + rnd.uniform(-0.018, 0.018),
           1.03 + (tip[2] - 1.03) * (t + 0.08) + rnd.uniform(-0.012, 0.012), 0.0125, M["lemon"], seg=5)

# a rubber plant in the south-east corner
PX, PY = 1.72, -1.46
la([(0, 0), (0.12, 0), (0.15, 0.24), (0.165, 0.24), (0.165, 0.28), (0.145, 0.28), (0.14, 0.25), (0, 0.245)], PX, PY, 0, M["terra"], gloss=0.1)
la([(0, 0.0), (0.142, 0.0)], PX, PY, 0.256, M["soil"], seg=20)
for sx, sy, hh in ((0, 0, 1.25), (-0.07, 0.05, 0.95), (0.05, 0.06, 0.8)):
    tu([(PX, PY, 0.25), (PX + sx * 0.6, PY + sy * 0.6, 0.25 + hh * 0.5), (PX + sx, PY + sy, 0.25 + hh)], 0.011, M["leaf2"], sides=2)
    for k in range(int(hh * 11)):
        t = 0.25 + 0.75 * k / (hh * 11)
        a = k * 2.4 + sx * 30
        lx, ly, lz = PX + sx * t, PY + sy * t, 0.25 + hh * t
        ln = 0.19 * (1.15 - 0.5 * t)
        d = (math.cos(a), math.sin(a))
        if lx + d[0] * ln * 1.4 > X1 - 0.03 or ly + d[1] * ln * 1.4 < Y0 + 0.04:
            ln *= 0.55

        def leaf(u, v, lx=lx, ly=ly, lz=lz, ln=ln, d=d):
            wv = 0.055 * math.sin(math.pi * min(1, u ** 0.8)) * (v * 2 - 1)
            q = u * ln * 1.25
            return (lx + d[0] * q - d[1] * wv, ly + d[1] * q + d[0] * wv, lz + 0.09 * math.sin(u * 2.2) - 0.05 * u * u + abs(v * 2 - 1) * 0.012)
        add(lib.sheet("leaf", leaf, 5, 2, M["leaf"] if k % 3 else M["leaf2"], 0.002), gloss=0.45)

# ================================================================== south wall: the calendar, hooks, an apron
KAX, KAZ = -0.95, 1.5
pic("calendar", KAX, Y0 + 0.004, KAZ, 0.504, 0.7, "n", g="s")
bl(KAX, Y0 + 0.012, KAZ + 0.365, 0.009, M["steel"], g="s", seg=8)
tu([(KAX - 0.1, Y0 + 0.008, KAZ + 0.348), (KAX, Y0 + 0.01, KAZ + 0.363), (KAX + 0.1, Y0 + 0.008, KAZ + 0.348)], 0.002, M["dark"], g="s", sides=0)
rb(0.2, Y0, 1.66, 1.12, Y0 + 0.022, 1.74, M["honey"], g="s", r=0.008)
for i in range(4):
    x = 0.32 + i * 0.226
    tu([(x, Y0 + 0.02, 1.71), (x, Y0 + 0.07, 1.7), (x, Y0 + 0.08, 1.73)], 0.007, M["brass"], g="s", gloss=0.9)


def apron(u, v):
    wd = 0.15 + 0.13 * min(1, v * 2.2) ** 1.5
    return (0.546 + (u - 0.5) * 2 * wd * 0.8, Y0 + 0.055 + 0.02 * math.sin(u * 15 + v) * (0.3 + v), 1.7 - 0.12 * abs(u - 0.5) * (1 - v) - v * 0.72)


add(lib.sheet("apron", apron, 22, 10, lib.brick_mat("apron", "#5c8f9e", "#5c8f9e", "#f6ecd8", 0.06, 0.06, 0.005, 0.0, 0.9, axes="XZ"), 0.006), "s")
tu([(0.998, Y0 + 0.075, 1.72), (0.93, Y0 + 0.05, 1.5), (0.95, Y0 + 0.06, 1.4), (1.06, Y0 + 0.06, 1.4), (1.07, Y0 + 0.05, 1.5), (0.998, Y0 + 0.075, 1.72)], 0.006, M["honey"], g="s")


def bagcloth(u, v):
    a = 2 * math.pi * u
    k = math.sin(math.pi * (0.12 + 0.8 * v)) ** 0.6
    return (1.0 + 0.13 * k * math.cos(a), Y0 + 0.075 + 0.04 * k * math.sin(a), 1.42 - 0.3 * v)


add(lib.sheet("string", bagcloth, 24, 10, M["cloth"], 0.004), "s")

# west wall, over the dado: a round clock and a framed print
o = la([(0, 0), (0.145, 0), (0.15, 0.02), (0.14, 0.035), (0.13, 0.035), (0.128, 0.02), (0, 0.02)], 0, 0, 0, M["red"], g="w", gloss=0.6, seg=40)
CLY, CLZ = 0.28, 1.86
o.rotation_euler, o.location = (0, math.pi / 2, 0), (X0, CLY, CLZ)
o = la([(0, 0), (0.128, 0), (0.128, 0.004), (0, 0.004)], 0, 0, 0, M["enamel"], g="w", gloss=0.3, seg=40)
o.rotation_euler, o.location = (0, math.pi / 2, 0), (X0 + 0.02, CLY, CLZ)
for i in range(12):
    a = i * math.pi / 6
    bl(X0 + 0.025, CLY + 0.108 * math.sin(a), CLZ + 0.108 * math.cos(a), 0.006 if i % 3 else 0.01, M["dark"], g="w", scale=(0.3, 1, 1), seg=8)
for deg, ln, wd in ((230, 0.06, 0.008), (240, 0.095, 0.005)):  # twenty to eight
    a = math.radians(deg)  # clockwise from twelve, seen from inside the room (looking west: north is to the right)
    tu([(X0 + 0.028, CLY, CLZ), (X0 + 0.028, CLY + ln * math.sin(a), CLZ + ln * math.cos(a))], wd / 2 + 0.001, M["dark"], g="w", sides=1)
rb(X0, 0.62, 1.38, X0 + 0.022, 1.06, 1.94, M["honey"], g="w", r=0.008)
rb(X0 + 0.018, 0.655, 1.415, X0 + 0.024, 1.025, 1.905, M["cloth"], g="w", r=0.001, seg=1)
for i, (cy, cz, rr, m) in enumerate([(0.84, 1.62, 0.1, "lemon"), (0.79, 1.72, 0.06, "terra"), (0.9, 1.76, 0.045, "mint")]):
    bl(X0 + 0.025, cy, cz, rr, M[m], g="w", scale=(0.03, 1, 1), seg=24)
rb(X0 + 0.024, 0.835, 1.46, X0 + 0.027, 0.845, 1.6, M["leaf2"], g="w", r=0.001, seg=1)
# shoes and a mat by the hall door
rb(X0 + 0.08, DY0 + 0.06, 0.0, X0 + 0.52, DY1 - 0.04, 0.014, lib.brick_mat("mat", "#b78d5a", "#b78d5a", "#8f6a40", 5, 0.03, 0.004, 0, 0.95, axes="XY"), r=0.005)

# ================================================================== the yard, the fence, Val's side
for i in range(300):
    x, y = rnd.uniform(X0 - 0.05, X1 + 0.05), rnd.uniform(Y1 + 0.2, YN - 0.6)
    if abs(y - FY) < 0.08:
        continue
    h, a = rnd.uniform(0.03, 0.075), rnd.uniform(0, 6.28)
    v = [(x - 0.012 * math.cos(a), y - 0.012 * math.sin(a), -0.02), (x + 0.012 * math.cos(a), y + 0.012 * math.sin(a), -0.02),
         (x + rnd.uniform(-0.02, 0.02), y + rnd.uniform(-0.02, 0.02), h)]
    add(lib._new_mesh("blade", v, [(0, 1, 2), (0, 2, 1)][:1], M["leaf"], False), dens=0.7)
bx(-1.9, FY + 0.12, -0.02, 1.9, FY + 0.72, 0.012, M["soil"], dens=0.5)
nb = 36
for i in range(nb):
    x = X0 - T + 0.01 + i * (X1 - X0 + 2 * T - 0.02) / nb
    ww = (X1 - X0 + 2 * T - 0.02) / nb - 0.008
    h = 1.13 + rnd.uniform(-0.012, 0.012)
    rb(x, FY - 0.012, -0.02, x + ww, FY + 0.012, h, M["fence"], r=0.006, seg=1, dens=0.8)
for z in (0.28, 0.88):
    rb(X0 - T, FY + 0.012, z, X1 + T, FY + 0.05, z + 0.07, M["fence"], r=0.006, seg=1, dens=0.7)
VX, VY = 0.2, FY + 0.33


def tomato(x, y, h):
    tu([(x, y, 0), (x + 0.01, y, h + 0.12)], 0.011, M["honey_v"], sides=1, res=1)
    tu([(x + 0.03, y, 0), (x + 0.05, y - 0.02, h * 0.5), (x + 0.02, y + 0.01, h)], 0.009, M["leaf2"], sides=1)
    for k in range(24):
        a, z = rnd.uniform(0, 6.28), rnd.uniform(0.3, h + 0.04)
        r = 0.17 * (1.1 - 0.5 * z / h) * rnd.uniform(0.3, 1)
        bl(x + r * math.cos(a), y + r * math.sin(a) * 0.8, z, rnd.uniform(0.04, 0.075), M["leaf"] if k % 2 else M["leaf2"], scale=(1, 1, 0.55), seg=6, rough=0.2, seed=k, dens=0.6)
    for k in range(6):
        a, z = rnd.uniform(3.4, 6.0), rnd.uniform(0.55, h)
        bl(x + 0.16 * math.cos(a), y + 0.13 * math.sin(a), z, 0.034, M["red"] if k % 4 else M["lemon"], scale=(1, 1, 0.88), gloss=0.7, seg=12)


for x, h in ((-1.62, 1.35), (-1.1, 1.5), (-0.62, 1.3), (1.02, 1.42), (1.6, 1.3)):
    tomato(x, FY + 0.38, h)
# the hedge and a gum behind her (they sink too, when you look from the north)
bx(X0 + 0.02, YN - 0.5, 0, X1 - 0.02, YN - 0.12, 1.12, M["leaf2"], g="y", dens=0.4)
for i in range(190):
    f = rnd.random()
    x = rnd.uniform(X0 + 0.05, X1 - 0.05)
    if f < 0.45:
        y, z = YN - 0.5 + rnd.uniform(-0.03, 0.03), rnd.uniform(0.08, 1.12)
    elif f < 0.75:
        y, z = rnd.uniform(YN - 0.5, YN - 0.12), 1.13 + rnd.uniform(-0.04, 0.06)
    else:
        y, z = YN - 0.12 + rnd.uniform(-0.03, 0.03), rnd.uniform(0.08, 1.12)
    bl(x, y, z, rnd.uniform(0.09, 0.16), M["leaf"] if i % 3 else M["leaf2"], g="y", scale=(1.1, 0.8, 0.8), rough=0.12, seed=i, seg=8, dens=0.5)
tu([(-1.45, YN - 0.45, 0), (-1.4, YN - 0.45, 1.0), (-1.52, YN - 0.45, 1.9), (-1.4, YN - 0.5, 2.6)], 0.065, M["bark"], g="y", sides=4, res=6)
tu([(-1.46, YN - 0.45, 1.5), (-1.12, YN - 0.42, 2.0), (-0.98, YN - 0.4, 2.45)], 0.036, M["bark"], g="y", sides=3, res=5)
for i, (x, y, z, r) in enumerate([(-1.4, 0, 2.85, 0.5), (-0.95, 0.03, 2.65, 0.4), (-1.75, -0.05, 2.6, 0.36), (-1.15, -0.12, 3.12, 0.34)]):
    bl(x, YN - 0.48 + y, z, r, M["gumleaf"], g="y", scale=(1, 0.75, 0.66), rough=0.13, seed=i + 3, seg=26, dens=0.7)

# ================================================================== Val
V = dict(to=movers)
la([(0, 0), (0.24, 0), (0.235, 0.35), (0.2, 0.7), (0.185, 0.85), (0.2, 1.02), (0.17, 1.17), (0.09, 1.225), (0, 1.235)], VX, VY, 0.0, M["cardi"], g="val", **V)
la([(0.243, 0), (0.238, 0.35), (0.203, 0.7), (0.206, 0.7), (0.243, 0.3), (0.25, 0)], VX, VY, 0.0, M["dress"], g="val", **V)
la([(0.075, 1.2), (0.058, 1.25), (0.056, 1.34), (0, 1.34)], VX, VY, 0.0, M["skin"], g="val", **V)
# the dress showing down her front, with a collar and buttons
for a, b, z0, z1 in ((-0.05, 0.05, 0.72, 1.19),):
    pts = [(-0.202, 0.72), (-0.192, 0.85), (-0.205, 1.02), (-0.176, 1.16)]
    vv, ff = [], []
    for y, z in pts:
        for k in range(5):
            x = -0.05 + 0.025 * k
            vv.append((VX + x * (1 - 0.25 * (z - 0.72)), VY + y * math.sqrt(max(0.1, 1 - (x / 0.21) ** 2)) - 0.0, z))
    for j in range(3):
        for k in range(4):
            ff.append((j * 5 + k, j * 5 + k + 1, (j + 1) * 5 + k + 1, (j + 1) * 5 + k))
    add(lib._new_mesh("front", vv, ff, M["dress"]), "val", to=movers)
for z in (0.8, 0.9, 1.0, 1.09):
    bl(VX + 0.062, VY - 0.196 + (0.012 if 0.82 < z < 0.95 else 0) - (0.006 if 0.95 < z < 1.05 else 0) + (0.012 if z > 1.05 else 0), z, 0.0095, M["brass"], g="val", seg=10, **V)
for s in (-1, 1):
    o = rb(-0.05, -0.012, -0.03, 0.05, 0.012, 0.03, M["dress"], g="val", r=0.01, **V)
    o.rotation_euler, o.location = (0.35, s * 0.5, s * 0.35), (VX + s * 0.052, VY - 0.115, 1.215)
HZ = 1.455
bl(VX, VY, HZ, 0.142, M["skin"], g="val", scale=(0.96, 0.93, 1.04), seg=32, dens=2.0, **V)
bl(VX, VY - 0.138, HZ - 0.018, 0.0175, F("nose", "#e6a688", 0.8), g="val", scale=(0.95, 1.0, 0.95), seg=16, dens=2, **V)
for s in (-1, 1):
    bl(VX + s * 0.05, VY - 0.1235, HZ + 0.022, 0.0125, M["eye"], g="val", scale=(0.85, 0.5, 1.15), seg=14, gloss=1.0, dens=2, **V)
    bl(VX + s * 0.078, VY - 0.1, HZ - 0.032, 0.026, M["cheek"], g="val", scale=(0.9, 0.35, 0.75), seg=16, dens=2, **V)
    tu([(VX + s * 0.032, VY - 0.131, HZ + 0.055), (VX + s * 0.052, VY - 0.126, HZ + 0.062), (VX + s * 0.071, VY - 0.115, HZ + 0.053)], 0.0042, M["hair"], g="val", sides=1, dens=2, **V)
    bl(VX + s * 0.14, VY + 0.005, HZ - 0.01, 0.028, M["skin"], g="val", scale=(0.5, 0.8, 1), seg=14, **V)
tu([(VX - 0.042, VY - 0.127, HZ - 0.05), (VX - 0.022, VY - 0.129, HZ - 0.066), (VX, VY - 0.13, HZ - 0.071), (VX + 0.022, VY - 0.129, HZ - 0.066), (VX + 0.042, VY - 0.127, HZ - 0.05)],
   0.0042, F("lip", "#a8503f", 0.7), g="val", sides=1, res=5, dens=2, **V)
for i in range(16):  # curls under the hat
    a = math.radians(-28 + i * (236 / 15))
    bl(VX + 0.136 * math.cos(a), VY + 0.125 * math.sin(a), HZ + 0.02 + 0.014 * math.sin(i * 2.1), 0.042, M["hair"], g="val", seg=12, rough=0.08, seed=i, **V)
    if 2 < i < 13:
        bl(VX + 0.13 * math.cos(a), VY + 0.12 * math.sin(a), HZ - 0.05, 0.04, M["hair"], g="val", seg=12, rough=0.08, seed=i + 40, **V)
hat = [la([(0.14, 0), (0.2, 0.006), (0.285, -0.028), (0.3, -0.04), (0.298, -0.033), (0.2, 0.016), (0.138, 0.012)], 0, 0, 0, M["straw"], g="val", seg=48, **V),
       la([(0.15, 0), (0.152, 0.045), (0.14, 0.1), (0.09, 0.128), (0, 0.134)], 0, 0, 0, M["straw"], g="val", seg=36, **V),
       la([(0.151, 0.004), (0.156, 0.006), (0.157, 0.04), (0.152, 0.043)], 0, 0, 0, M["band"], g="val", seg=36, **V)]
for o in hat:
    o.rotation_euler, o.location = (-0.2, 0.06, 0), (VX, VY + 0.022, HZ + 0.078)
# her left hand rests on the fence; the right one waves
tu([(VX + 0.165, VY - 0.01, 1.13), (VX + 0.265, VY - 0.07, 0.98), (VX + 0.24, VY - 0.24, 1.1), (VX + 0.225, FY + 0.03, 1.175)], 0.047, M["cardi"], g="val", sides=4, res=8, **V)
bl(VX + 0.222, FY + 0.005, 1.178, 0.05, M["glove"], g="val", scale=(0.9, 1.2, 0.7), seg=16, **V)
SH = (VX - 0.165, VY - 0.01, 1.13)
tu([SH, (VX - 0.3, VY - 0.05, 1.06), (VX - 0.37, VY - 0.09, 1.22), (VX - 0.375, VY - 0.1, 1.36)], 0.045, M["cardi"], g="arm", sides=4, res=8, **V)
# gardening gloves, with a cuff over the sleeve
tu([(VX - 0.3752, VY - 0.1, 1.335), (VX - 0.3755, VY - 0.1, 1.392)], 0.049, M["cuff"], g="arm", sides=4, res=1, **V)
tu([(VX - 0.3755, VY - 0.1, 1.38), (VX - 0.376, VY - 0.1, 1.41)], 0.036, M["glove"], g="arm", sides=4, res=1, **V)
bl(VX - 0.376, VY - 0.1, 1.42, 0.05, M["glove"], g="arm", scale=(0.85, 0.5, 1.0), seg=16, **V)
for k in range(4):
    tu([(VX - 0.405 + k * 0.02, VY - 0.1, 1.445), (VX - 0.414 + k * 0.026, VY - 0.1, 1.505 - abs(k - 1.4) * 0.008)], 0.0145, M["glove"], g="arm", sides=2, res=1, **V)
tu([(VX - 0.34, VY - 0.1, 1.415), (VX - 0.31, VY - 0.105, 1.44)], 0.013, M["glove"], g="arm", sides=2, res=1, **V)

# ================================================================== the red bag, by the hall door
BGX, BGY = -1.62, -0.88
B = dict(g="bag", to=movers)


def duffel(u, v):
    """A soft canvas barrel lying along Y, sagging a little in the middle."""
    a = 2 * math.pi * u
    t = v * 2 - 1
    end = min(1.0, math.sqrt(max(0.0, 1 - abs(t) ** 7)))
    r = 0.165 * end * (1 + 0.022 * math.sin(9 * t + 2) + 0.018 * math.sin(3 * a + 4 * t))
    x, z = r * math.cos(a) * 1.08, r * math.sin(a)
    if z < -0.12:
        z = -0.12 + (z + 0.12) * 0.25
    return (BGX + x, BGY + t * 0.33, 0.137 + z - 0.018 * math.exp(-(t / 0.35) ** 2) * (z > 0))


add(lib.sheet("duffel", duffel, 32, 24, M["bag"], 0.003), dens=1.6, **B)
tu([(BGX + 0.004, BGY + t * 0.26, 0.305 - 0.02 * math.exp(-(t / 0.35) ** 2)) for t in (-1, -0.5, 0, 0.5, 1)], 0.006, M["bag_d"], sides=1, dens=1.6, **B)
bl(BGX + 0.004, BGY + 0.24, 0.31, 0.012, M["brass"], gloss=1, seg=10, **B)
for t in (-0.14, 0.14):
    tu([(BGX + 0.182 * math.cos(a), BGY + t, 0.137 + 0.172 * math.sin(a) - (0.012 if a > 0.6 else 0)) for a in [-0.7, -0.3, 0.2, 0.7, 1.15, 1.6, 2.1, 2.7, 3.3, 3.8]], 0.0125, M["bag_d"], sides=1, dens=1.6, **B)
for s in (-1, 1):
    tu([(BGX + s * 0.075, BGY - 0.14, 0.288), (BGX + s * 0.05, BGY - 0.1, 0.37), (BGX + s * 0.035, BGY, 0.405), (BGX + s * 0.05, BGY + 0.1, 0.37), (BGX + s * 0.075, BGY + 0.14, 0.288)], 0.0115, M["bag_d"], sides=2, res=6, dens=1.6, **B)
rb(BGX - 0.055, BGY - 0.045, 0.392, BGX + 0.055, BGY + 0.045, 0.418, M["bag_d"], r=0.012, seg=3, dens=1.6, **B)
tag = rb(-0.028, -0.002, -0.085, 0.028, 0.002, 0.0, M["honey"], r=0.002, dens=2, **B)
tag.rotation_euler, tag.location = (0, 0.25, math.pi / 2 - 0.2), (BGX + 0.2, BGY + 0.13, 0.245)

# set down at an angle, side-on to where you usually look from
bpy.context.view_layer.update()
spin = Matrix.Translation((BGX, BGY, 0)) @ Matrix.Rotation(math.radians(-62), 4, "Z") @ Matrix.Translation((-BGX, -BGY, 0))
for o in movers:
    if o["grp"] == "bag":
        o.matrix_world = spin @ o.matrix_world

# ================================================================== light
lib.world("#dfeafc", 1.15)
lib.sun_towards((-0.62, -0.62, -0.5), 5.2, "#ffeac6", 1.2)
lib.area_light("window_fill", (0.2, Y1 - 0.12, 1.6), (0, -1, -0.35), 1.6, 1.0, 42, "#e6eeff")
lib.area_light("bounce", (0, -0.1, H - 0.04), (0, 0, -1), 3.6, 3.0, 85, "#fff0dc")
lid = lib.box("lid", X0 - T, Y0 - T, H + 0.03, X1 + T, Y1 + T, H + 0.08, M["wall"])  # the ceiling only shapes the light

# ================================================================== helpers for the game
helpers = []


def hit(id_, x0, y0, z0, x1, y1, z1, wall=None):
    helpers.append(lib.helper_box("INT_" + id_, x0, y0, z0, x1, y1, z1, {"wall": wall} if wall else None))


hit("card", CX - 0.12, CY - 0.1, 0.74, CX + 0.21, CY + 0.08, 0.79)
hit("photo", PHX - 0.15, FY0 - 0.04, PHZ - 0.18, PHX + 0.15, FY0, PHZ + 0.19)
hit("list", 1.43, FY0 - 0.04, 0.74, 1.66, FY0, 1.12)
hit("mug", MX - 0.07, MY - 0.07, 0.9, MX + 0.1, MY + 0.07, 1.03)
hit("calendar", KAX - 0.27, Y0, KAZ - 0.37, KAX + 0.27, Y0 + 0.05, KAZ + 0.38, "s")
hit("val", VX - 0.42, FY - 0.02, 1.0, VX + 0.34, VY + 0.25, 1.7)
hit("bag", BGX - 0.36, BGY - 0.28, 0, BGX + 0.36, BGY + 0.28, 0.42)
hit("fridge", FX0, FY0, 0, FX1, FY1, FZ)
hit("kettle", KTX - 0.11, KTY - 0.1, 0.9, KTX + 0.13, KTY + 0.1, 1.15)
hit("stove", KX0, KY - 0.07, 0, KX1, Y1, 0.92)
hit("toaster", -0.73, 1.48, 0.9, -0.43, 1.67, 1.1)
hit("sink", SX0, SY0, 0.88, SX1, Y1 - 0.03, 1.18)
hit("lemons", LX - 0.15, LY - 0.15, 0.9, LX + 0.15, LY + 0.15, 1.05)
hit("cupboards", X0, Y1 - 0.35, 1.5, UX1, Y1, 2.28, "n")
hit("window", WX0, Y1 - 0.02, WZ0, WX1, Y1 + 0.08, WZ1, "n")
hit("table", TX - 0.58, TY - 0.38, 0.68, TX + 0.58, TY + 0.38, 0.75)
hit("tea", TX + 0.24, TY - 0.06, 0.75, TX + 0.4, TY + 0.1, 0.85)
hit("chair", TX - 0.45, TY - 1.0, 0, TX + 0.05, TY - 0.52, 0.88)
hit("plates", EX - 0.22, EY0, 1.2, EX, EY1, 1.88)
hit("radio", EX - 0.33, RY - 0.18, 0.87, EX - 0.15, RY + 0.18, 1.08)
hit("dresser", EX - 0.43, EY0, 0, EX, EY1, 0.87)
hit("plant", PX - 0.25, PY - 0.25, 0, PX + 0.25, PY + 0.25, 1.5)
hit("apron", 0.25, Y0, 0.95, 0.85, Y0 + 0.1, 1.74, "s")
hit("clock", X0, CLY - 0.16, CLZ - 0.16, X0 + 0.05, CLY + 0.16, CLZ + 0.16, "w")
hit("print", X0, 0.6, 1.36, X0 + 0.04, 1.08, 1.96, "w")
hit("door", X0 - 0.02, DY0, 0, X0 + 0.05, DY1, DZ, "w")
hit("tomatoes", X0, FY + 0.05, 0.9, -0.35, FY + 0.7, 1.6)
hit("fence", X0 - T, FY - 0.02, 0, X1 + T, FY + 0.05, 1.13)

# ================================================================== a still, or the real bake
print("STANDIN: modelled in", round(time.process_time(), 1), "s,", len(room), "+", len(movers), "parts")
if PREVIEW:
    sc = bpy.context.scene
    lid.visible_camera = False
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.visible_camera = False
    views = {"se": (42, 36, 14, (0, 0.55, 0.8)), "sw": (-42, 36, 14, (0, 0.55, 0.8)), "ne": (138, 34, 14, (0, 0.3, 0.7)),
             "val": (0, 2, 4.3, (VX, VY, 1.42)), "bag": (62, 26, 2.6, (BGX, BGY, 0.2)), "bench": (12, 26, 5.0, (-0.6, 1.5, 1.0)),
             "table": (25, 34, 4.2, (TX, TY, 0.6)), "east": (-70, 14, 6, (1.9, -0.5, 1.1)), "south": (178, 10, 6, (0.0, -1.7, 1.3))}
    yaw, pitch, dist, t = views[str(PREVIEW)]
    y, p = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    pos = Vector(t) + d * dist
    down = set()
    if pos.x > X1 + 0.4: down.add("e")
    if pos.x < X0 - 0.4: down.add("w")
    if pos.y < Y0 - 0.4: down.add("s")
    if pos.y > Y1 + 0.4: down.add("n")
    if pos.y > YN: down.add("y")
    for o in room:
        if o["grp"] in down:
            o.visible_camera = False
    for o in pics:
        o.hide_render = True
    cd = bpy.data.cameras.new("c")
    cam = lib._link(bpy.data.objects.new("c", cd))
    cd.sensor_fit, cd.sensor_height = "VERTICAL", 36
    cd.lens = 18 / math.tan(math.radians(14 if dist > 8 else 17))
    cam.location = pos
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = (560, 620)
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    sc.view_settings.view_transform = "Filmic"
    sc.view_settings.exposure = 0.3
    sc.render.filepath = os.path.join(str(lib.arg("out", "/tmp")), f"{PREVIEW}.png")
    bpy.ops.render.render(write_still=True)
    sys.exit(0)



def behind_walls(pos, n):
    """Texels pressed against a wall never see light in the bake, but show once the wall sinks: give them a plain soft light."""
    import numpy as np
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    back = ((x > X1 - 0.06) & (x < X1 + 0.01) & (n[..., 0] > 0.6)) | ((y > Y1 - 0.09) & (y < Y1 + 0.01) & (n[..., 1] > 0.6))
    foot = (n[..., 2] > 0.6) & (z < 0.01) & (z > -0.03) & (y < Y1 + T - 0.001) & ((abs(x) > X1) | (y < Y0) | (y > Y1))
    back |= (n[..., 0] < -0.6) & (x < X0 + 0.06) & (x > X0 - 0.01) & (y < Y1)
    ends = (abs(x) > X1 + 0.0005) & (y > Y0 - 0.02) & (y < Y1 + 0.02) & (z > 0.001) & (abs(n[..., 1]) > 0.6)
    caps = z > H - 0.001
    caps &= z < H + 0.03
    caps &= y < Y1 + T + 0.02
    skirt = (n[..., 2] > 0.6) & (abs(z) < 0.003) & (abs(x) < X1) & (y > Y0) & (y < Y1) & ((abs(x) > X1 - 0.033) | (y < Y0 + 0.033))
    out = np.where(back, 0.42 + 0.16 * np.clip(z, 0, 2), 0)
    out = np.where(foot | ends | caps, 0.85, out)
    return np.where(skirt, 0.45, out)


def darkest(pos):
    """Outdoors, shade is never black."""
    import numpy as np
    return np.where(pos[..., 1] > Y1 + T, 0.3, 0.05).astype(np.float32)


size, light, spp = (1024, 512, 48) if QUICK else (2048, 1024, 220)
room, movers = lib.merge_alike(room), lib.merge_alike(movers)
lib.unwrap_dense(room)
lib.unwrap_dense(movers)
base = lib.join_groups(room, "BASE")
lib.pack(base)
mov = lib.join_groups(movers, "MOVERS")
lib.pack(mov, 0.004)
for o in helpers + pics:
    o.hide_render = True
# The bag and Val come and go, so they must not leave a shadow in the room's own light.
mov.hide_render = True
png = lib.out_path("assets", "build", "doll_kitchen_light.png")
lib.bake_clean(base, png, size, light, spp, exposure=1.0, fill=behind_walls, least=darkest)
mov.hide_render = False
png2 = lib.out_path("assets", "build", "doll_movers_light.png")
lib.bake_clean(mov, png2, size // 2, light // 2, spp, exposure=1.12, least=darkest)
lib.use_baked_material(base, png, "doll_room")
lib.use_baked_material(mov, png2, "doll_movers")
walls = lib.split_groups(base)
mv = lib.split_groups(mov)
out = []
for g, o in walls.items():
    o.name = {"core": "BASE", "fine": "BASE_fine"}.get(g, "WALL_" + g)
    out.append(o)
mv["val"].name, mv["arm"].name, mv["bag"].name = "ACTOR_val", "ARM_val", "PROP_bag"
mv["arm"]["pivot"] = [SH[0], SH[2], -SH[1]]  # three.js axes: compression moves origins, so say where the shoulder is
out += list(mv.values())
pm = lib.mat("pic", "#ffffff")
for p in pics:
    p.hide_render = False
    if not p.data.materials:
        p.data.materials.append(pm)
lib.export_glb(lib.out_path("assets", "build", "doll_kitchen.glb"), out + pics + helpers)
print("STANDIN: exported doll_kitchen.glb", {o.name: len(o.data.polygons) for o in out})
