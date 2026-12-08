"""Crops: wheat, strawberries and carrots in all six growth states the game uses
(seeded, early, mid, late, ripe, withered), plus their market icon and bushel icon.

Plants stand on the four furrow ridges of a plot. The plowed bed is included as an invisible
shadow catcher so each plant drops a soft shadow into the furrows.
"""
from __future__ import annotations

import math
import random

from . import geo
from .geo import FOLIAGE, MATTE, SATIN, SOIL, Model
from .palette import mix
from .terrain import PLOT, RIDGE_TOP, plot_catcher

STAGES = ['seeded', 'early', 'mid', 'late', 'ripe', 'withered']
GROWTH = {'seeded': 0.12, 'early': 0.34, 'mid': 0.6, 'late': 0.85, 'ripe': 1.0, 'withered': 0.9}
Z0 = RIDGE_TOP - 0.03  # plants are rooted just below the ridge crest


def ridge_spots(per_ridge, rand, jitter=0.06, inset=0.42):
    """Planting spots along the four ridges."""
    out = []
    for j in range(PLOT):
        for i in range(per_ridge):
            x = inset + (PLOT - 2 * inset) * (i / (per_ridge - 1) if per_ridge > 1 else 0.5)
            out.append((x + rand.uniform(-jitter, jitter), -(j + 0.5) + rand.uniform(-jitter, jitter)))
    return out


def seed_mounds(m, rand, spots, sprout=True, col='leaf_young'):
    for x, y in spots:
        mound = geo.blob(0.09, 0, (1.2, 1.0, 0.45), rand, 0.015).at(x, y, Z0 + 0.01)
        mound.paint('soil_dark', rand, 0.08, SOIL)
        m.add(mound)
        if sprout:
            for k in range(2):
                lf = geo.leaf(0.12, 0.07, 0.25).at(x, y, Z0 + 0.06, rz=rand.uniform(0, 360) + k * 180, ry=-35)
                lf.paint(col, rand, 0.06, FOLIAGE)
                m.add(lf)
            st = geo.tube((x, y, Z0), (x, y, Z0 + 0.07), 0.014, 0.01, 4)
            st.paint(col, rand, 0.05, FOLIAGE)
            m.add(st)


# ---------------------------------------------------------------------------- wheat

def wheat(stage):
    def build():
        r = random.Random(100 + STAGES.index(stage))
        m = Model(f'wheat_{stage}', 100)
        g = GROWTH[stage]
        spots = ridge_spots(7 if stage in ('mid', 'late') else 6, r, 0.05, inset=0.34)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        dead = stage == 'withered'
        for x, y in spots:
            stalks = {'early': 5, 'mid': 7}.get(stage, 8)
            for k in range(stalks):
                a = (k / stalks) * 2 * math.pi + r.uniform(-0.4, 0.4)
                bx, by = x + math.cos(a) * 0.07, y + math.sin(a) * 0.07
                h = (0.3 + 1.0 * g) * r.uniform(0.85, 1.08)
                lean = r.uniform(0.08, 0.18) * g
                if dead:
                    # flattened, broken stalks leaning hard toward one side
                    lean = r.uniform(0.25, 0.55)
                    h *= r.uniform(0.55, 0.8)
                tx, ty = bx + math.cos(a) * lean, by + math.sin(a) * lean
                if stage in ('early', 'mid'):
                    # young wheat: a fan of folded green blades
                    bl = geo.blade(h * 0.8, 0.12, bend=r.uniform(0.08, 0.2), segments=3, fold=0.3)
                    bl.at(bx, by, Z0, rz=math.degrees(a) + 90, rx=r.uniform(-24, 24))
                    bl.paint('leaf_light' if k % 2 else 'leaf', r, 0.07, FOLIAGE)
                    m.add(bl)
                    continue
                stalk_col = {'late': 'wheat_green', 'ripe': 'wheat_dark', 'withered': 'stalk_dead'}[stage]
                st = geo.tube((bx, by, Z0), (tx, ty, Z0 + h), 0.028, 0.02, 4, twist=r.uniform(0, 90))
                st.paint(stalk_col, r, 0.06, FOLIAGE)
                m.add(st)
                # a leaf partway up
                lf = geo.blade(h * 0.45, 0.06, bend=0.12, segments=2, fold=0.3)
                lf.at(bx, by, Z0 + h * 0.15, rz=math.degrees(a) + r.uniform(60, 120), rx=r.uniform(20, 40))
                lf.paint({'late': 'leaf_light', 'ripe': 'wheat_green', 'withered': 'leaf_dead'}[stage], r, 0.07, FOLIAGE)
                m.add(lf)
                # the grain head: a long faceted spindle, nodding a little when ripe
                head_len = 0.3 * (1.15 if stage == 'ripe' else 0.85)
                d = ((tx - bx) / h * 0.6, (ty - by) / h * 0.6, 1.0)
                if stage == 'ripe':
                    d = (d[0] + math.cos(a) * 0.35, d[1] + math.sin(a) * 0.35, 1.0)
                if dead:
                    d = (math.cos(a) * 0.9, math.sin(a) * 0.9, 0.35)
                nrm = math.sqrt(sum(c * c for c in d))
                d = tuple(c / nrm for c in d)
                p0 = (tx, ty, Z0 + h)
                p1 = (tx + d[0] * head_len, ty + d[1] * head_len, Z0 + h + d[2] * head_len)
                head = geo.tube(p0, p1, 0.075 if stage == 'ripe' else 0.055, 0.025, 5, twist=r.uniform(0, 72))
                head_col = {'late': 'wheat_green', 'ripe': 'wheat', 'withered': 'leaf_dead_dark'}[stage]
                head.paint(None, r, 0.1, SATIN if stage == 'ripe' else FOLIAGE,
                           by=lambda f, c=head_col: (mix(c, 'wheat_light', 0.45) if f.normal.z > 0.3 else c))
                m.add(head)
                if stage == 'ripe':  # awns: a few short bristles
                    for q in range(2):
                        aw = geo.tube(p1, (p1[0] + r.uniform(-0.05, 0.05), p1[1] + r.uniform(-0.05, 0.05), p1[2] + 0.09), 0.006, 0.003, 3)
                        aw.paint('wheat_light', r, 0.05, MATTE)
                        m.add(aw)
        return [m, plot_catcher()]
    return build


# ---------------------------------------------------------------------------- strawberries

def _trifoliate(m, r, x, y, z, ang, size, col, droop=30):
    """A strawberry leaf: a short stem and three toothed leaflets."""
    reach = size * 0.9
    tx, ty = x + math.cos(ang) * reach * 0.6, y + math.sin(ang) * reach * 0.6
    tz = z + size * 0.55 - droop / 300
    st = geo.tube((x, y, z), (tx, ty, tz), 0.016, 0.012, 4)
    st.paint(mix(col, 'leaf_dark', 0.3), r, 0.05, FOLIAGE)
    m.add(st)
    for k, da in enumerate((-50, 0, 50)):
        lf = geo.leaf(size * 0.55, size * 0.42, 0.18)
        lf.at(tx, ty, tz, rz=math.degrees(ang) + da, ry=droop - (8 if k == 1 else 0))
        lf.paint(None, r, 0.08, FOLIAGE, by=lambda f, c=col: mix(c, 'leaf_light', 0.35) if f.normal.z > 0.6 else c)
        m.add(lf)


def _berry(m, r, x, y, z, size, col, ripe=True):
    b = geo.prism(6, size * 0.5, size * 0.95, size * 1.25, rot=r.uniform(0, 60))
    b.transform(geo.Matrix.Rotation(math.pi, 4, 'X'))          # point down
    b.at(x, y, z + size * 1.25, rz=r.uniform(-20, 20), rx=r.uniform(-15, 15))
    b.taper(1.0)
    b.paint(None, r, 0.08, SATIN, by=lambda f: mix(col, 'berry_light', 0.35) if f.normal.z > 0.2 else col)
    m.add(b)
    if ripe:  # little seed flecks on the front faces
        for k in range(3):
            s = geo.blob(size * 0.09, 0, (1, 1, 1)).at(x + r.uniform(-0.3, 0.3) * size, y - size * 0.4, z + size * (0.45 + k * 0.25))
            s.paint('seed_dot', r, 0.05, MATTE)
            m.add(s)
    cal = geo.prism(5, size * 0.55, size * 0.2, size * 0.18, rot=r.uniform(0, 72))
    cal.at(x, y, z + size * 1.2)
    cal.paint('leaf', r, 0.06, FOLIAGE)
    m.add(cal)


def strawberry(stage):
    def build():
        r = random.Random(200 + STAGES.index(stage))
        m = Model(f'strawberry_{stage}', 200)
        spots = ridge_spots(3, r, 0.06, inset=0.62)
        if stage == 'seeded':
            seed_mounds(m, r, spots)
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        col = 'leaf_dead' if dead else ('leaf_young' if stage == 'early' else 'leaf_light')
        for x, y in spots:
            n = {'early': 4, 'mid': 6, 'late': 7, 'ripe': 7, 'withered': 6}[stage]
            size = 0.3 + 0.32 * g
            for k in range(n):
                ang = k / n * 2 * math.pi + r.uniform(-0.3, 0.3)
                _trifoliate(m, r, x, y, Z0, ang, size * r.uniform(0.85, 1.1), col if not dead or k % 2 else 'leaf_dead_dark',
                            droop=70 if dead else r.uniform(15, 35))
            crown = geo.blob(0.07, 0, (1, 1, 0.6), r, 0.01).at(x, y, Z0 + 0.03)
            crown.paint(col, r, 0.05, FOLIAGE)
            m.add(crown)
            if stage == 'late':
                for k in range(3):  # white blossoms and pale green berries
                    a = r.uniform(0, 2 * math.pi)
                    fx, fy = x + math.cos(a) * 0.22, y + math.sin(a) * 0.22
                    if k == 0:
                        _berry(m, r, fx, fy, Z0 + 0.02, 0.09, 'berry_unripe', ripe=False)
                        continue
                    for p in range(5):
                        pa = p * 72 + r.uniform(-8, 8)
                        pt = geo.blob(0.05, 0, (1.2, 0.8, 0.3)).at(fx + math.cos(math.radians(pa)) * 0.045, fy + math.sin(math.radians(pa)) * 0.045, Z0 + 0.22)
                        pt.paint('petal_white', r, 0.04, MATTE)
                        m.add(pt)
                    c = geo.blob(0.03, 0, (1, 1, 0.6)).at(fx, fy, Z0 + 0.23)
                    c.paint('petal_center', r, 0.04, MATTE)
                    m.add(c)
            if stage in ('ripe', 'withered'):
                nb = 6 if stage == 'ripe' else 3
                for k in range(nb):
                    a = k / nb * 2 * math.pi + r.uniform(-0.35, 0.35) + 0.4
                    rad = r.uniform(0.24, 0.34)
                    bcol = 'berry' if stage == 'ripe' else 'leaf_dead_dark'
                    _berry(m, r, x + math.cos(a) * rad, y + math.sin(a) * rad, Z0 + 0.04, 0.16 if stage == 'ripe' else 0.1,
                           bcol, ripe=stage == 'ripe')
        return [m, plot_catcher()]
    return build


# ---------------------------------------------------------------------------- carrots

def _frond(m, r, x, y, z, ang, length, col, droop=0.0):
    """A carrot frond: a thin arching stem with paired feathery leaflets."""
    tilt = 0.35 + droop
    pts = []
    for i in range(4):
        t = i / 3
        pts.append((x + math.cos(ang) * length * tilt * t, y + math.sin(ang) * length * tilt * t,
                    z + length * (t - droop * t * t * 1.2)))
    for a, b in zip(pts, pts[1:]):
        st = geo.tube(a, b, 0.012, 0.009, 3)
        st.paint(col, r, 0.05, FOLIAGE)
        m.add(st)
    for i, p in enumerate(pts[1:]):
        for side in (-1, 1):
            lf = geo.leaf(length * 0.28 * (1 - i * 0.18), length * 0.14, 0.15)
            lf.at(*p, rz=math.degrees(ang) + side * 55, ry=-25 + droop * 80)
            lf.paint(None, r, 0.1, FOLIAGE, by=lambda f, c=col: mix(c, 'carrot_top_light', 0.4) if f.normal.z > 0.6 else c)
            m.add(lf)
    tip = geo.leaf(length * 0.22, length * 0.12, 0.15).at(*pts[-1], rz=math.degrees(ang), ry=-40 + droop * 80)
    tip.paint(col, r, 0.08, FOLIAGE)
    m.add(tip)


def carrot(stage):
    def build():
        r = random.Random(300 + STAGES.index(stage))
        m = Model(f'carrot_{stage}', 300)
        spots = ridge_spots(4, r, 0.05, inset=0.5)
        if stage == 'seeded':
            seed_mounds(m, r, spots, col='carrot_top_light')
            return [m, plot_catcher()]
        g = GROWTH[stage]
        dead = stage == 'withered'
        for x, y in spots:
            if stage in ('late', 'ripe', 'withered'):
                # the orange shoulder of the root shows above the soil
                top = 0.17 if stage == 'ripe' else 0.11
                rad = 0.16 if stage == 'ripe' else 0.11
                root = geo.prism(7, rad, rad * 0.8, top, bevel=0.02, rot=r.uniform(0, 50))
                root.at(x, y, Z0 - 0.04)
                rc = 'carrot_dark' if dead else 'carrot'
                root.paint(None, r, 0.07, SATIN, by=lambda f, c=rc: mix(c, 'carrot_light', 0.4) if f.normal.z > 0.5 else c)
                m.add(root)
            n = {'early': 4, 'mid': 6, 'late': 7, 'ripe': 8, 'withered': 6}[stage]
            length = 0.25 + 0.6 * g
            col = 'leaf_dead' if dead else ('carrot_top_light' if stage == 'early' else 'carrot_top')
            for k in range(n):
                ang = k / n * 2 * math.pi + r.uniform(-0.3, 0.3)
                _frond(m, r, x, y, Z0 + 0.06, ang, length * r.uniform(0.85, 1.1),
                       col if not dead or k % 2 else 'leaf_dead_dark', droop=0.55 if dead else r.uniform(0.0, 0.12))
        return [m, plot_catcher()]
    return build


# ---------------------------------------------------------------------------- icons

def _mound(m, r, rad=0.55):
    md = geo.prism(8, rad, rad * 0.8, 0.12, bevel=0.03, rot=10)
    md.paint(None, r, 0.06, SOIL, by=lambda f: 'soil_light' if f.normal.z > 0.6 else 'soil')
    m.add(md)


def crop_icon(crop):
    """Market icon: a generous handful of the harvested crop on a little soil mound."""
    def build():
        r = random.Random(400 + len(crop))
        m = Model(f'icon_{crop}', 400)
        _mound(m, r)
        if crop == 'wheat':
            for k in range(16):
                a = k / 16 * 2 * math.pi + (0.2 if k % 2 else 0)
                bx, by = math.cos(a) * 0.12, math.sin(a) * 0.12
                tx, ty = bx * 2.4, by * 2.4
                st = geo.tube((bx, by, 0.1), (tx, ty, 1.0 - (k % 2) * 0.1), 0.035, 0.026, 4)
                st.paint('wheat_dark', r, 0.06, FOLIAGE)
                m.add(st)
                hd = geo.tube((tx, ty, 1.0 - (k % 2) * 0.1), (tx * 1.2, ty * 1.2, 1.36 - (k % 2) * 0.1), 0.1, 0.035, 5, twist=k * 20)
                hd.paint(None, r, 0.1, SATIN, by=lambda f: 'wheat_light' if f.normal.z > 0.3 else 'wheat')
                m.add(hd)
            band = geo.prism(8, 0.17, 0.17, 0.08).at(0, 0, 0.42)
            band.paint('rope', r, 0.05, MATTE)
            m.add(band)
        elif crop == 'strawberry':
            for (x, y, s) in ((-0.12, 0.08, 0.32), (0.2, -0.05, 0.3), (0.0, -0.22, 0.34), (0.05, 0.25, 0.27)):
                _berry(m, r, x, y, 0.08, s, 'berry')
            for k in range(3):
                lf = geo.leaf(0.38, 0.26, 0.15).at(-0.1, 0.25, 0.12, rz=100 + k * 40, ry=-10)
                lf.paint('leaf', r, 0.07, FOLIAGE)
                m.add(lf)
        else:  # carrots lying in a bunch
            for k, (dx, ang) in enumerate(((-0.15, -8), (0.05, 4), (0.25, 14))):
                root = geo.prism(7, 0.13, 0.02, 0.85, rot=k * 20)
                root.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Y'))
                root.at(dx - 0.35, -0.1 + k * 0.14, 0.2, rz=ang - 30)
                root.paint(None, r, 0.08, SATIN, by=lambda f: 'carrot_light' if f.normal.z > 0.4 else 'carrot')
                m.add(root)
                for q in range(3):
                    _frond(m, r, dx - 0.42 - 0.0, -0.1 + k * 0.14 + 0.0, 0.25, math.radians(200 + q * 40 + ang), 0.55, 'carrot_top')
        return [m]
    return build


def bushel_icon(crop):
    """Bushel: a slatted wooden crate heaped with the crop."""
    def build():
        r = random.Random(500 + len(crop))
        m = Model(f'bushel_{crop}', 500)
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
        bot = geo.box(w, d, 0.05).at(0, 0, 0.02)
        bot.paint('wood_dark', r, 0.05, MATTE)
        m.add(bot)
        heap = geo.blob(0.5, 1, (0.85, 0.62, 0.3), r, 0.03).at(0, 0, 0.3)
        hc = {'wheat': 'wheat', 'strawberry': 'berry', 'carrot': 'carrot'}[crop]
        heap.paint(None, r, 0.1, SATIN, by=lambda f: mix(hc, 'wheat_light' if crop == 'wheat' else 'soil_dark', 0.2 if crop == 'wheat' else 0.45))
        m.add(heap)
        spots = [(math.cos(k / 8 * 2 * math.pi) * 0.3, math.sin(k / 8 * 2 * math.pi) * 0.2) for k in range(8)] + [(0.0, 0.0), (-0.12, 0.05), (0.13, -0.05)]
        for k, (x, y) in enumerate(spots):
            a = math.atan2(y, x)
            if crop == 'strawberry':
                _berry(m, r, x, y, 0.4 + (0.1 if k >= 8 else 0), 0.15, 'berry')
            elif crop == 'carrot':
                c = geo.prism(6, 0.07, 0.01, 0.45).at(x, y, 0.45, ry=70, rz=math.degrees(a))
                c.paint('carrot', r, 0.08, SATIN)
                m.add(c)
                lf = geo.leaf(0.25, 0.12).at(x, y, 0.5, rz=math.degrees(a) + 180, ry=-30)
                lf.paint('carrot_top', r, 0.07, FOLIAGE)
                m.add(lf)
            else:
                hd = geo.tube((x, y, 0.45), (x * 1.3, y * 1.3, 0.75), 0.06, 0.025, 5)
                hd.paint('wheat_light', r, 0.08, SATIN)
                m.add(hd)
        return [m]
    return build


ASSETS = []
for _crop, _fn in (('wheat', wheat), ('strawberry', strawberry), ('carrot', carrot)):
    for _st in STAGES:
        ASSETS.append({'key': f'crop.{_crop}.{_st}', 'cat': 'crops', 'fp': (4, 4), 'pivot': 'center', 'layer': 'crop',
                       'build': _fn(_st), 'catcher_z': 0.0})
    ASSETS.append({'key': f'icon.crop.{_crop}', 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon',
                   'build': crop_icon(_crop), 'scale': 2, 'icon_zoom': 2.2})
    ASSETS.append({'key': f'icon.bushel.{_crop}', 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon',
                   'build': bushel_icon(_crop), 'scale': 2, 'icon_zoom': 2.2})
