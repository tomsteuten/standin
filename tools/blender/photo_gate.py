"""The photo on the fridge: the front gate of No. 17, two versions.

    blender -b -P tools/blender/photo_gate.py

  photo_gate_stayed.png  gate shut, a packed bag left on the verandah step (they went back inside)
  photo_gate_left.png    gate open, no bag (the version where you walked out)

Placeholders: ChatGPT photos dropped into assets/raw/ can replace them (see docs/asset-prompts.md).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402

W, H = 300, 380


def build(gate_open, bag, out):
    lib.reset()
    lib._mats.clear()
    weather = lib.brick_mat("weatherboard", "#efe4c6", "#e8dcbc", "#cdbf9d", 4.0, 0.18, 0.006, 0.0, 0.8, axes="XZ")
    roof = lib.mat("roof", "#a5503c", 0.7)
    trim = lib.mat("trim", "#f5f1e6", 0.5)
    door = lib.mat("door", "#2f6d6a", 0.5)
    grass = lib.mat("grass", "#7b9a4e", 0.9)
    path = lib.mat("path", "#c9b8a0", 0.9)
    dark = lib.mat("dark", "#3a3430", 0.6)
    bagm = lib.mat("bag", "#c8402c", 0.7)
    lib.box("ground", -12, -6, -0.05, 12, 14, 0, grass)
    lib.box("path", -0.5, -6, 0, 0.5, 4.0, 0.01, path)
    # house front
    lib.box("house", -5, 4.0, 0, 5, 9, 3.0, weather)
    lib.box("verandah", -5, 2.4, 0, 5, 4.0, 0.35, trim)
    lib.box("step", -0.7, 2.0, 0, 0.7, 2.4, 0.18, trim)
    lib.box("v_roof", -5.2, 2.2, 2.6, 5.2, 4.0, 2.7, roof)
    for x in (-4.8, -2.4, 2.4, 4.8):
        lib.box("post", x - 0.06, 2.35, 0.35, x + 0.06, 2.47, 2.6, trim)
    roof_o = lib.box("roof_main", -5.4, 3.8, 3.0, 5.4, 9.2, 3.2, roof)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=7.2, radius2=0, depth=2.2, location=(0, 6.5, 4.2))
    r = bpy.context.active_object
    r.rotation_euler = (0, 0, math.pi / 4)
    r.scale = (1.0, 0.55, 1)
    r.data.materials.append(roof)
    lib.box("door", -0.5, 3.98, 0.35, 0.5, 4.0, 2.4, door)
    for x in (-2.8, 2.8):
        lib.box("window", x - 0.8, 3.98, 1.0, x + 0.8, 4.0, 2.2, dark)
        lib.box("wtrim", x - 0.88, 3.97, 0.94, x + 0.88, 3.98, 2.28, trim)
    lib.box("numplate", 0.7, 3.97, 1.7, 0.95, 3.98, 1.9, trim)
    # picket fence with the gate
    for x in np.arange(-6, 6.01, 0.16):
        if -0.55 < x < 0.55:
            continue
        lib.box("picket", x - 0.05, -0.02, 0, x + 0.05, 0.02, 1.0 + 0.04 * (abs(x * 6) % 2), trim)
    lib.box("rail", -6, 0.02, 0.3, -0.55, 0.06, 0.38, trim)
    lib.box("rail", 0.55, 0.02, 0.3, 6, 0.06, 0.38, trim)
    lib.box("rail", -6, 0.02, 0.75, -0.55, 0.06, 0.83, trim)
    lib.box("rail", 0.55, 0.02, 0.75, 6, 0.06, 0.83, trim)
    # The gate: one leaf hinged at x = -0.5
    gate = []
    for x in np.arange(-0.45, 0.46, 0.15):
        gate.append(lib.box("gpicket", x - 0.05, -0.02, 0.05, x + 0.05, 0.02, 1.05, trim))
    gate.append(lib.box("grail", -0.5, -0.06, 0.3, 0.5, -0.02, 0.38, trim))
    gate.append(lib.box("grail", -0.5, -0.06, 0.75, 0.5, -0.02, 0.83, trim))
    pivot = bpy.data.objects.new("hinge", None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.location = (-0.52, 0, 0)
    for g in gate:
        g.parent = pivot
        g.location.x += 0.52
    pivot.rotation_euler = (0, 0, math.radians(-100 if gate_open else 0))
    if bag:
        # Big and red on purpose: the change has to read from a few steps away on a phone.
        # On the verandah beside the door, above the line of the pickets.
        lib.box("bag", 0.65, 2.5, 0.35, 2.05, 3.3, 1.15, bagm, 0.14)
        lib.box("strap", 1.15, 2.85, 1.15, 1.55, 2.95, 1.42, dark)
    lib.world("#9fc3e6", 0.9)
    lib.sun_towards((-0.4, 0.6, -0.55), 3.5, "#fff1d8", 3)
    lib.render_preview(out, (0.8, -4.6, 2.3), (0, 2.6, 1.0), res=(W, H), samples=40, lens=32)


def grade(path):
    """1990s print look: lifted blacks, warm cast, soft vignette, a white border."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], np.float32).reshape(h, w, 4)
    rgb = px[..., :3]
    rgb = 0.04 + rgb * 0.95
    rgb *= np.array([1.05, 1.0, 0.86])
    yy, xx = np.mgrid[0:h, 0:w]
    v = 1 - 0.35 * (((xx - w / 2) / (w / 1.4)) ** 2 + ((yy - h / 2) / (h / 1.4)) ** 2)
    rgb *= v[..., None]
    b = 12
    rgb[:b], rgb[-b:], rgb[:, :b], rgb[:, -b:] = 0.96, 0.96, 0.96, 0.96
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels[:] = px.ravel()
    img.save()


for name, gate_open, bag in [("photo_gate_stayed", False, True), ("photo_gate_left", True, False)]:
    path = lib.out_path("assets", "build", f"{name}.png")
    build(gate_open, bag, path)
    grade(path)
    print("STANDIN: wrote", path)
