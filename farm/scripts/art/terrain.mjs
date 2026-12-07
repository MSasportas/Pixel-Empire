import { P, PALETTE as C, poly, path, ellipse, circle, line, mix, darken, lighten, rng, id, linear, f } from './lib.mjs';

/**
 * Seamless square grass texture (screen-space, tiles in both directions).
 * Kept low-contrast so plots and objects stay readable on top (spec 4.1).
 */
export function grassTexture(size = 128) {
  const r = rng(1234);
  const parts = [`<rect x="0" y="0" width="${size}" height="${size}" fill="${C.grass}"/>`];
  // soft lighter / darker patches
  for (let i = 0; i < 18; i++) {
    const x = r() * size, y = r() * size, rx = 10 + r() * 16, ry = rx * 0.5;
    const col = r() < 0.5 ? C.grassLight : C.grassDark;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      parts.push(ellipse(x + dx, y + dy, rx, ry, col, 'none', 0, `opacity="0.18"`));
    }
  }
  // tiny blades
  for (let i = 0; i < 140; i++) {
    const x = r() * size, y = r() * size, h = 1.4 + r() * 1.6, lean = (r() - 0.5) * 1.4;
    const col = r() < 0.55 ? lighten(C.grass, 0.25) : darken(C.grass, 0.18);
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      parts.push(line([x + dx, y + dy], [x + dx + lean, y + dy - h], col, 0.55, 'opacity="0.55"'));
    }
  }
  return { key: 'terrain.grass', width: size, height: size, raw: parts.join('') };
}

/** A soil plot, 4x4 fine cells. Variants: plowed (fresh furrows), fallow (flattened, after harvest), withered (dry). */
export function plot(variant) {
  const base = { plowed: C.tilledMid, fallow: mix(C.tilledMid, '#b48a5c', 0.35), withered: mix(C.tilledMid, '#8a7a62', 0.45) }[variant];
  const ridge = variant === 'plowed' ? C.tilledLight : lighten(base, 0.16);
  const groove = variant === 'plowed' ? C.tilledDark : darken(base, 0.22);
  const i = 0.12, s = 4 - 0.12, lip = 0.32;
  const out = [];
  const g = id('soil');
  const [tx, ty] = P(i, i), [bx, by] = P(s, s);
  out.push(`<defs>${linear(g, tx, ty, bx, by, [[0, lighten(base, 0.08)], [1, darken(base, 0.06)]])}</defs>`);
  // raised edge (front faces)
  out.push(poly([P(i, s, 0), P(s, s, 0), P(s, s, lip), P(i, s, lip)], darken(base, 0.25), darken(base, 0.5), 0.6));
  out.push(poly([P(s, i, 0), P(s, s, 0), P(s, s, lip), P(s, i, lip)], darken(base, 0.4), darken(base, 0.5), 0.6));
  // top
  out.push(poly([P(i, i, lip), P(s, i, lip), P(s, s, lip), P(i, s, lip)], `url(#${g})`, darken(base, 0.45), 0.7));
  // furrows: 3 ridges running along x, centred on the planting rows
  const rows = [0.72, 2.0, 3.28];
  const half = variant === 'plowed' ? 0.42 : 0.36;
  for (const ry of rows) {
    const a = ry - half, b = ry + half;
    // groove shadow behind ridge
    out.push(poly([P(i + 0.1, a - 0.08, lip), P(s - 0.1, a - 0.08, lip), P(s - 0.1, a + 0.12, lip), P(i + 0.1, a + 0.12, lip)], groove, 'none', 0, 'opacity="0.75"'));
    // ridge body
    out.push(poly([P(i + 0.12, a, lip + 0.06), P(s - 0.12, a, lip + 0.06), P(s - 0.12, b, lip), P(i + 0.12, b, lip)], ridge, 'none', 0, variant === 'plowed' ? '' : 'opacity="0.7"'));
    // highlight along ridge crest
    out.push(line(P(i + 0.25, ry - 0.08, lip + 0.08), P(s - 0.25, ry - 0.08, lip + 0.08), lighten(ridge, 0.3), 0.7, 'opacity="0.6"'));
  }
  // clods
  const r = rng(variant.length * 97 + 11);
  for (let k = 0; k < 26; k++) {
    const gx = i + 0.2 + r() * (s - i - 0.4), gy = i + 0.2 + r() * (s - i - 0.4);
    const [cx, cy] = P(gx, gy, lip + 0.05);
    out.push(ellipse(cx, cy, 0.7 + r() * 0.6, 0.4 + r() * 0.3, r() < 0.5 ? darken(base, 0.3) : lighten(base, 0.25), 'none', 0, 'opacity="0.7"'));
  }
  if (variant === 'withered') {
    for (let k = 0; k < 6; k++) {
      const [cx, cy] = P(0.5 + r() * 3, 0.5 + r() * 3, lip);
      out.push(path(`M${f(cx)},${f(cy)} l${f(1.5 + r() * 2)},${f(0.4)} l${f(1)},${f(-0.9)}`, 'none', darken(base, 0.4), 0.5, 'opacity="0.6"'));
    }
  }
  return { key: `plot.${variant}`, footprint: { w: 4, h: 4 }, pivot: 'center', layer: 'ground', svg: out.join('') };
}

/** Selection/placement diamond overlays are drawn in-engine; this is the decorative farm border tuft strip. */
export function borderTuft() {
  const out = [];
  const r = rng(77);
  for (let k = 0; k < 9; k++) {
    const x = (r() - 0.5) * 18, y = (r() - 0.5) * 6;
    out.push(path(`M${f(x)},${f(y)} q${f(-1)},${f(-4)} ${f(-2.5)},${f(-6)} M${f(x)},${f(y)} q0,-5 ${f(0.6)},${f(-7)} M${f(x)},${f(y)} q1,-3 ${f(2.6)},${f(-5)}`, 'none', r() < 0.5 ? C.grassEdge : darken(C.grass, 0.1), 0.9));
  }
  out.push(circle(0, 0, 0.1, 'none'));
  return { key: 'terrain.tuft', footprint: { w: 1, h: 1 }, pivot: 'center', layer: 'ground', svg: out.join('') };
}
