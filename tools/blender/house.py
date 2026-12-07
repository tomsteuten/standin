"""The rest of No. 17, greyboxed: hall, lounge, bedroom, laundry, back yard, front verandah and gate,
and your own front gate (a small scene far away, for the ending). No bake: the game lights it.

    blender -b -P tools/blender/house.py -- [--preview]

Writes assets/build/house.glb (`npm run assets` compresses it into public/models/).
The kitchen (tools/blender/kitchen.py) sits at the origin: X -2.1..2.1, Y -1.8..1.8, its hall door on the west wall.
Blender axes: X east, Y north (the back yard), Z up. The street is to the south. Map: docs/house.md.
Val lives over the low back fence (north), so the kitchen window looks straight at her sunhat (phase 2).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
import bpy  # noqa: E402

PREVIEW = bool(lib.arg("preview"))
lib.reset()

T, H = 0.12, 2.6
OX = 200.0  # your own front gate, far enough away that neither scene can see the other

M = {k: lib.mat(k, c, 0.8) for k, c in {
    "ext": "#efe3c8", "int": "#e6dcc6", "bed_wall": "#cfd8c4", "ceiling": "#f4efe6", "under": "#8a6440",
    "hall_floor": "#a8784a", "lounge_floor": "#9c6b5a", "bed_floor": "#8394a3", "lino": "#d2c8a6",
    "deck": "#8a6a4a", "roof": "#a8473a", "grass": "#7f9f56", "concrete": "#c4bcae", "road": "#5a5c5e",
    "palings": "#b9a27a", "picket": "#f4f0e6", "teal": "#2f8f8a", "trim": "#f6f1e4", "dark": "#2f2b28",
    "wood": "#8a5a34", "couch": "#5f7f8a", "blanket": "#c46a4a", "linen": "#efe9dc", "white": "#ece8de",
    "steel": "#b9b9b4", "radio": "#7a4a32", "phone": "#d9cba8", "paper": "#fbf8f0", "leaves": "#7a5a2e",
    "leaf": "#5f8a3c", "tomato": "#d64a32", "soil": "#5a4632", "hose": "#3f7f4a", "val_house": "#d8c8b0",
    "val_roof": "#6a7a8a", "straw": "#e8d49a", "band": "#3f7f8c", "dad": "#2b2b33", "shade": "#e8d6a8",
    "fibro": "#c8c6bf", "dry": "#9a9478", "own_door": "#4f5f6f", "chain": "#8a8f94", "bin": "#3f6b4a",
    "bin_lid": "#b8423a", "glass": "#3a4a5a",
}.items()}
fly = lib.mat("flyscreen", "#22262a", 0.9)
fly.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.45
fly.blend_method = "BLEND"

static, cols, ints = [], [], []


def add(o):
    static.append(o)
    return o


def box(x0, y0, z0, x1, y1, z1, m, name="grey"):
    return add(lib.box(name, x0, y0, z0, x1, y1, z1, M[m] if isinstance(m, str) else m))


def col(name, x0, y0, x1, y1, z1=H):
    cols.append(lib.helper_box(f"COL_{name}_{len(cols)}", x0, y0, 0, x1, y1, z1))


def thing(name, x0, y0, z0, x1, y1, z1):
    ints.append(lib.helper_box(f"INT_{name}", x0, y0, z0, x1, y1, z1))


def wall(name, axis, a0, a1, t0, t1, m, openings=()):
    """A straight wall from a0 to a1 along `axis`, t0..t1 thick. openings: (b0, b1, bottom, top) along it.
    Doors (bottom 0) are gaps in its collision; windows are not."""
    def piece(s0, s1, z0, z1):
        if s1 - s0 < 1e-4 or z1 - z0 < 1e-4:
            return
        if axis == "x":
            box(s0, t0, z0, s1, t1, z1, m, name)
        else:
            box(t0, s0, z0, t1, s1, z1, m, name)

    def solid(s0, s1):
        if s1 - s0 < 1e-4:
            return
        if axis == "x":
            col(name, s0, t0, s1, t1)
        else:
            col(name, t0, s0, t1, s1)

    pos = a0
    for b0, b1, bot, top in sorted(openings):
        piece(pos, b0, 0, H)
        piece(b0, b1, 0, bot)
        piece(b0, b1, top, H)
        pos = b1
    piece(pos, a1, 0, H)
    pos = a0
    for b0, b1, bot, _ in sorted(openings):
        if bot < 0.01:
            solid(pos, b0)
            pos = b1
    solid(pos, a1)


def fence(name, axis, a0, a1, t, height, m, gaps=()):
    """A paling or picket fence along `axis` at t (5 cm thick), with gaps (b0, b1) you can't walk through
    unless the game says so (gates are separate)."""
    pos = a0
    for b0, b1 in sorted(gaps) + [(a1, a1)]:
        if b0 - pos > 1e-4:
            if axis == "x":
                box(pos, t, 0, b0, t + 0.05, height, m, name)
            else:
                box(t, pos, 0, t + 0.05, b0, height, m, name)
        pos = b1
    if axis == "x":
        col(name, a0, t, a1, t + 0.05, height)
    else:
        col(name, t, a0, t + 0.05, a1, height)


def sphere(x, y, z, r, m, sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(x, y, z))
    o = bpy.context.active_object
    o.data.materials.append(M[m])
    return add(o)


def cyl(x, y, z0, z1, r, m, verts=12, r_top=None):
    return add(lib.cyl("grey", x, y, z0, z1, r, M[m], verts, r_top))


# ================================================================== the house (west wing, laundry)
# Under the whole footprint, so doorway gaps show boards, not grass.
box(-7.52, -5.32, -0.06, -2.1, 4.32, -0.012, "under")
box(-3.5, -5.2, -0.012, -2.22, 1.8, 0.0, "hall_floor")
box(-7.4, -5.2, -0.012, -3.62, -1.52, 0.0, "lounge_floor")
box(-7.4, -1.4, -0.012, -3.62, 1.8, 0.0, "bed_floor")
box(-5.6, 1.8, -0.012, -2.22, 4.2, 0.0, "lino")
box(-7.52, -5.32, H, -2.1, 1.92, H + 0.05, "ceiling")
box(-5.72, 1.92, H, -2.1, 4.32, H + 0.05, "ceiling")

wall("w_west", "y", -5.32, 1.92, -7.52, -7.4, "ext", [(0.0, 0.9, 0.9, 2.0)])
wall("w_front", "x", -7.52, -2.1, -5.32, -5.2, "ext", [(-6.4, -4.4, 0.9, 2.0), (-3.3, -2.42, 0, 2.05)])
wall("w_hall_e", "y", -5.2, -1.92, -2.22, -2.1, "ext")
wall("w_hall_w", "y", -5.2, 1.8, -3.62, -3.5, "int", [(-3.1, -2.1, 0, 2.05), (0.5, 1.3, 0, 2.05)])
wall("w_div", "x", -7.4, -3.62, -1.52, -1.4, "bed_wall")
wall("w_north", "x", -7.52, -3.5, 1.8, 1.92, "ext")
wall("l_west", "y", 1.92, 4.32, -5.72, -5.6, "ext")
wall("l_north", "x", -5.72, -2.1, 4.2, 4.32, "ext", [(-4.9, -4.1, 1.1, 1.9)])
wall("l_east", "y", 1.92, 4.2, -2.22, -2.1, "ext", [(2.7, 3.5, 0, 2.05)])
# door frames (trim)
for x0, x1 in [(-3.34, -3.3), (-2.42, -2.38)]:
    box(x0, -5.34, 0, x1, -5.18, 2.05, "trim")
box(-3.34, -5.34, 2.05, -2.38, -5.18, 2.11, "trim")

# roofs: the west wing (ridge north-south), the kitchen (ridge east-west), the laundry (a flat skillion)
add(lib.prism("roof_w", -7.9, -5.7, -1.9, 2.3, H + 0.05, 3.9, "y", M["roof"]))
add(lib.prism("roof_k", -2.5, -2.3, 2.6, 2.3, H + 0.05, 3.6, "x", M["roof"]))
box(-5.95, 1.9, H + 0.05, -1.85, 4.6, H + 0.17, "roof")

# ------------------------------------------------------------------ hall: the phone and the letter
box(-2.62, -4.4, 0.74, -2.22, -3.4, 0.78, "wood")
for y in (-4.35, -3.45):
    box(-2.6, y - 0.02, 0, -2.56, y + 0.02, 0.74, "wood")
col("hall_table", -2.62, -4.4, -2.22, -3.4, 0.8)
box(-2.54, -3.78, 0.78, -2.32, -3.56, 0.86, "phone")
box(-2.52, -3.76, 0.86, -2.34, -3.7, 0.9, "phone")  # the handset
letter = lib.box("PROP_letter", -2.53, -4.22, 0.78, -2.33, -4.06, 0.786, M["paper"])
# Generous hit boxes, up to chest height: in a narrow hall the calm pitch limit (phase 2) can't look
# straight down at the table, so the space above each thing counts as the thing.
thing("phone", -2.72, -3.95, 0.7, -2.22, -3.4, 1.5)
thing("letter", -2.72, -4.4, 0.7, -2.22, -3.95, 1.5)
# the front door (teal, as in the photo) and its flyscreen; both swing open, the hinge is the origin
front = lib.join([lib.box("front_door", -3.28, -5.27, 0.0, -2.44, -5.23, 2.03, M["teal"]),
                  lib.box("front_knob", -2.58, -5.2, 0.98, -2.53, -5.16, 1.02, M["steel"])], "DOOR_front")
lib.set_origin(front, (-3.28, -5.25, 0))
fly_parts = [lib.box("fly_l", -3.3, -5.38, 0, -3.25, -5.34, 2.04, M["dark"]),
             lib.box("fly_r", -2.49, -5.38, 0, -2.44, -5.34, 2.04, M["dark"]),
             lib.box("fly_t", -3.3, -5.38, 1.99, -2.44, -5.34, 2.04, M["dark"]),
             lib.box("fly_b", -3.3, -5.38, 0, -2.44, -5.34, 0.1, M["dark"]),
             lib.box("fly_m", -3.3, -5.38, 0.95, -2.44, -5.34, 1.0, M["dark"]),
             lib.box("fly_mesh", -3.25, -5.37, 0.1, -2.49, -5.35, 1.99, fly)]
flyscreen = lib.join(fly_parts, "DOOR_fly")
lib.set_origin(flyscreen, (-2.44, -5.36, 0))
thing("frontdoor", -3.3, -5.2, 0, -2.42, -5.02, 2.05)

# ------------------------------------------------------------------ lounge: the couch and the photo on the shelf
box(-6.6, -2.45, 0, -4.6, -1.52, 0.42, "couch")
box(-6.6, -1.75, 0.42, -4.6, -1.52, 0.85, "couch")
box(-6.75, -2.45, 0, -6.6, -1.52, 0.62, "couch")
box(-4.6, -2.45, 0, -4.45, -1.52, 0.62, "couch")
col("couch", -6.75, -2.45, -4.45, -1.52, 0.85)
thing("couch", -6.75, -2.55, 0, -4.45, -1.52, 0.9)
box(-6.2, -4.6, 0.001, -4.8, -2.9, 0.008, "blanket")  # a rug
box(-4.3, -5.2, 0, -3.7, -4.75, 0.5, "wood")  # the telly on its cabinet
box(-4.25, -5.1, 0.5, -3.75, -4.85, 0.9, "dark")
col("tv", -4.3, -5.2, -3.7, -4.75, 0.9)
box(-7.4, -4.0, 0, -7.1, -2.8, 1.2, "wood")  # bookcase
for z in (0.4, 0.8):
    box(-7.4, -3.98, z, -7.12, -2.82, z + 0.02, "dark")
col("bookcase", -7.4, -4.0, -7.1, -2.8, 1.2)
box(-7.32, -3.57, 1.2, -7.27, -3.23, 1.46, "trim")  # photo frame, facing into the room (east)
lounge_photo = lib.plane("SWAP_loungephoto", -7.265, -3.4, 1.33, 0.3, 0.22, None, rot=(math.pi / 2, 0, math.pi / 2))
lounge_photo.data.materials.append(lib.mat("loungephoto", "#ffffff", 1.0))
thing("loungephoto", -7.33, -3.62, 1.16, -7.15, -3.18, 1.52)

# ------------------------------------------------------------------ bedroom (the traveller's; yours at seventeen)
box(-7.4, 0.0, 0, -5.4, 1.4, 0.42, "wood")
box(-7.38, 0.02, 0.42, -5.42, 1.38, 0.52, "linen")
box(-6.9, 0.0, 0.52, -5.4, 1.4, 0.56, "blanket")
box(-7.36, 0.15, 0.52, -6.98, 1.25, 0.64, "white")  # pillow
box(-7.4, 0.0, 0.42, -7.34, 1.4, 1.0, "wood")  # headboard
col("bed", -7.4, 0.0, -5.4, 1.4, 0.6)
box(-7.4, 1.44, 0, -6.95, 1.78, 0.58, "wood")  # bedside table
col("bedside", -7.4, 1.44, -6.95, 1.78, 0.6)
lamp = lib.join([lib.cyl("lamp_base", -7.17, 1.61, 0.58, 0.72, 0.04, M["dark"], 10),
                 lib.cyl("lamp_shade", -7.17, 1.61, 0.72, 0.92, 0.13, M["shade"], 16, 0.08)], "LAMP_bedroom")
thing("lamp", -7.4, 1.3, 0.55, -6.85, 1.8, 1.0)
box(-6.0, -1.4, 0, -4.4, -0.85, 2.0, "white")  # wardrobe
box(-5.21, -0.86, 0.2, -5.19, -0.84, 1.9, "dark")
col("wardrobe", -6.0, -1.4, -4.4, -0.85, 2.0)

# ------------------------------------------------------------------ laundry: the radio, the back door
box(-5.6, 3.6, 0, -5.0, 4.2, 0.9, "steel")  # tub
box(-4.95, 3.6, 0, -4.35, 4.2, 0.85, "white")  # washing machine
col("tub", -5.6, 3.6, -4.35, 4.2, 0.9)
box(-3.9, 3.95, 1.4, -3.0, 4.2, 1.43, "wood")  # shelf
box(-3.7, 3.98, 1.43, -3.35, 4.15, 1.62, "radio")
cyl(-3.45, 3.97, 1.5, 1.56, 0.03, "trim", 10)
thing("radio", -3.8, 3.82, 1.38, -3.25, 4.2, 1.7)

# ================================================================== back yard
box(-30, -30, -0.06, 30, 30, -0.02, "grass")
box(-2.1, 2.5, -0.02, -1.2, 3.7, 0.0, "concrete")  # back step
# the gutter over the back door, full of leaves, and the ladder already leaning there
box(-1.93, 1.95, H - 0.05, -1.79, 4.6, H + 0.07, "steel")
leaves = lib.box("PROP_leaves", -1.91, 1.98, H + 0.05, -1.81, 4.57, H + 0.13, M["leaves"])
for y in (3.68, 4.08):
    box(-2.08, y - 0.02, 0, -1.99, y + 0.02, 2.6, "steel")
for i in range(8):
    box(-2.08, 3.68, 0.3 + i * 0.3, -1.99, 4.08, 0.33 + i * 0.3, "steel")
col("ladder", -2.1, 3.62, -1.95, 4.14, 2.6)
thing("gutter", -2.1, 3.55, 0.4, -1.4, 4.3, 2.9)
# Fences: palings round the yard. The back (north) one is Val's side fence, low enough to talk over,
# 3.2 m from the kitchen window so her sunhat reads at a glance on a phone.
FENCE_Y, FENCE_H = 5.0, 1.2
fence("f_val", "x", -7.57, 8.05, FENCE_Y, FENCE_H, "palings")
fence("f_east", "y", -1.97, FENCE_Y, 8.0, 1.8, "palings")
fence("f_west", "y", 1.92, FENCE_Y, -7.57, 1.8, "palings")
fence("f_mid", "x", 2.22, 8.0, -1.97, 1.8, "palings")
# a Hills hoist, in the side yard east of the kitchen
HX, HY = 5.0, 1.4
cyl(HX, HY, 0, 2.1, 0.04, "steel", 8)
for a in range(4):
    r = math.radians(45 + 90 * a)
    o = lib.box("hoist_arm", 0, -0.015, 2.0, 1.3, 0.015, 2.03, M["steel"])
    o.rotation_euler = (0, 0, r)
    o.location = (HX, HY, 0)
    add(o)
col("hoist", HX - 0.08, HY - 0.08, HX + 0.08, HY + 0.08, 2.1)
# the tap and hose on your side of the back fence; Val's tomatoes on hers, poking over it
cyl(6.6, FENCE_Y - 0.12, 0, 0.7, 0.025, "steel", 8)
box(6.25, FENCE_Y - 0.4, 0.15, 6.5, FENCE_Y - 0.15, 0.6, "hose")
col("tap", 6.2, FENCE_Y - 0.45, 6.7, FENCE_Y, 0.7)
thing("tomatoes", 5.6, FENCE_Y - 0.6, 0.2, 7.6, FENCE_Y + 1.4, 2.0)
box(5.6, FENCE_Y + 0.15, 0, 7.8, FENCE_Y + 1.6, 0.2, "soil")
for i, (x, y) in enumerate([(5.9, 5.45), (6.5, 5.5), (7.1, 5.45), (6.2, 6.1), (6.9, 6.15)]):
    cyl(x, y, 0.2, 1.75, 0.015, "wood", 6)
    sphere(x, y, 1.5, 0.24, "leaf")
    sphere(x - 0.15, y - 0.12, 1.42, 0.05, "tomato")
    sphere(x + 0.1, y - 0.1, 1.58, 0.045, "tomato")
# her beans on a trellis, and her house beyond, with a couple of gums
for x in (-3.0, -2.5, -2.0, -1.5):
    box(x - 0.03, FENCE_Y + 0.5, 0, x + 0.03, FENCE_Y + 0.56, 1.7, "wood")
box(-3.05, FENCE_Y + 0.5, 1.0, -1.45, FENCE_Y + 0.56, 1.75, "leaf")
box(-4.0, 9.0, 0, 9.0, 14.0, 2.7, "val_house")
add(lib.prism("val_roof", -4.3, 8.7, 9.3, 14.3, 2.7, 3.8, "x", M["val_roof"]))
for x, y, r in [(-6.0, 7.6, 1.3), (1.2, 7.8, 1.5), (8.6, 7.4, 1.1)]:
    cyl(x, y, 0, 2.6, 0.12, "wood", 8)
    g = sphere(x, y, 3.3, r, "leaf", 2)
    g.scale = (1.0, 0.8, 0.85)
# Val: her sunhat (and a glimpse of grey hair), bobbing along above the back fence. The game moves it.
val = bpy.data.objects.new("ACTOR_val", None)
bpy.context.scene.collection.objects.link(val)
VAL_X, VAL_Y, VAL_Z = -4.5, FENCE_Y + 0.35, FENCE_H - 0.03
val.location = (VAL_X, VAL_Y, VAL_Z)
val.scale = (1.7, 1.7, 1.7)
hat = [lib.cyl("val_brim", 0, 0, 0.16, 0.18, 0.34, M["straw"], 32, 0.27),
       lib.cyl("val_crown", 0, 0, 0.18, 0.33, 0.14, M["straw"], 24, 0.12),
       lib.cyl("val_band", 0, 0, 0.18, 0.23, 0.143, M["band"], 24, 0.134),
       lib.cyl("val_head", 0, 0, -0.06, 0.18, 0.1, lib.mat("val_hair", "#b8b2a8", 0.9), 16, 0.11)]
for o in hat:
    o.parent = val
# Her hit box travels with the hat (the game moves both): talk to her over the fence from the yard.
thing("val", VAL_X - 0.55, VAL_Y - 0.55, VAL_Z - 0.3, VAL_X + 0.55, VAL_Y + 0.55, VAL_Z + 0.65)

# ================================================================== front: verandah, path, gate
box(-7.52, -7.0, -0.02, -2.1, -5.32, 0.02, "deck")
for x in (-7.45, -5.6, -3.9, -2.2):
    box(x - 0.05, -6.95, 0, x + 0.05, -6.85, 2.45, "trim")
    col("post", x - 0.05, -6.95, x + 0.05, -6.85)
box(-7.6, -7.1, 2.45, -2.0, -5.32, 2.55, "roof")
box(-3.2, -10.0, -0.02, -2.5, -7.0, 0.01, "concrete")
fence("f_front", "x", -7.57, 2.27, -10.05, 1.0, "picket", [(-3.3, -2.3)])
box(-3.28, -10.05, 0.05, -2.32, -10.0, 1.0, "picket", "gate")
box(-3.3, -10.08, 0, -3.26, -9.97, 1.15, "trim")
box(-2.34, -10.08, 0, -2.3, -9.97, 1.15, "trim")
thing("gate", -3.35, -10.05, 0, -2.25, -9.75, 1.25)
fence("f_front_e", "y", -10.0, -1.92, 2.22, 1.8, "palings")
fence("f_front_w", "y", -10.0, -5.32, -7.57, 1.8, "palings")
box(-30, -11.2, -0.02, 30, -10.05, 0.0, "concrete")  # footpath
box(-30, -17.0, -0.02, 30, -11.2, 0.005, "road")
for x in (-12, -2, 8):
    box(x - 3.5, -26, 0, x + 3.5, -20, 2.6, "val_house")
    add(lib.prism("street_roof", x - 3.8, -26.3, x + 3.8, -19.7, 2.6, 3.6, "x", M["val_roof"]))
# Dad: a silhouette, waiting behind the flyscreen at dusk (the game moves him to the verandah step)
dad = lib.join([lib.cyl("dad_body", -2.86, -5.85, 0, 1.42, 0.2, M["dad"], 14, 0.17),
                lib.box("dad_shoulders", -3.1, -5.95, 1.3, -2.62, -5.75, 1.45, M["dad"]),
                lib.cyl("dad_neck", -2.86, -5.85, 1.42, 1.5, 0.06, M["dad"], 8)], "ACTOR_dad")
bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=0.12, location=(-2.86, -5.85, 1.62))
head = bpy.context.active_object
head.data.materials.append(M["dad"])
dad = lib.join([dad, head], "ACTOR_dad")
lib.set_origin(dad, (-2.86, -5.85, 0))
thing("dad", -3.2, -6.2, 0, -2.5, -5.5, 1.85)

# ================================================================== your own front gate (the ending)
box(OX - 15, -15, -0.06, OX + 15, 15, -0.02, "dry")
box(OX - 15, -15, -0.02, OX + 15, -7.2, 0.0, "road")
box(OX - 15, -7.2, -0.02, OX + 15, -5.5, 0.005, "concrete")
fence("own_fence", "x", OX - 8, OX + 8, -5.33, 1.2, "chain", [(OX - 0.5, OX + 0.5)])
cols.pop()  # the fence's collision has a gap at the gate, which stands open
col("own_fence", OX - 8, -5.33, OX - 0.5, -5.28, 1.2)
col("own_fence", OX + 0.5, -5.33, OX + 8, -5.28, 1.2)
box(OX + 0.5, -5.3, 0.05, OX + 0.53, -4.35, 1.15, "chain", "own_gate")
box(OX - 0.5, -5.3, -0.02, OX + 0.5, 3.0, 0.008, "concrete")
box(OX - 6, 3.0, 0, OX + 6, 9.0, 2.7, "fibro")
box(OX - 6.2, 2.8, 2.7, OX + 6.2, 9.2, 2.85, "steel")
box(OX - 0.45, 2.95, 0, OX + 0.45, 3.0, 2.05, "own_door")
for x0 in (OX - 3.2, OX + 1.8):
    box(x0, 2.97, 1.0, x0 + 1.4, 3.0, 1.9, "glass")
col("own_units", OX - 6, 3.0, OX + 6, 9.0)
box(OX + 1.9, -4.9, 0, OX + 2.5, -4.3, 1.0, "bin")
box(OX + 1.88, -4.92, 1.0, OX + 2.52, -4.28, 1.06, "bin_lid")
col("own_bin", OX + 1.9, -4.9, OX + 2.5, -4.3, 1.06)
box(OX - 0.9, -5.6, 0, OX - 0.6, -5.4, 1.1, "steel")  # letterbox
cyl(OX - 6.5, -6.6, 0, 5.0, 0.06, "steel", 8)  # streetlight
col("own_bound", OX - 8.1, -7.3, OX - 8.0, 3.0)
col("own_bound", OX + 8.0, -7.3, OX + 8.1, 3.0)
col("own_bound", OX - 8.1, -7.3, OX + 8.1, -7.2)
for x in (OX - 14, OX + 14):
    box(x - 4.5, 3.0, 0, x + 4.5, 9.0, 2.7, "fibro")
thing("owndoor", OX - 0.6, 2.7, 0, OX + 0.6, 3.0, 2.1)
own_spawn = lib.spawn(OX, -6.3, 0, "SPAWN_own")

# ================================================================== preview or export
if PREVIEW:
    lib.world("#cfe0ee", 1.0)
    lib.sun_towards((-0.4, 0.5, -0.6), 3.0)
    lib.render_preview(lib.out_path("docs", "img", "house-preview.png"), (14, -16, 14), (-1.5, 0.5, 0), (640, 360), 16, 20)
    sys.exit(0)

grey = lib.join(static, "GREY_house")
movable = [front, flyscreen, letter, lamp, lounge_photo, leaves, val, dad] + hat
lib.export_glb(lib.out_path("assets", "build", "house.glb"), [grey, own_spawn] + movable + cols + ints)
print(f"STANDIN: exported house.glb ({len(cols)} colliders, {len(ints)} things)")
