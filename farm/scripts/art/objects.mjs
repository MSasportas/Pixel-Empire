import { P, PALETTE as C, poly, path, ellipse, circle, line, mix, darken, lighten, rng, id, linear, radial, shadow, box, f, pts } from './lib.mjs';

// ---------------------------------------------------------------- trees
const TREES = {
  apple: { leaf: '#4C9A3A', fruit: '#E0352B', shape: 'round', fr: 1.5 },
  cherry: { leaf: '#5AA03C', fruit: '#B0122E', shape: 'wide', fr: 1.05 },
  orange: { leaf: '#2F7F3A', fruit: '#F59A1E', shape: 'tall', fr: 1.55 },
  plum: { leaf: '#4E8F3E', fruit: '#6B2E7E', shape: 'round', fr: 1.35 },
  peach: { leaf: '#5D9C3A', fruit: '#F5A06B', blush: '#E8574A', shape: 'wide', fr: 1.6 },
  lemon: { leaf: '#3F8A3C', fruit: '#F4D63A', shape: 'tall', fr: 1.4, oval: true },
  lime: { leaf: '#2F7A36', fruit: '#9BCB3C', shape: 'round', fr: 1.3, oval: true },
};
export const TREE_IDS = Object.keys(TREES);

export function tree(kind, ready) {
  const t = TREES[kind];
  const r = rng(kind.length * 53 + 7);
  const out = [shadow(0.5, 0.5, 13, 5.5, 0.26)];
  const [bx, by] = P(0.5, 0.5);
  const trunkH = 13;
  // trunk with a fork
  const tg = id('trunk');
  out.push(`<defs>${linear(tg, bx - 3, 0, bx + 3, 0, [[0, '#9A6A3E'], [0.55, '#7B5130'], [1, '#5A3A22']])}</defs>`);
  out.push(path(`M${f(bx - 2.4)},${f(by)} Q${f(bx - 1.6)},${f(by - trunkH * 0.5)} ${f(bx - 3.6)},${f(by - trunkH)} L${f(bx + 3.4)},${f(by - trunkH)} Q${f(bx + 1.6)},${f(by - trunkH * 0.5)} ${f(bx + 2.4)},${f(by)} Q${f(bx)},${f(by + 1.2)} ${f(bx - 2.4)},${f(by)}Z`, `url(#${tg})`, '#4a2f1a', 0.6));
  out.push(path(`M${f(bx - 2.2)},${f(by)} q${f(-1.5)},${f(0.4)} ${f(-2.6)},${f(0.2)} M${f(bx + 2.2)},${f(by)} q${f(1.5)},${f(0.5)} ${f(2.4)},${f(0.1)}`, 'none', '#5A3A22', 0.9));
  out.push(line([bx - 0.5, by - 3], [bx - 0.2, by - 8], '#b98a5b', 0.5, 'opacity="0.6"'));
  // canopy: dark base blobs, mid blobs, highlight blobs
  const cy = by - trunkH - 7;
  const W = t.shape === 'wide' ? 15.5 : t.shape === 'tall' ? 12 : 14;
  const Hh = t.shape === 'tall' ? 12 : t.shape === 'wide' ? 9 : 10.5;
  const blobs = [];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + r() * 0.3;
    blobs.push([bx + Math.cos(a) * W * 0.62, cy + Math.sin(a) * Hh * 0.6, 5.2 + r() * 1.6]);
  }
  blobs.push([bx, cy, 7.5], [bx - 4, cy - 3, 5.5], [bx + 4, cy - 2.5, 5.5]);
  const cg = id('canopy');
  out.push(`<defs>${radial(cg, bx - W * 0.35, cy - Hh * 0.55, W * 1.6, [[0, lighten(t.leaf, 0.35)], [0.45, t.leaf], [1, darken(t.leaf, 0.35)]])}</defs>`);
  // outline pass (slightly larger, dark)
  for (const [x, y, rr] of blobs) out.push(circle(x, y, rr + 0.7, darken(t.leaf, 0.55)));
  for (const [x, y, rr] of blobs) out.push(circle(x, y, rr, `url(#${cg})`));
  // leafy texture: small highlight and shade clumps
  for (let k = 0; k < 18; k++) {
    const x = bx + (r() - 0.5) * W * 1.4, y = cy + (r() - 0.5) * Hh * 1.3;
    const upper = y < cy;
    out.push(path(`M${f(x - 2)},${f(y)} q${f(2)},${f(-2.4)} ${f(4)},${f(0)}`, 'none', upper ? lighten(t.leaf, 0.45) : darken(t.leaf, 0.3), 0.7, 'opacity="0.55"'));
  }
  // fruit
  if (ready) {
    const fruitSpots = [[-7, 1], [-3, 4], [2, 5], [6.5, 1.5], [-5.5, -4], [0, -1], [4, -5], [8, -2.5], [-1.5, -6.5], [-8.5, -1.5]];
    for (const [dx, dy] of fruitSpots) {
      const fx = bx + dx * (W / 14), fy = cy + dy * (Hh / 10.5);
      if (kind === 'cherry') {
        out.push(path(`M${f(fx)},${f(fy - 2.5)} l${f(-0.8)},${f(2)} M${f(fx)},${f(fy - 2.5)} l${f(0.9)},${f(2.1)}`, 'none', '#4f6b23', 0.4));
        out.push(circle(fx - 0.9, fy, t.fr, t.fruit, darken(t.fruit, 0.5), 0.35), circle(fx + 0.9, fy + 0.2, t.fr, t.fruit, darken(t.fruit, 0.5), 0.35));
        out.push(circle(fx - 1.2, fy - 0.4, 0.35, '#ffb3b3'), circle(fx + 0.6, fy - 0.2, 0.35, '#ffb3b3'));
      } else if (t.oval) {
        out.push(ellipse(fx, fy, t.fr * 1.25, t.fr * 0.9, t.fruit, darken(t.fruit, 0.5), 0.4, `transform="rotate(-20 ${f(fx)} ${f(fy)})"`));
        out.push(circle(fx - t.fr * 0.45, fy - t.fr * 0.3, t.fr * 0.3, lighten(t.fruit, 0.6), 'none', 0, 'opacity="0.85"'));
      } else {
        out.push(circle(fx, fy, t.fr, t.fruit, darken(t.fruit, 0.5), 0.4));
        if (t.blush) out.push(circle(fx + t.fr * 0.3, fy + t.fr * 0.2, t.fr * 0.6, t.blush, 'none', 0, 'opacity="0.45"'));
        out.push(circle(fx - t.fr * 0.35, fy - t.fr * 0.35, t.fr * 0.35, lighten(t.fruit, 0.6), 'none', 0, 'opacity="0.85"'));
        if (kind === 'apple') out.push(line([fx, fy - t.fr], [fx + 0.3, fy - t.fr - 0.8], '#5a3a22', 0.35));
      }
    }
  } else {
    // a few small green buds
    for (const [dx, dy] of [[-5, 2], [4, 3], [1, -4], [-2, -1]]) {
      out.push(circle(bx + dx, cy + dy, 0.8, mix(t.leaf, '#d9e08a', 0.6), darken(t.leaf, 0.3), 0.3));
    }
  }
  return { key: `tree.${kind}.${ready ? 'ready' : 'growing'}`, footprint: { w: 1, h: 1 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

// ---------------------------------------------------------------- animals
// Animals face the lower left (+y). The renderer mirrors for the other facing.

export function cow() {
  const out = [shadow(1, 1, 15, 6, 0.26)];
  const [cx, cy] = P(1, 1);
  const white = '#FAF7EF', black = '#2B2623', pink = '#F2A7A1', ol = '#3a302a';
  const bodyG = id('cow');
  out.push(`<defs>${radial(bodyG, cx - 2, cy - 15, 20, [[0, '#ffffff'], [0.6, white], [1, '#d8d2c4']])}</defs>`);
  // far legs
  for (const [dx, dy] of [[5.5, -2.5], [-3.5, 1]]) {
    out.push(path(`M${f(cx + dx - 1.4)},${f(cy + dy - 7)} l0,${f(7)} l${f(2.8)},0 l0,${f(-7)}Z`, '#d9d3c6', ol, 0.5));
    out.push(path(`M${f(cx + dx - 1.4)},${f(cy + dy - 1.3)} l0,${f(1.3)} l${f(2.8)},0 l0,${f(-1.3)}Z`, black));
  }
  // tail
  out.push(path(`M${f(cx + 11)},${f(cy - 14)} q${f(3)},${f(3)} ${f(2)},${f(9)}`, 'none', ol, 0.8));
  out.push(ellipse(cx + 13, cy - 4.5, 1.1, 1.8, black));
  // body: rotated ellipse along the screen diagonal
  out.push(ellipse(cx + 1.5, cy - 11.5, 12.5, 7.6, `url(#${bodyG})`, ol, 0.8, `transform="rotate(-24 ${f(cx + 1.5)} ${f(cy - 11.5)})"`));
  // spots (clipped by drawing within body bounds)
  const clip = id('cowclip');
  out.push(`<defs><clipPath id="${clip}"><ellipse cx="${f(cx + 1.5)}" cy="${f(cy - 11.5)}" rx="12.1" ry="7.2" transform="rotate(-24 ${f(cx + 1.5)} ${f(cy - 11.5)})"/></clipPath></defs>`);
  out.push(`<g clip-path="url(#${clip})">` +
    path(`M${f(cx + 4)},${f(cy - 20)} q${f(5)},${f(-1)} ${f(7)},${f(3)} q${f(-1)},${f(5)} ${f(-5)},${f(4)} q${f(-4)},${f(-2)} ${f(-2)},${f(-7)}Z`, black) +
    path(`M${f(cx - 4)},${f(cy - 12)} q${f(4)},${f(-3)} ${f(6)},${f(1)} q${f(0)},${f(4)} ${f(-4)},${f(4)} q${f(-3)},${f(-1)} ${f(-2)},${f(-5)}Z`, black) +
    path(`M${f(cx + 8)},${f(cy - 9)} q${f(3)},${f(-1)} ${f(4)},${f(2)} l${f(-3)},${f(3)}Z`, black) + `</g>`);
  // udder
  out.push(ellipse(cx + 3, cy - 4.8, 2.6, 1.5, pink, '#b8726c', 0.45));
  // near legs
  for (const [dx, dy] of [[7.5, -1], [-1.5, 2.8]]) {
    out.push(path(`M${f(cx + dx - 1.5)},${f(cy + dy - 8)} l0,${f(8)} l${f(3)},0 l0,${f(-8)}Z`, white, ol, 0.5));
    out.push(path(`M${f(cx + dx - 1.5)},${f(cy + dy - 1.5)} l0,${f(1.5)} l${f(3)},0 l0,${f(-1.5)}Z`, black, ol, 0.4));
  }
  // head
  const hx = cx - 10.5, hy = cy - 13;
  out.push(ellipse(hx + 3, hy + 1, 3.5, 3, white, ol, 0.6)); // neck
  out.push(ellipse(hx - 3.8, hy - 3.2, 2.6, 1.2, white, ol, 0.5, `transform="rotate(-25 ${f(hx - 3.8)} ${f(hy - 3.2)})"`)); // ear L
  out.push(ellipse(hx + 3.6, hy - 4, 2.4, 1.1, black, ol, 0.5, `transform="rotate(20 ${f(hx + 3.6)} ${f(hy - 4)})"`)); // ear R
  out.push(path(`M${f(hx - 1.8)},${f(hy - 5)} q${f(-0.6)},${f(-2.2)} ${f(-2)},${f(-2.8)} M${f(hx + 1.8)},${f(hy - 5)} q${f(0.6)},${f(-2.2)} ${f(2)},${f(-2.8)}`, 'none', '#E9DFC3', 1.1));
  out.push(ellipse(hx, hy, 4.3, 5, white, ol, 0.7));
  out.push(path(`M${f(hx - 1)},${f(hy - 5)} q${f(3.5)},${f(0.5)} ${f(4.2)},${f(3.5)} q${f(-2)},${f(0.8)} ${f(-3)},${f(-0.5)}Z`, black)); // face patch
  out.push(ellipse(hx - 0.2, hy + 3.4, 3.9, 2.6, pink, '#b8726c', 0.55));
  out.push(ellipse(hx - 1.4, hy + 3.4, 0.55, 0.75, '#9b4f4b'), ellipse(hx + 1.1, hy + 3.4, 0.55, 0.75, '#9b4f4b'));
  out.push(ellipse(hx - 1.7, hy - 1, 0.75, 0.95, '#231c18'), ellipse(hx + 1.6, hy - 1, 0.75, 0.95, '#231c18'));
  out.push(circle(hx - 1.5, hy - 1.3, 0.28, '#fff'), circle(hx + 1.8, hy - 1.3, 0.28, '#fff'));
  // bell
  out.push(path(`M${f(hx + 1.2)},${f(hy + 5.6)} l${f(-1.2)},${f(2.2)} l${f(2.4)},0Z`, C.gold, '#8a6a1c', 0.4));
  return { key: `animal.cow`, footprint: { w: 2, h: 2 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

export function sheep() {
  const out = [shadow(1, 1, 13, 5.5, 0.26)];
  const [cx, cy] = P(1, 1);
  const wool = '#F7F2E6', face = '#3B3433', ol = '#6d6558';
  for (const [dx, dy] of [[5, -2], [-2.5, 0.8], [6.8, -0.5], [-0.5, 2.4]]) {
    out.push(path(`M${f(cx + dx - 1)},${f(cy + dy - 6)} l0,${f(6)} l${f(2)},0 l0,${f(-6)}Z`, face, '#1e1a19', 0.4));
  }
  const wg = id('wool');
  out.push(`<defs>${radial(wg, cx - 1, cy - 16, 16, [[0, '#ffffff'], [0.7, wool], [1, '#d6cdb9']])}</defs>`);
  const r = rng(91);
  const puffs = [];
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2;
    puffs.push([cx + 1.5 + Math.cos(a) * 8.5 + (r() - 0.5), cy - 10.5 + Math.sin(a) * 5 + (r() - 0.5), 3.6 + r() * 0.8]);
  }
  puffs.push([cx + 1, cy - 11, 7], [cx + 4, cy - 13, 5]);
  for (const [x, y, rr] of puffs) out.push(circle(x, y, rr + 0.7, ol));
  for (const [x, y, rr] of puffs) out.push(circle(x, y, rr, `url(#${wg})`));
  for (let k = 0; k < 8; k++) {
    const x = cx + 1 + (r() - 0.5) * 16, y = cy - 11 + (r() - 0.5) * 8;
    out.push(path(`M${f(x - 1.4)},${f(y)} q${f(1.4)},${f(-1.6)} ${f(2.8)},0`, 'none', '#d9cfbb', 0.6));
  }
  // head
  const hx = cx - 8.5, hy = cy - 10.5;
  out.push(ellipse(hx - 3.6, hy - 1.6, 2.4, 1.1, face, '#1e1a19', 0.4, `transform="rotate(-30 ${f(hx - 3.6)} ${f(hy - 1.6)})"`));
  out.push(ellipse(hx + 3.2, hy - 2.2, 2.2, 1.1, face, '#1e1a19', 0.4, `transform="rotate(25 ${f(hx + 3.2)} ${f(hy - 2.2)})"`));
  out.push(ellipse(hx, hy + 0.6, 3.2, 4, face, '#1e1a19', 0.5));
  out.push(circle(hx - 0.2, hy - 3.2, 2.6, wool, ol, 0.5), circle(hx - 2, hy - 2.6, 1.6, wool, ol, 0.4), circle(hx + 1.7, hy - 2.7, 1.6, wool, ol, 0.4));
  out.push(ellipse(hx - 1.2, hy, 0.7, 0.85, '#fff'), ellipse(hx + 1.2, hy, 0.7, 0.85, '#fff'));
  out.push(circle(hx - 1.1, hy + 0.15, 0.4, '#111'), circle(hx + 1.3, hy + 0.15, 0.4, '#111'));
  out.push(ellipse(hx, hy + 3.2, 1.6, 0.9, '#5a5150'));
  return { key: 'animal.sheep', footprint: { w: 2, h: 2 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

// ---------------------------------------------------------------- decor
export function fence(rot) {
  const out = [];
  const wht = C.fence, sh = '#C9CBBD', ol = '#7f8277';
  const post = (gx, gy) => {
    const s = 0.11;
    out.push(box(gx - s, gy - s, 0, 2 * s, 2 * s, 1.35, wht, { top: '#ffffff', left: wht, right: sh, stroke: ol, sw: 0.45 }));
    const [tx, ty] = P(gx, gy, 1.35);
    out.push(path(`M${f(tx - 2.6)},${f(ty + 1.3)} L${f(tx)},${f(ty - 2.2)} L${f(tx + 2.6)},${f(ty + 1.3)}`, wht, ol, 0.45));
  };
  const rail = (z) => {
    if (rot === 0) out.push(box(0, 0.47, z, 1, 0.06, 0.16, wht, { top: '#fff', left: wht, right: sh, stroke: ol, sw: 0.4 }));
    else out.push(box(0.47, 0, z, 0.06, 1, 0.16, wht, { top: '#fff', left: wht, right: sh, stroke: ol, sw: 0.4 }));
  };
  out.push(rot === 0 ? poly([P(0, 0.35), P(1, 0.35), P(1, 0.75), P(0, 0.75)], '#1f3312', 'none', 0, 'opacity="0.12"') : poly([P(0.35, 0), P(0.75, 0), P(0.75, 1), P(0.35, 1)], '#1f3312', 'none', 0, 'opacity="0.12"'));
  rail(0.45);
  post(0.5, 0.5);
  rail(0.95);
  return { key: `decor.fence_straight.${rot}`, footprint: rot === 0 ? { w: 1, h: 1 } : { w: 1, h: 1 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

export function hayBale() {
  const out = [shadow(0.5, 0.55, 11, 4.5, 0.24)];
  const hay = '#E3B653';
  out.push(box(0.08, 0.15, 0, 0.84, 0.7, 0.72, hay, { top: '#F2CF72', left: '#DDAA45', right: '#BF8D33', stroke: '#86601f', sw: 0.55 }));
  const r = rng(5);
  // straw strokes on faces
  for (let k = 0; k < 18; k++) {
    const gx = 0.12 + r() * 0.76, z = 0.08 + r() * 0.6;
    const a = P(gx, 0.85, z), b = P(gx + 0.12, 0.85, z + 0.02);
    out.push(line(a, b, r() < 0.5 ? '#F7DC8E' : '#B68733', 0.45, 'opacity="0.8"'));
  }
  for (let k = 0; k < 12; k++) {
    const gy = 0.18 + r() * 0.64, z = 0.08 + r() * 0.6;
    out.push(line(P(0.92, gy, z), P(0.92, gy + 0.1, z + 0.02), r() < 0.5 ? '#D8A94C' : '#946b24', 0.45, 'opacity="0.8"'));
  }
  for (let k = 0; k < 10; k++) {
    const gx = 0.15 + r() * 0.7, gy = 0.2 + r() * 0.6;
    out.push(line(P(gx, gy, 0.72), P(gx + 0.1, gy + 0.05, 0.72), '#FBE6A6', 0.45, 'opacity="0.8"'));
  }
  // twine
  for (const gx of [0.3, 0.68]) {
    out.push(path(`M${pts([P(gx, 0.15, 0.72)])} L${pts([P(gx, 0.85, 0.72)])} L${pts([P(gx, 0.85, 0)])}`, 'none', '#8b5a2b', 0.6));
  }
  // loose straw at the base
  for (let k = 0; k < 6; k++) {
    const [x, y] = P(0.1 + r() * 0.85, 0.88 + r() * 0.1);
    out.push(line([x, y], [x + 1.6 * (r() - 0.3), y + 0.5], '#E8C068', 0.45));
  }
  return { key: 'decor.hay_bale', footprint: { w: 1, h: 1 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

// ---------------------------------------------------------------- buildings
export function barn() {
  const out = [];
  const red = C.barnRed, redL = '#C9564A', redD = '#93342B', trim = '#F3EEE2', trimD = '#cfc8b8', ol = '#4a1c16';
  const roof = '#6F4A3A', roofL = '#8A5D48', roofD = '#563829';
  const x0 = 0.5, x1 = 7.5, y0 = 0.6, y1 = 5.4, Hw = 3.6;
  const prof = [[0.15, 3.35], [1.35, 6.0], [4, 7.5], [6.65, 6.0], [7.85, 3.35]];
  const ry0 = y0 - 0.3, ry1 = y1 + 0.3;
  out.push(shadow(4, 3.2, 62, 26, 0.24));
  // foundation strip
  out.push(poly([P(x0 - 0.1, y1 + 0.1, 0), P(x1 + 0.1, y1 + 0.1, 0), P(x1 + 0.1, y1 + 0.1, 0.3), P(x0 - 0.1, y1 + 0.1, 0.3)], '#9a9488', '#5c574e', 0.5));
  out.push(poly([P(x1 + 0.1, y0 - 0.1, 0), P(x1 + 0.1, y1 + 0.1, 0), P(x1 + 0.1, y1 + 0.1, 0.3), P(x1 + 0.1, y0 - 0.1, 0.3)], '#7f7a70', '#5c574e', 0.5));
  // back-left upper roof slope (visible above the gable)
  out.push(poly([P(prof[1][0], ry0, prof[1][1]), P(prof[2][0], ry0, prof[2][1]), P(prof[2][0], ry1, prof[2][1]), P(prof[1][0], ry1, prof[1][1])], roofL, ol, 0.6));
  // right wall (+x), long side
  const rw = id('rw');
  out.push(`<defs>${linear(rw, ...P(x1, y0, Hw), ...P(x1, y1, 0), [[0, red], [1, redD]])}</defs>`);
  out.push(poly([P(x1, y0, 0.3), P(x1, y1, 0.3), P(x1, y1, Hw), P(x1, y0, Hw)], `url(#${rw})`, ol, 0.7));
  for (let k = 1; k < 12; k++) {
    const gy = y0 + (k * (y1 - y0)) / 12;
    out.push(line(P(x1, gy, 0.35), P(x1, gy, Hw - 0.05), darken(red, 0.3), 0.4, 'opacity="0.45"'));
  }
  // right wall windows
  for (const gy of [1.6, 4.0]) {
    out.push(poly([P(x1, gy - 0.55, 1.6), P(x1, gy + 0.55, 1.6), P(x1, gy + 0.55, 2.8), P(x1, gy - 0.55, 2.8)], '#3b4b57', trim, 0.9));
    out.push(line(P(x1, gy, 1.6), P(x1, gy, 2.8), trim, 0.6), line(P(x1, gy - 0.55, 2.2), P(x1, gy + 0.55, 2.2), trim, 0.6));
    out.push(poly([P(x1, gy - 0.5, 2.35), P(x1, gy - 0.1, 2.75), P(x1, gy - 0.5, 2.75)], '#8fb0c4', 'none', 0, 'opacity="0.6"'));
  }
  // corner trims
  out.push(line(P(x1, y0, 0.3), P(x1, y0, Hw), trim, 1.2), line(P(x1, y1, 0.3), P(x1, y1, Hw), trim, 1.4));
  // front gable wall (+y)
  const gable = [[x0, 0.3], [x1, 0.3], [x1, Hw], [6.5, 6.05], [4, 7.4], [1.5, 6.05], [x0, Hw]];
  const fw = id('fw');
  out.push(`<defs>${linear(fw, ...P(x0, y1, 7), ...P(x1, y1, 0), [[0, redL], [1, red]])}</defs>`);
  out.push(poly(gable.map(([x, z]) => P(x, y1, z)), `url(#${fw})`, ol, 0.7));
  for (let k = 1; k < 14; k++) {
    const gx = x0 + (k * (x1 - x0)) / 14;
    const top = gx < 1.5 ? Hw + ((gx - x0) / (1.5 - x0)) * (6.05 - Hw) : gx < 4 ? 6.05 + ((gx - 1.5) / 2.5) * 1.35 : gx < 6.5 ? 7.4 - ((gx - 4) / 2.5) * 1.35 : 6.05 - ((gx - 6.5) / (x1 - 6.5)) * (6.05 - Hw);
    out.push(line(P(gx, y1, 0.35), P(gx, y1, top - 0.1), darken(red, 0.25), 0.4, 'opacity="0.4"'));
  }
  // big door with X brace
  const d0 = 2.4, d1 = 5.6, dh = 2.9;
  out.push(poly([P(d0, y1, 0.3), P(d1, y1, 0.3), P(d1, y1, dh), P(d0, y1, dh)], '#A33A2F', trim, 1.3));
  out.push(line(P(4, y1, 0.3), P(4, y1, dh), trim, 1));
  for (const [a, b] of [[d0, 4], [4, d1]]) {
    out.push(line(P(a, y1, 0.3), P(b, y1, dh), trim, 1), line(P(a, y1, dh), P(b, y1, 0.3), trim, 1));
  }
  // hayloft door
  out.push(poly([P(3.35, y1, 4.1), P(4.65, y1, 4.1), P(4.65, y1, 5.7), P(3.35, y1, 5.7)], '#4a2a22', trim, 1.1));
  out.push(line(P(3.35, y1, 4.1), P(4.65, y1, 5.7), trim, 0.8), line(P(3.35, y1, 5.7), P(4.65, y1, 4.1), trim, 0.8));
  // hay peeking out
  out.push(poly([P(3.5, y1 + 0.05, 4.15), P(4.5, y1 + 0.05, 4.15), P(4.3, y1 + 0.05, 4.55), P(3.7, y1 + 0.05, 4.5)], '#EBC15E', '#a07a28', 0.4));
  // gable corner trims
  out.push(line(P(x0, y1, 0.3), P(x0, y1, Hw), trim, 1.4));
  // right roof slopes (+x side)
  const roofStripes = (a, b, col) => {
    out.push(poly([P(a[0], ry0, a[1]), P(b[0], ry0, b[1]), P(b[0], ry1, b[1]), P(a[0], ry1, a[1])], col, ol, 0.7));
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      out.push(line(P(x, ry0 + 0.05, z), P(x, ry1 - 0.05, z), darken(col, 0.22), 0.5, 'opacity="0.6"'));
    }
  };
  roofStripes(prof[2], prof[3], roof);
  roofStripes(prof[3], prof[4], roofD);
  // ridge cap and front fascia trim
  out.push(line(P(4, ry0, 7.5), P(4, ry1, 7.5), roofL, 1.4));
  out.push(path('M' + prof.map(([x, z]) => pts([P(x, ry1, z)])).join(' L'), 'none', trim, 1.6));
  out.push(path('M' + prof.map(([x, z]) => pts([P(x, ry1, z - 0.18)])).join(' L'), 'none', trimD, 0.6));
  // cupola on the ridge
  const cx0 = 3.4, cx1 = 4.6, cy0 = 2.4, cy1 = 3.6, cz = 7.3;
  out.push(box(cx0, cy0, cz, cx1 - cx0, cy1 - cy0, 1.1, trim, { top: '#fff', left: trim, right: trimD, stroke: '#6c665a', sw: 0.5 }));
  out.push(poly([P(cx1, cy0 + 0.2, cz + 0.25), P(cx1, cy1 - 0.2, cz + 0.25), P(cx1, cy1 - 0.2, cz + 0.85), P(cx1, cy0 + 0.2, cz + 0.85)], '#3b4b57'));
  out.push(poly([P(cx0 - 0.15, cy1 + 0.15, cz + 1.1), P(cx1 + 0.15, cy1 + 0.15, cz + 1.1), P(4, 3, cz + 2.1)], roofL, ol, 0.5));
  out.push(poly([P(cx1 + 0.15, cy0 - 0.15, cz + 1.1), P(cx1 + 0.15, cy1 + 0.15, cz + 1.1), P(4, 3, cz + 2.1)], roofD, ol, 0.5));
  // weather vane
  const [vx, vy] = P(4, 3, cz + 2.1);
  out.push(line([vx, vy], [vx, vy - 6], '#3d3a36', 0.6), path(`M${f(vx - 3)},${f(vy - 5)} l${f(5)},0 l${f(-1)},${f(-1.2)} M${f(vx - 3)},${f(vy - 5)} l${f(0.8)},${f(-1)}`, 'none', '#3d3a36', 0.6));
  return { key: 'building.barn', footprint: { w: 8, h: 6 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

export function farmhouse() {
  const out = [];
  const wall = '#F2EAD8', wallD = '#D6CBB2', ol = '#5b4a38', trim = '#FFFFFF';
  const roof = '#B5503C', roofL = '#C9644E', roofD = '#8E3A2B';
  const x0 = 0.7, x1 = 5.3, y0 = 0.9, y1 = 5.1, Hw = 3.1, ridgeZ = 5.4, rc = 3;
  const rx0 = 0.4, rx1 = 5.6;
  out.push(shadow(3, 3, 44, 19, 0.24));
  // back roof slope (faces -y)
  out.push(poly([P(rx0, rc, ridgeZ), P(rx1, rc, ridgeZ), P(rx1, y0 - 0.35, Hw - 0.15), P(rx0, y0 - 0.35, Hw - 0.15)], roofD, ol, 0.6));
  // chimney
  out.push(box(1.3, 1.6, 3.6, 0.7, 0.7, 2.6, '#A4523A', { top: '#5a3428', left: '#B65E45', right: '#8B4330', stroke: '#4a2418', sw: 0.5 }));
  // right gable wall (+x)
  const gw = id('gw');
  out.push(`<defs>${linear(gw, ...P(x1, y0, 5), ...P(x1, y1, 0), [[0, wall], [1, wallD]])}</defs>`);
  out.push(poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, Hw), P(x1, rc, ridgeZ - 0.1), P(x1, y0, Hw)], `url(#${gw})`, ol, 0.7));
  for (let k = 1; k < 9; k++) {
    const z = (k * Hw) / 9;
    out.push(line(P(x1, y0 + 0.05, z), P(x1, y1 - 0.05, z), '#c6b998', 0.35, 'opacity="0.6"'));
  }
  // round attic window + window on right wall
  const [awx, awy] = P(x1, rc, 4.1);
  out.push(circle(awx, awy, 2.4, '#3b4b57', trim, 0.9));
  out.push(poly([P(x1, 2.2, 1.1), P(x1, 3.8, 1.1), P(x1, 3.8, 2.4), P(x1, 2.2, 2.4)], '#3b4b57', trim, 0.9));
  out.push(line(P(x1, 3, 1.1), P(x1, 3, 2.4), trim, 0.6));
  // front wall (+y)
  const fw = id('fw');
  out.push(`<defs>${linear(fw, ...P(x0, y1, 3), ...P(x1, y1, 0), [[0, '#FFF8E8'], [1, wall]])}</defs>`);
  out.push(poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, Hw), P(x0, y1, Hw)], `url(#${fw})`, ol, 0.7));
  for (let k = 1; k < 9; k++) {
    const z = (k * Hw) / 9;
    out.push(line(P(x0 + 0.05, y1, z), P(x1 - 0.05, y1, z), '#d8ccad', 0.35, 'opacity="0.7"'));
  }
  // door + windows with shutters
  out.push(poly([P(2.6, y1, 0), P(3.4, y1, 0), P(3.4, y1, 2.1), P(2.6, y1, 2.1)], '#3F6E8F', trim, 0.9));
  const [kx, ky] = P(3.25, y1, 1.0);
  out.push(circle(kx, ky, 0.5, C.gold));
  for (const wx of [1.15, 4.0]) {
    out.push(poly([P(wx, y1, 1.0), P(wx + 0.85, y1, 1.0), P(wx + 0.85, y1, 2.4), P(wx, y1, 2.4)], '#3b4b57', trim, 0.9));
    out.push(line(P(wx + 0.425, y1, 1.0), P(wx + 0.425, y1, 2.4), trim, 0.5), line(P(wx, y1, 1.7), P(wx + 0.85, y1, 1.7), trim, 0.5));
    out.push(poly([P(wx - 0.35, y1, 1.0), P(wx - 0.05, y1, 1.0), P(wx - 0.05, y1, 2.4), P(wx - 0.35, y1, 2.4)], '#4F8A4A', '#2e5a2a', 0.4));
    out.push(poly([P(wx + 0.9, y1, 1.0), P(wx + 1.2, y1, 1.0), P(wx + 1.2, y1, 2.4), P(wx + 0.9, y1, 2.4)], '#4F8A4A', '#2e5a2a', 0.4));
    // flower box
    out.push(box(wx - 0.1, y1, 0.75, 1.05, 0.25, 0.25, '#8B5A33', { stroke: '#4a2f1a', sw: 0.4 }));
    for (let k = 0; k < 4; k++) out.push(circle(...P(wx + 0.05 + k * 0.25, y1 + 0.12, 1.08), 0.85, k % 2 ? '#F06A8A' : '#FFD54A'));
  }
  // porch step
  out.push(box(2.4, y1, 0, 1.2, 0.45, 0.22, '#B9B0A0', { stroke: '#6d665b', sw: 0.4 }));
  // corner trims
  out.push(line(P(x0, y1, 0), P(x0, y1, Hw), trim, 1.2), line(P(x1, y1, 0), P(x1, y1, Hw), trim, 1.4), line(P(x1, y0, 0), P(x1, y0, Hw), trim, 1.1));
  // front roof slope (+y)
  const rf = id('rf');
  out.push(`<defs>${linear(rf, ...P(rx0, rc, ridgeZ), ...P(rx1, y1 + 0.35, Hw), [[0, roofL], [1, roof]])}</defs>`);
  out.push(poly([P(rx0, rc, ridgeZ), P(rx1, rc, ridgeZ), P(rx1, y1 + 0.35, Hw - 0.15), P(rx0, y1 + 0.35, Hw - 0.15)], `url(#${rf})`, ol, 0.7));
  for (let k = 1; k < 7; k++) {
    const t = k / 7;
    const y = rc + (y1 + 0.35 - rc) * t, z = ridgeZ + (Hw - 0.15 - ridgeZ) * t;
    out.push(line(P(rx0 + 0.05, y, z), P(rx1 - 0.05, y, z), darken(roof, 0.25), 0.5, 'opacity="0.55"'));
  }
  // gable fascia on the +x end
  // roof thickness band on the back half, white bargeboard on the front half
  out.push(path(`M${pts([P(rx1, y0 - 0.35, Hw - 0.15)])} L${pts([P(rx1, rc, ridgeZ)])}`, 'none', roofD, 2.4));
  out.push(path(`M${pts([P(rx1, rc, ridgeZ)])} L${pts([P(rx1, y1 + 0.35, Hw - 0.15)])}`, 'none', trim, 1.4));
  out.push(line(P(rx0, rc, ridgeZ), P(rx1, rc, ridgeZ), roofL, 1.2));
  return { key: 'building.farmhouse', footprint: { w: 6, h: 6 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

// ---------------------------------------------------------------- farmer
export function farmer() {
  const out = [shadow(0.5, 0.5, 7, 3, 0.3)];
  const [x, y] = P(0.5, 0.5);
  const skin = '#F3C6A0', skinD = '#D9A07A', ol = '#3a2618';
  const denim = '#3F6FB5', denimD = '#2D5490', shirt = '#D9473B', shirtD = '#A93428', boot = '#6B4226', hat = '#E8C46A', hatD = '#C69E43', hair = '#9A5A2C';
  // legs / boots
  out.push(path(`M${f(x - 3.2)},${f(y - 11)} l${f(-0.3)},${f(9.5)} l${f(2.8)},0 l${f(0.3)},${f(-9.5)}Z`, denimD, ol, 0.5));
  out.push(path(`M${f(x + 0.4)},${f(y - 11)} l${f(0.2)},${f(9.8)} l${f(2.8)},0 l${f(-0.1)},${f(-9.8)}Z`, denim, ol, 0.5));
  out.push(path(`M${f(x - 4)},${f(y - 2)} q${f(-1.6)},${f(1.8)} ${f(0)},${f(2)} l${f(3.2)},0 l0,${f(-2)}Z`, boot, ol, 0.5));
  out.push(path(`M${f(x + 0.4)},${f(y - 1.6)} q${f(-1.4)},${f(2)} ${f(0.2)},${f(2)} l${f(3.2)},0 l0,${f(-2)}Z`, boot, ol, 0.5));
  // torso: shirt then overall bib
  out.push(path(`M${f(x - 5.2)},${f(y - 21.5)} q${f(5.4)},${f(-2.6)} ${f(10.6)},${f(0)} l${f(0.3)},${f(10.5)} q${f(-5.6)},${f(1.6)} ${f(-11.2)},0Z`, shirt, ol, 0.6));
  for (let k = 0; k < 4; k++) out.push(line([x - 5 + k * 3, y - 22], [x - 5 + k * 3, y - 11], shirtD, 0.5, 'opacity="0.6"'));
  out.push(line([x - 5.2, y - 18], [x + 5.6, y - 18], shirtD, 0.5, 'opacity="0.6"'), line([x - 5.2, y - 14], [x + 5.6, y - 14], shirtD, 0.5, 'opacity="0.6"'));
  out.push(path(`M${f(x - 3.6)},${f(y - 18.5)} l${f(7.2)},0 l${f(0.6)},${f(7.6)} q${f(-4.2)},${f(1.4)} ${f(-8.4)},0Z`, denim, ol, 0.55));
  out.push(line([x - 3.4, y - 18.4], [x - 4.2, y - 22], denim, 1.1), line([x + 3.4, y - 18.4], [x + 4.0, y - 22], denim, 1.1));
  out.push(circle(x - 3.3, y - 17.8, 0.55, C.gold), circle(x + 3.3, y - 17.8, 0.55, C.gold));
  out.push(path(`M${f(x - 1.6)},${f(y - 16.2)} l${f(3.2)},0 l0,${f(2.2)} l${f(-3.2)},0Z`, denimD, ol, 0.35));
  // arms
  out.push(path(`M${f(x - 5.2)},${f(y - 21)} q${f(-2.6)},${f(4)} ${f(-1.6)},${f(9.4)} l${f(2.2)},${f(-0.2)} q${f(-0.6)},${f(-4)} ${f(0.9)},${f(-6.8)}Z`, shirt, ol, 0.55));
  out.push(circle(x - 5.6, y - 11, 1.5, skin, ol, 0.5));
  out.push(path(`M${f(x + 5.3)},${f(y - 21)} q${f(2.8)},${f(3.6)} ${f(1.8)},${f(9.2)} l${f(-2.2)},${f(0)} q${f(0.5)},${f(-4)} ${f(-1.2)},${f(-6.6)}Z`, shirtD, ol, 0.55));
  out.push(circle(x + 5.9, y - 11.2, 1.5, skinD, ol, 0.5));
  // head
  out.push(ellipse(x, y - 26, 4.8, 5.1, skin, ol, 0.6));
  out.push(path(`M${f(x - 4.8)},${f(y - 27)} q${f(0.6)},${f(-3.6)} ${f(4.8)},${f(-3.8)} q${f(4.2)},${f(0.2)} ${f(4.8)},${f(3.4)} q${f(-1)},${f(-1.2)} ${f(-2.4)},${f(-1.4)} q${f(-2.6)},${f(1.2)} ${f(-7.2)},${f(1.8)}Z`, hair, ol, 0.45));
  out.push(ellipse(x - 4.7, y - 25.6, 1, 1.4, skinD, ol, 0.4));
  out.push(ellipse(x - 1.7, y - 25.8, 0.62, 0.85, '#2a1d14'), ellipse(x + 1.8, y - 25.8, 0.62, 0.85, '#2a1d14'));
  out.push(circle(x - 1.5, y - 26.1, 0.22, '#fff'), circle(x + 2, y - 26.1, 0.22, '#fff'));
  out.push(ellipse(x - 2.9, y - 24, 1, 0.55, '#F09A8A', 'none', 0, 'opacity="0.7"'), ellipse(x + 3, y - 24, 1, 0.55, '#F09A8A', 'none', 0, 'opacity="0.7"'));
  out.push(path(`M${f(x - 1.4)},${f(y - 23.3)} q${f(1.4)},${f(1.2)} ${f(2.8)},0`, 'none', '#8a3b2c', 0.55));
  out.push(path(`M${f(x + 0.1)},${f(y - 25.2)} q${f(0.5)},${f(0.9)} ${f(-0.3)},${f(1.1)}`, 'none', skinD, 0.45));
  // straw hat
  out.push(ellipse(x, y - 29.4, 9.2, 3, hat, '#8f6a22', 0.6));
  out.push(path(`M${f(x - 4.6)},${f(y - 29.6)} q${f(0.2)},${f(-4.8)} ${f(4.6)},${f(-4.9)} q${f(4.4)},${f(0.1)} ${f(4.6)},${f(4.9)} q${f(-4.6)},${f(1.4)} ${f(-9.2)},0Z`, hat, '#8f6a22', 0.6));
  out.push(path(`M${f(x - 4.5)},${f(y - 30.4)} q${f(4.5)},${f(1.4)} ${f(9)},0 l${f(0.1)},${f(-1.4)} q${f(-4.6)},${f(1.3)} ${f(-9.2)},0Z`, shirt, 'none'));
  for (let k = -3; k <= 3; k++) out.push(line([x + k * 2.2, y - 28.2], [x + k * 2.6, y - 30.2], hatD, 0.35, 'opacity="0.7"'));
  return { key: 'avatar.farmer', footprint: { w: 1, h: 1 }, pivot: 'front', layer: 'upright', svg: out.join('') };
}

// ---------------------------------------------------------------- fx
export function readyBadge() {
  const out = [];
  out.push(ellipse(0, 1.5, 6, 1.6, '#1f3312', 'none', 0, 'opacity="0.0"'));
  out.push(circle(0, -6, 6.2, '#FFF6D6', '#9a7420', 0.8));
  const star = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 2 : 4.4;
    star.push([Math.cos(a) * rr, -6 + Math.sin(a) * rr]);
  }
  out.push(poly(star, C.gold, '#8a6512', 0.6));
  out.push(path('M-1.8,-12 l3.6,0 l-1.8,3.6Z', '#FFF6D6', '#9a7420', 0.6));
  return { key: 'fx.ready', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: out.join('') };
}

export function coinFx() {
  const out = [circle(0, 0, 5.2, C.gold, '#8a6512', 0.8), circle(0, 0, 3.6, 'none', '#FFE08A', 0.7), ellipse(-1.6, -1.8, 1.4, 0.9, '#FFF3C4', 'none', 0, 'opacity="0.9"')];
  out.push(path('M-0.6,-2.6 l0,5.2 M0.9,-2.6 l0,5.2', 'none', '#9a7420', 0.8));
  return { key: 'fx.coin', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: out.join('') };
}
export function xpFx() {
  const star = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 2.4 : 5.4;
    star.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return { key: 'fx.xp', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: poly(star, '#5BC0EB', '#1f5f80', 0.8) + ellipse(-1, -1.6, 1.2, 0.7, '#E6F7FF') };
}

/** Bouncing tutorial pointer. */
export function arrowFx() {
  const d = 'M-4,-22 L4,-22 L4,-10 L9,-10 L0,0 L-9,-10 L-4,-10Z';
  return { key: 'fx.arrow', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: path(d, '#FFD84A', '#7a5a0e', 1.2) + path('M-2,-20 L1,-20 L1,-11', 'none', '#FFF4C0', 1, 'opacity="0.9"') };
}

/** "About to wither" warning badge. */
export function warnFx() {
  return {
    key: 'fx.warn', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx',
    svg: circle(0, -6, 6, '#FF8A3D', '#8a3a0e', 0.9) + path('M0,-10 L0,-5', 'none', '#fff', 1.8) + circle(0, -2.6, 0.95, '#fff'),
  };
}

/** Little soil puff for plowing/planting. */
export function dustFx() {
  return { key: 'fx.dust', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: circle(0, 0, 3, '#C9A274', 'none', 0, 'opacity="0.85"') + circle(2.2, -1, 2, '#D9B78C', 'none', 0, 'opacity="0.8"') };
}
