"""The kit the dollhouse rooms (doll_*.py) are built with: parts, the red bag, stills, and the bake and export.

A room script imports lib, calls lib.reset(), then imports this. Parts collect in `room` (always there, or a wall that
sinks), `movers` (people and things that come and go), `pics` (paper the game prints on) and `helpers` (hit boxes).

What the game reads (src/doll/room.ts):
  BASE           the floor, furniture and yard: always there. BASE_fine is the part seen close up.
  WALL_<side>    n, s, e, w or y. Sinks into the base when it's between you and the room.
  ACTOR_<who>    a person, with ARM_<who> or HEAD_<who> (each turns about its "pivot").
  PROP_<id>      a thing the game shows, hides or turns (about its "pivot", if it has one).
  PIC_<name>     blank paper planes the game prints on (public/img/doll_*.webp and the fridge photo).
  INT_<id>       invisible hit boxes. "wall": the wall it goes down with. "back": only from this side of it.
Vertex colour red is gloss: how much the surface catches the light as you turn the room.
"""
import math
import os
import sys
import time

import bpy
import lib
from mathutils import Matrix, Vector

QUICK = bool(lib.arg("quick"))
PREVIEW = lib.arg("preview")
F, N = lib.mat, lib.noise_mat
room, movers, pics, helpers = [], [], [], []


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


# ---------------------------------------------------------------- parts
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


def pic(name, x, y, z, w, h, facing, paper=0.0, g=None, rot=None):
    """Blank paper (baked) with a printable plane just proud of it."""
    rz = {"s": 0, "n": math.pi}[facing]
    s = -1 if facing == "s" else 1
    rb(x - w / 2 - paper, min(y, y + s * 0.003), z - h / 2 - paper, x + w / 2 + paper, max(y, y + s * 0.003), z + h / 2 + paper, F("paper", "#ffffff", 0.9), r=0.001, seg=1, g=g or "core", dens=1.5)
    p = lib.plane("PIC_" + name, x, y + s * 0.0045, z, w, h, None, rot=(math.pi / 2, 0, rz))
    if g:
        p["wall"] = g
    pics.append(p)


def hit(id_, x0, y0, z0, x1, y1, z1, wall=None, back=None):
    extras = {k: v for k, v in (("wall", wall), ("back", back)) if v}
    helpers.append(lib.helper_box("INT_" + id_, x0, y0, z0, x1, y1, z1, extras or None))


def red_bag(x, y, deg):
    """The packed red bag (group "bag"), set down at an angle."""
    red, dark, brass = N("bag", "#c13a2c", "#cf4838", (90, 90, 90), 2, 0.9), F("bag_d", "#7d2219", 0.8), F("brass", "#d9ab55", 0.3)
    honey = N("honey", "#cf9a58", "#dfb072", (38, 4, 38), 4, 0.6)
    kw = dict(g="bag", to=movers)

    def duffel(u, v):
        """A soft canvas barrel lying along Y, sagging a little in the middle."""
        a = 2 * math.pi * u
        t = v * 2 - 1
        end = min(1.0, math.sqrt(max(0.0, 1 - abs(t) ** 7)))
        r = 0.165 * end * (1 + 0.022 * math.sin(9 * t + 2) + 0.018 * math.sin(3 * a + 4 * t))
        bx_, z = r * math.cos(a) * 1.08, r * math.sin(a)
        if z < -0.12:
            z = -0.12 + (z + 0.12) * 0.25
        return (x + bx_, y + t * 0.33, 0.137 + z - 0.018 * math.exp(-(t / 0.35) ** 2) * (z > 0))

    add(lib.sheet("duffel", duffel, 32, 24, red, 0.003), dens=1.6, **kw)
    tu([(x + 0.004, y + t * 0.26, 0.305 - 0.02 * math.exp(-(t / 0.35) ** 2)) for t in (-1, -0.5, 0, 0.5, 1)], 0.006, dark, sides=1, dens=1.6, **kw)
    bl(x + 0.004, y + 0.24, 0.31, 0.012, brass, gloss=1, seg=10, **kw)
    for t in (-0.14, 0.14):
        tu([(x + 0.182 * math.cos(a), y + t, 0.137 + 0.172 * math.sin(a) - (0.012 if a > 0.6 else 0)) for a in [-0.7, -0.3, 0.2, 0.7, 1.15, 1.6, 2.1, 2.7, 3.3, 3.8]], 0.0125, dark, sides=1, dens=1.6, **kw)
    for s in (-1, 1):
        tu([(x + s * 0.075, y - 0.14, 0.288), (x + s * 0.05, y - 0.1, 0.37), (x + s * 0.035, y, 0.405), (x + s * 0.05, y + 0.1, 0.37), (x + s * 0.075, y + 0.14, 0.288)], 0.0115, dark, sides=2, res=6, dens=1.6, **kw)
    rb(x - 0.055, y - 0.045, 0.392, x + 0.055, y + 0.045, 0.418, dark, r=0.012, seg=3, dens=1.6, **kw)
    tag = rb(-0.028, -0.002, -0.085, 0.028, 0.002, 0.0, honey, r=0.002, dens=2, **kw)
    tag.rotation_euler, tag.location = (0, 0.25, math.pi / 2 - 0.2), (x + 0.2, y + 0.13, 0.245)
    bpy.context.view_layer.update()
    spin = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(deg), 4, "Z") @ Matrix.Translation((-x, -y, 0))
    for o in movers:
        if o["grp"] == "bag":
            o.matrix_world = spin @ o.matrix_world


# ---------------------------------------------------------------- a still
def still(views, planes, hide=()):
    """--preview <view>: render one of views[name] = (yaw, pitch, distance, target) and stop.
    planes: {group: is this camera position beyond it?}, for the walls that would have sunk."""
    print("STANDIN: modelled in", round(time.process_time(), 1), "s,", len(room), "+", len(movers), "parts")
    if not PREVIEW:
        return
    sc = bpy.context.scene
    for o in list(hide) + [o for o in bpy.data.objects if o.type == "LIGHT"]:
        o.visible_camera = False
    yaw, pitch, dist, t = views[str(PREVIEW)]
    y, p = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    pos = Vector(t) + d * dist
    down = {g for g, beyond in planes.items() if beyond(pos)}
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


# ---------------------------------------------------------------- the bake and the export
def bake(name, fill, least, pivots, coming_and_going, exposure=(1.0, 1.12), samples=220):
    """Bake the room and the movers to one atlas each, split them back into parts, and export doll_<name>.glb.
    pivots: {part name: (x, y, z)}, in Blender axes. coming_and_going: groups that must not leave a shadow in the room."""
    size, light, spp = (1024, 512, 48) if QUICK else (2048, 1024, samples)
    still_, moving = lib.merge_alike(room), lib.merge_alike(movers)
    lib.unwrap_dense(still_)
    lib.unwrap_dense(moving)
    base = lib.join_groups(still_, "BASE")
    lib.pack(base)
    for o in helpers + pics:
        o.hide_render = True
    for o in moving:
        o.hide_render = o["grp"] in coming_and_going
    png = lib.out_path("assets", "build", f"doll_{name}_light.png")
    lib.bake_clean(base, png, size, light, spp, exposure=exposure[0], fill=fill, least=least)
    for o in moving:
        o.hide_render = False
    mov = lib.join_groups(moving, "MOVERS")
    lib.pack(mov, 0.004)
    png2 = lib.out_path("assets", "build", f"doll_{name}_movers_light.png")
    lib.bake_clean(mov, png2, size // 2, light // 2, spp, exposure=exposure[1], least=least)
    lib.use_baked_material(base, png, "doll_room")
    lib.use_baked_material(mov, png2, "doll_movers")
    out = []
    for g, o in lib.split_groups(base).items():
        o.name = {"core": "BASE", "fine": "BASE_fine"}.get(g, "WALL_" + g)
        out.append(o)
    names = {"arm": "ARM_val", "val": "ACTOR_val", "dad": "ACTOR_dad", "head": "HEAD_dad"}
    for g, o in lib.split_groups(mov).items():
        o.name = names.get(g, "PROP_" + g)
        if o.name in pivots:  # three.js axes: compression moves origins, so say where it turns
            x, y, z = pivots[o.name]
            o["pivot"] = [x, z, -y]
        out.append(o)
    pm = lib.mat("pic", "#ffffff")
    for p in pics:
        p.hide_render = False
        if not p.data.materials:
            p.data.materials.append(pm)
    lib.export_glb(lib.out_path("assets", "build", f"doll_{name}.glb"), out + pics + helpers)
    print(f"STANDIN: exported doll_{name}.glb", {o.name: len(o.data.polygons) for o in out})
