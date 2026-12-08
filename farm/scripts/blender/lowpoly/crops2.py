"""The rest of the crop catalogue in the low-poly style: fourteen crops in all six growth
states, plus their market icons and bushels.

Crops share a few plant "kinds" (a leafy bush, a staked vine, a trellis row, a ground vine,
a tall flower, a rosette, rice in a flooded bed) and differ by colours, fruit and size.
Everything stands on the same four plot ridges as wheat, strawberries and carrots.
"""
from __future__ import annotations

import math
import random

from mathutils import Matrix, Vector

from . import geo
from .crops import STAGES, GROWTH, Z0, _mound, _trifoliate, ridge_spots, seed_mounds
from .geo import FOLIAGE, GLASS, MATTE, SATIN, Model
from .palette import mix
from .rig import FORWARD
from .terrain import plot_catcher

TOWARD = -FORWARD                       # unit vector from the scene toward the camera
FRONT_ANG = math.atan2(TOWARD.y, TOWARD.x)  # ground angle that faces the viewer


def _lit(base, light, k=0.5):
    return lambda f: mix(base, light, 0.45) if f.normal.z > k else base


def _facing_angles(r, n, spread=1.4):
    return [FRONT_ANG + (i / max(1, n - 1) - 0.5) * 2 * spread + r.uniform(-0.15, 0.15) for i in range(n)]


# ---------------------------------------------------------------------------- produce

def produce(m, r, crop, x, y, z, s=1.0, state='ripe'):
    """One piece of harvested produce, standing on (x, y, z). Used by plants, icons and signs.
    state: 'ripe', 'green' (unripe) or 'dead' (shrivelled)."""
    dead, green = state == 'dead', state == 'green'
    if crop == 'tomato':
        col = 'leaf_dead_dark' if dead else ('leaf_young' if green else 'tomato')
        b = geo.blob(0.09 * s, 1, (1, 1, 0.86), r, 0.004 * s).at(x, y, z)
        b.paint(None, r, 0.06, SATIN, by=_lit(col, 'tomato_light' if not (dead or green) else 'leaf_light'))
        m.add(b)
        c = geo.prism(5, 0.05 * s, 0.01, 0.02 * s, rot=r.uniform(0, 72)).at(x, y, z + 0.075 * s)
        c.paint('calyx', r, 0.05, FOLIAGE)
        m.add(c)
    elif crop in ('pepper', 'eggplant'):
        L, R = (0.24, 0.055) if crop == 'pepper' else (0.26, 0.085)
        col = {'pepper': 'pepper', 'eggplant': 'eggplant'}[crop]
        if green:
            col = 'leaf_light' if crop == 'pepper' else 'eggplant_light'
        if dead:
            col = 'leaf_dead_dark'
        p = geo.prism(6, R * s, R * 0.35 * s, L * s, rot=r.uniform(0, 60))
        p.transform(Matrix.Rotation(math.pi, 4, 'X'))        # hang point-down
        p.at(x, y, z + L * s, rz=r.uniform(0, 360), rx=r.uniform(-12, 12))
        p.paint(None, r, 0.07, SATIN, by=_lit(col, 'pepper_light' if crop == 'pepper' else 'eggplant_light', 0.0))
        m.add(p)
        c = geo.prism(6, R * 1.05 * s, R * 0.5 * s, 0.04 * s).at(x, y, z + L * s - 0.01)
        c.paint('calyx', r, 0.05, FOLIAGE)
        m.add(c)
    elif crop in ('blueberry', 'grape'):
        n = 4 if crop == 'blueberry' else 9
        rad = 0.045 if crop == 'blueberry' else 0.05
        col = {'blueberry': 'blueberry', 'grape': 'grape'}[crop]
        light = col + '_light'
        if green:
            col, light = ('blossom_light', 'petal_white') if crop == 'blueberry' else ('grape_green', 'leaf_young')
        if dead:
            col, light = 'leaf_dead_dark', 'leaf_dead'
        pts = [(0, 0, 0), (0.07, 0.02, 0.02), (-0.05, 0.05, 0.03), (0.02, -0.06, 0.05)]
        if crop == 'grape':  # a hanging cone of grapes
            pts = []
            for row, cnt in enumerate((4, 3, 2, 1)):
                for k in range(cnt):
                    a = k / cnt * 2 * math.pi + row
                    rr = 0.035 * cnt
                    pts.append((math.cos(a) * rr, math.sin(a) * rr, 0.32 - row * 0.085))
        for (dx, dy, dz) in pts:
            b = geo.blob(rad * s, 1, (1, 1, 1)).at(x + dx * s, y + dy * s, z + (dz + rad) * s)
            b.paint(None, r, 0.06, SATIN if crop == 'grape' else MATTE, by=_lit(col, light, 0.4))
            m.add(b)
        if crop == 'grape':
            st = geo.tube((x, y, z + 0.38 * s), (x, y, z + 0.46 * s), 0.012 * s, 0.01 * s, 4)
            st.paint('bark', r, 0.05, MATTE)
            m.add(st)
    elif crop == 'raspberry':
        col = 'leaf_dead_dark' if dead else ('petal_white' if green else 'raspberry')
        b = geo.blob(0.06 * s, 1, (1, 1, 1.2), r, 0.008 * s).at(x, y, z + 0.06 * s)
        b.paint(None, r, 0.12, SATIN, by=_lit(col, 'raspberry_light' if not dead else col, 0.2))
        m.add(b)
    elif crop == 'cotton':
        cup = geo.prism(5, 0.08 * s, 0.03 * s, 0.06 * s, rot=r.uniform(0, 72)).at(x, y, z)
        cup.paint('boll', r, 0.06, MATTE)
        m.add(cup)
        if green:
            b = geo.blob(0.065 * s, 0, (1, 1, 1.15)).at(x, y, z + 0.08 * s)
            b.paint('leaf_light', r, 0.05, FOLIAGE)
            m.add(b)
        else:
            for k in range(3 if not dead else 2):
                a = k * 2.1 + r.uniform(-0.2, 0.2)
                b = geo.blob(0.075 * s, 1, (1, 1, 0.9), r, 0.012 * s).at(x + math.cos(a) * 0.04 * s, y + math.sin(a) * 0.04 * s, z + 0.1 * s)
                b.paint(None, r, 0.05, MATTE, by=_lit('cotton_shade' if not dead else 'soil_dry', 'cotton' if not dead else 'soil_dry'))
                m.add(b)
    elif crop in ('soybean', 'peas'):
        col = {'soybean': 'soy_pod', 'peas': 'pea_pod'}[crop]
        if green:
            col = 'soy_pod_green' if crop == 'soybean' else 'leaf_young'
        if dead:
            col = 'leaf_dead_dark'
        L = 0.2 if crop == 'soybean' else 0.24
        a = r.uniform(0, 2 * math.pi)
        p = geo.blob(0.05 * s, 1, (L / 0.1, 0.8, 1.0)).at(x, y, z + 0.05 * s, rz=math.degrees(a), ry=r.uniform(40, 70))
        p.bend(0.03 * s, 'X', 'Z')
        p.paint(None, r, 0.07, SATIN, by=_lit(col, 'pea_pod_light' if crop == 'peas' and not dead else col, 0.3))
        m.add(p)
    elif crop == 'artichoke':
        top = 'artichoke_purple' if state == 'ripe' else ('leaf_dead_dark' if dead else 'artichoke')
        for k, (rad, h) in enumerate(((0.11, 0.0), (0.1, 0.06), (0.08, 0.12), (0.05, 0.17))):
            sc = geo.prism(7, rad * s, rad * 0.75 * s, 0.07 * s, bevel=0.006 * s, rot=k * 25).at(x, y, z + h * s)
            sc.paint(None, r, 0.07, SATIN, by=lambda f, kk=k: mix('artichoke', top, 0.2 + kk * 0.25) if f.normal.z < 0.6 else 'artichoke_light')
            m.add(sc)
    elif crop in ('pumpkin', 'squash'):
        if crop == 'pumpkin':
            col, light, dark = ('leaf_light', 'leaf_young', 'leaf') if green else ('pumpkin', 'pumpkin_light', 'pumpkin_dark')
            if dead:
                col, light, dark = 'leaf_dead', 'leaf_dead', 'leaf_dead_dark'
            R = 0.26 * s
            b = geo.blob(R, 2, (1, 1, 0.72)).at(x, y, z + R * 0.68)

            def rib(f, c=col, li=light, d=dark):
                ctr = geo.face_center(f)
                ang = math.atan2(ctr.y - y, ctr.x - x)
                stripe = int((ang + math.pi) / (2 * math.pi) * 10) % 2
                base = li if f.normal.z > 0.55 else c
                return mix(base, d, 0.35) if stripe else base
            b.paint(None, r, 0.04, SATIN, by=rib)
            m.add(b)
            st = geo.tube((x, y, z + R * 1.3), (x + 0.03 * s, y, z + R * 1.3 + 0.1 * s), 0.035 * s, 0.025 * s, 5)
            st.paint('wood_dark' if not green else 'leaf_dark', r, 0.05, MATTE)
            m.add(st)
        else:
            col = 'leaf_light' if green else ('leaf_dead' if dead else 'squash')
            b = geo.blob(0.1 * s, 1, (2.0, 0.95, 0.85), r, 0.004 * s).at(x, y, z + 0.085 * s, rz=r.uniform(-40, 40) + 20)
            b.bend(0.05 * s, 'X', 'Z')
            b.paint(None, r, 0.05, SATIN, by=_lit(col, 'squash_light' if not (green or dead) else col, 0.4))
            m.add(b)
    elif crop == 'sunflower':
        sunflower_head(m, r, Vector((x, y, z + 0.2 * s)), 0.85 * s, 'ripe' if state == 'ripe' else ('dead' if dead else 'bud'))
    elif crop == 'rice':
        for k in range(7):
            a = k / 7 * 2 * math.pi
            bx, by = x + math.cos(a) * 0.04 * s, y + math.sin(a) * 0.04 * s
            tip = (bx + math.cos(a) * 0.14 * s, by + math.sin(a) * 0.14 * s, z + 0.42 * s)
            st = geo.tube((bx, by, z), tip, 0.012 * s, 0.008 * s, 3)
            st.paint('straw_dark', r, 0.05, FOLIAGE)
            m.add(st)
            pan = geo.tube(tip, (tip[0] + math.cos(a) * 0.12 * s, tip[1] + math.sin(a) * 0.12 * s, tip[2] - 0.08 * s), 0.035 * s, 0.015 * s, 5)
            pan.paint(None, r, 0.08, SATIN, by=_lit('rice', 'rice_light', 0.2))
            m.add(pan)
        band = geo.prism(7, 0.07 * s, 0.07 * s, 0.05 * s).at(x, y, z + 0.14 * s)
        band.paint('rope', r, 0.05, MATTE)
        m.add(band)


def sunflower_head(m, r, c, s, state):
    """A sunflower head at c, turned toward the viewer. state: ripe, bud or dead."""
    if state == 'dead':
        d = Vector((TOWARD.x, TOWARD.y, -0.8)).normalized()
    else:
        d = Vector((TOWARD.x, TOWARD.y, TOWARD.z + 0.35)).normalized()
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    place = Matrix.Translation(c) @ rot
    if state == 'bud':
        b = geo.blob(0.1 * s, 1, (1, 1, 0.8)).transform(place)
        b.paint('leaf', r, 0.06, FOLIAGE)
        m.add(b)
        for k in range(8):
            a = k * 45
            p = geo.leaf(0.09 * s, 0.05 * s, 0.2).at(0, 0, 0.04 * s, rz=a, ry=-55).transform(place)
            p.paint('sunflower' if k % 2 else 'leaf_light', r, 0.06, FOLIAGE)
            m.add(p)
        return
    disc = geo.prism(10, 0.15 * s, 0.13 * s, 0.06 * s, rot=r.uniform(0, 36)).transform(place)
    disc.paint(None, r, 0.08, MATTE, by=lambda f: 'sunflower_disc' if f.normal.dot(d) > 0.5 else 'leaf_dark')
    m.add(disc)
    pc = ('leaf_dead', 'leaf_dead_dark') if state == 'dead' else ('sunflower', 'sunflower_dark')
    for ring, (n, L, tilt) in enumerate(((12, 0.17, -8), (12, 0.14, 6))):
        for k in range(n):
            a = k * 360 / n + ring * 15
            p = geo.leaf(L * s, 0.07 * s, 0.15).at(math.cos(math.radians(a)) * 0.12 * s, math.sin(math.radians(a)) * 0.12 * s,
                                               0.04 * s, rz=a, ry=tilt + (25 if state == 'dead' else 0)).transform(place)
            p.paint(pc[ring], r, 0.07, SATIN)
            m.add(p)


# ---------------------------------------------------------------------------- plant kinds

def _sprouts(m, r, spots, col, size=0.2, leaves=3):
    for x, y in spots:
        for k in range(leaves):
            a = k / leaves * 360 + r.uniform(-20, 20)
            lf = geo.leaf(size, size * 0.6, 0.25).at(x, y, Z0 + 0.03, rz=a, ry=-30)
            lf.paint(None, r, 0.07, FOLIAGE, by=_lit(col, 'leaf_young', 0.6))
            m.add(lf)
        st = geo.tube((x, y, Z0 - 0.02), (x, y, Z0 + 0.05), 0.016, 0.012, 4)
        st.paint(col, r, 0.05, FOLIAGE)
        m.add(st)


def _bush(m, r, x, y, s, col, light, dark, dead, squash=(1, 1, 0.85), leaf_size=0.22, stake=False):
    """A rounded leafy bush. Returns its centre and radius for placing fruit."""
    h = (0.5 if not stake else 0.7) * s
    if dead:
        squash = (squash[0] * 1.1, squash[1] * 1.1, squash[2] * 0.6)
        h *= 0.6
    if stake:
        sk = geo.box(0.05, 0.05, 1.05 * s, bevel=0.01).at(x + 0.12, y + 0.1, Z0 - 0.08, ry=-4)
        sk.paint('wood_light', r, 0.06, MATTE)
        m.add(sk)
        tie = geo.box(0.08, 0.08, 0.03).at(x + 0.12, y + 0.1, Z0 + 0.6 * s)
        tie.paint('rope', r, 0.04, MATTE)
        m.add(tie)
    st = geo.tube((x, y, Z0 - 0.02), (x, y, Z0 + h * 0.6), 0.035 * s + 0.01, 0.025 * s + 0.008, 5)
    st.paint('stalk_dead' if dead else dark, r, 0.05, FOLIAGE)
    m.add(st)
    R = 0.28 * s
    c = Vector((x, y, Z0 + h * 0.75))
    main = geo.blob(R, 1, squash, r, R * 0.1).at(c.x, c.y, c.z, rz=r.uniform(0, 360))
    pal = (col, light, dark)
    main.paint(None, r, 0.08, FOLIAGE, by=lambda f: pal[1] if f.normal.z > 0.55 else (pal[0] if f.normal.z > -0.25 else pal[2]))
    m.add(main)
    for k in range(2):
        a = r.uniform(0, 2 * math.pi)
        sub = geo.blob(R * 0.7, 1, squash, r, R * 0.08).at(c.x + math.cos(a) * R * 0.6, c.y + math.sin(a) * R * 0.6,
                                                           c.z + (0.25 if k else -0.15) * R)
        sub.paint(None, r, 0.08, FOLIAGE, by=lambda f: pal[1] if f.normal.z > 0.55 else (pal[0] if f.normal.z > -0.25 else pal[2]))
        m.add(sub)
    for k in range(7):  # leaves poking out of the mass break up the ball outline
        a = k / 7 * 2 * math.pi + r.uniform(-0.2, 0.2)
        lf = geo.leaf(leaf_size * s, leaf_size * 0.6 * s, 0.2)
        lf.at(c.x + math.cos(a) * R * 0.75, c.y + math.sin(a) * R * 0.75, c.z + r.uniform(-0.1, 0.3) * R,
              rz=math.degrees(a), ry=(40 if dead else r.uniform(-15, 20)))
        lf.paint(None, r, 0.07, FOLIAGE, by=_lit(col, light, 0.6))
        m.add(lf)
    return c, R


def _on_front(c, R, r, n, squash=(1, 1, 0.85), low=-0.55, high=0.35, out=1.0):
    pts = []
    for a in _facing_angles(r, n):
        zk = r.uniform(low, high)
        k = math.sqrt(max(0.0, 1 - zk * zk))
        pts.append(Vector((c.x + math.cos(a) * R * k * squash[0] * out, c.y + math.sin(a) * R * k * squash[1] * out,
                           c.z + zk * R * squash[2])))
    return pts


BUSH = {  # crop: leaf colours, size, fruit count, hanging fruit z offset
    'tomato': dict(col='leaf', light='leaf_light', dark='leaf_dark', s=1.15, n=7, stake=True, squash=(0.9, 0.9, 1.25), fs=1.35),
    'pepper': dict(col='leaf', light='leaf_light', dark='leaf_dark', s=1.0, n=6, fs=1.25),
    'eggplant': dict(col='leaf', light='silver_leaf', dark='leaf_dark', s=1.1, n=4, leaf=0.26, fs=1.3),
    'blueberry': dict(col='leaf_dark', light='leaf', dark='citrus_leaf', s=1.1, n=6, squash=(1, 1, 1.0)),
    'raspberry': dict(col='leaf', light='leaf_light', dark='leaf_dark', s=1.05, n=7, squash=(0.9, 0.9, 1.2)),
    'cotton': dict(col='leaf_dark', light='leaf', dark='citrus_leaf', s=1.05, n=6, squash=(1, 1, 1.05)),
}


def bush_crop(crop, stage):
    cfg = BUSH[crop]

    def build():
        r = random.Random(3000 + len(crop) * 37 + STAGES.index(stage))
        m = Model(f'{crop}_{stage}', 3000)
        spots = ridge_spots(3, r, 0.05, inset=0.6)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        if stage == 'early':
            _sprouts(m, r, spots, 'leaf_young' if crop != 'eggplant' else 'leaf_light', 0.22)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        sq = cfg.get('squash', (1, 1, 0.85))
        for x, y in spots:
            s = cfg['s'] * (0.55 + 0.45 * g) * r.uniform(0.92, 1.05)
            cols = ('leaf_dead', 'stalk_dead', 'leaf_dead_dark') if dead else (cfg['col'], cfg['light'], cfg['dark'])
            c, R = _bush(m, r, x, y, s, *cols, dead, sq, cfg.get('leaf', 0.22), cfg.get('stake', False) and not dead)
            if stage == 'mid':
                continue
            if stage == 'late' and crop in ('blueberry', 'cotton', 'eggplant'):
                for p in _on_front(c, R, r, 3, sq, -0.1, 0.6, 1.0):  # flowers
                    fc = {'blueberry': 'petal_white', 'cotton': 'berry_unripe', 'eggplant': 'petal_lavender'}[crop]
                    for q in range(5):
                        pa = q * 72
                        pt = geo.blob(0.035, 0, (1.3, 0.8, 0.35)).at(p.x + math.cos(math.radians(pa)) * 0.03, p.y + math.sin(math.radians(pa)) * 0.03, p.z)
                        pt.paint(fc, r, 0.05, MATTE)
                        m.add(pt)
            n = cfg['n'] if stage == 'ripe' else (max(2, cfg['n'] // 2) if stage == 'late' else 2)
            state = {'late': 'green', 'ripe': 'ripe', 'withered': 'dead'}[stage]
            hang = crop in ('tomato', 'pepper', 'eggplant')
            for p in _on_front(c, R, r, n, sq, -0.7 if hang else -0.4, 0.2 if hang else 0.55, 1.12 if hang else 1.02):
                zz = p.z - (0.18 if crop in ('pepper', 'eggplant') else (0.08 if crop == 'tomato' else 0.04))
                if dead:
                    zz = max(Z0, p.z - 0.25)
                produce(m, r, crop, p.x, p.y, zz, cfg.get('fs', 1.0), state)
        return [m, plot_catcher()]
    return build


def trellis_crop(crop, stage):
    def build():
        r = random.Random(3500 + len(crop) * 31 + STAGES.index(stage))
        m = Model(f'{crop}_{stage}', 3500)
        if stage == 'seeded':
            seed_mounds(m, r, ridge_spots(4, r, 0.05, inset=0.5))
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        post_h = 1.15 if crop == 'grape' else 0.95
        for j in range(4):  # one trellis row on every ridge
            y = -(j + 0.5)
            for x in (0.22, 3.78):
                p = geo.box(0.08, 0.08, post_h, bevel=0.012).at(x, y, Z0 - 0.1)
                p.paint(None, r, 0.06, MATTE, by=lambda f: 'wood_light' if f.normal.y < -0.5 else 'wood')
                m.add(p)
            wires = (0.55, 0.95) if crop == 'grape' else (0.35, 0.6, 0.85)
            for wz in wires:
                if crop == 'peas':  # twine netting for peas
                    w = geo.tube((0.22, y, Z0 + wz * post_h * 0.9), (3.78, y, Z0 + wz * post_h * 0.9), 0.008, 0.008, 3)
                    w.paint('rope', r, 0.03, MATTE)
                else:
                    w = geo.tube((0.22, y, Z0 + wz), (3.78, y, Z0 + wz), 0.01, 0.01, 3)
                    w.paint('metal', r, 0.03, SATIN)
                m.add(w)
            if stage == 'early':
                _sprouts(m, r, [(0.6 + k * 0.93, y + r.uniform(-0.04, 0.04)) for k in range(4)], 'leaf_young', 0.2)
                continue
            col = 'leaf_dead' if dead else ('leaf' if crop == 'grape' else 'leaf_light')
            top = (0.95 if crop == 'grape' else 0.85) * post_h * (0.5 + 0.5 * g) * (0.75 if dead else 1)
            for k in range(4):  # vines climbing the row
                x0 = 0.6 + k * 0.93 + r.uniform(-0.05, 0.05)
                stem = geo.tube((x0, y, Z0 - 0.02), (x0 + r.uniform(-0.15, 0.15), y, Z0 + top), 0.035 if crop == 'grape' else 0.018, 0.015, 5)
                stem.paint('bark' if crop == 'grape' else ('stalk_dead' if dead else 'leaf_dark'), r, 0.06, MATTE)
                m.add(stem)
            nl = int((22 if crop == 'grape' else 34) * (0.5 + 0.5 * g))
            for k in range(nl):
                lx = 0.4 + 3.2 * (k + r.random() * 0.6) / nl
                lz = Z0 + r.uniform(0.35, 1.0) * top
                size = (0.3 if crop == 'grape' else 0.17) * r.uniform(0.85, 1.1)
                a = FRONT_ANG + r.uniform(-1.3, 1.3)
                lf = geo.leaf(size, size * (0.95 if crop == 'grape' else 0.6), 0.25)
                lf.at(lx, y, lz, rz=math.degrees(a) + (180 if k % 4 == 0 else 0), ry=(55 if dead else r.uniform(-10, 35)))
                lf.paint(None, r, 0.08, FOLIAGE, by=_lit(col, 'leaf_light' if not dead else col, 0.6))
                m.add(lf)
            if stage == 'mid':
                continue
            n = {'late': 4, 'ripe': 6 if crop == 'grape' else 10, 'withered': 3}[stage]
            state = {'late': 'green', 'ripe': 'ripe', 'withered': 'dead'}[stage]
            for k in range(n):
                fx = 0.45 + 3.1 * (k + 0.5) / n + r.uniform(-0.08, 0.08)
                fz = Z0 + (top * r.uniform(0.25, 0.55) if crop == 'grape' else top * r.uniform(0.2, 0.75))
                fy = y - 0.08
                if dead:
                    fz = Z0 + 0.05
                produce(m, r, crop, fx, fy, fz, 1.15 if crop == 'grape' else 1.45, state)
        return [m, plot_catcher()]
    return build


def vine_crop(crop, stage):
    def build():
        r = random.Random(4000 + len(crop) * 29 + STAGES.index(stage))
        m = Model(f'{crop}_{stage}', 4000)
        spots = ridge_spots(2, r, 0.06, inset=0.9)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        if stage == 'early':
            _sprouts(m, r, spots, 'leaf_young', 0.26, 4)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        col = 'leaf_dead' if dead else 'leaf'
        for x, y in spots:
            reach = 0.25 + 0.55 * g
            for k in range(3):  # runners along the ridge
                a = (0 if k == 0 else math.pi) + r.uniform(-0.6, 0.6) if k < 2 else r.uniform(0, 2 * math.pi)
                p1 = (x + math.cos(a) * reach, y + math.sin(a) * reach * 0.5, Z0 + 0.02)
                rn = geo.tube((x, y, Z0 + 0.03), p1, 0.025, 0.015, 4)
                rn.paint('stalk_dead' if dead else 'leaf_dark', r, 0.06, FOLIAGE)
                m.add(rn)
            nl = int(5 + 5 * g)
            for k in range(nl):
                a = k / nl * 2 * math.pi + r.uniform(-0.3, 0.3)
                d = r.uniform(0.1, reach)
                lx, ly = x + math.cos(a) * d, y + math.sin(a) * d * 0.7
                size = (0.24 + 0.14 * g) * r.uniform(0.85, 1.1)
                h = r.uniform(0.12, 0.28) * (0.4 if dead else 1)
                pet = geo.tube((lx, ly, Z0), (lx, ly, Z0 + h), 0.014, 0.012, 3)
                pet.paint('leaf_dark', r, 0.05, FOLIAGE)
                m.add(pet)
                lf = geo.leaf(size, size * 0.95, 0.3).at(lx - math.cos(a) * size * 0.4, ly - math.sin(a) * size * 0.4, Z0 + h,
                                                         rz=math.degrees(a), ry=(35 if dead else r.uniform(-25, 5)))
                lf.paint(None, r, 0.08, FOLIAGE, by=_lit(col, 'leaf_light' if not dead else col, 0.5))
                m.add(lf)
            if stage == 'mid':
                for k in range(2):  # big yellow flowers
                    a = FRONT_ANG + r.uniform(-0.8, 0.8)
                    fx, fy = x + math.cos(a) * 0.3, y + math.sin(a) * 0.2
                    fl = geo.prism(5, 0.03, 0.09, 0.09, rot=r.uniform(0, 72)).at(fx, fy, Z0 + 0.15)
                    fl.paint('petal_yellow', r, 0.05, SATIN)
                    m.add(fl)
                continue
            state = {'late': 'green', 'ripe': 'ripe', 'withered': 'dead'}[stage]
            a = FRONT_ANG + r.uniform(-0.5, 0.5)
            fx, fy = x + math.cos(a) * 0.32, y + math.sin(a) * 0.2
            s = {'late': 0.7, 'ripe': 1.0, 'withered': 0.8}[stage] * (1.0 if crop == 'pumpkin' else 1.6)
            produce(m, r, crop, fx, fy, Z0 - 0.04, s, state)
            if crop == 'squash' and stage == 'ripe':
                produce(m, r, crop, x - 0.25, y + 0.12, Z0 - 0.04, 1.4, state)
        return [m, plot_catcher()]
    return build


def soybean_crop(stage):
    def build():
        r = random.Random(4500 + STAGES.index(stage))
        m = Model(f'soybean_{stage}', 4500)
        spots = ridge_spots(4, r, 0.05, inset=0.45)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        col = {'early': 'leaf_young', 'mid': 'leaf_light', 'late': 'leaf', 'ripe': 'soy_leaf', 'withered': 'leaf_dead'}[stage]
        for x, y in spots:
            n = {'early': 3, 'mid': 5, 'late': 7, 'ripe': 6, 'withered': 5}[stage]
            size = 0.22 + 0.24 * g
            h = 0.08 + 0.35 * g * (0.6 if dead else 1)
            st = geo.tube((x, y, Z0 - 0.02), (x, y, Z0 + h), 0.025, 0.018, 4)
            st.paint('stalk_dead' if stage in ('ripe', 'withered') else 'leaf_dark', r, 0.05, FOLIAGE)
            m.add(st)
            for k in range(n):
                ang = k / n * 2 * math.pi + r.uniform(-0.3, 0.3)
                _trifoliate(m, r, x, y, Z0 + h * r.uniform(0.4, 1.0), ang, size * r.uniform(0.85, 1.1),
                            col if not dead or k % 2 else 'leaf_dead_dark', droop=65 if dead else r.uniform(5, 30))
            if stage in ('late', 'ripe', 'withered'):
                state = {'late': 'green', 'ripe': 'ripe', 'withered': 'dead'}[stage]
                for a in _facing_angles(r, 3, 1.2):
                    produce(m, r, 'soybean', x + math.cos(a) * 0.12, y + math.sin(a) * 0.12, Z0 + h * 0.35, 1.0, state)
        return [m, plot_catcher()]
    return build


def artichoke_crop(stage):
    def build():
        r = random.Random(4600 + STAGES.index(stage))
        m = Model(f'artichoke_{stage}', 4600)
        spots = ridge_spots(2, r, 0.05, inset=0.9)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        col = 'leaf_dead' if dead else ('leaf_light' if stage == 'early' else 'silver_leaf')
        for x, y in spots:
            n = {'early': 4, 'mid': 7, 'late': 9, 'ripe': 9, 'withered': 8}[stage]
            L = 0.25 + 0.4 * g
            for k in range(n):
                a = k / n * 360 + r.uniform(-12, 12)
                bl = geo.leaf(L * r.uniform(0.85, 1.1), L * 0.32, 0.3)
                bl.at(x, y, Z0 + 0.02, rz=a, ry=(30 if dead else r.uniform(-40, -18)))
                bl.bend(-0.08 * L if not dead else 0.0, 'X', 'Z')
                bl.paint(None, r, 0.08, FOLIAGE, by=_lit(col, 'artichoke_light' if not dead else col, 0.5))
                m.add(bl)
                if k % 2 == 0 and stage != 'early':  # serrated lobes along the big leaves
                    lb = geo.leaf(L * 0.35, L * 0.2, 0.2).at(x + math.cos(math.radians(a)) * L * 0.5, y + math.sin(math.radians(a)) * L * 0.5,
                                                            Z0 + 0.1 * L / 0.6, rz=a + 50, ry=-15)
                    lb.paint(col, r, 0.07, FOLIAGE)
                    m.add(lb)
            if stage in ('late', 'ripe', 'withered'):
                state = {'late': 'green', 'ripe': 'ripe', 'withered': 'dead'}[stage]
                for k, (dx, dy, h) in enumerate(((0, 0, 0.55), (0.14, -0.12, 0.35))):
                    hh = h * (0.5 if dead else 1)
                    st = geo.tube((x + dx * 0.5, y + dy * 0.5, Z0), (x + dx, y + dy, Z0 + hh), 0.035, 0.03, 5)
                    st.paint('artichoke' if not dead else 'stalk_dead', r, 0.05, FOLIAGE)
                    m.add(st)
                    produce(m, r, 'artichoke', x + dx, y + dy, Z0 + hh, 1.1 if k == 0 else 0.85, state)
        return [m, plot_catcher()]
    return build


def sunflower_crop(stage):
    def build():
        r = random.Random(4700 + STAGES.index(stage))
        m = Model(f'sunflower_{stage}', 4700)
        spots = ridge_spots(2, r, 0.06, inset=0.85)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        if stage == 'early':
            _sprouts(m, r, spots, 'leaf_young', 0.24, 4)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        for x, y in spots:
            h = (0.45 + 1.45 * g) * r.uniform(0.92, 1.06)
            top = Vector((x + 0.05, y - 0.05, Z0 + h))
            st = geo.tube((x, y, Z0 - 0.02), top, 0.05, 0.035, 6)
            st.paint('stalk_dead' if dead else 'leaf', r, 0.05, FOLIAGE)
            m.add(st)
            for k, t in enumerate((0.3, 0.5, 0.7) if stage != 'mid' else (0.35, 0.7)):
                a = FRONT_ANG + (1.2 if k % 2 else -1.2) + r.uniform(-0.3, 0.3)
                lf = geo.leaf(0.36 * (0.7 + 0.3 * g), 0.3 * (0.7 + 0.3 * g), 0.3)
                lf.at(x, y, Z0 + h * t, rz=math.degrees(a), ry=(50 if dead else r.uniform(-5, 20)))
                lf.paint(None, r, 0.08, FOLIAGE, by=_lit('leaf_dead' if dead else 'leaf', 'leaf_light' if not dead else 'leaf_dead', 0.5))
                m.add(lf)
            if stage == 'mid':
                cap = geo.blob(0.07, 0, (1, 1, 0.8)).at(top.x, top.y, top.z)
                cap.paint('leaf_light', r, 0.05, FOLIAGE)
                m.add(cap)
                continue
            sunflower_head(m, r, top, 0.9 if stage != 'late' else 0.9, {'late': 'bud', 'ripe': 'ripe', 'withered': 'dead'}[stage])
        return [m, plot_catcher()]
    return build


def rice_crop(stage):
    def build():
        r = random.Random(4800 + STAGES.index(stage))
        m = Model(f'rice_{stage}', 4800)
        spots = ridge_spots(6, r, 0.05, inset=0.32)
        if stage != 'withered':  # flooded furrows: shallow water between the ridges
            for j in range(5):
                y = -j
                w = geo.box(3.9, 0.34 if 0 < j < 4 else 0.16, 0.02).at(2.0, y + (0.09 if j == 4 else (-0.09 if j == 0 else 0)), 0.1)
                w.paint(None, r, 0.03, GLASS, by=lambda f: mix('water', 'soil_wet', 0.35) if f.normal.z > 0.5 else 'soil_wet')
                m.add(w)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        blade_col = {'early': 'leaf_young', 'mid': 'rice_green', 'late': 'rice_green', 'ripe': 'wheat_green', 'withered': 'leaf_dead'}[stage]
        for x, y in spots:
            n = {'early': 5, 'mid': 8, 'late': 9, 'ripe': 9, 'withered': 7}[stage]
            for k in range(n):
                a = k / n * 2 * math.pi + r.uniform(-0.3, 0.3)
                h = (0.25 + 0.85 * g) * r.uniform(0.85, 1.08) * (0.7 if dead else 1)
                bl = geo.blade(h, 0.06, bend=r.uniform(0.1, 0.25) * (2.2 if dead else 1), segments=3, fold=0.3)
                bl.at(x + math.cos(a) * 0.03, y + math.sin(a) * 0.03, Z0 - 0.02, rz=math.degrees(a) + 90, rx=r.uniform(-20, 20))
                bl.paint(None, r, 0.07, FOLIAGE, by=_lit(blade_col, 'leaf_light' if not dead else blade_col, 0.6))
                m.add(bl)
            if stage in ('late', 'ripe', 'withered'):
                pc = {'late': 'wheat_green', 'ripe': 'rice', 'withered': 'leaf_dead_dark'}[stage]
                for k in range(3):
                    a = FRONT_ANG + (k - 1) * 1.0 + r.uniform(-0.3, 0.3)
                    h = (0.25 + 0.85 * g) * (0.7 if dead else 1)
                    p0 = (x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, Z0 + h)
                    droop = 0.18 if stage == 'ripe' else 0.06
                    p1 = (p0[0] + math.cos(a) * 0.16, p0[1] + math.sin(a) * 0.16, p0[2] - droop)
                    stl = geo.tube((x, y, Z0), p0, 0.012, 0.01, 3)
                    stl.paint(blade_col, r, 0.05, FOLIAGE)
                    m.add(stl)
                    pan = geo.tube(p0, p1, 0.04, 0.015, 5, twist=r.uniform(0, 72))
                    pan.paint(None, r, 0.1, SATIN, by=_lit(pc, 'rice_light' if stage == 'ripe' else pc, 0.2))
                    m.add(pan)
        return [m, plot_catcher()]
    return build


KIND = {
    'tomato': lambda st: bush_crop('tomato', st), 'pepper': lambda st: bush_crop('pepper', st),
    'eggplant': lambda st: bush_crop('eggplant', st), 'blueberry': lambda st: bush_crop('blueberry', st),
    'raspberry': lambda st: bush_crop('raspberry', st), 'cotton': lambda st: bush_crop('cotton', st),
    'grape': lambda st: trellis_crop('grape', st), 'peas': lambda st: trellis_crop('peas', st),
    'pumpkin': lambda st: vine_crop('pumpkin', st), 'squash': lambda st: vine_crop('squash', st),
    'soybean': soybean_crop, 'artichoke': artichoke_crop, 'sunflower': sunflower_crop, 'rice': rice_crop,
}
CROPS = sorted(KIND)


# ---------------------------------------------------------------------------- icons

ICON_PILE = {  # (dx, dy, scale) positions for the market icon handful
    'default': [(-0.15, 0.1, 1.6), (0.18, -0.05, 1.6), (0.0, -0.25, 1.7), (0.08, 0.28, 1.45)],
    'big': [(0.0, 0.0, 1.7)],
    'pair': [(-0.12, 0.12, 1.7), (0.14, -0.14, 1.8)],
}


def crop_icon(crop):
    def build():
        r = random.Random(4900 + len(crop))
        m = Model(f'icon_{crop}', 4900)
        _mound(m, r)
        layout = {'pumpkin': 'big', 'sunflower': 'big', 'rice': 'big', 'grape': 'pair', 'artichoke': 'pair',
                  'eggplant': 'pair', 'squash': 'pair'}.get(crop, 'default')
        for dx, dy, s in ICON_PILE[layout]:
            produce(m, r, crop, dx, dy, 0.1, s * (0.8 if crop == 'pumpkin' else 1.0), 'ripe')
        if crop in ('grape', 'blueberry', 'raspberry', 'peas', 'tomato', 'pepper'):
            for k in range(2):
                lf = geo.leaf(0.38, 0.28, 0.15).at(-0.15, 0.3, 0.12, rz=110 + k * 45, ry=-8)
                lf.paint('leaf', r, 0.07, FOLIAGE)
                m.add(lf)
        return [m]
    return build


HEAP = {'tomato': 'tomato', 'pepper': 'pepper', 'eggplant': 'eggplant', 'blueberry': 'blueberry',
        'raspberry': 'raspberry', 'cotton': 'cotton', 'grape': 'grape', 'peas': 'pea_pod', 'pumpkin': 'pumpkin',
        'squash': 'squash', 'soybean': 'soy_pod', 'artichoke': 'artichoke', 'sunflower': 'sunflower', 'rice': 'rice'}


def bushel_icon(crop):
    def build():
        r = random.Random(5000 + len(crop))
        m = Model(f'bushel_{crop}', 5000)
        w, d, h = 0.9, 0.7, 0.42
        for z in (0.04, 0.2):
            for (sx, sy, x, y) in ((w, 0.05, 0, -d / 2), (w, 0.05, 0, d / 2), (0.05, d, -w / 2, 0), (0.05, d, w / 2, 0)):
                sl = geo.box(sx, sy, 0.13, bevel=0.012).at(x, y, z)
                sl.paint('wood_light' if z > 0.1 else 'wood', r, 0.08, MATTE)
                m.add(sl)
        for (x, y) in ((-w / 2, -d / 2), (w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2)):
            p = geo.box(0.08, 0.08, h, bevel=0.015).at(x, y, 0)
            p.paint('wood_dark', r, 0.06, MATTE)
            m.add(p)
        heap = geo.blob(0.5, 1, (0.85, 0.62, 0.3), r, 0.03).at(0, 0, 0.3)
        hc = HEAP[crop]
        heap.paint(None, r, 0.1, SATIN, by=lambda f: mix(hc, 'soil_dark', 0.3))
        m.add(heap)
        big = crop in ('pumpkin', 'sunflower', 'artichoke', 'squash', 'eggplant', 'grape')
        spots = [(-0.2, 0.05), (0.2, -0.05), (0.0, -0.12)] if big else \
            [(math.cos(k / 7 * 2 * math.pi) * 0.28, math.sin(k / 7 * 2 * math.pi) * 0.18) for k in range(7)] + [(0.0, 0.0)]
        for x, y in spots:
            produce(m, r, crop, x, y, 0.38, (0.75 if crop == 'pumpkin' else 1.0) if big else 1.2, 'ripe')
        return [m]
    return build


ASSETS = []
for _crop in CROPS:
    for _st in STAGES:
        ASSETS.append({'key': f'crop.{_crop}.{_st}', 'cat': 'crops', 'fp': (4, 4), 'pivot': 'center', 'layer': 'crop',
                       'build': KIND[_crop](_st), 'catcher_z': 0.0})
    ASSETS.append({'key': f'icon.crop.{_crop}', 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon',
                   'build': crop_icon(_crop), 'scale': 2, 'icon_zoom': 2.2})
    ASSETS.append({'key': f'icon.bushel.{_crop}', 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon',
                   'build': bushel_icon(_crop), 'scale': 2, 'icon_zoom': 2.2})
