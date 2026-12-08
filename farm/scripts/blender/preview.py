"""Quick review compositor: lays rendered sprites out on the game's 2:1 grid exactly as the
game does (same pivots, same depth order) so assets can be judged together before they go
into the atlas. Uses Pillow only.

    python3 scripts/blender/preview.py SRC_DIR OUT.png LAYOUT.json [zoom]

LAYOUT.json: {"size": [w, h], "items": [["plot.plowed", x, y], ["crop.wheat.ripe", x, y], ...],
              "grass": "terrain.grass"}  (x, y = footprint origin in fine cells)
"""
import json
import os
import sys

from PIL import Image

CELL_W, CELL_H = 24, 12


def g2w(gx, gy):
    return (gx - gy) * CELL_W / 2, (gx + gy) * CELL_H / 2


def main():
    src, out, layout_path = sys.argv[1:4]
    zoom = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
    layout = json.load(open(layout_path))
    W, H = layout['size']
    metas = {}

    def meta(key):
        if key not in metas:
            metas[key] = json.load(open(os.path.join(src, key + '.json')))
        return metas[key]

    left, right = g2w(0, H)[0] - 40, g2w(W, 0)[0] + 40
    top, bottom = g2w(0, 0)[1] - 160, g2w(W, H)[1] + 40
    cw, ch = int((right - left) * zoom), int((bottom - top) * zoom)
    canvas = Image.new('RGBA', (cw, ch), (74, 148, 64, 255))
    gkey = layout.get('grass')
    if gkey:
        gm = meta(gkey)
        g = Image.open(os.path.join(src, gm['png'])).convert('RGBA')
        tw, th = int(gm['logicalWidth'] * zoom), int(gm['logicalHeight'] * zoom)
        g = g.resize((tw, th), Image.LANCZOS)
        ox, oy = g2w(0, 0)
        sx0 = int((ox - left) * zoom) % tw - tw
        sy0 = int((oy - top) * zoom) % th - th
        for y in range(sy0, ch, th):
            for x in range(sx0, cw, tw):
                canvas.alpha_composite(g, (x, y))
    items = []
    for key, x, y in layout['items']:
        m = meta(key)
        w, h = m['footprint']['w'], m['footprint']['h']
        ground = m['layer'] == 'ground'
        depth = (0 if ground else 1e6) + x + y + (w + h) / 2
        items.append((depth, key, x, y))
    items.sort()
    cache = {}
    for _, key, x, y in items:
        m = meta(key)
        w, h = m['footprint']['w'], m['footprint']['h']
        px, py = g2w(x + w / 2, y + h / 2) if m['pivotMode'] == 'center' else g2w(x + w, y + h)
        if key not in cache:
            im = Image.open(os.path.join(src, m['png'])).convert('RGBA')
            cache[key] = im.resize((max(1, round(m['logicalWidth'] * zoom)), max(1, round(m['logicalHeight'] * zoom))), Image.LANCZOS)
        im = cache[key]
        dx = (px - left) * zoom - m['pivot']['x'] * im.width
        dy = (py - top) * zoom - m['pivot']['y'] * im.height
        canvas.alpha_composite(im, (round(dx), round(dy)))
    canvas.convert('RGB').save(out)
    print(out, canvas.size)


main()
