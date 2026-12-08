"""More decorations and the farm vehicles in the low-poly style: pond, well, scarecrow, tent,
silo, windmill (sails turn), tractor, seeder, harvester and combine."""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .buildings2 import face_box
from .geo import FOLIAGE, GLASS, MATTE, SATIN, Model
from .palette import mix


# ---------------------------------------------------------------------------- pond

def pond():
    r = random.Random(5100)
    m = Model('pond', 5100)
    cx, cy = 2.0, -2.0
    n = 14
    rim, water = [], []
    for k in range(n):
        a = k / n * 2 * math.pi
        rad = 1.7 + 0.18 * math.sin(a * 3 + 0.5) + r.uniform(-0.06, 0.06)
        rim.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
        water.append((cx + math.cos(a) * (rad - 0.3), cy + math.sin(a) * (rad - 0.3)))
    bank = geo.ngon_slab(rim, 0.0, 0.08, bevel=0.04)
    bank.paint(None, r, 0.06, MATTE, by=lambda f: 'dirt_light' if f.normal.z > 0.5 else 'dirt_dark')
    m.add(bank)
    w = geo.ngon_slab(water, 0.0, 0.1)
    w.paint(None, r, 0.03, GLASS, by=lambda f: 'water' if f.normal.z > 0.5 else 'soil_wet')
    m.add(w)
    for k, (x, y) in enumerate(rim):  # stones around the edge
        if k % 2:
            continue
        st = geo.blob(r.uniform(0.13, 0.2), 0, (1.2, 1, 0.55), r, 0.02).at(x, y, 0.07)
        st.paint(r.choice(['stone', 'stone_light', 'stone_warm']), r, 0.05, MATTE)
        m.add(st)
    for (x, y, s) in ((cx - 0.5, cy + 0.2, 1.0), (cx + 0.45, cy - 0.35, 0.8), (cx + 0.1, cy + 0.75, 0.7)):  # lily pads
        lp = geo.prism(8, 0.22 * s, 0.22 * s, 0.02, rot=r.uniform(0, 45)).at(x, y, 0.1)
        lp.paint('leaf', r, 0.05, FOLIAGE)
        m.add(lp)
    fl = geo.blob(0.08, 0, (1, 1, 0.6)).at(cx - 0.45, cy + 0.15, 0.15)
    fl.paint('blossom_light', r, 0.04, MATTE)
    m.add(fl)
    for (x, y) in (rim[3], rim[4], rim[9]):  # reeds and cattails
        for k in range(5):
            h = r.uniform(0.5, 0.85)
            bx, by = x + r.uniform(-0.12, 0.12), y + r.uniform(-0.12, 0.12)
            bl = geo.blade(h, 0.06, bend=r.uniform(0.05, 0.15), segments=3, fold=0.3).at(bx, by, 0.05, rz=r.uniform(0, 360))
            bl.paint('leaf' if k % 2 else 'leaf_light', r, 0.06, FOLIAGE)
            m.add(bl)
        ct = geo.tube((x, y, 0.05), (x + 0.03, y, 0.9), 0.015, 0.012, 4)
        ct.paint('leaf_dark', r, 0.04, FOLIAGE)
        m.add(ct)
        hd = geo.prism(6, 0.04, 0.04, 0.16).at(x + 0.03, y, 0.72)
        hd.paint('soil_dark', r, 0.04, MATTE)
        m.add(hd)
    return [m]


# ---------------------------------------------------------------------------- well, scarecrow, tent

def well():
    r = random.Random(5200)
    m = Model('well', 5200)
    cx, cy = 1.0, -1.0
    for ring in range(3):  # stacked stone ring
        for k in range(10):
            a = k / 10 * 2 * math.pi + ring * 0.3
            st = geo.box(0.36, 0.2, 0.2, bevel=0.04).at(cx + math.cos(a) * 0.58, cy + math.sin(a) * 0.58, ring * 0.2, rz=math.degrees(a) + 90)
            st.paint(r.choice(['stone', 'stone_light', 'stone_warm']), r, 0.05, MATTE)
            m.add(st)
    wt = geo.prism(10, 0.48, 0.48, 0.02).at(cx, cy, 0.38)
    wt.paint('soil_wet', r, 0.03, GLASS)
    m.add(wt)
    for sx in (-0.62, 0.62):
        p = geo.box(0.12, 0.12, 1.55, bevel=0.02).at(cx + sx, cy, 0.3)
        p.paint('wood', r, 0.05, MATTE)
        m.add(p)
    ax = geo.tube((cx - 0.62, cy, 1.15), (cx + 0.62, cy, 1.15), 0.05, 0.05, 6)
    ax.paint('wood_dark', r, 0.04, MATTE)
    m.add(ax)
    cr = geo.box(0.06, 0.06, 0.25).at(cx + 0.74, cy - 0.05, 1.0)
    cr.paint('metal_dark', r, 0.03, SATIN)
    m.add(cr)
    rope = geo.tube((cx, cy, 1.12), (cx, cy, 0.85), 0.015, 0.015, 4)
    rope.paint('rope', r, 0.03, MATTE)
    m.add(rope)
    bk = geo.prism(8, 0.1, 0.12, 0.18).at(cx, cy, 0.68)
    bk.paint('wood_light', r, 0.05, MATTE)
    m.add(bk)
    prof = [(-0.85, 1.7), (0.0, 2.25), (0.85, 1.7), (0.75, 1.7), (0.0, 2.12), (-0.75, 1.7)]
    roof = geo.extrude_profile([(cx + x, z) for x, z in prof], 1.1).at(0, cy, 0)
    roof.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_terracotta_light' if f.normal.z > 0.5 and f.normal.x > 0 else 'roof_terracotta')
    m.add(roof)
    return [m]


def scarecrow():
    r = random.Random(5300)
    m = Model('scarecrow', 5300)
    cx, cy = 0.5, -0.5
    p = geo.box(0.08, 0.08, 1.35).at(cx, cy, 0)
    p.paint('wood_dark', r, 0.05, MATTE)
    m.add(p)
    arm = geo.box(0.95, 0.07, 0.07).at(cx, cy, 0.98)
    arm.paint('wood_dark', r, 0.05, MATTE)
    m.add(arm)
    sh = geo.box(0.42, 0.24, 0.5, bevel=0.05).at(cx, cy, 0.6)
    sh.paint(None, r, 0.06, MATTE, by=lambda f: 'door_blue' if f.normal.z < 0.8 else 'denim')
    m.add(sh)
    for sx in (-1, 1):
        sl = geo.box(0.42, 0.2, 0.2, bevel=0.04).at(cx + sx * 0.3, cy, 0.9)
        sl.paint('shirt', r, 0.06, MATTE)
        m.add(sl)
        for k in range(3):
            st = geo.box(0.12, 0.02, 0.02).at(cx + sx * 0.55, cy + (k - 1) * 0.04, 0.96 - k * 0.04, rz=(k - 1) * 25)
            st.paint('straw_light', r, 0.04, MATTE)
            m.add(st)
    hd = geo.blob(0.17, 1, (1, 1, 1.05), r, 0.01).at(cx, cy, 1.3)
    hd.paint('canvas', r, 0.04, MATTE)
    m.add(hd)
    for sx in (-0.06, 0.06):
        e = geo.box(0.04, 0.02, 0.04).at(cx + sx, cy - 0.16, 1.32)
        e.paint('eye', r, 0.02, MATTE)
        m.add(e)
    br = geo.prism(10, 0.34, 0.34, 0.04).at(cx, cy, 1.42)
    br.paint('hat_straw', r, 0.05, MATTE)
    m.add(br)
    cr = geo.prism(8, 0.17, 0.14, 0.18).at(cx, cy, 1.44)
    cr.paint('hat_straw', r, 0.05, MATTE)
    m.add(cr)
    bd = geo.prism(8, 0.175, 0.175, 0.05).at(cx, cy, 1.46)
    bd.paint('shirt', r, 0.04, MATTE)
    m.add(bd)
    return [m]


def tent():
    r = random.Random(5400)
    m = Model('tent', 5400)
    cx, cy = 1.5, -1.5
    # an A-frame canvas tent, ridge along Y, opening at the front (-Y)
    for side in (-1, 1):
        for k in range(6):  # alternating canvas stripes
            y0 = cy - 1.1 + k * 2.2 / 6
            panel = geo.box(1.45, 2.2 / 6, 0.05, center_z=True)
            panel.at(cx + side * 0.6, y0 + 2.2 / 12, 0.75, ry=side * 52)
            panel.paint('canvas_stripe' if k % 2 else 'canvas', r, 0.04, MATTE)
            m.add(panel)
    back = geo.extrude_profile([(cx - 1.08, 0.02), (cx + 1.08, 0.02), (cx, 1.4)], 0.05).at(0, cy + 1.08, 0)
    back.paint('canvas', r, 0.04, MATTE)
    m.add(back)
    door = geo.extrude_profile([(cx - 0.4, 0.0), (cx + 0.4, 0.0), (cx, 1.0)], 0.04).at(0, cy - 1.05, 0)
    door.paint('soil_dark', r, 0.03, MATTE)
    m.add(door)
    for sx in (-1, 1):  # tied-back flaps
        fl = geo.extrude_profile([(cx + sx * 0.1, 1.15), (cx + sx * 0.75, 0.1), (cx + sx * 1.0, 0.0)], 0.06).at(0, cy - 1.13, 0)
        fl.paint('canvas', r, 0.04, MATTE)
        m.add(fl)
    pole = geo.tube((cx, cy - 1.2, 0), (cx, cy - 1.2, 1.75), 0.035, 0.03, 5)
    pole.paint('wood', r, 0.04, MATTE)
    m.add(pole)
    flag = geo.prism(3, 0.18, 0.18, 0.02)
    flag.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    flag.at(cx + 0.14, cy - 1.2, 1.62)
    flag.paint('petal_yellow', r, 0.03, SATIN)
    m.add(flag)
    for (x0, y0, x1, y1) in ((cx - 0.9, cy - 1.0, cx - 1.35, cy - 1.45), (cx + 0.9, cy - 1.0, cx + 1.35, cy - 1.45)):
        g = geo.tube((x0, y0, 0.2), (x1, y1, 0.0), 0.01, 0.01, 3)
        g.paint('rope', r, 0.03, MATTE)
        m.add(g)
    return [m]


# ---------------------------------------------------------------------------- silo and windmill

def silo():
    r = random.Random(5500)
    m = Model('silo', 5500)
    cx, cy = 1.5, -1.5
    H = 3.9
    base = geo.prism(14, 1.2, 1.2, 0.25, bevel=0.03).at(cx, cy, 0)
    base.paint('concrete', r, 0.04, MATTE)
    m.add(base)
    body = geo.prism(14, 1.0, 1.0, H, rot=0).at(cx, cy, 0.25)
    body.paint(None, r, 0.03, MATTE, by=lambda f: 'barn_red' if f.normal.dot(Vector((-0.6, -0.7, 0))) > -0.1 else 'barn_red_dark')
    m.add(body)
    for k in range(5):  # steel hoops
        hp = geo.prism(14, 1.03, 1.03, 0.07).at(cx, cy, 0.7 + k * 0.75)
        hp.paint('paint_white', r, 0.03, SATIN)
        m.add(hp)
    dome = geo.blob(1.02, 2, (1, 1, 0.6)).at(cx, cy, 0.25 + H)
    for v in dome.bm.verts:
        if v.co.z < 0.25 + H:
            v.co.z = 0.25 + H
    dome.paint(None, r, 0.03, SATIN, by=lambda f: 'silo_metal' if f.normal.z > 0.6 else 'silo_metal_dark')
    m.add(dome)
    cap = geo.prism(8, 0.15, 0.1, 0.18).at(cx, cy, 0.25 + H + 0.6)
    cap.paint('silo_metal_dark', r, 0.03, SATIN)
    m.add(cap)
    # ladder up the front
    a = math.radians(-60)
    lx, ly = cx + math.cos(a) * 1.04, cy + math.sin(a) * 1.04
    for sx in (-0.13, 0.13):
        rail = geo.box(0.04, 0.04, H).at(lx + sx * math.sin(-a) * 1, ly + sx * math.cos(a) * 0 + sx * 0.5, 0.25)
        rail.paint('metal_dark', r, 0.03, SATIN)
        m.add(rail)
    for k in range(int(H / 0.25)):
        rung = geo.box(0.3, 0.03, 0.03).at(lx, ly, 0.4 + k * 0.25, rz=math.degrees(a) + 90)
        rung.paint('metal_dark', r, 0.03, SATIN)
        m.add(rung)
    door = face_box('front', cy - 0.98, cx - 0.4, 0.25, 0.5, 0.8, 0.08)
    door.paint('wood_dark', r, 0.04, MATTE)
    m.add(door)
    return [m]


WIND_FRAMES = 4


def windmill(frame=0):
    r = random.Random(5600)
    m = Model('windmill', 5600)
    cx, cy = 2.5, -2.5
    H = 5.2
    base = geo.prism(10, 1.75, 1.75, 0.22, bevel=0.04).at(cx, cy, 0)
    base.paint('stone', r, 0.05, MATTE)
    m.add(base)
    tw = geo.prism(10, 1.5, 0.95, H, rot=0).at(cx, cy, 0.22)
    tw.paint(None, r, 0.03, MATTE, by=lambda f: 'paint_white' if f.normal.dot(Vector((-0.6, -0.7, 0.2))) > -0.2 else 'paint_white_dark')
    m.add(tw)
    for k in range(3):
        z = 1.4 + k * 1.3
        band = geo.prism(10, 1.5 - (z / H) * 0.55 + 0.04, 1.5 - ((z + 0.08) / H) * 0.55 + 0.04, 0.08).at(cx, cy, z)
        band.paint('wood', r, 0.04, MATTE)
        m.add(band)
    # door and windows on the front
    for (zz, ww, hh, col) in ((0.25, 0.6, 1.05, 'wood_dark'), (2.2, 0.35, 0.5, 'window_dark'), (3.7, 0.3, 0.45, 'window_dark')):
        rad = 1.5 - ((zz + hh / 2) / H) * 0.55
        a = math.radians(-50)
        d = geo.box(ww, 0.1, hh, bevel=0.02).at(cx + math.cos(a) * rad, cy + math.sin(a) * rad, zz, rz=math.degrees(a) + 90)
        d.paint(col, r, 0.04, MATTE)
        m.add(d)
    cap = geo.blob(1.08, 1, (1, 1, 0.75)).at(cx, cy, 0.22 + H)
    for v in cap.bm.verts:
        if v.co.z < 0.22 + H:
            v.co.z = 0.22 + H
    cap.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_brown' if f.normal.z > 0.3 else 'roof_brown_dark')
    m.add(cap)
    # sails on the -Y face, turning one eighth of a quarter per frame
    hub = Vector((cx - 0.15, cy - 1.15, H - 0.15))
    ax = geo.tube((cx - 0.05, cy - 0.6, H - 0.12), hub, 0.1, 0.1, 8)
    ax.paint('wood_dark', r, 0.04, MATTE)
    m.add(ax)
    hb = geo.blob(0.17, 1).at(hub.x, hub.y, hub.z)
    hb.paint('wood_dark', r, 0.04, MATTE)
    m.add(hb)
    spin = frame * (90 / WIND_FRAMES)
    for k in range(4):
        ang = math.radians(spin + k * 90 + 20)
        parts = []
        arm = geo.box(0.09, 0.07, 2.25).at(0, 0, 0.12)
        parts.append((arm, 'wood_dark'))
        sail = geo.box(0.5, 0.04, 1.8).at(0.3, 0.0, 0.45)
        parts.append((sail, 'canvas'))
        for q in range(5):
            slat = geo.box(0.56, 0.06, 0.04).at(0.3, -0.02, 0.5 + q * 0.4)
            parts.append((slat, 'wood'))
        for part, col in parts:
            part.transform(Matrix.Translation(hub) @ Matrix.Rotation(ang, 4, 'Y'))
            part.paint(col, r, 0.04, MATTE)
            m.add(part)
    return [m]


# ---------------------------------------------------------------------------- vehicles

def wheel(m, r, x, y, z, rad, width, hub_col):
    """A chunky tyre with tread blocks, axis along Y."""
    t = geo.prism(14, rad, rad, width, bevel=0.03)
    t.transform(Matrix.Translation((0, 0, -width / 2)))
    t.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    t.at(x, y, z)
    t.paint(None, r, 0.05, MATTE, by=lambda f: 'tyre' if abs(f.normal.y) < 0.9 else 'tyre_light')
    m.add(t)
    for k in range(14):  # tread lugs
        a = k / 14 * 2 * math.pi
        lug = geo.box(0.06, width * 0.9, 0.08, center_z=True).at(x + math.cos(a) * rad, y, z + math.sin(a) * rad, ry=-math.degrees(a) + 90)
        lug.paint('tyre', r, 0.05, MATTE)
        m.add(lug)
    for sgn in (-1, 1):
        hub = geo.prism(10, rad * 0.55, rad * 0.45, 0.06)
        hub.transform(Matrix.Rotation(math.radians(-90 * sgn), 4, 'X'))
        hub.at(x, y + sgn * width / 2, z)
        hub.paint(hub_col, r, 0.04, SATIN)
        m.add(hub)


def tractor_body(m, r, col, dark, X0=0.35, y=-1.0, hub='machine_yellow'):
    """A classic small tractor, nose toward +X. Returns the rear hitch point."""
    # big rear wheels, small front wheels
    for sy in (-0.62, 0.62):
        wheel(m, r, X0 + 0.55, y + sy, 0.55, 0.55, 0.36, hub)
        wheel(m, r, X0 + 2.0, y + sy * 0.85, 0.32, 0.32, 0.24, hub)
    ch = geo.box(1.9, 0.5, 0.32, bevel=0.04).at(X0 + 1.25, y, 0.4)
    ch.paint(dark, r, 0.05, SATIN)
    m.add(ch)
    hood = geo.box(1.2, 0.62, 0.55, bevel=0.07).at(X0 + 1.65, y, 0.68)
    hood.paint(None, r, 0.05, SATIN, by=lambda f: col if f.normal.z < 0.6 else mix(col, '#ffffff', 0.1))
    m.add(hood)
    gr = geo.box(0.06, 0.5, 0.42, bevel=0.01).at(X0 + 2.26, y, 0.72)
    gr.paint('metal_dark', r, 0.03, SATIN)
    m.add(gr)
    for k in range(4):
        sl = geo.box(0.07, 0.46, 0.03).at(X0 + 2.27, y, 0.78 + k * 0.09)
        sl.paint('metal', r, 0.03, SATIN)
        m.add(sl)
    for sy in (-0.18, 0.18):  # headlights
        hl = geo.blob(0.06, 0).at(X0 + 2.28, y + sy, 1.12)
        hl.paint('window_glow', r, 0.02, SATIN)
        m.add(hl)
    ex = geo.tube((X0 + 1.85, y - 0.15, 1.2), (X0 + 1.85, y - 0.15, 1.75), 0.04, 0.04, 6)
    ex.paint('metal_dark', r, 0.03, SATIN)
    m.add(ex)
    # fenders over the rear wheels and the seat
    for sy in (-0.62, 0.62):
        fd = geo.box(0.95, 0.4, 0.08, bevel=0.03).at(X0 + 0.55, y + sy, 1.14)
        fd.paint(col, r, 0.05, SATIN)
        m.add(fd)
    seat = geo.box(0.42, 0.45, 0.12, bevel=0.04).at(X0 + 0.5, y, 1.0)
    seat.paint('tyre_light', r, 0.04, MATTE)
    m.add(seat)
    back = geo.box(0.1, 0.45, 0.35, bevel=0.03).at(X0 + 0.3, y, 1.1)
    back.paint('tyre_light', r, 0.04, MATTE)
    m.add(back)
    sw = geo.prism(10, 0.17, 0.17, 0.04).at(X0 + 0.95, y, 1.32, ry=-35)
    sw.paint('tyre', r, 0.03, SATIN)
    m.add(sw)
    col_ = geo.tube((X0 + 1.05, y, 1.05), (X0 + 0.95, y, 1.32), 0.03, 0.03, 4)
    col_.paint('tyre', r, 0.03, SATIN)
    m.add(col_)
    # a sun canopy on a roll frame
    for sy in (-0.42, 0.42):
        rb = geo.tube((X0 + 0.25, y + sy, 1.1), (X0 + 0.25, y + sy, 2.1), 0.035, 0.035, 5)
        rb.paint('metal_dark', r, 0.03, SATIN)
        m.add(rb)
    can = geo.box(0.85, 1.05, 0.06, bevel=0.02).at(X0 + 0.55, y, 2.1)
    can.paint(None, r, 0.04, SATIN, by=lambda f: col if f.normal.z > 0.5 else dark)
    m.add(can)
    return Vector((X0 - 0.05, y, 0.4))


def tractor():
    r = random.Random(5700)
    m = Model('tractor', 5700)
    tractor_body(m, r, 'tractor_red', 'tractor_red_dark', X0=0.45)
    # a little plough behind
    for k in range(3):
        sh = geo.prism(4, 0.12, 0.02, 0.3, rot=45).at(0.25, -1.4 + k * 0.4, 0.05, ry=40)
        sh.paint('metal', r, 0.04, SATIN)
        m.add(sh)
    bar = geo.box(0.1, 1.2, 0.08).at(0.32, -1.0, 0.32)
    bar.paint('tractor_red_dark', r, 0.04, SATIN)
    m.add(bar)
    return [m]


def seeder():
    r = random.Random(5800)
    m = Model('seeder', 5800)
    tractor_body(m, r, 'tractor_green', 'tractor_green_dark', X0=0.75, hub='machine_yellow')
    # seed hopper and drill wheels behind
    hp = geo.prism(4, 0.45, 0.62, 0.5, rot=45).at(0.32, -1.0, 0.5)
    hp.scale(1, 1.6, 1)
    hp.transform(Matrix.Translation((0, 0, 0)))
    hp.paint('machine_yellow', r, 0.05, SATIN)
    m.add(hp)
    lid = geo.box(0.62, 1.55, 0.06, bevel=0.02).at(0.32, -1.0, 1.0)
    lid.paint('machine_yellow_dark', r, 0.04, SATIN)
    m.add(lid)
    for k in range(5):
        tube = geo.tube((0.32, -1.6 + k * 0.3, 0.5), (0.22, -1.6 + k * 0.3, 0.05), 0.03, 0.025, 4)
        tube.paint('metal_dark', r, 0.03, SATIN)
        m.add(tube)
    for sy in (-0.85, 0.85):
        wheel(m, r, 0.32, -1.0 + sy, 0.2, 0.2, 0.12, 'metal')
    return [m]


def harvester():
    r = random.Random(5900)
    m = Model('harvester', 5900)
    tractor_body(m, r, 'machine_yellow', 'machine_yellow_dark', X0=0.2, hub='tractor_red')
    # a reel header out front
    hd = geo.box(0.45, 1.85, 0.25, bevel=0.03).at(2.7, -1.0, 0.12)
    hd.paint('tractor_red', r, 0.05, SATIN)
    m.add(hd)
    for k in range(9):
        tine = geo.box(0.32, 0.04, 0.03).at(2.95, -1.85 + k * 0.21, 0.15)
        tine.paint('metal', r, 0.03, SATIN)
        m.add(tine)
    reel_c = Vector((2.75, -1.0, 0.62))
    ax = geo.tube(reel_c + Vector((0, -0.95, 0)), reel_c + Vector((0, 0.95, 0)), 0.04, 0.04, 6)
    ax.paint('metal_dark', r, 0.03, SATIN)
    m.add(ax)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        bat = geo.box(0.05, 1.85, 0.05).at(reel_c.x + math.cos(a) * 0.28, reel_c.y, reel_c.z + math.sin(a) * 0.28 - 0.025)
        bat.paint('tractor_red', r, 0.04, SATIN)
        m.add(bat)
    for sy in (-0.95, 0.95):
        arm = geo.tube((2.2, -1.0 + sy * 0.6, 0.9), (reel_c.x, reel_c.y + sy, reel_c.z), 0.04, 0.04, 5)
        arm.paint('machine_yellow_dark', r, 0.03, SATIN)
        m.add(arm)
    return [m]


def combine():
    r = random.Random(6000)
    m = Model('combine', 6000)
    y = -1.5
    for sy in (-0.82, 0.82):
        wheel(m, r, 2.35, y + sy, 0.62, 0.62, 0.42, 'machine_yellow')
        wheel(m, r, 0.75, y + sy * 0.9, 0.38, 0.38, 0.3, 'machine_yellow')
    body = geo.box(2.4, 1.3, 1.1, bevel=0.08).at(1.5, y, 0.55)
    body.paint(None, r, 0.05, SATIN, by=lambda f: 'tractor_green' if f.normal.z < 0.6 else mix('tractor_green', '#ffffff', 0.1))
    m.add(body)
    stripe = geo.box(2.42, 1.32, 0.1).at(1.5, y, 0.85)
    stripe.paint('machine_yellow', r, 0.04, SATIN)
    m.add(stripe)
    tank = geo.box(1.2, 1.1, 0.55, bevel=0.06).at(1.05, y, 1.65)
    tank.paint('tractor_green_dark', r, 0.05, SATIN)
    m.add(tank)
    grain = geo.blob(0.5, 1, (1.1, 0.95, 0.3), r, 0.02).at(1.05, y, 2.2)
    grain.paint('wheat', r, 0.06, SATIN)
    m.add(grain)
    # cab with glass
    cab = geo.box(0.85, 0.95, 0.85, bevel=0.05).at(2.25, y, 1.65)
    cab.paint(None, r, 0.03, GLASS, by=lambda f: 'window' if f.normal.z < 0.5 else 'tractor_green')
    m.add(cab)
    for (dx, dy) in ((-0.42, -0.47), (0.42, -0.47), (0.42, 0.47), (-0.42, 0.47)):
        p = geo.box(0.07, 0.07, 0.85).at(2.25 + dx, y + dy, 1.65)
        p.paint('tractor_green_dark', r, 0.03, SATIN)
        m.add(p)
    roof = geo.box(1.0, 1.1, 0.1, bevel=0.03).at(2.25, y, 2.5)
    roof.paint('paint_white', r, 0.03, SATIN)
    m.add(roof)
    # unloading auger folded along the side
    au = geo.tube((0.6, y + 0.6, 2.0), (2.3, y + 0.72, 2.1), 0.1, 0.1, 8)
    au.paint('tractor_green_dark', r, 0.04, SATIN)
    m.add(au)
    ex = geo.tube((0.9, y - 0.3, 1.6), (0.9, y - 0.3, 2.45), 0.05, 0.05, 6)
    ex.paint('metal_dark', r, 0.03, SATIN)
    m.add(ex)
    # wide header out front with a reel
    hd = geo.box(0.6, 2.85, 0.3, bevel=0.04).at(3.45, y, 0.15)
    hd.paint('machine_yellow', r, 0.05, SATIN)
    m.add(hd)
    feeder = geo.box(0.6, 0.6, 0.45, bevel=0.04).at(2.95, y, 0.45)
    feeder.paint('tractor_green_dark', r, 0.04, SATIN)
    m.add(feeder)
    for k in range(13):
        tine = geo.box(0.35, 0.04, 0.03).at(3.72, y - 1.35 + k * 0.225, 0.18)
        tine.paint('metal', r, 0.03, SATIN)
        m.add(tine)
    reel_c = Vector((3.5, y, 0.78))
    ax = geo.tube(reel_c + Vector((0, -1.4, 0)), reel_c + Vector((0, 1.4, 0)), 0.045, 0.045, 6)
    ax.paint('metal_dark', r, 0.03, SATIN)
    m.add(ax)
    for k in range(6):
        a = k / 6 * 2 * math.pi
        bat = geo.box(0.05, 2.75, 0.05).at(reel_c.x + math.cos(a) * 0.3, reel_c.y, reel_c.z + math.sin(a) * 0.3 - 0.025)
        bat.paint('tractor_red', r, 0.04, SATIN)
        m.add(bat)
    return [m]


ASSETS = [
    {'key': 'decor.pond', 'cat': 'decor', 'fp': (4, 4), 'pivot': 'front', 'layer': 'upright', 'build': pond, 'r1': True, 'shadow': False},
    {'key': 'decor.well', 'cat': 'decor', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': well, 'r1': True},
    {'key': 'decor.scarecrow', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': scarecrow, 'r1': True},
    {'key': 'decor.tent', 'cat': 'decor', 'fp': (3, 3), 'pivot': 'front', 'layer': 'upright', 'build': tent, 'r1': True},
    {'key': 'decor.silo', 'cat': 'decor', 'fp': (3, 3), 'pivot': 'front', 'layer': 'upright', 'build': silo, 'r1': True},
    {'key': 'decor.windmill', 'cat': 'decor', 'fp': (5, 5), 'pivot': 'front', 'layer': 'upright', 'build': windmill, 'r1': True,
     'anim': {'frames': WIND_FRAMES, 'seq': list(range(WIND_FRAMES)), 'fps': 3}},
    {'key': 'vehicle.tractor', 'cat': 'vehicles', 'fp': (3, 2), 'pivot': 'front', 'layer': 'upright', 'build': tractor, 'r1': True},
    {'key': 'vehicle.seeder', 'cat': 'vehicles', 'fp': (3, 2), 'pivot': 'front', 'layer': 'upright', 'build': seeder, 'r1': True},
    {'key': 'vehicle.harvester', 'cat': 'vehicles', 'fp': (3, 2), 'pivot': 'front', 'layer': 'upright', 'build': harvester, 'r1': True},
    {'key': 'vehicle.combine', 'cat': 'vehicles', 'fp': (4, 3), 'pivot': 'front', 'layer': 'upright', 'build': combine, 'r1': True},
]
