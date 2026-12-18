// Box art for every game the studio makes, drawn by code on a canvas.
import { GENRES, THEMES } from './data.js';

const cache = new Map();

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10000) / 10000; }

export function coverCanvas(game, size = 256) {
  const key = game.name + '|' + game.stars + '|' + size;
  if (cache.has(key)) return cache.get(key);
  const g = GENRES.find(x => x.id === game.genre), t = THEMES.find(x => x.id === game.theme);
  const W = size, H = Math.round(size * 1.33);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const rnd = seeded(game.name);
  // background
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, shade(g.color, 0.35)); bg.addColorStop(0.6, g.color); bg.addColorStop(1, shade(g.color, -0.45));
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // sun rays
  x.save(); x.translate(W / 2, H * 0.48); x.globalAlpha = 0.16; x.fillStyle = '#fff';
  for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -W * 0.13); x.lineTo(W, W * 0.13); x.fill(); }
  x.restore();
  // little shapes
  for (let i = 0; i < 14; i++) {
    x.globalAlpha = 0.25 + rnd() * 0.3; x.fillStyle = rnd() < 0.5 ? '#fff' : shade(g.color, 0.6);
    const r = 3 + rnd() * 9; x.beginPath(); x.arc(rnd() * W, rnd() * H * 0.8, r, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  // ground
  x.fillStyle = shade(g.color, -0.3); x.beginPath(); x.ellipse(W / 2, H * 0.78, W * 0.7, H * 0.12, 0, 0, 7); x.fill();
  // hero
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${Math.round(W * 0.46)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`;
  x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = W * 0.04; x.shadowOffsetY = W * 0.02;
  x.fillText(t.icon, W / 2, H * 0.5);
  x.font = `${Math.round(W * 0.2)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`;
  x.fillText(g.icon, W * 0.8, H * 0.66);
  x.shadowBlur = 0; x.shadowOffsetY = 0;
  // title band
  x.fillStyle = 'rgba(20,14,48,.78)'; x.fillRect(0, 0, W, H * 0.2);
  x.fillStyle = '#fff'; x.font = `${Math.round(W * 0.115)}px "Lilita One","Arial Rounded MT Bold",sans-serif`;
  let fs = W * 0.115; while (x.measureText(game.name).width > W * 0.9 && fs > 10) { fs -= 1; x.font = `${Math.round(fs)}px "Lilita One",sans-serif`; }
  x.fillText(game.name, W / 2, H * 0.1);
  // stars
  if (game.stars) {
    x.font = `${Math.round(W * 0.1)}px sans-serif`;
    const s = '★'.repeat(game.stars) + '☆'.repeat(5 - game.stars);
    x.fillStyle = 'rgba(20,14,48,.7)'; x.fillRect(0, H * 0.88, W, H * 0.12);
    x.fillStyle = '#ffd34d'; x.fillText(s, W / 2, H * 0.94);
  }
  // frame
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = W * 0.025; x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, W - x.lineWidth, H - x.lineWidth);
  cache.set(key, c);
  return c;
}

export function signCanvas(text, color = '#ff4fa3') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
  const x = c.getContext('2d');
  x.fillStyle = '#1c1940'; x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 128; x.font = `${fs}px "Lilita One","Arial Rounded MT Bold",sans-serif`;
  while (x.measureText(text).width > 940 && fs > 30) { fs -= 4; x.font = `${fs}px "Lilita One",sans-serif`; }
  x.shadowColor = color; x.shadowBlur = 30; x.fillStyle = '#fff'; x.fillText(text, 512, 100);
  x.shadowBlur = 0; x.lineWidth = 6; x.strokeStyle = color; x.strokeText(text, 512, 100); x.fillText(text, 512, 100);
  return c;
}

export function coverURL(game, size = 160) { return coverCanvas(game, size).toDataURL('image/png'); }
