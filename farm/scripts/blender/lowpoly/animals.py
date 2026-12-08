"""Animals: a cow and a hen, each with a short idle loop (grazing / pecking).
They face -Y (toward the lit front-left); the game's turned version is a real quarter turn."""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .geo import MATTE, SATIN, Model

# frame -> (head pitch degrees, tail swing degrees, body bob)
COW_POSES = [(0, 0, 0), (22, 8, 0), (48, -6, 0), (48, 20, 0)]
COW_SEQ = [0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 3, 2, 2, 3, 2, 1, 0, 0, 0, 0]
HEN_POSES = [(0, 0), (35, 4), (70, 8), (20, -4)]
HEN_SEQ = [0, 0, 0, 1, 2, 1, 2, 0, 0, 3, 3, 0, 0, 0]


def _pivoted(part, pivot, pitch_deg, axis='X'):
    """Rotate a part about a pivot point (used to nod heads)."""
    m = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(pitch_deg), 4, axis) @ Matrix.Translation(-Vector(pivot))
    return part.transform(m)


def cow(frame=0):
    pitch, tail, _ = COW_POSES[frame]
    r = random.Random(1000)
    m = Model('cow', 1000)
    cx, cy = 1.0, -1.05
    L, Wd, H = 1.5, 0.72, 0.62    # body length (Y), width (X), height
    bz = 0.62                     # belly height

    # big friendly patches: spheres in body space; faces inside one are brown
    patches = [((cx - 0.3, cy - 0.25, bz + 0.45), 0.38), ((cx + 0.32, cy + 0.3, bz + 0.5), 0.36),
               ((cx + 0.1, cy + 0.65, bz + 0.6), 0.25), ((cx - 0.35, cy + 0.45, bz + 0.2), 0.3),
               ((cx + 0.3, cy - 0.55, bz + 0.15), 0.25)]

    def patch_col(f):
        c = f.calc_center_median()
        return 'cow_patch' if any((c - Vector(p)).length < rad for p, rad in patches) else 'cow_white'

    body = geo.box(Wd, L, H).at(cx, cy, bz)
    body.chamfer(0.17, segments=2)
    body.taper(0.92)
    # a slightly deeper chest and a rounder rump
    for v in body.bm.verts:
        t = (v.co.y - (cy - L / 2)) / L
        if v.co.z < bz + 0.1:
            v.co.z -= 0.06 * (1 - t)
    body.jitter(0.015, r)
    body.paint(None, r, 0.05, MATTE, by=patch_col)
    m.add(body)
    # legs with hooves
    for (lx, ly) in ((-0.22, -0.52), (0.22, -0.52), (-0.22, 0.5), (0.22, 0.5)):
        leg = geo.tube((cx + lx, cy + ly, bz + 0.15), (cx + lx * 1.05, cy + ly, 0.1), 0.11, 0.085, 6)
        leg.paint(None, r, 0.05, MATTE, by=patch_col)
        m.add(leg)
        hoof = geo.prism(6, 0.1, 0.09, 0.11, bevel=0.015).at(cx + lx * 1.05, cy + ly, 0)
        hoof.paint('hoof', r, 0.04, MATTE)
        m.add(hoof)
    # udder
    ud = geo.blob(0.15, 1, (1, 1.1, 0.7), r, 0.01).at(cx, cy + 0.32, bz - 0.02)
    ud.paint('cow_pink', r, 0.04, MATTE)
    m.add(ud)
    # tail
    tb = Vector((cx, cy + L / 2 - 0.02, bz + H - 0.12))
    sw = math.radians(tail)
    te = tb + Vector((math.sin(sw) * 0.18, 0.12, -0.55))
    tl = geo.tube(tb, te, 0.035, 0.025, 4)
    tl.paint('cow_white', r, 0.04, MATTE)
    m.add(tl)
    tuft = geo.blob(0.07, 0, (1, 1, 1.5), r, 0.01).at(te.x, te.y, te.z - 0.05)
    tuft.paint('cow_patch', r, 0.04, MATTE)
    m.add(tuft)
    # head group (nods about the neck)
    neck = Vector((cx, cy - L / 2 + 0.1, bz + H - 0.12))
    head_parts = []
    nk = geo.tube(neck, neck + Vector((0, -0.32, 0.08)), 0.24, 0.2, 6)
    nk.paint(None, r, 0.05, MATTE, by=patch_col)
    head_parts.append(nk)
    hc = neck + Vector((0, -0.48, 0.12))
    head = geo.box(0.44, 0.42, 0.4, center_z=True)
    head.chamfer(0.09, segments=2)
    head.at(hc.x, hc.y, hc.z)
    head.taper(0.95)
    head.paint(None, r, 0.05, MATTE, by=lambda f: 'cow_patch' if f.calc_center_median().x < hc.x - 0.08 and f.normal.z > -0.3 else 'cow_white')
    head_parts.append(head)
    muz = geo.box(0.4, 0.24, 0.26, bevel=0.07, center_z=True).at(hc.x, hc.y - 0.27, hc.z - 0.1)
    muz.paint('cow_pink', r, 0.04, MATTE)
    head_parts.append(muz)
    for sx in (-0.09, 0.09):
        ns = geo.box(0.06, 0.03, 0.05, center_z=True).at(hc.x + sx, hc.y - 0.395, hc.z - 0.08)
        ns.paint('eye', r, 0.02, MATTE)
        head_parts.append(ns)
        ey = geo.blob(0.045, 0, (1, 1, 1.15)).at(hc.x + sx * 2.45, hc.y - 0.13, hc.z + 0.06)
        ey.paint('eye', r, 0.02, SATIN)
        head_parts.append(ey)
    for sx in (-1, 1):
        ear = geo.leaf(0.24, 0.13, 0.25).at(hc.x + sx * 0.2, hc.y + 0.04, hc.z + 0.08, rz=90 - 90 * sx, ry=-15)
        ear.paint('cow_patch' if sx < 0 else 'cow_white', r, 0.04, MATTE)
        head_parts.append(ear)
        ear_in = geo.leaf(0.15, 0.07, 0.2).at(hc.x + sx * 0.23, hc.y + 0.03, hc.z + 0.09, rz=90 - 90 * sx, ry=-15)
        ear_in.paint('cow_pink', r, 0.04, MATTE)
        head_parts.append(ear_in)
        horn = geo.tube((hc.x + sx * 0.14, hc.y + 0.05, hc.z + 0.18), (hc.x + sx * 0.25, hc.y + 0.0, hc.z + 0.34), 0.045, 0.015, 5)
        horn.paint('horn', r, 0.03, SATIN)
        head_parts.append(horn)
    for p in head_parts:
        _pivoted(p, neck, pitch)
        m.add(p)
    return [m]


def hen(frame=0):
    peck, tail = HEN_POSES[frame]
    r = random.Random(1100)
    m = Model('hen', 1100)
    cx, cy = 0.5, -0.5
    hip = Vector((cx, cy + 0.05, 0.2))
    parts = []
    body = geo.blob(0.26, 1, (0.85, 1.15, 0.85), r, 0.012).at(cx, cy + 0.04, 0.36)
    body.paint(None, r, 0.05, MATTE, by=lambda f: 'hen_white' if f.normal.z > -0.3 else 'hen_shade')
    parts.append(body)
    for sx in (-1, 1):  # wings
        w = geo.blob(0.17, 0, (0.45, 1.0, 0.7), r, 0.01).at(cx + sx * 0.2, cy + 0.08, 0.38, rx=-15)
        w.paint('hen_shade', r, 0.04, MATTE)
        parts.append(w)
    for k, (ang, ln) in enumerate(((-18, 0.3), (0, 0.34), (18, 0.28))):  # tail fan
        tf = geo.leaf(ln, 0.16, 0.2).at(cx + ang / 120, cy + 0.26, 0.42, rz=90, ry=-55 - tail - k * 4)
        tf.paint('hen_white' if k != 1 else 'hen_shade', r, 0.04, MATTE)
        parts.append(tf)
    head_parts = []
    hc = Vector((cx, cy - 0.24, 0.62))
    nk = geo.tube((cx, cy - 0.1, 0.42), hc, 0.12, 0.1, 6)
    nk.paint('hen_white', r, 0.04, MATTE)
    head_parts.append(nk)
    hd = geo.blob(0.12, 1, (0.9, 1.05, 1), r, 0.006).at(hc.x, hc.y, hc.z)
    hd.paint('hen_white', r, 0.04, MATTE)
    head_parts.append(hd)
    for k in range(3):  # comb
        cb = geo.blob(0.05, 0, (0.6, 1, 1.1)).at(hc.x, hc.y - 0.06 + k * 0.06, hc.z + 0.12 - abs(k - 1) * 0.02)
        cb.paint('comb', r, 0.04, SATIN)
        head_parts.append(cb)
    bk = geo.prism(4, 0.045, 0.0, 0.13, rot=45)
    bk.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    bk.at(hc.x, hc.y - 0.1, hc.z - 0.01)
    bk.paint('beak', r, 0.03, SATIN)
    head_parts.append(bk)
    wt = geo.blob(0.035, 0, (0.6, 0.8, 1.4)).at(hc.x, hc.y - 0.09, hc.z - 0.09)
    wt.paint('comb', r, 0.03, SATIN)
    head_parts.append(wt)
    for sx in (-1, 1):
        ey = geo.blob(0.026, 0).at(hc.x + sx * 0.1, hc.y - 0.03, hc.z + 0.03)
        ey.paint('eye', r, 0.02, SATIN)
        head_parts.append(ey)
    for p in parts:
        _pivoted(p, hip, peck * 0.35)
        m.add(p)
    pivot2 = Vector((cx, cy - 0.1, 0.42))
    for p in head_parts:
        _pivoted(p, hip, peck * 0.35)
        _pivoted(p, pivot2, peck * 0.65)
        m.add(p)
    for sx in (-0.07, 0.07):  # legs and feet
        lg = geo.tube((cx + sx, cy + 0.05, 0.22), (cx + sx, cy + 0.03, 0.02), 0.022, 0.018, 4)
        lg.paint('beak', r, 0.03, MATTE)
        m.add(lg)
        for a in (-30, 0, 30):
            toe = geo.box(0.022, 0.1, 0.02).at(cx + sx, cy - 0.01, 0.0, rz=a)
            toe.paint('beak', r, 0.03, MATTE)
            m.add(toe)
    return [m]


ASSETS = [
    {'key': 'animal.cow', 'cat': 'animals', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': cow, 'r1': True,
     'anim': {'frames': len(COW_POSES), 'seq': COW_SEQ, 'fps': 4}},
    {'key': 'animal.chicken', 'cat': 'animals', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': hen, 'r1': True,
     'anim': {'frames': len(HEN_POSES), 'seq': HEN_SEQ, 'fps': 5}},
]
