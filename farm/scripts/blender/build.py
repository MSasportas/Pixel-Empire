"""Batch-render every cozy low-poly sprite for Sunny Acres.

    # with the Blender app (4.2 or newer)
    blender -b --factory-startup -P scripts/blender/build.py -- --out build/lowpoly
    # or with the official bpy module (pip install bpy==4.5.0, Python 3.11)
    python scripts/blender/build.py --out build/lowpoly

Options:
    --only PATTERNS   comma-separated glob patterns of sprite keys (e.g. "crop.wheat.*,animal.*")
    --out DIR         where source renders + metadata go (default build/lowpoly)
    --src-scale N     source render pixels per logical pixel (default 6)
    --samples N       Cycles samples (default 64; OIDN denoises)
    --blend FILE      also save every generated model into one .blend file (Blender source)
    --list            print the sprite keys and exit
    --models-only     with --blend: build every model and save the .blend without rendering

Each sprite gets <out>/src/<key>.png (transparent, high resolution) and <out>/src/<key>.json
(size, pivot, footprint, layer, export scale, animation). scripts/blender/pack_atlas.py turns
those into the game atlas.
"""
from __future__ import annotations

import argparse
import fnmatch
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from lowpoly import rig  # noqa: E402
from lowpoly.registry import all_assets  # noqa: E402


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default=os.path.join(HERE, '..', '..', 'build', 'lowpoly'))
    ap.add_argument('--src-scale', type=int, default=6)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--blend', default='')
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--models-only', action='store_true', help='build the models (for --blend) without rendering')
    return ap.parse_args(argv)


def frames_of(spec):
    """Expand one asset spec into concrete renders: animation frames and the quarter-turned copy."""
    anim = spec.get('anim')
    n = anim['frames'] if anim else 1
    out = []
    for turned in ([False, True] if spec.get('r1') else [False]):
        for i in range(n):
            key = spec['key'] + ('@r1' if turned else '')
            if anim:
                key += f'#{i}'
            out.append((key, i, turned))
    return out


def render_spec(spec, key, frame, turned, args, col, library):
    w, h = spec['fp']
    models = spec['build'](frame=frame) if spec.get('anim') else spec['build']()
    objs = rig.realize(models, col)
    if spec.get('icon_zoom'):
        # icons are modelled around the origin and drawn larger than world scale
        from mathutils import Matrix
        z = spec['icon_zoom']
        for o in objs:
            o.data.transform(Matrix.Translation((w / 2, -h / 2, 0)) @ Matrix.Diagonal((z, z, z, 1)))
    if turned:
        rig.rotate_quarter(objs, w)
        w, h = h, w
    kind = spec.get('kind', 'sprite')
    if kind == 'tile':
        n = spec['period']
        bounds = (-12 * n, -6 * n, 12 * n, 6 * n)
        pivot = Vector((0, 0, 0))
    else:
        pivot = Vector((w / 2, -h / 2, 0)) if spec['pivot'] == 'center' else Vector((w, -h, 0))
        shadow = spec.get('shadow', spec['layer'] != 'ground')
        cz = spec.get('catcher_z', 0.0)
        if shadow:
            objs.append(rig.add_catcher(col, cz))
        pts = rig.frame_points([o for o in objs if not o.is_shadow_catcher], cz if shadow else None)
        bounds = rig.bounds_of(pts, pivot, margin=spec.get('margin', 7 if shadow else 1))
        if spec.get('clip_ground'):
            # ground tiles: exactly the footprint diamond, nothing hangs outside it
            corners = [Vector((0, 0, 0)), Vector((w, 0, 0)), Vector((w, -h, 0)), Vector((0, -h, 0))]
            b2 = rig.bounds_of(corners, pivot, margin=0)
            bounds = (b2[0], min(bounds[1], b2[1]), b2[2], max(bounds[3], b2[3]))
    rig.fit_camera(pivot, bounds, args.src_scale)
    png = os.path.join(args.out, 'src', key + '.png')
    t = time.time()
    if not args.models_only:
        rig.render_to(png)
    minx, miny, maxx, maxy = bounds
    meta = {
        'key': key,
        'base': spec['key'] + ('@r1' if turned else ''),
        'png': os.path.basename(png),
        'logicalWidth': maxx - minx,
        'logicalHeight': maxy - miny,
        'pivot': {'x': round(-minx / (maxx - minx), 5), 'y': round(-miny / (maxy - miny), 5)},
        'pivotMode': spec.get('pivot', 'center'),
        'footprint': {'w': w, 'h': h},
        'layer': spec['layer'],
        'srcScale': args.src_scale,
        'scale': spec.get('scale', 3),
        'kind': kind,
        'category': spec['cat'],
    }
    if spec.get('anim'):
        meta['anim'] = {'frame': frame, **{k: v for k, v in spec['anim'].items()}}
    if not args.models_only:
        rig.write_meta(os.path.join(args.out, 'src', key + '.json'), meta)
    print(f'  {key:42s} {meta["logicalWidth"]:4d}x{meta["logicalHeight"]:<4d} {time.time() - t:5.1f}s', flush=True)

    if library is not None and not turned and frame == 0:
        lib = library.setdefault(spec['cat'], [])
        slot = len(lib)
        for o in objs:
            if o.name.startswith('ShadowCatcher'):
                continue
            o.is_shadow_catcher = False
            col.objects.unlink(o)
            libcol = rig.asset_collection('Library_' + spec['cat'])
            libcol.objects.link(o)
            o.name = spec['key']
            o.location.x += (slot % 8) * 14
            o.location.y -= (slot // 8) * 14
        lib.append(spec['key'])
    rig.clear(col)


def main():
    args = parse_args()
    args.out = os.path.abspath(args.out)
    specs = all_assets()
    pats = [p.strip() for p in args.only.split(',') if p.strip()]
    if pats:
        specs = [s for s in specs if any(fnmatch.fnmatch(s['key'], p) for p in pats)]
    if args.list:
        for s in specs:
            print(s['key'])
        return
    rig.setup(args.samples)
    col = rig.asset_collection('Asset')
    library = {} if args.blend else None
    t0 = time.time()
    n = 0
    for spec in specs:
        for key, frame, turned in frames_of(spec):
            render_spec(spec, key, frame, turned, args, col, library)
            n += 1
    if args.blend:
        for name, c in bpy.data.collections.items():
            if name.startswith('Library_'):
                c.hide_render = True
        os.makedirs(os.path.dirname(os.path.abspath(args.blend)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend), compress=True)
        print('saved', args.blend)
    print(f'rendered {n} sprites in {time.time() - t0:.0f}s')


main()
