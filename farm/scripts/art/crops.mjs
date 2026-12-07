import { P, PALETTE as C, path, ellipse, circle, line, mix, darken, lighten, rng, f } from './lib.mjs';

// Planting spots on the three ridges of a plot (see terrain.mjs), drawn back to front.
const LIP = 0.36;
const SPOTS = [];
for (const y of [0.72, 2.0, 3.28]) for (const x of [0.72, 2.0, 3.28]) SPOTS.push([x, y]);
SPOTS.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);

/** A pointed leaf from (x,y) at angle (degrees, 0 = right, -90 = up). */
function leaf(x, y, len, wid, ang, col, rib = true) {
  const a = (ang * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const tip = [x + ca * len, y + sa * len];
  const nx = -sa * wid, ny = ca * wid;
  const m1 = [x + ca * len * 0.45 + nx, y + sa * len * 0.45 + ny];
  const m2 = [x + ca * len * 0.45 - nx, y + sa * len * 0.45 - ny];
  let s = path(`M${f(x)},${f(y)} Q${f(m1[0])},${f(m1[1])} ${f(tip[0])},${f(tip[1])} Q${f(m2[0])},${f(m2[1])} ${f(x)},${f(y)}Z`, col, darken(col, 0.42), 0.45);
  if (rib) s += line([x, y], [x + ca * len * 0.8, y + sa * len * 0.8], lighten(col, 0.3), 0.35, 'opacity="0.7"');
  return s;
}

function mound(x, y) {
  return ellipse(x, y + 0.4, 3.6, 1.6, darken(C.tilledMid, 0.25), 'none', 0, 'opacity="0.55"') +
    ellipse(x - 0.3, y, 2.8, 1.3, lighten(C.tilledMid, 0.12));
}
function seeds(x, y, col) {
  return circle(x - 1, y - 0.2, 0.55, col, darken(col, 0.5), 0.3) + circle(x + 0.9, y + 0.2, 0.5, col, darken(col, 0.5), 0.3);
}
function sprout(x, y, col, s = 1) {
  return line([x, y], [x, y - 3 * s], darken(col, 0.15), 0.7) + leaf(x, y - 2.6 * s, 3.2 * s, 1.2 * s, -150, col) + leaf(x, y - 2.8 * s, 3.4 * s, 1.2 * s, -30, lighten(col, 0.1));
}

// ---- Species ---------------------------------------------------------------

function strawberryPlant(x, y, stage, r) {
  const out = [];
  if (stage === 0) return mound(x, y) + seeds(x, y, '#d9c27a');
  if (stage === 1) return mound(x, y) + sprout(x, y, C.leafLight, 0.9);
  const s = stage === 2 ? 0.7 : stage === 3 ? 0.9 : 1;
  out.push(ellipse(x, y + 0.6, 6.5 * s, 2.4 * s, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"'));
  const angs = [-160, -125, -90, -55, -20, -140, -40];
  angs.forEach((a, k) => {
    const col = k % 2 ? C.leaf : mix(C.leaf, C.leafLight, 0.45);
    out.push(leaf(x, y - 0.5, (4.6 + r() * 1.2) * s, 1.9 * s, a + (r() - 0.5) * 12, col));
  });
  if (stage === 3) {
    out.push(circle(x - 2.3, y + 0.2, 0.9, '#f4f1e4', '#b9b39c', 0.3), circle(x + 2, y - 0.4, 0.9, '#f4f1e4', '#b9b39c', 0.3));
  }
  if (stage === 4) {
    for (const [dx, dy] of [[-3.2, 0.6], [2.9, 0.3], [0.2, 1.6], [-0.9, -1.5]]) {
      const bx = x + dx, by = y + dy;
      out.push(path(`M${f(bx - 1.9)},${f(by - 1.3)} Q${f(bx)},${f(by - 2.6)} ${f(bx + 1.9)},${f(by - 1.3)} Q${f(bx + 1.6)},${f(by + 1.6)} ${f(bx)},${f(by + 2.4)} Q${f(bx - 1.6)},${f(by + 1.6)} ${f(bx - 1.9)},${f(by - 1.3)}Z`, '#E23B3B', '#8E1C22', 0.5));
      out.push(ellipse(bx - 0.6, by - 0.6, 0.6, 0.9, '#FF8A80', 'none', 0, 'opacity="0.75"'));
      for (const [sx, sy] of [[-0.8, 0.3], [0.7, 0.1], [0, 1.1], [0.9, -0.8]]) out.push(circle(bx + sx, by + sy, 0.22, '#FFE38A'));
      out.push(path(`M${f(bx - 1.4)},${f(by - 1.5)} l${f(0.8)},${f(-0.9)} l${f(0.6)},${f(0.7)} l${f(0.6)},${f(-0.8)} l${f(0.8)},${f(1)}`, C.leaf, darken(C.leaf, 0.4), 0.35));
    }
  }
  return out.join('');
}

function wheatPlant(x, y, stage, r) {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#e3c46a');
  if (stage === 1) return mound(x, y) + line([x - 1, y], [x - 1.4, y - 3.5], C.leafLight, 0.8) + line([x, y], [x, y - 4.2], C.leaf, 0.8) + line([x + 1, y], [x + 1.5, y - 3.4], C.leafLight, 0.8);
  const out = [];
  const h = stage === 2 ? 8 : stage === 3 ? 13 : 15;
  const stalk = stage === 4 ? '#C9962E' : stage === 3 ? mix(C.leafLight, '#d7b24a', 0.5) : C.leaf;
  const head = stage === 4 ? '#F2C34B' : stage === 3 ? '#C9CC63' : null;
  out.push(ellipse(x, y + 0.6, 5, 1.9, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.3"'));
  const n = 9;
  for (let k = 0; k < n; k++) {
    const bx = x + (k - (n - 1) / 2) * 0.85 + (r() - 0.5) * 0.4, by = y + (r() - 0.5) * 1.2;
    const lean = (k - (n - 1) / 2) * 0.55 + (r() - 0.5);
    const top = [bx + lean, by - h * (0.85 + r() * 0.2)];
    out.push(path(`M${f(bx)},${f(by)} Q${f(bx + lean * 0.3)},${f(by - h * 0.5)} ${f(top[0])},${f(top[1])}`, 'none', darken(stalk, 0.12), 0.75));
    if (stage <= 3) out.push(leaf(bx, by - h * 0.25, h * 0.45, 0.8, -90 + lean * 14 + (k % 2 ? 25 : -25), mix(C.leaf, stalk, 0.4), false));
    if (head) {
      const ang = Math.atan2(-1, lean * 0.12) * 0;
      void ang;
      out.push(ellipse(top[0], top[1] - 1.6, 1.15, 2.6, head, darken(head, 0.4), 0.4, `transform="rotate(${f(lean * 6)} ${f(top[0])} ${f(top[1])})"`));
      if (stage === 4) {
        out.push(line([top[0] - 0.4, top[1] - 1.2], [top[0] + 0.4, top[1] - 1.8], lighten(head, 0.4), 0.35));
        out.push(line([top[0], top[1] - 4], [top[0] + lean * 0.3, top[1] - 6.2], '#E9C96D', 0.3));
      }
    }
  }
  return out.join('');
}

function pumpkinPlant(x, y, stage, r) {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#efe3b9');
  if (stage === 1) return mound(x, y) + sprout(x, y, C.leafLight, 1.1);
  const out = [];
  const s = stage === 2 ? 0.75 : 1;
  out.push(ellipse(x, y + 0.8, 7 * s, 2.6 * s, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"'));
  // curly vine
  out.push(path(`M${f(x - 5 * s)},${f(y + 1)} q${f(2)},${f(-2)} ${f(4)},${f(-0.5)} t${f(5)},${f(0)}`, 'none', C.leafLight, 0.6));
  const lobes = [[-4, -1.6], [3.8, -1.8], [-1.5, -3.6], [1.8, -3.4], [0, -0.6]];
  for (const [dx, dy] of lobes) {
    const lx = x + dx * s, ly = y + dy * s, rr = 2.5 * s + r() * 0.5;
    const col = mix(C.leaf, C.leafLight, r() * 0.5);
    out.push(path(`M${f(lx - rr)},${f(ly)} q${f(rr * 0.2)},${f(-rr * 1.2)} ${f(rr)},${f(-rr * 0.9)} q${f(rr * 0.8)},${f(-rr * 0.3)} ${f(rr)},${f(rr * 0.9)} q${f(-rr * 0.3)},${f(rr * 0.8)} ${f(-rr)},${f(rr * 0.6)} q${f(-rr * 0.8)},${f(-rr * 0.1)} ${f(-rr)},${f(-rr * 0.6)}Z`, col, darken(col, 0.45), 0.45));
    out.push(line([lx, ly + rr * 0.3], [lx, ly - rr * 0.6], lighten(col, 0.3), 0.3, 'opacity="0.6"'));
  }
  if (stage >= 3) {
    const ripe = stage === 4;
    const pc = ripe ? '#F08A24' : '#B7C44E';
    const R = ripe ? 3.6 : 2.4;
    const px = x + 0.6, py = y + 0.6;
    out.push(ellipse(px, py, R * 1.25, R, pc, darken(pc, 0.45), 0.55));
    for (const t of [-0.55, 0, 0.55]) out.push(ellipse(px + t * R, py, R * 0.42, R * 0.97, 'none', darken(pc, 0.25), 0.4));
    out.push(ellipse(px - R * 0.45, py - R * 0.45, R * 0.35, R * 0.22, lighten(pc, 0.5), 'none', 0, 'opacity="0.7"'));
    out.push(path(`M${f(px)},${f(py - R + 0.2)} l${f(0.3)},${f(-1.6)} l${f(0.9)},${f(-0.2)}`, 'none', '#6B4A22', 0.9));
  }
  return out.join('');
}

function eggplantPlant(x, y, stage, r) {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#d8cfa0');
  if (stage === 1) return mound(x, y) + sprout(x, y, mix(C.leafLight, '#6a8f4a', 0.3), 1);
  const out = [];
  const s = stage === 2 ? 0.7 : stage === 3 ? 0.9 : 1;
  const leafCol = mix(C.leaf, '#4f7a46', 0.4);
  out.push(ellipse(x, y + 0.6, 5.6 * s, 2.2 * s, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"'));
  out.push(line([x, y], [x, y - 7 * s], '#5d4a5c', 0.9));
  for (const [a, hy, l] of [[-160, 1.5, 5], [-20, 1.5, 5], [-140, 4, 5.4], [-40, 4, 5.4], [-110, 6.5, 4.5], [-70, 6.5, 4.5]]) {
    out.push(leaf(x, y - hy * s, l * s, 2.1 * s, a + (r() - 0.5) * 10, mix(leafCol, C.leafLight, r() * 0.4)));
  }
  if (stage >= 3) {
    const ripe = stage === 4;
    const fc = ripe ? '#5B2C83' : '#9B7FB0';
    for (const dx of ripe ? [-2.3, 2.4] : [1.8]) {
      const fx = x + dx, fy = y - 2.2;
      const L = ripe ? 4.6 : 2.8;
      out.push(path(`M${f(fx - 0.9)},${f(fy)} Q${f(fx - 2)},${f(fy + L * 0.8)} ${f(fx)},${f(fy + L)} Q${f(fx + 2)},${f(fy + L * 0.8)} ${f(fx + 0.9)},${f(fy)}Z`, fc, darken(fc, 0.5), 0.45));
      out.push(path(`M${f(fx - 0.5)},${f(fy + L * 0.3)} q${f(-0.6)},${f(L * 0.3)} ${f(0)},${f(L * 0.55)}`, 'none', lighten(fc, 0.45), 0.5, 'opacity="0.7"'));
      out.push(path(`M${f(fx - 1.3)},${f(fy + 0.4)} l${f(1.3)},${f(-1)} l${f(1.3)},${f(1)}`, '#5E8C3A', '#2f4a1e', 0.35));
    }
  }
  return out.join('');
}

function soybeanPlant(x, y, stage, r) {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#e6d49a');
  if (stage === 1) return mound(x, y) + sprout(x, y, C.leafLight, 0.9);
  const out = [];
  const s = stage === 2 ? 0.75 : 1;
  const col = stage === 4 ? '#B7B24A' : stage === 3 ? mix(C.leafLight, '#b9b450', 0.25) : C.leafLight;
  out.push(ellipse(x, y + 0.6, 5.6 * s, 2.2 * s, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"'));
  for (let k = 0; k < 9; k++) {
    const a = -170 + k * 20 + (r() - 0.5) * 10;
    const hy = 1 + (k % 3) * 2;
    out.push(leaf(x, y - hy * s, (3.8 + r()) * s, 1.8 * s, a, mix(col, C.leaf, (k % 2) * 0.3)));
  }
  if (stage === 4) {
    for (const [dx, dy] of [[-2.4, -2], [2.2, -1.5], [0, -4.4], [-0.8, -0.2], [1.4, -3.4]]) {
      out.push(path(`M${f(x + dx - 1.2)},${f(y + dy)} q${f(1.2)},${f(1.6)} ${f(2.4)},${f(0)}`, '#D8C47A', '#7a6a2c', 0.45));
      out.push(circle(x + dx - 0.4, y + dy + 0.4, 0.35, '#efe2a8'), circle(x + dx + 0.5, y + dy + 0.4, 0.35, '#efe2a8'));
    }
  }
  return out.join('');
}

function witheredPlant(x, y, r, tall) {
  const out = [];
  const col = '#8B6B3E';
  out.push(ellipse(x, y + 0.5, 4.5, 1.6, '#3b2a16', 'none', 0, 'opacity="0.3"'));
  const n = tall ? 6 : 4;
  for (let k = 0; k < n; k++) {
    const dx = (k - (n - 1) / 2) * 1.1;
    const h = (tall ? 9 : 5) * (0.7 + r() * 0.4);
    const droop = (dx >= 0 ? 1 : -1) * (2 + r() * 2);
    out.push(path(`M${f(x + dx)},${f(y)} q${f(droop * 0.2)},${f(-h)} ${f(droop)},${f(-h * 0.55)}`, 'none', mix(col, '#5e4a33', r() * 0.5), 0.75));
    out.push(leaf(x + dx + droop * 0.4, y - h * 0.6, 2.4, 0.9, dx >= 0 ? 60 : 120, mix('#a1824e', '#6f5638', r()), false));
  }
  return out.join('');
}


// ---- Shared builder for bushy crops --------------------------------------------
function bushPlant(opt) {
  return (x, y, stage, r) => {
    if (stage === 0) return mound(x, y) + seeds(x, y, opt.seed ?? '#e2d29a');
    if (stage === 1) return mound(x, y) + sprout(x, y, opt.sprout ?? C.leafLight, 1);
    const out = [];
    const s = stage === 2 ? 0.7 : stage === 3 ? 0.9 : 1;
    const H = opt.height * s;
    out.push(ellipse(x, y + 0.6, opt.spread * s, opt.spread * 0.4 * s, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"'));
    if (opt.stake) {
      out.push(line([x + 0.4, y + 0.5], [x + 0.4, y - opt.height * 1.05], '#8B5A33', 0.9));
      out.push(line([x + 0.1, y + 0.5], [x + 0.1, y - opt.height * 1.05], '#B07A48', 0.4));
    }
    if (opt.stem) out.push(line([x, y], [x, y - H * 0.85], opt.stem, 0.8));
    const n = opt.leaves ?? 8;
    for (let k = 0; k < n; k++) {
      const hy = (k / (n - 1)) * H * 0.8 + 0.5;
      const side = k % 2 ? 1 : -1;
      const a = (side > 0 ? -35 : -145) + (r() - 0.5) * 22 + (opt.droop ?? 0) * side;
      const col = mix(opt.leaf, C.leafLight, r() * 0.35);
      out.push(leaf(x + (r() - 0.5), y - hy, (opt.leafLen + r()) * s, opt.leafWid * s, a, col));
    }
    if (opt.top) out.push(leaf(x, y - H * 0.85, opt.leafLen * 0.8 * s, opt.leafWid * s, -90, mix(opt.leaf, C.leafLight, 0.3)));
    if (stage >= 3 && opt.fruit) {
      for (const [dx, dy] of opt.spots) out.push(opt.fruit(x + dx * s, y - dy * s, stage === 4, r));
    }
    return out.join('');
  };
}

const berry = (col, hi, size) => (x, y, ripe, r) => {
  const c = ripe ? col : mix('#C9D98A', col, 0.15);
  let o = '';
  for (const [dx, dy] of [[0, 0], [1.1 * size, 0.4], [0.5 * size, -0.9 * size]]) {
    o += circle(x + dx + (r() - 0.5) * 0.2, y + dy, size, c, darken(c, 0.5), 0.35);
    o += circle(x + dx - size * 0.35, y + dy - size * 0.35, size * 0.3, lighten(c, ripe ? 0.55 : 0.3), 'none', 0, 'opacity="0.85"');
  }
  return o;
};

const raspberryPlant = bushPlant({
  leaf: '#4E8F3A', height: 9, spread: 5.5, leafLen: 3.6, leafWid: 1.6, leaves: 9, stem: '#7a5a3a',
  spots: [[-2.4, 3], [2.2, 4.4], [0.2, 6.6], [-1.2, 1.4]],
  fruit: (x, y, ripe) => {
    const c = ripe ? '#D81E5B' : '#D9C38A';
    let o = '';
    for (const [dx, dy] of [[0, 0], [0.8, 0.3], [-0.8, 0.3], [0, 0.9], [0.5, -0.6], [-0.5, -0.6], [0, 1.6]]) o += circle(x + dx, y + dy, 0.62, c, darken(c, 0.45), 0.25);
    return o + circle(x - 0.4, y - 0.5, 0.3, lighten(c, 0.6));
  },
});

const blueberryPlant = bushPlant({
  leaf: '#3F8040', height: 8, spread: 6, leafLen: 3.2, leafWid: 1.5, leaves: 10, stem: '#6d4e3a',
  spots: [[-2.6, 2.6], [2.4, 3.6], [0, 5.8], [-0.6, 1]],
  fruit: berry('#3F5FB8', '#9fb8ff', 0.95),
});

const tomatoPlant = bushPlant({
  leaf: '#3F8A33', height: 12, spread: 5, leafLen: 3.8, leafWid: 1.7, leaves: 9, stake: true, stem: '#4f7a2e',
  spots: [[-2, 4], [2.2, 6], [-1.4, 8.6], [1.6, 2.2]],
  fruit: (x, y, ripe) => {
    const c = ripe ? '#E5372A' : '#9CC25A';
    return circle(x, y, 1.9, c, darken(c, 0.5), 0.45) + ellipse(x - 0.6, y - 0.7, 0.6, 0.4, lighten(c, 0.6), 'none', 0, 'opacity="0.9"') +
      path(`M${f(x - 1)},${f(y - 1.6)} l${f(1)},${f(-0.6)} l${f(1)},${f(0.6)}`, '#3f7a28', '#24461a', 0.3);
  },
});

const pepperPlant = bushPlant({
  leaf: '#3E8C3A', height: 9, spread: 5.5, leafLen: 3.6, leafWid: 1.6, leaves: 9, stem: '#4f7a2e',
  spots: [[-2.2, 4.2], [2.3, 5], [0, 2.6]],
  fruit: (x, y, ripe) => {
    const c = ripe ? '#D6301F' : '#5DA93A';
    return path(`M${f(x - 1.1)},${f(y - 1)} Q${f(x - 1.6)},${f(y + 2.4)} ${f(x + 0.2)},${f(y + 3.6)} Q${f(x + 1.4)},${f(y + 1.8)} ${f(x + 1.1)},${f(y - 1)}Z`, c, darken(c, 0.5), 0.4) +
      line([x - 0.4, y - 0.2], [x - 0.5, y + 2], lighten(c, 0.5), 0.45, 'opacity="0.8"') + line([x, y - 1], [x + 0.3, y - 2.2], '#3f7a28', 0.7);
  },
});

const peasPlant = bushPlant({
  leaf: '#5AA346', height: 12, spread: 4.5, leafLen: 2.8, leafWid: 1.4, leaves: 10, stake: true, stem: '#5aa346', droop: 15,
  spots: [[-1.8, 4], [1.8, 6.2], [-1.4, 8.6], [1.4, 2.4]],
  fruit: (x, y, ripe) => {
    const c = ripe ? '#4FB52E' : '#B9DE8A';
    const k = ripe ? 1.4 : 1;
    let o = path(`M${f(x - 0.8 * k)},${f(y - 1.8 * k)} Q${f(x + 1.4 * k)},${f(y)} ${f(x + 0.2 * k)},${f(y + 2.2 * k)} Q${f(x - 1.6 * k)},${f(y + 0.2 * k)} ${f(x - 0.8 * k)},${f(y - 1.8 * k)}Z`, c, darken(c, 0.55), 0.45);
    if (ripe) for (const t of [-1, 0, 1]) o += circle(x - 0.1 + t * 0.2, y + t * 1.4, 0.6, lighten(c, 0.45));
    return o;
  },
});

const artichokePlant = bushPlant({
  leaf: '#7FA58E', height: 7, spread: 6.5, leafLen: 4.8, leafWid: 1.5, leaves: 8, droop: 25, top: true, sprout: '#93B9A0',
  spots: [[0, 7.5], [-2.8, 4.5], [2.8, 4.8]],
  fruit: (x, y, ripe) => {
    const c = ripe ? '#6E9A5C' : '#9BBF8A';
    let o = ellipse(x, y, 2.1, 2.6, c, darken(c, 0.5), 0.45);
    for (const [dy, w] of [[-1.2, 1.4], [0, 1.9], [1.2, 1.5]]) o += path(`M${f(x - w)},${f(y + dy)} q${f(w)},${f(1)} ${f(2 * w)},0`, 'none', darken(c, 0.35), 0.45);
    if (ripe) o += ellipse(x, y - 2.2, 1.1, 0.6, '#8E5BA8', '#4f2c63', 0.35);
    return o;
  },
});

const cottonPlant = bushPlant({
  leaf: '#4D8B3A', height: 10, spread: 5.5, leafLen: 3.2, leafWid: 1.6, leaves: 8, stem: '#7a5034',
  spots: [[-2.4, 3.6], [2.4, 5.2], [0, 8.2], [-1.6, 6.6], [1.6, 1.8]],
  fruit: (x, y, ripe) => {
    if (!ripe) return circle(x, y, 1, '#8DBA5E', '#3e6a28', 0.35);
    let o = '';
    for (const [dx, dy] of [[0, 0], [1, 0.4], [-1, 0.4], [0, -0.8]]) o += circle(x + dx, y + dy, 1.1, '#FFFFFF', '#bdb7aa', 0.35);
    return o + path(`M${f(x - 1.3)},${f(y + 1.2)} l${f(1.3)},${f(0.8)} l${f(1.3)},${f(-0.8)}`, '#7a5034', '#4a2f1a', 0.3);
  },
});

const squashPlant = (x, y, stage, r) => {
  if (stage < 3) return pumpkinPlant(x, y, stage, r);
  // pumpkin-style leaves, then a yellow crookneck squash
  const base = pumpkinPlant(x, y, 2, r).replace(/<ellipse[^>]*opacity="0.35"\/>/, '');
  const ripe = stage === 4;
  const c = ripe ? '#F2C230' : '#C7CF6A';
  const px = x + 0.8, py = y + 0.8;
  return base + ellipse(x, y + 0.8, 7, 2.6, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.2"') +
    path(`M${f(px - 3.6)},${f(py + 0.6)} Q${f(px - 3.6)},${f(py - 2.2)} ${f(px)},${f(py - 1.8)} Q${f(px + 2.6)},${f(py - 2)} ${f(px + 3)},${f(py - 4)} Q${f(px + 4)},${f(py - 2)} ${f(px + 2)},${f(py + 0.4)} Q${f(px)},${f(py + 2.2)} ${f(px - 3.6)},${f(py + 0.6)}Z`, c, darken(c, 0.5), 0.5) +
    ellipse(px - 1.6, py - 0.6, 1.2, 0.5, lighten(c, 0.6), 'none', 0, 'opacity="0.8"') + line([px + 3, py - 4], [px + 3.5, py - 5], '#6B4A22', 0.8);
};

const ricePlant = (x, y, stage, r) => {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#efe3b9');
  const out = [ellipse(x, y + 0.5, 5.5, 2, '#4f8fa8', 'none', 0, 'opacity="0.45"'), mound(x, y)];
  const n = stage === 1 ? 4 : 10;
  const h = stage === 1 ? 4 : stage === 2 ? 8 : 11;
  const col = stage === 4 ? '#B89C3A' : stage === 3 ? '#7FA83E' : C.leaf;
  for (let k = 0; k < n; k++) {
    const bx = x + (k - (n - 1) / 2) * 0.7, lean = (k - (n - 1) / 2) * 0.5 + (r() - 0.5);
    const top = [bx + lean, y - h * (0.8 + r() * 0.25)];
    out.push(path(`M${f(bx)},${f(y)} Q${f(bx + lean * 0.2)},${f(y - h * 0.5)} ${f(top[0])},${f(top[1])}`, 'none', darken(col, 0.1), 0.8));
    if (stage >= 3 && k % 2 === 0) {
      const hc = stage === 4 ? '#E8D27A' : '#C9D98A';
      for (let g = 0; g < 4; g++) out.push(ellipse(top[0] + lean * 0.3 + g * 0.35, top[1] + g * 0.9, 0.45, 0.7, hc, darken(hc, 0.4), 0.2));
    }
  }
  return out.join('');
};

const sunflowerPlant = (x, y, stage, r) => {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#5b4a3a');
  if (stage === 1) return mound(x, y) + sprout(x, y, C.leafLight, 1.2);
  const out = [ellipse(x, y + 0.6, 4.5, 1.8, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"')];
  const H = stage === 2 ? 9 : stage === 3 ? 15 : 18;
  out.push(line([x, y], [x + 0.6, y - H], '#5E8F33', 1.1));
  for (const [hy, a] of [[0.25, -150], [0.3, -30], [0.55, -155], [0.6, -25]]) out.push(leaf(x + hy * 0.6, y - H * hy, 4.2, 2.2, a + (r() - 0.5) * 10, mix(C.leaf, C.leafLight, r() * 0.4)));
  const cx = x + 0.6, cy = y - H;
  if (stage === 2) return out.join('') + leaf(cx, cy + 1, 2.6, 1.2, -90, C.leafLight);
  if (stage === 3) return out.join('') + circle(cx, cy, 2.2, '#7FAE45', '#3e6a28', 0.4);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 360;
    out.push(ellipse(cx, cy - 3.3, 0.95, 2.1, '#FFC928', '#B07A0E', 0.3, `transform="rotate(${a} ${f(cx)} ${f(cy)})"`));
  }
  out.push(circle(cx, cy, 2.3, '#6B3E1E', '#3b2210', 0.4));
  for (let k = 0; k < 5; k++) out.push(circle(cx + (r() - 0.5) * 2.4, cy + (r() - 0.5) * 2.4, 0.3, '#A06A35'));
  return out.join('');
};

const grapePlant = (x, y, stage, r) => {
  if (stage === 0) return mound(x, y) + seeds(x, y, '#c9b88a');
  if (stage === 1) return mound(x, y) + sprout(x, y, C.leafLight, 1);
  const out = [ellipse(x, y + 0.6, 5.5, 2, darken(C.leaf, 0.4), 'none', 0, 'opacity="0.35"')];
  const H = 11;
  out.push(line([x - 3.5, y + 0.5], [x - 3.5, y - H], '#8B5A33', 0.9), line([x + 3.5, y + 0.5], [x + 3.5, y - H], '#8B5A33', 0.9));
  out.push(line([x - 3.5, y - H * 0.75], [x + 3.5, y - H * 0.75], '#6b5a4a', 0.4));
  out.push(path(`M${f(x)},${f(y)} q${f(-1)},${f(-H * 0.4)} ${f(0.4)},${f(-H * 0.75)} t${f(3)},0 M${f(x)},${f(y - H * 0.5)} q${f(-2)},${f(-1)} ${f(-3.5)},${f(-H * 0.25)}`, 'none', '#6d4e3a', 0.7));
  const s = stage === 2 ? 0.7 : 1;
  for (const [dx, dy] of [[-2.6, 0.72], [0, 0.82], [2.6, 0.72], [-1.4, 0.5], [1.4, 0.55]]) out.push(leaf(x + dx, y - H * dy, 3.4 * s, 2 * s, -90 + dx * 15, mix('#4F8F3A', C.leafLight, r() * 0.4)));
  if (stage >= 3) {
    const c = stage === 4 ? '#6B2D8F' : '#A7C46A';
    for (const dx of [-2, 1.8]) {
      const gx = x + dx, gy = y - H * 0.6;
      for (const [ox, oy] of [[0, 0], [-0.9, 0], [0.9, 0], [-0.45, 0.9], [0.45, 0.9], [0, 1.8], [0, 2.6]]) out.push(circle(gx + ox, gy + oy, 0.65, c, darken(c, 0.5), 0.25));
      out.push(circle(gx - 0.6, gy - 0.2, 0.25, lighten(c, 0.6)));
    }
  }
  return out.join('');
};

const SPECIES = {
  strawberry: { draw: strawberryPlant, tall: false },
  wheat: { draw: wheatPlant, tall: true },
  pumpkin: { draw: pumpkinPlant, tall: false },
  eggplant: { draw: eggplantPlant, tall: true },
  soybean: { draw: soybeanPlant, tall: false },
  squash: { draw: squashPlant, tall: false },
  artichoke: { draw: artichokePlant, tall: false },
  rice: { draw: ricePlant, tall: true },
  raspberry: { draw: raspberryPlant, tall: true },
  cotton: { draw: cottonPlant, tall: true },
  pepper: { draw: pepperPlant, tall: false },
  blueberry: { draw: blueberryPlant, tall: false },
  tomato: { draw: tomatoPlant, tall: true },
  sunflower: { draw: sunflowerPlant, tall: true },
  grape: { draw: grapePlant, tall: true },
  peas: { draw: peasPlant, tall: true },
};
export const CROP_IDS = Object.keys(SPECIES);
export const STAGE_NAMES = ['seeded', 'early', 'mid', 'late', 'ripe', 'withered'];

/** The plants on one plot for a crop and stage (overlay drawn on top of the soil sprite). */
export function crop(cropId, stage) {
  const sp = SPECIES[cropId];
  const r = rng(cropId.length * 131 + stage * 7 + 3);
  const out = [];
  // Pumpkins sprawl, so they only use five spots.
  const spots = (cropId === 'pumpkin' || cropId === 'squash') && stage >= 2 ? SPOTS.filter((_, i) => [0, 2, 4, 6, 8].includes(i)) : SPOTS;
  for (const [gx, gy] of spots) {
    const [x, y] = P(gx + (r() - 0.5) * 0.1, gy + (r() - 0.5) * 0.1, LIP);
    out.push(stage === 5 ? witheredPlant(x, y, r, sp.tall) : sp.draw(x, y, stage, r));
  }
  // invisible anchor points keep every stage's bounds consistent with the plot diamond
  out.push(circle(...P(0, 0), 0.01, 'none'), circle(...P(4, 4), 0.01, 'none'));
  return { key: `crop.${cropId}.${STAGE_NAMES[stage]}`, footprint: { w: 4, h: 4 }, pivot: 'center', layer: 'crop', svg: out.join('') };
}

/** Market icon: one ripe plant drawn large, so the seed card reads at a glance. */
export function cropIcon(cropId) {
  const sp = SPECIES[cropId];
  const r = rng(cropId.length * 17 + 5);
  const body = `<ellipse cx="0" cy="1.2" rx="9" ry="3.2" fill="${darken(C.tilledMid, 0.1)}"/>` + sp.draw(0, 0, 4, r);
  return { key: `icon.crop.${cropId}`, footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'ui', svg: `<g transform="scale(2.6)">${body}</g>` };
}

/** Just the plant drawing of a crop (centred on 0,0), for signs and badges. */
export function cropPlantSvg(cropId) {
  const sp = SPECIES[cropId];
  return sp.draw(0, 0, 4, rng(cropId.length * 17 + 5));
}
