"""The photo on the dollhouse fridge, in its two versions (see photo_gate.py for the first-person game's).

    blender -b -P tools/blender/doll_photo.py [-- --only stayed|left]

  doll_photo_stayed.png  the gate shut, a packed red bag on the verandah
  doll_photo_left.png    the gate open, no bag
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402

W, H = 600, 756


def build(gate_open, out):
    lib.reset()
    lib._mats.clear()
    rnd = random.Random(17)
    F, N, rb = lib.mat, lib.noise_mat, lib.rbox
    boards = lib.brick_mat("boards", "#f4e8c8", "#efe1bd", "#c4b48c", 6.0, 0.17, 0.012, 0.0, 0.8, axes="XZ")
    trim, roof = F("trim", "#fffaf0", 0.5), lib.brick_mat("roof", "#b4523c", "#a94a36", "#8a3a2a", 0.12, 9.0, 0.02, 0.0, 0.7, axes="XY")
    door, door2, brass = F("door", "#4f9a90", 0.5), F("door2", "#3f877e", 0.5), F("brass", "#d9ab55", 0.3)
    grass = N("grass", "#8fae58", "#a9c36c", (3, 3, 3), 5, 0.9)
    leaf, leaf2 = N("leaf", "#55803f", "#7ba357", (8, 8, 8), 2), N("leaf2", "#456f3d", "#648f4c", (8, 8, 8), 2)
    lib.box("ground", -14, -8, -0.1, 14, 16, 0, grass)
    lib.box("foot", -14, -3.2, -0.1, 14, -0.5, 0.012, N("con", "#d0c4b0", "#dcd1bd", (4, 4, 4), 3))
    lib.box("path", -0.55, -0.5, 0, 0.55, 3.4, 0.016, N("con2", "#d8cbb4", "#e3d8c4", (4, 4, 4), 3))
    # the house
    lib.box("house", -5, 5.0, 0, 5, 9, 3.05, boards)
    lib.box("deck", -5, 3.5, 0, 5, 5.0, 0.36, N("deck", "#a8754a", "#b98658", (1, 20, 20), 3))
    rb("step", -0.75, 3.1, 0, 0.75, 3.5, 0.19, trim, 0.02)
    rb("fascia", -5.25, 3.3, 2.62, 5.25, 3.4, 2.8, trim, 0.01)
    r = lib.box("vroof", -5.3, 0, 0, 5.3, 1.95, 0.05, roof)
    r.rotation_euler, r.location = (0.3, 0, 0), (0, 4.2, 3.05)
    lib.prism("mainroof", -5.5, 4.7, 5.5, 9.6, 3.1, 5.2, "x", roof)
    rb("chimney", 2.6, 6.6, 4.2, 3.2, 7.2, 5.7, F("brick", "#a9654a", 0.9), 0.02)
    for x in (-4.9, -2.7, -1.15, 1.15, 2.7, 4.9):
        lib.lathe("post", [(0.07, 0), (0.07, 0.75), (0.045, 0.85), (0.06, 1.2), (0.045, 1.6), (0.07, 1.7), (0.07, 2.3)], x, 3.6, 0.36, trim, 16)
        for s in (-1, 1):  # a bit of iron lace at each post
            if abs(x + s * 0.4) < 5:
                lib.tube("lace", [(x, 3.6, 2.22), (x + s * 0.12, 3.6, 2.42), (x + s * 0.4, 3.6, 2.6)], 0.022, trim)
                lib.tube("lace2", [(x + s * 0.05, 3.6, 2.5), (x + s * 0.15, 3.6, 2.56), (x + s * 0.12, 3.6, 2.46)], 0.014, trim)
    for a, b in ((-4.9, -2.7), (-2.7, -1.15), (1.15, 2.7), (2.7, 4.9)):
        rb("rail", a, 3.57, 1.05, b, 3.63, 1.11, trim, 0.01)
        n = int((b - a) / 0.16)
        for i in range(1, n):
            lib.box("bal", a + i * (b - a) / n - 0.013, 3.587, 0.36, a + i * (b - a) / n + 0.013, 3.613, 1.06, trim)
    rb("door", -0.46, 4.94, 0.36, 0.46, 5.0, 2.42, door, 0.01)
    for x0, x1 in ((-0.36, -0.05), (0.05, 0.36)):
        for z0, z1 in ((0.55, 1.2), (1.38, 2.26)):
            rb("dp", x0, 4.925, z0, x1, 4.95, z1, door2, 0.02)
    lib.ball("knob", 0.38, 4.9, 1.32, 0.035, brass)
    for a in ((-0.6, 0.36, -0.46, 2.42), (0.46, 0.36, 0.6, 2.42), (-0.64, 2.42, 0.64, 2.56)):
        rb("arch", a[0], 4.92, a[1], a[2], 4.99, a[3], trim, 0.01)
    rb("plate", 0.72, 4.96, 1.75, 1.0, 4.99, 1.98, F("np", "#2f5f63"), 0.02)
    tx = bpy.data.curves.new("t", "FONT")
    tx.body, tx.size, tx.align_x, tx.align_y, tx.extrude = "17", 0.19, "CENTER", "CENTER", 0.003
    to = lib._link(bpy.data.objects.new("t", tx))
    to.location, to.rotation_euler = (0.86, 4.95, 1.865), (math.pi / 2, 0, 0)
    tx.materials.append(trim)
    glass, lace = F("glass", "#6d8288", 0.2), F("lace", "#efe8da", 0.9)
    for x in (-2.9, 2.9):
        rb("win", x - 0.75, 4.95, 1.05, x + 0.75, 5.0, 2.3, trim, 0.01)
        for s in (-1, 1):
            lib.box("pane", x + s * 0.35 - 0.31, 4.94, 1.14, x + s * 0.35 + 0.31, 4.955, 2.21, glass)
            lib.sheet("curt", lambda u, v, s=s, x=x: (x + s * (0.66 - 0.3 * u * (1 - 0.4 * v)), 4.93 + 0.01 * math.sin(u * 30), 2.2 - v * 1.05), 24, 6, lace)
        lib.box("bar", x - 0.66, 4.925, 1.655, x + 0.66, 4.95, 1.695, trim)
    # garden
    for i in range(46):
        s = -1 if i % 2 else 1
        x, y = s * rnd.uniform(1.2, 4.9), rnd.uniform(2.85, 3.25)
        lib.ball("bush", x, y, rnd.uniform(0.1, 0.42), rnd.uniform(0.17, 0.3), leaf if i % 3 else leaf2, (1.1, 0.8, 0.85), 14, 0.14, i)
        if i % 2 == 0 or i % 5 == 0:
            for k in range(3):
                lib.ball("rose", x + rnd.uniform(-0.2, 0.2), y - 0.2, rnd.uniform(0.3, 0.62), 0.05, F(f"rose{k}", ["#e58a86", "#f6d9c9", "#d9594f"][k]), seg=10)
    for i, (x, y, z, q) in enumerate([(-6.6, 8, 5.4, 1.7), (-5.2, 8.6, 6.5, 1.5), (-7.6, 8.4, 6.8, 1.5), (6.9, 10, 5.6, 1.9), (5.6, 10.5, 6.9, 1.4)]):
        lib.ball("gum", x, y, z, q, N("gum", "#7c9a6c", "#9ab583", (3, 3, 3), 3), (1, 0.8, 0.7), 26, 0.13, i)
    for x, y in ((-6.5, 8.2), (6.6, 10.2)):
        lib.tube("trunk", [(x, y, 0), (x + 0.2, y, 2.5), (x - 0.2, y, 5.5)], 0.2, F("bark", "#e4d8c4"))
    # the fence, and the gate
    for i in range(-32, 33):
        x = i * 0.155
        if abs(x) < 0.66:
            continue
        rb("picket", x - 0.045, -0.02, 0.04, x + 0.045, 0.015, 0.98, trim, 0.01, 1)
        lib.box("tip", x - 0.028, -0.018, 0.98, x + 0.028, 0.013, 1.02, trim)
    for s in (-1, 1):
        rb("gp", s * 0.63 - 0.06, -0.06, 0, s * 0.63 + 0.06, 0.06, 1.18, trim, 0.015)
        lib.ball("cap", s * 0.63, 0, 1.23, 0.07, trim)
        for z in (0.28, 0.76):
            rb("r", min(s * 0.63, s * 5.1), 0.012, z, max(s * 0.63, s * 5.1), 0.05, z + 0.08, trim, 0.005, 1)
    gate = [rb("g", 0.035 + i * 0.152, -0.02, 0.07, 0.125 + i * 0.152, 0.015, 0.93 + 0.13 * math.sin(math.pi * (i + 0.5) / 7), trim, 0.01, 1) for i in range(7)]
    gate += [rb("gr", 0.02, 0.012, z, 1.08, 0.045, z + 0.08, trim, 0.005, 1) for z in (0.26, 0.72)]
    a = math.radians(68 if gate_open else 0)
    for o in gate:  # hinged on the left post, swinging in towards the house
        x, y, z = o.location
        o.location = (-0.55 + x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)
        o.rotation_euler = (0, 0, a)
    rb("letterbox", 0.86, -0.3, 0.9, 1.2, -0.02, 1.14, F("lb", "#4f9a90"), 0.03)
    if not gate_open:
        bag, dark = N("bag", "#c8351f", "#d8452c", (30, 30, 30), 2, 0.9), F("bagd", "#7d2219", 0.8)
        bx, by = 0.12, 3.85

        def duffel(u, v):
            q, t = 2 * math.pi * u, v * 2 - 1
            r = 0.27 * math.sqrt(max(0.0, 1 - abs(t) ** 7)) * (1 + 0.02 * math.sin(9 * t + 2))
            return (bx + t * 0.52, by + r * math.cos(q), 0.62 + max(-0.24, r * math.sin(q)))

        lib.sheet("bag", duffel, 40, 36, bag)
        for t in (-0.23, 0.23):
            lib.tube("strap", [(bx + t, by + 0.28 * math.cos(q), 0.62 + 0.28 * math.sin(q)) for q in np.linspace(-0.8, 3.9, 11)], 0.022, dark)
        lib.tube("handle", [(bx - 0.23, by - 0.1, 0.88), (bx - 0.17, by - 0.08, 1.03), (bx, by - 0.06, 1.08), (bx + 0.17, by - 0.08, 1.03), (bx + 0.23, by - 0.1, 0.88)], 0.022, dark)
    lib.world("#b9d3ea", 0.85)
    lib.sun_towards((0.5, 0.75, -0.62), 4.2, "#ffe9c4", 1.5)
    lib.render_preview(out, (0.3, -5.6, 1.75), (0.12, 4.0, 1.42), res=(W, H), samples=int(lib.arg("samples", 90)), lens=42)


def grade(path):
    """A 1990s print: lifted blacks, warm cast, soft corners, a little grain."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], np.float32).reshape(h, w, 4)
    rgb = px[..., :3]
    rgb = (rgb - 0.5) * 1.12 + 0.55
    rgb = 0.05 + rgb * 0.95
    rgb *= np.array([1.05, 1.0, 0.87])
    yy, xx = np.mgrid[0:h, 0:w]
    v = 1 - 0.3 * (((xx - w / 2) / (w / 1.4)) ** 2 + ((yy - h / 2) / (h / 1.4)) ** 2)
    rgb *= v[..., None]
    rgb += np.random.default_rng(1).normal(0, 0.012, (h, w, 1))
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels[:] = px.ravel()
    img.save()


only = lib.arg("only")
for name, gate_open in (("stayed", False), ("left", True)):
    if only and only != name:
        continue
    p = lib.out_path("assets", "build", f"doll_photo_{name}.png")
    build(gate_open, p)
    grade(p)
    print("STANDIN: wrote", p)
