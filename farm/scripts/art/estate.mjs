// B3 estate art: palms, more animals, decorations and the storage shed.
// Same conventions as objects.mjs: P(x, y, z) is relative to the footprint origin,
// +x runs to the lower right, +y to the lower left, items face the viewer's lower left.
import { P, PALETTE as C, poly, path, ellipse, circle, line, mix, darken, lighten, rng, id, linear, radial, shadow, box, f, pts } from './lib.mjs';

const asset = (key, w, h, svg, pivot = 'front', layer = 'upright') => ({ key, footprint: { w, h }, pivot, layer, svg: svg.join('') });

/** Points of a disc of radius r (grid units) around a grid point, perpendicular to `axis`. */
function disc(cx, cy, cz, r, axis, n = 28) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a) * r, s = Math.sin(a) * r;
    if (axis === 'z') out.push(P(cx + c, cy + s, cz));
    else if (axis === 'y') out.push(P(cx + c, cy, cz + s));
    else out.push(P(cx, cy + c, cz + s));
  }
  return out;
}

/** An upright cylinder: body from z0 to z1, with its top drawn. Returns svg parts. */
function cylinder(cx, cy, r, z0, z1, col, opts = {}) {
  const { top = lighten(col, 0.15), stroke = darken(col, 0.5), sw = 0.6, gid = id('cyl') } = opts;
  const [lx] = P(cx - r * 0.7071, cy + r * 0.7071, 0);
  const [rx] = P(cx + r * 0.7071, cy - r * 0.7071, 0);
  const rxPx = rx - lx;
  const [, by] = P(cx, cy, z0);
  const [, ty] = P(cx, cy, z1);
  const ry = r * 6 * Math.SQRT2;
  const [mx] = P(cx, cy, 0);
  const out = [];
  out.push(`<defs>${linear(gid, lx, 0, rx, 0, [[0, lighten(col, 0.12)], [0.45, col], [1, darken(col, 0.3)]])}</defs>`);
  out.push(path(`M${f(lx)},${f(ty)} L${f(lx)},${f(by)} A${f(rxPx / 2)},${f(ry)} 0 0 0 ${f(rx)},${f(by)} L${f(rx)},${f(ty)}Z`, `url(#${gid})`, stroke, sw));
  out.push(ellipse(mx, ty, rxPx / 2, ry, top, stroke, sw));
  return { svg: out.join(''), lx, rx, by, ty, ry, mx };
}

// ---------------------------------------------------------------- palms
const PALMS = {
  date: { frond: '#4F8F3A', fruit: '#8A4B1F', unripe: '#C9A33A', lean: -1 },
  banana: { frond: '#5FAE3E', fruit: '#F2D13A', unripe: '#9CC547', lean: 1 },
};
export const PALM_IDS = Object.keys(PALMS);

export function palm(kind, ready) {
  const t = PALMS[kind];
  const out = [shadow(0.5, 0.5, 12, 5, 0.24)];
  const [bx, by] = P(0.5, 0.5);
  const topX = bx + 4 * t.lean, topY = by - 34;
  // ringed trunk
  const tg = id('ptrunk');
  out.push(`<defs>${linear(tg, bx - 3, 0, bx + 3, 0, [[0, '#B08356'], [0.6, '#8C6239'], [1, '#6A4627']])}</defs>`);
  out.push(path(`M${f(bx - 2.6)},${f(by)} Q${f(bx - 1)},${f(by - 18)} ${f(topX - 1.5)},${f(topY)} L${f(topX + 1.5)},${f(topY)} Q${f(bx + 1.4)},${f(by - 18)} ${f(bx + 2.6)},${f(by)} Z`, `url(#${tg})`, '#4a2f1a', 0.6));
  for (let k = 1; k < 9; k++) {
    const u = k / 9;
    const x = bx + (topX - bx) * u * u, y = by + (topY - by) * u;
    const w = 2.6 - u * 1.1;
    out.push(path(`M${f(x - w)},${f(y)} q${f(w)},${f(1.2)} ${f(w * 2)},0`, 'none', '#5a3a1f', 0.55, 'opacity="0.8"'));
  }
  // fronds radiating from the crown: curved, saw-edged leaves
  const r = rng(kind.length * 17 + 3);
  const fronds = [];
  for (let k = 0; k < 11; k++) {
    const a = -Math.PI * 1.05 + (k / 10) * Math.PI * 1.1 + (r() - 0.5) * 0.18;
    fronds.push({ a, len: 17 + r() * 5, droop: 7 + r() * 5, shade: r() });
  }
  // a few fronds hanging toward the viewer
  fronds.push({ a: Math.PI * 0.62, len: 14, droop: 9, shade: 0.4 }, { a: Math.PI * 0.3, len: 15, droop: 10, shade: 0.7 });
  const drawFrond = ({ a, len, droop, shade }) => {
    const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.5 + droop;
    const qx = topX + Math.cos(a) * len * 0.55, qy = topY + Math.sin(a) * len * 0.35 - 4;
    const at = (u) => [(1 - u) ** 2 * topX + 2 * (1 - u) * u * qx + u * u * ex, (1 - u) ** 2 * topY + 2 * (1 - u) * u * qy + u * u * ey];
    const left = [], right = [];
    const N = 10;
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const [x, y] = at(u);
      const [x2, y2] = at(Math.min(1, u + 0.02));
      let nx = -(y2 - y), ny = x2 - x;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l; ny /= l;
      const w = 3.6 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6 * (k % 2 ? 1 : 0.62);
      left.push([x + nx * w, y + ny * w]);
      right.push([x - nx * w, y - ny * w]);
    }
    const col = mix(t.frond, darken(t.frond, 0.3), shade * 0.6);
    out.push(poly([...left, ...right.reverse()], col, darken(t.frond, 0.5), 0.45));
    out.push(path(`M${f(topX)},${f(topY)} Q${f(qx)},${f(qy)} ${f(ex)},${f(ey)}`, 'none', lighten(t.frond, 0.4), 0.55));
  };
  fronds.filter((x) => Math.sin(x.a) < -0.2).forEach(drawFrond);
  fronds.filter((x) => Math.sin(x.a) >= -0.2).forEach(drawFrond);
  // fruit hangs under the crown
  if (kind === 'banana') {
    const col = ready ? t.fruit : t.unripe;
    out.push(line([topX, topY + 1], [topX + 1, topY + 9], '#6b7a2a', 0.8));
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 4; k++) {
        const x = topX - 3 + k * 2 + row * 0.4, y = topY + 3 + row * 2.4;
        out.push(path(`M${f(x)},${f(y)} q${f(-1.6)},${f(1.4)} ${f(-0.6)},${f(3)} q${f(0.9)},${f(-1.2)} ${f(1.4)},${f(-2.8)}Z`, col, darken(col, 0.45), 0.35));
      }
    }
  } else {
    const col = ready ? t.fruit : t.unripe;
    for (const dx of [-3.5, 2.5]) {
      out.push(path(`M${f(topX + dx * 0.3)},${f(topY + 1)} q${f(dx * 0.6)},${f(2)} ${f(dx)},${f(4)}`, 'none', '#b98a3a', 0.6));
      for (let k = 0; k < 9; k++) {
        const x = topX + dx + ((k % 3) - 1) * 1.1, y = topY + 4.5 + Math.floor(k / 3) * 1.3;
        out.push(ellipse(x, y, 0.75, 0.95, col, darken(col, 0.4), 0.25));
      }
    }
  }
  out.push(circle(topX, topY, 1.8, '#6b4a26'));
  return asset(`tree.${kind}.${ready ? 'ready' : 'growing'}`, 1, 1, out);
}

// ---------------------------------------------------------------- small birds (1x1)
export function chicken() {
  const out = [shadow(0.5, 0.5, 6.5, 2.8, 0.26)];
  const [cx, cy] = P(0.5, 0.5);
  const white = '#FBF8F1', ol = '#6d6255', red = '#D8322A', beak = '#F0A824';
  out.push(line([cx - 1, cy - 4], [cx - 1.4, cy - 0.3], beak, 0.8), line([cx + 1.4, cy - 4], [cx + 1.6, cy - 0.2], beak, 0.8));
  out.push(path(`M${f(cx - 2.4)},${f(cy - 0.3)} l${f(1)},0 M${f(cx + 1)},${f(cy - 0.2)} l${f(1.2)},0`, 'none', beak, 0.7));
  // tail feathers
  out.push(path(`M${f(cx + 3)},${f(cy - 8)} q${f(3.5)},${f(-4)} ${f(3.4)},${f(-6.5)} q${f(-0.4)},${f(3)} ${f(-1)},${f(5)} q${f(1.8)},${f(-1.5)} ${f(2.4)},${f(-3.4)} q${f(0)},${f(3.4)} ${f(-3)},${f(6)}Z`, white, ol, 0.5));
  const g = id('hen');
  out.push(`<defs>${radial(g, cx - 1.5, cy - 9, 8, [[0, '#ffffff'], [0.7, white], [1, '#ddd3c0']])}</defs>`);
  out.push(ellipse(cx + 0.6, cy - 6, 5, 3.8, `url(#${g})`, ol, 0.6));
  out.push(path(`M${f(cx - 0.5)},${f(cy - 6.5)} q${f(2.5)},${f(-0.8)} ${f(4)},${f(1)} q${f(-2)},${f(1.6)} ${f(-4)},${f(-1)}Z`, '#e9e1cf', ol, 0.4)); // wing
  // head
  const hx = cx - 3.2, hy = cy - 10.2;
  out.push(ellipse(hx + 0.8, hy + 2.2, 2, 2.6, white, ol, 0.5));
  out.push(circle(hx, hy, 2.3, white, ol, 0.55));
  out.push(path(`M${f(hx - 1.3)},${f(hy - 1.8)} q${f(0.2)},${f(-1.8)} ${f(1)},${f(-1.2)} q${f(0.4)},${f(-1.3)} ${f(1)},${f(-0.3)} q${f(0.8)},${f(-0.9)} ${f(1)},${f(0.4)} q${f(-1.4)},${f(0.8)} ${f(-3)},${f(1.1)}Z`, red, darken(red, 0.4), 0.35));
  out.push(path(`M${f(hx - 2.2)},${f(hy - 0.2)} l${f(-1.8)},${f(0.8)} l${f(1.8)},${f(0.6)}Z`, beak, '#a8701a', 0.35));
  out.push(ellipse(hx - 1.5, hy + 1.6, 0.6, 1, red));
  out.push(circle(hx - 0.6, hy - 0.4, 0.45, '#1d1714'), circle(hx - 0.5, hy - 0.55, 0.15, '#fff'));
  return asset('animal.chicken', 1, 1, out);
}

export function duck() {
  const out = [shadow(0.5, 0.5, 6.5, 2.8, 0.26)];
  const [cx, cy] = P(0.5, 0.5);
  const white = '#FAF8F2', ol = '#6d6658', orange = '#F08A1E';
  out.push(path(`M${f(cx - 2.6)},${f(cy - 0.6)} l${f(2)},0 l${f(-0.6)},${f(-1.2)}Z M${f(cx + 0.6)},${f(cy - 0.4)} l${f(2)},0 l${f(-0.6)},${f(-1.2)}Z`, orange, '#a95a12', 0.35));
  out.push(line([cx - 1.4, cy - 3.6], [cx - 1.4, cy - 1.2], orange, 0.8), line([cx + 1.6, cy - 3.6], [cx + 1.6, cy - 1], orange, 0.8));
  const g = id('duck');
  out.push(`<defs>${radial(g, cx - 1, cy - 8, 8, [[0, '#ffffff'], [0.7, white], [1, '#d9d2c2']])}</defs>`);
  out.push(path(`M${f(cx - 4)},${f(cy - 5.5)} q${f(0)},${f(-4.4)} ${f(5)},${f(-4.2)} q${f(3.2)},${f(0)} ${f(5.4)},${f(-2.4)} q${f(-0.2)},${f(3)} ${f(-1.6)},${f(4.6)} q${f(-1.6)},${f(3.2)} ${f(-5.4)},${f(3.4)} q${f(-3.4)},${f(0)} ${f(-3.4)},${f(-1.4)}Z`, `url(#${g})`, ol, 0.6));
  out.push(path(`M${f(cx - 0.5)},${f(cy - 6.6)} q${f(3)},${f(-0.6)} ${f(4.4)},${f(1.4)}`, 'none', '#cfc6b3', 0.6));
  const hx = cx - 3.1, hy = cy - 11;
  out.push(path(`M${f(hx - 0.6)},${f(hy + 1)} q${f(0.4)},${f(3)} ${f(1.6)},${f(5)} l${f(2)},${f(-0.6)} q${f(-1)},${f(-2)} ${f(-0.8)},${f(-4.4)}Z`, white, ol, 0.5));
  out.push(circle(hx + 0.4, hy, 2.4, white, ol, 0.55));
  out.push(path(`M${f(hx - 1.6)},${f(hy + 0.3)} q${f(-2.6)},${f(-0.2)} ${f(-3)},${f(0.9)} q${f(1.4)},${f(0.9)} ${f(3)},${f(0.3)}Z`, orange, '#a95a12', 0.4));
  out.push(circle(hx - 0.2, hy - 0.6, 0.45, '#1d1714'), circle(hx - 0.1, hy - 0.75, 0.15, '#fff'));
  return asset('animal.duck', 1, 1, out);
}

// ---------------------------------------------------------------- four-legged animals (2x2)
/**
 * A cow-shaped body plan: far legs, tail, body, near legs, then the head
 * (drawn by `head`). Keeps every animal at the same scale as the approved cow.
 */
function quadruped(key, o) {
  const out = [shadow(1, 1, o.shadow ?? 14, 5.8, 0.26)];
  const [cx, cy] = P(1, 1);
  const legH = o.legH ?? 7;
  const bodyY = cy - legH - (o.bodyRy ?? 7) * 0.6;
  const leg = (dx, dy, col, w = 2.8) => {
    out.push(path(`M${f(cx + dx - w / 2)},${f(cy + dy - legH - 1)} l0,${f(legH + 1)} l${f(w)},0 l0,${f(-legH - 1)}Z`, col, o.ol, 0.5));
    out.push(path(`M${f(cx + dx - w / 2)},${f(cy + dy - 1.3)} l0,${f(1.3)} l${f(w)},0 l0,${f(-1.3)}Z`, o.hoof, o.ol, 0.4));
  };
  for (const [dx, dy] of [[5.5, -2.5], [-3.5, 1]]) leg(dx, dy, o.legFar ?? darken(o.body, 0.12), o.legW);
  o.tail?.(out, cx, bodyY);
  const g = id('qb');
  out.push(`<defs>${radial(g, cx - 2, bodyY - 5, 18, [[0, lighten(o.body, 0.3)], [0.6, o.body], [1, darken(o.body, 0.2)]])}</defs>`);
  out.push(ellipse(cx + 1.5, bodyY, o.bodyRx ?? 12, o.bodyRy ?? 7, `url(#${g})`, o.ol, 0.8, `transform="rotate(-24 ${f(cx + 1.5)} ${f(bodyY)})"`));
  o.markings?.(out, cx, bodyY);
  for (const [dx, dy] of [[7.5, -1], [-1.5, 2.8]]) leg(dx, dy, o.body, o.legW);
  o.head(out, cx - (o.headDx ?? 10.5), bodyY - (o.headUp ?? 1.5));
  return asset(key, 2, 2, out);
}

export function pig() {
  const pink = '#F4B4B0', pinkD = '#D98C88', ol = '#8a4a47';
  return quadruped('animal.pig', {
    body: pink, ol, hoof: '#7a4a44', legH: 4.5, bodyRx: 12.5, bodyRy: 8, legW: 3,
    tail: (out, cx, by) => out.push(path(`M${f(cx + 12.5)},${f(by - 3)} q${f(3)},${f(-2)} ${f(1.5)},${f(-3.5)} q${f(-1.6)},${f(0.4)} ${f(0)},${f(1.8)}`, 'none', pinkD, 0.9)),
    markings: (out, cx, by) => out.push(path(`M${f(cx - 2)},${f(by - 5)} q${f(5)},${f(-2.4)} ${f(10)},${f(-1)}`, 'none', '#fff', 0.8, 'opacity="0.45"')),
    headDx: 10, headUp: 0,
    head: (out, hx, hy) => {
      out.push(path(`M${f(hx - 3.6)},${f(hy - 3)} l${f(-1.4)},${f(-3.6)} l${f(3.6)},${f(1.4)}Z`, pinkD, ol, 0.5));
      out.push(path(`M${f(hx + 2.2)},${f(hy - 4)} l${f(2)},${f(-3.2)} l${f(1)},${f(3.4)}Z`, pinkD, ol, 0.5));
      out.push(ellipse(hx, hy, 5, 4.6, pink, ol, 0.7));
      out.push(ellipse(hx - 1.2, hy + 1.6, 2.6, 2, '#F7C7C3', ol, 0.55));
      out.push(ellipse(hx - 2, hy + 1.6, 0.45, 0.75, '#9b4f4b'), ellipse(hx - 0.4, hy + 1.6, 0.45, 0.75, '#9b4f4b'));
      out.push(ellipse(hx - 2.2, hy - 1.6, 0.6, 0.8, '#231c18'), ellipse(hx + 1.6, hy - 1.6, 0.6, 0.8, '#231c18'));
      out.push(ellipse(hx + 2.8, hy + 1, 1, 0.6, '#ec8f8f', 'none', 0, 'opacity="0.6"'));
    },
  });
}

export function goat() {
  const fur = '#EDE4D3', ol = '#6b5e4c';
  return quadruped('animal.goat', {
    body: fur, ol, hoof: '#4a3b2c', legH: 8, bodyRx: 10.5, bodyRy: 6.2, legW: 2.3, shadow: 12,
    tail: (out, cx, by) => out.push(path(`M${f(cx + 10.5)},${f(by - 4.5)} l${f(2.4)},${f(-2.8)} l${f(-0.6)},${f(3.4)}Z`, fur, ol, 0.5)),
    markings: (out, cx, by) => out.push(path(`M${f(cx - 4)},${f(by - 3)} q${f(6)},${f(-4)} ${f(12)},${f(-3)}`, 'none', '#c9b99a', 1.4, 'opacity="0.55"')),
    headDx: 9.5, headUp: 5,
    head: (out, hx, hy) => {
      out.push(path(`M${f(hx + 1.5)},${f(hy + 2)} l${f(4)},${f(5)} l${f(2)},${f(-2)} l${f(-3.5)},${f(-5)}Z`, fur, ol, 0.5)); // neck
      out.push(path(`M${f(hx - 1)},${f(hy - 3.5)} q${f(1)},${f(-4)} ${f(4)},${f(-4.4)}`, 'none', '#8a7a64', 1.3)); // horns
      out.push(path(`M${f(hx + 1)},${f(hy - 3)} q${f(1.6)},${f(-3)} ${f(4.4)},${f(-2.8)}`, 'none', '#a89880', 1.1));
      out.push(ellipse(hx - 3.4, hy - 1.2, 2.4, 0.9, fur, ol, 0.45, `transform="rotate(20 ${f(hx - 3.4)} ${f(hy - 1.2)})"`));
      out.push(ellipse(hx, hy, 3.4, 4.2, fur, ol, 0.65, `transform="rotate(18 ${f(hx)} ${f(hy)})"`));
      out.push(path(`M${f(hx - 1.6)},${f(hy + 3.6)} l${f(0.6)},${f(3.4)} l${f(1.2)},${f(-3)}Z`, '#d8ccb4', ol, 0.4)); // beard
      out.push(ellipse(hx - 1.2, hy + 2.4, 1.6, 1, '#d9b9a8'));
      out.push(ellipse(hx - 0.8, hy - 1, 0.65, 0.8, '#231c18'), circle(hx - 0.6, hy - 1.2, 0.22, '#fff'));
    },
  });
}

export function horse() {
  const coat = '#9A5B34', mane = '#3A2418', ol = '#3e2516';
  return quadruped('animal.horse', {
    body: coat, ol, hoof: '#2a1d16', legH: 10, bodyRx: 12, bodyRy: 6.4, legW: 2.4, shadow: 14,
    tail: (out, cx, by) => out.push(path(`M${f(cx + 11.5)},${f(by - 4.5)} q${f(4)},${f(2)} ${f(3)},${f(11)} q${f(-2)},${f(-3)} ${f(-3.6)},${f(-9)}Z`, mane, '#1d120b', 0.5)),
    markings: (out, cx, by) => out.push(path(`M${f(cx - 4)},${f(by - 3.5)} q${f(6)},${f(-4.4)} ${f(13)},${f(-3)}`, 'none', '#c98a5a', 1.2, 'opacity="0.5"')),
    headDx: 9, headUp: 9,
    head: (out, hx, hy) => {
      out.push(path(`M${f(hx + 0.5)},${f(hy + 2)} l${f(6.5)},${f(8.5)} l${f(3.4)},${f(-2.6)} l${f(-5.8)},${f(-8.4)}Z`, coat, ol, 0.6)); // neck
      out.push(path(`M${f(hx + 2.6)},${f(hy - 1.6)} q${f(4)},${f(3.4)} ${f(7.6)},${f(9.4)} l${f(1)},${f(-1)} q${f(-3)},${f(-6)} ${f(-7)},${f(-9.6)}Z`, mane, '#1d120b', 0.4)); // mane
      out.push(path(`M${f(hx + 0.4)},${f(hy - 3.6)} l${f(0.4)},${f(-3)} l${f(1.6)},${f(2.4)}Z`, coat, ol, 0.45)); // ear
      out.push(path(`M${f(hx + 2.8)},${f(hy - 2)} q${f(-2)},${f(-0.6)} ${f(-5.6)},${f(5.4)} q${f(-0.4)},${f(2.6)} ${f(2.2)},${f(2.6)} q${f(2.6)},${f(-1.6)} ${f(4.4)},${f(-4.6)}Z`, coat, ol, 0.65)); // face
      out.push(ellipse(hx - 2.2, hy + 4.8, 1.9, 1.3, '#6b3d24', ol, 0.4));
      out.push(path(`M${f(hx + 0.4)},${f(hy - 1.6)} l${f(-1.4)},${f(3.4)}`, 'none', '#f4e6d4', 1)); // blaze
      out.push(ellipse(hx + 1, hy + 0.4, 0.6, 0.8, '#1d120b'), circle(hx + 1.15, hy + 0.2, 0.2, '#fff'));
    },
  });
}

// ---------------------------------------------------------------- fences
const FENCE = {
  white: { rail: C.fence, top: '#ffffff', side: '#C9CBBD', ol: '#7f8277' },
  wood: { rail: '#A2754A', top: '#B98B5C', side: '#7F5835', ol: '#4a3019' },
};

/** A fence post in the middle of the cell with rails running out to the edges named in `arms`. */
function fencePiece(key, mat, arms) {
  const m = FENCE[mat];
  const out = [];
  const rails = (arm) => {
    for (const z of mat === 'wood' ? [0.38, 0.88] : [0.45, 0.95]) {
      const o = { top: m.top, left: m.rail, right: m.side, stroke: m.ol, sw: 0.4 };
      if (arm === '-x') out.push(box(0, 0.47, z, 0.5, 0.06, 0.16, m.rail, o));
      if (arm === '+x') out.push(box(0.5, 0.47, z, 0.5, 0.06, 0.16, m.rail, o));
      if (arm === '-y') out.push(box(0.47, 0, z, 0.06, 0.5, 0.16, m.rail, o));
      if (arm === '+y') out.push(box(0.47, 0.5, z, 0.06, 0.5, 0.16, m.rail, o));
    }
  };
  // soft shadow strip under each arm
  for (const a of arms) {
    const r = { '-x': [0, 0.35, 0.5, 0.75], '+x': [0.5, 0.35, 1, 0.75], '-y': [0.35, 0, 0.75, 0.5], '+y': [0.35, 0.5, 0.75, 1] }[a];
    out.push(poly([P(r[0], r[1]), P(r[2], r[1]), P(r[2], r[3]), P(r[0], r[3])], '#1f3312', 'none', 0, 'opacity="0.12"'));
  }
  arms.filter((a) => a[0] === '-').forEach(rails);
  const s = mat === 'wood' ? 0.13 : 0.11;
  out.push(box(0.5 - s, 0.5 - s, 0, 2 * s, 2 * s, 1.35, m.rail, { top: m.top, left: m.rail, right: m.side, stroke: m.ol, sw: 0.45 }));
  const [tx, ty] = P(0.5, 0.5, 1.35);
  if (mat === 'white') out.push(path(`M${f(tx - 2.6)},${f(ty + 1.3)} L${f(tx)},${f(ty - 2.2)} L${f(tx + 2.6)},${f(ty + 1.3)}`, m.rail, m.ol, 0.45));
  else out.push(line([tx - 1.2, ty + 2], [tx + 0.8, ty + 3.2], '#6b4628', 0.4, 'opacity="0.7"'));
  arms.filter((a) => a[0] === '+').forEach(rails);
  return asset(key, 1, 1, out);
}

const CORNER_ARMS = [['+x', '+y'], ['-x', '+y'], ['-x', '-y'], ['+x', '-y']];
export const fenceCorner = (rot) => fencePiece(`decor.fence_corner.${rot}`, 'white', CORNER_ARMS[rot]);
export const woodFence = (rot) => fencePiece(`decor.wood_fence.${rot}`, 'wood', rot === 0 ? ['-x', '+x'] : ['-y', '+y']);

export function gate() {
  const out = [];
  const m = FENCE.white;
  const o = { top: m.top, left: m.rail, right: m.side, stroke: m.ol, sw: 0.45 };
  out.push(poly([P(0, 0.35), P(2, 0.35), P(2, 0.75), P(0, 0.75)], '#1f3312', 'none', 0, 'opacity="0.12"'));
  // worn dirt where the gate swings
  out.push(ellipse(...P(1, 0.85), 10, 3.2, '#b48a5a', 'none', 0, 'opacity="0.35"'));
  const post = (x) => {
    out.push(box(x - 0.13, 0.37, 0, 0.26, 0.26, 1.7, m.rail, o));
    const [tx, ty] = P(x, 0.5, 1.7);
    out.push(ellipse(tx, ty - 0.6, 1.8, 1.4, m.top, m.ol, 0.45));
  };
  post(0.13);
  // gate leaf: frame, slats and a cross brace
  const g0 = 0.3, g1 = 1.72, y = 0.5;
  for (const z of [0.25, 1.15]) out.push(box(g0, y - 0.03, z, g1 - g0, 0.06, 0.14, m.rail, o));
  for (let k = 0; k <= 5; k++) {
    const x = g0 + (k * (g1 - g0)) / 5;
    out.push(poly([P(x - 0.03, y + 0.03, 0.25), P(x + 0.03, y + 0.03, 0.25), P(x + 0.03, y + 0.03, 1.29), P(x - 0.03, y + 0.03, 1.29)], m.rail, m.ol, 0.35));
  }
  out.push(line(P(g0, y + 0.04, 0.3), P(g1, y + 0.04, 1.25), m.rail, 1.3), line(P(g0, y + 0.04, 0.3), P(g1, y + 0.04, 1.25), m.ol, 0.3, 'opacity="0.5"'));
  out.push(circle(...P(1.62, y + 0.05, 0.75), 0.5, '#8a8f94'));
  post(1.87);
  return asset('decor.gate', 2, 1, out);
}

// ---------------------------------------------------------------- flat things
/** Convex hull (screen points). */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function patch(r, n, jitter, seed) {
  const g = rng(seed);
  const outPts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = r * (1 - jitter / 2 + g() * jitter);
    outPts.push([0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr]);
  }
  return outPts;
}

export function dirtPath() {
  const out = [];
  const g = rng(41);
  const diamond = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
  out.push(poly(diamond, '#C49A68', '#a27a4c', 0.5));
  out.push(poly([P(0.12, 0.12), P(0.88, 0.12), P(0.88, 0.88), P(0.12, 0.88)], '#CCA472', 'none', 0, 'opacity="0.8"'));
  for (let k = 0; k < 7; k++) {
    const [x, y] = P(0.15 + g() * 0.7, 0.15 + g() * 0.7);
    out.push(ellipse(x, y, 0.8 + g() * 0.6, 0.45 + g() * 0.3, g() < 0.5 ? '#a98055' : '#dcbb8a', 'none', 0, 'opacity="0.85"'));
  }
  for (let k = 0; k < 3; k++) {
    const [x, y] = P(0.2 + g() * 0.6, 0.2 + g() * 0.6);
    out.push(ellipse(x, y, 0.9, 0.5, '#9d9a92', '#6e6b64', 0.3));
  }
  return asset('decor.dirt_path', 1, 1, out, 'center', 'ground');
}

export function stonePath() {
  const out = [];
  const diamond = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
  out.push(poly(diamond, '#6fa851', 'none', 0, 'opacity="0.55"'));
  const stones = [[0.3, 0.3, 0.2], [0.72, 0.32, 0.17], [0.34, 0.72, 0.17], [0.7, 0.7, 0.2]];
  stones.forEach(([x, y, r], k) => {
    const pts0 = patch(r, 9, 0.3, 7 + k).map(([px, py]) => P(x - 0.5 + px, y - 0.5 + py, 0));
    out.push(poly(pts0.map(([a, b]) => [a, b + 0.8]), '#6f6c66', 'none', 0, 'opacity="0.55"'));
    out.push(poly(pts0, k % 2 ? '#BDB8AD' : '#C9C4B9', '#77736b', 0.45));
    const [hx, hy] = P(x - 0.05, y - 0.05, 0);
    out.push(ellipse(hx, hy, 1.3, 0.5, '#e4e0d6', 'none', 0, 'opacity="0.7"'));
  });
  return asset('decor.stone_path', 1, 1, out, 'center', 'ground');
}

export function pond() {
  const out = [];
  const g = rng(77);
  const ring = (r, seed) => patch(r, 22, 0.12, seed).map(([x, y]) => P(x * 4, y * 4, 0));
  out.push(poly(ring(0.5, 5), '#C9B07A', '#9c8656', 0.6)); // sandy bank
  const wg = id('water');
  const [cx, cy] = P(2, 2);
  out.push(`<defs>${radial(wg, cx - 6, cy - 6, 40, [[0, '#7FD0E6'], [0.55, '#46A9CF'], [1, '#2B7FB0']])}</defs>`);
  out.push(poly(ring(0.42, 5), `url(#${wg})`, '#2a6d93', 0.8));
  for (let k = 0; k < 5; k++) {
    const [x, y] = P(1 + g() * 2, 1 + g() * 2);
    out.push(path(`M${f(x - 4)},${f(y)} q${f(4)},${f(-1.4)} ${f(8)},0`, 'none', '#d4f2fb', 0.7, 'opacity="0.7"'));
  }
  // lily pads with a flower
  for (const [gx, gy, flower] of [[1.4, 2.4, true], [2.5, 1.5, false], [2.7, 2.6, false]]) {
    const [x, y] = P(gx, gy);
    out.push(path(`M${f(x)},${f(y)} L${f(x + 3)},${f(y - 0.8)} A3,1.6 0 1 1 ${f(x + 2.6)},${f(y + 1)}Z`, '#5DA947', '#3f7f35', 0.4));
    if (flower) out.push(circle(x + 0.4, y - 0.6, 1.1, '#F6A6C1', '#c96b8b', 0.35), circle(x + 0.4, y - 0.6, 0.4, '#FFE27A'));
  }
  // reeds at the back edge
  for (const [gx, gy] of [[0.5, 1.2], [0.7, 0.8], [1.2, 0.45], [3.3, 0.7]]) {
    const [x, y] = P(gx, gy);
    for (let k = 0; k < 4; k++) out.push(path(`M${f(x + k)},${f(y)} q${f(-0.5)},${f(-4)} ${f(k - 1.5)},${f(-7 - k)}`, 'none', k % 2 ? '#4E9D43' : '#6DB451', 0.8));
    out.push(ellipse(x + 1.4, y - 7, 0.6, 1.6, '#7a4a26'));
  }
  return asset('decor.pond', 4, 4, out, 'front', 'ground');
}

// ---------------------------------------------------------------- small decorations
export function flowerBed() {
  const out = [shadow(1, 1.05, 22, 9, 0.18)];
  const wood = '#8B5A33';
  out.push(box(0.1, 0.1, 0, 1.8, 1.8, 0.28, wood, { top: '#6B4226', stroke: '#4a2f1a', sw: 0.5 }));
  out.push(poly([P(0.25, 0.25, 0.28), P(1.75, 0.25, 0.28), P(1.75, 1.75, 0.28), P(0.25, 1.75, 0.28)], '#5a3a22', '#3e2716', 0.4));
  const g = rng(19);
  const cols = ['#F06A8A', '#FFD54A', '#F7F3F0', '#B07CE0', '#FF8A3D'];
  const spots = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) spots.push([0.4 + i * 0.3 + (g() - 0.5) * 0.08, 0.4 + j * 0.3 + (g() - 0.5) * 0.08]);
  spots.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  spots.forEach(([x, y], k) => {
    const [px, py] = P(x, y, 0.28);
    const col = cols[(k * 7 + Math.floor(g() * 3)) % cols.length];
    out.push(path(`M${f(px)},${f(py)} l${f(0.3)},${f(-4)}`, 'none', '#3f8a35', 0.7));
    out.push(ellipse(px - 1.4, py - 2, 1.4, 0.7, '#5DA947'), ellipse(px + 1.6, py - 2.6, 1.3, 0.6, '#4E9D43'));
    const fx = px + 0.3, fy = py - 4.6;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      out.push(circle(fx + Math.cos(a) * 1, fy + Math.sin(a) * 0.8, 0.9, col, darken(col, 0.35), 0.25));
    }
    out.push(circle(fx, fy, 0.55, col === '#FFD54A' ? '#C46A1A' : '#FFD54A'));
  });
  return asset('decor.flower_bed', 2, 2, out);
}

export function hayRoll() {
  const out = [shadow(0.5, 0.55, 11, 4.5, 0.24)];
  const hay = '#D9A947', hayL = '#EFCB6E', ol = '#86601f';
  const r = 0.4, y0 = 0.15, y1 = 0.85, cx = 0.5;
  const back = disc(cx, y0, r + 0.02, r, 'y');
  const front = disc(cx, y1, r + 0.02, r, 'y');
  // body: the outline around both end discs
  out.push(poly(back, darken(hay, 0.1), ol, 0.5));
  const bg = id('roll');
  out.push(`<defs>${linear(bg, ...P(cx, 0.5, 2 * r), ...P(cx, 0.5, 0), [[0, hayL], [1, darken(hay, 0.2)]])}</defs>`);
  out.push(poly(hull([...back, ...front]), `url(#${bg})`, ol, 0.5));
  const g = rng(23);
  for (let k = 0; k < 14; k++) {
    const yy = y0 + 0.05 + g() * (y1 - y0 - 0.1);
    const a = g() * Math.PI;
    const p = P(cx + Math.cos(a) * r, yy, r + 0.02 + Math.sin(a) * r);
    out.push(line(p, [p[0] - 2.2, p[1] - 1.1], g() < 0.5 ? '#F7DC8E' : '#B68733', 0.45, 'opacity="0.8"'));
  }
  out.push(poly(front, hay, ol, 0.6));
  const [fx, fy] = P(cx, y1, r + 0.02);
  for (let k = 1; k <= 3; k++) {
    const sp = disc(cx, y1, r + 0.02, (r * k) / 3.4, 'y', 20);
    out.push(poly(sp, 'none', k % 2 ? '#B68733' : '#F2D27E', 0.55, 'opacity="0.8"'));
  }
  out.push(circle(fx, fy, 0.8, '#B68733'));
  return asset('decor.hay_roll', 1, 1, out);
}

export function barrel() {
  const out = [shadow(0.5, 0.55, 8, 3.4, 0.25)];
  const wood = '#9A6538';
  const c = cylinder(0.5, 0.5, 0.33, 0, 0.9, wood, { top: '#7a4c28', stroke: '#4a2f1a' });
  out.push(c.svg);
  for (let k = 1; k < 6; k++) {
    const x = c.lx + ((c.rx - c.lx) * k) / 6;
    out.push(line([x, c.ty + 1.5], [x, c.by + c.ry * Math.sqrt(1 - ((x - c.mx) / ((c.rx - c.lx) / 2)) ** 2) - 0.5], '#5a3a1f', 0.4, 'opacity="0.6"'));
  }
  for (const z of [0.2, 0.7]) {
    const [, yy] = P(0.5, 0.5, z);
    out.push(path(`M${f(c.lx)},${f(yy)} A${f((c.rx - c.lx) / 2)},${f(c.ry)} 0 0 0 ${f(c.rx)},${f(yy)}`, 'none', '#55585c', 1.1));
  }
  out.push(ellipse(c.mx, c.ty, (c.rx - c.lx) / 2 - 0.8, c.ry - 0.5, '#6b4226', '#4a2f1a', 0.4));
  out.push(path(`M${f(c.mx - 2)},${f(c.ty)} l${f(4)},0`, 'none', '#4a2f1a', 0.4));
  return asset('decor.barrel', 1, 1, out);
}

export function bench() {
  const out = [shadow(1, 0.55, 16, 4, 0.2)];
  const wood = '#A8743F', ol = '#4a2f1a', iron = '#3d3f42';
  const o = { stroke: ol, sw: 0.45 };
  for (const x of [0.25, 1.75]) {
    out.push(box(x - 0.06, 0.3, 0, 0.12, 0.08, 0.5, iron, { stroke: '#1d1e20', sw: 0.4 }));
    out.push(box(x - 0.06, 0.7, 0, 0.12, 0.08, 0.5, iron, { stroke: '#1d1e20', sw: 0.4 }));
    out.push(box(x - 0.06, 0.25, 0.5, 0.12, 0.08, 0.75, iron, { stroke: '#1d1e20', sw: 0.4 }));
  }
  for (let k = 0; k < 3; k++) out.push(box(0.12, 0.32 + k * 0.17, 0.5, 1.76, 0.14, 0.08, wood, o));
  for (let k = 0; k < 2; k++) out.push(box(0.12, 0.24, 0.72 + k * 0.28, 1.76, 0.05, 0.18, wood, o));
  return asset('decor.bench', 2, 1, out);
}

export function scarecrow() {
  const out = [shadow(0.5, 0.5, 7, 3, 0.25)];
  const [x, y] = P(0.5, 0.5);
  const ol = '#3a2618';
  out.push(path(`M${f(x - 0.9)},${f(y)} l0,${f(-26)} l${f(1.8)},0 l0,${f(26)}Z`, '#8B5A33', ol, 0.5));
  out.push(path(`M${f(x - 9)},${f(y - 19.5)} l${f(18)},0 l0,${f(1.6)} l${f(-18)},0Z`, '#8B5A33', ol, 0.5));
  // shirt with patches and straw hands
  out.push(path(`M${f(x - 8)},${f(y - 20.5)} l${f(16)},0 l${f(-1.5)},${f(4)} l${f(-3)},${f(-0.6)} l${f(-0.6)},${f(8)} l${f(-6.8)},0 l${f(-0.6)},${f(-8)} l${f(-3)},${f(0.6)}Z`, '#4F7FB8', ol, 0.6));
  out.push(path(`M${f(x - 2)},${f(y - 15)} l${f(2.4)},0 l0,${f(2.4)} l${f(-2.4)},0Z`, '#E0B13D', ol, 0.35));
  out.push(path(`M${f(x + 1.6)},${f(y - 12)} l${f(2)},0 l0,${f(2)} l${f(-2)},0Z`, '#D9473B', ol, 0.35));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) out.push(line([x + s * 8, y - 19.5], [x + s * (9.5 + k * 0.4), y - 18.5 + k * 1.1], '#E3B653', 0.6));
  }
  for (let k = 0; k < 5; k++) out.push(line([x - 2.6 + k * 1.3, y - 9], [x - 3 + k * 1.5, y - 6.5], '#E3B653', 0.6));
  // sack head and straw hat
  out.push(circle(x, y - 24, 3.8, '#E9D6A6', ol, 0.6));
  out.push(circle(x - 1.3, y - 24.4, 0.55, '#3a2618'), circle(x + 1.3, y - 24.4, 0.55, '#3a2618'));
  out.push(path(`M${f(x - 1.6)},${f(y - 22.4)} q${f(1.6)},${f(1.2)} ${f(3.2)},0`, 'none', '#3a2618', 0.5));
  out.push(ellipse(x, y - 27, 6.5, 1.6, C.gold, '#8a6a1c', 0.5));
  out.push(path(`M${f(x - 3.4)},${f(y - 27)} q${f(0.4)},${f(-4)} ${f(3.4)},${f(-4)} q${f(3)},0 ${f(3.4)},${f(4)}Z`, '#EBC15E', '#8a6a1c', 0.5));
  out.push(path(`M${f(x - 3.3)},${f(y - 27.8)} q${f(3.3)},${f(1)} ${f(6.6)},0`, 'none', '#D9473B', 0.9));
  // crow friend
  out.push(ellipse(x + 8.4, y - 21.4, 1.8, 1.2, '#26262a'), circle(x + 7, y - 22.3, 1, '#26262a'), path(`M${f(x + 6.1)},${f(y - 22.3)} l${f(-1)},${f(0.3)} l${f(1)},${f(0.3)}Z`, '#E8A41F'));
  return asset('decor.scarecrow', 1, 1, out);
}

export function well() {
  const out = [shadow(1, 1.05, 18, 8, 0.24)];
  const stone = '#A9A398';
  const c = cylinder(1, 1, 0.72, 0, 0.75, stone, { top: '#8c867c', stroke: '#5c574e' });
  out.push(c.svg);
  const g = rng(31);
  for (let row = 0; row < 3; row++) {
    const [, yy] = P(1, 1, 0.22 + row * 0.25);
    for (let k = 0; k < 5; k++) {
      const x = c.lx + 1.5 + k * ((c.rx - c.lx - 3) / 4) + (row % 2) * 2;
      out.push(ellipse(x, yy + Math.sin(((x - c.mx) / (c.rx - c.lx)) * Math.PI) * 0, 1.6 + g() * 0.4, 1, '#bdb7ab', '#77736b', 0.3));
    }
  }
  out.push(ellipse(c.mx, c.ty, (c.rx - c.lx) / 2 - 1.6, c.ry - 1, '#2C5F80', '#2a3c48', 0.5));
  // posts, crank and roof
  for (const gy of [0.3, 1.7]) out.push(box(0.94, gy - 0.06, 0.75, 0.12, 0.12, 1.6, '#8B5A33', { stroke: '#4a2f1a', sw: 0.4 }));
  out.push(line(P(1, 0.3, 2.05), P(1, 1.7, 2.05), '#6B4226', 1.1));
  out.push(line(P(1, 1, 2.05), P(1, 1, 1.2), '#c9b48a', 0.5));
  out.push(path(`M${pts([P(0.92, 0.95, 1.25)])} l2,0 l-0.4,2.6 l-1.2,0Z`, '#9a9ea3', '#55585c', 0.4));
  const roof = '#B5503C';
  out.push(poly([P(0.4, 0.05, 2.25), P(1, 0.05, 2.9), P(1, 1.95, 2.9), P(0.4, 1.95, 2.25)], darken(roof, 0.15), '#5a241a', 0.5));
  out.push(poly([P(1, 0.05, 2.9), P(1.6, 0.05, 2.25), P(1.6, 1.95, 2.25), P(1, 1.95, 2.9)], roof, '#5a241a', 0.5));
  out.push(poly([P(0.4, 1.95, 2.25), P(1.6, 1.95, 2.25), P(1, 1.95, 2.9)], '#8B5A33', '#4a2f1a', 0.45));
  return asset('decor.well', 2, 2, out);
}

export function tent() {
  const out = [shadow(1.5, 1.6, 30, 13, 0.22)];
  const canvasA = '#F2E7CF', canvasB = '#D9473B', ol = '#5b3a2a';
  const x0 = 0.25, x1 = 2.75, y0 = 0.35, y1 = 2.65, zr = 2.5, xm = 1.5;
  // right slope (+x side) in stripes
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = y0 + ((y1 - y0) * k) / n, b = y0 + ((y1 - y0) * (k + 1)) / n;
    out.push(poly([P(xm, a, zr), P(xm, b, zr), P(x1, b, 0), P(x1, a, 0)], k % 2 ? darken(canvasA, 0.12) : darken(canvasB, 0.12), ol, 0.45));
  }
  // front gable (+y) with an open flap
  out.push(poly([P(x0, y1, 0), P(x1, y1, 0), P(xm, y1, zr)], canvasA, ol, 0.6));
  for (let k = 1; k < 4; k++) {
    const t = k / 4;
    out.push(line(P(x0 + (xm - x0) * t, y1, zr * t), P(x1 - (x1 - xm) * t, y1, zr * t), '#e0d2b2', 0.4));
  }
  out.push(poly([P(xm - 0.55, y1, 0), P(xm + 0.55, y1, 0), P(xm, y1, 1.6)], '#4a3428', ol, 0.5));
  out.push(poly([P(xm + 0.05, y1, 0), P(xm + 0.75, y1 + 0.15, 0), P(xm + 0.05, y1, 1.5)], '#e8dcc0', ol, 0.45));
  out.push(path(`M${pts([P(x0, y1, 0)])} L${pts([P(xm, y1, zr)])} L${pts([P(x1, y1, 0)])}`, 'none', canvasB, 1.2));
  // pole and pennant
  const [px, py] = P(xm, y1, zr);
  out.push(line([px, py], [px, py - 7], '#6b4226', 0.7), path(`M${f(px)},${f(py - 7)} l${f(-5)},${f(1.4)} l${f(5)},${f(1.4)}Z`, '#FFD54A', '#a8851f', 0.4));
  // guy ropes and pegs
  for (const [gx, gy] of [[x1 + 0.35, y1 + 0.25], [x0 - 0.25, y1 + 0.3]]) out.push(line(P(gx, gy, 0), P(gx < xm ? x0 + 0.3 : x1 - 0.4, y1, 0.6), '#c9b48a', 0.4));
  return asset('decor.tent', 3, 3, out);
}

// ---------------------------------------------------------------- tall landmarks
export function silo() {
  const out = [shadow(1.5, 1.6, 26, 11, 0.24)];
  const brick = '#B4493A';
  const c = cylinder(1.5, 1.5, 1.15, 0, 4.6, brick, { top: brick, stroke: '#5a241a' });
  out.push(c.svg);
  for (let k = 1; k < 10; k++) {
    const [, yy] = P(1.5, 1.5, k * 0.46);
    out.push(path(`M${f(c.lx)},${f(yy)} A${f((c.rx - c.lx) / 2)},${f(c.ry)} 0 0 0 ${f(c.rx)},${f(yy)}`, 'none', k % 4 ? '#9a3d30' : '#E8E2D4', k % 4 ? 0.4 : 1.2, k % 4 ? 'opacity="0.6"' : ''));
  }
  // ladder up the front
  const [lx0, lyBot] = P(1.5 - 0.15, 1.5 + 1.15, 0.2);
  const [, lyTop] = P(1.5, 2.65, 4.4);
  for (const dx of [-1.6, 1.6]) out.push(line([lx0 + 3 + dx, lyBot], [lx0 + 3 + dx, lyTop], '#55585c', 0.6));
  for (let yy = lyBot - 2; yy > lyTop; yy -= 3) out.push(line([lx0 + 1.4, yy], [lx0 + 4.6, yy], '#55585c', 0.5));
  // silver dome
  const [mx, ty] = [c.mx, c.ty];
  const rx = (c.rx - c.lx) / 2;
  const dg = id('dome');
  out.push(`<defs>${radial(dg, mx - rx * 0.4, ty - 10, rx * 1.6, [[0, '#FFFFFF'], [0.5, '#C9CED3'], [1, '#7F868D']])}</defs>`);
  out.push(path(`M${f(mx - rx - 0.6)},${f(ty)} A${f(rx + 0.6)},${f(rx * 0.85)} 0 0 1 ${f(mx + rx + 0.6)},${f(ty)} A${f(rx + 0.6)},${f(c.ry + 0.4)} 0 0 1 ${f(mx - rx - 0.6)},${f(ty)}Z`, `url(#${dg})`, '#5d646b', 0.7));
  out.push(circle(mx, ty - rx * 0.85, 1.2, '#9aa1a8', '#5d646b', 0.4));
  return asset('decor.silo', 3, 3, out);
}

export function windmill() {
  const out = [shadow(2.5, 2.6, 40, 17, 0.22)];
  const wall = '#EFE6D2', ol = '#5b4a38', cap = '#7A4E35';
  const [bx, by] = P(2.5, 2.5, 0);
  const [, topY] = P(2.5, 2.5, 6.6);
  const rb = 26, rt = 15; // half widths in px at base and top
  // stone base ring
  out.push(ellipse(bx, by - 1, rb + 3, 11, '#A9A398', '#5c574e', 0.6));
  const tg = id('tower');
  out.push(`<defs>${linear(tg, bx - rb, 0, bx + rb, 0, [[0, '#FFFBF0'], [0.5, wall], [1, '#C9BEA6']])}</defs>`);
  out.push(path(`M${f(bx - rb)},${f(by - 4)} L${f(bx - rt)},${f(topY)} L${f(bx + rt)},${f(topY)} L${f(bx + rb)},${f(by - 4)} A${f(rb)},${f(9)} 0 0 1 ${f(bx - rb)},${f(by - 4)}Z`, `url(#${tg})`, ol, 0.8));
  for (const u of [0.3, 0.62]) {
    const yy = by - 4 + (topY - by + 4) * u, hw = rb + (rt - rb) * u;
    out.push(path(`M${f(bx - hw)},${f(yy)} A${f(hw)},${f(7)} 0 0 0 ${f(bx + hw)},${f(yy)}`, 'none', '#d8ccb0', 0.8));
  }
  // door and windows
  out.push(path(`M${f(bx - 5)},${f(by + 3)} l0,${f(-12)} q${f(5)},${f(-5)} ${f(10)},0 l0,${f(12)}Z`, '#6B4226', ol, 0.6));
  out.push(line([bx, by + 3], [bx, by - 13], '#4a2f1a', 0.5));
  for (const [dx, u] of [[-9, 0.45], [7, 0.7]]) {
    const yy = by - 4 + (topY - by + 4) * u;
    out.push(path(`M${f(bx + dx - 2.4)},${f(yy + 3)} l0,${f(-5)} q${f(2.4)},${f(-2.4)} ${f(4.8)},0 l0,${f(5)}Z`, '#3b4b57', '#fff', 0.8));
  }
  // conical cap
  const cg = id('cap');
  out.push(`<defs>${linear(cg, bx - rt, 0, bx + rt, 0, [[0, lighten(cap, 0.25)], [1, darken(cap, 0.25)]])}</defs>`);
  out.push(path(`M${f(bx - rt - 4)},${f(topY + 1)} Q${f(bx - 4)},${f(topY - 20)} ${f(bx)},${f(topY - 22)} Q${f(bx + 4)},${f(topY - 20)} ${f(bx + rt + 4)},${f(topY + 1)} A${f(rt + 4)},${f(5)} 0 0 1 ${f(bx - rt - 4)},${f(topY + 1)}Z`, `url(#${cg})`, '#3e2516', 0.7));
  for (let k = -2; k <= 2; k++) out.push(path(`M${f(bx + k * 4.4)},${f(topY + 2 + Math.abs(k) * -0.6)} Q${f(bx + k * 1.6)},${f(topY - 12)} ${f(bx)},${f(topY - 21)}`, 'none', darken(cap, 0.35), 0.45, 'opacity="0.7"'));
  // sails on the front-left side of the cap
  const hubX = bx - 9, hubY = topY - 4;
  const sail = (ang) => {
    const a = (ang * Math.PI) / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    const nx = -dy, ny = dx;
    const L = 46, W = 7.5;
    const p = (s, t) => [hubX + dx * s + nx * t, hubY + dy * s * 0.92 + ny * t];
    out.push(line(p(0, 0), p(L, 0), '#5a3a1f', 1.3));
    out.push(poly([p(9, 0.8), p(L, 0.8), p(L, W), p(9, W)], '#FBF6EA', '#6b4628', 0.5, 'opacity="0.95"'));
    for (let k = 1; k < 6; k++) {
      const s = 9 + ((L - 9) * k) / 6;
      out.push(line(p(s, 0.8), p(s, W), '#8B5A33', 0.45));
    }
    out.push(line(p(9, (W + 0.8) / 2), p(L, (W + 0.8) / 2), '#8B5A33', 0.45));
  };
  [-60, 30, 120, 210].forEach(sail);
  out.push(circle(hubX, hubY, 3, '#6b4226', '#3e2516', 0.6), circle(hubX, hubY, 1.2, '#3e2516'));
  return asset('decor.windmill', 5, 5, out);
}

// ---------------------------------------------------------------- storage shed
export function storageShed() {
  const out = [shadow(2, 2.1, 34, 15, 0.24)];
  const wood = '#8F6A45', woodD = '#6E4F31', ol = '#3e2a18', trim = '#F3EEE2';
  const roof = '#4F7A5A', roofD = '#3B5D44';
  const x0 = 0.4, x1 = 3.6, y0 = 0.5, y1 = 3.5, Hw = 2.2, rz = 3.6, rc = 2;
  out.push(poly([P(rc - 0.0, 0.25, rz), P(x0 - 0.25, 0.25, Hw - 0.1), P(x0 - 0.25, y1 + 0.3, Hw - 0.1), P(rc, y1 + 0.3, rz)], darken(roof, 0.25), ol, 0.5)); // back slope peek
  // right wall (+x)
  out.push(poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, Hw), P(x1, y0, Hw)], woodD, ol, 0.7));
  for (let k = 1; k < 9; k++) {
    const gy = y0 + (k * (y1 - y0)) / 9;
    out.push(line(P(x1, gy, 0.05), P(x1, gy, Hw - 0.05), darken(woodD, 0.3), 0.4, 'opacity="0.6"'));
  }
  out.push(poly([P(x1, 1.5, 1), P(x1, 2.5, 1), P(x1, 2.5, 1.8), P(x1, 1.5, 1.8)], '#3b4b57', trim, 0.8));
  // front gable wall (+y)
  out.push(poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, Hw), P(rc, y1, rz - 0.05), P(x0, y1, Hw)], wood, ol, 0.7));
  for (let k = 1; k < 10; k++) {
    const gx = x0 + (k * (x1 - x0)) / 10;
    const top = gx < rc ? Hw + ((gx - x0) / (rc - x0)) * (rz - Hw) : Hw + ((x1 - gx) / (x1 - rc)) * (rz - Hw);
    out.push(line(P(gx, y1, 0.05), P(gx, y1, top - 0.1), darken(wood, 0.3), 0.4, 'opacity="0.55"'));
  }
  // double doors with white X braces
  const d0 = 1.15, d1 = 2.85, dh = 1.75;
  out.push(poly([P(d0, y1, 0), P(d1, y1, 0), P(d1, y1, dh), P(d0, y1, dh)], '#7A2F28', trim, 1.1));
  out.push(line(P(2, y1, 0), P(2, y1, dh), trim, 0.8));
  for (const [a, b] of [[d0, 2], [2, d1]]) out.push(line(P(a, y1, 0), P(b, y1, dh), trim, 0.8), line(P(a, y1, dh), P(b, y1, 0), trim, 0.8));
  // crate sign over the door
  out.push(box(1.7, y1, 2.25, 0.6, 0.1, 0.5, '#D9B27A', { stroke: '#6b4628', sw: 0.4 }));
  out.push(line(P(1.7, y1 + 0.1, 2.5), P(2.3, y1 + 0.1, 2.5), '#6b4628', 0.4));
  // roof slope (+x) and front bargeboard
  out.push(poly([P(rc, 0.25, rz), P(rc, y1 + 0.3, rz), P(x1 + 0.3, y1 + 0.3, Hw - 0.15), P(x1 + 0.3, 0.25, Hw - 0.15)], roof, ol, 0.7));
  for (let k = 1; k < 8; k++) {
    const gy = 0.25 + (k * (y1 + 0.05)) / 8;
    out.push(line(P(rc, gy, rz), P(x1 + 0.3, gy, Hw - 0.15), roofD, 0.5, 'opacity="0.7"'));
  }
  out.push(path(`M${pts([P(x0 - 0.25, y1 + 0.3, Hw - 0.1)])} L${pts([P(rc, y1 + 0.3, rz)])} L${pts([P(x1 + 0.3, y1 + 0.3, Hw - 0.15)])}`, 'none', trim, 1.3));
  out.push(line(P(rc, 0.25, rz), P(rc, y1 + 0.3, rz), lighten(roof, 0.3), 1));
  // a couple of crates outside
  out.push(box(3.65, 2.9, 0, 0.45, 0.45, 0.45, '#C9A06A', { stroke: '#6b4628', sw: 0.4 }));
  return asset('building.storage_shed', 4, 4, out);
}

export const ESTATE_ASSETS = () => [
  ...PALM_IDS.flatMap((k) => [palm(k, true), palm(k, false)]),
  chicken(), duck(), pig(), goat(), horse(),
  fenceCorner(0), fenceCorner(1), fenceCorner(2), fenceCorner(3), woodFence(0), woodFence(1), gate(),
  dirtPath(), stonePath(), pond(), flowerBed(), hayRoll(), barrel(), bench(), scarecrow(), well(), tent(), silo(), windmill(),
  storageShed(),
];
// keep tree-shakers honest about helpers used only in some builds
void mix;
