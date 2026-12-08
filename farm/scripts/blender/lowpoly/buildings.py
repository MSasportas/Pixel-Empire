"""Buildings: an original timber barn (gambrel roof, board-and-batten walls, stone plinth,
hayloft, cupola) and a cottage farmhouse (clapboard walls, porch, dormer, chimney).

Fronts face -Y (the lit, front-left side in the game view); the +X side is the shaded
front-right. The quarter-turned copy the game uses for rotation comes from rig.rotate_quarter.
"""
from __future__ import annotations

import math
import random

from . import geo
from .geo import GLASS, MATTE, SATIN, Model
from .palette import mix


# ---------------------------------------------------------------------------- shared details

def face_box(face, plane, u, z, w, h, d, proud=0.0):
    """Box of width w (along the wall), height h, thickness d on a wall.
    face 'front': wall plane y=plane, u along X. face 'side': wall plane x=plane, u along Y."""
    if face == 'front':
        return geo.box(w, d, h).at(u, plane - d / 2 + proud, z)
    return geo.box(d, w, h).at(plane + d / 2 - proud, u, z)


def framed_opening(m, r, face, plane, u, z, w, h, trim='paint_white', glass=True, cross=True, sill=True, shutters=None, box_flowers=False):
    """A window: dark recess, glass, a chunky painted frame, muntins, optional shutters and a flower box."""
    t = 0.09
    rec = face_box(face, plane, u, z, w, h, 0.04)
    rec.paint('window_dark', r, 0.03, MATTE)
    m.add(rec)
    if glass:
        g = face_box(face, plane, u, z + 0.03, w - 0.06, h - 0.06, 0.05)
        g.paint(None, r, 0.05, GLASS, by=lambda f: mix('window', 'window_glow', 0.15))
        m.add(g)
    for (du, dz, ww, hh) in ((0, -t / 2, w + 2 * t, t), (0, h - t / 2, w + 2 * t, t), (-(w + t) / 2, 0, t, h), ((w + t) / 2, 0, t, h)):
        fr = face_box(face, plane, u + du, z + dz, ww, hh, 0.1)
        fr.chamfer(0.015)
        fr.paint(trim, r, 0.04, SATIN)
        m.add(fr)
    if cross:
        for (du, dz, ww, hh) in ((0, h / 2 - 0.025, w, 0.05), (0, 0, 0.05, h)):
            c = face_box(face, plane, u + du, z + dz, ww, hh, 0.08)
            c.paint(trim, r, 0.03, SATIN)
            m.add(c)
    if sill:
        s = face_box(face, plane, u, z - 0.13, w + 0.34, 0.08, 0.2)
        s.chamfer(0.02)
        s.paint(trim, r, 0.04, SATIN)
        m.add(s)
    if shutters:
        for side in (-1, 1):
            sh = face_box(face, plane, u + side * (w / 2 + t + 0.2), z, 0.32, h, 0.07)
            sh.chamfer(0.015)
            sh.paint(shutters, r, 0.06, SATIN)
            m.add(sh)
            for k in range(3):
                sl = face_box(face, plane, u + side * (w / 2 + t + 0.2), z + 0.12 + k * h / 3, 0.26, 0.04, 0.1)
                sl.paint(mix(shutters, '#000000', 0.15), r, 0.04, SATIN)
                m.add(sl)
    if box_flowers:
        bx = face_box(face, plane, u, z - 0.36, w + 0.1, 0.24, 0.26)
        bx.chamfer(0.02)
        bx.paint('wood', r, 0.06, MATTE)
        m.add(bx)
        for k in range(6):
            uu = u - w / 2 + 0.08 + k * (w - 0.16) / 5
            if face == 'front':
                fl = geo.blob(0.09, 0, (1, 1, 0.8), r, 0.015).at(uu, plane - 0.2, z - 0.08)
            else:
                fl = geo.blob(0.09, 0, (1, 1, 0.8), r, 0.015).at(plane + 0.2, uu, z - 0.08)
            fl.paint(['petal_pink', 'petal_white', 'berry_light', 'petal_yellow'][k % 4] if k % 2 == 0 else 'leaf_light', r, 0.05, MATTE)
            m.add(fl)


def slope_strips(m, r, x0, z0, x1, z1, y0, y1, color, n=4, thick=0.05, face_up=True):
    """Shingle courses: thin strips laid along Y on a roof slope from (x0,z0) to (x1,z1)."""
    ang = math.atan2(z1 - z0, x1 - x0)
    length = math.hypot(x1 - x0, z1 - z0)
    for k in range(1, n + 1):
        t = k / (n + 0.5)
        x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
        nx, nz = -math.sin(ang), math.cos(ang)
        s = geo.box(length / (n + 1) * 0.9, y1 - y0, thick, center_z=True)
        s.chamfer(0.015)
        s.at(x + nx * 0.02, (y0 + y1) / 2, z + nz * 0.02, ry=-math.degrees(ang))
        s.paint(color, r, 0.05, MATTE)
        m.add(s)


# ---------------------------------------------------------------------------- barn

def barn():
    r = random.Random(800)
    m = Model('barn', 800)
    X0, X1 = 1.1, 6.9            # gable width (X)
    YB, YF = -0.95, -5.55       # back and front walls (front faces -Y)
    W = X1 - X0
    EAVE, KNEE, RIDGE = 2.9, 4.45, 5.35
    kx = 1.05                   # gambrel knee inset
    cx = (X0 + X1) / 2
    depth = YB - YF

    # stone plinth with individual blocks on the two visible faces
    pl = geo.box(W + 0.3, depth + 0.3, 0.32, bevel=0.06).at(cx, (YB + YF) / 2, 0)
    pl.paint('stone_dark', r, 0.05, MATTE)
    m.add(pl)
    u = X0 - 0.1
    while u < X1 + 0.1:
        bw = r.uniform(0.45, 0.75)
        st = geo.box(min(bw, X1 + 0.15 - u) - 0.05, 0.12, r.uniform(0.24, 0.3), bevel=0.04).at(u + bw / 2, YF - 0.16, 0.02)
        st.paint(r.choice(['stone', 'stone_light', 'stone_warm']), r, 0.05, MATTE)
        m.add(st)
        u += bw
    v = YF - 0.1
    while v < YB + 0.1:
        bw = r.uniform(0.45, 0.75)
        st = geo.box(0.12, min(bw, YB + 0.15 - v) - 0.05, r.uniform(0.24, 0.3), bevel=0.04).at(X1 + 0.16, v + bw / 2, 0.02)
        st.paint(r.choice(['stone', 'stone_light', 'stone_warm']), r, 0.05, MATTE)
        m.add(st)
        v += bw

    # walls: one gambrel-profile prism
    prof = [(X0, 0.3), (X1, 0.3), (X1, EAVE), (X1 - kx, KNEE), (cx, RIDGE), (X0 + kx, KNEE), (X0, EAVE)]
    body = geo.extrude_profile(prof, depth).at(0, (YB + YF) / 2, 0)
    body.paint(None, r, 0.04, MATTE, by=lambda f: 'barn_red' if abs(f.normal.y) > 0.5 else 'barn_red_dark')
    m.add(body)
    # board-and-batten: vertical battens on both visible walls
    x = X0 + 0.25
    while x < X1 - 0.1:
        top = EAVE if x < X0 + kx or x > X1 - kx else (KNEE + (RIDGE - KNEE) * (1 - abs(x - cx) / (cx - X0 - kx)) if abs(x - cx) < cx - X0 - kx else KNEE)
        if X0 + 0.05 < x < X0 + kx:
            top = EAVE + (KNEE - EAVE) * (x - X0) / kx
        if X1 - kx < x < X1 - 0.05:
            top = EAVE + (KNEE - EAVE) * (X1 - x) / kx
        bt = geo.box(0.07, 0.05, top - 0.45).at(x, YF - 0.025, 0.32)
        bt.paint('barn_red_light', r, 0.05, MATTE)
        m.add(bt)
        x += 0.42
    y = YF + 0.3
    while y < YB - 0.1:
        for xx, sgn in ((X1, 1), (X0, -1)):
            bt = geo.box(0.05, 0.07, EAVE - 0.4).at(xx + sgn * 0.025, y, 0.32)
            bt.paint('barn_red' if sgn > 0 else 'barn_red_light', r, 0.05, MATTE)
            m.add(bt)
        y += 0.42
    v = YF - 0.1
    while v < YB + 0.1:
        bw = r.uniform(0.45, 0.75)
        st = geo.box(0.12, min(bw, YB + 0.15 - v) - 0.05, r.uniform(0.24, 0.3), bevel=0.04).at(X0 - 0.16, v + bw / 2, 0.02)
        st.paint(r.choice(['stone', 'stone_light', 'stone_warm']), r, 0.05, MATTE)
        m.add(st)
        v += bw
    for yy in (YF + 1.2, YF + 3.5):
        framed_opening(m, r, 'side', X0 - 0.12, yy, 1.35, 0.85, 0.85)
    # small side door on the -X wall
    sd = geo.box(0.1, 0.9, 1.75).at(X0 - 0.05, YF + 2.35, 0.32)
    sd.paint('wood', r, 0.05, MATTE)
    m.add(sd)
    for k in range(4):
        pl = geo.box(0.03, 0.02, 1.7).at(X0 - 0.11, YF + 2.0 + k * 0.23, 0.34)
        pl.paint('wood_dark', r, 0.04, MATTE)
        m.add(pl)
    for (yy, zz, ww, hh) in ((YF + 2.35, 2.12, 1.1, 0.12), (YF + 1.85, 0.32, 0.12, 1.9), (YF + 2.85, 0.32, 0.12, 1.9)):
        fr = geo.box(0.12, ww, hh, bevel=0.015).at(X0 - 0.1, yy, zz)
        fr.paint('paint_white', r, 0.03, SATIN)
        m.add(fr)
    for (xx, yy) in ((X0, YB),):
        cb = geo.box(0.16, 0.16, EAVE - 0.3, bevel=0.02).at(xx, yy, 0.3)
        cb.paint('paint_white', r, 0.04, SATIN)
        m.add(cb)

    # trim: corner boards and an eave band
    for (xx, yy) in ((X0, YF), (X1, YF), (X1, YB)):
        cb = geo.box(0.16, 0.16, EAVE - 0.3, bevel=0.02).at(xx, yy, 0.3)
        cb.paint('paint_white', r, 0.04, SATIN)
        m.add(cb)
    band = geo.box(W + 0.12, 0.1, 0.14, bevel=0.02).at(cx, YF - 0.05, EAVE - 0.55)
    band.paint('paint_white', r, 0.04, SATIN)
    m.add(band)

    # main double doors with a white X-braced frame
    dw, dh = 2.4, 2.35
    rec = geo.box(dw, 0.06, dh).at(cx, YF - 0.03, 0.32)
    rec.paint('barn_red_dark', r, 0.03, MATTE)
    m.add(rec)
    for side in (-1, 1):
        lc = cx + side * dw / 4
        # timber leaves: vertical planks, a Z brace and black iron strap hinges
        n = 4
        for k in range(n):
            pw = (dw / 2 - 0.08) / n
            pl = geo.box(pw - 0.02, 0.1, dh - 0.1, bevel=0.012).at(lc - (dw / 2 - 0.08) / 2 + pw * (k + 0.5), YF - 0.08, 0.34)
            pl.paint('wood_light' if (k + side) % 2 else 'wood', r, 0.07, MATTE)
            m.add(pl)
        for zz in (0.55, 0.32 + dh - 0.4):
            rl = geo.box(dw / 2 - 0.12, 0.1, 0.16, bevel=0.015).at(lc, YF - 0.16, zz)
            rl.paint('wood_dark', r, 0.05, MATTE)
            m.add(rl)
        ln = math.hypot(dw / 2 - 0.3, dh - 1.05)
        ang = math.degrees(math.atan2(dh - 1.05, dw / 2 - 0.3)) * side
        br = geo.box(ln, 0.1, 0.14, center_z=True).at(lc, YF - 0.17, 0.32 + dh / 2, ry=-ang)
        br.paint('wood_dark', r, 0.05, MATTE)
        m.add(br)
        for zz in (0.6, 0.32 + dh - 0.35):
            hg = geo.box(dw / 2 * 0.55, 0.04, 0.08).at(cx + side * (dw / 2 - dw / 2 * 0.3), YF - 0.23, zz)
            hg.paint('metal_dark', r, 0.03, SATIN)
            m.add(hg)
    # white trim frame around the doorway
    for (du, dz, ww, hh) in ((0, dh - 0.02, dw + 0.3, 0.16), (-dw / 2 - 0.08, 0, 0.16, dh + 0.1), (dw / 2 + 0.08, 0, 0.16, dh + 0.1)):
        fr = geo.box(ww, 0.12, hh, bevel=0.015).at(cx + du, YF - 0.06, 0.32 + dz)
        fr.paint('paint_white', r, 0.03, SATIN)
        m.add(fr)
    # door rail
    rail = geo.box(dw * 2.0, 0.08, 0.08).at(cx + dw * 0.25, YF - 0.2, 0.32 + dh + 0.08)
    rail.paint('metal_dark', r, 0.03, SATIN)
    m.add(rail)

    # hayloft door, pulley beam and a dangling rope
    hz = EAVE + 0.2
    framed_opening(m, r, 'front', YF, cx, hz, 1.0, 1.05, glass=False, cross=False, sill=False)
    for k in range(3):
        pl = geo.box(0.31, 0.08, 1.0, bevel=0.01).at(cx - 0.33 + k * 0.33, YF - 0.06, hz + 0.02)
        pl.paint('wood_light' if k % 2 else 'wood', r, 0.06, MATTE)
        m.add(pl)
    hay = geo.blob(0.3, 0, (1.4, 0.5, 0.5), r, 0.03).at(cx + 0.2, YF - 0.1, hz + 0.05)
    hay.paint('straw', r, 0.08, MATTE)
    m.add(hay)
    beam = geo.box(0.18, 0.9, 0.18, bevel=0.03).at(cx, YF - 0.35, RIDGE - 0.45)
    beam.paint('wood_dark', r, 0.05, MATTE)
    m.add(beam)
    rope = geo.tube((cx, YF - 0.72, RIDGE - 0.45), (cx, YF - 0.72, hz - 0.1), 0.025, 0.025, 4)
    rope.paint('rope', r, 0.05, MATTE)
    m.add(rope)
    hook = geo.box(0.12, 0.04, 0.14).at(cx, YF - 0.72, hz - 0.22)
    hook.paint('metal_dark', r, 0.03, SATIN)
    m.add(hook)

    # side windows on the shaded long wall
    for yy in (YF + 1.2, YF + 2.35, YF + 3.5):
        framed_opening(m, r, 'side', X1, yy, 1.35, 0.85, 0.85)

    # roof: thick gambrel shell with overhangs, then shingle courses
    ov = 0.32
    outer = [(X0 - 0.4, EAVE - 0.18), (X0 + kx - 0.12, KNEE + 0.16), (cx, RIDGE + 0.22), (X1 - kx + 0.12, KNEE + 0.16), (X1 + 0.4, EAVE - 0.18)]
    inner = [(X1 + 0.18, EAVE - 0.18), (X1 - kx + 0.02, KNEE - 0.04), (cx, RIDGE + 0.0), (X0 + kx - 0.02, KNEE - 0.04), (X0 - 0.18, EAVE - 0.18)]
    roof = geo.extrude_profile(outer + inner, depth + 2 * ov).at(0, (YB + YF) / 2, 0)
    roof.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_slate_light' if f.normal.z > 0.75 else ('roof_slate' if f.normal.z > 0.2 else 'roof_slate_dark'))
    m.add(roof)
    y0, y1 = YF - ov + 0.02, YB + ov - 0.02
    for a, b, n in ((outer[0], outer[1], 4), (outer[1], outer[2], 3), (outer[3], outer[2], 3), (outer[4], outer[3], 4)):
        slope_strips(m, r, a[0], a[1], b[0], b[1], y0, y1, 'roof_slate_dark', n=n)
    # white fascia along the front gable edge
    for a, b in zip(outer, outer[1:]):
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        fa = geo.box(ln + 0.06, 0.1, 0.16, center_z=True).at((a[0] + b[0]) / 2, YF - ov - 0.04, (a[1] + b[1]) / 2 - 0.05, ry=-ang)
        fa.paint('paint_white', r, 0.03, SATIN)
        m.add(fa)
    ridge_cap = geo.box(0.26, depth + 2 * ov + 0.04, 0.14, bevel=0.04).at(cx, (YB + YF) / 2, RIDGE + 0.15)
    ridge_cap.paint('roof_slate_dark', r, 0.04, MATTE)
    m.add(ridge_cap)

    # cupola with louvres and a little weather vane
    cy = (YB + YF) / 2
    cz = RIDGE + 0.12
    cu = geo.box(0.85, 0.85, 0.75, bevel=0.03).at(cx, cy, cz)
    cu.paint('paint_white', r, 0.04, SATIN)
    m.add(cu)
    for k in range(3):
        lv = geo.box(0.6, 0.05, 0.06).at(cx, cy - 0.45, cz + 0.17 + k * 0.17)
        lv.paint('roof_slate_dark', r, 0.03, MATTE)
        m.add(lv)
        lv2 = geo.box(0.05, 0.6, 0.06).at(cx + 0.45, cy, cz + 0.17 + k * 0.17)
        lv2.paint('roof_slate_dark', r, 0.03, MATTE)
        m.add(lv2)
    cap = geo.prism(4, 0.78, 0.02, 0.6, rot=45).at(cx, cy, cz + 0.75)
    cap.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_slate_light' if f.normal.z > 0.5 and f.normal.y < 0 else 'roof_slate')
    m.add(cap)
    pole = geo.tube((cx, cy, cz + 1.3), (cx, cy, cz + 1.9), 0.025, 0.02, 4)
    pole.paint('metal_dark', r, 0.03, SATIN)
    m.add(pole)
    arrow = geo.box(0.55, 0.04, 0.06).at(cx, cy, cz + 1.72, rz=-20)
    arrow.paint('metal_dark', r, 0.03, SATIN)
    m.add(arrow)
    tip = geo.prism(3, 0.1, 0.0, 0.04, rot=0).at(cx, cy, cz + 1.7, rz=-20)
    tip.paint('metal_dark', r, 0.03, SATIN)
    m.add(tip)

    # worn earth apron in front of the doors
    ap = geo.ngon_slab([(cx - 1.5, YF - 0.25), (cx + 1.5, YF - 0.25), (cx + 1.2, YF - 1.05), (cx - 1.2, YF - 1.05)], 0.0, 0.03, bevel=0.01)
    ap.paint('dirt', r, 0.06, MATTE)
    m.add(ap)
    return [m]


# ---------------------------------------------------------------------------- farmhouse

def farmhouse():
    r = random.Random(900)
    m = Model('farmhouse', 900)
    X0, X1 = 0.9, 5.1          # long front wall along X
    YB, YF = -0.85, -4.25      # front faces -Y; a porch sits in front of it
    EAVE, RIDGE = 2.75, 4.65
    cy = (YB + YF) / 2
    W, D = X1 - X0, YB - YF

    fnd = geo.box(W + 0.24, D + 0.24, 0.35, bevel=0.05).at((X0 + X1) / 2, cy, 0)
    fnd.paint('stone', r, 0.06, MATTE)
    m.add(fnd)
    # gable ends face +X / -X: profile in Y-Z extruded along X
    prof = [(YF, 0.3), (YB, 0.3), (YB, EAVE), (cy, RIDGE), (YF, EAVE)]
    body = geo.extrude_profile([(y, z) for y, z in prof], W)
    body.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Z'))
    body.at((X0 + X1) / 2, 0, 0)
    body.paint(None, r, 0.04, MATTE, by=lambda f: 'house_wall' if f.normal.y < -0.5 else 'house_wall_dark')
    m.add(body)
    # clapboard lines on both visible walls
    for k in range(9):
        z = 0.45 + k * 0.27
        cb = geo.box(W + 0.02, 0.04, 0.05).at((X0 + X1) / 2, YF - 0.02, z)
        cb.paint('house_wall_dark', r, 0.03, MATTE)
        m.add(cb)
        sd = geo.box(0.04, D + 0.02, 0.05).at(X1 + 0.02, cy, z)
        sd.paint('house_wall_dark', r, 0.03, MATTE)
        m.add(sd)
    for k in range(5):  # clapboard on the gable triangle
        z = EAVE + 0.15 + k * 0.3
        half = (RIDGE - z) / (RIDGE - EAVE) * D / 2
        if half > 0.15:
            sd = geo.box(0.04, half * 2, 0.05).at(X1 + 0.02, cy, z)
            sd.paint('house_wall_dark', r, 0.03, MATTE)
            m.add(sd)
    for (xx, yy) in ((X0, YF), (X1, YF), (X1, YB)):
        cb = geo.box(0.15, 0.15, EAVE - 0.3, bevel=0.02).at(xx, yy, 0.3)
        cb.paint('house_trim', r, 0.03, SATIN)
        m.add(cb)

    # front: door in the middle, two shuttered windows with flower boxes
    dx = (X0 + X1) / 2 + 0.25
    framed_opening(m, r, 'front', YF, dx, 0.36, 0.8, 1.55, trim='house_trim', glass=False, cross=False, sill=False)
    door = geo.box(0.72, 0.08, 1.5).at(dx, YF - 0.06, 0.37)
    door.paint('door_blue', r, 0.04, SATIN)
    m.add(door)
    for k in range(2):
        pn = geo.box(0.5, 0.05, 0.55).at(dx, YF - 0.11, 0.48 + k * 0.7)
        pn.paint(mix('door_blue', '#000000', 0.1), r, 0.03, SATIN)
        m.add(pn)
    knob = geo.blob(0.05, 0).at(dx + 0.24, YF - 0.13, 1.1)
    knob.paint('petal_yellow', r, 0.02, SATIN)
    m.add(knob)
    for wx in (X0 + 0.85, X1 - 0.85 + 0.25):
        if abs(wx - dx) < 0.9:
            continue
        framed_opening(m, r, 'front', YF, wx, 0.95, 0.75, 1.0, trim='house_trim', shutters='shutter', box_flowers=True)
    # upstairs: a dormer on the front roof slope
    # side (+X gable end): two windows and a round attic vent
    framed_opening(m, r, 'side', X1, cy - 0.75, 0.95, 0.7, 1.0, trim='house_trim', shutters='shutter')
    framed_opening(m, r, 'side', X1, cy + 0.85, 0.95, 0.7, 1.0, trim='house_trim', shutters='shutter')
    framed_opening(m, r, 'side', X1, cy, EAVE + 0.3, 0.6, 0.7, trim='house_trim')

    # roof: overhanging gable roof with tile courses, ridge along X
    ov_x, ov_y = 0.3, 0.42
    outer = [(YF - ov_y, EAVE - 0.28), (cy, RIDGE + 0.22), (YB + ov_y, EAVE - 0.28)]
    inner = [(YB + ov_y - 0.05, EAVE - 0.48), (cy, RIDGE + 0.0), (YF - ov_y + 0.05, EAVE - 0.48)]
    roof = geo.extrude_profile([(y, z) for y, z in outer + inner], W + 2 * ov_x)
    roof.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Z'))
    roof.at((X0 + X1) / 2, 0, 0)
    roof.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_terracotta_light' if f.normal.z > 0.6 and f.normal.y < 0 else ('roof_terracotta' if f.normal.z > 0.2 else 'roof_terracotta_dark'))
    m.add(roof)
    # tile courses on the visible front slope
    a, b = outer[0], outer[1]
    ang = math.atan2(b[1] - a[1], -(b[0] - a[0]))
    for k in range(1, 6):
        t = k / 6.2
        y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        st = geo.box(W + 2 * ov_x, 0.36, 0.05, center_z=True)
        st.chamfer(0.015)
        st.at((X0 + X1) / 2, y - 0.03, z + 0.03, rx=-math.degrees(ang))
        st.paint('roof_terracotta_dark', r, 0.05, MATTE)
        m.add(st)
    rc = geo.box(W + 2 * ov_x + 0.04, 0.24, 0.14, bevel=0.04).at((X0 + X1) / 2, cy, RIDGE + 0.15)
    rc.paint('roof_terracotta_dark', r, 0.04, MATTE)
    m.add(rc)
    # bargeboards on the +X gable
    for (pa, pb) in ((outer[0], outer[1]), (outer[1], outer[2])):
        ln = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
        angd = math.degrees(math.atan2(pb[1] - pa[1], pb[0] - pa[0]))
        bb = geo.box(0.1, ln + 0.05, 0.16, center_z=True).at(X1 + ov_x + 0.04, (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - 0.06, rx=angd)
        bb.paint('house_trim', r, 0.03, SATIN)
        m.add(bb)

    # dormer
    dx2 = X0 + 1.25
    dz = EAVE + 0.55
    dyf = YF + 0.55
    dor = geo.box(1.0, 0.9, 0.95).at(dx2, dyf + 0.45, dz)
    dor.paint('house_wall', r, 0.04, MATTE)
    m.add(dor)
    framed_opening(m, r, 'front', dyf, dx2, dz + 0.15, 0.5, 0.55, trim='house_trim', sill=False)
    droof = geo.extrude_profile([(dx2 - 0.68, dz + 0.85), (dx2, dz + 1.38), (dx2 + 0.68, dz + 0.85), (dx2 + 0.55, dz + 0.85), (dx2, dz + 1.22), (dx2 - 0.55, dz + 0.85)], 1.2)
    droof.at(0, dyf + 0.45, 0)
    droof.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_terracotta_light' if f.normal.z > 0.5 and f.normal.x < 0 else 'roof_terracotta')
    m.add(droof)

    # chimney (stone, back-left so it shows over the ridge)
    chx, chy = X0 - 0.38, cy + 0.65
    ch = geo.box(0.7, 0.8, 0.2 + 1.9, bevel=0.04).at(chx, chy, 0)
    ch.paint(None, r, 0.08, MATTE, by=lambda f: r.choice(['stone', 'stone_warm', 'stone_dark']))
    m.add(ch)
    ch2 = geo.box(0.5, 0.56, RIDGE + 0.55 - 2.1, bevel=0.03).at(chx + 0.05, chy, 2.1)
    ch2.paint(None, r, 0.08, MATTE, by=lambda f: r.choice(['stone', 'stone_warm', 'brick']))
    m.add(ch2)
    cap = geo.box(0.66, 0.7, 0.12, bevel=0.03).at(chx + 0.05, chy, RIDGE + 0.55)
    cap.paint('stone_dark', r, 0.04, MATTE)
    m.add(cap)
    framed_opening(m, r, 'side', X0 - 0.12, cy - 0.8, 0.95, 0.7, 1.0, trim='house_trim', shutters='shutter')
    framed_opening(m, r, 'side', X0 - 0.12, cy - 0.2, EAVE + 0.35, 0.5, 0.6, trim='house_trim')
    for k in range(9):
        z = 0.45 + k * 0.27
        sd = geo.box(0.04, D + 0.02, 0.05).at(X0 - 0.02, cy, z)
        sd.paint('house_wall_dark', r, 0.03, MATTE)
        m.add(sd)

    # porch: plank deck, posts, a shed roof, steps
    py0, py1 = YF - 1.05, YF
    px0, px1 = X0 + 0.15, X1 - 0.15
    deck = geo.box(px1 - px0, py1 - py0, 0.32, bevel=0.03).at((px0 + px1) / 2, (py0 + py1) / 2, 0)
    deck.paint('wood', r, 0.05, MATTE)
    m.add(deck)
    for k in range(7):
        pl = geo.box(px1 - px0 - 0.04, 0.13, 0.03).at((px0 + px1) / 2, py0 + 0.08 + k * 0.15, 0.32)
        pl.paint('wood_light' if k % 2 else 'wood', r, 0.06, MATTE)
        m.add(pl)
    for k in range(2):
        stp = geo.box(0.95, 0.32, 0.3 - k * 0.14, bevel=0.02).at(dx, py0 - 0.16 - k * 0.3, 0)
        stp.paint('wood_dark', r, 0.05, MATTE)
        m.add(stp)
    for xx in (px0 + 0.1, dx - 0.6, dx + 0.6, px1 - 0.1):
        post = geo.box(0.13, 0.13, 2.05, bevel=0.025).at(xx, py0 + 0.1, 0.32)
        post.paint('house_trim', r, 0.03, SATIN)
        m.add(post)
    for xx0, xx1 in ((px0 + 0.1, dx - 0.6), (dx + 0.6, px1 - 0.1)):
        rl = geo.box(xx1 - xx0, 0.07, 0.07).at((xx0 + xx1) / 2, py0 + 0.1, 0.95)
        rl.paint('house_trim', r, 0.03, SATIN)
        m.add(rl)
        n = int((xx1 - xx0) / 0.2)
        for k in range(1, n):
            bal = geo.box(0.04, 0.04, 0.62).at(xx0 + k * (xx1 - xx0) / n, py0 + 0.1, 0.33)
            bal.paint('house_trim', r, 0.02, SATIN)
            m.add(bal)
    proof = geo.extrude_profile([(py0 - 0.25, 2.3), (py1 + 0.05, 2.75), (py1 + 0.05, 2.63), (py0 - 0.25, 2.18)], px1 - px0 + 0.3)
    proof.transform(geo.Matrix.Rotation(math.radians(90), 4, 'Z'))
    proof.at((px0 + px1) / 2, 0, 0)
    proof.paint(None, r, 0.05, MATTE, by=lambda f: 'roof_terracotta_light' if f.normal.z > 0.5 else 'roof_terracotta_dark')
    m.add(proof)
    # a potted plant and a bench-like seat on the porch
    pot = geo.prism(6, 0.16, 0.2, 0.28, bevel=0.02).at(px1 - 0.4, py0 + 0.45, 0.35)
    pot.paint('brick', r, 0.05, MATTE)
    m.add(pot)
    bush = geo.blob(0.25, 1, (1, 1, 0.9), r, 0.02).at(px1 - 0.4, py0 + 0.45, 0.78)
    bush.paint(None, r, 0.06, MATTE, by=lambda f: 'leaf_light' if f.normal.z > 0.4 else 'leaf')
    m.add(bush)
    # shrubs along the side wall
    for yy in (YF + 0.7, YB - 0.6):
        sh = geo.blob(0.38, 1, (1, 1, 0.8), r, 0.03).at(X1 + 0.45, yy, 0.25)
        sh.paint(None, r, 0.06, MATTE, by=lambda f: 'leaf_light' if f.normal.z > 0.4 else 'leaf_dark')
        m.add(sh)
    return [m]


ASSETS = [
    {'key': 'building.barn', 'cat': 'buildings', 'fp': (8, 6), 'pivot': 'front', 'layer': 'upright', 'build': barn, 'r1': True},
    {'key': 'building.farmhouse', 'cat': 'buildings', 'fp': (6, 6), 'pivot': 'front', 'layer': 'upright', 'build': farmhouse, 'r1': True},
]
