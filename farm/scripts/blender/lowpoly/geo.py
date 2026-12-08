"""Procedural low-poly modelling helpers.

Coordinates are Blender units in Blender axes: one unit is one fine grid cell of the game.
An asset with an (w x h) footprint stands on X in [0, w] and Y in [-h, 0]; the camera looks
from +X/-Y, so the -Y face is the lit "front-left" side and the +X face the "front-right".

Every part is built in its own bmesh, shaped (taper, jitter, chamfer), coloured per face
from the palette with a small seeded brightness variation (the "faceted" look), then merged
into one Model. Nothing here uses textures: colour lives in a per-face colour attribute.
"""
from __future__ import annotations

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

from .palette import rgb

# Material slots shared by every asset (see materials.py).
MATTE, SATIN, FOLIAGE, GLASS, SOIL = 0, 1, 2, 3, 4


class Model:
    """Accumulates parts into one mesh with a per-face colour attribute and material slots."""

    def __init__(self, name: str, seed: int = 1):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')
        self.rand = random.Random(seed)
        self.catcher = False  # True: invisible except for the shadows that land on it

    # ------------------------------------------------------------------ merging
    def add(self, part: 'Part') -> 'Part':
        tmp = bpy.data.meshes.new('tmp')
        part.bm.to_mesh(tmp)
        n_before = len(self.bm.faces)
        self.bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        self.bm.faces.ensure_lookup_table()
        for f in self.bm.faces[n_before:]:
            f.smooth = False
        part.bm.free()
        return part

    def to_object(self, collection) -> bpy.types.Object:
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for p in me.polygons:
            p.use_smooth = False
        obj = bpy.data.objects.new(self.name, me)
        collection.objects.link(obj)
        obj.is_shadow_catcher = self.catcher
        return obj


class Part:
    """One piece of geometry in its own bmesh."""

    def __init__(self, bm: bmesh.types.BMesh):
        self.bm = bm
        self.col = bm.loops.layers.float_color.get('Col') or bm.loops.layers.float_color.new('Col')

    # ------------------------------------------------------------------ shaping
    def transform(self, m: Matrix) -> 'Part':
        bmesh.ops.transform(self.bm, matrix=m, verts=self.bm.verts)
        return self

    def at(self, x=0.0, y=0.0, z=0.0, rz=0.0, rx=0.0, ry=0.0, s=None) -> 'Part':
        """Rotate (degrees, X then Y then Z), optionally scale, then move."""
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ \
            Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')
        if s is not None:
            sx, sy, sz = (s, s, s) if isinstance(s, (int, float)) else s
            m = m @ Matrix.Diagonal((sx, sy, sz, 1))
        return self.transform(m)

    def scale(self, sx, sy, sz) -> 'Part':
        return self.transform(Matrix.Diagonal((sx, sy, sz, 1)))

    def jitter(self, amount: float, rand: random.Random, z_amount=None, keep_bottom=False) -> 'Part':
        """Nudge vertices for a hand-made, slightly irregular faceted look."""
        za = amount if z_amount is None else z_amount
        zmin = min(v.co.z for v in self.bm.verts) if keep_bottom else None
        for v in self.bm.verts:
            v.co.x += rand.uniform(-amount, amount)
            v.co.y += rand.uniform(-amount, amount)
            if keep_bottom and abs(v.co.z - zmin) < 1e-4:
                continue
            v.co.z += rand.uniform(-za, za)
        return self

    def chamfer(self, width: float, segments: int = 1, angle_deg: float = 30.0) -> 'Part':
        """Bevel the sharper edges: softened, chunky silhouettes with visible facets."""
        edges = [e for e in self.bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(angle_deg)]
        if edges and width > 0:
            bmesh.ops.bevel(self.bm, geom=edges, offset=width, offset_type='OFFSET', segments=segments,
                            profile=0.5, affect='EDGES', clamp_overlap=True)
        return self

    def taper(self, top_scale: float, axis='Z') -> 'Part':
        """Scale the cross-section linearly along an axis (1 at the min end, top_scale at the max end)."""
        i = 'XYZ'.index(axis)
        lo = min(v.co[i] for v in self.bm.verts)
        hi = max(v.co[i] for v in self.bm.verts)
        span = (hi - lo) or 1.0
        others = [j for j in range(3) if j != i]
        cx = sum(v.co[others[0]] for v in self.bm.verts) / len(self.bm.verts)
        cy = sum(v.co[others[1]] for v in self.bm.verts) / len(self.bm.verts)
        for v in self.bm.verts:
            t = (v.co[i] - lo) / span
            k = 1 + (top_scale - 1) * t
            v.co[others[0]] = cx + (v.co[others[0]] - cx) * k
            v.co[others[1]] = cy + (v.co[others[1]] - cy) * k
        return self

    def bend(self, amount: float, axis_from='Z', axis_to='X') -> 'Part':
        """Quadratic bend: displace along axis_to by amount * t^2 where t goes 0..1 along axis_from."""
        i, j = 'XYZ'.index(axis_from), 'XYZ'.index(axis_to)
        lo = min(v.co[i] for v in self.bm.verts)
        hi = max(v.co[i] for v in self.bm.verts)
        span = (hi - lo) or 1.0
        for v in self.bm.verts:
            t = (v.co[i] - lo) / span
            v.co[j] += amount * t * t
        return self

    # ------------------------------------------------------------------ colour
    def paint(self, color, rand: random.Random | None = None, vary: float = 0.06, mat: int = MATTE,
              by=None) -> 'Part':
        """Colour every face. `color` is a palette name / hex / linear tuple, or `by(face) -> colour`.
        Each face gets its own small brightness change so the facets read."""
        for f in self.bm.faces:
            c = by(f) if by else color
            c = rgb(c) if isinstance(c, str) else c
            k = 1.0 + (rand.uniform(-vary, vary) if rand else 0.0)
            lin = (c[0] * k, c[1] * k, c[2] * k, 1.0)
            for loop in f.loops:
                loop[self.col] = lin
            f.material_index = mat
        return self


# ---------------------------------------------------------------------- primitives

def _new():
    bm = bmesh.new()
    bm.loops.layers.float_color.new('Col')
    return bm


def box(sx, sy, sz, bevel=0.0, center_z=False) -> Part:
    """Box of size (sx, sy, sz), centred on X/Y, standing on z=0 (or centred)."""
    bm = _new()
    bmesh.ops.create_cube(bm, size=1.0)
    p = Part(bm).scale(sx, sy, sz)
    if not center_z:
        p.transform(Matrix.Translation((0, 0, sz / 2)))
    if bevel:
        p.chamfer(bevel)
    return p


def prism(sides, r_bottom, r_top, h, bevel=0.0, rot=0.0) -> Part:
    """n-sided tapered prism standing on z=0."""
    bm = _new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides, radius1=r_bottom,
                          radius2=r_top, depth=h)
    p = Part(bm).transform(Matrix.Translation((0, 0, h / 2)) @ Matrix.Rotation(math.radians(rot), 4, 'Z'))
    if bevel:
        p.chamfer(bevel)
    return p


def blob(radius, subdiv=1, squash=(1, 1, 1), rand=None, jitter=0.0) -> Part:
    """Faceted ball (icosphere) for foliage clumps, bodies and fruit."""
    bm = _new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    p = Part(bm).scale(*squash)
    if rand and jitter:
        p.jitter(jitter, rand)
    return p


def tube(p0, p1, r0, r1, sides=6, twist=0.0) -> Part:
    """Tapered n-gon prism from point p0 to p1 (branches, stalks, legs)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    length = d.length
    part = prism(sides, r0, r1, length, rot=twist)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    part.transform(Matrix.Translation(p0) @ q.to_matrix().to_4x4())
    return part


def extrude_profile(points_xz, depth, bevel=0.0) -> Part:
    """Extrude a closed 2D profile drawn in the X/Z plane along +Y by `depth` (centred on Y=0)."""
    bm = _new()
    verts = [bm.verts.new((x, -depth / 2, z)) for x, z in points_xz]
    face = bm.faces.new(verts)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in res['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p = Part(bm)
    if bevel:
        p.chamfer(bevel)
    return p


def blade(length, width, bend=0.0, segments=3, fold=0.25, tip=0.0) -> Part:
    """A leaf blade growing up +Z, width along X, with a centre fold (V section) and a bend
    toward +Y. Used for grass, wheat and carrot leaves."""
    bm = _new()
    rows = []
    for i in range(segments + 1):
        t = i / segments
        w = width * (1 - t) * (1 - tip) + width * tip * (1 - t) if tip else width * (1 - t * 0.85)
        if i == segments:
            w = 0.0
        z = length * t
        y = bend * t * t
        rows.append((bm.verts.new((-w / 2, y, z)), bm.verts.new((0, y - fold * w, z)), bm.verts.new((w / 2, y, z))))
    for a, b in zip(rows, rows[1:]):
        for k in range(2):
            vs = [a[k], a[k + 1], b[k + 1], b[k]]
            uniq = []
            for v in vs:
                if v not in uniq:
                    uniq.append(v)
            if len(uniq) >= 3:
                try:
                    bm.faces.new(uniq)
                except ValueError:
                    pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return Part(bm)


def leaf(length, width, cup=0.2) -> Part:
    """Flat-ish diamond leaf along +X with a centre crease (4 triangles), for broad leaves."""
    bm = _new()
    base = bm.verts.new((0, 0, 0))
    tip = bm.verts.new((length, 0, 0))
    left = bm.verts.new((length * 0.45, width / 2, cup * width))
    right = bm.verts.new((length * 0.45, -width / 2, cup * width))
    mid = bm.verts.new((length * 0.5, 0, -cup * width * 0.3))
    for f in ((base, left, mid), (left, tip, mid), (tip, right, mid), (right, base, mid)):
        bm.faces.new(f)
    return Part(bm)


def ngon_slab(points_xy, z0, z1, bevel=0.0) -> Part:
    """Extrude a closed polygon drawn on the ground (X/Y) from z0 up to z1."""
    bm = _new()
    verts = [bm.verts.new((x, y, z0)) for x, y in points_xy]
    face = bm.faces.new(verts)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in res['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p = Part(bm)
    if bevel:
        p.chamfer(bevel)
    return p


def grid_patch(x0, y0, x1, y1, nx, ny, height_fn, tri=True) -> Part:
    """A ground patch over [x0,x1]x[y0,y1] split into nx*ny quads (triangulated), heights from
    height_fn(x, y). Faceted terrain for grass and soil."""
    bm = _new()
    vs = [[bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny,
                         height_fn(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny)))
           for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]
            if tri:
                if (i + j) % 2:
                    bm.faces.new((a, b, c)); bm.faces.new((a, c, d))
                else:
                    bm.faces.new((a, b, d)); bm.faces.new((b, c, d))
            else:
                bm.faces.new((a, b, c, d))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    return Part(bm)


def face_center(f):
    return f.calc_center_median()
