"""The kitchen at No. 17, on a weekday morning.

    blender -b -P tools/blender/kitchen.py -- [--preview] [--size 1536] [--samples 112]

Writes assets/build/kitchen.glb (uncompressed; `npm run assets` compresses it into
public/models/) and assets/build/kitchen_light.png (the baked lighting atlas).
--preview renders docs/img/kitchen-preview.png instead of baking, to check the layout.

Blender axes: X east, Y north, Z up. The window is on the north wall, as it would
be in an Australian kitchen that catches the morning sun.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
import bpy  # noqa: E402

PREVIEW = bool(lib.arg("preview"))
SIZE = int(lib.arg("size", 1536))
SAMPLES = int(lib.arg("samples", 112))

scene = lib.reset()

# ------------------------------------------------------------------ palette
M = {
    "wall": lib.mat("wall", "#efe3c8", 0.9),
    "wall_s": lib.mat("wall_sage", "#b9c4a0", 0.9),
    "ceiling": lib.mat("ceiling", "#f4efe6", 0.95),
    "floor": lib.brick_mat("floor", "#b07a48", "#9c6a3e", "#5a3a22", 1.2, 0.14, 0.003, 0.37, 0.5),
    "tile": lib.brick_mat("tile", "#e2b85a", "#d8ae52", "#f3ead7", 0.15, 0.15, 0.006, 0.0, 0.3, axes="XZ"),
    "cab": lib.mat("cabinet", "#7f9a77", 0.6),
    "top": lib.mat("benchtop", "#c86f4a", 0.4),
    "trim": lib.mat("trim", "#f6f1e4", 0.5),
    "steel": lib.mat("steel", "#b9b9b4", 0.3),
    "dark": lib.mat("dark", "#2f2b28", 0.5),
    "fridge": lib.mat("fridge", "#efe6cf", 0.35),
    "wood": lib.mat("wood", "#8a5a34", 0.6),
    "chair": lib.mat("chair", "#c9a15f", 0.6),
    "kettle": lib.mat("kettle", "#d6513c", 0.35),
    "mug": lib.mat("mug", "#3f7f8c", 0.4),
    "paper": lib.mat("paper", "#fbf8f0", 0.8),
    "teal": lib.mat("teal", "#2f8f8a", 0.6),
    "fruit": lib.mat("fruit", "#e9a53a", 0.5),
    "green": lib.mat("leaf", "#5f8a3c", 0.6),
    "door": lib.mat("door", "#d9c9a6", 0.6),
    "shade": lib.mat("shade", "#e8d6a8", 0.7),
    "ink": lib.mat("ink", "#35507a", 0.8),
    "red": lib.mat("red", "#c0392b", 0.6),
    "straw": lib.mat("straw", "#e9d394", 0.8),
    "towel": lib.brick_mat("towel", "#f2efe6", "#f2efe6", "#c44d3c", 0.05, 0.05, 0.01, 0.0, 0.9, axes="XZ"),
}

X0, X1, Y0, Y1, H = -2.1, 2.1, -1.8, 1.8, 2.6
T = 0.12  # wall thickness
static = []


def add(o):
    static.append(o)
    return o


# ------------------------------------------------------------------ shell
add(lib.box("floor", X0 - T, Y0 - T, -0.05, X1 + T, Y1 + T, 0.0, M["floor"]))
add(lib.box("ceiling", X0 - T, Y0 - T, H, X1 + T, Y1 + T, H + 0.05, M["ceiling"]))
# North wall with the window opening (x -0.6..1.0, z 1.02..2.1)
WX0, WX1, WZ0, WZ1 = -0.6, 1.0, 1.02, 2.1
add(lib.cut(lib.box("wall_n", X0 - T, Y1, 0, X1 + T, Y1 + T, H, M["wall"]), WX0, Y1 - 0.1, WZ0, WX1, Y1 + T + 0.1, WZ1))
# South wall (sage)
add(lib.box("wall_s", X0 - T, Y0 - T, 0, X1 + T, Y0, H, M["wall_s"]))
# East wall
add(lib.box("wall_e", X1, Y0, 0, X1 + T, Y1, H, M["wall"]))
# West wall with a doorway to the hall (y -1.25..-0.4)
DY0, DY1, DZ = -1.25, -0.4, 2.05
add(lib.cut(lib.box("wall_w", X0 - T, Y0, 0, X0, Y1, H, M["wall"]), X0 - T - 0.1, DY0, -0.1, X0 + 0.1, DY1, DZ))
# The hall door, closed for now, set back in its frame
add(lib.box("hall_door", X0 - T + 0.02, DY0 + 0.02, 0, X0 - T + 0.06, DY1 - 0.02, DZ - 0.01, M["door"], 0.005))
add(lib.box("door_knob", X0 - 0.08, DY1 - 0.14, 0.97, X0 - 0.02, DY1 - 0.1, 1.01, M["steel"], 0.01))
for a0, a1 in [(DY0 - 0.06, DY0), (DY1, DY1 + 0.06)]:
    add(lib.box("door_jamb", X0 - 0.01, a0, 0, X0 + 0.02, a1, DZ, M["trim"]))
add(lib.box("door_head", X0 - 0.01, DY0 - 0.06, DZ, X0 + 0.02, DY1 + 0.06, DZ + 0.06, M["trim"]))
# Skirting
add(lib.box("skirt_s", X0, Y0, 0, X1, Y0 + 0.015, 0.09, M["trim"]))
add(lib.box("skirt_e", X1 - 0.015, Y0, 0, X1, Y1, 0.09, M["trim"]))

# ------------------------------------------------------------------ window
add(lib.box("sill", WX0 - 0.05, Y1 - 0.06, WZ0 - 0.03, WX1 + 0.05, Y1 + 0.02, WZ0, M["trim"]))
for i, (a, b) in enumerate([(WX0 - 0.04, WX0), (WX1, WX1 + 0.04), ((WX0 + WX1) / 2 - 0.02, (WX0 + WX1) / 2 + 0.02)]):
    add(lib.box(f"win_v{i}", a, Y1 + 0.03, WZ0, b, Y1 + 0.07, WZ1, M["trim"]))
add(lib.box("win_top", WX0 - 0.04, Y1 + 0.03, WZ1 - 0.02, WX1 + 0.04, Y1 + 0.07, WZ1 + 0.04, M["trim"]))
add(lib.box("win_mid", WX0, Y1 + 0.03, 1.62, WX1, Y1 + 0.07, 1.65, M["trim"]))
# What you see outside: sky, the side fence, a hedge and next door's roofline.
sky = lib.gradient_emit_mat("outside", [(0.0, "#6f8f4c"), (0.3, "#8aa75e"), (0.34, "#c9b48c"),
                                        (0.5, "#c9b48c"), (0.52, "#a8c4dc"), (1.0, "#d7e6f1")], 2.4, "Z", -3.0, 3.0)
outside = []
outside.append(lib.box("outside", -6.0, Y1 + 6.0, -1.0, 6.4, Y1 + 6.1, 5.0, sky))
fence = lib.brick_mat("fence", "#c9b48c", "#bba67e", "#8a7a5e", 0.12, 2.0, 0.004, 0.0, 0.9, axes="XZ")
fence.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.5
fence.node_tree.links.new(fence.node_tree.nodes["Brick Texture"].outputs["Color"],
                          fence.node_tree.nodes["Principled BSDF"].inputs["Emission Color"])
# Low enough that Val's sunhat shows above it as she walks along her side.
FENCE_Y, FENCE_H = Y1 + 2.0, 1.12
outside.append(lib.box("fence", -6.0, FENCE_Y, 0, 6.4, FENCE_Y + 0.05, FENCE_H, fence))
gum = lib.mat("gum", "#6e8a5a", 0.9, "#6e8a5a", 0.35)
for i, (tx, tz, tr) in enumerate([(-1.8, 3.2, 1.2), (0.6, 3.6, 1.4), (2.6, 3.0, 1.0)]):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=tr, location=(tx, Y1 + 4.5, tz))
    o = bpy.context.active_object
    o.name = f"tree{i}"
    o.scale = (1.0, 0.5, 0.85)
    o.data.materials.append(gum)
    outside.append(o)
outside.append(lib.box("ground_out", -6.0, Y1 + T, -0.05, 6.4, Y1 + 6.0, 0.0, lib.mat("grass", "#7f9f56", 0.9, "#7f9f56", 0.4)))

# ------------------------------------------------------------------ bench run (north wall)
BX0, BX1, BY0 = X0, 1.28, Y1 - 0.6
add(lib.box("cab_run", BX0, BY0 + 0.04, 0.1, BX1, Y1, 0.86, M["cab"], 0.006))
add(lib.box("kick", BX0, BY0 + 0.08, 0.0, BX1, Y1, 0.1, M["dark"]))
add(lib.box("benchtop", BX0, BY0, 0.86, BX1 + 0.02, Y1, 0.9, M["top"], 0.004))
# cabinet door seams and handles
for i, x in enumerate([-1.5, -0.9, -0.3, 0.3, 0.9]):
    add(lib.box(f"seam{i}", x - 0.004, BY0 + 0.035, 0.12, x + 0.004, BY0 + 0.045, 0.84, M["dark"]))
for i, x in enumerate([-1.56, -1.44, -0.96, -0.84, -0.36, -0.24, 0.24, 0.36, 0.84, 0.96]):
    add(lib.box(f"handle{i}", x - 0.008, BY0 + 0.015, 0.68, x + 0.008, BY0 + 0.04, 0.8, M["steel"]))
# oven front under the western end
add(lib.box("oven", -2.05, BY0 + 0.03, 0.14, -1.55, BY0 + 0.05, 0.8, M["dark"], 0.004))
add(lib.box("oven_bar", -2.0, BY0 + 0.0, 0.72, -1.6, BY0 + 0.03, 0.74, M["steel"]))
add(lib.box("towel", -1.98, BY0 - 0.02, 0.45, -1.72, BY0 + 0.0, 0.73, M["towel"]))
# cooktop
for i, (x, y) in enumerate([(-1.95, 1.35), (-1.7, 1.35), (-1.95, 1.6), (-1.7, 1.6)]):
    add(lib.cyl(f"hob{i}", x, y, 0.9, 0.905, 0.08, M["dark"], 16))
# sink under the window
add(lib.box("sink_rim", -0.25, BY0 + 0.1, 0.9, 0.65, Y1 - 0.06, 0.905, M["steel"]))
add(lib.box("sink_bowl", -0.2, BY0 + 0.14, 0.75, 0.6, Y1 - 0.1, 0.902, M["dark"]))
add(lib.cyl("tap", 0.2, Y1 - 0.05, 0.9, 1.15, 0.015, M["steel"], 10))
add(lib.box("spout", 0.185, Y1 - 0.2, 1.13, 0.215, Y1 - 0.04, 1.16, M["steel"]))
# splashback tiles up to the sill
add(lib.box("splash_l", BX0, Y1 - 0.01, 0.9, WX0, Y1, 1.5, M["tile"]))
add(lib.box("splash_m", WX0, Y1 - 0.01, 0.9, WX1, Y1, WZ0 - 0.03, M["tile"]))
add(lib.box("splash_r", WX1, Y1 - 0.01, 0.9, BX1, Y1, 1.5, M["tile"]))
# overhead cupboards either side of the window
add(lib.box("upper_l", BX0, Y1 - 0.34, 1.55, WX0 - 0.15, Y1, 2.25, M["cab"], 0.006))
add(lib.box("upper_seam", -1.36, Y1 - 0.35, 1.57, -1.35, Y1 - 0.34, 2.23, M["dark"]))

# bench clutter
add(lib.cyl("kettle", -1.2, 1.5, 0.9, 1.12, 0.09, M["kettle"], 20, 0.07))
add(lib.cyl("kettle_lid", -1.2, 1.5, 1.12, 1.15, 0.04, M["dark"], 12))
add(lib.box("kettle_handle", -1.3, 1.48, 0.98, -1.27, 1.52, 1.12, M["dark"]))
# The mug that says SPARROW (too small to read from here; you read it close up).
MUGX, MUGY = -0.92, 1.4
add(lib.cyl("mug", MUGX, MUGY, 0.9, 1.02, 0.05, M["mug"], 20))
add(lib.box("mug_name", MUGX - 0.032, MUGY - 0.052, 0.94, MUGX + 0.032, MUGY - 0.046, 0.98, M["paper"]))
add(lib.box("mug_handle", MUGX + 0.048, MUGY - 0.008, 0.93, MUGX + 0.075, MUGY + 0.008, 1.0, M["mug"]))
add(lib.box("toaster", -0.6, 1.5, 0.9, -0.38, 1.66, 1.08, M["steel"], 0.02))
add(lib.cyl("bowl", 0.95, 1.45, 0.9, 0.97, 0.14, M["wood"], 20, 0.09))
for i, (x, y) in enumerate([(0.9, 1.42), (1.0, 1.48), (0.96, 1.38)]):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.045, location=(x, y, 0.985))
    o = bpy.context.active_object
    o.data.materials.append(M["fruit"])
    bpy.ops.object.shade_smooth()
    add(o)
# a pot plant on the sill
add(lib.cyl("pot", 0.65, Y1 - 0.02, WZ0, WZ0 + 0.11, 0.06, M["kettle"], 14, 0.05))
for i in range(5):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.05,
                                         location=(0.65 + 0.04 * math.cos(i * 1.3), Y1 - 0.02 + 0.03 * math.sin(i),
                                                   WZ0 + 0.16 + 0.02 * (i % 2)))
    o = bpy.context.active_object
    o.data.materials.append(M["green"])
    add(o)

# ------------------------------------------------------------------ fridge (north-east corner)
FX0, FX1, FY0, FY1, FZ = 1.36, 2.04, 1.04, 1.76, 1.78
add(lib.box("fridge", FX0, FY0, 0.02, FX1, FY1, FZ, M["fridge"], 0.04))
add(lib.box("fridge_seam", FX0 + 0.02, FY0 - 0.004, 1.18, FX1 - 0.02, FY0, 1.19, M["dark"]))
add(lib.box("fridge_handle", FX1 - 0.09, FY0 - 0.04, 0.6, FX1 - 0.07, FY0 - 0.01, 1.1, M["steel"]))
add(lib.box("fridge_handle2", FX1 - 0.09, FY0 - 0.04, 1.26, FX1 - 0.07, FY0 - 0.01, 1.5, M["steel"]))
# The shopping list, in their handwriting (a lined pad page under a magnet)
LX0, LX1, LZ0, LZ1 = FX0 + 0.08, FX0 + 0.27, 0.74, 1.08
add(lib.box("list", LX0, FY0 - 0.004, LZ0, LX1, FY0, LZ1, M["paper"]))
for i in range(6):
    z = LZ1 - 0.06 - i * 0.042
    add(lib.box("list_line", LX0 + 0.02, FY0 - 0.006, z, LX0 + 0.02 + (0.15 if i % 3 else 0.1), FY0 - 0.004, z + 0.008,
                M["ink"]))
add(lib.cyl("magnet", (LX0 + LX1) / 2, FY0 - 0.01, LZ1 - 0.01, LZ1 + 0.005, 0.016, M["kettle"], 10))
# The photo: frame (baked) and picture (SWAP_photo, swapped at runtime).
# Big enough to read the change from a few steps away on a phone.
PX, PZ, PW, PH = 1.69, 1.47, 0.34, 0.42
add(lib.box("photo_card", PX - PW / 2 - 0.012, FY0 - 0.006, PZ - PH / 2 - 0.012,
            PX + PW / 2 + 0.012, FY0, PZ + PH / 2 + 0.03, M["paper"]))
add(lib.cyl("photo_magnet", PX, FY0 - 0.012, PZ + PH / 2 + 0.012, PZ + PH / 2 + 0.024, 0.014, M["teal"], 10))
photo = lib.plane("SWAP_photo", PX, FY0 - 0.008, PZ, PW, PH, None, rot=(math.pi / 2, 0, 0))

# ------------------------------------------------------------------ table and chairs
TXc, TYc = -0.25, -0.55
add(lib.box("table_top", TXc - 0.6, TYc - 0.42, 0.72, TXc + 0.6, TYc + 0.42, 0.76, M["wood"], 0.01))
for dx in (-0.54, 0.54):
    for dy in (-0.36, 0.36):
        add(lib.box("leg", TXc + dx - 0.025, TYc + dy - 0.025, 0, TXc + dx + 0.025, TYc + dy + 0.025, 0.72, M["wood"]))


def chair(cx, cy, facing):
    s = 1 if facing > 0 else -1  # +1: chair back on the south side
    add(lib.box("seat", cx - 0.21, cy - 0.21, 0.44, cx + 0.21, cy + 0.21, 0.48, M["chair"], 0.01))
    for dx in (-0.18, 0.18):
        for dy in (-0.18, 0.18):
            add(lib.box("cleg", cx + dx - 0.018, cy + dy - 0.018, 0, cx + dx + 0.018, cy + dy + 0.018, 0.44, M["wood"]))
    by = cy - 0.2 * s
    add(lib.box("cback", cx - 0.2, by - 0.02, 0.62, cx + 0.2, by + 0.02, 0.86, M["chair"], 0.01))
    for dx in (-0.18, 0.18):
        add(lib.box("cpost", cx + dx - 0.018, by - 0.018, 0.48, cx + dx + 0.018, by + 0.018, 0.86, M["wood"]))


chair(TXc - 0.25, TYc - 0.6, 1)
chair(TXc + 0.3, TYc + 0.62, -1)
# The stand-in card, left on the table where you'd find it.
CX, CY = TXc + 0.1, TYc - 0.12
add(lib.box("card", CX - 0.09, CY - 0.06, 0.76, CX + 0.09, CY + 0.06, 0.763, M["paper"]))
add(lib.box("card_band", CX - 0.09, CY + 0.03, 0.763, CX + 0.09, CY + 0.045, 0.7635, M["teal"]))
add(lib.box("card_key", CX + 0.12, CY - 0.03, 0.76, CX + 0.17, CY - 0.015, 0.765, M["steel"]))

# pendant light over the table (off in the morning)
add(lib.cyl("cord", TXc, TYc, 1.75, H, 0.006, M["dark"], 6))
add(lib.cyl("lampshade", TXc, TYc, 1.55, 1.78, 0.22, M["shade"], 24, 0.06))

# wall clock and calendar on the south wall
clock = lib.cyl("clock", 0.9, Y0 + 0.03, 0, 0.03, 0.17, M["trim"], 28)
clock.rotation_euler = (math.pi / 2, 0, 0)
clock.location = (0.9, Y0 + 0.015, 1.85)
add(clock)


def clock_hand(name, minutes_of_60, length, width):
    """A hand pointing at a position on the dial (0 = twelve o'clock), seen from the room (looking south)."""
    o = lib.box(name, -width / 2, -0.003, 0, width / 2, 0.003, length, M["dark"])
    # Looking south, clockwise on the dial is a rotation about +Y.
    o.rotation_euler = (0, math.radians(-minutes_of_60 * 6), 0)
    o.location = (0.9, Y0 + 0.034, 1.85)
    return add(o)


clock_hand("clock_h", 38.3, 0.09, 0.016)   # hour hand between seven and eight
clock_hand("clock_m", 40, 0.14, 0.01)      # twenty to eight
# The calendar: a gum-tree picture above a month grid, today circled in red.
KX0, KX1, KZ0, KZ1 = -1.55, -0.9, 1.0, 1.82
add(lib.box("calendar", KX0, Y0, KZ0, KX1, Y0 + 0.01, KZ1, M["paper"]))
add(lib.box("calendar_pic", KX0 + 0.03, Y0 + 0.01, 1.44, KX1 - 0.03, Y0 + 0.012, KZ1 - 0.03, M["green"]))
for i in range(6):  # grid rows
    z = 1.04 + i * 0.065
    add(lib.box("cal_row", KX0 + 0.03, Y0 + 0.01, z, KX1 - 0.03, Y0 + 0.013, z + 0.004, M["dark"]))
for i in range(8):  # grid columns
    x = KX0 + 0.03 + i * (KX1 - KX0 - 0.06) / 7
    add(lib.box("cal_col", x - 0.002, Y0 + 0.01, 1.04, x + 0.002, Y0 + 0.013, 1.365, M["dark"]))
CDX, CDZ = KX0 + 0.03 + 4.5 * (KX1 - KX0 - 0.06) / 7, 1.04 + 2.5 * 0.065
for dx0, dz0, dx1, dz1 in [(-0.05, -0.035, 0.05, -0.025), (-0.05, 0.025, 0.05, 0.035),
                           (-0.05, -0.035, -0.04, 0.035), (0.04, -0.035, 0.05, 0.035)]:
    add(lib.box("cal_circle", CDX + dx0, Y0 + 0.013, CDZ + dz0, CDX + dx1, Y0 + 0.016, CDZ + dz1, M["red"]))
add(lib.cyl("cal_nail", (KX0 + KX1) / 2, Y0 + 0.01, KZ1 - 0.005, KZ1 + 0.01, 0.008, M["steel"], 8))

# ------------------------------------------------------------------ lights
lib.world("#a9c6e2", 0.35)
sun = lib.sun_towards((-0.55, -0.75, -0.42), 4.5, "#fff0d6")
lib.area_light("window_fill", (0.2, Y1 - 0.05, 1.56), (0, -1, -0.25), 1.6, 1.08, 60, "#d8e6ff")
lib.area_light("bounce", (0, 0, H - 0.05), (0, 0, -1), 3.0, 2.6, 25, "#ffe8c8")

# ------------------------------------------------------------------ helpers for the game
helpers = []
# Collision boxes (players are 0.25 m radius; the game pads boxes)
helpers += [
    lib.helper_box("COL_bench", BX0, BY0, 0, BX1 + 0.02, Y1, 1.0),
    lib.helper_box("COL_fridge", FX0, FY0, 0, FX1, FY1, FZ),
    lib.helper_box("COL_table", TXc - 0.6, TYc - 0.42, 0, TXc + 0.6, TYc + 0.42, 0.8),
    lib.helper_box("COL_chair1", TXc - 0.48, TYc - 0.83, 0, TXc - 0.02, TYc - 0.37, 0.9),
    lib.helper_box("COL_chair2", TXc + 0.07, TYc + 0.39, 0, TXc + 0.53, TYc + 0.85, 0.9),
    lib.helper_box("COL_wall_n", X0 - 1, Y1, 0, X1 + 1, Y1 + 1, H),
    lib.helper_box("COL_wall_s", X0 - 1, Y0 - 1, 0, X1 + 1, Y0, H),
    lib.helper_box("COL_wall_e", X1, Y0 - 1, 0, X1 + 1, Y1 + 1, H),
    lib.helper_box("COL_wall_w", X0 - 1, Y0 - 1, 0, X0, Y1 + 1, H),
]
# Things you can look at closely
helpers += [
    lib.helper_box("INT_card", CX - 0.16, CY - 0.13, 0.7, CX + 0.2, CY + 0.13, 0.86, {"label": "Card"}),
    lib.helper_box("INT_photo", PX - 0.14, FY0 - 0.06, PZ - 0.16, PX + 0.14, FY0, PZ + 0.18, {"label": "Photo"}),
    lib.helper_box("INT_door", X0 - 0.14, DY0, 0, X0 + 0.02, DY1, DZ, {"label": "Hall door"}),
    lib.helper_box("INT_mug", MUGX - 0.11, MUGY - 0.11, 0.88, MUGX + 0.12, MUGY + 0.1, 1.08, {"label": "Mug"}),
    lib.helper_box("INT_calendar", KX0 - 0.03, Y0, KZ0 - 0.03, KX1 + 0.03, Y0 + 0.08, KZ1 + 0.03, {"label": "Calendar"}),
    lib.helper_box("INT_list", LX0 - 0.03, FY0 - 0.06, LZ0 - 0.03, LX1 + 0.02, FY0, LZ1 + 0.04, {"label": "List"}),
    # Val, over the side fence: only active while she's there (main.ts)
    lib.helper_box("INT_window", WX0, Y1 - 0.02, WZ0, WX1, Y1 + 0.05, WZ1, {"label": "Window"}),
]

# Val's sunhat: the only part of her you see, bobbing along above the side fence. The game moves it.
val = bpy.data.objects.new("ACTOR_val", None)
bpy.context.scene.collection.objects.link(val)
val.location = (-4.5, FENCE_Y + 0.35, FENCE_H - 0.03)
val.scale = (1.25, 1.25, 1.25)
# A generous garden sunhat: it has to read at a glance through the window on a phone.
hat = [lib.cyl("val_brim", 0, 0, 0.16, 0.18, 0.34, M["straw"], 32, 0.27),
       lib.cyl("val_crown", 0, 0, 0.18, 0.33, 0.14, M["straw"], 24, 0.12),
       lib.cyl("val_band", 0, 0, 0.18, 0.23, 0.143, M["top"], 24, 0.134),
       lib.cyl("val_head", 0, 0, -0.06, 0.18, 0.1, lib.mat("val_hair", "#b8b2a8", 0.9), 16, 0.11)]
for o in hat:
    o.parent = val
    o.visible_shadow = False
helpers.append(val)
helpers += hat
spawn_e = lib.spawn(0.9, -1.2, 25)  # by the south wall, looking towards the window and fridge

# ------------------------------------------------------------------ preview or bake + export
if PREVIEW:
    for o in outside:
        o.visible_shadow = False
    views = {"window": ((1.4, -1.6, 1.6), (-0.2, 1.0, 1.0)), "fridge": ((0.6, 0.2, 1.6), (1.7, 1.0, 1.35)),
             "south": ((0.2, 1.0, 1.6), (-1.2, -1.8, 1.3))}
    v = str(lib.arg("view", "window"))
    name = "kitchen-preview.png" if v == "window" else f"kitchen-preview-{v}.png"
    lib.render_preview(lib.out_path("docs", "img", name), *views[v])
    sys.exit(0)

# The outside scenery must not shade the room (it would block the sun).
for o in outside:
    o.visible_shadow = False
baked = lib.join(static, "BAKED_kitchen")
# A wide island margin: thin faces (the window reveal) otherwise pick up their neighbours' colour
# in the smaller mipmaps, which drew a red line round the window.
lib.unwrap(baked, margin=0.012)
img = lib.bake_lighting(baked, SIZE, SAMPLES, "kitchen_light")
png = lib.out_path("assets", "build", "kitchen_light.png")
lib.tonemap_save(img, png, exposure=1.0, blur=1)
lib.use_baked_material(baked, png, "kitchen_baked")

out = lib.join(outside, "BAKED_outside")
out.visible_shadow = False
lib.unwrap(out)
img2 = lib.bake_lighting(out, 256, 32, "outside_light")
png2 = lib.out_path("assets", "build", "kitchen_outside.png")
lib.tonemap_save(img2, png2, exposure=1.0, blur=1)
lib.use_baked_material(out, png2, "outside_baked")

photo_mat = lib.mat("photo", "#ffffff", 1.0)
photo.data.materials.append(photo_mat)
lib.export_glb(lib.out_path("assets", "build", "kitchen.glb"), [baked, out, photo, spawn_e] + helpers)
print("STANDIN: exported kitchen.glb")
