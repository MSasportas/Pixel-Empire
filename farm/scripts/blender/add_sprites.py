"""Add newly rendered low-poly sprites to the game without re-rendering the whole catalogue.

    python scripts/blender/build.py --only "building.county_board" --out build/lowpoly-add --src-scale 5 --samples 48
    python3 scripts/blender/add_sprites.py --src build/lowpoly-add/src

A full render takes about 30 minutes and its source renders are not kept in the repository, so new items
are rendered on their own and placed on an extra atlas page (lp-add-<n>.webp). This script also refreshes
the classic atlas page list after `npm run art`, so both art sets stay in step. Running
scripts/blender/pack_atlas.py over a complete render later folds everything back into the normal pages.

Needs Pillow.
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack_atlas import OUT, PAD, PAGE, PUB, export_image, frame_entry, pack  # noqa: E402

PROVENANCE = 'original: procedural Blender model by scripts/blender (asset register ART-003)'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    args = ap.parse_args()
    metas = {}
    for p in sorted(glob.glob(os.path.join(args.src, '*.json'))):
        m = json.load(open(p))
        metas[m['key']] = m
    if not metas:
        sys.exit('no renders found')

    lp_atlas = json.load(open(os.path.join(OUT, 'atlas-lowpoly.json')))
    cl_atlas = json.load(open(os.path.join(OUT, 'atlas-classic.json')))
    lp_man = json.load(open(os.path.join(OUT, 'manifest-lowpoly.json')))
    cl_man = json.load(open(os.path.join(OUT, 'manifest-classic.json')))
    classic_manifest = json.load(open(os.path.join(PUB, 'asset-manifest.json')))
    classic_atlas = json.load(open(os.path.join(PUB, 'atlas', 'farm.json')))

    # drop earlier copies of these sprites from the add-on pages, then rebuild one add-on page
    added = {k for k in metas}
    keep_textures = []
    old_add = {}
    for t in lp_atlas['textures']:
        if os.path.basename(t['image']).startswith('lp-add-'):
            page = Image.open(os.path.join(PUB, t['image'])).convert('RGBA')
            for fr in t['frames']:
                if fr['filename'] not in added:
                    f = fr['frame']
                    old_add[fr['filename']] = page.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        else:
            keep_textures.append(t)
    images = dict(old_add)
    images.update({k: export_image(args.src, m) for k, m in metas.items()})
    pages, place = pack(images)
    for old in glob.glob(os.path.join(OUT, 'lp-add-*.webp')):
        os.remove(old)
    new_textures = []
    for i, keys in enumerate(pages):
        h = max(place[k][2] + images[k].height for k in keys) + PAD
        hh = 1 << (h - 1).bit_length()
        page = Image.new('RGBA', (PAGE, hh), (0, 0, 0, 0))
        frames = []
        for k in keys:
            _, x, y = place[k]
            page.paste(images[k], (x, y))
            frames.append(frame_entry(k, x, y, images[k].width, images[k].height))
        name = f'lp-add-{i}.webp'
        page.save(os.path.join(OUT, name), 'WEBP', quality=90, alpha_quality=100, method=6)
        new_textures.append({'image': f'lowpoly/{name}', 'format': 'RGBA8888', 'size': {'w': PAGE, 'h': hh}, 'scale': 1, 'frames': frames})

    lp_atlas['textures'] = keep_textures + new_textures
    for k, m in metas.items():
        lp_man['sprites'][k] = {
            'key': k, 'atlas': 'farm', 'frame': k,
            'logicalWidth': m['logicalWidth'], 'logicalHeight': m['logicalHeight'],
            'pivot': m['pivot'], 'pivotMode': m['pivotMode'], 'footprint': m['footprint'],
            'layer': m['layer'], 'scale': m['scale'], 'provenance': PROVENANCE,
        }

    # classic set: its own page follows the current classic atlas; every classic sprite record is refreshed
    for t in cl_atlas['textures']:
        if t['image'] == 'atlas/farm.png':
            t['frames'] = [frame_entry(k, v['frame']['x'], v['frame']['y'], v['frame']['w'], v['frame']['h'])
                           for k, v in classic_atlas['frames'].items()]
            t['size'] = classic_atlas['meta']['size']
    cl_man['sprites'].update(classic_manifest['sprites'])

    json.dump(lp_atlas, open(os.path.join(OUT, 'atlas-lowpoly.json'), 'w'), separators=(',', ':'))
    json.dump(cl_atlas, open(os.path.join(OUT, 'atlas-classic.json'), 'w'), separators=(',', ':'))
    json.dump(lp_man, open(os.path.join(OUT, 'manifest-lowpoly.json'), 'w'), indent=1)
    json.dump(cl_man, open(os.path.join(OUT, 'manifest-classic.json'), 'w'), indent=1)
    print(f'added {sorted(metas)} on {len(new_textures)} add-on page(s)')


main()
