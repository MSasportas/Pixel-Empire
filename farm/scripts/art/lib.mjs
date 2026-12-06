// Shared helpers for the procedural SVG art pipeline.
// All coordinates are in world pixels at logical (1x) scale; the pipeline renders at 2x.
export const CELL_W = 24;
export const CELL_H = 12;
export const Z = 13; // screen pixels per unit of height

/** Grid (x, y, z) relative to the asset's footprint origin -> world pixels. */
export function P(x, y, z = 0) {
  return [(x - y) * (CELL_W / 2), (x + y) * (CELL_H / 2) - z * Z];
}

export const f = (n) => (Math.round(n * 100) / 100).toString();
export const pts = (list) => list.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

export function poly(points, fill, stroke = 'none', sw = 0.8, extra = '') {
  return `<polygon points="${pts(points)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}/>`;
}
export function path(d, fill, stroke = 'none', sw = 0.8, extra = '') {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
}
export function ellipse(cx, cy, rx, ry, fill, stroke = 'none', sw = 0.8, extra = '') {
  return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
}
export function circle(cx, cy, r, fill, stroke = 'none', sw = 0.8, extra = '') {
  return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
}
export function line(a, b, stroke, sw = 0.8, extra = '') {
  return `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" ${extra}/>`;
}

/** Mix two hex colours. t=0 -> a, t=1 -> b. */
export function mix(a, b, t) {
  const pa = hex(a), pb = hex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
function hex(h) {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}
export const darken = (c, t) => mix(c, '#1d120b', t);
export const lighten = (c, t) => mix(c, '#fffbe8', t);

/** Deterministic random numbers so every build draws the same art. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let uid = 0;
/** Unique id for gradients/filters inside one asset. */
export const id = (p) => `${p}${++uid}`;

export function linear(gid, x1, y1, x2, y2, stops) {
  return `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join('')}</linearGradient>`;
}
export function radial(gid, cx, cy, r, stops, fx = cx, fy = cy) {
  return `<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fx="${f(fx)}" fy="${f(fy)}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join('')}</radialGradient>`;
}

/** Soft ground shadow: a blurred ellipse centred on a grid point. */
export function shadow(gx, gy, rx, ry, opacity = 0.22) {
  const fid = id('blur');
  const [cx, cy] = P(gx, gy, 0);
  return `<defs><filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f(Math.max(rx, ry) * 0.18)}"/></filter></defs>` +
    ellipse(cx, cy, rx, ry, '#1f3312', 'none', 0, `opacity="${opacity}" filter="url(#${fid})"`);
}

/** A box with its three visible faces (top, front-left = +y, front-right = +x). */
export function box(x, y, z, w, d, h, col, opts = {}) {
  const { top = lighten(col, 0.18), left = col, right = darken(col, 0.18), stroke = darken(col, 0.45), sw = 0.6 } = opts;
  const out = [];
  out.push(poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], left, stroke, sw));
  out.push(poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], right, stroke, sw));
  out.push(poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top, stroke, sw));
  return out.join('');
}

export const PALETTE = {
  grass: '#5DA947',
  grassLight: '#73BC55',
  grassDark: '#4E9D43',
  grassEdge: '#438B3A',
  tilledDark: '#754424',
  tilledMid: '#9E6035',
  tilledLight: '#BB8050',
  leaf: '#438B35',
  leafLight: '#80B949',
  leafDark: '#2F6B28',
  fence: '#F1F2EA',
  barnRed: '#B74336',
  roof: '#80513D',
  cream: '#F4E5C4',
  wood: '#916B45',
  gold: '#EAB73D',
  outline: '#3B2716',
};
