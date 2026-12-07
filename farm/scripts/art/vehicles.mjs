// B4 art: vehicles (tractor, seeder, harvester, combine) and mastery signs.
import { P, poly, path, ellipse, circle, line, darken, lighten, id, linear, shadow, box, f } from './lib.mjs';
import { cropPlantSvg, CROP_IDS } from './crops.mjs';

const asset = (key, w, h, svg, pivot = 'front') => ({ key, footprint: { w, h }, pivot, layer: 'upright', svg: svg.join('') });

/** Points of a wheel standing in the x/z plane at depth y (seen from the front-left). */
function ring(cx, y, cz, r, n = 26) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    out.push(P(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
  }
  return out;
}
function wheel(out, cx, y, r, hub = '#E8C23A') {
  const tire = '#2b2724';
  out.push(poly(ring(cx, y - 0.12, r, r), darken(tire, 0.2), '#111', 0.4)); // tread depth
  out.push(poly(ring(cx, y, r, r), tire, '#111', 0.6));
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    out.push(line(P(cx + Math.cos(a) * r * 0.82, y + 0.01, r + Math.sin(a) * r * 0.82), P(cx + Math.cos(a) * r * 0.98, y + 0.01, r + Math.sin(a) * r * 0.98), '#4a4440', 0.7));
  }
  out.push(poly(ring(cx, y + 0.02, r, r * 0.55), hub, darken(hub, 0.45), 0.5));
  out.push(poly(ring(cx, y + 0.03, r, r * 0.18), darken(hub, 0.3)));
}

/** A small farm tractor whose body runs along +x between x0 and x1, in a footprint `d` deep. */
function tractorBody(out, x0, x1, d, col) {
  const ol = darken(col, 0.55);
  const ym = d / 2;
  const rr = 0.72, fr = 0.4;
  const rx = x0 + 0.65, fx = x1 - 0.42;
  // far wheels
  wheel(out, rx, ym - 0.62, rr);
  wheel(out, fx, ym - 0.5, fr);
  // chassis and hood
  out.push(box(x0 + 0.2, ym - 0.35, 0.45, x1 - x0 - 0.25, 0.7, 0.45, '#5a5550', { stroke: '#2a2725', sw: 0.5 }));
  out.push(box(x0 + 1.05, ym - 0.38, 0.85, x1 - x0 - 1.1, 0.76, 0.62, col, { stroke: ol, sw: 0.6 }));
  // grille on the front of the hood
  for (let k = 1; k < 5; k++) out.push(line(P(x1 - 0.05, ym - 0.38 + k * 0.15, 0.92), P(x1 - 0.05, ym - 0.38 + k * 0.15, 1.42), '#3a3430', 0.5));
  out.push(circle(...P(x1 - 0.03, ym + 0.25, 1.25), 1.2, '#FFF3B0', '#8a7a2a', 0.4));
  // exhaust
  out.push(box(x1 - 0.55, ym - 0.12, 1.47, 0.1, 0.1, 0.95, '#3d3a37', { stroke: '#1d1c1a', sw: 0.3 }));
  // cab: back wall, seat, posts and roof
  out.push(box(x0 + 0.15, ym - 0.48, 0.85, 0.1, 0.96, 1.2, darken(col, 0.1), { stroke: ol, sw: 0.5 }));
  out.push(box(x0 + 0.35, ym - 0.25, 0.9, 0.45, 0.5, 0.25, '#2f2b28', { stroke: '#111', sw: 0.3 }));
  out.push(box(x0 + 0.3, ym - 0.25, 1.15, 0.12, 0.5, 0.45, '#2f2b28', { stroke: '#111', sw: 0.3 }));
  for (const [px, py] of [[x0 + 0.95, ym - 0.45], [x0 + 0.95, ym + 0.42]]) out.push(box(px, py, 0.9, 0.06, 0.06, 1.55, '#2f2b28', { stroke: '#111', sw: 0.25 }));
  out.push(box(x0 + 0.05, ym - 0.55, 2.45, 1.05, 1.1, 0.14, lighten(col, 0.1), { stroke: ol, sw: 0.5 }));
  // rear fender over the near wheel
  out.push(path(`M${f(P(rx - rr - 0.08, ym + 0.48, rr)[0])},${f(P(rx - rr - 0.08, ym + 0.48, rr)[1])} A${f(rr * 17)},${f(rr * 13)} 0 0 1 ${f(P(rx + rr + 0.08, ym + 0.48, rr)[0])},${f(P(rx + rr + 0.08, ym + 0.48, rr)[1])}`, 'none', col, 2.2));
  // near wheels
  wheel(out, rx, ym + 0.62, rr);
  wheel(out, fx, ym + 0.5, fr);
}

export function tractor() {
  const out = [shadow(1.5, 1, 30, 11, 0.25)];
  // a small plough behind
  out.push(box(0, 0.35, 0.15, 0.35, 1.3, 0.12, '#55585c', { stroke: '#222', sw: 0.4 }));
  for (const y of [0.45, 0.95, 1.45]) out.push(path(`M${f(P(0.1, y, 0.15)[0])},${f(P(0.1, y, 0.15)[1])} l${f(-2)},${f(3)} l${f(3.6)},${f(-0.4)}Z`, '#8a8f94', '#333', 0.4));
  tractorBody(out, 0.35, 3, 2, '#C8362C');
  return asset('vehicle.tractor', 3, 2, out);
}

export function seeder() {
  const out = [shadow(1.5, 1, 30, 11, 0.25)];
  // planter bar with seed hoppers
  out.push(box(0.02, 0.1, 0.25, 0.3, 1.8, 0.18, '#3d3a37', { stroke: '#1d1c1a', sw: 0.4 }));
  for (const y of [0.2, 0.8, 1.4]) {
    out.push(box(0.04, y, 0.43, 0.36, 0.42, 0.55, '#F2C232', { stroke: '#7a5f10', sw: 0.45 }));
    out.push(poly([P(0.04, y, 0.98), P(0.4, y, 0.98), P(0.4, y + 0.42, 0.98), P(0.04, y + 0.42, 0.98)], '#8B5A33'));
  }
  tractorBody(out, 0.45, 3, 2, '#3E8E3A');
  return asset('vehicle.seeder', 3, 2, out);
}

export function harvester() {
  const out = [shadow(1.5, 1, 30, 11, 0.25)];
  tractorBody(out, 0, 2.35, 2, '#E8B624');
  // header with a turning reel at the front
  out.push(box(2.3, 0.02, 0.2, 0.62, 1.96, 0.38, '#B33A2E', { stroke: '#5a1d17', sw: 0.5 }));
  for (let k = 0; k < 9; k++) out.push(line(P(2.92, 0.1 + k * 0.22, 0.25), P(3, 0.1 + k * 0.22, 0.2), '#d9d4c8', 0.7));
  const [ax, ay] = P(2.62, 0.02, 0.95), [bx, by] = P(2.62, 1.98, 0.95);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const dx = Math.cos(a) * 4.5, dy = Math.sin(a) * 4.5;
    out.push(line([ax + dx, ay + dy], [bx + dx, by + dy], '#E2672A', 0.9));
  }
  out.push(line([ax, ay], [bx, by], '#5a1d17', 1.2));
  return asset('vehicle.harvester', 3, 2, out);
}

export function combine() {
  const out = [shadow(2, 1.5, 42, 17, 0.25)];
  const col = '#3F8F3A', ol = '#1f4a1c';
  wheel(out, 1.2, 0.35, 0.95);
  // main body, grain tank and cab
  out.push(box(0.2, 0.45, 0.55, 2.7, 2.1, 1.55, col, { stroke: ol, sw: 0.7 }));
  out.push(poly([P(0.25, 2.55, 0.9), P(2.85, 2.55, 0.9), P(2.85, 2.55, 1.05), P(0.25, 2.55, 1.05)], '#F2C232'));
  out.push(box(0.35, 0.6, 2.1, 1.5, 1.6, 0.75, darken(col, 0.08), { stroke: ol, sw: 0.6 }));
  out.push(poly([P(0.45, 0.7, 2.86), P(1.75, 0.7, 2.86), P(1.75, 2.1, 2.86), P(0.45, 2.1, 2.86)], '#E8C55A', '#8a6a1c', 0.4)); // grain
  out.push(box(2.05, 0.75, 2.1, 0.85, 1.2, 1.05, lighten(col, 0.05), { stroke: ol, sw: 0.6 }));
  out.push(poly([P(2.9, 0.82, 2.25), P(2.9, 1.88, 2.25), P(2.9, 1.88, 3.0), P(2.9, 0.82, 3.0)], '#9EC8DC', '#2a3c48', 0.6));
  out.push(poly([P(2.1, 1.95, 2.25), P(2.85, 1.95, 2.25), P(2.85, 1.95, 3.0), P(2.1, 1.95, 3.0)], '#8BB8CE', '#2a3c48', 0.6));
  out.push(box(2.0, 0.7, 3.15, 0.95, 1.3, 0.12, '#F2F0E8', { stroke: '#777', sw: 0.4 }));
  // unloading auger folded along the side
  out.push(line(P(0.4, 0.5, 2.6), P(2.0, 0.2, 2.3), '#2f6b2b', 2.2));
  // header and reel across the front
  out.push(box(2.95, 0.0, 0.3, 0.9, 3.0, 0.45, '#E8B624', { stroke: '#7a5f10', sw: 0.6 }));
  for (let k = 0; k < 12; k++) out.push(line(P(3.82, 0.1 + k * 0.24, 0.32), P(3.95, 0.1 + k * 0.24, 0.28), '#c9c4b8', 0.7));
  const [ax, ay] = P(3.3, 0.0, 1.2), [bx, by] = P(3.3, 3.0, 1.2);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    out.push(line([ax + Math.cos(a) * 6, ay + Math.sin(a) * 6], [bx + Math.cos(a) * 6, by + Math.sin(a) * 6], '#D9473B', 1));
  }
  out.push(line([ax, ay], [bx, by], '#5a1d17', 1.4));
  wheel(out, 1.2, 2.65, 0.95);
  wheel(out, 2.6, 2.6, 0.55);
  return asset('vehicle.combine', 4, 3, out);
}

/** A wooden sign with the crop and three gold stars: the reward for a crop's third mastery star. */
export function masterySign(cropId) {
  const out = [shadow(0.5, 0.5, 9, 3.6, 0.25)];
  const [x, y] = P(0.5, 0.5);
  const wood = '#A0703F', ol = '#4a2f1a';
  out.push(path(`M${f(x - 1)},${f(y)} l0,${f(-12)} l${f(2)},0 l0,${f(12)}Z`, darken(wood, 0.1), ol, 0.5));
  const g = id('sign');
  out.push(`<defs>${linear(g, x, y - 34, x, y - 12, [[0, lighten(wood, 0.25)], [1, wood]])}</defs>`);
  out.push(path(`M${f(x - 11)},${f(y - 30)} q${f(11)},${f(-4)} ${f(22)},0 l0,${f(17)} q${f(-11)},${f(3)} ${f(-22)},0Z`, `url(#${g})`, ol, 0.7));
  out.push(path(`M${f(x - 10)},${f(y - 22)} q${f(10)},${f(-2)} ${f(20)},0`, 'none', darken(wood, 0.25), 0.4, 'opacity="0.6"'));
  out.push(`<g transform="translate(${f(x)} ${f(y - 17)}) scale(0.8)">${cropPlantSvg(cropId)}</g>`);
  const star = (cx, cy, r) => {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    out.push(poly(pts, '#FFD54A', '#9a6b10', 0.45));
  };
  star(x - 5.5, y - 32.5, 2.6);
  star(x, y - 34.5, 3);
  star(x + 5.5, y - 32.5, 2.6);
  out.push(ellipse(x, y - 34.5, 0.6, 0.4, '#fff', 'none', 0, 'opacity="0.7"'));
  return asset(`decor.mastery_sign.${cropId}`, 1, 1, out);
}

export const VEHICLE_ASSETS = () => [tractor(), seeder(), harvester(), combine(), ...CROP_IDS.map(masterySign)];
