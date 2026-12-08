"""Item icons in the low-poly style: building materials, crafted goods and the collectibles.
Each is a small still-life centred on the origin, rendered like the crop icons."""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .crops2 import produce
from .geo import FOLIAGE, GLASS, MATTE, SATIN, Model
from .palette import mix


def _lit(base, light, k=0.5):
    return lambda f: light if f.normal.z > k else base


def _jar(m, r, x, y, rad, h, body, lid=None, mat=GLASS):
    j = geo.prism(10, rad, rad, h, bevel=0.03).at(x, y, 0)
    for v in j.bm.verts:
        if v.co.z > h * 0.8:
            v.co.x = x + (v.co.x - x) * 0.82
            v.co.y = y + (v.co.y - y) * 0.82
    j.paint(None, r, 0.04, mat, by=_lit(body, mix(body, '#ffffff', 0.25), 0.7))
    m.add(j)
    if lid:
        lc = geo.prism(10, rad * 0.86, rad * 0.86, 0.1, bevel=0.02).at(x, y, h)
        lc.paint(lid, r, 0.04, SATIN)
        m.add(lc)


def _handle(m, r, c, rad, col, axis='Y', start=0, sweep=180, thick=0.03):
    prev = None
    for k in range(9):
        a = math.radians(start + sweep * k / 8)
        if axis == 'Y':
            p = (c[0] + math.cos(a) * rad, c[1], c[2] + math.sin(a) * rad)
        else:
            p = (c[0], c[1] + math.cos(a) * rad, c[2] + math.sin(a) * rad)
        if prev:
            t = geo.tube(prev, p, thick, thick, 5)
            t.paint(col, r, 0.03, SATIN)
            m.add(t)
        prev = p


# ---------------------------------------------------------------------------- materials

def board():
    r, m = random.Random(7000), Model('board', 7000)
    for k in range(3):
        b = geo.box(1.3, 0.3, 0.12, bevel=0.02).at(0, -0.2 + k * 0.2 - (k == 2) * 0.2, k * 0.12, rz=(k - 1) * 8)
        b.paint(None, r, 0.05, MATTE, by=_lit('wood', 'wood_light'))
        m.add(b)
        for q in range(3):
            g = geo.box(0.4, 0.015, 0.01).at(r.uniform(-0.4, 0.4), -0.2 + k * 0.2 - (k == 2) * 0.2 - 0.02, k * 0.12 + 0.125, rz=(k - 1) * 8)
            g.paint('wood_dark', r, 0.03, MATTE)
            m.add(g)
    return [m]


def brick():
    r, m = random.Random(7100), Model('brick', 7100)
    for k, (x, y, z) in enumerate(((-0.27, 0, 0), (0.27, 0, 0), (0, -0.05, 0.25))):
        b = geo.box(0.5, 0.26, 0.24, bevel=0.03).at(x, y, z)
        b.jitter(0.01, r)
        b.paint(None, r, 0.06, MATTE, by=_lit('brick', mix('brick', '#ffffff', 0.15)))
        m.add(b)
    return [m]


def nail():
    r, m = random.Random(7200), Model('nail', 7200)
    for k in range(4):
        y0, z0 = -0.3 + k * 0.2, 0.05 + (0.08 if k == 1 else 0)
        sh = geo.tube((-0.35, y0, z0), (0.4, y0 + 0.05, z0), 0.045, 0.012, 6)
        sh.paint('metal', r, 0.04, SATIN)
        m.add(sh)
        hd = geo.prism(8, 0.09, 0.09, 0.04)
        hd.transform(Matrix.Rotation(math.radians(90), 4, 'Y'))
        hd.at(-0.37, y0, z0)
        hd.paint('metal_dark', r, 0.04, SATIN)
        m.add(hd)
    return [m]


# ---------------------------------------------------------------------------- goods

def bread():
    r, m = random.Random(7300), Model('bread', 7300)
    b = geo.blob(0.42, 2, (1.4, 0.85, 0.6), r, 0.01).at(0, 0, 0.18)
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    b.paint(None, r, 0.05, SATIN, by=_lit('bread', 'bread_light', 0.4))
    m.add(b)
    for k in range(3):
        c = geo.box(0.06, 0.45, 0.05, center_z=True).at(-0.3 + k * 0.3, 0, 0.42, rz=30)
        c.paint('wheat_light', r, 0.03, MATTE)
        m.add(c)
    return [m]


def pumpkin_pie():
    r, m = random.Random(7400), Model('pie', 7400)
    tin = geo.prism(14, 0.55, 0.65, 0.18, bevel=0.02).at(0, 0, 0)
    tin.paint('metal', r, 0.04, SATIN)
    m.add(tin)
    crust = geo.prism(14, 0.62, 0.62, 0.08, bevel=0.03).at(0, 0, 0.16)
    crust.paint('bread_light', r, 0.05, MATTE)
    m.add(crust)
    fill = geo.prism(14, 0.52, 0.52, 0.06).at(0, 0, 0.18)
    fill.paint('pumpkin_dark', r, 0.04, SATIN)
    m.add(fill)
    for k in range(14):
        a = k / 14 * 2 * math.pi
        cr = geo.blob(0.07, 0, (1, 1, 0.7)).at(math.cos(a) * 0.58, math.sin(a) * 0.58, 0.24)
        cr.paint('bread', r, 0.04, MATTE)
        m.add(cr)
    wc = geo.blob(0.12, 1, (1, 1, 0.7)).at(0.05, -0.05, 0.27)
    wc.paint('cotton', r, 0.03, SATIN)
    m.add(wc)
    return [m]


def _bottle(m, r, x, y, h, liquid, label):
    b = geo.prism(8, 0.18, 0.18, h, bevel=0.02).at(x, y, 0)
    b.paint(None, r, 0.04, GLASS, by=_lit(liquid, mix(liquid, '#ffffff', 0.3), 0.7))
    m.add(b)
    nk = geo.prism(8, 0.17, 0.07, 0.22).at(x, y, h)
    nk.paint(liquid, r, 0.04, GLASS)
    m.add(nk)
    ck = geo.prism(8, 0.075, 0.075, 0.1).at(x, y, h + 0.2)
    ck.paint('wood_light', r, 0.04, MATTE)
    m.add(ck)
    lb = geo.prism(8, 0.185, 0.185, h * 0.35).at(x, y, h * 0.25)
    lb.paint(label, r, 0.03, MATTE)
    m.add(lb)


def berry_juice():
    r, m = random.Random(7500), Model('berry_juice', 7500)
    _bottle(m, r, 0.05, 0.05, 0.7, 'raspberry', 'paint_white')
    for (x, y) in ((-0.35, -0.2), (-0.2, -0.4)):
        produce(m, r, 'blueberry', x, y, 0.0, 1.4)
    produce(m, r, 'raspberry', 0.35, -0.3, 0.0, 1.5)
    return [m]


def fruit_drink():
    r, m = random.Random(7600), Model('fruit_drink', 7600)
    g = geo.prism(10, 0.24, 0.3, 0.7, bevel=0.02).at(0, 0, 0)
    g.paint(None, r, 0.04, GLASS, by=_lit('orange', 'orange_light', 0.7))
    m.add(g)
    s = geo.tube((0.08, 0.0, 0.4), (0.22, 0.05, 1.0), 0.03, 0.03, 5)
    s.paint('canvas_stripe', r, 0.03, SATIN)
    m.add(s)
    sl = geo.prism(12, 0.17, 0.17, 0.05)
    sl.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    sl.at(-0.25, -0.02, 0.7)
    sl.paint(None, r, 0.03, SATIN, by=lambda f: 'lemon_light' if abs(f.normal.y) > 0.5 else 'lemon')
    m.add(sl)
    o = geo.blob(0.16, 1).at(0.38, -0.32, 0.15)
    o.paint('orange', r, 0.04, SATIN)
    m.add(o)
    return [m]


# ---------------------------------------------------------------------------- collectibles

def butter_churn():
    r, m = random.Random(7700), Model('churn', 7700)
    b = geo.prism(10, 0.36, 0.28, 0.85, bevel=0.02).at(0, 0, 0)
    b.paint(None, r, 0.05, MATTE, by=_lit('wood', 'wood_light', 0.9))
    m.add(b)
    for z in (0.15, 0.65):
        h = geo.prism(10, 0.37 - z * 0.08, 0.36 - z * 0.08, 0.05).at(0, 0, z)
        h.paint('metal_dark', r, 0.03, SATIN)
        m.add(h)
    lid = geo.prism(10, 0.3, 0.3, 0.06).at(0, 0, 0.85)
    lid.paint('wood_dark', r, 0.04, MATTE)
    m.add(lid)
    d = geo.tube((0, 0, 0.85), (0.02, 0, 1.35), 0.035, 0.035, 5)
    d.paint('wood_light', r, 0.04, MATTE)
    m.add(d)
    k = geo.blob(0.06, 0).at(0.02, 0, 1.37)
    k.paint('wood_dark', r, 0.04, MATTE)
    m.add(k)
    return [m]


def cowbell():
    r, m = random.Random(7800), Model('cowbell', 7800)
    b = geo.prism(6, 0.4, 0.22, 0.65, bevel=0.03).at(0, 0, 0)
    b.paint(None, r, 0.05, SATIN, by=_lit('gold', 'petal_yellow', 0.6))
    m.add(b)
    cl = geo.blob(0.09, 0).at(0, -0.05, 0.04)
    cl.paint('metal_dark', r, 0.03, SATIN)
    m.add(cl)
    _handle(m, r, (0, 0, 0.68), 0.14, 'metal_dark', 'Y', 0, 180, 0.03)
    st = geo.box(0.9, 0.12, 0.04).at(0, 0.02, 0.88, rz=10)
    st.paint('canvas_stripe', r, 0.04, MATTE)
    m.add(st)
    return [m]


def egg_basket():
    r, m = random.Random(7900), Model('egg_basket', 7900)
    b = geo.prism(10, 0.35, 0.48, 0.38, bevel=0.03).at(0, 0, 0)
    b.paint(None, r, 0.08, MATTE, by=lambda f: 'straw' if f.normal.z < 0.9 else 'straw_dark')
    m.add(b)
    for z in (0.1, 0.22):
        w = geo.prism(10, 0.4 + z * 0.35, 0.41 + z * 0.35, 0.04).at(0, 0, z)
        w.paint('straw_dark', r, 0.05, MATTE)
        m.add(w)
    for k, (x, y) in enumerate(((-0.15, 0.08), (0.15, 0.1), (0.0, -0.12), (0.2, -0.15), (-0.22, -0.12))):
        e = geo.blob(0.13, 1, (0.85, 0.85, 1.1)).at(x, y, 0.42)
        e.paint('hen_white' if k % 2 else 'hen_brown', r, 0.03, SATIN)
        m.add(e)
    _handle(m, r, (0, 0, 0.4), 0.45, 'straw_dark', 'Y', 0, 180, 0.04)
    return [m]


def feather():
    r, m = random.Random(8000), Model('feather', 8000)
    q = geo.tube((-0.5, 0.2, 0.05), (0.55, -0.2, 0.35), 0.025, 0.01, 4)
    q.paint('canvas', r, 0.03, SATIN)
    m.add(q)
    for k in range(9):
        t = 0.1 + k / 10
        p = Vector((-0.5, 0.2, 0.05)).lerp(Vector((0.55, -0.2, 0.35)), t)
        for side in (-1, 1):
            v = geo.leaf(0.32 * (1 - abs(t - 0.5)), 0.1, 0.1).at(p.x, p.y, p.z, rz=-20 + side * 70, ry=-15)
            v.paint('duck' if k % 3 else 'hen_brown', r, 0.05, MATTE)
            m.add(v)
    return [m]


def horseshoe():
    r, m = random.Random(8100), Model('horseshoe', 8100)
    for k in range(10):
        a0 = math.radians(-35 + k * 25)
        a1 = math.radians(-35 + (k + 1) * 25)
        p0 = (math.cos(a0) * 0.45, math.sin(a0) * 0.45, 0.05)
        p1 = (math.cos(a1) * 0.45, math.sin(a1) * 0.45, 0.05)
        s = geo.tube(p0, p1, 0.09, 0.09, 6)
        s.paint('gold', r, 0.04, SATIN)
        m.add(s)
        if k % 3 == 1:
            n = geo.blob(0.035, 0).at(p0[0], p0[1], 0.14)
            n.paint('gold_dark', r, 0.03, SATIN)
            m.add(n)
    return [m]


def milk_pail():
    r, m = random.Random(8200), Model('milk_pail', 8200)
    p = geo.prism(12, 0.34, 0.44, 0.65, bevel=0.02).at(0, 0, 0)
    p.paint(None, r, 0.04, SATIN, by=_lit('silo_metal_dark', 'silo_metal', 0.0))
    m.add(p)
    mk = geo.prism(12, 0.41, 0.41, 0.03).at(0, 0, 0.58)
    mk.paint('milk', r, 0.03, SATIN)
    m.add(mk)
    _handle(m, r, (0, 0, 0.65), 0.42, 'metal_dark', 'Y', 0, 180, 0.025)
    return [m]


def gloves():
    r, m = random.Random(8300), Model('gloves', 8300)
    for k, (x, y, rot) in enumerate(((-0.18, 0.1, 15), (0.2, -0.12, -20))):
        palm = geo.box(0.38, 0.5, 0.12, bevel=0.05).at(x, y, 0.06 * k, rz=rot)
        palm.paint('denim' if k else 'door_green', r, 0.05, MATTE)
        m.add(palm)
        for f in range(4):
            fg = geo.box(0.07, 0.24, 0.08, bevel=0.03).at(x - 0.13 + f * 0.09, y - 0.32, 0.06 * k + 0.02, rz=rot)
            fg.paint('denim' if k else 'door_green', r, 0.05, MATTE)
            m.add(fg)
        cuff = geo.box(0.42, 0.14, 0.14, bevel=0.04).at(x, y + 0.3, 0.06 * k, rz=rot)
        cuff.paint('canvas', r, 0.04, MATTE)
        m.add(cuff)
    return [m]


def trowel(gold=False):
    def build():
        r, m = random.Random(8400 + gold), Model('trowel', 8400)
        bl = geo.prism(3, 0.32, 0.32, 0.04, rot=90)
        bl.scale(1.8, 1.0, 1.0)
        bl.at(0.25, 0, 0.05)
        bl.paint('gold' if gold else 'metal', r, 0.04, SATIN)
        m.add(bl)
        sh = geo.tube((-0.1, 0, 0.08), (-0.35, 0, 0.12), 0.04, 0.04, 5)
        sh.paint('metal_dark', r, 0.03, SATIN)
        m.add(sh)
        h = geo.tube((-0.35, 0, 0.12), (-0.8, 0, 0.18), 0.08, 0.07, 8)
        h.paint('gold_dark' if gold else 'wood', r, 0.04, MATTE)
        m.add(h)
        if gold:
            for k in range(3):
                s = geo.prism(4, 0.06, 0.0, 0.12, rot=45).at(0.1 + k * 0.25, -0.3 + k * 0.1, 0.2 + k * 0.08)
                s.paint('petal_yellow', r, 0.02, SATIN)
                m.add(s)
        return [m]
    return build


def rake():
    r, m = random.Random(8500), Model('rake', 8500)
    h = geo.tube((-0.9, 0.3, 0.06), (0.5, -0.1, 0.06), 0.045, 0.045, 6)
    h.paint('wood', r, 0.04, MATTE)
    m.add(h)
    bar = geo.box(0.08, 0.7, 0.07).at(0.55, -0.1, 0.03, rz=-16)
    bar.paint('metal_dark', r, 0.04, SATIN)
    m.add(bar)
    for k in range(7):
        t = geo.box(0.2, 0.035, 0.035).at(0.68, -0.43 + k * 0.11, 0.03, rz=-16)
        t.paint('metal', r, 0.04, SATIN)
        m.add(t)
    return [m]


def seed_packet():
    r, m = random.Random(8600), Model('seed_packet', 8600)
    p = geo.box(0.6, 0.12, 0.8, bevel=0.03).at(0, 0, 0, rx=-12)
    p.paint('paint_white', r, 0.03, MATTE)
    m.add(p)
    lab = geo.box(0.5, 0.02, 0.5).at(0, -0.13, 0.12, rx=-12)
    lab.paint('leaf_light', r, 0.03, MATTE)
    m.add(lab)
    produce(m, r, 'sunflower', 0.0, -0.18, 0.15, 0.55)
    fold = geo.box(0.62, 0.14, 0.12, bevel=0.02).at(0, 0.02, 0.78, rx=-12)
    fold.paint('canvas_stripe', r, 0.03, MATTE)
    m.add(fold)
    return [m]


def watering_can():
    r, m = random.Random(8700), Model('watering_can', 8700)
    b = geo.prism(12, 0.34, 0.3, 0.55, bevel=0.03).at(0, 0, 0)
    b.paint(None, r, 0.04, SATIN, by=_lit('door_green', mix('door_green', '#ffffff', 0.2), 0.6))
    m.add(b)
    sp = geo.tube((0.25, 0, 0.15), (0.75, 0, 0.6), 0.07, 0.04, 6)
    sp.paint('door_green', r, 0.04, SATIN)
    m.add(sp)
    rose = geo.prism(8, 0.06, 0.12, 0.08).at(0.77, 0, 0.6, ry=45)
    rose.paint('metal', r, 0.04, SATIN)
    m.add(rose)
    _handle(m, r, (-0.05, 0, 0.55), 0.25, 'door_green', 'Y', 10, 170, 0.04)
    return [m]


def blossom():
    r, m = random.Random(8800), Model('blossom', 8800)
    for k in range(5):
        a = k * 72
        p = geo.leaf(0.42, 0.34, 0.25).at(0, 0, 0.12, rz=a, ry=-12)
        p.paint(None, r, 0.05, MATTE, by=_lit('blossom', 'blossom_light', 0.6))
        m.add(p)
    c = geo.blob(0.12, 1, (1, 1, 0.6)).at(0, 0, 0.2)
    c.paint('petal_center', r, 0.04, SATIN)
    m.add(c)
    for k in range(6):
        a = k * 60
        st = geo.blob(0.03, 0).at(math.cos(math.radians(a)) * 0.12, math.sin(math.radians(a)) * 0.12, 0.28)
        st.paint('petal_yellow', r, 0.03, SATIN)
        m.add(st)
    return [m]


def cider_jug():
    r, m = random.Random(8900), Model('cider_jug', 8900)
    j = geo.blob(0.4, 2, (1, 1, 0.95)).at(0, 0, 0.38)
    for v in j.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    j.paint(None, r, 0.04, SATIN, by=lambda f: 'bread' if f.normal.z < 0.3 else 'bread_light')
    m.add(j)
    nk = geo.prism(10, 0.14, 0.1, 0.3).at(0, 0, 0.72)
    nk.paint('bread_light', r, 0.04, SATIN)
    m.add(nk)
    ck = geo.prism(8, 0.1, 0.1, 0.1).at(0, 0, 1.0)
    ck.paint('wood_dark', r, 0.04, MATTE)
    m.add(ck)
    _handle(m, r, (0.0, 0.0, 0.72), 0.2, 'bread', 'X', -60, 150, 0.04)
    lab = geo.prism(12, 0.405, 0.405, 0.18).at(0, 0, 0.3)
    lab.paint('apple', r, 0.03, MATTE)
    m.add(lab)
    return [m]


def fruit_crate():
    r, m = random.Random(9000), Model('fruit_crate', 9000)
    for z in (0.0, 0.2):
        for (sx, sy, x, y) in ((0.9, 0.06, 0, -0.33), (0.9, 0.06, 0, 0.33), (0.06, 0.66, -0.45, 0), (0.06, 0.66, 0.45, 0)):
            s = geo.box(sx, sy, 0.14, bevel=0.01).at(x, y, z)
            s.paint('wood_light', r, 0.06, MATTE)
            m.add(s)
    for k, (x, y) in enumerate(((-0.25, -0.12), (0.0, -0.14), (0.25, -0.12), (-0.25, 0.12), (0.0, 0.12), (0.25, 0.12))):
        f = geo.blob(0.14, 1).at(x, y, 0.36)
        f.paint(['apple', 'orange', 'peach', 'apple', 'lemon', 'plum'][k], r, 0.05, SATIN)
        m.add(f)
    return [m]


def honey_jar():
    r, m = random.Random(9100), Model('honey_jar', 9100)
    _jar(m, r, 0, 0, 0.34, 0.6, 'sunflower_dark', lid='canvas_stripe')
    cloth = geo.prism(8, 0.42, 0.36, 0.06).at(0, 0, 0.64)
    cloth.paint('canvas_stripe', r, 0.04, MATTE)
    m.add(cloth)
    lab = geo.prism(10, 0.345, 0.345, 0.2).at(0, 0, 0.18)
    lab.paint('paint_white', r, 0.03, MATTE)
    m.add(lab)
    d = geo.tube((0.4, -0.15, 0.0), (0.55, -0.2, 0.7), 0.025, 0.025, 4)
    d.paint('wood_light', r, 0.04, MATTE)
    m.add(d)
    dh = geo.prism(8, 0.07, 0.07, 0.14).at(0.55, -0.2, 0.62)
    dh.paint('wood_light', r, 0.04, MATTE)
    m.add(dh)
    return [m]


def ladder():
    r, m = random.Random(9200), Model('ladder', 9200)
    for sx in (-0.22, 0.22):
        rail = geo.box(0.07, 0.07, 1.35, bevel=0.01).at(sx, 0, 0, rx=-12)
        rail.paint('wood', r, 0.05, MATTE)
        m.add(rail)
    for k in range(5):
        rung = geo.box(0.44, 0.05, 0.05).at(0, 0.03 + k * 0.05, 0.15 + k * 0.27)
        rung.paint('wood_light', r, 0.05, MATTE)
        m.add(rung)
    return [m]


def shears():
    r, m = random.Random(9300), Model('shears', 9300)
    for side in (-1, 1):
        a = math.radians(side * 14)
        bl = geo.prism(3, 0.08, 0.0, 0.7, rot=90)
        bl.transform(Matrix.Rotation(math.radians(-90), 4, 'Y'))
        bl.at(0.05, 0, 0.06, rz=math.degrees(a))
        bl.paint('metal', r, 0.04, SATIN)
        m.add(bl)
        h = geo.tube((0.05, 0, 0.06), (-0.7 * math.cos(-a * 2), -0.7 * math.sin(-a * 2), 0.06), 0.06, 0.06, 6)
        h.paint('canvas_stripe' if side < 0 else 'tractor_red_dark', r, 0.04, MATTE)
        m.add(h)
    pv = geo.prism(8, 0.06, 0.06, 0.12).at(0.05, 0, 0.0)
    pv.paint('metal_dark', r, 0.03, SATIN)
    m.add(pv)
    return [m]


ICONS = {
    'icon.mat.board': board, 'icon.mat.brick': brick, 'icon.mat.nail': nail,
    'icon.good.bread': bread, 'icon.good.pumpkin_pie': pumpkin_pie, 'icon.good.berry_juice': berry_juice,
    'icon.good.fruit_drink': fruit_drink,
    'icon.col.barnyard.butter_churn': butter_churn, 'icon.col.barnyard.cowbell': cowbell, 'icon.col.barnyard.egg_basket': egg_basket,
    'icon.col.barnyard.feather': feather, 'icon.col.barnyard.horseshoe': horseshoe, 'icon.col.barnyard.milk_pail': milk_pail,
    'icon.col.garden.gloves': gloves, 'icon.col.garden.golden_trowel': trowel(True), 'icon.col.garden.rake': rake,
    'icon.col.garden.seed_packet': seed_packet, 'icon.col.garden.trowel': trowel(False), 'icon.col.garden.watering_can': watering_can,
    'icon.col.orchard.blossom': blossom, 'icon.col.orchard.cider_jug': cider_jug, 'icon.col.orchard.fruit_crate': fruit_crate,
    'icon.col.orchard.honey_jar': honey_jar, 'icon.col.orchard.ladder': ladder, 'icon.col.orchard.shears': shears,
}

ASSETS = [{'key': k, 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon', 'build': fn, 'scale': 2, 'icon_zoom': 2.2}
          for k, fn in ICONS.items()]
