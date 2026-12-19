"""
Small modelling kit for the Joyband 3D objects: soft plastic materials,
bevelled primitives, lathe, tubes, studio light and a camera that frames the
object by itself. Every object in objects.py is built from these.
"""
import math
import random

import bpy
from mathutils import Vector

# Brand colours come from the reference screen (black, lime, sage, wood, muted teal); food keeps its natural colours.
C = dict(
    coal="#1b1d19", coal_dark="#0f100e", lime="#dcf53f", lime_hi="#eaff7a", sage="#b9c39f", sage_light="#dfe4d0",
    mist="#f4f6ec", white="#fffdf7", teal="#4f7d73", blue="#4f86c6", cobalt="#2f5fae",
    gold="#f0b64a", wood="#c08a58", wood_light="#d9ab7f", cream="#fff1d6", crust="#d98a3d", crust_dark="#a9581f",
    rice="#ffdf9a", carrot="#f2842b", meat="#8a4a2c", meat_dark="#5f2f1c", tomato="#e2503c", leaf="#4f9b4a",
    beet="#b3214f", onion="#f0e4ea", chocolate="#5e3622", steel="#d9d9d2", dough="#fbe9cf", flame="#ffb02e", pasta="#f7cf6e",
)


def srgb(hex_color):
    value = hex_color.lstrip("#")
    rgb = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb) + (1.0,)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


_cache = {}


def mat(color, rough=0.38, metal=0.0, coat=0.35, sss=0.0, emit=0.0, glass=0.0):
    key = (color, rough, metal, coat, sss, emit, glass)
    existing = _cache.get(key)
    if existing:
        try:
            existing.name
            return existing
        except ReferenceError:
            pass
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    rgba = srgb(C.get(color, color))
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.12
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.2, 0.1, 0.08)
    if emit:
        b.inputs["Emission Color"].default_value = rgba
        b.inputs["Emission Strength"].default_value = emit
    if glass:
        b.inputs["Transmission Weight"].default_value = glass
        b.inputs["IOR"].default_value = 1.3
    _cache[key] = m
    return m


def _finish(obj, material, smooth=True):
    obj.data.materials.append(material)
    if smooth and obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=None, parent=None):
    obj.location = loc
    obj.rotation_euler = [math.radians(a) for a in rot]
    if scale is not None:
        obj.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if parent:
        obj.parent = parent
    return obj


def group(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    return place(link(bpy.data.objects.new("group", None)), loc, rot, scale, parent)


def bevel(obj, width, segments=6):
    m = obj.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.harden_normals = False
    return obj


def mesh(verts, faces, material, smooth=True):
    data = bpy.data.meshes.new("mesh")
    data.from_pydata(verts, [], faces)
    data.update()
    return _finish(link(bpy.data.objects.new("mesh", data)), material, smooth)


def box(size, material, r=0.08, **kw):
    x, y, z = (s / 2 for s in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return place(bevel(mesh(v, f, material), min(r, min(size) / 2 * 0.98), 8), **kw)


def spline(points, per=14):
    """Catmull-Rom through 2D/3D points."""
    pts = [Vector(p) for p in points]
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1:i + 3]
        for s in range(per):
            t = s / per
            out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1])
    return out


def lathe(profile, material, steps=128, smooth_profile=True, wobble=None, **kw):
    """Spin an (r, z) profile. `wobble(angle, t, r, z) -> (r, z)` bends it (cloth folds, dough pleats)."""
    pts = spline([(r, z) for r, z in profile]) if smooth_profile else [Vector(p) for p in profile]
    verts, faces, n = [], [], len(pts)
    for s in range(steps):
        a = 2 * math.pi * s / steps
        for i, p in enumerate(pts):
            r, z = p[0], p[1]
            if wobble:
                r, z = wobble(a, i / (n - 1), r, z)
            r = max(r, 0.0005)
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for s in range(steps):
        q = (s + 1) % steps
        for i in range(n - 1):
            faces.append((s * n + i, q * n + i, q * n + i + 1, s * n + i + 1))
    return place(mesh(verts, faces, material), **kw)


def cyl(r, h, material, edge=0.04, **kw):
    e = min(edge, h / 2 * 0.98, r * 0.98)
    arc = [(math.cos(a), math.sin(a)) for a in (math.pi / 2 * k / 6 for k in range(7))]
    prof = [(0, -h / 2)] + [(r - e + e * s, -h / 2 + e - e * c) for c, s in arc]
    prof += [(r - e + e * c, h / 2 - e + e * s) for c, s in arc] + [(0, h / 2)]
    return lathe(prof, material, smooth_profile=False, **kw)


def ball(r, material, squash=1.0, **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r)
    o = _finish(bpy.context.object, material)
    for v in o.data.vertices:
        v.co.z *= squash
    return place(o, **kw)


def ring(major, minor, material, **kw):
    bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=24, major_radius=major, minor_radius=minor)
    return place(_finish(bpy.context.object, material), **kw)


def tube(points, radius, material, taper=None, closed=False, smooth_path=True, **kw):
    """Round tube through points; `taper` is a list of radius factors, one per point."""
    data = bpy.data.curves.new("tube", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 8
    data.use_fill_caps = True
    path = spline([tuple(p) + (0,) * (3 - len(p)) for p in points], 10) if smooth_path else [Vector(p) for p in points]
    s = data.splines.new("POLY")
    s.points.add(len(path) - 1)
    s.use_cyclic_u = closed
    for i, p in enumerate(path):
        s.points[i].co = (*p, 1)
        if taper:
            t = i / (len(path) - 1) * (len(taper) - 1)
            k = min(int(t), len(taper) - 2)
            s.points[i].radius = taper[k] + (taper[k + 1] - taper[k]) * (t - k)
    s.use_smooth = True
    o = link(bpy.data.objects.new("tube", data))
    o.data.materials.append(material)
    return place(o, **kw)


def plate_shape(outline, depth, material, edge=0.04, holes=(), **kw):
    """Extrude a closed 2D outline (x, y) into a rounded slab."""
    data = bpy.data.curves.new("shape", "CURVE")
    data.dimensions = "2D"
    data.fill_mode = "BOTH"
    data.extrude = max(depth / 2 - edge, 0.001)
    data.bevel_depth = edge
    data.bevel_resolution = 6
    for loop in (outline, *holes):
        s = data.splines.new("POLY")
        s.points.add(len(loop) - 1)
        s.use_cyclic_u = True
        for i, p in enumerate(loop):
            s.points[i].co = (p[0], p[1], 0, 1)
    o = link(bpy.data.objects.new("shape", data))
    o.data.materials.append(material)
    return place(o, **kw)


def rounded_rect(w, h, r, n=10):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def lumpy(obj, strength, size=0.5, seed=0, subdiv=2):
    """Organic unevenness for meat, bread and cream."""
    s = obj.modifiers.new("sub", "SUBSURF")
    s.levels = s.render_levels = subdiv
    t = bpy.data.textures.new("clouds", "CLOUDS")
    t.noise_scale = size
    d = obj.modifiers.new("disp", "DISPLACE")
    d.texture = t
    d.strength = strength
    d.mid_level = 0.5
    d.texture_coords = "GLOBAL"
    return obj


def scatter(proto, transforms, parent=None):
    """Linked copies of one mesh: cheap rice, seeds and crumbs."""
    for loc, rot, scale in transforms:
        o = link(proto.copy())
        place(o, loc, rot, scale, parent)
    proto.hide_render = True


def _area(loc, size, power, color, target=(0, 0, 0.6)):
    data = bpy.data.lights.new("area", "AREA")
    data.shape = "DISK"
    data.size = size
    data.energy = power
    data.color = srgb(color)[:3]
    o = link(bpy.data.objects.new("area", data))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def _inside(obj, name):
    while obj:
        if obj.name == name:
            return True
        obj = obj.parent
    return False


def render(path, size=1100, samples=160, elev=24, azim=-28, lens=85, light=1.0, layers=None):
    """Render the scene. `layers` maps more files to (group name, keep it?), all with the same camera and light."""
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    coords, lo, hi = [], Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in scene.objects:
        if o.type not in {"MESH", "CURVE"} or o.hide_render:
            continue
        ev = o.evaluated_get(deps)
        data = ev.to_mesh()
        step = max(1, len(data.vertices) // 400)
        for i in range(0, len(data.vertices), step):
            w = ev.matrix_world @ data.vertices[i].co
            coords.extend(w)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
        ev.to_mesh_clear()
    center, span = (lo + hi) / 2, (hi - lo).length

    # Normalise the light to the object's size so every render matches.
    k = span / 3.6
    p = 1.0 * k * k * light
    _area(center + Vector((-3.6, -4.2, 5.4)) * k, 4.2 * k, 520 * p, "#fff7ec", center)
    _area(center + Vector((5.2, -3.0, 2.4)) * k, 4.0 * k, 170 * p, "#f2f6e2", center)
    _area(center + Vector((2.4, 5.0, 4.6)) * k, 3.0 * k, 420 * p, "#fff3dc", center)
    _area(center + Vector((-4.6, 2.6, 1.2)) * k, 2.4 * k, 160 * p, "#e6f0ee", center)

    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = srgb("#fbfaf3")
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    scene.world = world

    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = lens
    cam = link(bpy.data.objects.new("cam", cam_data))
    e, a = math.radians(elev), math.radians(azim)
    direction = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = center + direction * span * 4
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.resolution_x = scene.render.resolution_y = size
    bpy.context.view_layer.update()
    loc, _ = cam.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), coords)
    cam.location = loc + direction * span * 0.16

    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("METAL", "OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            for d in prefs.devices:
                d.use = True
            scene.cycles.device = "GPU"
            break
        except TypeError:
            continue
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    shapes = [o for o in scene.objects if o.type in {"MESH", "CURVE"} and not o.hide_render]
    for file, (name, keep) in (layers or {}).items():
        for o in shapes:
            o.hide_render = _inside(o, name) != keep
        scene.render.filepath = str(file)
        bpy.ops.render.render(write_still=True)


def rnd(seed):
    return random.Random(seed)
