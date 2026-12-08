"""Trees: an apple tree and a flowering cherry, each with a harvest-ready and a picked
(growing) look. Trees stand on a 1x1 cell but their canopy spreads over the neighbours."""
from __future__ import annotations

import math
import random

from mathutils import Vector

from . import geo
from .geo import FOLIAGE, MATTE, SATIN, Model
from .palette import mix
from .rig import FORWARD

CX, CY = 0.5, -0.5
TOWARD_CAMERA = -FORWARD


def _trunk(m, r, height, r0, r1, forks):
    """Trunk with a root flare and branches running up into each canopy clump."""
    t = geo.tube((CX, CY, -0.02), (CX + 0.02, CY - 0.02, height), r0, r1, 6, twist=15)
    t.jitter(0.012, r, keep_bottom=True)
    t.paint(None, r, 0.08, MATTE, by=lambda f: 'bark_light' if f.normal.dot(Vector((-0.7, -0.5, 0.3))) > 0.2 else 'bark')
    m.add(t)
    for k in range(4):  # roots
        a = k * math.pi / 2 + 0.4 + r.uniform(-0.2, 0.2)
        root = geo.tube((CX, CY, 0.12), (CX + math.cos(a) * 0.3, CY + math.sin(a) * 0.3, -0.02), r0 * 0.55, 0.03, 5)
        root.paint('bark_dark', r, 0.08, MATTE)
        m.add(root)
    for (tx, ty, tz, rad) in forks:
        b = geo.tube((CX, CY, height * 0.82), (tx, ty, tz), r1 * 0.85, rad, 5, twist=r.uniform(0, 60))
        b.paint('bark', r, 0.08, MATTE)
        m.add(b)


def _clumps(m, r, clumps, base, light, dark, mat=FOLIAGE):
    out = []
    for (x, y, z, rad) in clumps:
        c = geo.blob(rad * 1.18, 1, (1, 1, 0.86), r, rad * 0.06).at(x, y, z, rz=r.uniform(0, 360))
        c.paint(None, r, 0.07, mat, by=lambda f, b=base, li=light, d=dark: (li if f.normal.z > 0.55 else (b if f.normal.z > -0.2 else d)))
        m.add(c)
        out.append((Vector((x, y, z)), rad * 1.18))
    return out


def _surface_points(clumps, r, n, min_facing=0.15, below=False):
    """Points on the clump surfaces that face the camera (so fruit is actually seen)."""
    pts = []
    tries = 0
    while len(pts) < n and tries < n * 200:
        tries += 1
        c, rad = clumps[r.randrange(len(clumps))]
        d = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 0.4 if below else 0.8))).normalized()
        if d.dot(TOWARD_CAMERA) < min_facing:
            continue
        p = c + Vector((d.x, d.y, d.z * 0.86)) * rad * 1.15
        if any((p - q).length < 0.17 for q in pts):
            continue
        # skip points buried inside another clump
        if any((p - c2).length < r2 * 1.08 for c2, r2 in clumps if c2 is not c):
            continue
        pts.append(p)
    return pts


def apple_tree(ready):
    def build():
        r = random.Random(600)
        m = Model('apple_tree', 600)
        clumps = [
            (CX + 0.02, CY - 0.02, 1.85, 0.72),
            (CX - 0.5, CY - 0.18, 1.5, 0.55),
            (CX + 0.42, CY + 0.38, 1.6, 0.56),
            (CX + 0.34, CY - 0.5, 1.42, 0.52),
            (CX - 0.28, CY + 0.42, 1.72, 0.5),
            (CX + 0.05, CY + 0.05, 2.35, 0.45),
        ]
        _trunk(m, r, 1.05, 0.17, 0.11, [(x, y, z - rad * 0.4, 0.05) for x, y, z, rad in clumps[1:5]])
        cl = _clumps(m, r, clumps, 'leaf', 'leaf_light', 'leaf_dark')
        if ready:
            for p in _surface_points(cl, r, 16, 0.1):
                a = geo.blob(0.105, 1, (1, 1, 0.92), r, 0.006).at(p.x, p.y, p.z)
                a.paint(None, r, 0.06, SATIN, by=lambda f: 'apple_light' if f.normal.dot(Vector((-0.6, -0.4, 0.7))) > 0.5 else 'apple')
                m.add(a)
                st = geo.tube((p.x, p.y, p.z + 0.08), (p.x + 0.02, p.y, p.z + 0.14), 0.012, 0.01, 3)
                st.paint('bark_dark', r, 0.05, MATTE)
                m.add(st)
            for (dx, dy) in ((0.62, -0.1), (0.3, -0.7)):  # windfalls on the grass
                a = geo.blob(0.1, 1, (1, 1, 0.9), r, 0.006).at(CX + dx, CY + dy, 0.08)
                a.paint('apple', r, 0.06, SATIN)
                m.add(a)
        else:
            for p in _surface_points(cl, r, 7, 0.1):  # a few small green fruit setting
                a = geo.blob(0.06, 0, (1, 1, 1)).at(p.x, p.y, p.z)
                a.paint('leaf_young', r, 0.05, SATIN)
                m.add(a)
        return [m]
    return build


def cherry_tree(ready):
    def build():
        r = random.Random(700)
        m = Model('cherry_tree', 700)
        # a broad, layered umbrella crown
        clumps = [
            (CX, CY, 1.95, 0.62),
            (CX - 0.62, CY - 0.05, 1.62, 0.5),
            (CX + 0.6, CY + 0.12, 1.66, 0.5),
            (CX + 0.12, CY - 0.62, 1.58, 0.5),
            (CX - 0.12, CY + 0.6, 1.7, 0.48),
            (CX - 0.38, CY - 0.45, 1.4, 0.42),
            (CX + 0.45, CY - 0.38, 2.15, 0.42),
        ]
        _trunk(m, r, 1.0, 0.16, 0.1, [(x, y, z - rad * 0.5, 0.05) for x, y, z, rad in clumps[1:6]])
        cl = _clumps(m, r, clumps, 'blossom', 'blossom_light', 'blossom_dark')
        # a few leafy green clumps tucked under the blossom
        for (x, y, z, rad) in ((CX + 0.55, CY - 0.3, 1.38, 0.3), (CX - 0.5, CY + 0.35, 1.45, 0.3), (CX - 0.05, CY - 0.6, 1.32, 0.26)):
            g = geo.blob(rad, 1, (1, 1, 0.8), r, 0.02).at(x, y, z)
            g.paint(None, r, 0.06, FOLIAGE, by=lambda f: 'leaf_light' if f.normal.z > 0.5 else 'leaf')
            m.add(g)
        for p in _surface_points(cl, r, 14, 0.0):  # little florets break up the surface
            fl = geo.blob(0.07, 0, (1, 1, 0.6), r, 0.01).at(p.x, p.y, p.z + 0.02)
            fl.paint('petal_white' if r.random() < 0.4 else 'blossom_light', r, 0.05, FOLIAGE)
            m.add(fl)
        if ready:
            for p in _surface_points(cl, r, 14, 0.1, below=True):
                for k, dx in enumerate((-0.05, 0.05)):  # cherries hang in pairs
                    ch = geo.blob(0.095, 1, (1, 1, 0.95), r, 0.004).at(p.x + dx, p.y - 0.02, p.z - 0.13 - k * 0.03)
                    ch.paint(None, r, 0.06, SATIN, by=lambda f: 'cherry_light' if f.normal.dot(Vector((-0.6, -0.4, 0.7))) > 0.5 else 'cherry')
                    m.add(ch)
                    st = geo.tube((p.x + dx, p.y - 0.02, p.z - 0.07 - k * 0.03), (p.x, p.y, p.z + 0.02), 0.008, 0.006, 3)
                    st.paint('leaf_dark', r, 0.05, MATTE)
                    m.add(st)
        for _ in range(9):  # fallen petals
            a, d = r.uniform(0, 2 * math.pi), r.uniform(0.35, 0.9)
            pt = geo.blob(0.045, 0, (1.3, 1, 0.2)).at(CX + math.cos(a) * d, CY + math.sin(a) * d, 0.01, rz=r.uniform(0, 180))
            pt.paint('blossom_light', r, 0.05, FOLIAGE)
            m.add(pt)
        return [m]
    return build


ASSETS = [
    {'key': 'tree.apple.ready', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': apple_tree(True)},
    {'key': 'tree.apple.growing', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': apple_tree(False)},
    {'key': 'tree.cherry.ready', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': cherry_tree(True)},
    {'key': 'tree.cherry.growing', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': cherry_tree(False)},
]


# ---------------------------------------------------------------------------- more fruit trees

FRUIT = {  # name: leaves (base, light, dark), fruit colour, light, radius, squash, count, crown
    'orange': (('citrus_leaf', 'citrus_leaf_light', 'leaf_dark'), 'orange', 'orange_light', 0.1, (1, 1, 1), 16, 'round'),
    'lemon': (('citrus_leaf', 'citrus_leaf_light', 'leaf_dark'), 'lemon', 'lemon_light', 0.09, (1, 1, 1.35), 16, 'round'),
    'lime': (('leaf', 'leaf_light', 'leaf_dark'), 'lime', 'lime_light', 0.085, (1, 1, 1.05), 16, 'round'),
    'plum': (('leaf_dark', 'leaf', 'citrus_leaf'), 'plum', 'plum_light', 0.09, (1, 1, 1.1), 16, 'tall'),
    'peach': (('leaf', 'leaf_light', 'leaf_dark'), 'peach', 'peach_light', 0.11, (1, 1, 0.95), 13, 'wide'),
}
CROWNS = {
    'round': [(0.02, -0.02, 1.8, 0.7), (-0.48, -0.15, 1.5, 0.52), (0.42, 0.35, 1.58, 0.54), (0.35, -0.48, 1.42, 0.5),
              (-0.25, 0.42, 1.7, 0.5), (0.04, 0.04, 2.3, 0.46)],
    'tall': [(0.0, 0.0, 1.75, 0.6), (-0.36, -0.12, 1.55, 0.46), (0.34, 0.28, 1.62, 0.46), (0.26, -0.38, 1.5, 0.44),
             (-0.18, 0.3, 2.05, 0.46), (0.06, -0.06, 2.45, 0.42)],
    'wide': [(0.0, 0.0, 1.75, 0.6), (-0.62, -0.08, 1.5, 0.48), (0.6, 0.15, 1.55, 0.48), (0.12, -0.6, 1.45, 0.46),
             (-0.15, 0.58, 1.6, 0.46), (0.42, -0.35, 2.0, 0.42)],
}


def fruit_tree(kind, ready):
    leaves, fc, fl, frad, fsq, nfruit, crown = FRUIT[kind]

    def build():
        r = random.Random(800 + len(kind) * 13)
        m = Model(f'{kind}_tree', 800)
        clumps = [(CX + x, CY + y, z, rad) for x, y, z, rad in CROWNS[crown]]
        _trunk(m, r, 1.0, 0.16, 0.1, [(x, y, z - rad * 0.4, 0.05) for x, y, z, rad in clumps[1:5]])
        cl = _clumps(m, r, clumps, *leaves)
        n = nfruit if ready else 7
        for p in _surface_points(cl, r, n, 0.1):
            rad = frad * 1.25 if ready else frad * 0.65
            a = geo.blob(rad, 1, fsq, r, 0.004).at(p.x, p.y, p.z, rx=(25 if kind == 'lemon' else 0))
            if ready:
                if kind == 'peach':
                    a.paint(None, r, 0.06, SATIN, by=lambda f: 'peach_blush' if f.normal.dot(Vector((0.6, -0.2, 0.2))) > 0.4 else
                            ('peach_light' if f.normal.z > 0.4 else 'peach'))
                else:
                    a.paint(None, r, 0.06, SATIN, by=lambda f: fl if f.normal.dot(Vector((-0.6, -0.4, 0.7))) > 0.5 else fc)
            else:
                a.paint('leaf_young', r, 0.05, SATIN)
            m.add(a)
        if ready:
            for (dx, dy) in ((0.6, -0.15), (0.25, -0.65)):
                a = geo.blob(frad * 0.95, 1, fsq, r, 0.004).at(CX + dx, CY + dy, frad * 0.8)
                a.paint(fc, r, 0.06, SATIN)
                m.add(a)
        else:  # a scatter of blossom when it is resting
            for p in _surface_points(cl, r, 8, 0.0):
                fl2 = geo.blob(0.055, 0, (1, 1, 0.6), r, 0.01).at(p.x, p.y, p.z + 0.02)
                fl2.paint('petal_white' if kind in ('orange', 'lemon', 'lime') else 'blossom_light', r, 0.05, FOLIAGE)
                m.add(fl2)
        return [m]
    return build


def _palm_trunk(m, r, h, lean):
    segs = 7
    pts = []
    for i in range(segs + 1):
        t = i / segs
        pts.append(Vector((CX + lean[0] * t * t, CY + lean[1] * t * t, h * t)))
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        rad0, rad1 = 0.15 - 0.05 * i / segs, 0.13 - 0.05 * (i + 1) / segs
        seg = geo.tube(a, b + (b - a) * 0.08, rad0 + 0.02, rad1, 7, twist=i * 20)
        seg.paint(None, r, 0.06, MATTE, by=lambda f, k=i: 'palm_trunk' if f.normal.dot(Vector((-0.6, -0.6, 0.3))) > 0 or k % 2 else 'palm_trunk_dark')
        m.add(seg)
        ring = geo.prism(7, rad0 + 0.035, rad1 + 0.03, 0.05, rot=i * 20).at(a.x, a.y, a.z + (b - a).length * 0.85)
        ring.paint('palm_trunk_dark', r, 0.06, MATTE)
        m.add(ring)
    return pts[-1]


def _frond(m, r, top, ang, length, droop, col, light):
    """A palm frond: a drooping midrib made of segments with paired leaflets."""
    n = 5
    prev = top
    for i in range(n):
        t = (i + 1) / n
        p = Vector((top.x + math.cos(ang) * length * t, top.y + math.sin(ang) * length * t,
                    top.z + 0.45 * length * t - droop * 0.75 * length * t * t))
        rib = geo.tube(prev, p, 0.04 * (1 - t * 0.6), 0.03 * (1 - t * 0.6), 4)
        rib.paint(col, r, 0.05, FOLIAGE)
        m.add(rib)
        d = (p - prev).normalized()
        pitch = math.degrees(math.asin(max(-1, min(1, d.z))))
        for side in (-1, 1):
            lf = geo.leaf(0.5 * (1 - t * 0.45), 0.2, 0.12)
            lf.at(p.x, p.y, p.z, rz=math.degrees(ang) + side * 62, ry=-pitch * 0.5 + 25)
            lf.paint(None, r, 0.08, FOLIAGE, by=lambda f, c=col, li=light: li if f.normal.z > 0.5 else c)
            m.add(lf)
        prev = p


def palm_tree(kind, ready):
    def build():
        r = random.Random(900 + len(kind))
        m = Model(f'{kind}_palm', 900)
        if kind == 'banana':
            top = _palm_trunk(m, r, 1.55, (0.06, -0.04))
            fronds = 7
            length = 1.15
        else:
            top = _palm_trunk(m, r, 2.1, (0.18, -0.1))
            fronds = 9
            length = 1.15
        for k in range(fronds):
            ang = k / fronds * 2 * math.pi + r.uniform(-0.15, 0.15)
            _frond(m, r, top, ang, length * r.uniform(0.85, 1.05), r.uniform(0.7, 1.0),
                   'palm_leaf' if k % 3 else 'leaf_dark', 'palm_leaf_light')
        crown = geo.blob(0.16, 1, (1, 1, 0.8), r, 0.01).at(top.x, top.y, top.z)
        crown.paint('palm_trunk_dark', r, 0.06, MATTE)
        m.add(crown)
        if kind == 'banana':
            # a hand of bananas hanging below the crown, toward the viewer
            hx, hy = top.x + TOWARD_CAMERA.x * 0.34, top.y + TOWARD_CAMERA.y * 0.34
            stalk = geo.tube((top.x, top.y, top.z - 0.05), (hx, hy, top.z - 1.0), 0.03, 0.025, 5)
            stalk.paint('leaf_dark', r, 0.05, MATTE)
            m.add(stalk)
            rows = 4 if ready else 2
            for row in range(rows):
                for k in range(6):
                    a = k / 6 * 2 * math.pi
                    z = top.z - 0.42 - row * 0.13
                    b = geo.tube((hx + math.cos(a) * 0.05, hy + math.sin(a) * 0.05, z),
                                 (hx + math.cos(a) * 0.22, hy + math.sin(a) * 0.22, z + 0.18), 0.05, 0.03, 5)
                    b.bend(0.03, 'Z', 'X')
                    b.paint(None, r, 0.06, SATIN, by=lambda f: ('banana' if f.normal.z > 0 else 'banana_green') if ready else 'banana_green')
                    m.add(b)
            bud = geo.prism(6, 0.07, 0.0, 0.18).at(hx, hy, top.z - 1.0)
            bud.transform(geo.Matrix.Identity(4))
            bud.paint('cherry', r, 0.05, SATIN)
            m.add(bud)
        else:
            # date clusters: hanging strands of small dates
            for k in range(5 if ready else 3):
                ang = FRONT_ANG_T + (k - 2) * 0.55
                base = Vector((top.x + math.cos(ang) * 0.12, top.y + math.sin(ang) * 0.12, top.z - 0.05))
                tip = base + Vector((math.cos(ang) * 0.38, math.sin(ang) * 0.38, -0.7))
                st = geo.tube(base, tip, 0.02, 0.015, 4)
                st.paint('wood_light', r, 0.05, MATTE)
                m.add(st)
                for q in range(7):
                    t = 0.25 + q / 9
                    p = base + (tip - base) * t
                    d = geo.blob(0.06, 0, (1, 1, 1.4)).at(p.x + r.uniform(-0.05, 0.05), p.y + r.uniform(-0.05, 0.05), p.z - 0.04)
                    d.paint(('date' if q % 2 else 'date_light') if ready else 'wheat_green', r, 0.06, SATIN)
                    m.add(d)
        return [m]
    return build


FRONT_ANG_T = math.atan2(TOWARD_CAMERA.y, TOWARD_CAMERA.x)

for _k in FRUIT:
    ASSETS.append({'key': f'tree.{_k}.ready', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': fruit_tree(_k, True)})
    ASSETS.append({'key': f'tree.{_k}.growing', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': fruit_tree(_k, False)})
for _k in ('banana', 'date'):
    ASSETS.append({'key': f'tree.{_k}.ready', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': palm_tree(_k, True)})
    ASSETS.append({'key': f'tree.{_k}.growing', 'cat': 'trees', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': palm_tree(_k, False)})
