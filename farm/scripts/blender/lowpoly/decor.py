"""Decorations: hay bale, round bale, barrel, crate, flower bed, bench, farm sign, mastery
signs, and fences (white and split-rail, straight / corner pieces, gate)."""
from __future__ import annotations

import math
import random

from mathutils import Vector

from . import geo
from .crops import _berry
from .geo import FOLIAGE, MATTE, SATIN, SOIL, Model
from .palette import mix

# ---------------------------------------------------------------------------- small props


def hay_bale():
    r = random.Random(1200)
    m = Model('hay_bale', 1200)
    cx, cy = 0.5, -0.5
    b = geo.box(0.62, 0.86, 0.5, bevel=0.07).at(cx, cy, 0)
    b.jitter(0.01, r, keep_bottom=True)
    b.paint(None, r, 0.08, MATTE, by=lambda f: 'straw_light' if f.normal.z > 0.6 else ('straw' if f.normal.y < -0.3 else 'straw_dark'))
    m.add(b)
    for k in range(24):  # loose straw on the faces
        face = r.choice(['top', 'front', 'side'])
        if face == 'top':
            x, y, z, rz, ry = cx + r.uniform(-0.25, 0.25), cy + r.uniform(-0.38, 0.38), 0.5, r.uniform(0, 180), 0
        elif face == 'front':
            x, y, z, rz, ry = cx + r.uniform(-0.25, 0.25), cy - 0.435, r.uniform(0.08, 0.42), 0, r.uniform(-30, 30)
        else:
            x, y, z, rz, ry = cx + 0.315, cy + r.uniform(-0.38, 0.38), r.uniform(0.08, 0.42), 90, r.uniform(-30, 30)
        s = geo.box(0.16, 0.018, 0.018, center_z=True).at(x, y, z, rz=rz, ry=ry)
        s.paint(r.choice(['straw_light', 'straw_dark', 'wheat']), r, 0.05, MATTE)
        m.add(s)
    for dy in (-0.2, 0.2):  # twine
        for (sx, sy, sz, x, z) in ((0.64, 0.035, 0.02, cx, 0.505), (0.02, 0.035, 0.5, cx + 0.315, 0.0), (0.02, 0.035, 0.5, cx - 0.315, 0.0)):
            t = geo.box(sx, sy, sz).at(x, cy + dy, z)
            t.paint('rope', r, 0.03, MATTE)
            m.add(t)
    return [m]


def hay_roll():
    r = random.Random(1250)
    m = Model('hay_roll', 1250)
    cx, cy = 0.5, -0.5
    roll = geo.prism(10, 0.36, 0.36, 0.72, bevel=0.05, rot=9)
    roll.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Y'))
    roll.at(cx - 0.36, cy, 0.36)
    roll.paint(None, r, 0.08, MATTE, by=lambda f: 'straw_light' if abs(f.normal.x) > 0.8 else ('straw' if f.normal.z > 0 else 'straw_dark'))
    m.add(roll)
    for k, rad in enumerate((0.26, 0.17, 0.08)):  # spiral rings on the end
        ring = geo.prism(10, rad, rad, 0.02, rot=9 + k * 6)
        ring.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Y'))
        ring.at(cx + 0.36, cy, 0.36)
        ring.paint('straw_dark' if k % 2 == 0 else 'wheat', r, 0.04, MATTE)
        m.add(ring)
    return [m]


def barrel():
    r = random.Random(1300)
    m = Model('barrel', 1300)
    cx, cy = 0.5, -0.5
    z = 0.0
    for (h, r0, r1) in ((0.26, 0.27, 0.32), (0.16, 0.32, 0.32), (0.26, 0.32, 0.27)):
        p = geo.prism(10, r0, r1, h, rot=9).at(cx, cy, z)
        p.paint(None, r, 0.08, MATTE, by=lambda f: 'wood_light' if f.normal.dot(Vector((-0.6, -0.8, 0))) > 0.3 else 'wood')
        m.add(p)
        z += h
    for zz in (0.07, 0.3, 0.6):
        rad = 0.3 if zz != 0.3 else 0.335
        hoop = geo.prism(10, rad, rad, 0.05, rot=9).at(cx, cy, zz)
        hoop.paint('metal_dark', r, 0.03, SATIN)
        m.add(hoop)
    lid = geo.prism(10, 0.25, 0.25, 0.02, rot=9).at(cx, cy, z - 0.01)
    lid.paint('wood_dark', r, 0.05, MATTE)
    m.add(lid)
    for k in range(-1, 2):
        pl = geo.box(0.13, 0.46, 0.01).at(cx + k * 0.15, cy, z + 0.005)
        pl.paint('wood' if k else 'wood_light', r, 0.05, MATTE)
        m.add(pl)
    return [m]


def crate():
    """Wooden crate of apples."""
    r = random.Random(1350)
    m = Model('crate', 1350)
    cx, cy = 0.5, -0.5
    w, d, h = 0.72, 0.6, 0.38
    for z in (0.03, 0.2):
        for (sx, sy, x, y) in ((w, 0.05, cx, cy - d / 2), (w, 0.05, cx, cy + d / 2), (0.05, d, cx - w / 2, cy), (0.05, d, cx + w / 2, cy)):
            sl = geo.box(sx, sy, 0.14, bevel=0.012).at(x, y, z)
            sl.paint('wood_light' if z > 0.1 else 'wood', r, 0.08, MATTE)
            m.add(sl)
    for (x, y) in ((cx - w / 2, cy - d / 2), (cx + w / 2, cy - d / 2), (cx - w / 2, cy + d / 2), (cx + w / 2, cy + d / 2)):
        p = geo.box(0.07, 0.07, h, bevel=0.012).at(x, y, 0)
        p.paint('wood_dark', r, 0.06, MATTE)
        m.add(p)
    bed = geo.box(w - 0.04, d - 0.04, 0.26).at(cx, cy, 0.03)
    bed.paint('wood_dark', r, 0.04, MATTE)
    m.add(bed)
    for i in range(3):
        for j in range(3):
            a = geo.blob(0.1, 1, (1, 1, 0.92), r, 0.006).at(cx - 0.21 + i * 0.21 + r.uniform(-0.02, 0.02), cy - 0.17 + j * 0.17, 0.36 + r.uniform(0, 0.03))
            a.paint(None, r, 0.06, SATIN, by=lambda f: 'apple_light' if f.normal.dot(Vector((-0.6, -0.4, 0.7))) > 0.5 else 'apple')
            m.add(a)
    lf = geo.leaf(0.14, 0.08).at(cx, cy, 0.47, rz=40)
    lf.paint('leaf', r, 0.05, FOLIAGE)
    m.add(lf)
    return [m]


def flower_bed():
    r = random.Random(1400)
    m = Model('flower_bed', 1400)
    x0, x1, y0, y1 = 0.12, 1.88, -1.88, -0.12
    for (sx, sy, x, y) in ((x1 - x0, 0.12, (x0 + x1) / 2, y0 + 0.06), (x1 - x0, 0.12, (x0 + x1) / 2, y1 - 0.06), (0.12, y1 - y0, x0 + 0.06, (y0 + y1) / 2), (0.12, y1 - y0, x1 - 0.06, (y0 + y1) / 2)):
        b = geo.box(sx, sy, 0.22, bevel=0.03).at(x, y, 0)
        b.paint(None, r, 0.06, MATTE, by=lambda f: 'wood_light' if f.normal.z > 0.5 else 'wood')
        m.add(b)
    soil = geo.box(x1 - x0 - 0.2, y1 - y0 - 0.2, 0.18).at((x0 + x1) / 2, (y0 + y1) / 2, 0)
    soil.paint('soil_dark', r, 0.05, SOIL)
    m.add(soil)
    colours = ['petal_pink', 'petal_yellow', 'petal_lavender', 'petal_white', 'petal_orange', 'berry_light']
    k = 0
    for i in range(4):
        for j in range(4):
            x = x0 + 0.33 + i * 0.44 + r.uniform(-0.05, 0.05)
            y = y0 + 0.33 + j * 0.44 + r.uniform(-0.05, 0.05)
            bush = geo.blob(0.17, 1, (1, 1, 0.7), r, 0.02).at(x, y, 0.2)
            bush.paint(None, r, 0.06, FOLIAGE, by=lambda f: 'leaf_light' if f.normal.z > 0.5 else 'leaf')
            m.add(bush)
            col = colours[(i * 2 + j * 3) % len(colours)]
            for q in range(4):
                a = q * math.pi / 2 + r.uniform(-0.3, 0.3)
                fx, fy = x + math.cos(a) * 0.09, y + math.sin(a) * 0.09
                for p in range(5):
                    pa = p * 2 * math.pi / 5
                    pt = geo.blob(0.035, 0, (1.3, 0.8, 0.35)).at(fx + math.cos(pa) * 0.035, fy + math.sin(pa) * 0.035, 0.34, rz=math.degrees(pa))
                    pt.paint(col, r, 0.05, FOLIAGE)
                    m.add(pt)
                c = geo.blob(0.022, 0).at(fx, fy, 0.35)
                c.paint('petal_center', r, 0.03, MATTE)
                m.add(c)
            k += 1
    return [m]


def bench():
    """Garden bench along X on a 2x1 footprint, facing -Y."""
    r = random.Random(1500)
    m = Model('bench', 1500)
    x0, x1, cy = 0.2, 1.8, -0.55
    for xx in (x0 + 0.08, x1 - 0.08):  # side frames
        for (y, h) in ((cy - 0.17, 0.38), (cy + 0.17, 0.9)):
            leg = geo.box(0.08, 0.08, h, bevel=0.015).at(xx, y, 0)
            leg.paint('wood_dark', r, 0.05, MATTE)
            m.add(leg)
        arm = geo.box(0.09, 0.5, 0.07, bevel=0.02).at(xx, cy - 0.02, 0.6)
        arm.paint('wood', r, 0.05, MATTE)
        m.add(arm)
        ap = geo.box(0.07, 0.07, 0.24).at(xx, cy - 0.2, 0.38)
        ap.paint('wood_dark', r, 0.05, MATTE)
        m.add(ap)
    for k in range(3):
        sl = geo.box(x1 - x0, 0.11, 0.05, bevel=0.015).at((x0 + x1) / 2, cy - 0.15 + k * 0.13, 0.36)
        sl.paint('wood_light' if k % 2 == 0 else 'wood', r, 0.06, MATTE)
        m.add(sl)
    for k in range(2):
        bk = geo.box(x1 - x0, 0.05, 0.11, bevel=0.015).at((x0 + x1) / 2, cy + 0.18, 0.55 + k * 0.17)
        bk.paint('wood_light' if k else 'wood', r, 0.06, MATTE)
        m.add(bk)
    return [m]


def _post(m, r, x, y, h, col='wood', w=0.13, cap=None):
    p = geo.box(w, w, h, bevel=0.025).at(x, y, 0)
    p.jitter(0.006, r, keep_bottom=True)
    p.paint(None, r, 0.06, MATTE, by=lambda f: mix(col, '#ffffff', 0.12) if f.normal.z > 0.5 else col)
    m.add(p)
    if cap == 'point':
        c = geo.prism(4, w * 0.78, 0.0, w * 0.75, rot=45).at(x, y, h)
        c.paint(col, r, 0.05, MATTE)
        m.add(c)


def farm_sign():
    """Sunny Acres welcome sign on two posts (2x1), with a carved sun and wheat motif."""
    r = random.Random(1600)
    m = Model('farm_sign', 1600)
    cy = -0.5
    for xx in (0.3, 1.7):
        _post(m, r, xx, cy, 1.45, 'wood_dark', 0.14, cap='point')
    board = geo.box(1.6, 0.1, 0.62, bevel=0.03).at(1.0, cy - 0.1, 0.62)
    board.paint(None, r, 0.05, MATTE, by=lambda f: 'wood_light' if f.normal.y < -0.5 else 'wood')
    m.add(board)
    for k in range(3):  # plank seams
        sm = geo.box(1.56, 0.02, 0.02).at(1.0, cy - 0.155, 0.75 + k * 0.17)
        sm.paint('wood_dark', r, 0.03, MATTE)
        m.add(sm)
    # painted border
    for (sx, sz, x, z) in ((1.5, 0.05, 1.0, 0.66), (1.5, 0.05, 1.0, 1.15), (0.05, 0.5, 0.27, 0.66), (0.05, 0.5, 1.73, 0.66)):
        b = geo.box(sx, 0.02, sz).at(x, cy - 0.16, z)
        b.paint('paint_white', r, 0.03, SATIN)
        m.add(b)
    # sun motif: disc and rays
    sun = geo.prism(10, 0.14, 0.14, 0.03).at(0.65, cy - 0.16, 0.92)
    sun.transform(geo.Matrix.Translation((0, 0, 0)))
    sun = geo.prism(10, 0.14, 0.14, 0.03)
    sun.transform(geo.Matrix.Rotation(math.radians(90), 4, 'X'))
    sun.at(0.62, cy - 0.15, 0.92)
    sun.paint('petal_yellow', r, 0.03, SATIN)
    m.add(sun)
    for k in range(8):
        a = k * math.pi / 4
        ray = geo.box(0.07, 0.02, 0.025, center_z=True).at(0.62 + math.cos(a) * 0.21, cy - 0.16, 0.92 + math.sin(a) * 0.21, ry=-math.degrees(a))
        ray.paint('petal_yellow', r, 0.03, SATIN)
        m.add(ray)
    # three wheat ears
    for k in range(3):
        x = 1.05 + k * 0.17
        st = geo.box(0.025, 0.02, 0.3).at(x, cy - 0.16, 0.72)
        st.paint('wheat_dark', r, 0.03, MATTE)
        m.add(st)
        ear = geo.blob(0.06, 0, (0.7, 0.4, 1.6)).at(x, cy - 0.16, 1.07)
        ear.paint('wheat', r, 0.03, SATIN)
        m.add(ear)
    # flowers at the foot of the posts
    for xx in (0.3, 1.7):
        for k in range(3):
            fl = geo.blob(0.08, 0, (1, 1, 0.7), r, 0.01).at(xx + r.uniform(-0.15, 0.15), cy - 0.12 + r.uniform(-0.08, 0.08), 0.07)
            fl.paint(['petal_pink', 'leaf_light', 'petal_yellow'][k], r, 0.05, FOLIAGE)
            m.add(fl)
    return [m]


def mastery_sign(crop):
    def build():
        r = random.Random(1700 + len(crop))
        m = Model('mastery_' + crop, 1700)
        _post(m, r, 0.5, -0.5, 1.15, 'wood_dark', 0.12)
        board = geo.box(0.62, 0.09, 0.44, bevel=0.03).at(0.5, -0.58, 0.72)
        board.paint(None, r, 0.05, MATTE, by=lambda f: 'wood_light' if f.normal.y < -0.5 else 'wood')
        m.add(board)
        for k in range(3):  # three gold stars
            st = geo.prism(5, 0.07, 0.07, 0.02, rot=18)
            st.transform(geo.Matrix.Rotation(math.radians(90), 4, 'X'))
            st.at(0.32 + k * 0.18, -0.64, 1.05)
            st.paint('petal_yellow', r, 0.03, SATIN)
            m.add(st)
        if crop == 'wheat':
            for k in range(3):
                ear = geo.blob(0.06, 0, (0.7, 0.5, 1.6)).at(0.38 + k * 0.12, -0.64, 0.86)
                ear.paint('wheat', r, 0.03, SATIN)
                m.add(ear)
        elif crop == 'strawberry':
            _berry(m, r, 0.5, -0.66, 0.74, 0.13, 'berry')
        elif crop != 'carrot':
            from .crops2 import produce
            s = {'pumpkin': 0.55, 'sunflower': 0.5, 'grape': 0.6, 'rice': 0.6, 'artichoke': 0.75, 'squash': 0.7, 'eggplant': 0.75}.get(crop, 0.9)
            produce(m, r, crop, 0.5, -0.68, 0.7, s, 'ripe')
        else:
            c = geo.prism(6, 0.07, 0.0, 0.3)
            c.transform(geo.Matrix.Rotation(math.radians(180), 4, 'Y'))
            c.at(0.5, -0.66, 1.0)
            c.paint('carrot', r, 0.04, SATIN)
            m.add(c)
            lf = geo.leaf(0.16, 0.08).at(0.5, -0.66, 1.0, ry=-70)
            lf.paint('carrot_top', r, 0.04, FOLIAGE)
            m.add(lf)
        return [m]
    return build


# ---------------------------------------------------------------------------- fences
# Arms are named in game grid directions (+x lower right, +y lower left); Blender Y = -game y.
ARM_VEC = {'+x': (1, 0), '-x': (-1, 0), '+y': (0, -1), '-y': (0, 1)}


def fence_piece(arms, style):
    def build():
        r = random.Random(1800 + len(''.join(arms)) + (0 if style == 'white' else 50))
        m = Model('fence', 1800)
        cx, cy = 0.5, -0.5
        if style == 'white':
            col, h, w = 'paint_white', 1.05, 0.13
            _post(m, r, cx, cy, h, col, w, cap='point')
            for a in arms:
                dx, dy = ARM_VEC[a]
                for z in (0.42, 0.78):
                    ln = 0.5
                    rl = geo.box(ln + 0.02 if dx else 0.06, ln + 0.02 if dy else 0.06, 0.13, bevel=0.015)
                    rl.at(cx + dx * ln / 2, cy + dy * ln / 2, z)
                    rl.paint(None, r, 0.04, SATIN, by=lambda f: 'paint_white' if f.normal.z > -0.5 and (f.normal.y < 0.5) else 'paint_white_dark')
                    m.add(rl)
                # a picket halfway along each arm
                pk = geo.box(0.09, 0.09, 0.85, bevel=0.015).at(cx + dx * 0.27, cy + dy * 0.27, 0.0)
                pk.paint('paint_white', r, 0.04, SATIN)
                m.add(pk)
                cap = geo.prism(4, 0.065, 0.0, 0.08, rot=45).at(cx + dx * 0.27, cy + dy * 0.27, 0.85)
                cap.paint('paint_white', r, 0.04, SATIN)
                m.add(cap)
        else:
            col, h = 'wood', 1.0
            p = geo.prism(6, 0.09, 0.08, h, rot=r.uniform(0, 30)).at(cx, cy, 0)
            p.jitter(0.01, r, keep_bottom=True)
            p.paint(None, r, 0.08, MATTE, by=lambda f: 'wood_light' if f.normal.z > 0.5 else 'wood_dark')
            m.add(p)
            for a in arms:
                dx, dy = ARM_VEC[a]
                for z in (0.42, 0.78):
                    sag = r.uniform(-0.02, 0.02)
                    rl = geo.tube((cx, cy, z), (cx + dx * 0.52, cy + dy * 0.52, z + sag), 0.05, 0.05, 5, twist=r.uniform(0, 60))
                    rl.jitter(0.006, r)
                    rl.paint(None, r, 0.08, MATTE, by=lambda f: 'wood_light' if f.normal.z > 0.3 else 'wood')
                    m.add(rl)
        # grass tuft at the foot of the post
        for k in range(3):
            bl = geo.blade(0.18, 0.06, bend=0.04, segments=2).at(cx + r.uniform(-0.1, 0.1), cy + r.uniform(-0.12, 0.02), 0, rz=r.uniform(0, 360), rx=r.uniform(-20, 20))
            bl.paint('grass_light', r, 0.06, FOLIAGE)
            m.add(bl)
        return [m]
    return build


def gate():
    """A two-cell farm gate along X: square posts and a braced timber leaf."""
    r = random.Random(1900)
    m = Model('gate', 1900)
    cy = -0.5
    for xx in (0.12, 1.88):
        _post(m, r, xx, cy, 1.3, 'wood_dark', 0.2)
        cap = geo.box(0.26, 0.26, 0.07, bevel=0.02).at(xx, cy, 1.3)
        cap.paint('wood', r, 0.04, MATTE)
        m.add(cap)
    g0, g1 = 0.28, 1.72
    for z in (0.22, 0.62, 1.0):
        rl = geo.box(g1 - g0, 0.07, 0.12, bevel=0.015).at((g0 + g1) / 2, cy, z)
        rl.paint('wood_light', r, 0.06, MATTE)
        m.add(rl)
    for xx in (g0 + 0.04, g1 - 0.04):
        st = geo.box(0.1, 0.08, 0.92, bevel=0.015).at(xx, cy, 0.2)
        st.paint('wood', r, 0.06, MATTE)
        m.add(st)
    ln = math.hypot(g1 - g0 - 0.1, 0.78)
    br = geo.box(ln, 0.06, 0.1, center_z=True).at((g0 + g1) / 2, cy - 0.04, 0.66, ry=-math.degrees(math.atan2(0.78, g1 - g0 - 0.1)))
    br.paint('wood', r, 0.06, MATTE)
    m.add(br)
    for z in (0.32, 0.95):  # iron hinges and latch
        h = geo.box(0.22, 0.02, 0.06).at(g0 + 0.1, cy - 0.05, z)
        h.paint('metal_dark', r, 0.03, SATIN)
        m.add(h)
    lt = geo.box(0.12, 0.03, 0.1).at(g1 - 0.02, cy - 0.06, 0.6)
    lt.paint('metal_dark', r, 0.03, SATIN)
    m.add(lt)
    path = geo.ngon_slab([(0.3, -0.12), (1.7, -0.12), (1.6, -0.95), (0.4, -0.95)], 0.0, 0.02)
    path.paint('dirt', r, 0.06, SOIL)
    m.add(path)
    return [m]


def _f(key, arms, style):
    return {'key': key, 'cat': 'fences', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': fence_piece(arms, style)}


CORNER_ARMS = [['+x', '+y'], ['-x', '+y'], ['-x', '-y'], ['+x', '-y']]

ASSETS = [
    {'key': 'decor.hay_bale', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': hay_bale, 'r1': True},
    {'key': 'decor.hay_roll', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': hay_roll, 'r1': True},
    {'key': 'decor.barrel', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': barrel, 'r1': True},
    {'key': 'decor.crate', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': crate, 'r1': True},
    {'key': 'decor.flower_bed', 'cat': 'decor', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': flower_bed, 'r1': True},
    {'key': 'decor.bench', 'cat': 'decor', 'fp': (2, 1), 'pivot': 'front', 'layer': 'upright', 'build': bench, 'r1': True},
    {'key': 'decor.farm_sign', 'cat': 'decor', 'fp': (2, 1), 'pivot': 'front', 'layer': 'upright', 'build': farm_sign, 'r1': True},
    {'key': 'decor.gate', 'cat': 'fences', 'fp': (2, 1), 'pivot': 'front', 'layer': 'upright', 'build': gate, 'r1': True},
    _f('decor.fence_straight.0', ['-x', '+x'], 'white'),
    _f('decor.fence_straight.1', ['-y', '+y'], 'white'),
    *[_f(f'decor.fence_corner.{i}', a, 'white') for i, a in enumerate(CORNER_ARMS)],
    _f('decor.wood_fence.0', ['-x', '+x'], 'wood'),
    _f('decor.wood_fence.1', ['-y', '+y'], 'wood'),
    *[{'key': f'decor.mastery_sign.{c}', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright',
       'build': mastery_sign(c), 'r1': True} for c in ('wheat', 'strawberry', 'carrot', 'artichoke', 'blueberry', 'cotton', 'eggplant', 'grape', 'peas',
                                               'pepper', 'pumpkin', 'raspberry', 'rice', 'soybean', 'squash', 'sunflower', 'tomato')],
]
