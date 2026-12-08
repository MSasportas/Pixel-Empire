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
