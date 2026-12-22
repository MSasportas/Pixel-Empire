"""More animals in the low-poly style: sheep, pig, goat, horse (2x2) and duck (1x1), each with
a short idle loop. Like the cow they face -Y (the lit front-left) and get a real quarter turn."""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .animals import _pivoted
from .geo import MATTE, SATIN, Model

# frame -> head pitch (degrees, + is down), tail swing
POSES = [(0, 0), (25, 10), (50, -8), (50, 14)]
SEQ = [0, 0, 0, 0, 0, 1, 2, 2, 3, 2, 3, 2, 1, 0, 0, 0]
HORSE_POSES = [(0, 0), (12, 14), (0, -12), (8, 6)]
HORSE_SEQ = [0, 0, 0, 1, 1, 0, 0, 2, 2, 0, 3, 3, 0, 0]
DUCK_POSES = [(0, 0), (20, 6), (-10, -6), (35, 0)]
DUCK_SEQ = [0, 0, 0, 1, 0, 0, 2, 2, 0, 0, 3, 1, 0, 0]

SPEC = {
    #          body (W, L, H, belly z), leg (r, colour), head size, neck (len, up), colours
    'sheep': dict(body=(0.8, 1.2, 0.62, 0.46), leg=(0.07, 'sheep_face'), head=(0.32, 0.38, 0.32), neck=(0.15, 0.1),
                  coat='wool', coat_shade='wool_shade', face='sheep_face', ears='sheep_face', tail='wool'),
    'pig': dict(body=(0.82, 1.3, 0.66, 0.3), leg=(0.09, 'pig_dark'), head=(0.48, 0.42, 0.44), neck=(0.0, 0.0),
                coat='pig', coat_shade='pig_dark', face='pig', ears='pig_dark', tail='pig_dark'),
    'goat': dict(body=(0.6, 1.15, 0.52, 0.56), leg=(0.065, 'goat_shade'), head=(0.3, 0.42, 0.32), neck=(0.3, 0.32),
                 coat='goat', coat_shade='goat_shade', face='goat', ears='goat_shade', tail='goat'),
    'bull': dict(body=(0.92, 1.4, 0.74, 0.5), leg=(0.1, 'bull_dark'), head=(0.46, 0.46, 0.42), neck=(0.0, 0.0),
                 coat='bull', coat_shade='bull_dark', face='bull_face', ears='bull_dark', tail='bull_dark'),
    'horse': dict(body=(0.62, 1.55, 0.62, 0.86), leg=(0.085, 'horse'), head=(0.32, 0.62, 0.34), neck=(0.5, 0.55),
                  coat='horse', coat_shade='horse_dark', face='horse', ears='horse_dark', tail='mane'),
}


def quadruped(kind, frame=0):
    sp = SPEC[kind]
    poses = HORSE_POSES if kind == 'horse' else POSES
    pitch, tail = poses[frame]
    r = random.Random(1200 + len(kind) * 7)
    m = Model(kind, 1200)
    cx, cy = 1.0, -1.0
    W, L, H, bz = sp['body']
    coat, shade = sp['coat'], sp['coat_shade']
    lit = lambda f: coat if f.normal.z > -0.35 else shade  # noqa: E731

    # ---- body
    if kind == 'sheep':  # a fluffy cloud of wool puffs
        core = geo.box(W * 0.9, L * 0.9, H * 0.9).at(cx, cy, bz + 0.03)
        core.chamfer(0.2, segments=2)
        core.paint(shade, r, 0.04, MATTE)
        m.add(core)
        for i in range(4):
            for j, (dx, dz) in enumerate(((-0.25, 0.32), (0.25, 0.32), (0.0, 0.5), (-0.34, 0.1), (0.34, 0.1))):
                y = cy - L * 0.38 + i * L * 0.25
                puff = geo.blob(0.24 + 0.03 * ((i + j) % 2), 1, (1, 1, 0.9), r, 0.02).at(cx + dx * W * 1.1, y, bz + dz * H + 0.08)
                puff.paint(None, r, 0.05, MATTE, by=lambda f: 'wool' if f.normal.z > -0.2 else 'wool_shade')
                m.add(puff)
    else:
        body = geo.box(W, L, H).at(cx, cy, bz)
        body.chamfer(0.18 if kind != 'pig' else 0.26, segments=2)
        if kind == 'horse':
            body.taper(0.95)
        body.jitter(0.012, r)
        body.paint(None, r, 0.05, MATTE, by=lit)
        m.add(body)
    # ---- legs
    lr, lc = sp['leg']
    lx, ly = W * 0.3, L * 0.34
    for (sx, sy) in ((-lx, -ly), (lx, -ly), (-lx, ly), (lx, ly)):
        top = bz + 0.12
        leg = geo.tube((cx + sx, cy + sy, top), (cx + sx, cy + sy, 0.08), lr * 1.25, lr, 6)
        leg.paint(lc if kind != 'pig' else 'pig', r, 0.05, MATTE)
        m.add(leg)
        hoof = geo.prism(6, lr * 1.05, lr * 0.95, 0.09, bevel=0.01).at(cx + sx, cy + sy, 0)
        hoof.paint('hoof' if kind != 'pig' else 'pig_dark', r, 0.04, MATTE)
        m.add(hoof)
    # ---- tail
    tb = Vector((cx, cy + L / 2 - 0.02, bz + H * 0.8))
    sw = math.radians(tail)
    if kind == 'pig':  # a little curl
        prev = tb
        for k in range(5):
            a = k * 1.3
            p = tb + Vector((math.cos(a) * 0.06 + math.sin(sw) * 0.03, 0.05 + k * 0.02, math.sin(a) * 0.06))
            seg = geo.tube(prev, p, 0.025, 0.022, 4)
            seg.paint('pig_dark', r, 0.04, MATTE)
            m.add(seg)
            prev = p
    elif kind == 'horse':
        for k in range(4):
            te = tb + Vector((math.sin(sw) * 0.25 + (k - 1.5) * 0.04, 0.22, -0.7 - k * 0.04))
            st = geo.tube(tb + Vector((0, 0, -0.02 * k)), te, 0.06, 0.025, 4)
            st.paint('mane', r, 0.06, MATTE)
            m.add(st)
    else:
        te = tb + Vector((math.sin(sw) * 0.1, 0.12, 0.08 if kind == 'goat' else -0.12))
        t = geo.blob(0.09, 0, (0.8, 1, 1.4)).at(te.x, te.y, te.z)
        t.paint(sp['tail'], r, 0.04, MATTE)
        m.add(t)

    # ---- head group (nods about the neck root)
    nlen, nup = sp['neck']
    neck = Vector((cx, cy - L / 2 + 0.12, bz + H * 0.75))
    hw, hl, hh = sp['head']
    parts = []
    if nlen > 0:
        ne = neck + Vector((0, -nlen * 0.7, nup))
        nk = geo.tube(neck, ne, 0.2 if kind != 'horse' else 0.22, 0.14, 6)
        nk.paint(None, r, 0.05, MATTE, by=lit)
        parts.append(nk)
        hc = ne + Vector((0, -hl * 0.35, 0.02))
    else:
        hc = neck + Vector((0, -0.28, -0.02))
    if kind == 'horse':
        hp = Matrix.Translation(hc + Vector((0, -0.06, -0.08))) @ Matrix.Rotation(math.radians(30), 4, 'X')
        head = geo.box(hw, hl, hh, center_z=True)
        head.chamfer(0.07, segments=2)
        head.taper(0.75, axis='Y')
        head.transform(hp)
        head.paint(None, r, 0.05, MATTE, by=lambda f: 'horse' if f.normal.z > -0.3 else 'horse_dark')
        parts.append(head)
        blaze = geo.box(0.07, 0.42, 0.02, center_z=True).at(0, -0.08, hh / 2 - 0.005).transform(hp)
        blaze.paint('paint_white', r, 0.03, MATTE)
        parts.append(blaze)
        for k in range(6):  # mane along the neck
            t = k / 5
            p = neck + (ne - neck) * t
            mn = geo.box(0.07, 0.14, 0.16, bevel=0.02).at(p.x, p.y + 0.02, p.z + 0.14, rx=-30)
            mn.paint('mane', r, 0.06, MATTE)
            parts.append(mn)
        for sx in (-0.06, 0.06):
            ns = geo.blob(0.028, 0).at(sx, -hl / 2 + 0.01, -0.04).transform(hp)
            ns.paint('eye', r, 0.02, MATTE)
            parts.append(ns)
        eye_c, ear_c = hc + Vector((0, 0.08, 0.06)), hc + Vector((0, 0.16, 0.2))
    else:
        head = geo.box(hw, hl, hh, center_z=True)
        head.chamfer(0.08 if kind != 'pig' else 0.12, segments=2)
        head.at(hc.x, hc.y, hc.z)
        head.paint(None, r, 0.05, MATTE, by=lambda f: sp['face'] if f.normal.z > -0.3 else shade)
        parts.append(head)
        eye_c, ear_c = hc + Vector((0, -0.02, 0.06)), hc + Vector((0, 0.1, 0.12))
        if kind == 'pig':
            sn = geo.prism(8, 0.13, 0.13, 0.1, bevel=0.02)
            sn.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
            sn.at(hc.x, hc.y - hl / 2 + 0.02, hc.z - 0.06)
            sn.paint('pig_dark', r, 0.04, SATIN)
            parts.append(sn)
            for sx in (-0.045, 0.045):
                nh = geo.blob(0.025, 0).at(hc.x + sx, hc.y - hl / 2 - 0.08, hc.z - 0.06)
                nh.paint('eye', r, 0.02, MATTE)
                parts.append(nh)
        if kind == 'sheep':
            cap = geo.blob(0.17, 1, (1, 1, 0.7), r, 0.01).at(hc.x, hc.y + 0.06, hc.z + 0.16)
            cap.paint('wool', r, 0.04, MATTE)
            parts.append(cap)
        if kind == 'bull':
            for sx in (-1, 1):  # wide horns curving forward
                h0 = hc + Vector((sx * hw * 0.42, 0.04, 0.16))
                h1 = h0 + Vector((sx * 0.2, -0.02, 0.06))
                h2 = h1 + Vector((sx * 0.06, -0.1, 0.12))
                for a, b, r0, r1 in ((h0, h1, 0.06, 0.045), (h1, h2, 0.045, 0.012)):
                    hn = geo.tube(a, b, r0, r1, 6)
                    hn.paint('horn', r, 0.03, SATIN)
                    parts.append(hn)
            mz = geo.box(0.36, 0.12, 0.2, bevel=0.04, center_z=True).at(hc.x, hc.y - hl / 2 - 0.02, hc.z - 0.08)
            mz.paint('cow_pink', r, 0.03, MATTE)
            parts.append(mz)
            ring = geo.prism(10, 0.07, 0.07, 0.022).at(0, 0, 0)
            ring.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
            ring.at(hc.x, hc.y - hl / 2 - 0.1, hc.z - 0.2)
            ring.paint('brass', r, 0.02, SATIN)
            parts.append(ring)
        if kind == 'goat':
            for sx in (-1, 1):  # horns sweeping back
                h0 = hc + Vector((sx * 0.08, 0.06, 0.14))
                h1 = h0 + Vector((sx * 0.05, 0.16, 0.14))
                h2 = h1 + Vector((sx * 0.03, 0.12, -0.04))
                for a, b, r0, r1 in ((h0, h1, 0.04, 0.03), (h1, h2, 0.03, 0.012)):
                    hn = geo.tube(a, b, r0, r1, 5)
                    hn.paint('horn', r, 0.03, SATIN)
                    parts.append(hn)
            bd = geo.prism(5, 0.05, 0.01, 0.16)
            bd.transform(Matrix.Rotation(math.pi, 4, 'X'))
            bd.at(hc.x, hc.y - hl / 2 + 0.08, hc.z - 0.1)
            bd.paint('goat_shade', r, 0.04, MATTE)
            parts.append(bd)
            nz = geo.box(0.14, 0.04, 0.05, center_z=True).at(hc.x, hc.y - hl / 2 - 0.01, hc.z - 0.04)
            nz.paint('cow_pink', r, 0.03, MATTE)
            parts.append(nz)
    for sx in (-1, 1):
        off = {'horse': 0.15, 'pig': 0.2}.get(kind, hw / 2 + 0.005)
        ey = geo.blob(0.04 if kind != 'horse' else 0.045, 0, (1, 1, 1.15)).at(eye_c.x + sx * off, eye_c.y - (0.05 if kind == 'pig' else 0), eye_c.z)
        ey.paint('eye', r, 0.02, SATIN)
        parts.append(ey)
        if kind == 'horse':
            ear = geo.prism(4, 0.05, 0.0, 0.17, rot=45).at(ear_c.x + sx * 0.09, ear_c.y, ear_c.z)
        elif kind == 'pig':
            ear = geo.leaf(0.2, 0.17, 0.2).at(ear_c.x + sx * 0.15, ear_c.y - 0.04, ear_c.z + 0.08, rz=-90, ry=-40, rx=sx * 25)
        else:
            ear = geo.leaf(0.2, 0.1, 0.25).at(ear_c.x + sx * hw * 0.45, ear_c.y, ear_c.z, rz=90 - 90 * sx, ry=(-5 if kind == 'sheep' else 10))
        ear.paint(sp['ears'], r, 0.04, MATTE)
        parts.append(ear)
    for p in parts:
        _pivoted(p, neck, pitch)
        m.add(p)
    return [m]


def duck(frame=0):
    bob, tail = DUCK_POSES[frame]
    r = random.Random(1300)
    m = Model('duck', 1300)
    cx, cy = 0.5, -0.5
    hip = Vector((cx, cy + 0.05, 0.2))
    parts = []
    body = geo.blob(0.25, 1, (0.85, 1.3, 0.75), r, 0.01).at(cx, cy + 0.05, 0.3)
    body.paint(None, r, 0.05, MATTE, by=lambda f: 'duck' if f.normal.z > -0.3 else 'duck_shade')
    parts.append(body)
    tl = geo.prism(4, 0.1, 0.0, 0.2, rot=45)
    tl.transform(Matrix.Rotation(math.radians(-60 - tail), 4, 'X'))
    tl.at(cx, cy + 0.33, 0.36)
    tl.paint('duck', r, 0.04, MATTE)
    parts.append(tl)
    for sx in (-1, 1):
        w = geo.blob(0.16, 0, (0.4, 1.1, 0.6), r, 0.01).at(cx + sx * 0.18, cy + 0.1, 0.34, rx=-10)
        w.paint('duck_shade', r, 0.04, MATTE)
        parts.append(w)
    head_parts = []
    hc = Vector((cx, cy - 0.22, 0.6))
    nk = geo.tube((cx, cy - 0.12, 0.36), hc, 0.1, 0.085, 6)
    nk.paint('duck', r, 0.04, MATTE)
    head_parts.append(nk)
    hd = geo.blob(0.12, 1, (0.9, 1.1, 0.95), r, 0.005).at(hc.x, hc.y, hc.z)
    hd.paint('duck', r, 0.04, MATTE)
    head_parts.append(hd)
    bill = geo.box(0.12, 0.16, 0.05, bevel=0.02, center_z=True).at(hc.x, hc.y - 0.15, hc.z - 0.03)
    bill.paint('duck_bill', r, 0.03, SATIN)
    head_parts.append(bill)
    for sx in (-1, 1):
        ey = geo.blob(0.024, 0).at(hc.x + sx * 0.1, hc.y - 0.03, hc.z + 0.03)
        ey.paint('eye', r, 0.02, SATIN)
        head_parts.append(ey)
    for p in parts:
        m.add(p)
    pivot = Vector((cx, cy - 0.12, 0.36))
    for p in head_parts:
        _pivoted(p, pivot, bob)
        m.add(p)
    for sx in (-0.07, 0.07):
        lg = geo.tube((cx + sx, cy + 0.08, 0.16), (cx + sx, cy + 0.06, 0.02), 0.02, 0.018, 4)
        lg.paint('duck_bill', r, 0.03, MATTE)
        m.add(lg)
        foot = geo.prism(3, 0.08, 0.08, 0.02, rot=90).at(cx + sx, cy + 0.0, 0.0)
        foot.paint('duck_bill', r, 0.03, MATTE)
        m.add(foot)
    return [m]


def _q(kind):
    return lambda frame=0: quadruped(kind, frame)


ASSETS = [
    {'key': f'animal.{k}', 'cat': 'animals', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': _q(k), 'r1': True,
     'anim': {'frames': 4, 'seq': HORSE_SEQ if k == 'horse' else SEQ, 'fps': 4}}
    for k in ('sheep', 'pig', 'goat', 'horse', 'bull')
] + [
    {'key': 'animal.duck', 'cat': 'animals', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': duck, 'r1': True,
     'anim': {'frames': len(DUCK_POSES), 'seq': DUCK_SEQ, 'fps': 5}},
]
