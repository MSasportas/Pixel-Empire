"""The farmer avatar: straw hat, red shirt, denim overalls, boots. Faces -Y (front-left)."""
from __future__ import annotations

import random

from . import geo
from .geo import MATTE, SATIN, Model


def farmer():
    r = random.Random(2000)
    m = Model('farmer', 2000)
    cx, cy = 0.5, -0.5
    for sx in (-0.13, 0.13):
        boot = geo.box(0.17, 0.26, 0.16, bevel=0.04).at(cx + sx, cy - 0.04, 0)
        boot.paint('boot', r, 0.05, MATTE)
        m.add(boot)
        leg = geo.prism(6, 0.095, 0.11, 0.6, rot=15).at(cx + sx, cy, 0.14)
        leg.paint('denim', r, 0.05, MATTE)
        m.add(leg)
    hips = geo.box(0.42, 0.28, 0.22, bevel=0.06).at(cx, cy, 0.68)
    hips.paint('denim', r, 0.05, MATTE)
    m.add(hips)
    torso = geo.box(0.46, 0.3, 0.55, bevel=0.09).at(cx, cy, 0.84)
    torso.taper(1.08)
    torso.paint('shirt', r, 0.05, MATTE)
    m.add(torso)
    bib = geo.box(0.32, 0.04, 0.34, bevel=0.015).at(cx, cy - 0.165, 0.84)
    bib.paint('denim', r, 0.04, MATTE)
    m.add(bib)
    for sx in (-0.11, 0.11):
        strap = geo.box(0.06, 0.04, 0.24).at(cx + sx, cy - 0.17, 1.15)
        strap.paint('denim', r, 0.04, MATTE)
        m.add(strap)
        btn = geo.blob(0.025, 0).at(cx + sx, cy - 0.2, 1.16)
        btn.paint('petal_yellow', r, 0.02, SATIN)
        m.add(btn)
    for sx in (-1, 1):
        arm = geo.tube((cx + sx * 0.26, cy, 1.32), (cx + sx * 0.32, cy - 0.06, 0.92), 0.08, 0.07, 6)
        arm.paint('shirt', r, 0.05, MATTE)
        m.add(arm)
        hand = geo.blob(0.07, 0, (1, 1, 1.1)).at(cx + sx * 0.33, cy - 0.07, 0.86)
        hand.paint('skin', r, 0.04, MATTE)
        m.add(hand)
    neck = geo.prism(6, 0.07, 0.07, 0.08).at(cx, cy, 1.37)
    neck.paint('skin', r, 0.04, MATTE)
    m.add(neck)
    head = geo.blob(0.2, 1, (1, 0.95, 1.05), r, 0.006).at(cx, cy - 0.01, 1.6)
    head.paint('skin', r, 0.04, MATTE)
    m.add(head)
    for sx in (-0.07, 0.07):
        ey = geo.blob(0.025, 0).at(cx + sx, cy - 0.19, 1.63)
        ey.paint('eye', r, 0.02, SATIN)
        m.add(ey)
    nose = geo.blob(0.035, 0).at(cx, cy - 0.21, 1.57)
    nose.paint('cow_pink', r, 0.03, MATTE)
    m.add(nose)
    hair = geo.blob(0.2, 1, (1.02, 0.98, 0.5), r, 0.01).at(cx, cy + 0.04, 1.66)
    hair.paint('hair', r, 0.05, MATTE)
    m.add(hair)
    brim = geo.prism(10, 0.42, 0.4, 0.04, rot=9).at(cx, cy, 1.74)
    brim.paint('hat_straw', r, 0.05, MATTE)
    m.add(brim)
    crown = geo.prism(8, 0.22, 0.18, 0.2, bevel=0.03, rot=22).at(cx, cy, 1.76)
    crown.paint('hat_straw', r, 0.05, MATTE)
    m.add(crown)
    band = geo.prism(8, 0.225, 0.215, 0.05, rot=22).at(cx, cy, 1.79)
    band.paint('shirt', r, 0.04, MATTE)
    m.add(band)
    return [m]


ASSETS = [
    {'key': 'avatar.farmer', 'cat': 'characters', 'fp': (1, 1), 'pivot': 'front', 'layer': 'upright', 'build': farmer},
]
