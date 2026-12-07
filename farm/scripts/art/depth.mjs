// B5 art: animal housing, orchard, crafting buildings, foundations, and item icons
// (materials, bushels, crafted goods, collectibles).
import { P, poly, path, ellipse, circle, line, darken, lighten, shadow, box, f, pts, rng } from './lib.mjs';
import { cropPlantSvg, CROP_IDS } from './crops.mjs';
import { tree } from './objects.mjs';

const asset = (key, w, h, svg, pivot = 'front') => ({ key, footprint: { w, h }, pivot, layer: 'upright', svg: svg.join('') });
const icon = (key, svg, scale = 1) => ({ key, footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'ui', svg: `<g transform="scale(${scale})">${svg.join('')}</g>` });

/**
 * A gabled building: ridge runs along y, front gable faces +y, long wall faces +x.
 * Returns helpers for putting things on the visible walls.
 */
export function gable(out, o) {
  const { x0, x1, y0, y1, Hw, rz, wall, roof, trim = '#F3EEE2', ol = '#3e2a18', boards = true } = o;
  const wallD = o.wallD ?? darken(wall, 0.18), roofD = darken(roof, 0.2);
  const rc = (x0 + x1) / 2;
  const eave = 0.3;
  out.push(poly([P(rc, y0 - eave, rz), P(x0 - eave, y0 - eave, Hw - 0.12), P(x0 - eave, y1 + eave, Hw - 0.12), P(rc, y1 + eave, rz)], darken(roof, 0.3), ol, 0.5));
  // right wall (+x)
  out.push(poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, Hw), P(x1, y0, Hw)], wallD, ol, 0.7));
  if (boards) for (let k = 1; k < Math.round((y1 - y0) * 3); k++) {
    const gy = y0 + k / 3;
    out.push(line(P(x1, gy, 0.05), P(x1, gy, Hw - 0.05), darken(wallD, 0.3), 0.4, 'opacity="0.5"'));
  }
  // front gable (+y)
  out.push(poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, Hw), P(rc, y1, rz - 0.05), P(x0, y1, Hw)], wall, ol, 0.7));
  if (boards) for (let k = 1; k < Math.round((x1 - x0) * 3); k++) {
    const gx = x0 + k / 3;
    const top = gx < rc ? Hw + ((gx - x0) / (rc - x0)) * (rz - Hw) : Hw + ((x1 - gx) / (x1 - rc)) * (rz - Hw);
    out.push(line(P(gx, y1, 0.05), P(gx, y1, top - 0.1), darken(wall, 0.3), 0.4, 'opacity="0.45"'));
  }
  const roofSlope = () => {
    out.push(poly([P(rc, y0 - eave, rz), P(rc, y1 + eave, rz), P(x1 + eave, y1 + eave, Hw - 0.15), P(x1 + eave, y0 - eave, Hw - 0.15)], roof, ol, 0.7));
    const rows = Math.max(4, Math.round((y1 - y0) * 2));
    for (let k = 1; k < rows; k++) {
      const gy = y0 - eave + (k * (y1 - y0 + 2 * eave)) / rows;
      out.push(line(P(rc, gy, rz), P(x1 + eave, gy, Hw - 0.15), roofD, 0.5, 'opacity="0.7"'));
    }
    out.push(path(`M${pts([P(x0 - eave, y1 + eave, Hw - 0.12)])} L${pts([P(rc, y1 + eave, rz)])} L${pts([P(x1 + eave, y1 + eave, Hw - 0.15)])}`, 'none', trim, 1.3));
    out.push(line(P(rc, y0 - eave, rz), P(rc, y1 + eave, rz), lighten(roof, 0.3), 1));
  };
  const frontDoor = (cx, w, h, col, xbrace = true) => {
    out.push(poly([P(cx - w / 2, y1, 0), P(cx + w / 2, y1, 0), P(cx + w / 2, y1, h), P(cx - w / 2, y1, h)], col, trim, 1.1));
    if (xbrace) {
      out.push(line(P(cx, y1, 0), P(cx, y1, h), trim, 0.8));
      for (const [a, b] of [[cx - w / 2, cx], [cx, cx + w / 2]]) out.push(line(P(a, y1, 0), P(b, y1, h), trim, 0.7), line(P(a, y1, h), P(b, y1, 0), trim, 0.7));
    }
  };
  const sideWindow = (gy, z0, z1, w = 0.8) => {
    out.push(poly([P(x1, gy - w / 2, z0), P(x1, gy + w / 2, z0), P(x1, gy + w / 2, z1), P(x1, gy - w / 2, z1)], '#3b4b57', trim, 0.8));
    out.push(line(P(x1, gy, z0), P(x1, gy, z1), trim, 0.5));
  };
  const frontWindow = (gx, z0, z1, w = 0.8) => {
    out.push(poly([P(gx - w / 2, y1, z0), P(gx + w / 2, y1, z0), P(gx + w / 2, y1, z1), P(gx - w / 2, y1, z1)], '#3b4b57', trim, 0.8));
    out.push(line(P(gx, y1, z0), P(gx, y1, z1), trim, 0.5));
  };
  return { roofSlope, frontDoor, sideWindow, frontWindow, rc };
}

/** Little round sign with a picture on the front gable. */
export function gableSign(out, gx, y, z, inner) {
  const [cx, cy] = P(gx, y, z);
  out.push(circle(cx, cy, 5.2, '#F6E7C1', '#6b4628', 0.8));
  out.push(`<g transform="translate(${f(cx)},${f(cy)})">${inner}</g>`);
}

export function chickenCoop() {
  const out = [shadow(2.5, 1.6, 38, 15, 0.24)];
  // little fenced run in front-right
  const g = gable(out, { x0: 0.4, x1: 3.4, y0: 0.4, y1: 2.6, Hw: 1.7, rz: 2.9, wall: '#E8C77A', roof: '#B5473A' });
  g.frontDoor(1.9, 0.75, 1.15, '#8a4b2c', false);
  // ramp to the door
  out.push(poly([P(1.55, 2.6, 0.02), P(2.25, 2.6, 0.02), P(2.25, 3, 0), P(1.55, 3, 0)], '#a77a4a', '#5a3e22', 0.4));
  g.sideWindow(1.5, 0.75, 1.3, 0.55);
  g.roofSlope();
  // nest boxes on the right
  out.push(box(3.4, 0.7, 0.3, 0.45, 1.5, 0.55, '#C89B5A', { stroke: '#5a3e22', sw: 0.4 }));
  // run fence posts
  for (let k = 0; k <= 4; k++) out.push(box(3.65 + k * 0.33, 2.85, 0, 0.06, 0.06, 0.55, '#F1F2EA', { stroke: '#8a8a80', sw: 0.25 }));
  out.push(line(P(3.65, 2.88, 0.45), P(4.98, 2.88, 0.45), '#F1F2EA', 1), line(P(3.65, 2.88, 0.22), P(4.98, 2.88, 0.22), '#F1F2EA', 1));
  // a hen and some grain
  const [hx, hy] = P(4.3, 2.2, 0.2);
  out.push(ellipse(hx, hy, 4, 3, '#fff', '#888', 0.4), circle(hx + 3.2, hy - 2.6, 1.8, '#fff', '#888', 0.4), path(`M${f(hx + 3)},${f(hy - 4.5)} l1,-1.4 l0.9,1.3Z`, '#d33'));
  return asset('building.chicken_coop', 5, 3, out);
}

export function dairyBarn() {
  const out = [shadow(3, 2.6, 52, 22, 0.24)];
  const g = gable(out, { x0: 0.5, x1: 5.5, y0: 0.5, y1: 4.5, Hw: 2.4, rz: 4.1, wall: '#EFEDE6', roof: '#4E6E8E', trim: '#3c5872', ol: '#2b3440' });
  // black cow patches on the white walls
  const r = rng(77);
  for (let k = 0; k < 6; k++) {
    const gx = 0.9 + r() * 4.2, gz = 0.4 + r() * 1.6;
    const [cx, cy] = P(gx, 4.5, gz);
    out.push(ellipse(cx, cy, 3 + r() * 3, 2 + r() * 2, '#2b2724', 'none', 0, 'opacity="0.85"'));
  }
  for (let k = 0; k < 4; k++) {
    const gy = 0.9 + r() * 3.2, gz = 0.4 + r() * 1.6;
    const [cx, cy] = P(5.5, gy, gz);
    out.push(ellipse(cx, cy, 2.5 + r() * 2, 2 + r() * 2, '#2b2724', 'none', 0, 'opacity="0.7"'));
  }
  g.frontDoor(3, 1.5, 1.75, '#4E6E8E');
  g.sideWindow(1.6, 1.1, 1.8);
  g.sideWindow(3.4, 1.1, 1.8);
  g.roofSlope();
  gableSign(out, 3, 4.5, 3.05, `${ellipse(0, 1, 3.2, 2, '#fff', '#333', 0.5)}${ellipse(-1, 0.6, 1, 0.8, '#333')}${circle(2.4, -0.8, 1.3, '#f2b6b6', '#333', 0.4)}`);
  // milk cans by the door
  for (const gx of [4.6, 5]) out.push(box(gx, 4.7, 0, 0.3, 0.3, 0.55, '#C8CED4', { stroke: '#666', sw: 0.35 }));
  return asset('building.dairy_barn', 6, 5, out);
}

export function stable() {
  const out = [shadow(3, 2.6, 52, 22, 0.24)];
  const g = gable(out, { x0: 0.5, x1: 5.5, y0: 0.5, y1: 4.5, Hw: 2.2, rz: 3.8, wall: '#9A6A42', roof: '#5E4636' });
  // stall half-doors along the long wall
  for (const gy of [1.3, 2.5, 3.7]) {
    out.push(poly([P(5.5, gy - 0.4, 0), P(5.5, gy + 0.4, 0), P(5.5, gy + 0.4, 0.9), P(5.5, gy - 0.4, 0.9)], '#6b3f22', '#F3EEE2', 0.8));
    out.push(poly([P(5.5, gy - 0.4, 0.95), P(5.5, gy + 0.4, 0.95), P(5.5, gy + 0.4, 1.6), P(5.5, gy - 0.4, 1.6)], '#2a2220', '#F3EEE2', 0.6));
  }
  g.frontDoor(3, 1.4, 1.7, '#6b3f22');
  g.roofSlope();
  gableSign(out, 3, 4.5, 2.85, path('M-2.5,2 C-3,-1 -1,-3 1.5,-2.5 L2.5,0 L1.5,0.5 L1,-0.5 L0,2Z', '#6b3f22', '#2a1a10', 0.4));
  return asset('building.stable', 6, 5, out);
}

/** Orchard: a low wooden fence around a small grove, with a gate sign. */
export function orchard() {
  const out = [shadow(2.5, 2.5, 46, 22, 0.16)];
  // grass patch
  out.push(poly([P(0.2, 0.2), P(4.8, 0.2), P(4.8, 4.8), P(0.2, 4.8)], '#6CB54F', '#4f8e3a', 0.6));
  const post = (x, y) => box(x - 0.05, y - 0.05, 0, 0.1, 0.1, 0.6, '#9A6A42', { stroke: '#4a3018', sw: 0.3 });
  const rail = (a, b) => [line(P(...a, 0.45), P(...b, 0.45), '#B8875A', 1.1), line(P(...a, 0.22), P(...b, 0.22), '#B8875A', 1.1)];
  // back fences
  for (let k = 0; k <= 5; k++) out.push(post(0.25 + k * 0.9, 0.25), post(0.25, 0.25 + k * 0.9));
  out.push(...rail([0.25, 0.25], [4.75, 0.25]), ...rail([0.25, 0.25], [0.25, 4.75]));
  // trees (back to front)
  const t = tree('apple', true).svg, c = tree('cherry', true).svg, o = tree('orange', true).svg;
  for (const [gx, gy, svg] of [[1.6, 1.6, c], [3.4, 1.6, t], [1.6, 3.4, o], [3.4, 3.4, t]]) {
    const [cx, cy] = P(gx, gy);
    out.push(`<g transform="translate(${f(cx)},${f(cy)}) scale(0.62)">${svg}</g>`);
  }
  // front fences with a gap for the gate
  for (let k = 0; k <= 5; k++) out.push(post(4.75, 0.25 + k * 0.9));
  out.push(...rail([4.75, 0.25], [4.75, 4.75]));
  for (const k of [0, 1, 4, 5]) out.push(post(0.25 + k * 0.9, 4.75));
  out.push(...rail([0.25, 4.75], [1.15, 4.75]), ...rail([3.85, 4.75], [4.75, 4.75]));
  // sign arch over the gate
  out.push(box(1.95, 4.7, 0, 0.12, 0.12, 1.5, '#9A6A42', { stroke: '#4a3018', sw: 0.3 }), box(2.95, 4.7, 0, 0.12, 0.12, 1.5, '#9A6A42', { stroke: '#4a3018', sw: 0.3 }));
  out.push(poly([P(1.8, 4.8, 1.25), P(3.2, 4.8, 1.25), P(3.2, 4.8, 1.75), P(1.8, 4.8, 1.75)], '#E9D3A2', '#6b4628', 0.6));
  const [ax, ay] = P(2.5, 4.8, 1.5);
  out.push(circle(ax - 4, ay - 1.5, 1.6, '#D7342B', '#7a1c16', 0.3), circle(ax, ay, 1.6, '#F28C1E', '#8a4a10', 0.3), circle(ax + 4, ay + 1.5, 1.6, '#D7342B', '#7a1c16', 0.3));
  return asset('building.orchard', 5, 5, out);
}

export function bakery() {
  const out = [shadow(2.5, 2.1, 44, 18, 0.24)];
  const g = gable(out, { x0: 0.4, x1: 4.6, y0: 0.5, y1: 3.5, Hw: 2.1, rz: 3.5, wall: '#F1E2C6', roof: '#C2552F', boards: false });
  // brick chimney (behind the roof slope's ridge) and striped awning
  out.push(box(3.3, 1, 2.6, 0.5, 0.5, 1.4, '#A9503A', { stroke: '#4a1c16', sw: 0.4 }));
  g.frontDoor(1.4, 0.8, 1.4, '#7A4A2A', false);
  g.frontWindow(3.2, 0.8, 1.6, 1.3);
  for (let k = 0; k < 6; k++) {
    const a = 2.5 + k * 0.25;
    out.push(poly([P(a, 3.5, 1.85), P(a + 0.25, 3.5, 1.85), P(a + 0.25, 3.95, 1.5), P(a, 3.95, 1.5)], k % 2 ? '#fff' : '#D2453A', '#7a2018', 0.3));
  }
  g.sideWindow(2, 0.9, 1.6, 0.9);
  g.roofSlope();
  out.push(box(3.3, 1, 3.5, 0.5, 0.5, 0.45, '#A9503A', { stroke: '#4a1c16', sw: 0.4 }));
  gableSign(out, 2.5, 3.5, 2.6, `${ellipse(0, 0.4, 3.3, 2, '#D69A4A', '#6b4020', 0.5)}${path('M-1.8,-0.6 l1,1 M-0.3,-1 l1,1 M1.2,-0.8 l0.9,0.9', 'none', '#f6d9a0', 0.6)}`);
  return asset('building.bakery', 5, 4, out);
}

export function winery() {
  const out = [shadow(2.5, 2.1, 44, 18, 0.24)];
  const g = gable(out, { x0: 0.4, x1: 4.6, y0: 0.5, y1: 3.5, Hw: 2.1, rz: 3.4, wall: '#C9B79C', roof: '#6E3B5C', boards: false });
  // stone texture
  const r = rng(31);
  for (let k = 0; k < 26; k++) {
    const gx = 0.6 + r() * 3.8, gz = 0.2 + r() * 1.7;
    const [cx, cy] = P(gx, 3.5, gz);
    out.push(ellipse(cx, cy, 1.6, 1, darken('#C9B79C', 0.15), 'none', 0, 'opacity="0.7"'));
  }
  g.frontDoor(2.5, 1, 1.5, '#5a3320', false);
  out.push(path(`M${pts([P(2, 3.5, 1.5)])} Q${pts([P(2.5, 3.5, 1.95)])} ${pts([P(3, 3.5, 1.5)])}`, '#5a3320', '#F3EEE2', 0.9));
  g.sideWindow(2, 0.9, 1.5, 0.7);
  g.roofSlope();
  // barrels outside
  for (const [gx, gy] of [[4.7, 3.1], [4.7, 2.5]]) {
    const [cx, cy] = P(gx + 0.25, gy + 0.25, 0.35);
    out.push(ellipse(cx, cy, 4.2, 4.8, '#8A5A33', '#3e2414', 0.5), line([cx - 4, cy - 1.5], [cx + 4, cy - 1.5], '#3e2414', 0.6), line([cx - 4, cy + 1.5], [cx + 4, cy + 1.5], '#3e2414', 0.6));
  }
  // grape vine by the door
  const [vx, vy] = P(1.5, 3.55, 0.6);
  for (let k = 0; k < 7; k++) out.push(circle(vx + (k % 3) * 2 - 2, vy + Math.floor(k / 3) * 1.8, 1.2, '#6A3A8C', '#3a1a50', 0.3));
  out.push(ellipse(vx, vy - 2.5, 3, 1.6, '#5E9E3A'));
  gableSign(out, 2.5, 3.5, 2.55, [[-1.2, -1], [1.2, -1], [0, -1], [-0.6, 0.5], [0.6, 0.5], [0, 2]].map(([x, y]) => circle(x, y, 1.1, '#6A3A8C', '#3a1a50', 0.3)).join(''));
  return asset('building.winery', 5, 4, out);
}

/** Building site: stone slab, a timber frame and piles of materials (spec 9.4 foundation stage). */
function foundation(id, w, h) {
  const out = [shadow(w / 2, h / 2, w * 8, h * 4, 0.18)];
  out.push(box(0.3, 0.3, 0, w - 0.6, h - 0.6, 0.2, '#B9B2A3', { stroke: '#6d665a', sw: 0.5 }));
  const fz = Math.min(2, 0.9 + w * 0.15);
  const post = (x, y) => box(x - 0.06, y - 0.06, 0.2, 0.12, 0.12, fz, '#C89B5A', { stroke: '#5a3e22', sw: 0.3 });
  // back posts and beams
  out.push(post(0.5, 0.5), post(w - 0.5, 0.5), post(0.5, h - 0.5));
  out.push(line(P(0.5, 0.5, fz + 0.2), P(w - 0.5, 0.5, fz + 0.2), '#B88A4E', 1.3), line(P(0.5, 0.5, fz + 0.2), P(0.5, h - 0.5, fz + 0.2), '#B88A4E', 1.3));
  // piles: boards and bricks
  for (let k = 0; k < 4; k++) out.push(box(0.9, h - 1.6 + k * 0.05, 0.2 + k * 0.08, 1.4, 0.35, 0.08, '#D8B27A', { stroke: '#6b4628', sw: 0.3 }));
  for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) out.push(box(w - 1.9 + j * 0.32 + k * 0.16, h - 1.4, 0.2 + k * 0.16, 0.3, 0.5, 0.16, '#B5553C', { stroke: '#5a2216', sw: 0.3 }));
  // front posts and beams
  out.push(post(w - 0.5, h - 0.5));
  out.push(line(P(w - 0.5, 0.5, fz + 0.2), P(w - 0.5, h - 0.5, fz + 0.2), '#B88A4E', 1.3), line(P(0.5, h - 0.5, fz + 0.2), P(w - 0.5, h - 0.5, fz + 0.2), '#B88A4E', 1.3));
  // sign with a hammer
  out.push(box(w / 2 - 0.4, h - 0.35, 0.2, 0.06, 0.06, 0.6, '#8a6a42'));
  const [sx, sy] = P(w / 2 - 0.37, h - 0.3, 0.95);
  out.push(`<rect x="${f(sx - 6)}" y="${f(sy - 4)}" width="12" height="8" rx="1.5" fill="#F2C94C" stroke="#7a5a10" stroke-width="0.6"/>`);
  out.push(path(`M${f(sx - 3)},${f(sy + 2.5)} L${f(sx + 1.5)},${f(sy - 2)}`, 'none', '#6b4628', 1.2), `<rect x="${f(sx)}" y="${f(sy - 3.6)}" width="3.6" height="2" fill="#555" transform="rotate(-45 ${f(sx + 1.8)} ${f(sy - 2.6)})"/>`);
  return asset(`building.${id}.foundation`, w, h, out);
}

// ------------------------------------------------------------------ icons (UI only, centred on 0,0, about 40 px)
const ICONS = {
  'mat.board': () => [0, 1, 2].map((k) => `<g transform="translate(${-2 + k * 2},${8 - k * 7}) rotate(-18)"><rect x="-14" y="-3.5" width="28" height="7" rx="1.2" fill="#D8B27A" stroke="#6b4628" stroke-width="1"/><path d="M-9,-1 h8 M3,1 h7" stroke="#a7804a" stroke-width="0.8"/></g>`),
  'mat.nail': () => [-6, 2, 9].map((x, k) => `<g transform="translate(${x},0) rotate(${-15 + k * 12})"><rect x="-1.3" y="-10" width="2.6" height="20" fill="#9aa1a8" stroke="#4d5359" stroke-width="0.8"/><rect x="-4" y="-12" width="8" height="2.8" rx="1" fill="#b6bdc4" stroke="#4d5359" stroke-width="0.8"/><path d="M-1.3,10 L0,13 L1.3,10Z" fill="#4d5359"/></g>`),
  'mat.brick': () => [`<g transform="skewY(-12)"><rect x="-14" y="-4" width="28" height="12" rx="1" fill="#B5553C" stroke="#5a2216" stroke-width="1"/><rect x="-14" y="-9" width="28" height="5" fill="#C9705A" stroke="#5a2216" stroke-width="1"/><circle cx="-6" cy="2" r="1" fill="#7a3020"/><circle cx="5" cy="4" r="1" fill="#7a3020"/></g>`],
  'good.bread': () => [ellipse(0, 3, 15, 8.5, '#D69A4A', '#6b4020', 1), ellipse(0, 0, 13, 6.5, '#E7B464'), path('M-8,-3 l3,5 M-2,-4 l3,5 M4,-3 l3,5', 'none', '#fae0a8', 1.4)],
  'good.pumpkin_pie': () => [ellipse(0, 4, 15, 7, '#C98A45', '#6b4020', 1), ellipse(0, 1.5, 13, 5.5, '#E0862E'), path('M0,1.5 L-12,0 A13,5.5 0 0 1 -3,-3.8Z', '#C98A45', '#6b4020', 0.6), ellipse(4, 0, 3, 1.4, '#fff')],
  'good.berry_juice': () => [`<path d="M-5,-14 h10 v4 l3,4 v18 a3,3 0 0 1 -3,3 h-10 a3,3 0 0 1 -3,-3 v-18 l3,-4z" fill="#7B2D6E" stroke="#3b1035" stroke-width="1"/>`, `<rect x="-6" y="-2" width="12" height="9" rx="1.5" fill="#F6E7C1"/>`, circle(-1.5, 2.5, 1.8, '#4a3a9a'), circle(1.8, 2.5, 1.8, '#C12E4A'), `<rect x="-4" y="-17" width="8" height="4" fill="#8a6a42"/>`],
  'good.fruit_drink': () => [`<path d="M-9,-10 h18 l-2,20 a3,3 0 0 1 -3,3 h-8 a3,3 0 0 1 -3,-3z" fill="#ffffff" fill-opacity="0.45" stroke="#557" stroke-width="1"/>`, `<path d="M-8,-4 h16 l-1.4,14 a3,3 0 0 1 -3,2.5 h-7.2 a3,3 0 0 1 -3,-2.5z" fill="#F28C1E"/>`, circle(8, -10, 4, '#7FBF3A', '#3f6a1a', 0.6), line([2, -16], [-1, 6], '#E94B6A', 1.6)],
  // collectibles: garden
  'col.garden.trowel': () => [path('M-3,-15 L3,-15 L4,0 L0,6 L-4,0Z', '#B7C0C8', '#4d5359', 1), `<rect x="-2" y="6" width="4" height="10" rx="1.5" fill="#B5553C" stroke="#5a2216"/>`],
  'col.garden.seed_packet': () => [`<rect x="-10" y="-13" width="20" height="26" rx="2" fill="#F6E7C1" stroke="#6b4628" stroke-width="1"/>`, circle(0, -2, 6, '#F2C94C', '#a07a10', 0.6), circle(0, -2, 2.4, '#7A4A2A'), `<rect x="-10" y="7" width="20" height="6" fill="#5DA947"/>`],
  'col.garden.gloves': () => [path('M-11,12 L-12,-2 L-9,-12 L-6,-2 L-5,-13 L-2,-2 L1,-12 L2,-1 L6,-8 L5,4 L2,12Z', '#7FB04A', '#3f6a1a', 1), `<rect x="-12" y="9" width="14" height="5" fill="#3f6a1a"/>`],
  'col.garden.watering_can': () => [path('M-12,-6 h16 v16 a2,2 0 0 1 -2,2 h-12 a2,2 0 0 1 -2,-2z', '#4E8EC9', '#1f4a74', 1), path('M4,-2 L15,-10 L16,-8 L6,2Z', '#4E8EC9', '#1f4a74', 1), path('M-12,-2 C-18,-2 -18,8 -12,8', 'none', '#1f4a74', 2), circle(16, -10, 2.4, '#7ab0e0', '#1f4a74', 0.6)],
  'col.garden.rake': () => [line([-10, 14], [8, -8], '#9A6A42', 3), path('M2,-16 L18,-2', 'none', '#666', 3), ...[0, 1, 2, 3, 4].map((k) => line([4 + k * 3, -14 + k * 2.8], [1 + k * 3, -11 + k * 2.8], '#666', 1.6))],
  'col.garden.golden_trowel': () => [path('M-3,-15 L3,-15 L4,0 L0,6 L-4,0Z', '#F2C94C', '#8a6512', 1), `<rect x="-2" y="6" width="4" height="10" rx="1.5" fill="#6E3B5C" stroke="#3b1035"/>`, path('M8,-12 l1.5,3 3,1.5 -3,1.5 -1.5,3 -1.5,-3 -3,-1.5 3,-1.5z', '#fff7c0')],
  // barnyard
  'col.barnyard.feather': () => [path('M-10,14 C-12,0 0,-14 12,-14 C10,0 0,10 -10,14Z', '#F5F1E6', '#9a8f78', 1), line([-10, 14], [10, -12], '#9a8f78', 1)],
  'col.barnyard.horseshoe': () => [path('M-10,12 L-10,-2 A10,10 0 0 1 10,-2 L10,12 L5,12 L5,-2 A5,5 0 0 0 -5,-2 L-5,12Z', '#9aa1a8', '#4d5359', 1), ...[[-7.5, 6], [-7.5, -1], [7.5, 6], [7.5, -1]].map(([x, y]) => circle(x, y, 1, '#4d5359'))],
  'col.barnyard.milk_pail': () => [path('M-11,-6 L11,-6 L8,13 L-8,13Z', '#C8CED4', '#4d5359', 1), ellipse(0, -6, 11, 3.5, '#fff', '#4d5359', 1), path('M-11,-6 C-11,-20 11,-20 11,-6', 'none', '#4d5359', 1.4)],
  'col.barnyard.egg_basket': () => [ellipse(-4, -2, 4, 5, '#fff', '#a89a80', 0.8), ellipse(4, -3, 4, 5, '#F4E1C0', '#a89a80', 0.8), path('M-13,0 L13,0 L10,12 L-10,12Z', '#C89B5A', '#6b4628', 1), path('M-8,3 h16 M-9,7 h18', 'none', '#8a6a42', 0.8)],
  'col.barnyard.cowbell': () => [path('M-6,-10 L6,-10 L11,10 L-11,10Z', '#E0B23A', '#7a5a10', 1), circle(0, 12, 2.6, '#7a5a10'), `<rect x="-3" y="-15" width="6" height="5" rx="1" fill="#6b4628"/>`],
  'col.barnyard.butter_churn': () => [path('M-8,-8 L8,-8 L10,13 L-10,13Z', '#C89B5A', '#6b4628', 1), path('M-9,-1 h18 M-9.5,7 h19', 'none', '#6b4628', 1.2), line([0, -8], [0, -18], '#9A6A42', 2.4), ellipse(0, -8, 8, 2.4, '#D8B27A', '#6b4628', 0.8)],
  // orchard
  'col.orchard.blossom': () => [...[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-7" rx="5" ry="7" fill="#F8C8D8" stroke="#c87a98" stroke-width="0.8" transform="rotate(${a})"/>`), circle(0, 0, 3.4, '#F2C94C', '#a07a10', 0.6)],
  'col.orchard.fruit_crate': () => [circle(-6, -3, 4.4, '#D7342B', '#7a1c16', 0.6), circle(1, -5, 4.4, '#F28C1E', '#8a4a10', 0.6), circle(7, -2, 4.2, '#D7342B', '#7a1c16', 0.6), `<rect x="-13" y="-1" width="26" height="14" rx="1.5" fill="#C89B5A" stroke="#6b4628" stroke-width="1"/>`, path('M-13,5 h26', 'none', '#8a6a42', 1)],
  'col.orchard.shears': () => [path('M-2,-2 L12,-14', 'none', '#9aa1a8', 3), path('M-2,2 L12,14', 'none', '#9aa1a8', 3), circle(-7, -5, 5, 'none', '#C12E4A', 2.4), circle(-7, 5, 5, 'none', '#C12E4A', 2.4), circle(0, 0, 1.4, '#4d5359')],
  'col.orchard.ladder': () => [line([-7, 15], [-3, -15], '#9A6A42', 2.4), line([6, 15], [10, -15], '#9A6A42', 2.4), ...[0, 1, 2, 3, 4].map((k) => line([-6.4 + k * 0.75, 11 - k * 6], [6.6 + k * 0.75, 11 - k * 6], '#B88A4E', 1.8))],
  'col.orchard.honey_jar': () => [path('M-9,-6 h18 v14 a5,5 0 0 1 -5,5 h-8 a5,5 0 0 1 -5,-5z', '#E8A32A', '#8a5a10', 1), `<rect x="-10" y="-12" width="20" height="6" rx="1.5" fill="#D2453A" stroke="#7a2018"/>`, `<rect x="-5" y="0" width="10" height="6" rx="1" fill="#F6E7C1"/>`],
  'col.orchard.cider_jug': () => [path('M-4,-14 h8 v4 C12,-8 12,12 6,14 h-12 C-12,12 -12,-8 -4,-10z', '#B57A3A', '#5a3a18', 1), path('M6,-6 C14,-6 14,4 8,4', 'none', '#5a3a18', 1.8), `<rect x="-5" y="-17" width="10" height="4" fill="#8a6a42"/>`, path('M-5,2 h10', 'none', '#F6E7C1', 3)],
};

function bushelIcon(cropId) {
  const plant = cropPlantSvg(cropId);
  return icon(`icon.bushel.${cropId}`, [
    `<g transform="translate(0,-1) scale(1.35)">${plant}</g>`,
    path('M-15,0 L15,0 L12,14 L-12,14Z', '#C89B5A', '#6b4628', 1),
    path('M-14,4 h28 M-13,9 h26', 'none', '#8a6a42', 0.9),
    path('M-8,0 v14 M0,0 v14 M8,0 v14', 'none', '#a7804a', 0.7),
  ]);
}

export const DEPTH_ASSETS = () => [
  chickenCoop(), dairyBarn(), stable(), orchard(), bakery(), winery(),
  foundation('chicken_coop', 5, 3), foundation('dairy_barn', 6, 5), foundation('stable', 6, 5), foundation('orchard', 5, 5),
  ...Object.entries(ICONS).map(([k, draw]) => icon(`icon.${k}`, draw())),
  ...CROP_IDS.map((c) => bushelIcon(c)),
];
