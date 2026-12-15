"""Haystack Raids art: the haystack (three fill sizes, where the needles hide), the hay field crop and its icon."""
from __future__ import annotations

import math
import random

from . import geo
from .crops import Z0, ridge_spots
from .geo import FOLIAGE, MATTE, SATIN, Model
from .palette import mix
from .terrain import plot_catcher

# ---------------------------------------------------------------------------- haystack

# How full the stack looks: radius at the base, height, and how many loose straws stick out.
STACK_SIZES = {'s': (1.05, 1.35, 30), 'm': (1.3, 2.05, 46), 'l': (1.45, 2.75, 62)}


def haystack(size):
    def build():
        base_r, height, loose = STACK_SIZES[size]
        r = random.Random(7700 + len(size) + int(base_r * 100))
        m = Model(f'haystack_{size}', 7700)
        cx, cy = 1.5, -1.5
        # a rounded, slightly lumpy dome built from stacked rings so it reads as straw, not a cone
        rings = 6
        z = 0.0
        for k in range(rings):
            t0, t1 = k / rings, (k + 1) / rings
            prof = lambda t: base_r * (math.cos(t * math.pi / 2) ** 0.75) * (1.0 if t < 0.95 else 0.6)
            h = height / rings
            ring = geo.prism(12, max(prof(t0), 0.06), max(prof(t1), 0.04), h, rot=r.uniform(0, 30))
            ring.at(cx + r.uniform(-0.03, 0.03), cy + r.uniform(-0.03, 0.03), z)
            ring.jitter(0.035, r, keep_bottom=(k == 0))
            ring.paint(None, r, 0.09, MATTE,
                       by=lambda f: 'straw_light' if f.normal.z > 0.55 else ('straw' if f.normal.y < -0.2 or f.normal.x < -0.2 else 'straw_dark'))
            m.add(ring)
            z += h
        # a little top knot
        knot = geo.blob(0.16, 1, (1, 1, 0.8), r, 0.02).at(cx, cy, height - 0.02)
        knot.paint('straw_light', r, 0.06, MATTE)
        m.add(knot)
        # loose straws poking out all over
        for _ in range(loose):
            t = r.uniform(0.05, 0.85)
            a = r.uniform(0, 2 * math.pi)
            rad = base_r * (math.cos(t * math.pi / 2) ** 0.75)
            x, y, zz = cx + math.cos(a) * rad, cy + math.sin(a) * rad, t * height
            out = 0.18 + r.uniform(0, 0.12)
            tip = (x + math.cos(a) * out, y + math.sin(a) * out, zz + r.uniform(-0.1, 0.15))
            s = geo.tube((x, y, zz), tip, 0.018, 0.008, 3)
            s.paint(r.choice(['straw_light', 'straw_dark', 'wheat', 'wheat_light']), r, 0.05, MATTE)
            m.add(s)
        # straw scattered on the ground around the base
        for _ in range(int(loose * 0.6)):
            a = r.uniform(0, 2 * math.pi)
            d = base_r + r.uniform(0.0, 0.35)
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
            s = geo.box(0.22, 0.02, 0.015).at(x, y, 0.0, rz=r.uniform(0, 180))
            s.paint(r.choice(['straw', 'straw_dark', 'wheat']), r, 0.05, MATTE)
            m.add(s)
        if size == 'l':
            # a pitchfork leaning on the full stack
            a = math.radians(-115)
            foot = (cx + math.cos(a) * (base_r + 0.35), cy + math.sin(a) * (base_r + 0.35), 0.0)
            top = (cx + math.cos(a) * (base_r * 0.55), cy + math.sin(a) * (base_r * 0.55), height * 0.72)
            handle = geo.tube(foot, top, 0.035, 0.03, 5)
            handle.paint('wood', r, 0.05, MATTE)
            m.add(handle)
            for q in (-1, 0, 1):
                prong = geo.tube((foot[0] + q * 0.06, foot[1], foot[2] + 0.02), (foot[0] + q * 0.07, foot[1] - 0.02, foot[2] - 0.0 + 0.3), 0.012, 0.008, 3)
                prong.paint('metal', r, 0.03, SATIN)
                m.add(prong)
        return [m]
    return build


# ---------------------------------------------------------------------------- hay field

def hay_field():
    """A plot of tall meadow grass, green at the base and turning golden at the tips."""
    r = random.Random(7800)
    m = Model('hay_field', 7800)
    for x, y in ridge_spots(7, r, 0.08, inset=0.3):
        for k in range(7):
            a = k / 7 * 2 * math.pi + r.uniform(-0.3, 0.3)
            h = r.uniform(0.7, 1.05)
            bl = geo.blade(h, 0.09, bend=r.uniform(0.15, 0.35), segments=3, fold=0.25)
            bl.at(x + math.cos(a) * 0.05, y + math.sin(a) * 0.05, Z0, rz=math.degrees(a) + 90, rx=r.uniform(-28, 28))
            col = r.choice(['leaf_light', 'wheat_green', 'wheat_green', 'leaf'])
            bl.paint(None, r, 0.07, FOLIAGE, by=lambda f, c=col: mix(c, 'straw_light', 0.55) if f.normal.z > 0.5 else c)
            m.add(bl)
        # a few seed heads
        for _ in range(2):
            a = r.uniform(0, 2 * math.pi)
            h = r.uniform(0.85, 1.15)
            p0 = (x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, Z0)
            p1 = (p0[0] + math.cos(a) * 0.12, p0[1] + math.sin(a) * 0.12, Z0 + h)
            st = geo.tube(p0, p1, 0.016, 0.01, 3)
            st.paint('wheat_green', r, 0.05, FOLIAGE)
            m.add(st)
            hd = geo.tube(p1, (p1[0] + math.cos(a) * 0.05, p1[1] + math.sin(a) * 0.05, p1[2] + 0.16), 0.04, 0.015, 4)
            hd.paint('straw_light', r, 0.06, SATIN)
            m.add(hd)
    return [m, plot_catcher()]


def hay_icon():
    """Market icon: a tied sheaf of hay."""
    r = random.Random(7900)
    m = Model('icon_hay', 7900)
    for k in range(22):
        a = k / 22 * 2 * math.pi
        bx, by = math.cos(a) * 0.14, math.sin(a) * 0.14
        top = (bx * 1.9 + r.uniform(-0.04, 0.04), by * 1.9 + r.uniform(-0.04, 0.04), 1.25 + r.uniform(-0.08, 0.08))
        foot = (bx * 1.5, by * 1.5, 0.0)
        mid = (bx, by, 0.5)
        for p, q in ((foot, mid), (mid, top)):
            s = geo.tube(p, q, 0.04, 0.035, 4)
            s.paint(r.choice(['straw', 'straw_light', 'straw_dark', 'wheat']), r, 0.06, MATTE)
            m.add(s)
    band = geo.prism(8, 0.2, 0.2, 0.09).at(0, 0, 0.46)
    band.paint('rope', r, 0.05, MATTE)
    m.add(band)
    return [m]


ASSETS = []
for _s in STACK_SIZES:
    ASSETS.append({'key': f'decor.haystack.{_s}', 'cat': 'decor', 'fp': (3, 3), 'pivot': 'front', 'layer': 'upright', 'build': haystack(_s)})
ASSETS.append({'key': 'crop.hay.ripe', 'cat': 'crops', 'fp': (4, 4), 'pivot': 'center', 'layer': 'crop', 'build': hay_field, 'catcher_z': 0.0})
ASSETS.append({'key': 'icon.crop.hay', 'cat': 'icons', 'fp': (1, 1), 'pivot': 'center', 'layer': 'icon', 'build': hay_icon, 'scale': 2, 'icon_zoom': 2.2})
