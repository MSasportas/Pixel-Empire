"""Turn the Blender source renders into game-ready assets.

    python3 scripts/blender/pack_atlas.py [--src build/lowpoly/src]

* downsamples each high-resolution render to its export scale (Lanczos),
* softly fades shadow pixels at the picture edge so no box outline can show,
* packs everything into 2048x2048 atlas pages (deterministic shelf packing),
* writes Phaser multi-atlas JSON + sprite manifests for two art sets:
    - lowpoly: new low-poly sprites replace the classic ones that exist in both
    - classic: the original art, borrowing low-poly sprites only for things it lacks
* writes the seamless grass texture and a contact sheet for review.

Needs Pillow (pip install pillow).
"""
from __future__ import annotations

import argparse
import glob
import json
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

FARM = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUB = os.path.join(FARM, 'public', 'assets')
OUT = os.path.join(PUB, 'lowpoly')
PAGE = 2048
PAD = 2
EDGE_FADE = 4  # logical pixels


def load_metas(src):
    metas = {}
    for p in sorted(glob.glob(os.path.join(src, '*.json'))):
        m = json.load(open(p))
        metas[m['key']] = m
    return metas


def export_image(src, m):
    im = Image.open(os.path.join(src, m['png'])).convert('RGBA')
    w, h = m['logicalWidth'] * m['scale'], m['logicalHeight'] * m['scale']
    if im.size != (w, h):
        im = im.resize((w, h), Image.LANCZOS)
    if m['layer'] != 'ground' and m['kind'] != 'tile':
        # fade the outer band to transparent: only soft shadow reaches the edge
        f = EDGE_FADE * m['scale']
        mask = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mask).rectangle([f, f, w - 1 - f, h - 1 - f], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(f / 2))
        a = ImageChops.multiply(im.getchannel('A'), mask)
        im.putalpha(a)
    return im


def pack(images):
    """Shelf packing, tallest first then by key, across as many pages as needed."""
    order = sorted(images, key=lambda k: (-images[k].height, k))
    pages, place = [[]], {}
    x = y = PAD
    shelf = 0
    for k in order:
        im = images[k]
        if x + im.width + PAD > PAGE:
            x, y, shelf = PAD, y + shelf + PAD, 0
        if y + im.height + PAD > PAGE:
            pages.append([])
            x, y, shelf = PAD, PAD, 0
        place[k] = (len(pages) - 1, x, y)
        pages[-1].append(k)
        x += im.width + PAD
        shelf = max(shelf, im.height)
    return pages, place


def frame_entry(name, x, y, w, h):
    return {'filename': name, 'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=os.path.join(FARM, 'build', 'lowpoly', 'src'))
    args = ap.parse_args()
    metas = load_metas(args.src)
    os.makedirs(OUT, exist_ok=True)
    for old in glob.glob(os.path.join(OUT, 'lp-*.*')):
        os.remove(old)

    # grass texture
    grass = metas.pop('terrain.grass')
    gim = export_image(args.src, grass).convert('RGB')
    gim.save(os.path.join(OUT, 'grass.png'), optimize=True)

    images = {k: export_image(args.src, m) for k, m in metas.items()}

    # classic sprites that have no low-poly version yet (effects, mostly) are copied onto the
    # low-poly pages, so the low-poly set never has to download the whole classic atlas
    classic_manifest = json.load(open(os.path.join(PUB, 'asset-manifest.json')))
    classic_atlas = json.load(open(os.path.join(PUB, 'atlas', 'farm.json')))
    covered = {k.split('#')[0].split('@')[0] for k in metas}
    leftovers = {k: v for k, v in classic_manifest['sprites'].items() if k not in covered}
    classic_img = Image.open(os.path.join(PUB, 'atlas', 'farm.png')).convert('RGBA')
    extra = set()
    for k, v in leftovers.items():
        fn = v.get('frame', k)
        fr = classic_atlas['frames'][fn]['frame']
        images[fn] = classic_img.crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))
        extra.add(fn)
    pages, place = pack(images)
    lp_textures = []
    for i, keys in enumerate(pages):
        h = max(place[k][2] + images[k].height for k in keys) + PAD
        hh = 1 << (h - 1).bit_length()
        page = Image.new('RGBA', (PAGE, hh), (0, 0, 0, 0))
        frames = []
        for k in keys:
            _, x, y = place[k]
            page.paste(images[k], (x, y))
            frames.append(frame_entry(k, x, y, images[k].width, images[k].height))
            if k.endswith('#0'):
                frames.append(frame_entry(k[:-2], x, y, images[k].width, images[k].height))  # base key = first frame
        name = f'lp-{i}.webp'
        page.save(os.path.join(OUT, name), 'WEBP', quality=90, alpha_quality=100, method=6)
        lp_textures.append({'image': f'lowpoly/{name}', 'format': 'RGBA8888', 'size': {'w': PAGE, 'h': hh}, 'scale': 1, 'frames': frames})

    # low-poly sprite records (base keys get the first animation frame + anim info)
    lp_sprites = {}
    anims = {}
    for k, m in metas.items():
        rec = {
            'key': k, 'atlas': 'farm', 'frame': k,
            'logicalWidth': m['logicalWidth'], 'logicalHeight': m['logicalHeight'],
            'pivot': m['pivot'], 'pivotMode': m['pivotMode'], 'footprint': m['footprint'],
            'layer': m['layer'], 'scale': m['scale'],
            'provenance': 'original: procedural Blender model by scripts/blender (asset register ART-003)',
        }
        lp_sprites[k] = rec
        if 'anim' in m:
            base = m['base']
            anims.setdefault(base, {'seq': m['anim']['seq'], 'fps': m['anim']['fps'], 'frames': {}})['frames'][m['anim']['frame']] = k
    for base, a in anims.items():
        frames = [a['frames'][i] for i in sorted(a['frames'])]
        rec = dict(lp_sprites[frames[0]])
        rec['key'] = base
        rec['frame'] = base
        rec['anim'] = {'frames': frames, 'seq': a['seq'], 'fps': a['fps']}
        lp_sprites[base] = rec

    classic_size = classic_atlas['meta']['size']

    def classic_page(skip):
        frames = [frame_entry(k, v['frame']['x'], v['frame']['y'], v['frame']['w'], v['frame']['h'])
                  for k, v in classic_atlas['frames'].items() if k not in skip]
        return {'image': 'atlas/farm.png', 'format': 'RGBA8888', 'size': classic_size, 'scale': 1, 'frames': frames}

    def lp_pages(keep):
        out = []
        for t in lp_textures:
            fr = [f for f in t['frames'] if f['filename'] in keep]
            out.append({**t, 'frames': fr})
        return out

    def write_set(name, sprites, textures, grass_url, grass_scale):
        atlas_name = f'atlas-{name}.json'
        json.dump({'textures': textures, 'meta': {'app': 'scripts/blender/pack_atlas.py'}},
                  open(os.path.join(OUT, atlas_name), 'w'), separators=(',', ':'))
        manifest = {
            'version': 2, 'artSet': name, 'scale': 2,
            'atlas': {'json': f'assets/lowpoly/{atlas_name}', 'path': 'assets/'},
            'grass': {'url': grass_url, 'scale': grass_scale},
            'sprites': sprites,
        }
        json.dump(manifest, open(os.path.join(OUT, f'manifest-{name}.json'), 'w'), indent=1)

    # every key a low-poly frame stands in for ("animal.cow#2" and "x@r1" belong to their base)
    def base_of(k):
        return k.split('#')[0].split('@')[0]

    lp_bases = {base_of(k) for k in lp_sprites}
    all_lp_frames = {f['filename'] for t in lp_textures for f in t['frames']} - extra

    # lowpoly set: every frame lives on the low-poly pages
    sprites = dict(leftovers)
    sprites.update(lp_sprites)
    write_set('lowpoly', sprites, lp_pages(all_lp_frames | extra), 'assets/lowpoly/grass.png', grass['scale'])

    # classic set: original art; borrow low-poly only where classic has nothing
    missing = {b for b in lp_bases if b not in classic_manifest['sprites']}
    borrowed = {k: v for k, v in lp_sprites.items() if base_of(k) in missing}
    sprites = dict(classic_manifest['sprites'])
    sprites.update(borrowed)
    keep = {f for f in all_lp_frames if base_of(f) in missing}
    write_set('classic', sprites, [classic_page(set())] + lp_pages(keep), 'assets/terrain/grass.png', 2)

    # contact sheet
    keys = sorted(k for k in metas if '#' not in k or k.endswith('#0'))
    cell, cols = 220, 8
    rows = (len(keys) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * cell, rows * (cell + 18)), (88, 150, 58))
    d = ImageDraw.Draw(sheet)
    for i, k in enumerate(keys):
        im = images[k]
        s = min(1.0, (cell - 10) / max(im.width, im.height))
        im2 = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        cx, cy = (i % cols) * cell, (i // cols) * (cell + 18)
        sheet.paste(im2, (cx + (cell - im2.width) // 2, cy + (cell - im2.height) // 2), im2)
        d.text((cx + 6, cy + cell + 2), k, fill=(16, 32, 10))
    qa = os.path.join(FARM, 'docs', 'qa', 'lowpoly')
    os.makedirs(qa, exist_ok=True)
    sheet.save(os.path.join(qa, 'contact-sheet.jpg'), quality=85)
    total = sum(os.path.getsize(os.path.join(OUT, f'lp-{i}.webp')) for i in range(len(lp_textures)))
    print(f'{len(metas)} low-poly frames on {len(lp_textures)} page(s), {total / 1e6:.1f} MB; missing in classic: {sorted(missing)}')


if __name__ == '__main__':
    main()
