"""Terrain: the seamless grass texture, crop plots (plowed / fallow / withered) and paths."""
from __future__ import annotations

import math
import random

import bmesh
from mathutils import Vector

from . import geo
from .geo import FOLIAGE, MATTE, SOIL, Model
from .palette import mix, rgb

PLOT = 4               # a crop plot is 4 x 4 fine cells
RIDGE_TOP = 0.24       # height of the furrow ridges (crops stand here)
BED_Z = 0.07


def _hash(*k) -> float:
    """Deterministic 0..1 from integers."""
    h = 2166136261
    for v in k:
        h = ((h ^ (int(v) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFFFF) / 0xFFFFFF


# ---------------------------------------------------------------------------- plots

def _ridge(x0, x1, yc, width, height, rand, segs=7, wobble=0.035):
    """One furrow ridge along X: a lofted 5-sided section with a gently uneven crest."""
    bm = geo._new()
    sect = [(-0.5, 0.0), (-0.32, 0.62), (0.0, 1.0), (0.32, 0.62), (0.5, 0.0)]
    rings = []
    for i in range(segs + 1):
        t = i / segs
        x = x0 + (x1 - x0) * t
        end = min(1.0, min(t, 1 - t) * 6)          # ridges round off at the plot edge
        hh = height * (0.55 + 0.45 * end) * (1 + rand.uniform(-0.12, 0.12))
        ww = width * (0.85 + 0.15 * end)
        dy = rand.uniform(-wobble, wobble)
        rings.append([bm.verts.new((x, yc + dy + sy * ww, BED_Z + sz * hh)) for sy, sz in sect])
    for a, b in zip(rings, rings[1:]):
        for k in range(len(sect) - 1):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return geo.Part(bm)


def plot_model(state='plowed', seed=7, name='plot') -> Model:
    """A raised soil bed filling the 4x4 footprint with four furrow ridges along X."""
    m = Model(name, seed)
    r = random.Random(seed)
    cols = {
        'plowed': ('soil', 'soil_light', 'soil_wet', 'soil_dark'),
        'withered': ('soil_dry', 'soil_dry', 'soil_dry_dark', 'soil_dead'),
        'fallow': ('soil_dry', 'soil_dry', 'soil_dry_dark', 'soil_dry_dark'),
    }[state]
    # bed: slightly larger than the footprint so neighbouring plots meet without a gap
    bed = geo.box(PLOT + 0.04, PLOT + 0.04, BED_Z + 0.04, bevel=0.05)
    bed.at(PLOT / 2, -PLOT / 2, -0.04)
    bed.paint(None, r, 0.05, SOIL, by=lambda f: cols[2] if f.normal.z > 0.5 else cols[3])
    m.add(bed)
    if state == 'fallow':
        # harvested ground: ridges knocked down low, dry, with straw stubble left behind
        for j in range(PLOT):
            rd = _ridge(0.1, PLOT - 0.1, -(j + 0.5), 0.86, 0.07, r, segs=8, wobble=0.06)
            rd.paint(None, r, 0.04, SOIL, by=lambda f: cols[1] if f.normal.z > 0.92 else cols[0])
            m.add(rd)
        for _ in range(40):  # straw stubble
            x, y = r.uniform(0.3, PLOT - 0.3), -(r.randint(0, PLOT - 1) + 0.5 + r.uniform(-0.2, 0.2))
            s = geo.tube((x, y, BED_Z + 0.04), (x + r.uniform(-0.05, 0.05), y + r.uniform(-0.05, 0.05), BED_Z + r.uniform(0.12, 0.2)), 0.025, 0.015, 4)
            s.paint('straw_dark' if r.random() < 0.5 else 'straw', r, 0.08, MATTE)
            m.add(s)
        return m
    for j in range(PLOT):
        rd = _ridge(0.1, PLOT - 0.1, -(j + 0.5), 0.74, RIDGE_TOP - BED_Z, r, segs=10, wobble=0.045)
        rd.paint(None, r, 0.07, SOIL, by=lambda f: cols[1] if f.normal.z > 0.92 else (cols[0] if f.normal.z > 0.45 else cols[2]))
        m.add(rd)
    # clods and pebbles in the furrows
    for _ in range(16 if state == 'plowed' else 10):
        x, y = r.uniform(0.3, PLOT - 0.3), -(r.randint(0, PLOT) + r.uniform(-0.08, 0.08))
        y = max(-PLOT + 0.15, min(-0.15, y))
        c = geo.blob(r.uniform(0.05, 0.08), 0, (1, 1, 0.6), r, 0.015).at(x, y, BED_Z + 0.02)
        c.paint(cols[0] if r.random() < 0.7 else 'stone_dark', r, 0.08, SOIL)
        m.add(c)
    if state == 'withered':
        for _ in range(12):  # dry cracks: thin dark slivers on the ridge tops
            x, j = r.uniform(0.4, PLOT - 0.4), r.randint(0, PLOT - 1)
            c = geo.box(r.uniform(0.18, 0.35), 0.025, 0.01).at(x, -(j + 0.5) + r.uniform(-0.12, 0.12), RIDGE_TOP - 0.005, rz=r.uniform(-50, 50))
            c.paint('soil_dark', r, 0.05, SOIL)
            m.add(c)
    return m


def plot(state):
    return lambda: [plot_model(state, seed={'plowed': 7, 'fallow': 8, 'withered': 9}[state], name=f'plot_{state}')]


def plot_catcher(seed=7):
    """The plowed bed as an invisible shadow catcher under crops."""
    m = plot_model('plowed', seed)
    m.catcher = True
    return m


# ---------------------------------------------------------------------------- paths

def dirt_path():
    m = Model('dirt_path', 31)
    r = random.Random(31)

    def hfn(x, y):
        return 0.025 + 0.012 * math.sin(x * 9.1 + y * 4.3) + 0.01 * math.cos(y * 7.7 - x * 2.1)
    patch = geo.grid_patch(-0.015, -1.015, 1.015, 0.015, 4, 4, hfn)
    patch.paint(None, r, 0.06, SOIL, by=lambda f: 'dirt_light' if r.random() < 0.35 else 'dirt')
    m.add(patch)
    rim = geo.box(1.03, 1.03, 0.03, bevel=0.01).at(0.5, -0.5, -0.01)
    rim.paint('dirt_dark', r, 0.04, SOIL)
    m.add(rim)
    for _ in range(7):
        p = geo.blob(r.uniform(0.035, 0.06), 0, (1.2, 1, 0.55), r, 0.01).at(r.uniform(0.12, 0.88), -r.uniform(0.12, 0.88), 0.03)
        p.paint('stone' if r.random() < 0.6 else 'stone_dark', r, 0.08, MATTE)
        m.add(p)
    return [m]


def stone_path():
    m = Model('stone_path', 41)
    r = random.Random(41)

    def hfn(x, y):
        return 0.02 + 0.008 * math.sin(x * 11 + y * 5)
    base = geo.grid_patch(-0.015, -1.015, 1.015, 0.015, 3, 3, hfn)
    base.paint(None, r, 0.06, SOIL, by=lambda f: 'dirt_dark' if r.random() < 0.5 else 'dirt')
    m.add(base)
    # four irregular flagstones per cell, inset so neighbouring tiles leave an even joint
    quads = [(0.27, -0.27), (0.73, -0.29), (0.28, -0.73), (0.72, -0.72)]
    tones = ['stone', 'stone_light', 'stone_warm', 'stone']
    for (cx, cy), tone in zip(quads, tones):
        n = r.randint(5, 7)
        a0 = r.uniform(0, math.pi)
        pts = []
        for k in range(n):
            a = a0 + k * 2 * math.pi / n + r.uniform(-0.2, 0.2)
            rad = r.uniform(0.215, 0.245)
            pts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
        s = geo.ngon_slab(pts, 0.0, r.uniform(0.045, 0.06), bevel=0.018)
        s.paint(None, r, 0.07, MATTE, by=lambda f, t=tone: t if f.normal.z > 0.7 else 'stone_dark')
        m.add(s)
    for _ in range(5):  # moss in the joints
        x, y = r.choice([(0.5, -r.uniform(0.05, 0.95)), (r.uniform(0.05, 0.95), -0.5)])
        t = geo.blob(0.05, 0, (1.3, 1.3, 0.4), r, 0.01).at(x, y, 0.025)
        t.paint('moss', r, 0.08, FOLIAGE)
        m.add(t)
    return [m]


# ---------------------------------------------------------------------------- grass texture

GRASS_PERIOD = 12   # texture repeats every 12 x 12 cells (288 x 144 logical pixels)


def grass_tile():
    """Periodic faceted lawn. Everything repeats exactly every GRASS_PERIOD cells along X and Y,
    so the rendered 24N x 12N rectangle tiles seamlessly in the game."""
    N = GRASS_PERIOD
    m = Model('grass_tile', 3)
    w = 2 * math.pi / N

    def hfn(x, y):
        return 0.05 * math.sin(w * 2 * x + 1.3) * math.cos(w * 3 * y + 0.4) + 0.035 * math.sin(w * 5 * (x + y) + 2.1) + 0.02 * math.cos(w * 7 * x - w * 4 * y)

    def patchiness(x, y):
        return 0.5 + 0.5 * math.sin(w * 1 * x + 0.7) * math.sin(w * 2 * y + 2.0) * 0.7 + 0.15 * math.cos(w * 3 * (x - y))

    ext = N + 2
    step = 0.5
    n = int(2 * ext / step)
    patch = geo.grid_patch(-ext, -ext, ext, ext, n, n, hfn)

    def face_col(f):
        c = f.calc_center_median()
        i, j = math.floor(c.x / step * 2), math.floor(c.y / step * 2)
        q = int(round(N / step * 2))
        k = _hash(i % q, j % q)
        p = patchiness(c.x, c.y)
        base = mix('grass_dark', 'grass_light', min(1, max(0, p * 0.8 + 0.1)))
        base = mix(base, rgb('grass'), 0.45)
        kk = 1 + (k - 0.5) * 0.16
        return (base[0] * kk, base[1] * kk, base[2] * kk)
    patch.paint(None, None, 0, FOLIAGE, by=face_col)
    m.add(patch)

    r = random.Random(5)
    items = []
    for _ in range(110):
        items.append(('tuft', r.uniform(0, N), r.uniform(0, N), r.random(), r.random()))
    for _ in range(14):
        items.append(('flower', r.uniform(0, N), r.uniform(0, N), r.random(), r.random()))
    for _ in range(10):
        items.append(('clover', r.uniform(0, N), r.uniform(0, N), r.random(), r.random()))
    for _ in range(3):
        items.append(('pebble', r.uniform(0, N), r.uniform(0, N), r.random(), r.random()))
    for kind, bx, by_, a, b in items:
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                x, y = bx + ox, -(by_ + oy)
                if abs(x) > N + 1.5 or abs(y) > N + 1.5:
                    continue
                rr = random.Random(int(a * 1e6))
                z = hfn(x, y)
                if kind == 'tuft':
                    for k in range(4):
                        bl = geo.blade(rr.uniform(0.16, 0.27), 0.07, bend=rr.uniform(-0.05, 0.05), segments=2, fold=0.3)
                        bl.at(x + rr.uniform(-0.06, 0.06), y + rr.uniform(-0.06, 0.06), z - 0.01, rz=rr.uniform(0, 360), rx=rr.uniform(-25, 25))
                        bl.paint('grass' if k % 2 else 'grass_light', rr, 0.08, FOLIAGE)
                        m.add(bl)
                elif kind == 'flower':
                    col = ['petal_white', 'petal_yellow', 'petal_white', 'petal_lavender'][int(b * 4) % 4]
                    st = geo.tube((x, y, z), (x, y, z + 0.14), 0.012, 0.01, 4)
                    st.paint('leaf', rr, 0.05, FOLIAGE)
                    m.add(st)
                    fl = geo.blob(0.05, 0, (1, 1, 0.45), rr, 0.008).at(x, y, z + 0.15)
                    fl.paint(col, rr, 0.05, FOLIAGE)
                    m.add(fl)
                elif kind == 'clover':
                    for k in range(3):
                        lf = geo.blob(0.06, 0, (1, 1, 0.3), rr, 0.01).at(x + math.cos(k * 2.1) * 0.06, y + math.sin(k * 2.1) * 0.06, z + 0.03)
                        lf.paint('clover', rr, 0.06, FOLIAGE)
                        m.add(lf)
                else:
                    p = geo.blob(0.07, 0, (1.2, 1, 0.6), rr, 0.015).at(x, y, z)
                    p.paint('stone', rr, 0.08, MATTE)
                    m.add(p)
    return [m]


ASSETS = [
    {'key': 'terrain.grass', 'cat': 'terrain', 'fp': (1, 1), 'layer': 'ground', 'kind': 'tile',
     'period': GRASS_PERIOD, 'build': grass_tile, 'scale': 2},
    {'key': 'plot.plowed', 'cat': 'terrain', 'fp': (4, 4), 'pivot': 'center', 'layer': 'ground', 'build': plot('plowed'), 'clip_ground': True},
    {'key': 'plot.fallow', 'cat': 'terrain', 'fp': (4, 4), 'pivot': 'center', 'layer': 'ground', 'build': plot('fallow'), 'clip_ground': True},
    {'key': 'plot.withered', 'cat': 'terrain', 'fp': (4, 4), 'pivot': 'center', 'layer': 'ground', 'build': plot('withered'), 'clip_ground': True},
    {'key': 'decor.dirt_path', 'cat': 'terrain', 'fp': (1, 1), 'pivot': 'center', 'layer': 'ground', 'build': dirt_path, 'clip_ground': True},
    {'key': 'decor.stone_path', 'cat': 'terrain', 'fp': (1, 1), 'pivot': 'center', 'layer': 'ground', 'build': stone_path, 'clip_ground': True},
]
