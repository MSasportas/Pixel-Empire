"""Raid defenses (build plan step 3): angry goose, tomato catapult and sprinkler cannon (three looks each for
their upgrade levels, owner 2026-12-11: strength shows in the looks, never in numbers) and the beehive trap.
The bull is a quadruped in animals2.py; the net-gun farmer uses the farmer avatar; the hay bale trap uses the hay roll."""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .geo import MATTE, SATIN, Model

# ---------------------------------------------------------------------------- goose


def goose():
    """A big white farm goose, neck stretched out and wings half open: plainly cross."""
    r = random.Random(8100)
    m = Model('goose', 8100)
    cx, cy = 0.5, -0.5
    body = geo.blob(0.3, 1, (0.85, 1.35, 0.75), r, 0.01).at(cx, cy + 0.1, 0.34)
    body.paint(None, r, 0.05, MATTE, by=lambda f: 'duck' if f.normal.z > -0.3 else 'duck_shade')
    m.add(body)
    tl = geo.prism(4, 0.12, 0.0, 0.22, rot=45)
    tl.transform(Matrix.Rotation(math.radians(-70), 4, 'X'))
    tl.at(cx, cy + 0.46, 0.42)
    tl.paint('goose_grey', r, 0.04, MATTE)
    m.add(tl)
    for sx in (-1, 1):  # wings lifted away from the body
        w = geo.blob(0.2, 0, (0.3, 1.2, 0.55), r, 0.01)
        w.transform(Matrix.Rotation(math.radians(sx * 38), 4, 'Y'))
        w.at(cx + sx * 0.3, cy + 0.12, 0.46)
        w.paint(None, r, 0.04, MATTE, by=lambda f: 'goose_grey' if f.normal.z > 0 else 'goose_dark')
        m.add(w)
    # long neck reaching forward and low, the head out in front
    n0, n1, n2 = Vector((cx, cy - 0.15, 0.42)), Vector((cx, cy - 0.32, 0.66)), Vector((cx, cy - 0.52, 0.62))
    for a, b, r0, r1 in ((n0, n1, 0.11, 0.08), (n1, n2, 0.08, 0.075)):
        nk = geo.tube(a, b, r0, r1, 6)
        nk.paint('duck', r, 0.04, MATTE)
        m.add(nk)
    hd = geo.blob(0.11, 1, (0.9, 1.2, 0.9), r, 0.005).at(n2.x, n2.y - 0.04, n2.z + 0.02)
    hd.paint('duck', r, 0.04, MATTE)
    m.add(hd)
    bill = geo.tube((n2.x, n2.y - 0.12, n2.z), (n2.x, n2.y - 0.3, n2.z - 0.04), 0.05, 0.025, 5)
    bill.paint('duck_bill', r, 0.03, SATIN)
    m.add(bill)
    knob = geo.blob(0.035, 0).at(n2.x, n2.y - 0.13, n2.z + 0.05)
    knob.paint('carrot_dark', r, 0.02, SATIN)
    m.add(knob)
    for sx in (-1, 1):
        ey = geo.blob(0.024, 0).at(n2.x + sx * 0.09, n2.y - 0.06, n2.z + 0.06)
        ey.paint('eye', r, 0.02, SATIN)
        m.add(ey)
        brow = geo.box(0.07, 0.02, 0.02).at(n2.x + sx * 0.085, n2.y - 0.07, n2.z + 0.1, ry=sx * 25)
        brow.paint('goose_dark', r, 0.02, MATTE)
        m.add(brow)
    for sx in (-0.09, 0.09):
        lg = geo.tube((cx + sx, cy + 0.12, 0.2), (cx + sx, cy + 0.08, 0.02), 0.025, 0.022, 4)
        lg.paint('duck_bill', r, 0.03, MATTE)
        m.add(lg)
        foot = geo.prism(3, 0.1, 0.1, 0.02, rot=90).at(cx + sx, cy + 0.02, 0.0)
        foot.paint('duck_bill', r, 0.03, MATTE)
        m.add(foot)
    return [m]


# ---------------------------------------------------------------------------- tomato catapult

def catapult(level):
    """A wooden catapult with a basket of tomatoes. Level 2 gets iron bands, level 3 is painted red with gold trim."""
    def build():
        r = random.Random(8200 + level)
        m = Model(f'catapult_{level}', 8200 + level)
        cx, cy = 1.0, -1.0
        wood = 'barn_red' if level == 3 else 'wood'
        wood_d = 'barn_red_dark' if level == 3 else 'wood_dark'
        trim = 'gold' if level == 3 else 'metal_dark'
        # base frame: two side rails and cross beams
        for sx in (-0.42, 0.42):
            rail = geo.box(0.14, 1.5, 0.14, bevel=0.02).at(cx + sx, cy, 0.22)
            rail.paint(wood, r, 0.05, MATTE)
            m.add(rail)
        for sy in (-0.6, 0.6):
            beam = geo.box(0.98, 0.12, 0.12, bevel=0.02).at(cx, cy + sy, 0.24)
            beam.paint(wood_d, r, 0.05, MATTE)
            m.add(beam)
        # wheels
        for sx in (-0.52, 0.52):
            for sy in (-0.5, 0.5):
                wh = geo.prism(10, 0.24, 0.24, 0.08, bevel=0.015)
                wh.transform(Matrix.Rotation(math.radians(90), 4, 'Y'))
                wh.at(cx + sx + (0.04 if sx > 0 else -0.04), cy + sy, 0.24)
                wh.paint(wood_d, r, 0.04, MATTE)
                m.add(wh)
                hub = geo.prism(6, 0.07, 0.07, 0.1)
                hub.transform(Matrix.Rotation(math.radians(90), 4, 'Y'))
                hub.at(cx + sx + (0.05 if sx > 0 else -0.05), cy + sy, 0.24)
                hub.paint(trim, r, 0.03, SATIN)
                m.add(hub)
        # A-frame uprights and the cross bar the arm rests on
        for sx in (-0.38, 0.38):
            for a, b in (((cx + sx, cy + 0.35, 0.3), (cx + sx, cy - 0.05, 1.05)), ((cx + sx, cy - 0.45, 0.3), (cx + sx, cy - 0.05, 1.05))):
                up = geo.tube(a, b, 0.07, 0.06, 5)
                up.paint(wood, r, 0.05, MATTE)
                m.add(up)
        bar = geo.tube((cx - 0.46, cy - 0.05, 1.05), (cx + 0.46, cy - 0.05, 1.05), 0.07, 0.07, 6)
        bar.paint(wood_d, r, 0.04, MATTE)
        m.add(bar)
        # the arm, cocked back, with the basket of tomatoes at its end
        pivot = Vector((cx, cy + 0.35, 0.42))
        tip = Vector((cx, cy - 0.35, 1.12))
        arm = geo.tube(pivot, tip, 0.07, 0.055, 6)
        arm.paint(wood, r, 0.05, MATTE)
        m.add(arm)
        cup = geo.prism(8, 0.14, 0.24, 0.16, bevel=0.01).at(tip.x, tip.y - 0.06, tip.z - 0.04)
        cup.paint(wood_d, r, 0.05, MATTE)
        m.add(cup)
        for k in range(5 if level < 3 else 7):
            a = k * 2.3
            tx_, ty_, tz_ = tip.x + math.cos(a) * 0.09, tip.y - 0.06 + math.sin(a) * 0.09, tip.z + 0.14 + (k % 2) * 0.05
            t = geo.blob(0.085, 1, (1, 1, 0.85), r, 0.01).at(tx_, ty_, tz_)
            t.paint('tomato', r, 0.05, SATIN)
            m.add(t)
            st = geo.blob(0.025, 0).at(tx_, ty_, tz_ + 0.08)
            st.paint('calyx', r, 0.03, MATTE)
            m.add(st)
        if level >= 2:  # iron bands on the rails and arm
            for sy in (-0.3, 0.3):
                for sx in (-0.42, 0.42):
                    band = geo.box(0.17, 0.05, 0.17).at(cx + sx, cy + sy, 0.205)
                    band.paint(trim, r, 0.03, SATIN)
                    m.add(band)
            mid = pivot + (tip - pivot) * 0.6
            band = geo.prism(6, 0.075, 0.075, 0.05).at(mid.x, mid.y, mid.z)
            band.paint(trim, r, 0.03, SATIN)
            m.add(band)
        # a crate of spare tomatoes beside it
        crate = geo.box(0.34, 0.3, 0.22, bevel=0.02).at(cx + 0.7, cy + 0.55, 0.0)
        crate.paint(wood_d, r, 0.05, MATTE)
        m.add(crate)
        for k in range(4 if level == 1 else 6):
            t = geo.blob(0.07, 1, (1, 1, 0.85), r, 0.01).at(cx + 0.62 + (k % 3) * 0.08, cy + 0.5 + (k // 3) * 0.1, 0.24)
            t.paint('tomato', r, 0.05, SATIN)
            m.add(t)
        if level == 3:  # a pennant on top
            pole = geo.tube((cx + 0.38, cy - 0.05, 1.05), (cx + 0.38, cy - 0.05, 1.6), 0.02, 0.018, 4)
            pole.paint('gold', r, 0.03, SATIN)
            m.add(pole)
            flag = geo.prism(3, 0.18, 0.18, 0.02).at(cx + 0.38, cy - 0.15, 1.48)
            flag.paint('tomato_light', r, 0.03, MATTE)
            m.add(flag)
        return [m]
    return build


# ---------------------------------------------------------------------------- sprinkler cannon

def sprinkler(level):
    """A water cannon: a barrel tank on legs, a hose and a swivelling nozzle. Brass at level 3, bigger tank at level 2+."""
    def build():
        r = random.Random(8300 + level)
        m = Model(f'sprinkler_{level}', 8300 + level)
        cx, cy = 1.0, -1.0
        tank_r = 0.36 if level == 1 else 0.44
        tank_c = 'tank_blue' if level < 3 else 'brass'
        tank_d = 'tank_blue_dark' if level < 3 else 'brass_dark'
        # tank on four little legs, at the back
        tx, ty = cx + 0.22, cy + 0.32
        for sx in (-0.22, 0.22):
            for sy in (-0.22, 0.22):
                lg = geo.tube((tx + sx, ty + sy, 0.0), (tx + sx * 0.8, ty + sy * 0.8, 0.3), 0.035, 0.03, 4)
                lg.paint('metal_dark', r, 0.03, SATIN)
                m.add(lg)
        tank = geo.prism(12, tank_r, tank_r, 0.62 + 0.1 * level, bevel=0.03).at(tx, ty, 0.28)
        tank.paint(None, r, 0.04, SATIN, by=lambda f: tank_c if f.normal.z > -0.2 else tank_d)
        m.add(tank)
        for z in (0.36, 0.78 + 0.1 * level):
            hoop = geo.prism(12, tank_r + 0.02, tank_r + 0.02, 0.04).at(tx, ty, z)
            hoop.paint('metal_dark', r, 0.03, SATIN)
            m.add(hoop)
        cap = geo.prism(8, 0.12, 0.08, 0.08).at(tx, ty, 0.9 + 0.1 * level)
        cap.paint('metal', r, 0.03, SATIN)
        m.add(cap)
        # the turret post and nozzle, pointing forward-left
        px, py = cx - 0.25, cy - 0.25
        post = geo.prism(8, 0.14, 0.1, 0.55, bevel=0.02).at(px, py, 0.0)
        post.paint('metal_dark', r, 0.04, SATIN)
        m.add(post)
        head = geo.blob(0.15, 1, (1, 1, 0.8), r, 0.0).at(px, py, 0.62)
        head.paint('brass' if level == 3 else 'metal', r, 0.03, SATIN)
        m.add(head)
        noz_len = 0.55 + 0.12 * level
        a = math.radians(-115)
        n0 = Vector((px, py, 0.65))
        n1 = n0 + Vector((math.cos(a) * noz_len, math.sin(a) * noz_len, 0.22))
        noz = geo.tube(n0, n1, 0.08 + 0.01 * level, 0.05, 8)
        noz.paint('brass' if level >= 2 else 'metal', r, 0.03, SATIN)
        m.add(noz)
        tipr = geo.prism(8, 0.07, 0.09, 0.08)
        tipr.transform(Matrix.Rotation(math.radians(70), 4, 'X') @ Matrix.Rotation(math.radians(-25), 4, 'Z'))
        tipr.at(n1.x, n1.y, n1.z)
        tipr.paint('brass_dark' if level >= 2 else 'metal_dark', r, 0.03, SATIN)
        m.add(tipr)
        # hose from tank to post, in a few sagging segments
        pts = [Vector((tx - tank_r * 0.8, ty - 0.1, 0.4)), Vector((cx, cy + 0.05, 0.12)), Vector((px + 0.1, py + 0.1, 0.06)), Vector((px, py, 0.3))]
        for p0, p1 in zip(pts, pts[1:]):
            h = geo.tube(p0, p1, 0.045, 0.045, 6)
            h.paint('leaf_dark', r, 0.04, SATIN)
            m.add(h)
        # a puddle on the ground
        pd = geo.prism(10, 0.3, 0.3, 0.01).at(px - 0.25, py - 0.2, 0.0)
        pd.paint('water', r, 0.03, SATIN)
        m.add(pd)
        if level == 3:
            gauge = geo.prism(8, 0.07, 0.07, 0.03)
            gauge.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
            gauge.at(tx, ty - tank_r - 0.01, 0.7)
            gauge.paint('paint_white', r, 0.02, SATIN)
            m.add(gauge)
        return [m]
    return build


# ---------------------------------------------------------------------------- beehive trap

def beehive():
    """Two white hive boxes on a little stand with a roof, a few bees out front."""
    r = random.Random(8400)
    m = Model('beehive', 8400)
    cx, cy = 0.5, -0.5
    for sx in (-0.22, 0.22):
        for sy in (-0.18, 0.18):
            lg = geo.box(0.05, 0.05, 0.16).at(cx + sx, cy + sy, 0.0)
            lg.paint('wood_dark', r, 0.04, MATTE)
            m.add(lg)
    z = 0.16
    for k in range(2):
        bx = geo.box(0.56, 0.46, 0.24, bevel=0.015).at(cx, cy, z)
        bx.paint(None, r, 0.04, MATTE, by=lambda f: 'hive_white' if f.normal.z > -0.2 and f.normal.y < 0.5 else 'hive_shade')
        m.add(bx)
        z += 0.25
    roof = geo.box(0.66, 0.56, 0.06, bevel=0.01).at(cx, cy, z)
    roof.paint('roof_slate', r, 0.04, MATTE)
    m.add(roof)
    slot = geo.box(0.22, 0.02, 0.03).at(cx, cy - 0.235, 0.19)
    slot.paint('eye', r, 0.02, MATTE)
    m.add(slot)
    for k in range(4):
        a = k * 1.7
        b = geo.blob(0.03, 0, (1, 1.3, 0.9)).at(cx + math.cos(a) * 0.3, cy - 0.3 + math.sin(a) * 0.08, 0.35 + k * 0.08)
        b.paint('bee', r, 0.03, SATIN)
        m.add(b)
    return [m]


ASSETS = [
    {'key': 'defense.goose', 'cat': 'animals', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': goose, 'r1': True},
    {'key': 'defense.beehive', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': beehive},
]
for _lv in (1, 2, 3):
    ASSETS.append({'key': f'defense.catapult.{_lv}', 'cat': 'decor', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': catapult(_lv), 'r1': True})
    ASSETS.append({'key': f'defense.sprinkler.{_lv}', 'cat': 'decor', 'fp': (2, 2), 'pivot': 'front', 'layer': 'upright', 'build': sprinkler(_lv), 'r1': True})
