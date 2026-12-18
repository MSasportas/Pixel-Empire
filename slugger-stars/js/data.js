// ============================================================
//  SLUGGER STARS: all the numbers live here.
//  Want the game easier or harder? Change things in this file first!
// ============================================================

// How long (in seconds) the timing windows are. Bigger = easier.
// "err" is how far your swing was from the perfect moment.
export const TIMING = {
  perfect: 0.024,   // inside this: PERFECT (home run!)
  great: 0.050,     // inside this: GREAT (big hit)
  good: 0.085,      // inside this: GOOD (base hit)
  foul: 0.130,      // inside this: you tip it foul
  swingLead: 0.10,  // the bat needs this long to reach the ball after you tap
};

// Every kind of pitch. speed: 1 = normal for the ballpark. bx/by = how much it curves.
export const PITCHES = {
  fast:    { name: 'Fastball',   speed: 1.00, bx: 0,     by: 0,     color: '#ffffff' },
  curve:   { name: 'Curveball',  speed: 0.80, bx: 0.55,  by: 0.45,  color: '#7dd3fc' },
  change:  { name: 'Changeup',   speed: 0.66, bx: 0.05,  by: -0.10, color: '#fde68a' },
  slider:  { name: 'Slider',     speed: 0.90, bx: -0.70, by: 0.05,  color: '#c4b5fd' },
  knuckle: { name: 'Knuckleball',speed: 0.72, bx: 0,     by: 0,     color: '#fca5a5', wobble: true },
  rocket:  { name: 'Rocket Ball',speed: 1.22, bx: 0,     by: 0,     color: '#fb923c' },
};

// The ballparks. You move up by winning trophies.
// flight = seconds for a normal fastball to reach you. ringShow = how early the timing ring shows (1 = whole way).
// windowX = how big the timing windows are here (bigger = easier).
// ringHide = the ring vanishes this early (0 = stays until the perfect moment), so you must guess the last bit.
export const ARENAS = [
  { id: 'sandlot', ringHide: 0, windowX: 1.35, name: 'Sandlot Park', trophies: 0,    flight: 1.15, ringShow: 1.0,  pitches: { fast: 8, change: 1 },
    sky: ['#4aa8ff', '#bfe6ff', '#fff3d6'], sun: '#fff6cf', night: false, grass: ['#4cc24a', '#43b043'], dirt: '#d39a5d', wall: '#2563eb', stands: '#1e3a8a', fog: '#cfe9ff', gravity: 1, particles: null, rivalBoost: 0 },
  { id: 'beach', ringHide: 0, windowX: 1.2, name: 'Sunny Beach', trophies: 100,  flight: 1.05, ringShow: 0.9,  pitches: { fast: 6, curve: 3, change: 1 },
    sky: ['#ff7a59', '#ffb36b', '#ffe3a3'], sun: '#ffd27a', night: false, grass: ['#3fb36b', '#37a35f'], dirt: '#f0cf8f', wall: '#0ea5e9', stands: '#0e7490', fog: '#ffc58f', gravity: 1, particles: null, rivalBoost: 0.15 },
  { id: 'neon', ringHide: 0.12, windowX: 1.05, name: 'Neon City', trophies: 300,  flight: 0.97, ringShow: 0.75, pitches: { fast: 5, curve: 2, change: 2, slider: 2 },
    sky: ['#0b0630', '#2a0e5e', '#6d28d9'], sun: null, night: true, grass: ['#1f9d6a', '#1a8a5d'], dirt: '#9c6b4a', wall: '#db2777', stands: '#312e81', fog: '#2a1260', gravity: 1, particles: 'stars', rivalBoost: 0.3 },
  { id: 'frost', ringHide: 0.2, windowX: 1, name: 'Frosty Peaks', trophies: 600,  flight: 0.92, ringShow: 0.65, pitches: { fast: 4, curve: 2, change: 2, slider: 2, knuckle: 2 },
    sky: ['#5b8fd6', '#a7c8f0', '#eef6ff'], sun: '#ffffff', night: false, grass: ['#5cc28a', '#52b27e'], dirt: '#b7a18e', wall: '#e2e8f0', stands: '#334155', fog: '#e8f1fb', gravity: 1, particles: 'snow', rivalBoost: 0.45 },
  { id: 'space', ringHide: 0.26, windowX: 0.95, name: 'Space Dome', trophies: 1000, flight: 0.86, ringShow: 0.55, pitches: { fast: 3, curve: 2, change: 2, slider: 2, knuckle: 2, rocket: 2 },
    sky: ['#020617', '#0f1240', '#3b1d6e'], sun: null, night: true, grass: ['#2bb3a3', '#249a8c'], dirt: '#6b5b95', wall: '#22d3ee', stands: '#1e1b4b', fog: '#0f1240', gravity: 0.8, particles: 'stars', rivalBoost: 0.6 },
  { id: 'legend', ringHide: 0.32, windowX: 0.9, name: 'Legend League', trophies: 1600, flight: 0.80, ringShow: 0.5,  pitches: { fast: 3, curve: 2, change: 3, slider: 2, knuckle: 2, rocket: 3 },
    sky: ['#2b1a05', '#8a5a12', '#ffcf5a'], sun: '#fff1b8', night: false, grass: ['#3aa856', '#33974d'], dirt: '#c58b4b', wall: '#eab308', stands: '#78350f', fog: '#f3c66b', gravity: 1, particles: 'gold', rivalBoost: 0.8 },
];

// The heroes you can bat with.
// power: hits fly farther and great hits become home runs more often.
// contact: bigger timing windows. speed: singles turn into doubles.
export const HEROES = [
  { id: 'ray', name: 'Rookie Ray', role: 'All-rounder', rarity: 'common', power: 1.0, contact: 1.0, speed: 1.0,
    super: 'sweet', superName: 'Sweet Spot', superDesc: 'Your next swing gets a giant PERFECT window.', superCost: 4,
    // Ray is built from Matt's character art (img/ray.png): white pinstripes, red trim, #27, spiky hair, eye black.
    look: { skin: '#e8b089', shirt: '#fbfaf6', trim: '#d62828', stripe: '#d62828', pants: '#fbfaf6', socks: '#d62828', shoes: '#d62828', belt: '#b91c1c', buckle: '#f2c14e', glove: '#ffffff',
      cap: '#d62828', hair: '#6b3a1e', bat: '#ba7945', size: 1.04, muscle: 1.3, head: 1.06, spiky: true, eyeBlack: true, jaw: true, letter: 'R', number: '27', art: 'img/ray.png', statue: 'models/ray-statue.glb.txt', rig: 'ray' } },
  { id: 'sal', name: 'Slugger Sal', role: 'Power hitter', rarity: 'rare', power: 1.3, contact: 0.92, speed: 0.85,
    super: 'moon', superName: 'Moonshot', superDesc: 'The next ball you hit is a HOME RUN. Guaranteed!', superCost: 5,
    look: { skin: '#c68642', shirt: '#ef4444', trim: '#fde047', pants: '#f8fafc', cap: '#b91c1c', hair: '#1f130a', bat: '#6b4423', size: 1.12 } },
  { id: 'zoe', name: 'Zippy Zoe', role: 'Speedster', rarity: 'rare', power: 0.88, contact: 1.1, speed: 1.45,
    super: 'zoom', superName: 'Turbo Run', superDesc: 'Every runner zooms up one base, and your next hit goes one base farther.', superCost: 3,
    look: { skin: '#ffdbac', shirt: '#a855f7', trim: '#4ade80', pants: '#f8fafc', cap: '#7e22ce', hair: '#f59e0b', bat: '#e5c07b', size: 0.95, ponytail: true } },
  { id: 'hana', name: 'Hawkeye Hana', role: 'Sharp eyes', rarity: 'epic', power: 0.98, contact: 1.28, speed: 1.05,
    super: 'slow', superName: 'Slow-Mo', superDesc: 'The next 3 pitches float in super slow.', superCost: 4,
    look: { skin: '#e0ac69', shirt: '#14b8a6', trim: '#ffffff', pants: '#f8fafc', cap: '#0f766e', hair: '#111827', bat: '#d1d5db', size: 1, ponytail: true } },
  { id: 'moose', name: 'Mighty Moose', role: 'Big bat', rarity: 'epic', power: 1.2, contact: 1.15, speed: 0.7,
    super: 'gold', superName: 'Golden Bat', superDesc: 'Your next 3 hits are each one level better.', superCost: 5,
    look: { skin: '#8d5524', shirt: '#f97316', trim: '#1f2937', pants: '#f8fafc', cap: '#c2410c', hair: '#1f130a', bat: '#facc15', size: 1.28, beard: true } },
  { id: 'bolt', name: 'Bolt-9', role: 'Robot', rarity: 'legend', power: 1.18, contact: 1.18, speed: 1.15,
    super: 'laser', superName: 'Laser Eye', superDesc: 'For 3 pitches a laser shows the perfect moment, and timing is way easier.', superCost: 4,
    look: { skin: '#cbd5e1', shirt: '#334155', trim: '#22d3ee', pants: '#64748b', cap: '#0f172a', hair: null, bat: '#22d3ee', size: 1.05, robot: true } },
];

export const RARITY = {
  common: { label: 'Common', color: '#60a5fa', weight: 10 },
  rare:   { label: 'Rare',   color: '#fb923c', weight: 5 },
  epic:   { label: 'Epic',   color: '#c084fc', weight: 2 },
  legend: { label: 'Legend', color: '#facc15', weight: 1 },
};

// Hero levels: cards and coins you need to reach the NEXT level.
export const LEVELS = {
  max: 8,
  cards: [0, 2, 4, 8, 15, 30, 50, 80],     // index = current level
  coins: [0, 10, 30, 80, 160, 300, 550, 900],
  bonus: 0.06, // each level adds 6% power and contact
};

// Reward boxes. secs = how long they take to unlock.
export const BOXES = {
  wood:   { name: 'Wooden Box', secs: 60,     coins: [20, 40],   cards: 4,  gems: 0,  color: '#b7793f' },
  silver: { name: 'Silver Box', secs: 600,    coins: [60, 100],  cards: 10, gems: 1,  color: '#cbd5e1' },
  gold:   { name: 'Gold Box',   secs: 3600,   coins: [160, 260], cards: 24, gems: 3,  color: '#facc15' },
  mega:   { name: 'Mega Box',   secs: 3 * 3600, coins: [450, 600], cards: 60, gems: 10, color: '#c084fc' },
  free:   { name: 'Free Box',   secs: 0,      coins: [15, 30],   cards: 3,  gems: 0,  color: '#4ade80' },
  star:   { name: 'Star Box',   secs: 0,      coins: [80, 120],  cards: 12, gems: 2,  color: '#fde047' },
};
// After each win you get the next box in this cycle (if you have a free slot).
export const BOX_CYCLE = ['wood', 'wood', 'silver', 'wood', 'silver', 'wood', 'wood', 'gold', 'wood', 'silver', 'silver', 'wood', 'gold', 'wood', 'silver', 'mega'];
export const FREE_BOX_HOURS = 4;
export const STARS_FOR_STAR_BOX = 15;

// Trophy Road: rewards as you climb.
export const ROAD = [
  { at: 30,   type: 'coins', amount: 60 },
  { at: 60,   type: 'hero',  hero: 'sal' },
  { at: 100,  type: 'arena', arena: 1 },
  { at: 140,  type: 'box',   box: 'silver' },
  { at: 200,  type: 'hero',  hero: 'zoe' },
  { at: 250,  type: 'gems',  amount: 20 },
  { at: 300,  type: 'arena', arena: 2 },
  { at: 380,  type: 'box',   box: 'gold' },
  { at: 450,  type: 'hero',  hero: 'hana' },
  { at: 520,  type: 'coins', amount: 250 },
  { at: 600,  type: 'arena', arena: 3 },
  { at: 700,  type: 'box',   box: 'gold' },
  { at: 800,  type: 'hero',  hero: 'moose' },
  { at: 900,  type: 'gems',  amount: 50 },
  { at: 1000, type: 'arena', arena: 4 },
  { at: 1150, type: 'hero',  hero: 'bolt' },
  { at: 1300, type: 'box',   box: 'mega' },
  { at: 1600, type: 'arena', arena: 5 },
  { at: 2000, type: 'box',   box: 'mega' },
];

export const TROPHIES = { win: [27, 33], loss: 14, draw: 0 };

// Daily quests (3 are picked each day).
export const QUESTS = [
  { id: 'hr',      text: 'Hit {n} home runs',        stat: 'hr',      n: 5,  reward: { coins: 60 } },
  { id: 'win',     text: 'Win {n} games',            stat: 'win',     n: 2,  reward: { gems: 5 } },
  { id: 'hits',    text: 'Get {n} hits',             stat: 'hits',    n: 12, reward: { coins: 50 } },
  { id: 'perfect', text: 'Swing PERFECT {n} times',  stat: 'perfect', n: 6,  reward: { coins: 70 } },
  { id: 'super',   text: 'Use your Super {n} times', stat: 'super',   n: 3,  reward: { gems: 4 } },
  { id: 'runs',    text: 'Score {n} runs',           stat: 'runs',    n: 12, reward: { coins: 60 } },
  { id: 'walk',    text: 'Let {n} bad pitches go by (balls)', stat: 'takes', n: 8, reward: { coins: 50 } },
  { id: 'games',   text: 'Play {n} games',           stat: 'games',   n: 3,  reward: { coins: 40 } },
];

export const INNINGS = 3;
export const PITCH_LIMIT = 10; // a turn also ends after this many pitches, so games stay short

export const RIVAL_TEAMS = [
  { name: 'Thunder Toads', color: '#16a34a', trim: '#facc15' },
  { name: 'Rocket Raccoons', color: '#475569', trim: '#f97316' },
  { name: 'Cosmic Crabs', color: '#dc2626', trim: '#fde68a' },
  { name: 'Pizza Pirates', color: '#ea580c', trim: '#fef3c7' },
  { name: 'Lightning Llamas', color: '#7c3aed', trim: '#fde047' },
  { name: 'Turbo Turtles', color: '#0d9488', trim: '#a7f3d0' },
  { name: 'Mighty Moles', color: '#78350f', trim: '#fcd34d' },
  { name: 'Robo Rhinos', color: '#334155', trim: '#38bdf8' },
  { name: 'Wild Waffles', color: '#ca8a04', trim: '#7c2d12' },
  { name: 'Ninja Narwhals', color: '#1e3a8a', trim: '#93c5fd' },
];
export const PITCHER_NAMES = ['Lefty Lou', 'Big Earl', 'Curveball Kim', 'Flash Gordo', 'Smokey', 'The Wizard', 'Dizzy Dee', 'Captain K', 'Mo Mentum', 'Fireball Fran', 'Ace Patel', 'Knuckles'];
