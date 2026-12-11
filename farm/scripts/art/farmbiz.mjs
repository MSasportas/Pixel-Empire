// Modern twist 1 art: farm stand, café, farm-to-table restaurant and the coin bubble.
// Same projection, palette and outline weight as the rest of the farm (see depth.mjs).
import { P, poly, path, ellipse, circle, line, darken, lighten, shadow, box, f, pts } from './lib.mjs';
import { gable, gableSign } from './depth.mjs';

const asset = (key, w, h, svg, pivot = 'front') => ({ key, footprint: { w, h }, pivot, layer: 'upright', svg: svg.join('') });
const WOOD = '#B8875A', WOOD_D = '#6b4628';

/** A crate of produce at grid (x, y, z), with fruit on top. */
function crate(out, x, y, z, fruit, s = 0.55) {
  out.push(box(x, y, z, s, s, s * 0.6, '#C89B5A', { stroke: WOOD_D, sw: 0.4 }));
  const [cx, cy] = P(x + s / 2, y + s / 2, z + s * 0.6);
  const n = [[-2.2, 0], [2.2, 0], [0, -1.2], [0, 1.2]];
  for (const [dx, dy] of n) out.push(circle(cx + dx, cy + dy - 0.6, 1.7, fruit, darken(fruit, 0.45), 0.35));
}

/** Striped awning sloping down toward +y along the front, from x0 to x1 at height z. */
function frontAwning(out, x0, x1, y, z, depth, a, b) {
  const n = Math.max(4, Math.round((x1 - x0) * 3));
  for (let k = 0; k < n; k++) {
    const g0 = x0 + ((x1 - x0) * k) / n, g1 = x0 + ((x1 - x0) * (k + 1)) / n;
    out.push(poly([P(g0, y, z), P(g1, y, z), P(g1, y + depth, z - 0.35), P(g0, y + depth, z - 0.35)], k % 2 ? b : a, darken(a, 0.5), 0.3));
  }
  // scalloped edge
  for (let k = 0; k < n; k++) {
    const g = x0 + ((x1 - x0) * (k + 0.5)) / n;
    const [cx, cy] = P(g, y + depth, z - 0.35);
    out.push(ellipse(cx, cy + 0.8, 2.2, 1.4, k % 2 ? b : a, darken(a, 0.5), 0.3));
  }
}

/** Little round café table with an umbrella. */
function cafeTable(out, x, y, umbrella) {
  out.push(ellipse(...P(x, y, 0), 6, 2.6, '#1f3312', 'none', 0, 'opacity="0.18"'));
  out.push(line(P(x, y, 0), P(x, y, 0.5), '#5a4030', 1.1));
  const [tx, ty] = P(x, y, 0.5);
  out.push(ellipse(tx, ty, 5, 2.2, '#F6F1E4', '#7a6a50', 0.5));
  for (const dx of [-0.45, 0.45]) {
    const [sx, sy] = P(x + dx, y + 0.35, 0.3);
    out.push(`<rect x="${f(sx - 1.6)}" y="${f(sy - 1)}" width="3.2" height="3" rx="0.8" fill="${WOOD}" stroke="${WOOD_D}" stroke-width="0.35"/>`);
  }
  if (umbrella) {
    out.push(line(P(x, y, 0.5), P(x, y, 1.9), '#6b5a48', 0.8));
    const [ux, uy] = P(x, y, 1.9);
    out.push(path(`M${f(ux - 9)},${f(uy + 2.5)} Q${f(ux)},${f(uy - 6)} ${f(ux + 9)},${f(uy + 2.5)} Z`, umbrella, darken(umbrella, 0.45), 0.5));
    out.push(path(`M${f(ux - 3)},${f(uy + 2)} Q${f(ux)},${f(uy - 5.5)} ${f(ux + 3)},${f(uy + 2)}`, lighten(umbrella, 0.75), 'none', 0, 'opacity="0.9"'));
  }
}

function chalkboard(out, x, y) {
  out.push(line(P(x, y, 0), P(x - 0.15, y + 0.2, 0.9), WOOD_D, 1), line(P(x + 0.3, y, 0), P(x + 0.45, y + 0.2, 0.9), WOOD_D, 1));
  out.push(poly([P(x - 0.1, y + 0.15, 0.25), P(x + 0.4, y + 0.15, 0.25), P(x + 0.4, y + 0.15, 1), P(x - 0.1, y + 0.15, 1)], '#34433a', WOOD_D, 0.6));
  const [cx, cy] = P(x + 0.15, y + 0.15, 0.62);
  out.push(path(`M${f(cx - 3)},${f(cy - 1.5)} h5 M${f(cx - 3)},${f(cy + 0.6)} h3.5`, 'none', '#f1efe4', 0.6));
}

const RED = '#D7342B', ORANGE = '#F28C1E', GREEN = '#6CB54F', YELLOW = '#F2C94C', PURPLE = '#6A3A8C';

export function farmStand() {
  const out = [shadow(2.6, 2.1, 42, 17, 0.2)];
  // trodden earth under the stall
  out.push(poly([P(0.5, 0.6), P(4.6, 0.6), P(4.6, 3.6), P(0.5, 3.6)], '#C9A36B', '#a9844f', 0.4, 'opacity="0.55"'));
  // back posts
  for (const [x, y] of [[0.9, 0.9], [4, 0.9]]) out.push(box(x, y, 0, 0.14, 0.14, 2.1, WOOD, { stroke: WOOD_D, sw: 0.3 }));
  // counter with crates on top
  out.push(box(0.9, 1.4, 0, 3.2, 1.1, 0.85, '#C89B5A', { stroke: WOOD_D, sw: 0.5 }));
  for (let k = 1; k < 4; k++) out.push(line(P(0.9 + k * 0.8, 2.5, 0.05), P(0.9 + k * 0.8, 2.5, 0.8), WOOD_D, 0.5, 'opacity="0.6"'));
  crate(out, 1.05, 1.55, 0.85, RED);
  crate(out, 1.8, 1.55, 0.85, ORANGE);
  crate(out, 2.55, 1.55, 0.85, GREEN);
  crate(out, 3.3, 1.55, 0.85, PURPLE);
  // front posts
  for (const [x, y] of [[0.9, 2.5], [4, 2.5]]) out.push(box(x, y, 0, 0.14, 0.14, 2.1, WOOD, { stroke: WOOD_D, sw: 0.3 }));
  // roof: striped canvas from back to front
  const n = 8;
  for (let k = 0; k < n; k++) {
    const g0 = 0.7 + (3.7 * k) / n, g1 = 0.7 + (3.7 * (k + 1)) / n;
    out.push(poly([P(g0, 0.7, 2.45), P(g1, 0.7, 2.45), P(g1, 3, 2.05), P(g0, 3, 2.05)], k % 2 ? '#fff' : RED, '#7a2018', 0.35));
  }
  for (let k = 0; k < n; k++) {
    const [cx, cy] = P(0.7 + (3.7 * (k + 0.5)) / n, 3, 2.05);
    out.push(ellipse(cx, cy + 0.8, 2, 1.3, k % 2 ? '#fff' : RED, '#7a2018', 0.3));
  }
  // sign board on the roof front
  const [sx, sy] = P(2.55, 3, 2.3);
  out.push(`<rect x="${f(sx - 11)}" y="${f(sy - 9)}" width="22" height="7" rx="2" fill="#F6E7C1" stroke="${WOOD_D}" stroke-width="0.6"/>`);
  out.push(circle(sx - 6, sy - 5.5, 1.6, RED), circle(sx - 2, sy - 5.5, 1.6, ORANGE), circle(sx + 2, sy - 5.5, 1.6, GREEN), circle(sx + 6, sy - 5.5, 1.6, YELLOW));
  // crates and a pumpkin on the ground
  crate(out, 4.25, 2.7, 0, YELLOW, 0.5);
  crate(out, 0.3, 2.9, 0, GREEN, 0.5);
  const [px, py] = P(3.6, 3.3, 0.2);
  out.push(ellipse(px, py, 3.6, 2.6, ORANGE, '#8a4a10', 0.5), line([px, py - 2.6], [px + 0.6, py - 4], '#4f7a2a', 0.9));
  chalkboard(out, 2.3, 3.2);
  return asset('building.farm_stand', 5, 4, out);
}

export function cafe() {
  const out = [shadow(2.5, 2.1, 44, 18, 0.22)];
  out.push(poly([P(3.5, 0.5), P(4.9, 0.5), P(4.9, 3.8), P(3.5, 3.8)], '#D9C6A0', '#b49d74', 0.4));
  for (let k = 1; k < 4; k++) out.push(line(P(3.5, 0.5 + k * 0.82), P(4.9, 0.5 + k * 0.82), '#b49d74', 0.4));
  const g = gable(out, { x0: 0.3, x1: 3.4, y0: 0.5, y1: 3.2, Hw: 1.9, rz: 3.2, wall: '#F3E7CF', roof: '#5E8C4A', boards: false });
  g.frontDoor(1.1, 0.75, 1.35, '#5E8C4A', false);
  g.frontWindow(2.5, 0.75, 1.5, 1.2);
  // warm light in the window
  out.push(poly([P(1.95, 3.2, 0.8), P(3.05, 3.2, 0.8), P(3.05, 3.2, 1.45), P(1.95, 3.2, 1.45)], '#F7D27A', 'none', 0, 'opacity="0.45"'));
  frontAwning(out, 1.75, 3.25, 3.2, 1.75, 0.5, '#4F8A3E', '#F6F1E4');
  g.sideWindow(1.8, 0.8, 1.5, 0.9);
  g.roofSlope();
  gableSign(out, 1.85, 3.2, 2.45, `${path('M-2.6,-1 h5 v2.6 a2.5,2.5 0 0 1 -5,0z', '#fff', '#5a3e22', 0.5)}${path('M2.4,-0.4 a1.3,1.3 0 0 1 0,2.4', 'none', '#5a3e22', 0.6)}${path('M-1,-2.6 q0.6,-1 0,-2 M0.8,-2.6 q0.6,-1 0,-2', 'none', '#9a8f78', 0.5)}`);
  // flower boxes and tables
  out.push(box(3.45, 1.0, 0.55, 0.2, 1.4, 0.25, '#9A6A42', { stroke: WOOD_D, sw: 0.3 }));
  for (let k = 0; k < 5; k++) { const [cx, cy] = P(3.6, 1.1 + k * 0.3, 0.85); out.push(circle(cx, cy, 1.2, k % 2 ? '#E94B6A' : '#F2C94C', '#7a2018', 0.25)); }
  cafeTable(out, 4.25, 1.3, '#E94B6A');
  cafeTable(out, 4.25, 2.9, '#4F8A3E');
  chalkboard(out, 0.3, 3.4);
  return asset('building.cafe', 5, 4, out);
}

export function restaurant() {
  const out = [shadow(2.6, 2.1, 46, 19, 0.24)];
  // patio
  out.push(poly([P(3.6, 0.3), P(4.95, 0.3), P(4.95, 3.9), P(3.6, 3.9)], '#C9B79C', '#9a8a70', 0.4));
  for (let k = 1; k < 5; k++) out.push(line(P(3.6, 0.3 + k * 0.72), P(4.95, 0.3 + k * 0.72), '#9a8a70', 0.4));
  const g = gable(out, { x0: 0.25, x1: 3.55, y0: 0.35, y1: 3.4, Hw: 2.3, rz: 3.9, wall: '#B74336', roof: '#3F4A52', trim: '#F3EEE2', ol: '#3a1a12' });
  // big warm windows and double door
  g.frontDoor(1.0, 0.9, 1.5, '#5a3320');
  for (const gx of [2.15, 3.0]) {
    out.push(poly([P(gx - 0.35, 3.4, 0.55), P(gx + 0.35, 3.4, 0.55), P(gx + 0.35, 3.4, 1.75), P(gx - 0.35, 3.4, 1.75)], '#F7D27A', '#F3EEE2', 0.9));
    out.push(line(P(gx, 3.4, 0.55), P(gx, 3.4, 1.75), '#F3EEE2', 0.5), line(P(gx - 0.35, 3.4, 1.15), P(gx + 0.35, 3.4, 1.15), '#F3EEE2', 0.5));
  }
  for (const gy of [1.1, 2.3]) {
    out.push(poly([P(3.55, gy - 0.35, 0.6), P(3.55, gy + 0.35, 0.6), P(3.55, gy + 0.35, 1.7), P(3.55, gy - 0.35, 1.7)], '#E9BE62', '#F3EEE2', 0.8));
  }
  g.roofSlope();
  // chimney with a wisp of steam
  out.push(box(1.0, 1.2, 3.0, 0.45, 0.45, 1.2, '#7a6a5a', { stroke: '#2a2220', sw: 0.4 }));
  const [chx, chy] = P(1.22, 1.42, 4.3);
  out.push(path(`M${f(chx)},${f(chy)} q-3,-4 0,-7 q3,-3 0,-7`, 'none', '#ffffff', 1.4, 'opacity="0.6"'));
  // sign with fork, knife and a leaf
  gableSign(out, 1.9, 3.4, 2.95, `${path('M-2.5,-3 v6 M-3.3,-3 v2 M-1.7,-3 v2', 'none', '#5a3e22', 0.6)}${path('M2.2,-3 c1.2,1 1.2,3 0,3.5 v2.5', 'none', '#5a3e22', 0.7)}${path('M-0.4,1.8 c0,-2.6 1.6,-3.6 1.6,-3.6 c0,2.4 -1.6,3.6 -1.6,3.6z', '#6CB54F', '#3f6a1a', 0.3)}`);
  // string lights over the patio
  const bulbs = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const [bx, by] = P(3.6, 0.4 + t * 3.4, 2.1 - Math.sin(t * Math.PI) * 0.35);
    bulbs.push([bx, by]);
  }
  out.push(path(`M${pts(bulbs)}`.replace(/ /g, ' L'), 'none', '#2a2220', 0.4));
  for (const [bx, by] of bulbs) out.push(circle(bx, by + 1, 1, '#FFE89A', '#a07a10', 0.25));
  out.push(box(4.85, 0.35, 0, 0.08, 0.08, 2.1, '#3a2a20'), box(4.85, 3.75, 0, 0.08, 0.08, 2.1, '#3a2a20'));
  cafeTable(out, 4.25, 1.0, null);
  cafeTable(out, 4.25, 2.1, null);
  cafeTable(out, 4.25, 3.2, null);
  // planters
  for (const gx of [0.4, 1.7]) {
    out.push(box(gx, 3.55, 0, 0.5, 0.3, 0.35, '#8A5A33', { stroke: '#3e2414', sw: 0.3 }));
    const [cx, cy] = P(gx + 0.25, 3.7, 0.5);
    out.push(ellipse(cx, cy - 1.5, 4, 3, '#5E9E3A', '#2f5a1e', 0.4), circle(cx - 1.5, cy - 2.5, 1, '#F2C94C'), circle(cx + 1.5, cy - 1.5, 1, '#E94B6A'));
  }
  return asset('building.restaurant', 5, 4, out);
}

/** Gold coin in a white bubble: the restaurant has coins to collect. Drawn above its pivot like fx.ready. */
export function coinBubble() {
  const out = [];
  out.push(path('M-3,-4 L0,1 L3,-4Z', '#FFFDF4', '#9a7420', 0.8));
  out.push(circle(0, -12, 9.5, '#FFFDF4', '#9a7420', 0.9));
  out.push(path('M-3,-4.6 L0,-0.2 L3,-4.6', '#FFFDF4', 'none'));
  out.push(circle(0, -12, 6.6, '#EAB73D', '#8a6512', 0.8), circle(0, -12, 4.6, 'none', '#FFE08A', 0.8));
  out.push(path('M-0.9,-15.4 v6.8 M1.1,-15.4 v6.8', 'none', '#9a7420', 1));
  out.push(ellipse(-2.4, -14.6, 1.8, 1.1, '#FFF6D2', 'none', 0, 'opacity="0.9"'));
  return { key: 'fx.coinbubble', footprint: { w: 1, h: 1 }, pivot: 'raw', layer: 'fx', svg: out.join('') };
}

/** County Contracts notice board: posts on a little shingled roof, orders pinned to the front. */
export function countyBoard() {
  const out = [shadow(1.6, 1.2, 30, 12, 0.2)];
  out.push(poly([P(0.2, 0.5), P(2.9, 0.5), P(2.9, 1.8), P(0.2, 1.8)], '#C9A36B', '#a9844f', 0.4, 'opacity="0.5"'));
  for (const x of [0.45, 2.45]) out.push(box(x, 0.95, 0, 0.16, 0.16, 2.25, WOOD, { stroke: WOOD_D, sw: 0.3 }));
  // the board itself, facing front (+y)
  out.push(box(0.3, 1.0, 0.75, 2.5, 0.14, 1.3, '#9C6B3E', { stroke: WOOD_D, sw: 0.5 }));
  for (let k = 1; k < 4; k++) out.push(line(P(0.3, 1.14, 0.75 + k * 0.325), P(2.8, 1.14, 0.75 + k * 0.325), WOOD_D, 0.35, 'opacity="0.45"'));
  const note = (x0, z0, w, h, col, tilt = 0) => {
    out.push(poly([P(x0, 1.15, z0 + tilt), P(x0 + w, 1.15, z0), P(x0 + w, 1.15, z0 + h), P(x0, 1.15, z0 + h + tilt)], col, '#7a6a50', 0.35));
    const [px, py] = P(x0 + w / 2, 1.15, z0 + h - 0.08);
    out.push(circle(px, py, 0.9, RED, '#7a2018', 0.2));
    for (let k = 1; k <= 3; k++) out.push(line(P(x0 + 0.08, 1.15, z0 + h - 0.12 - k * 0.17), P(x0 + w - 0.1, 1.15, z0 + h - 0.12 - k * 0.17), '#8a8070', 0.35));
  };
  note(0.45, 0.95, 0.6, 0.85, '#FFFDF4', 0.05);
  note(1.2, 0.9, 0.7, 0.95, '#F6E7C1');
  note(2.05, 1.0, 0.6, 0.8, '#FFF3B0', -0.05);
  // roof
  out.push(poly([P(0.1, 0.75, 2.3), P(3.0, 0.75, 2.3), P(3.0, 1.12, 2.62), P(0.1, 1.12, 2.62)], '#A6402F', '#5a1d14', 0.5));
  out.push(poly([P(0.1, 1.12, 2.62), P(3.0, 1.12, 2.62), P(3.0, 1.5, 2.25), P(0.1, 1.5, 2.25)], '#C9533D', '#5a1d14', 0.5));
  for (let k = 1; k < 7; k++) out.push(line(P(0.1 + k * 0.41, 1.12, 2.62), P(0.1 + k * 0.41, 1.5, 2.25), '#5a1d14', 0.35, 'opacity="0.6"'));
  // a crate of produce and a pumpkin waiting for the order
  crate(out, 2.55, 1.45, 0, ORANGE, 0.45);
  const [px, py] = P(0.45, 1.6, 0.2);
  out.push(ellipse(px, py, 3.2, 2.3, ORANGE, '#8a4a10', 0.5), line([px, py - 2.3], [px + 0.6, py - 3.6], '#4f7a2a', 0.9));
  return asset('building.county_board', 3, 2, out);
}

export const FARMBIZ_ASSETS = () => [farmStand(), cafe(), restaurant(), coinBubble(), countyBoard()];
