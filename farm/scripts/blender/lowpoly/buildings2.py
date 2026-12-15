"""The rest of the buildings in the low-poly style: storage shed, chicken coop, dairy barn,
stable, orchard, bakery, winery, the farm stand / café / restaurant, and the building sites
(foundations) the game shows while something is under construction.

Fronts face -Y (lit, front-left); +X is the shaded front-right. Every building also dresses
its -X wall, because the quarter-turned render (`@r1`) brings that wall to the front.
"""
from __future__ import annotations

import math
import random

from . import geo
from .buildings import face_box, framed_opening
from .crops2 import produce
from .geo import FOLIAGE, MATTE, SATIN, Model
from .palette import mix


# ---------------------------------------------------------------------------- shared shell

def house(m, r, X0, X1, YF, YB, eave, ridge, wall, wall_dark, roof, roof_dark, ridge_axis='X',
          plinth='stone', boards=None, overhang=(0.3, 0.38), courses=5):
    """Walls + gable roof. ridge_axis 'X': gables on the ±X ends, the long eave wall faces front.
    ridge_axis 'Y': the gable faces front (like a barn). Returns nothing; details are added by callers."""
    W, D = X1 - X0, YB - YF
    cx, cy = (X0 + X1) / 2, (YF + YB) / 2
    fnd = geo.box(W + 0.24, D + 0.24, 0.3, bevel=0.05).at(cx, cy, 0)
    fnd.paint(plinth, r, 0.06, MATTE)
    m.add(fnd)
    front_lit = lambda f: wall if (f.normal.y < -0.5) else wall_dark  # noqa: E731
    if ridge_axis == 'X':
        prof = [(YF, 0.26), (YB, 0.26), (YB, eave), (cy, ridge), (YF, eave)]
        body = geo.extrude_profile(prof, W)
        body.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Z'))
        body.at(cx, 0, 0)
    else:
        prof = [(X0, 0.26), (X1, 0.26), (X1, eave), (cx, ridge), (X0, eave)]
        body = geo.extrude_profile(prof, D).at(0, cy, 0)
    body.paint(None, r, 0.04, MATTE, by=front_lit)
    m.add(body)
    if boards:  # horizontal siding lines or vertical battens on the visible walls
        kind, col = boards
        if kind == 'clap':
            for k in range(int((eave - 0.4) / 0.28)):
                z = 0.42 + k * 0.28
                for (sx, sy, x, y) in ((W + 0.02, 0.04, cx, YF - 0.02), (0.04, D + 0.02, X1 + 0.02, cy), (0.04, D + 0.02, X0 - 0.02, cy)):
                    b = geo.box(sx, sy, 0.05).at(x, y, z)
                    b.paint(col, r, 0.03, MATTE)
                    m.add(b)
        else:
            x = X0 + 0.2
            while x < X1 - 0.1:
                b = geo.box(0.07, 0.05, eave - 0.4).at(x, YF - 0.025, 0.28)
                b.paint(col, r, 0.05, MATTE)
                m.add(b)
                x += 0.4
            y = YF + 0.2
            while y < YB - 0.1:
                for xx in (X1 + 0.025, X0 - 0.025):
                    b = geo.box(0.05, 0.07, eave - 0.4).at(xx, y, 0.28)
                    b.paint(col, r, 0.05, MATTE)
                    m.add(b)
                y += 0.4
    for (xx, yy) in ((X0, YF), (X1, YF), (X1, YB), (X0, YB)):
        cb = geo.box(0.14, 0.14, eave - 0.26, bevel=0.02).at(xx, yy, 0.26)
        cb.paint(wall_dark if boards and boards[0] == 'batten' else 'house_trim', r, 0.03, SATIN)
        m.add(cb)
    # roof
    ovx, ovy = overhang
    roof_col = lambda f: (mix(roof, 'paint_white', 0.12) if f.normal.z > 0.6 else (roof if f.normal.z > 0.2 else roof_dark))  # noqa: E731
    if ridge_axis == 'X':
        half = D / 2
        outer = [(YF - ovy, eave - 0.22), (cy, ridge + 0.2), (YB + ovy, eave - 0.22)]
        inner = [(YB + ovy - 0.05, eave - 0.4), (cy, ridge), (YF - ovy + 0.05, eave - 0.4)]
        rf = geo.extrude_profile(outer + inner, W + 2 * ovx)
        rf.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Z'))
        rf.at(cx, 0, 0)
        rf.paint(None, r, 0.05, MATTE, by=roof_col)
        m.add(rf)
        a, b = outer[0], outer[1]
        ang = math.atan2(b[1] - a[1], -(b[0] - a[0]))
        for k in range(1, courses + 1):
            t = k / (courses + 1.2)
            y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            st = geo.box(W + 2 * ovx, (half + ovy) / (courses + 1) * 1.1, 0.05, center_z=True)
            st.chamfer(0.015)
            st.at(cx, y - 0.03, z + 0.03, rx=-math.degrees(ang))
            st.paint(roof_dark, r, 0.05, MATTE)
            m.add(st)
        rc = geo.box(W + 2 * ovx + 0.04, 0.22, 0.13, bevel=0.04).at(cx, cy, ridge + 0.14)
        rc.paint(roof_dark, r, 0.04, MATTE)
        m.add(rc)
        for xx in (X1 + ovx + 0.03, X0 - ovx - 0.03):  # bargeboards on both gables
            for (pa, pb) in ((outer[0], outer[1]), (outer[1], outer[2])):
                ln = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
                angd = math.degrees(math.atan2(pb[1] - pa[1], pb[0] - pa[0]))
                bb = geo.box(0.09, ln + 0.05, 0.15, center_z=True).at(xx, (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - 0.05, rx=angd)
                bb.paint('house_trim', r, 0.03, SATIN)
                m.add(bb)
    else:
        outer = [(X0 - ovx, eave - 0.22), (cx, ridge + 0.2), (X1 + ovx, eave - 0.22)]
        inner = [(X1 + ovx - 0.05, eave - 0.4), (cx, ridge), (X0 - ovx + 0.05, eave - 0.4)]
        rf = geo.extrude_profile(outer + inner, D + 2 * ovy).at(0, cy, 0)
        rf.paint(None, r, 0.05, MATTE, by=roof_col)
        m.add(rf)
        a, b = outer[2], outer[1]  # the +X slope faces the viewer
        ang = math.atan2(b[1] - a[1], a[0] - b[0])
        for k in range(1, courses + 1):
            t = k / (courses + 1.2)
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            st = geo.box((W / 2 + ovx) / (courses + 1) * 1.1, D + 2 * ovy, 0.05, center_z=True)
            st.chamfer(0.015)
            st.at(x + 0.03, cy, z + 0.03, ry=-math.degrees(ang))
            st.paint(roof_dark, r, 0.05, MATTE)
            m.add(st)
        rc = geo.box(0.22, D + 2 * ovy + 0.04, 0.13, bevel=0.04).at(cx, cy, ridge + 0.14)
        rc.paint(roof_dark, r, 0.04, MATTE)
        m.add(rc)
        for yy in (YF - ovy - 0.03, YB + ovy + 0.03):
            for (pa, pb) in ((outer[0], outer[1]), (outer[1], outer[2])):
                ln = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
                angd = math.degrees(math.atan2(pb[1] - pa[1], pb[0] - pa[0]))
                bb = geo.box(ln + 0.05, 0.09, 0.15, center_z=True).at((pa[0] + pb[0]) / 2, yy, (pa[1] + pb[1]) / 2 - 0.05, ry=-angd)
                bb.paint('house_trim', r, 0.03, SATIN)
                m.add(bb)


def plank_door(m, r, face, plane, u, w, h, col, z=0.28, brace=True, double=False):
    framed_opening(m, r, face, plane, u, z, w + 0.04, h, trim='house_trim', glass=False, cross=False, sill=False)
    d = face_box(face, plane, u, z + 0.01, w, h - 0.03, 0.08, proud=0.02)
    d.paint(col, r, 0.05, MATTE)
    m.add(d)
    n = 2 if double else 1
    for k in range(n):
        uu = u + (k - (n - 1) / 2) * w / n
        ww = w / n
        for dz in (0.12, h * 0.5, h - 0.2):
            rail = face_box(face, plane, uu, z + dz, ww - 0.1, 0.08, 0.12, proud=0.02)
            rail.paint(mix(col, '#000000', 0.15), r, 0.04, MATTE)
            m.add(rail)
        if brace:
            ln = math.hypot(ww - 0.1, h * 0.5 - 0.15)
            ang = math.degrees(math.atan2(h * 0.5 - 0.15, ww - 0.1))
            for zz, sgn in ((z + 0.15, 1), (z + h * 0.5 + 0.02, 1)):
                if face == 'front':
                    br = geo.box(ln, 0.12, 0.08, center_z=True).at(uu, plane - 0.04, zz + (h * 0.5 - 0.2) / 2, ry=-ang * sgn)
                else:
                    br = geo.box(0.12, ln, 0.08, center_z=True).at(plane + 0.04, uu, zz + (h * 0.5 - 0.2) / 2, rx=ang * sgn)
                br.paint(mix(col, '#000000', 0.15), r, 0.04, MATTE)
                m.add(br)
    knob = face_box(face, plane, u + (0.05 if double else w * 0.35), z + h * 0.45, 0.07, 0.07, 0.16, proud=0.02)
    knob.paint('metal_dark', r, 0.03, SATIN)
    m.add(knob)


def sign(m, r, face, plane, u, z, emblem, board='wood_light', size=0.62):
    """A round hanging sign board on a wall; emblem(m, r, x, y, z) draws its picture."""
    if face == 'front':
        b = geo.prism(10, size / 2, size / 2, 0.08, rot=18)
        b.transform(geo.Matrix.Rotation(math.radians(90), 4, 'X'))
        b.at(u, plane - 0.02, z)
        x, y = u, plane - 0.13
    else:
        b = geo.prism(10, size / 2, size / 2, 0.08, rot=18)
        b.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Y'))
        b.at(plane + 0.02, u, z)
        x, y = plane + 0.13, u
    b.paint(None, r, 0.04, SATIN, by=lambda f: board if abs(f.normal.z) < 0.9 else mix(board, '#000000', 0.15))
    m.add(b)
    emblem(m, r, x, y, z - size * 0.18)


def crate(m, r, x, y, w=0.45, h=0.38, fill=None, col='wood_light'):
    c = geo.box(w, w * 0.85, h, bevel=0.02).at(x, y, 0)
    c.paint(None, r, 0.06, MATTE, by=lambda f: col if f.normal.z < 0.9 else 'wood_dark')
    m.add(c)
    for dz in (0.08, h - 0.1):
        s = geo.box(w + 0.02, w * 0.85 + 0.02, 0.06).at(x, y, dz)
        s.paint('wood', r, 0.05, MATTE)
        m.add(s)
    if fill:
        for k in range(4):
            a = k * math.pi / 2 + 0.6
            fill(m, r, x + math.cos(a) * w * 0.2, y + math.sin(a) * w * 0.18, h - 0.06)


def barrel(m, r, x, y, s=1.0, lying=False):
    b = geo.prism(10, 0.2 * s, 0.2 * s, 0.5 * s, bevel=0.02)
    for v in b.bm.verts:
        t = v.co.z / (0.5 * s)
        k = 1 + 0.16 * (1 - (2 * t - 1) ** 2)
        v.co.x *= k
        v.co.y *= k
    if lying:
        b.transform(geo.Matrix.Translation((0, 0, -0.25 * s)))
        b.transform(geo.Matrix.Rotation(math.radians(90), 4, 'X'))
        b.at(x, y, 0.22 * s)
    else:
        b.at(x, y, 0)
    b.paint(None, r, 0.05, MATTE, by=lambda f: 'wood' if abs(f.normal.z) < 0.9 else 'wood_light')
    m.add(b)
    for dz in (0.08, 0.42):
        if lying:
            continue
        hoop = geo.prism(10, 0.215 * s * (1.06 if dz > 0.3 else 1.05), 0.215 * s * 1.06, 0.04 * s).at(x, y, dz * s)
        hoop.paint('metal_dark', r, 0.03, SATIN)
        m.add(hoop)


def chimney(m, r, x, y, z0, z1, col='brick'):
    ch = geo.box(0.5, 0.5, z1 - z0, bevel=0.03).at(x, y, z0)
    ch.paint(None, r, 0.08, MATTE, by=lambda f: r.choice([col, mix(col, '#000000', 0.1), mix(col, 'stone', 0.3)]))
    m.add(ch)
    cap = geo.box(0.62, 0.62, 0.1, bevel=0.03).at(x, y, z1)
    cap.paint('stone_dark', r, 0.04, MATTE)
    m.add(cap)


def awning(m, r, face, plane, u, z, w, depth=0.6, cols=('awning_red', 'awning_white')):
    n = max(3, int(w / 0.22))
    for k in range(n):
        uu = u - w / 2 + (k + 0.5) * w / n
        if face == 'front':
            s = geo.box(w / n, depth, 0.05, center_z=True).at(uu, plane - depth / 2 * 0.95, z, rx=-22)
        else:
            s = geo.box(depth, w / n, 0.05, center_z=True).at(plane + depth / 2 * 0.95, uu, z, ry=-22)
        s.paint(cols[k % 2], r, 0.04, SATIN)
        m.add(s)
        # scalloped valance
        if face == 'front':
            v = geo.box(w / n * 0.9, 0.04, 0.12).at(uu, plane - depth * 0.93, z - depth * 0.37 - 0.1)
        else:
            v = geo.box(0.04, w / n * 0.9, 0.12).at(plane + depth * 0.93, uu, z - depth * 0.37 - 0.1)
        v.paint(cols[k % 2], r, 0.04, SATIN)
        m.add(v)


def table_set(m, r, x, y, umbrella=None):
    top = geo.prism(8, 0.26, 0.26, 0.05, bevel=0.01).at(x, y, 0.55)
    top.paint('paint_white', r, 0.04, SATIN)
    m.add(top)
    leg = geo.tube((x, y, 0), (x, y, 0.55), 0.03, 0.03, 5)
    leg.paint('metal_dark', r, 0.03, SATIN)
    m.add(leg)
    for a in (0.3, 0.3 + math.pi):
        cx, cy = x + math.cos(a) * 0.38, y + math.sin(a) * 0.38
        seat = geo.box(0.22, 0.22, 0.05, bevel=0.01).at(cx, cy, 0.33)
        seat.paint('wood_light', r, 0.05, MATTE)
        m.add(seat)
        for (dx, dy) in ((-0.08, -0.08), (0.08, 0.08), (-0.08, 0.08), (0.08, -0.08)):
            lg = geo.box(0.03, 0.03, 0.33).at(cx + dx, cy + dy, 0)
            lg.paint('wood_dark', r, 0.04, MATTE)
            m.add(lg)
    if umbrella:
        pole = geo.tube((x, y, 0.55), (x, y, 1.45), 0.025, 0.025, 4)
        pole.paint('paint_white', r, 0.03, SATIN)
        m.add(pole)
        for k in range(8):
            a0, a1 = k * math.pi / 4, (k + 1) * math.pi / 4
            pts = [(x, y, 1.5), (x + math.cos(a0) * 0.55, y + math.sin(a0) * 0.55, 1.25), (x + math.cos(a1) * 0.55, y + math.sin(a1) * 0.55, 1.25)]
            bm = geo._new()
            u = geo.Part(bm)
            vs = [bm.verts.new(p) for p in pts]
            bm.faces.new(vs)
            u.paint(umbrella[k % 2], r, 0.03, SATIN)
            m.add(u)


def lamp_post(m, r, x, y, h=1.5):
    p = geo.tube((x, y, 0), (x, y, h), 0.04, 0.03, 5)
    p.paint('metal_dark', r, 0.03, SATIN)
    m.add(p)
    l = geo.box(0.14, 0.14, 0.18, bevel=0.02).at(x, y, h)
    l.paint('window_glow', r, 0.02, SATIN)
    m.add(l)
    c = geo.prism(4, 0.13, 0.02, 0.1, rot=45).at(x, y, h + 0.18)
    c.paint('metal_dark', r, 0.03, SATIN)
    m.add(c)


def shrub(m, r, x, y, s=1.0, flowers=None):
    b = geo.blob(0.26 * s, 1, (1, 1, 0.8), r, 0.03 * s).at(x, y, 0.18 * s)
    b.paint(None, r, 0.06, FOLIAGE, by=lambda f: 'leaf_light' if f.normal.z > 0.5 else 'leaf')
    m.add(b)
    if flowers:
        for k in range(5):
            a = k * 1.3
            fl = geo.blob(0.05 * s, 0).at(x + math.cos(a) * 0.18 * s, y + math.sin(a) * 0.18 * s, 0.3 * s)
            fl.paint(flowers, r, 0.04, MATTE)
            m.add(fl)


# ---------------------------------------------------------------------------- emblems

def em_egg(m, r, x, y, z):
    e = geo.blob(0.1, 1, (0.85, 0.85, 1.15)).at(x, y, z + 0.1)
    e.paint('hen_white', r, 0.03, SATIN)
    m.add(e)


def em_milk(m, r, x, y, z):
    c = geo.prism(8, 0.09, 0.07, 0.2, bevel=0.01).at(x, y, z)
    c.paint('silo_metal', r, 0.03, SATIN)
    m.add(c)
    t = geo.prism(8, 0.05, 0.05, 0.05).at(x, y, z + 0.2)
    t.paint('silo_metal_dark', r, 0.03, SATIN)
    m.add(t)


def em_horseshoe(m, r, x, y, z):
    prev = None
    for k in range(8):
        a = math.radians(-30 + k * 240 / 7)
        p = (x + math.cos(a + math.pi / 2) * 0.12, y - 0.02, z + 0.12 + math.sin(a + math.pi / 2) * 0.12)
        if prev:
            s = geo.tube(prev, p, 0.03, 0.03, 4)
            s.paint('gold', r, 0.03, SATIN)
            m.add(s)
        prev = p


def em_bread(m, r, x, y, z):
    b = geo.blob(0.14, 1, (1.4, 0.8, 0.65), r, 0.005).at(x, y, z + 0.1)
    b.paint(None, r, 0.05, SATIN, by=lambda f: 'bread_light' if f.normal.z > 0.5 else 'bread')
    m.add(b)


def em_grape(m, r, x, y, z):
    produce(m, r, 'grape', x, y, z - 0.08, 0.55)


def em_cup(m, r, x, y, z):
    c = geo.prism(8, 0.08, 0.1, 0.16, bevel=0.01).at(x, y, z + 0.02)
    c.paint('paint_white', r, 0.03, SATIN)
    m.add(c)
    s = geo.prism(8, 0.15, 0.15, 0.02).at(x, y, z)
    s.paint('paint_white', r, 0.03, SATIN)
    m.add(s)


def em_plate(m, r, x, y, z):
    for k, dx in enumerate((-0.09, 0.09)):
        u = geo.box(0.035, 0.03, 0.3).at(x + dx, y, z - 0.02)
        u.paint('metal', r, 0.03, SATIN)
        m.add(u)
    p = geo.blob(0.08, 0, (1, 0.4, 1)).at(x, y - 0.02, z + 0.15)
    p.paint('tomato', r, 0.03, SATIN)
    m.add(p)


def em_apple(m, r, x, y, z):
    a = geo.blob(0.11, 1, (1, 1, 0.92)).at(x, y, z + 0.1)
    a.paint('apple', r, 0.04, SATIN)
    m.add(a)
    lf = geo.leaf(0.12, 0.07).at(x, y, z + 0.2, ry=-40)
    lf.paint('leaf', r, 0.04, FOLIAGE)
    m.add(lf)


# ---------------------------------------------------------------------------- buildings

def storage_shed():
    r = random.Random(2100)
    m = Model('storage_shed', 2100)
    X0, X1, YF, YB = 0.55, 3.45, -3.4, -0.75
    house(m, r, X0, X1, YF, YB, 1.85, 3.0, 'wood', 'wood_dark', 'roof_green', 'roof_green_dark', ridge_axis='X',
          boards=('batten', 'wood_light'), courses=4)
    plank_door(m, r, 'front', YF, 1.75, 1.15, 1.35, 'barn_red', double=True)
    framed_opening(m, r, 'side', X1, -2.05, 0.95, 0.55, 0.55, trim='house_trim')
    framed_opening(m, r, 'side', X0 - 0.06, -2.05, 0.95, 0.55, 0.55, trim='house_trim')
    framed_opening(m, r, 'front', YF, 2.95, 0.95, 0.45, 0.5, trim='house_trim')
    crate(m, r, 3.25, -3.7, 0.4, 0.34, fill=lambda m, r, x, y, z: produce(m, r, 'tomato', x, y, z, 0.8))
    crate(m, r, 0.75, -3.72, 0.38, 0.32)
    return [m]


def chicken_coop():
    r = random.Random(2200)
    m = Model('chicken_coop', 2200)
    X0, X1, YF, YB = 0.5, 3.6, -2.25, -0.55
    house(m, r, X0, X1, YF, YB, 1.55, 2.45, 'coop_wall', 'coop_wall_dark', 'roof_terracotta', 'roof_terracotta_dark', ridge_axis='X',
          boards=('clap', 'coop_wall_dark'), plinth='stone_warm', courses=3)
    plank_door(m, r, 'front', YF, 1.3, 0.6, 0.9, 'barn_red', brace=False)
    # a little ramp up to the hatch
    rp = geo.box(0.42, 0.9, 0.05).at(1.3, YF - 0.45, 0.12, rx=-12)
    rp.paint('wood_light', r, 0.05, MATTE)
    m.add(rp)
    framed_opening(m, r, 'front', YF, 2.55, 0.85, 0.5, 0.45, trim='house_trim', shutters='shutter')
    framed_opening(m, r, 'side', X1, -1.4, 0.85, 0.45, 0.45, trim='house_trim')
    framed_opening(m, r, 'side', X0 - 0.06, -1.4, 0.85, 0.45, 0.45, trim='house_trim')
    # nesting box on the +X side
    nb = geo.box(0.5, 1.0, 0.45, bevel=0.03).at(X1 + 0.3, -1.45, 0.3)
    nb.paint('wood', r, 0.05, MATTE)
    m.add(nb)
    nl = geo.box(0.62, 1.1, 0.07, bevel=0.02).at(X1 + 0.32, -1.45, 0.78, ry=-15)
    nl.paint('roof_terracotta_dark', r, 0.04, MATTE)
    m.add(nl)
    sign(m, r, 'front', YF, 3.15, 1.25, em_egg, size=0.45)
    # a short picket run of the yard and a few eggs
    for k in range(5):
        x = 3.2 + k * 0.32
        pk = geo.box(0.08, 0.08, 0.5, bevel=0.01).at(min(x, 4.8), -2.75, 0)
        pk.paint('paint_white', r, 0.04, SATIN)
        m.add(pk)
    rail = geo.box(1.5, 0.06, 0.07).at(4.0, -2.75, 0.32)
    rail.paint('paint_white', r, 0.04, SATIN)
    m.add(rail)
    for k in range(3):
        em_egg(m, r, 0.65 + k * 0.18, -2.6, -0.06)
    return [m]


def dairy_barn():
    r = random.Random(2300)
    m = Model('dairy_barn', 2300)
    X0, X1, YF, YB = 0.6, 5.4, -4.4, -0.7
    house(m, r, X0, X1, YF, YB, 2.35, 3.9, 'paint_white', 'paint_white_dark', 'roof_blue', 'roof_blue_dark', ridge_axis='Y',
          boards=('batten', 'paint_white_dark'), courses=5)
    spots = [((1.5, YF, 1.6), 0.38), ((4.2, YF, 0.9), 0.3), ((X1, -2.2, 1.6), 0.45), ((X1, -3.6, 0.8), 0.3), ((X0, -2.6, 1.3), 0.4),
             ((3.2, YF, 2.7), 0.25)]
    for (sx, sy, sz), rad in spots:  # cow-print patches painted on the walls
        if sy == YF:
            p = geo.blob(rad, 1, (1, 0.12, 0.8), r, rad * 0.08).at(sx, YF - 0.04, sz)
        else:
            p = geo.blob(rad, 1, (0.12, 1, 0.8), r, rad * 0.08).at(sx + (0.04 if sx == X1 else -0.04), sy, sz)
        p.paint('cow_patch', r, 0.05, MATTE)
        m.add(p)
    plank_door(m, r, 'front', YF, 3.0, 1.5, 1.75, 'door_blue', double=True)
    framed_opening(m, r, 'front', YF, 3.0, 2.55, 0.7, 0.6, trim='house_trim')
    for y in (-1.6, -3.2):
        framed_opening(m, r, 'side', X1, y, 1.0, 0.6, 0.6, trim='house_trim')
        framed_opening(m, r, 'side', X0 - 0.06, y, 1.0, 0.6, 0.6, trim='house_trim')
    sign(m, r, 'front', YF, 1.3, 2.05, em_milk, size=0.5)
    for k in range(3):  # milk cans by the door
        x = 4.55 + (k % 2) * 0.3
        y = -4.75 - (k // 2) * 0.3
        can = geo.prism(8, 0.13, 0.1, 0.42, bevel=0.015).at(x, y, 0)
        can.paint('silo_metal', r, 0.04, SATIN)
        m.add(can)
        lid = geo.prism(8, 0.08, 0.08, 0.06).at(x, y, 0.42)
        lid.paint('silo_metal_dark', r, 0.03, SATIN)
        m.add(lid)
    hb = geo.box(0.8, 0.5, 0.45, bevel=0.05).at(1.2, -4.85, 0)
    hb.paint(None, r, 0.08, MATTE, by=lambda f: 'straw_light' if f.normal.z > 0.5 else 'straw')
    m.add(hb)
    return [m]


def stable():
    r = random.Random(2400)
    m = Model('stable', 2400)
    X0, X1, YF, YB = 0.5, 5.5, -4.3, -0.7
    house(m, r, X0, X1, YF, YB, 2.2, 3.55, 'wood', 'wood_dark', 'roof_brown', 'roof_brown_dark', ridge_axis='X',
          boards=('batten', 'wood_light'), courses=5)
    plank_door(m, r, 'front', YF, 1.4, 1.3, 1.7, 'barn_red', double=True)
    for k, u in enumerate((2.75, 3.7, 4.65)):  # stall half-doors along the front
        d = face_box('front', YF, u, 0.3, 0.75, 0.75, 0.1)
        d.paint('wood_light', r, 0.05, MATTE)
        m.add(d)
        x = face_box('front', YF, u, 0.65, 0.8, 0.08, 0.14)
        x.paint('wood_dark', r, 0.04, MATTE)
        m.add(x)
        framed_opening(m, r, 'front', YF, u, 1.15, 0.6, 0.6, trim='house_trim', glass=False, cross=False, sill=False)
    for y in (-1.6, -3.3):
        framed_opening(m, r, 'side', X1, y, 1.1, 0.55, 0.55, trim='house_trim')
        framed_opening(m, r, 'side', X0 - 0.06, y, 1.1, 0.55, 0.55, trim='house_trim')
    sign(m, r, 'side', X1, -2.45, 2.65, em_horseshoe, size=0.55)
    tr = geo.box(1.2, 0.36, 0.3, bevel=0.03).at(3.9, -4.75, 0)  # water trough
    tr.paint('wood_dark', r, 0.05, MATTE)
    m.add(tr)
    w = geo.box(1.1, 0.28, 0.02).at(3.9, -4.75, 0.27)
    w.paint('water', r, 0.03, SATIN)
    m.add(w)
    return [m]


def orchard_building():
    r = random.Random(2500)
    m = Model('orchard', 2500)
    # a fenced grassy enclosure with four young fruit trees and a sign
    g = geo.box(4.6, 4.6, 0.08, bevel=0.03).at(2.5, -2.5, 0)
    g.paint(None, r, 0.05, FOLIAGE, by=lambda f: 'grass_light' if f.normal.z > 0.5 else 'grass_dark')
    m.add(g)
    for k in range(4):
        for side in range(4):
            t = 0.25 + k * 1.15
            x, y = [(t, -0.25), (4.75, -t), (4.75 - t + 0.25, -4.75), (0.25, -4.75 + t - 0.25)][side]
            p = geo.box(0.1, 0.1, 0.62, bevel=0.015).at(x, y, 0)
            p.paint('wood', r, 0.05, MATTE)
            m.add(p)
    for (x0, y0, x1, y1) in ((0.25, -0.25, 4.75, -0.25), (4.75, -0.25, 4.75, -4.75), (4.75, -4.75, 0.25, -4.75), (0.25, -4.75, 0.25, -0.25)):
        for z in (0.24, 0.48):
            rl = geo.tube((x0, y0, z), (x1, y1, z), 0.04, 0.04, 4)
            rl.paint('wood_light', r, 0.05, MATTE)
            m.add(rl)
    fruits = ['apple', 'orange', 'plum', 'peach']
    for k, (x, y) in enumerate(((1.45, -1.45), (3.55, -1.45), (1.45, -3.55), (3.55, -3.55))):
        t = geo.tube((x, y, 0.05), (x, y, 0.75), 0.09, 0.07, 6)
        t.paint('bark', r, 0.06, MATTE)
        m.add(t)
        for (dx, dy, dz, rad) in ((0, 0, 1.15, 0.5), (-0.28, -0.1, 0.95, 0.36), (0.25, 0.15, 1.0, 0.36), (0.05, -0.28, 1.45, 0.3)):
            c = geo.blob(rad, 1, (1, 1, 0.85), r, rad * 0.06).at(x + dx, y + dy, dz)
            c.paint(None, r, 0.07, FOLIAGE, by=lambda f: 'leaf_light' if f.normal.z > 0.55 else ('leaf' if f.normal.z > -0.2 else 'leaf_dark'))
            m.add(c)
        fc = fruits[k]
        for q in range(7):
            a = math.radians(-100 + q * 30)
            fz = 0.9 + (q % 3) * 0.22
            f = geo.blob(0.08, 1).at(x + math.cos(a) * 0.48, y + math.sin(a) * 0.48, fz)
            f.paint(fc, r, 0.05, SATIN)
            m.add(f)
    # sign at the front corner
    for dx in (-0.35, 0.35):
        p = geo.box(0.07, 0.07, 1.0).at(2.5 + dx, -5.0, 0)
        p.paint('wood_dark', r, 0.04, MATTE)
        m.add(p)
    b = geo.box(0.95, 0.07, 0.42, bevel=0.03).at(2.5, -5.03, 0.6)
    b.paint('wood_light', r, 0.05, MATTE)
    m.add(b)
    for k, fc in enumerate(fruits):
        f = geo.blob(0.075, 1).at(2.18 + k * 0.21, -5.1, 0.82)
        f.paint(fc, r, 0.04, SATIN)
        m.add(f)
    return [m]


def bakery():
    r = random.Random(2600)
    m = Model('bakery', 2600)
    X0, X1, YF, YB = 0.6, 4.4, -3.4, -0.7
    house(m, r, X0, X1, YF, YB, 2.0, 3.35, 'cream', 'cream_dark', 'roof_terracotta', 'roof_terracotta_dark', ridge_axis='X', courses=5)
    plank_door(m, r, 'front', YF, 1.35, 0.75, 1.4, 'door_green', brace=False)
    framed_opening(m, r, 'front', YF, 3.05, 0.75, 1.25, 0.8, trim='house_trim')
    awning(m, r, 'front', YF, 3.05, 1.85, 1.5, 0.55)
    for k in range(3):  # loaves in the shop window
        em_bread(m, r, 2.7 + k * 0.33, YF - 0.12, 0.7)
    framed_opening(m, r, 'side', X1, -2.0, 0.9, 0.6, 0.7, trim='house_trim', shutters='shutter')
    framed_opening(m, r, 'side', X0 - 0.06, -2.0, 0.9, 0.6, 0.7, trim='house_trim', shutters='shutter')
    chimney(m, r, 3.6, -1.35, 2.2, 3.85, 'brick')
    sign(m, r, 'front', YF, 2.2, 2.45, em_bread, size=0.55)
    crate(m, r, 0.55, -3.75, 0.4, 0.3, fill=lambda m, r, x, y, z: em_bread(m, r, x, y, z - 0.08))
    shrub(m, r, 4.55, -3.6, 0.9, 'petal_pink')
    return [m]


def winery():
    r = random.Random(2700)
    m = Model('winery', 2700)
    X0, X1, YF, YB = 0.6, 4.4, -3.4, -0.7
    house(m, r, X0, X1, YF, YB, 2.0, 3.35, 'wall_stone', 'wall_stone_dark', 'roof_purple', 'roof_purple_dark', ridge_axis='X', courses=5)
    for k in range(26):  # fieldstones on the walls
        if k % 2:
            u, z = r.uniform(X0 + 0.2, X1 - 0.2), r.uniform(0.4, 1.8)
            st = face_box('front', YF, u, z, r.uniform(0.25, 0.4), r.uniform(0.15, 0.22), 0.05)
        else:
            u, z = r.uniform(YF + 0.2, YB - 0.2), r.uniform(0.4, 1.8)
            st = face_box('side', X1, u, z, r.uniform(0.25, 0.4), r.uniform(0.15, 0.22), 0.05)
        st.chamfer(0.02)
        st.paint(r.choice(['stone_light', 'stone_warm', 'wall_stone_dark']), r, 0.05, MATTE)
        m.add(st)
    # an arched cellar door
    framed_opening(m, r, 'front', YF, 1.5, 0.28, 0.85, 1.4, trim='wood_dark', glass=False, cross=False, sill=False)
    d = face_box('front', YF, 1.5, 0.3, 0.78, 1.35, 0.08, proud=0.02)
    d.paint('wood', r, 0.05, MATTE)
    m.add(d)
    arch = geo.prism(8, 0.48, 0.48, 0.12)
    arch.transform(geo.Matrix.Rotation(math.radians(90), 4, 'X'))
    arch.at(1.5, YF + 0.02, 1.6)
    arch.paint('wood_dark', r, 0.04, MATTE)
    m.add(arch)
    framed_opening(m, r, 'front', YF, 3.15, 0.95, 0.6, 0.7, trim='house_trim', shutters='roof_purple')
    framed_opening(m, r, 'side', X1, -2.05, 0.95, 0.6, 0.7, trim='house_trim')
    framed_opening(m, r, 'side', X0 - 0.06, -2.05, 0.95, 0.6, 0.7, trim='house_trim')
    sign(m, r, 'front', YF, 2.35, 2.35, em_grape, size=0.55)
    for (x, y, lying) in ((2.45, -3.75, False), (2.95, -3.8, False), (3.6, -3.85, True)):
        barrel(m, r, x, y, 0.9, lying)
    # a grapevine climbing the corner
    for k in range(9):
        lf = geo.leaf(0.24, 0.22, 0.25).at(X1 + 0.05, YF + 0.2 + (k % 3) * 0.25, 0.5 + k * 0.17, rz=-45 + (k % 2) * 30, ry=-20)
        lf.paint('leaf' if k % 2 else 'leaf_light', r, 0.06, FOLIAGE)
        m.add(lf)
    produce(m, r, 'grape', X1 + 0.12, YF + 0.35, 0.85, 0.7)
    return [m]


def farm_stand():
    r = random.Random(2800)
    m = Model('farm_stand', 2800)
    # an open market stall: wooden counter, posts and a striped canopy
    deck = geo.box(4.1, 2.6, 0.18, bevel=0.03).at(2.5, -2.3, 0)
    deck.paint(None, r, 0.06, MATTE, by=lambda f: 'wood_light' if f.normal.z > 0.5 else 'wood_dark')
    m.add(deck)
    for k in range(9):
        pl = geo.box(0.04, 2.6, 0.02).at(0.65 + k * 0.46, -2.3, 0.18)
        pl.paint('wood', r, 0.04, MATTE)
        m.add(pl)
    ctr = geo.box(3.5, 0.8, 0.85, bevel=0.03).at(2.5, -2.9, 0.18)
    ctr.paint(None, r, 0.05, MATTE, by=lambda f: 'wood' if f.normal.z < 0.5 else 'wood_light')
    m.add(ctr)
    for k in range(7):
        bt = face_box('front', -3.3, 0.95 + k * 0.52, 0.22, 0.07, 0.78, 0.04)
        bt.paint('wood_dark', r, 0.04, MATTE)
        m.add(bt)
    for k, crop in enumerate(('pumpkin', 'tomato', 'blueberry', 'squash', 'pepper')):  # produce bins on the counter
        x = 1.05 + k * 0.72
        bin_ = geo.box(0.6, 0.6, 0.16, bevel=0.02).at(x, -2.9, 1.03)
        bin_.paint('wood_light', r, 0.05, MATTE)
        m.add(bin_)
        for q in range(3 if crop != 'pumpkin' else 1):
            produce(m, r, crop, x + (q - 1) * 0.15, -2.9 + (q % 2) * 0.1, 1.12, 0.55 if crop == 'pumpkin' else 0.9)
    for (x, y) in ((0.6, -3.45), (4.4, -3.45), (0.6, -1.15), (4.4, -1.15)):
        p = geo.box(0.12, 0.12, 2.3, bevel=0.02).at(x, y, 0.18)
        p.paint('wood', r, 0.05, MATTE)
        m.add(p)
    for k in range(9):  # striped canopy sloping down to the front
        x = 0.5 + (k + 0.5) * 4.0 / 9
        s = geo.box(4.0 / 9, 2.7, 0.06, center_z=True).at(x, -2.3, 2.6, rx=-12)
        s.paint('awning_red' if k % 2 else 'awning_white', r, 0.04, SATIN)
        m.add(s)
        v = geo.box(4.0 / 9 * 0.92, 0.05, 0.18).at(x, -3.65, 2.17)
        v.paint('awning_red' if k % 2 else 'awning_white', r, 0.04, SATIN)
        m.add(v)
    sb = geo.box(1.6, 0.07, 0.38, bevel=0.03).at(2.5, -3.7, 2.38)
    sb.paint('paint_white', r, 0.04, SATIN)
    m.add(sb)
    for k, c in enumerate(('tomato', 'pumpkin', 'squash', 'lime')):
        d = geo.blob(0.08, 1).at(2.05 + k * 0.3, -3.77, 2.57)
        d.paint(c, r, 0.04, SATIN)
        m.add(d)
    crate(m, r, 4.75, -3.7, 0.42, 0.34, fill=lambda m, r, x, y, z: produce(m, r, 'tomato', x, y, z, 0.8))
    produce(m, r, 'pumpkin', 0.45, -3.85, 0.0, 0.85)
    return [m]


def county_board():
    r = random.Random(3100)
    m = Model('county_board', 3100)
    # County Contracts: a roofed notice board with orders pinned to its face (front = -Y)
    pad = geo.box(2.8, 1.5, 0.04).at(1.5, -1.05, 0)
    pad.paint('dirt', r, 0.06, MATTE)
    m.add(pad)
    for x in (0.45, 2.55):
        p = geo.box(0.16, 0.16, 2.3, bevel=0.02).at(x, -1.05, 0.04)
        p.paint('wood_dark', r, 0.05, MATTE)
        m.add(p)
    board = geo.box(2.5, 0.12, 1.3, bevel=0.03).at(1.5, -1.05, 0.8)
    board.paint(None, r, 0.05, MATTE, by=lambda f: 'wood' if f.normal.y < -0.5 else 'wood_dark')
    m.add(board)
    trim = geo.box(2.64, 0.16, 0.1, bevel=0.02).at(1.5, -1.05, 2.1)
    trim.paint('wood_dark', r, 0.04, MATTE)
    m.add(trim)
    for k, (x, z, w, h, col, rot) in enumerate(((0.75, 1.0, 0.55, 0.8, 'paint_white', 4), (1.45, 0.95, 0.62, 0.9, 'straw', -2), (2.2, 1.05, 0.52, 0.75, 'petal_white', 3))):
        note = geo.box(w, 0.02, h).at(x, -1.12, z, ry=rot)
        note.paint(col, r, 0.03, MATTE)
        m.add(note)
        pin = geo.blob(0.045, 1).at(x, -1.14, z + h - 0.08)
        pin.paint('barn_red', r, 0.03, SATIN)
        m.add(pin)
        for q in range(3):
            ln = geo.box(w * 0.7, 0.01, 0.025).at(x, -1.135, z + h - 0.24 - q * 0.15, ry=rot)
            ln.paint('wood_dark', r, 0.02, MATTE)
            m.add(ln)
    for side, rx in ((-1, 28), (1, -28)):  # little gable roof over the board
        rf = geo.box(2.95, 0.42, 0.06, center_z=True).at(1.5, -1.05 + side * 0.17, 2.32, rx=rx)
        rf.paint('roof_terracotta', r, 0.05, MATTE)
        m.add(rf)
    crate(m, r, 2.65, -1.65, 0.42, 0.34, fill=lambda m, r, x, y, z: produce(m, r, 'pumpkin', x, y, z, 0.55))
    produce(m, r, 'pumpkin', 0.35, -1.7, 0.0, 0.75)
    return [m]


def cafe():
    r = random.Random(2900)
    m = Model('cafe', 2900)
    X0, X1, YF, YB = 1.4, 4.6, -2.9, -0.6
    house(m, r, X0, X1, YF, YB, 1.95, 3.15, 'cream', 'cream_dark', 'roof_green', 'roof_green_dark', ridge_axis='X',
          boards=('clap', 'cream_dark'), courses=4)
    pt = geo.box(1.25, 3.8, 0.08).at(0.7, -2.1, 0)  # a stone patio at the side
    pt.paint(None, r, 0.06, MATTE, by=lambda f: 'stone_light' if f.normal.z > 0.5 else 'stone')
    m.add(pt)
    plank_door(m, r, 'front', YF, 2.1, 0.7, 1.4, 'door_green', brace=False)
    framed_opening(m, r, 'front', YF, 3.6, 0.75, 1.15, 0.8, trim='house_trim')
    awning(m, r, 'front', YF, 3.6, 1.8, 1.45, 0.55, cols=('roof_green', 'awning_white'))
    framed_opening(m, r, 'side', X1, -1.75, 0.85, 0.55, 0.65, trim='house_trim', box_flowers=True)
    framed_opening(m, r, 'side', X0 - 0.06, -1.75, 0.85, 0.55, 0.65, trim='house_trim')
    sign(m, r, 'front', YF, 2.85, 2.3, em_cup, size=0.5)
    table_set(m, r, 0.7, -3.25, ('awning_red', 'awning_white'))
    table_set(m, r, 0.7, -1.5)
    shrub(m, r, 4.8, -3.15, 0.8, 'petal_yellow')
    return [m]


def restaurant():
    r = random.Random(3000)
    m = Model('restaurant', 3000)
    X0, X1, YF, YB = 1.3, 4.7, -3.0, -0.55
    house(m, r, X0, X1, YF, YB, 2.25, 3.6, 'barn_red', 'barn_red_dark', 'roof_slate', 'roof_slate_dark', ridge_axis='Y',
          boards=('batten', 'barn_red_light'), plinth='stone_dark', courses=5)
    pt = geo.box(1.15, 3.9, 0.08).at(0.62, -2.0, 0)
    pt.paint(None, r, 0.06, MATTE, by=lambda f: 'stone_light' if f.normal.z > 0.5 else 'stone')
    m.add(pt)
    plank_door(m, r, 'front', YF, 3.0, 1.0, 1.55, 'barn_red_dark', double=True)
    for u in (1.95, 4.05):
        framed_opening(m, r, 'front', YF, u, 0.85, 0.55, 0.85, trim='house_trim')
    for y in (-1.25, -2.35):
        framed_opening(m, r, 'side', X1, y, 0.85, 0.55, 0.85, trim='house_trim')
        framed_opening(m, r, 'side', X0 - 0.06, y, 0.85, 0.55, 0.85, trim='house_trim')
    # warm light in the windows
    for (face, plane, u) in (('front', YF, 1.95), ('front', YF, 4.05), ('side', X1, -1.25), ('side', X1, -2.35)):
        g = face_box(face, plane, u, 0.9, 0.45, 0.75, 0.06)
        g.paint('window_glow', r, 0.03, SATIN)
        m.add(g)
    chimney(m, r, 4.0, -1.0, 2.4, 4.1, 'stone')
    sign(m, r, 'front', YF, 3.0, 2.65, em_plate, size=0.55)
    table_set(m, r, 0.62, -3.3)
    table_set(m, r, 0.62, -1.4)
    for (x, y) in ((0.12, -3.85), (0.12, -0.2)):
        lamp_post(m, r, x, y, 1.75)
    # string lights between the posts
    for k in range(9):
        t = k / 8
        y = -3.85 + 3.65 * t
        z = 1.85 - math.sin(t * math.pi) * 0.25
        bulb = geo.blob(0.05, 0).at(0.12, y, z)
        bulb.paint('window_glow', r, 0.02, SATIN)
        m.add(bulb)
    for (x, y, c) in ((4.95, -3.3, 'petal_pink'), (1.15, -3.45, 'petal_yellow')):
        pot = geo.box(0.36, 0.36, 0.3, bevel=0.03).at(x, y, 0)
        pot.paint('wood_dark', r, 0.05, MATTE)
        m.add(pot)
        shrub(m, r, x, y + 0.0, 0.7, c)
    return [m]


def foundation(w, h):
    def build():
        r = random.Random(3100 + w * 10 + h)
        m = Model(f'foundation_{w}x{h}', 3100)
        X0, X1, YF, YB = 0.3, w - 0.3, -h + 0.3, -0.3
        slab = geo.box(X1 - X0, YB - YF, 0.22, bevel=0.04).at(w / 2, -h / 2, 0)
        slab.paint(None, r, 0.05, MATTE, by=lambda f: 'concrete' if f.normal.z > 0.5 else 'concrete_dark')
        m.add(slab)
        posts = [(X0 + 0.1, YF + 0.1), (X1 - 0.1, YF + 0.1), (X1 - 0.1, YB - 0.1), (X0 + 0.1, YB - 0.1)]
        H = 1.6
        for (x, y) in posts:
            p = geo.box(0.14, 0.14, H, bevel=0.02).at(x, y, 0.22)
            p.paint('wood_light', r, 0.05, MATTE)
            m.add(p)
        for a, b in zip(posts, posts[1:] + posts[:1]):
            bm_ = geo.tube((a[0], a[1], 0.22 + H), (b[0], b[1], 0.22 + H), 0.07, 0.07, 4)
            bm_.paint('wood', r, 0.05, MATTE)
            m.add(bm_)
        # a lumber pile, a stack of bricks and a warning sign
        for k in range(4):
            pl = geo.box(1.3, 0.16, 0.08, bevel=0.01).at(w / 2 - 0.4, YF + 0.75 + k * 0.03, 0.22 + k * 0.08, rz=8 * (k % 2))
            pl.paint('wood_light' if k % 2 else 'wood', r, 0.05, MATTE)
            m.add(pl)
        for k in range(6):
            br = geo.box(0.22, 0.11, 0.09, bevel=0.01).at(X1 - 0.9 + (k % 3) * 0.24, YF + 0.55 + (k // 3) * 0.13, 0.22 + (k // 3) * 0.0)
            br.paint('brick', r, 0.06, MATTE)
            m.add(br)
        sp = geo.box(0.06, 0.06, 0.7).at(X0 + 0.7, YF + 0.35, 0.22)
        sp.paint('wood_dark', r, 0.04, MATTE)
        m.add(sp)
        sb = geo.box(0.5, 0.05, 0.38, bevel=0.02).at(X0 + 0.7, YF + 0.31, 0.62)
        sb.paint('machine_yellow', r, 0.03, SATIN)
        m.add(sb)
        stripe = geo.box(0.34, 0.06, 0.06).at(X0 + 0.7, YF + 0.29, 0.78, ry=40)
        stripe.paint('tyre', r, 0.03, MATTE)
        m.add(stripe)
        return [m]
    return build


ASSETS = [
    {'key': 'building.storage_shed', 'fp': (4, 4), 'build': storage_shed},
    {'key': 'building.chicken_coop', 'fp': (5, 3), 'build': chicken_coop},
    {'key': 'building.dairy_barn', 'fp': (6, 5), 'build': dairy_barn},
    {'key': 'building.stable', 'fp': (6, 5), 'build': stable},
    {'key': 'building.orchard', 'fp': (5, 5), 'build': orchard_building},
    {'key': 'building.bakery', 'fp': (5, 4), 'build': bakery},
    {'key': 'building.winery', 'fp': (5, 4), 'build': winery},
    {'key': 'building.farm_stand', 'fp': (5, 4), 'build': farm_stand},
    {'key': 'building.county_board', 'fp': (3, 2), 'build': county_board},
    {'key': 'building.cafe', 'fp': (5, 4), 'build': cafe},
    {'key': 'building.restaurant', 'fp': (5, 4), 'build': restaurant},
] + [
    {'key': f'building.{k}.foundation', 'fp': fp, 'build': foundation(*fp)}
    for k, fp in (('chicken_coop', (5, 3)), ('dairy_barn', (6, 5)), ('stable', (6, 5)), ('orchard', (5, 5)))
]
for _a in ASSETS:
    _a.update({'cat': 'buildings', 'pivot': 'front', 'layer': 'upright', 'r1': True})
