// All the game's numbers and lists live here. Change things here first!

export const STAGES = [
  { id: 'garage', name: 'Garage',       floors: 1, desks: 2,  mult: 1,   need: null },
  { id: 'office', name: 'Office',       floors: 1, desks: 4,  mult: 3,   need: { fans: 400,     coins: 800 } },
  { id: 'studio', name: 'Studio',       floors: 2, desks: 8,  mult: 10,  need: { fans: 6000,    coins: 15000 } },
  { id: 'tower',  name: 'Tower',        floors: 3, desks: 12, mult: 35,  need: { fans: 80000,   coins: 300000 } },
  { id: 'empire', name: 'Empire',       floors: 4, desks: 16, mult: 120, need: { fans: 1000000, coins: 6000000 } },
];

// Real game engines. Each new studio unlocks a better one.
export const ENGINES = [
  { id: 'scratch',   name: 'Scratch',   stage: 0, bonus: 0,  reward: 1,   time: 1.0, color: '#ffab19' },
  { id: 'gamemaker', name: 'GameMaker', stage: 1, bonus: 6,  reward: 1.5, time: 1.15, color: '#5cf2a8' },
  { id: 'godot',     name: 'Godot',     stage: 2, bonus: 12, reward: 2.2, time: 1.3, color: '#478cbf' },
  { id: 'unity',     name: 'Unity',     stage: 3, bonus: 18, reward: 3.2, time: 1.45, color: '#e6e6f0' },
  { id: 'unreal',    name: 'Unreal',    stage: 4, bonus: 24, reward: 4.5, time: 1.6, color: '#b9b3e6' },
];

export const GENRES = [
  { id: 'race',   name: 'Racing',    icon: '🏎️', color: '#ff4f5e', stage: 0, words: ['Rally', 'Racers', 'Turbo', 'Drift', 'Speedway'] },
  { id: 'puzzle', name: 'Puzzle',    icon: '🧩', color: '#38d9ff', stage: 0, words: ['Blocks', 'Match', 'Puzzle', 'Swap', 'Tiles'] },
  { id: 'adv',    name: 'Adventure', icon: '🗺️', color: '#5cf2a8', stage: 0, words: ['Quest', 'Island', 'Journey', 'Legends', 'Treasure'] },
  { id: 'space',  name: 'Space',     icon: '🚀', color: '#8b7bff', stage: 1, words: ['Galaxy', 'Star Patrol', 'Orbit', 'Comet', 'Rocket'] },
  { id: 'sports', name: 'Sports',    icon: '⚽', color: '#ffc93c', stage: 1, words: ['Soccer', 'Slam', 'Cup', 'Goal', 'Champions'] },
  { id: 'spooky', name: 'Spooky',    icon: '👻', color: '#c07bff', stage: 2, words: ['Haunt', 'Mansion', 'Shadows', 'Boo', 'Night'] },
];

export const THEMES = [
  { id: 'robot',  name: 'Robots',  icon: '🤖', stage: 0, words: ['Robo', 'Mecha', 'Bolt', 'Gizmo'] },
  { id: 'dino',   name: 'Dinos',   icon: '🦖', stage: 0, words: ['Dino', 'Rex', 'Raptor', 'Jurassic'] },
  { id: 'cat',    name: 'Cats',    icon: '🐱', stage: 0, words: ['Kitty', 'Meow', 'Whisker', 'Paw'] },
  { id: 'pirate', name: 'Pirates', icon: '🦜', stage: 1, words: ['Pirate', 'Parrot', 'Captain', 'Cannon'] },
  { id: 'alien',  name: 'Aliens',  icon: '👽', stage: 2, words: ['Alien', 'Zorb', 'UFO', 'Cosmo'] },
  { id: 'wizard', name: 'Wizards', icon: '🧙', stage: 3, words: ['Wizard', 'Magic', 'Spell', 'Potion'] },
];

// How well a genre and a theme go together. Players find out by launching games.
const GREAT = {
  race: ['robot', 'dino'], puzzle: ['cat', 'wizard'], adv: ['pirate', 'dino'],
  space: ['alien', 'robot'], sports: ['cat', 'dino'], spooky: ['wizard', 'alien'],
};
const BAD = {
  race: ['wizard'], puzzle: ['pirate'], adv: ['robot'],
  space: ['cat'], sports: ['alien'], spooky: ['robot'],
};
export function matchOf(genre, theme) {
  if (GREAT[genre]?.includes(theme)) return 'great';
  if (BAD[genre]?.includes(theme)) return 'bad';
  return 'ok';
}
export const MATCH_MULT = { great: 1.25, ok: 1, bad: 0.8 };

// The three building steps. Each has its own mini-game.
export const PHASES = [
  { id: 'code',  name: 'Code',  icon: '💻', game: 'bugs',  color: '#38d9ff', verb: 'Squash bugs' },
  { id: 'art',   name: 'Art',   icon: '🎨', game: 'paint', color: '#ff4fa3', verb: 'Pop colors' },
  { id: 'sound', name: 'Sound', icon: '🎵', game: 'beat',  color: '#ffc93c', verb: 'Tap the beat' },
];

export const PHASE_WORK = 14;   // seconds for one phase with 1 worker and no upgrades
export const AUTO_SCORE = 45;   // quality a step gets if you let the team do it alone

export const UPGRADES = [
  { id: 'hire',  name: 'Hire a helper',     icon: '🧑‍💻', desc: 'Another desk and a new teammate. Games get built faster.', base: 60,  grow: 2.6, max: 15 },
  { id: 'gear',  name: 'Faster computers',  icon: '🖥️', desc: 'Everyone works 25% faster.',                           base: 80,  grow: 2.2, max: 10 },
  { id: 'comfy', name: 'Snack bar',         icon: '🧃', desc: 'Happy team, better games: +4 quality.',                 base: 150, grow: 3.0, max: 5 },
  { id: 'hype',  name: 'Billboard',         icon: '📣', desc: 'More people hear about your games: +20% fans.',         base: 200, grow: 2.8, max: 8 },
];

export function upgradeCost(id, level) {
  const u = UPGRADES.find(x => x.id === id);
  return Math.round(u.base * Math.pow(u.grow, level));
}

export function starsFor(q) {
  if (q < 40) return 1;
  if (q < 55) return 2;
  if (q < 70) return 3;
  if (q < 85) return 4;
  return 5;
}

const REVIEWS = {
  1: ['Hmm… it needs more love.', 'My cat played it. She left.', 'A good first try!'],
  2: ['Pretty fun for a bit!', 'Not bad, not great.', 'Some players liked it!'],
  3: ['Lots of fun!', 'Players are smiling!', 'A solid game!'],
  4: ['Wow, this is awesome!', 'Everyone is talking about it!', 'A big hit!'],
  5: ['A MASTERPIECE!', 'Game of the Year!', 'The best game ever made!'],
};
export function reviewFor(stars, match) {
  const list = REVIEWS[stars];
  let r = list[Math.floor(Math.random() * list.length)];
  if (match === 'great') r += ' Perfect idea!';
  if (match === 'bad') r += ' That idea was a bit odd.';
  return r;
}

export function rewardsFor(stars, stage, engine, hype) {
  const m = STAGES[stage].mult * ENGINES.find(e => e.id === engine).reward;
  return {
    fans: Math.round(20 * Math.pow(stars, 1.6) * m * (1 + 0.2 * hype)),
    coins: Math.round(30 * stars * m),
    rate: Math.max(1, Math.round(4 * stars * m)),  // coins per minute, forever
  };
}

export function gameName(genre, theme, games) {
  const g = GENRES.find(x => x.id === genre), t = THEMES.find(x => x.id === theme);
  const used = new Set(games.map(x => x.name.replace(/ \d+$/, '')));
  let base = null;
  for (let tries = 0; tries < 12; tries++) {
    const cand = t.words[Math.floor(Math.random() * t.words.length)] + ' ' + g.words[Math.floor(Math.random() * g.words.length)];
    if (!used.has(cand)) { base = cand; break; }
    base = cand;
  }
  const same = games.filter(x => x.name === base || x.name.startsWith(base + ' ')).length;
  return same ? `${base} ${same + 1}` : base;
}

export function fmt(n) {
  n = Math.floor(n);
  if (n < 1e6) return n.toLocaleString('en-US');
  if (n < 1e9) { const x = n / 1e6; return (x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x)) + 'M'; }
  const x = n / 1e9; return (x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x)) + 'B';
}
