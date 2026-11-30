# Packs a .glb model for the web link: the model's data goes into a base64 text file
# (models/<name>.glb.txt) and any pictures (textures) become separate image files next to it.
# The game reads the text file, turns it back into the .glb bytes and builds the model.
# Why: the web link only serves some file types (not .glb), and it may block "data:" links inside models.
# Usage: python3 tools/pack-model.py path/to/model.glb models/name
import struct, json, base64, sys, pathlib
src, out = sys.argv[1], pathlib.Path(sys.argv[2])
d = open(src, 'rb').read()
_, _, length = struct.unpack('<III', d[:12]); off = 12; js = None; binc = b''
while off < length:
    cl, ct = struct.unpack('<II', d[off:off + 8]); c = d[off + 8:off + 8 + cl]; off += 8 + cl
    if ct == 0x4E4F534A: js = json.loads(c)
    elif ct == 0x004E4942: binc = c
# move images out to files
drop = set()
for i, img in enumerate(js.get('images', [])):
    if 'bufferView' not in img: continue
    bv = js['bufferViews'][img['bufferView']]
    data = binc[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    ext = '.png' if img.get('mimeType') == 'image/png' else '.jpg'
    name = f'{out.name}-tex{i}{ext}'
    (out.parent / name).write_bytes(data)
    drop.add(img.pop('bufferView')); img.pop('mimeType', None); img['uri'] = name
# rebuild the binary without the image bytes
newbin = bytearray(); remap = {}
for i, bv in enumerate(js['bufferViews']):
    if i in drop: continue
    s = bv.get('byteOffset', 0); chunk = binc[s:s + bv['byteLength']]
    while len(newbin) % 4: newbin.append(0)
    bv['byteOffset'] = len(newbin); newbin += chunk; remap[i] = len(remap)
js['bufferViews'] = [bv for i, bv in enumerate(js['bufferViews']) if i not in drop]
def fix(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == 'bufferView' and isinstance(v, int): o[k] = remap[v]
            else: fix(v)
    elif isinstance(o, list):
        for v in o: fix(v)
fix({k: v for k, v in js.items() if k != 'bufferViews'})
while len(newbin) % 4: newbin.append(0)
js['buffers'] = [{'byteLength': len(newbin)}]
j = json.dumps(js, separators=(',', ':')).encode()
while len(j) % 4: j += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(newbin)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(newbin), 0x004E4942) + bytes(newbin)
(out.parent / f'{out.name}.glb.txt').write_text(base64.b64encode(glb).decode())
print('wrote', out.parent / f'{out.name}.glb.txt', len(glb), 'bytes,', len(drop), 'textures')
