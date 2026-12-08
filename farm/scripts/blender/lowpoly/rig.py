"""Scene rig shared by every asset: render settings, materials, lights, the game-matched
orthographic camera, shadow catcher, framing and sprite metadata.

Projection (must match src/domain/iso.ts): one fine cell is 24 x 12 screen pixels (2:1).
That is an orthographic camera at 30 degrees elevation and 45 degrees azimuth, with
12 * sqrt(2) logical pixels per Blender unit on the image plane. A vertical unit is then
cos(30) * 12 * sqrt(2) = 14.70 logical pixels tall.
"""
from __future__ import annotations

import json
import math
import os

import bpy
from mathutils import Matrix, Vector

from .geo import FOLIAGE, GLASS, MATTE, SATIN, SOIL

PX_PER_UNIT = 12 * math.sqrt(2)            # logical pixels per Blender unit on the image plane
CAM_ROT = (math.radians(60), 0.0, math.radians(45))
RIGHT = Vector((1, 1, 0)).normalized()     # screen right
UP = Vector((-math.sqrt(2) / 4, math.sqrt(2) / 4, math.sqrt(3) / 2))  # screen up
FORWARD = Vector((-math.sqrt(6) / 4, math.sqrt(6) / 4, -0.5))          # view direction

# Sun from the screen-left, slightly toward the viewer, 55 degrees up. Shadows fall to the
# right and a little toward the front, so they land on ground that is drawn later.
_SUN_H = Vector((-1.3, -0.7, 0)).normalized()
SUN_ELEVATION = math.radians(55)
TO_SUN = Vector((_SUN_H.x * math.cos(SUN_ELEVATION), _SUN_H.y * math.cos(SUN_ELEVATION), math.sin(SUN_ELEVATION)))
SUN_COLOR = (1.0, 0.93, 0.80)
SUN_STRENGTH = 2.8
SUN_ANGLE = math.radians(7)                # soft shadow edges
SKY_COLOR = (0.62, 0.74, 0.92)
SKY_STRENGTH = 0.5
# A shadowless fill from the front-right lifts the shaded side without darkening the ground
# around big objects (sky occlusion on the shadow catcher would show as a box edge).
FILL_DIR = Vector((0.9, -0.55, 0.45)).normalized()
FILL_STRENGTH = 0.9
FILL_COLOR = (0.78, 0.86, 1.0)


def screen(p: Vector, pivot: Vector):
    """Logical screen pixels of world point p relative to the pivot (x right, y down)."""
    d = p - pivot
    return d.dot(RIGHT) * PX_PER_UNIT, -d.dot(UP) * PX_PER_UNIT


# ---------------------------------------------------------------------------- scene

def setup(samples: int = 64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except TypeError:
        pass
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 1
    sc.cycles.transmission_bounces = 1
    sc.cycles.transparent_max_bounces = 4
    sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
    sc.cycles.filter_width = 1.2
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.render.use_persistent_data = True

    world = bpy.data.worlds.new('Sky')
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*SKY_COLOR, 1)
    bg.inputs[1].default_value = SKY_STRENGTH
    sc.world = world

    sun = bpy.data.lights.new('Sun', 'SUN')
    sun.energy = SUN_STRENGTH
    sun.color = SUN_COLOR
    sun.angle = SUN_ANGLE
    sun_obj = bpy.data.objects.new('Sun', sun)
    sun_obj.rotation_euler = TO_SUN.to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(sun_obj)

    fill = bpy.data.lights.new('Fill', 'SUN')
    fill.energy = FILL_STRENGTH
    fill.color = FILL_COLOR
    fill.angle = math.radians(30)
    if hasattr(fill, 'use_shadow'):
        fill.use_shadow = False
    if hasattr(fill, 'cycles') and hasattr(fill.cycles, 'cast_shadow'):
        fill.cycles.cast_shadow = False
    fill_obj = bpy.data.objects.new('Fill', fill)
    fill_obj.rotation_euler = FILL_DIR.to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(fill_obj)

    cam = bpy.data.cameras.new('GameCamera')
    cam.type = 'ORTHO'
    cam.clip_start = 0.1
    cam.clip_end = 400
    cam.sensor_fit = 'AUTO'
    cam_obj = bpy.data.objects.new('GameCamera', cam)
    cam_obj.rotation_euler = CAM_ROT
    sc.collection.objects.link(cam_obj)
    sc.camera = cam_obj

    make_materials()
    return sc


def make_materials():
    """Shared material library. Colour comes from the per-face 'Col' attribute; materials only
    change how light sits on the surface. All matte or satin: no glossy plastic."""
    specs = [
        ('LP_Matte', dict(rough=0.88, spec=0.25)),
        ('LP_Satin', dict(rough=0.5, spec=0.4)),
        ('LP_Foliage', dict(rough=0.8, spec=0.2, sheen=0.25)),
        ('LP_Glass', dict(rough=0.22, spec=0.6)),
        ('LP_Soil', dict(rough=1.0, spec=0.1)),
    ]
    mats = []
    for name, o in specs:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes['Principled BSDF']
        attr = nt.nodes.new('ShaderNodeAttribute')
        attr.attribute_name = 'Col'
        attr.attribute_type = 'GEOMETRY'
        nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = o['rough']
        if 'Specular IOR Level' in bsdf.inputs:
            bsdf.inputs['Specular IOR Level'].default_value = o['spec']
        elif 'Specular' in bsdf.inputs:
            bsdf.inputs['Specular'].default_value = o['spec']
        if o.get('sheen') and 'Sheen Weight' in bsdf.inputs:
            bsdf.inputs['Sheen Weight'].default_value = o['sheen']
        mats.append(m)
    return mats


def materials():
    return [bpy.data.materials[n] for n in ('LP_Matte', 'LP_Satin', 'LP_Foliage', 'LP_Glass', 'LP_Soil')]


assert (MATTE, SATIN, FOLIAGE, GLASS, SOIL) == (0, 1, 2, 3, 4)


# ---------------------------------------------------------------------------- objects

def asset_collection(name='Asset'):
    sc = bpy.context.scene
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        sc.collection.children.link(col)
    return col


def realize(models, collection):
    objs = []
    for m in models:
        o = m.to_object(collection)
        for mat in materials():
            o.data.materials.append(mat)
        objs.append(o)
    return objs


def add_catcher(collection, z: float, extent: float = 40.0):
    bpy.ops.mesh.primitive_plane_add(size=extent, location=(0, 0, z))
    plane = bpy.context.active_object
    for c in plane.users_collection:
        c.objects.unlink(plane)
    collection.objects.link(plane)
    plane.is_shadow_catcher = True
    plane.data.materials.append(materials()[MATTE])
    plane.name = 'ShadowCatcher'
    return plane


def clear(collection):
    for o in list(collection.objects):
        me = o.data if o.type == 'MESH' else None
        bpy.data.objects.remove(o, do_unlink=True)
        if me is not None and me.users == 0:
            bpy.data.meshes.remove(me)


# ---------------------------------------------------------------------------- framing

def frame_points(objs, shadow_z=None, shadow_reach=1.0):
    """World points that must be inside the picture: every vertex, plus where its shadow lands."""
    pts = []
    for o in objs:
        mw = o.matrix_world
        for v in o.data.vertices:
            p = mw @ v.co
            pts.append(p)
            if shadow_z is not None and p.z > shadow_z:
                t = (p.z - shadow_z) / TO_SUN.z * shadow_reach
                pts.append(Vector((p.x - TO_SUN.x * t, p.y - TO_SUN.y * t, shadow_z)))
    return pts


def fit_camera(pivot: Vector, bounds, scale: int):
    """Point the game camera so `pivot` lands on an exact pixel. bounds = (minx, miny, maxx, maxy)
    in whole logical pixels relative to the pivot."""
    sc = bpy.context.scene
    minx, miny, maxx, maxy = bounds
    w, h = maxx - minx, maxy - miny
    big = max(w, h)
    cam = sc.camera
    cam.location = pivot - FORWARD * 150
    cam.data.ortho_scale = big / PX_PER_UNIT
    cam.data.shift_x = (minx + w / 2) / big
    cam.data.shift_y = -(miny + h / 2) / big
    sc.render.resolution_x = w * scale
    sc.render.resolution_y = h * scale
    sc.render.resolution_percentage = 100


def bounds_of(points, pivot: Vector, margin=2.0):
    xs, ys = zip(*(screen(p, pivot) for p in points))
    return (math.floor(min(xs) - margin), math.floor(min(ys) - margin),
            math.ceil(max(xs) + margin), math.ceil(max(ys) + margin))


def render_to(path: str):
    sc = bpy.context.scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def write_meta(path: str, meta: dict):
    with open(path, 'w') as fh:
        json.dump(meta, fh, indent=1)


def rotate_quarter(objs, w: float):
    """Turn a model a quarter turn so its footprint (w x h) becomes (h x w) while its front
    moves from the left face to the right face. Lighting stays the same (no mirroring)."""
    m = Matrix.Translation((0, -w, 0)) @ Matrix.Rotation(math.radians(90), 4, 'Z')
    for o in objs:
        o.data.transform(m)
        o.data.update()
