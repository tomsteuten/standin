"""Shared helpers for Stand-In's Blender asset scripts.

Every asset is built from scratch by a script so it is reproducible:
    blender -b -P tools/blender/<script>.py

Conventions (read by the game, see src/world/loadRoom.ts):
  * BAKED       one joined mesh, its lighting baked into a texture; drawn unlit.
  * COL_*       invisible collision boxes (axis-aligned, read as Box3).
  * INT_<id>    invisible hit boxes for things the player can inspect.
  * SWAP_<id>   meshes whose texture the game swaps at runtime (unlit).
  * SPAWN       an empty marking where the player starts and which way they face (SPAWN_<id>: other places).
  * DOOR_<id>   a door the game swings open; its origin is the hinge.
  * ACTOR_<id>  a person (a hat, a silhouette) the game shows, hides and moves, with its INT_<id>.
  * LAMP_<id>   a lamp the game switches on and off.
  * PROP_<id>   a small thing the game can take away (the letter).
  * GREY_*      unbaked greybox geometry, lit by the game.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def out_path(*parts):
    p = os.path.join(ROOT, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    return p


def arg(name, default=None):
    """Read `--name value` from the arguments after `--`."""
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if f"--{name}" in argv:
        i = argv.index(f"--{name}")
        return argv[i + 1] if i + 1 < len(argv) else True
    return default


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.unit_settings.system = "METRIC"
    return scene


# ---------------------------------------------------------------- materials

_mats = {}


def mat(name, color, rough=0.7, emit=None, emit_strength=0.0):
    """A flat-colour Principled material (cached by name)."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*srgb(color), 1)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emit), 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    _mats[name] = m
    return m


def srgb(hexcol):
    """'#rrggbb' -> linear RGB tuple."""
    h = hexcol.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def brick_mat(name, c1, c2, mortar, brick_w, brick_h, mortar_size=0.004, offset=0.5, rough=0.6, scale=1.0,
              axes="XY"):
    """Procedural boards / tiles (Brick Texture on object coordinates)."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    a, b = axes[0], axes[1]
    nt.links.new(sep.outputs[a], comb.inputs[0])
    nt.links.new(sep.outputs[b], comb.inputs[1])
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = offset
    br.inputs["Color1"].default_value = (*srgb(c1), 1)
    br.inputs["Color2"].default_value = (*srgb(c2), 1)
    br.inputs["Mortar"].default_value = (*srgb(mortar), 1)
    br.inputs["Scale"].default_value = scale
    br.inputs["Mortar Size"].default_value = mortar_size
    br.inputs["Brick Width"].default_value = brick_w
    br.inputs["Row Height"].default_value = brick_h
    nt.links.new(comb.outputs[0], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    _mats[name] = m
    return m


def gradient_emit_mat(name, stops, strength=1.0, axis="Z", lo=0.0, hi=1.0):
    """Emissive vertical gradient for backdrops seen through windows. stops: [(pos, '#hex'), ...]"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    outn = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mr = nt.nodes.new("ShaderNodeMapRange")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs[axis], mr.inputs["Value"])
    mr.inputs["From Min"].default_value = lo
    mr.inputs["From Max"].default_value = hi
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], (*srgb(stops[0][1]), 1)
    els[1].position, els[1].color = stops[-1][0], (*srgb(stops[-1][1]), 1)
    for pos, col in stops[1:-1]:
        e = els.new(pos)
        e.color = (*srgb(col), 1)
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], outn.inputs["Surface"])
    return m


# ---------------------------------------------------------------- geometry

def _link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def box(name, x0, y0, z0, x1, y1, z1, material=None, bevel=0.0):
    """Axis-aligned box from min corner to max corner (metres, Blender Z-up)."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (x1 - x0, y1 - y0, z1 - z0)
    o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
    if material:
        o.data.materials.append(material)
    return o


def cut(obj, x0, y0, z0, x1, y1, z1):
    """Cut a box-shaped hole (window, doorway) so the wall stays one piece: one UV island, no seams."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    c = bpy.context.active_object
    c.name = obj.name + "_cutter"
    c.scale = (x1 - x0, y1 - y0, z1 - z0)
    c.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    c.hide_render = True
    c.hide_set(True)
    mod = obj.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = c
    mod.solver = "EXACT"
    return obj


def cyl(name, x, y, z0, z1, r, material=None, verts=20, r_top=None):
    if r_top is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r_top, depth=z1 - z0,
                                        location=(x, y, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.name = name
    if material:
        o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o


def plane(name, x, y, z, w, h, material=None, rot=(math.pi / 2, 0, 0)):
    """Vertical plane (default faces -Y, i.e. towards the room from a north wall)."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if material:
        o.data.materials.append(material)
    return o


def helper_box(name, x0, y0, z0, x1, y1, z1, extras=None):
    """Invisible helper (COL_ / INT_). Exported as a mesh; the game hides it."""
    o = box(name, x0, y0, z0, x1, y1, z1)
    o.display_type = "WIRE"
    o.hide_render = True
    for k, v in (extras or {}).items():
        o[k] = v
    return o


def set_origin(o, loc):
    """Move an object's origin (its pivot in the game) without moving its geometry."""
    bpy.context.scene.cursor.location = loc
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


def prism(name, x0, y0, x1, y1, z0, z1, along="x", material=None):
    """A gable roof: footprint x0..x1, y0..y1, eaves at z0, ridge at z1 running along X or Y."""
    if along == "x":
        ym = (y0 + y1) / 2
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, ym, z1), (x1, ym, z1)]
        f = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
    else:
        xm = (x0 + x1) / 2
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (xm, y0, z1), (xm, y1, z1)]
        f = [(1, 2, 5, 4), (3, 0, 4, 5), (0, 1, 4), (2, 3, 5), (0, 3, 2, 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    o = bpy.data.objects.new(name, me)
    _link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    if material:
        o.data.materials.append(material)
    return o


def spawn(x, y, yaw_deg, name="SPAWN"):
    """yaw_deg: 0 = facing north (+Y in Blender), 90 = facing west."""
    e = bpy.data.objects.new(name, None)
    e.location = (x, y, 0)
    e["yaw"] = yaw_deg
    return _link(e)


def sun_towards(direction, strength, color="#fff2dc", angle_deg=1.5):
    d = Vector(direction).normalized()
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = strength
    light.color = srgb(color)
    light.angle = math.radians(angle_deg)
    o = bpy.data.objects.new("sun", light)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return _link(o)


def area_light(name, loc, direction, size_x, size_y, power, color="#dfe9ff"):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size_x, size_y
    light.energy = power
    light.color = srgb(color)
    o = bpy.data.objects.new(name, light)
    o.location = loc
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()
    return _link(o)


def point_light(name, loc, power, color="#ffd9a8", radius=0.05):
    light = bpy.data.lights.new(name, "POINT")
    light.energy = power
    light.color = srgb(color)
    light.shadow_soft_size = radius
    o = bpy.data.objects.new(name, light)
    o.location = loc
    return _link(o)


def world(color="#bcd3ea", strength=0.6):
    w = bpy.data.worlds.new("world")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*srgb(color), 1)
    bg.inputs["Strength"].default_value = strength
    bpy.context.scene.world = w


# ---------------------------------------------------------------- baking

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.convert(target="MESH")  # applies modifiers (bevels)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def unwrap(o, margin=0.004):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_lighting(o, size, samples, image_name):
    """Bake diffuse lighting * colour (no reflections) into one float image."""
    scene = bpy.context.scene
    img = bpy.data.images.new(image_name, size, size, float_buffer=True)
    for slot in o.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.nodes.active = node
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    bake = scene.render.bake
    bake.use_pass_direct = True
    bake.use_pass_indirect = True
    bake.use_pass_diffuse = True
    bake.use_pass_glossy = False
    bake.use_pass_transmission = False
    bake.use_pass_emit = True
    bake.margin = 16
    bake.margin_type = "EXTEND"
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="COMBINED")
    return img


def tonemap_save(img, path, exposure=1.0, blur=0):
    """Linear HDR -> filmic-ish curve -> sRGB 8-bit PNG. Optional box blur to soften bake noise."""
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[..., :3] * exposure
    if blur:
        rgb = _box_blur(rgb, blur)
    # ACES approximation (Narkowicz), gentle and warm-friendly.
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    rgb = np.clip((rgb * (a * rgb + b)) / (rgb * (c * rgb + d) + e), 0, 1)
    rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    out = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    # The data is already display-referred: store it without another transform.
    # (Set this before writing pixels: changing it afterwards reloads a blank buffer.)
    out.colorspace_settings.name = "Non-Color"
    flat = np.concatenate([rgb, np.ones((h, w, 1), np.float32)], axis=2)
    out.pixels[:] = flat.ravel()
    out.filepath_raw = path
    out.file_format = "PNG"
    out.save()
    return out


def _box_blur(a, r):
    k = 2 * r + 1
    p = np.pad(a, ((r, r), (r, r), (0, 0)), mode="edge")
    c = p.cumsum(0).cumsum(1)
    c = np.pad(c, ((1, 0), (1, 0), (0, 0)))
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return s / (k * k)


def use_baked_material(o, png_path, name):
    img = bpy.data.images.load(png_path)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    o.data.materials.clear()
    o.data.materials.append(m)
    return m


def export_glb(path, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_extras=True,
                              export_apply=True, export_lights=False, export_cameras=False,
                              export_image_format="AUTO")


def render_preview(path, cam_loc, look_at, res=(480, 270), samples=48, lens=18):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("preview_cam")
    cam_data.lens = lens
    cam = bpy.data.objects.new("preview_cam", cam_data)
    _link(cam)
    cam.location = cam_loc
    cam.rotation_euler = (Vector(look_at) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in
        scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


# ---------------------------------------------------------------- finer modelling (the dollhouse rooms)

def _new_mesh(name, verts, faces, material=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if material:
        me.materials.append(material)
    return _link(bpy.data.objects.new(name, me))


def rbox(name, x0, y0, z0, x1, y1, z1, material=None, r=0.01, seg=3):
    """A box with properly rounded edges: flat faces stay flat, edges catch the light."""
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    hx, hy, hz = (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2
    v = [(sx * hx, sy * hy, sz * hz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = _new_mesh(name, v, f, material)
    o.location = (cx, cy, cz)
    mod = o.modifiers.new("bevel", "BEVEL")
    mod.width = min(r, (x1 - x0) * 0.49, (y1 - y0) * 0.49, (z1 - z0) * 0.49)
    mod.segments = seg
    mod.limit_method = "ANGLE"
    mod.harden_normals = True
    o.data.use_auto_smooth = True
    o.data.auto_smooth_angle = math.radians(40)
    return o


def lathe(name, profile, x, y, z, material=None, seg=32):
    """Spin a profile [(radius, height), ...] about a vertical axis: cups, pots, bodies, table legs."""
    v, f = [], []
    n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v += [(x + r * math.cos(a), y + r * math.sin(a), z + h) for r, h in profile]
    for i in range(seg):
        j = (i + 1) % seg
        f += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    o = _new_mesh(name, v, f, material)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.data.use_auto_smooth = True
    o.data.auto_smooth_angle = math.radians(50)
    return o


def tube(name, pts, r, material=None, res=3, cyclic=False, sides=2):
    """A round tube through points (smoothed): taps, chrome chair frames, straps, stalks."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = sides
    cu.resolution_u = res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for p, c in zip(sp.bezier_points, pts):
        p.co = c
        p.handle_left_type = p.handle_right_type = "AUTO"
    sp.use_cyclic_u = cyclic
    o = _link(bpy.data.objects.new(name, cu))
    if material:
        cu.materials.append(material)
    me = bpy.data.meshes.new_from_object(o)  # (a curve needs no scene update to become a mesh)
    bpy.data.objects.remove(o)
    o = _link(bpy.data.objects.new(name, me))
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o


def sheet(name, fn, nu, nv, material=None, thick=0.004):
    """Cloth: a grid fn(u, v) -> (x, y, z) with u, v in 0..1, given a little thickness."""
    v = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)
         for j in range(nv) for i in range(nu)]
    o = _new_mesh(name, v, f, material)
    mod = o.modifiers.new("thick", "SOLIDIFY")
    mod.thickness = thick
    mod.offset = 0
    mod.use_quality_normals = True
    return o


def ball(name, x, y, z, r, material=None, scale=(1, 1, 1), seg=20, rough=0.0, seed=0):
    """A sphere, optionally squashed, optionally lumpy (leaves, hedges)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=1)
    for face in bm.faces:
        face.smooth = True
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    rnd = np.random.default_rng(seed)
    ph = rnd.uniform(0, 6.28, 6)
    for vert in o.data.vertices:
        c = vert.co
        k = 1.0
        if rough:
            k += rough * (math.sin(5 * c.x + ph[0]) * math.sin(6 * c.y + ph[1]) + 0.6 * math.sin(9 * c.z + ph[2] + 4 * c.x))
        vert.co = (x + c.x * r * scale[0] * k, y + c.y * r * scale[1] * k, z + c.z * r * scale[2] * k)
    o.data.update()
    if material:
        o.data.materials.append(material)
    return o


def noise_mat(name, c1, c2, scale=(1, 1, 1), detail=3.0, rough=0.7, lo=0.35, hi=0.65):
    """Two colours mixed by stretched noise: wood grain, grass, enamel, plaster."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    no = nt.nodes.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = 1.0
    no.inputs["Detail"].default_value = detail
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = lo, (*srgb(c1), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = hi, (*srgb(c2), 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], no.inputs["Vector"])
    nt.links.new(no.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    _mats[name] = m
    return m


# ---------------------------------------------------------------- cleaner baking: colour and light apart
# Colour has no noise, so it is baked sharp. Light is smooth, so it is baked smaller, denoised using each texel's
# position and normal (this Blender has no denoiser), and multiplied back in.

def face_outwards(o):
    """Baking looks out from the front of each face, so inside-out parts bake black. Closed parts turn outwards;
    open ones (a disc of tea, a label) turn to face up or south."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    seen = set()
    flip = []
    for start in bm.faces:
        if start in seen:
            continue
        part, stack = [], [start]
        seen.add(start)
        while stack:
            f = stack.pop()
            part.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g not in seen:
                        seen.add(g)
                        stack.append(g)
        bmesh.ops.recalc_face_normals(bm, faces=part)
        if any(len(e.link_faces) == 1 for f in part for e in f.edges):
            if sum((f.normal.z - 0.5 * f.normal.y) * f.calc_area() for f in part) < 0:
                flip += part
    if flip:
        bmesh.ops.reverse_faces(bm, faces=flip)
    bm.to_mesh(o.data)
    bm.free()


def merge_alike(objs):
    """Apply modifiers and join objects that share a group, gloss and texture density. Hundreds become a few dozen."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    buckets = {}
    for o in objs:
        buckets.setdefault((o.get("grp", "core"), o.get("gloss", 0.0), o.get("dens", 1.0)), []).append(o)
    for b in buckets.values():
        bpy.ops.object.select_all(action="DESELECT")
        for o in b:
            o.select_set(True)
        bpy.context.view_layer.objects.active = b[0]
        if len(b) > 1:
            bpy.ops.object.join()
        face_outwards(b[0])
    return [b[0] for b in buckets.values()]


def unwrap_dense(objs):
    """Unwrap each object at a real-world scale (times o['dens']), ready to pack together."""
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        me = o.data
        while me.uv_layers:
            me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name="UVMap")
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0,
                                 correct_aspect=False, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        a3 = a2 = 0.0
        for p in me.polygons:
            a3 += p.area
            q = uv[p.loop_start:p.loop_start + p.loop_total]
            a2 += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])) / 2
        uv *= math.sqrt(a3 / max(a2, 1e-12)) * float(o.get("dens", 1.0)) * 0.1
        me.uv_layers[0].data.foreach_set("uv", uv.ravel())


def join_groups(objs, name):
    """Join objects, remembering each one's o['grp'] as a vertex group and o['gloss'] as a vertex colour."""
    for o in objs:
        g = o.vertex_groups.new(name="G_" + o.get("grp", "core"))
        g.add(range(len(o.data.vertices)), 1.0, "REPLACE")
        ca = o.data.color_attributes.new(name="Col", type="BYTE_COLOR", domain="POINT")
        k = float(o.get("gloss", 0.0))
        ca.data.foreach_set("color", [k, k, k, 1.0] * len(o.data.vertices))
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def pack(o, margin=0.0025):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin=margin, margin_method="FRACTION", shape_method="AABB", scale=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def split_groups(o):
    """Undo join_groups: one object per group, still sharing the atlas. Returns {group: object}."""
    out = {}
    names = [g.name for g in o.vertex_groups]
    for gname in names:
        if len(names) - len(out) == 1:
            break
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.vertex_group_set_active(group=gname)
        bpy.ops.object.vertex_group_select()
        bpy.ops.mesh.separate(type="SELECTED")
        bpy.ops.object.mode_set(mode="OBJECT")
        out[gname[2:]] = next(x for x in bpy.context.selected_objects if x is not o)
    out[next(n for n in names if n[2:] not in out)[2:]] = o
    for x in out.values():
        x.vertex_groups.clear()
    return out


def _bake_pass(o, size, kind, samples, name, **kw):
    img = bpy.data.images.new(name, size, size, float_buffer=True, alpha=True)
    img.generated_color = (0, 0, 0, 0)
    for slot in o.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
        node.name = "BAKE"
        node.image = img
        nt.nodes.active = node
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.sample_clamp_indirect = 4.0
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type=kind, margin=0, use_clear=True, **kw)
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(size, size, 4)


def _denoise(light, pos, nrm, mask, passes=5, sigma=0.05):
    """Edge-avoiding wavelet filter: averages texels that are near each other in the room and face the same way."""
    k1 = np.array([1, 4, 6, 4, 1], np.float32) / 16
    out = light.copy()
    for lvl in range(passes):
        s = 1 << lvl
        acc = np.zeros_like(out)
        wsum = np.zeros(out.shape[:2] + (1,), np.float32)
        lum = np.log1p(out.mean(axis=2, keepdims=True) * 4)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                sh = (dy * s, dx * s)
                q = lambda a: np.roll(a, sh, (0, 1))  # noqa: E731
                d2 = ((q(pos) - pos) ** 2).sum(2, keepdims=True)
                w = np.exp(-d2 / (2 * (sigma * s) ** 2))
                w *= np.clip((q(nrm) * nrm).sum(2, keepdims=True), 0, 1) ** 24
                w *= np.exp(-np.abs(q(lum) - lum) / (0.35 / (lvl + 1) ** 0.5))
                w *= q(mask) * k1[dy + 2] * k1[dx + 2]
                acc += q(out) * w
                wsum += w
        out = np.where(wsum > 1e-6, acc / np.maximum(wsum, 1e-6), out)
    return out


def _bleed(rgb, mask, n):
    """Grow each island's edge outwards, so mipmaps never pick up a neighbour's colour."""
    rgb, mask = rgb.copy(), mask.copy()
    for _ in range(n):
        acc, cnt = np.zeros_like(rgb), np.zeros_like(mask)
        for sh in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            m = np.roll(mask, sh, (0, 1))
            acc += np.roll(rgb, sh, (0, 1)) * m
            cnt += m
        new = (mask == 0) & (cnt > 0)
        rgb = np.where(new, acc / np.maximum(cnt, 1), rgb)
        mask = np.where(new, 1.0, mask).astype(np.float32)
    return rgb, mask


def _resize(a, n):
    """Bilinear resize of a square image."""
    s = a.shape[0]
    if s == n:
        return a
    t = np.clip((np.arange(n) + 0.5) * s / n - 0.5, 0, s - 1)
    i0 = t.astype(int)
    i1 = np.minimum(i0 + 1, s - 1)
    f = (t - i0).astype(np.float32)
    r = a[i0] * (1 - f)[:, None, None] + a[i1] * f[:, None, None]
    return r[:, i0] * (1 - f)[None, :, None] + r[:, i1] * f[None, :, None]


def bake_clean(o, path, size, light_size, samples, exposure=1.0, fill=None, least=None):
    """Bake colour and light apart, denoise the light, recombine, tone-map, save.
    fill(pos, normal) -> light to use instead where it isn't 0 (surfaces the bake can't light).
    least(pos) -> the darkest the light may get there."""
    nrm = _bake_pass(o, light_size, "NORMAL", 1, "b_nrm", normal_space="OBJECT")
    pos = _bake_pass(o, light_size, "POSITION", 1, "b_pos")
    irr = _bake_pass(o, light_size, "DIFFUSE", samples, "b_irr", pass_filter={"DIRECT", "INDIRECT"})
    mask = (nrm[..., :3].sum(2, keepdims=True) > 0.01).astype(np.float32)
    n = nrm[..., :3] * 2 - 1
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    if fill:
        f = fill(pos[..., :3], n)[..., None]
        irr = np.where(f > 0, f, irr[..., :3]).astype(np.float32)
    if least:
        irr[..., :3] = np.maximum(irr[..., :3], least(pos[..., :3])[..., None])
    light = _denoise(irr[..., :3], pos[..., :3], n, mask)
    light, _ = _bleed(light, mask, 10)
    alb = _bake_pass(o, size, "DIFFUSE", 8, "b_alb", pass_filter={"COLOR"})
    amask = _bake_pass(o, size, "NORMAL", 1, "b_nrm2", normal_space="OBJECT")
    amask = (amask[..., :3].sum(2, keepdims=True) > 0.01).astype(np.float32)
    rgb, _ = _bleed(alb[..., :3] * _resize(light, size), amask, 14)
    img = bpy.data.images.new("b_out", size, size, float_buffer=True)
    img.pixels.foreach_set(np.concatenate([rgb, np.ones((size, size, 1), np.float32)], 2).astype(np.float32).ravel())
    return tonemap_save(img, path, exposure=exposure)
