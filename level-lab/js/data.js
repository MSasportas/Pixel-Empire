// Level Lab: all the game numbers live here, so they are easy to tweak.

export const W = 20;           // grid width (tiles)
export const H = 10;           // grid height (tiles)
export const MAX_LEVELS = 12;
export const RUN_TIME = 30;    // seconds before testers run out of time

// Things you can put on the grid. "fans" = fans needed to unlock it.
export const TOOLS = [
  { id: 'block',   name: 'Block',   fans: 0,   tip: 'Solid ground' },
  { id: 'spike',   name: 'Spikes',  fans: 0,   tip: 'Ouch! Robots must jump over' },
  { id: 'erase',   name: 'Eraser',  fans: 0,   tip: 'Remove things' },
  { id: 'start',   name: 'Start',   fans: 0,   tip: 'Where robots begin' },
  { id: 'goal',    name: 'Goal',    fans: 0,   tip: 'Where robots win' },
  { id: 'spring',  name: 'Spring',  fans: 10,  tip: 'Bounces robots up high' },
  { id: 'walker',  name: 'Chomper', fans: 30,  tip: 'Walks back and forth. Stomp it!' },
  { id: 'crumble', name: 'Crumble', fans: 60,  tip: 'Breaks a moment after you step on it' },
  { id: 'laser',   name: 'Laser',   fans: 100, tip: 'Turns on and off. Wait for it!' },
  { id: 'saw',     name: 'Saw',     fans: 160, tip: 'Spinning blade. Jump over it' },
  { id: 'boss',    name: 'Boss',    fans: 320, tip: 'Mega Chomper! Needs 2 stomps' },
];

export const SOLID = new Set(['block', 'spring', 'crumble']);
export const HAZARD = new Set(['spike', 'saw', 'laser']);

// How "hard" each thing makes a level. More challenge = more fans (if it is fair).
export const CHALLENGE = { spike: 1, saw: 1.5, laser: 1.5, walker: 1.5, crumble: 1, boss: 6, spring: 0.5, pit: 1 };

export const THEMES = [
  { id: 'neon',  name: 'Neon Lab',     fans: 0,
    skyTop: 0x1a1040, skyBot: 0x0b2a4a, fog: 0x120c2e, block: 0x3b2f7a, cap: 0x29e3d6, edge: 0x29e3d6,
    back: 0x1b1550, line: 0x5a4bd1, light: 0xbfd6ff, deco: [0x29e3d6, 0xff4fd8, 0x7b6cff] },
  { id: 'candy', name: 'Candy Clouds', fans: 45,
    skyTop: 0xff9ad5, skyBot: 0x9be7ff, fog: 0xffc4e6, block: 0xff7eb6, cap: 0x7dffcf, edge: 0xffffff,
    back: 0xffd1ec, line: 0xffffff, light: 0xffffff, deco: [0xffffff, 0xfff27a, 0x7dffcf] },
  { id: 'lava',  name: 'Lava Land',    fans: 140,
    skyTop: 0x2a0606, skyBot: 0x7a1d05, fog: 0x2a0a04, block: 0x3a2a2a, cap: 0xff7a1a, edge: 0xff5a00,
    back: 0x2a1210, line: 0xff5a1a, light: 0xffc49a, deco: [0xff5a00, 0xffc21a, 0xff2a2a] },
  { id: 'space', name: 'Space Station', fans: 260,
    skyTop: 0x02030c, skyBot: 0x0b1440, fog: 0x050820, block: 0xc9d3e6, cap: 0x4aa8ff, edge: 0x4aa8ff,
    back: 0x0c1230, line: 0x2c4a9a, light: 0xdfe8ff, deco: [0xffffff, 0x4aa8ff, 0xb48cff] },
];

// The robot testers. Each one has a personality.
//  speed: how fast they run.  jump: jump power.  early: how early they jump (bigger = earlier).
//  wobble: how random their timing is.  patient: waits for lasers.  smart: times lasers well.
export const TESTERS = [
  { id: 'bolt', name: 'Bolt', fans: 0, color: 0xff4a4a, style: 'Super fast. Jumps late!',
    speed: 4.3, jump: 9.6, early: -0.05, wobble: 0.32, patient: false,
    say: { start: ['Gotta go fast!', 'Out of my way!'], die: ['Too fast!!', 'Oops!', 'Wasn\'t ready!'], win: ['Too easy!', 'New record!'], jump: ['Zoom!', 'Hup!'] } },
  { id: 'pip', name: 'Pip', fans: 0, color: 0x47d16b, style: 'Slow and careful. Scared of big gaps.',
    speed: 2.9, jump: 9.6, early: 0.15, wobble: 0.1, patient: true, maxGap: 2,
    say: { start: ['Okay... carefully.', 'Here I go...'], die: ['Oh no...', 'Eek!'], win: ['Phew!', 'I did it!'], jump: ['Careful...', 'Hop!'], wait: ['Wait for it...'], refuse: ['Too far for me!', 'Nope. Nope.'] } },
  { id: 'zig', name: 'Zig', fans: 0, color: 0xffc21a, style: 'Silly! Jumps at random times.',
    speed: 3.5, jump: 9.6, early: 0.12, wobble: 0.5, patient: false, randomHop: true,
    say: { start: ['Wheee!', 'Party time!'], die: ['Worth it!', 'Do it again!'], win: ['Did I win?', 'Yippee!'], jump: ['Boing!', 'Wheee!', 'Hop hop!'] } },
  { id: 'tank', name: 'Tank', fans: 0, color: 0x4aa8ff, style: 'Heavy. Short jumps, but has armor for one hit.',
    speed: 2.8, jump: 8.7, early: 0.12, wobble: 0.15, patient: true, armor: 1,
    say: { start: ['Tank rolling.', 'Let\'s do this.'], die: ['Ouch.', 'Armor broke...'], win: ['Victory.', 'Solid.'], jump: ['Hnngh!'], armor: ['My armor!', 'Clang!'], wait: ['Waiting.'] } },
  { id: 'nova', name: 'Nova', fans: 80, color: 0xb48cff, style: 'Smart. Great timing.',
    speed: 3.7, jump: 9.6, early: 0.1, wobble: 0.06, patient: true, smart: true,
    say: { start: ['Scanning level...', 'Calculating.'], die: ['Error 404!', 'Does not compute!'], win: ['As calculated.', 'Easy math.'], jump: ['Now.'], wait: ['Timing...'] } },
  { id: 'gizmo', name: 'Gizmo', fans: 220, color: 0xff8a1a, style: 'Has a jetpack. Can jump twice!',
    speed: 3.4, jump: 9.0, early: 0.1, wobble: 0.22, patient: false, doubleJump: true,
    say: { start: ['Beep boop!', 'Jetpack on!'], die: ['Bzzzt!', 'Low battery!'], win: ['Yay!', 'Beep beep!'], jump: ['Whoosh!', 'Double jump!'] } },
];

export const CAUSES = {
  pit: 'Fell in a hole', spike: 'Hit spikes', saw: 'Got sawed', laser: 'Got zapped',
  walker: 'Bumped by a Chomper', boss: 'Squashed by the Boss', stuck: 'Got stuck', time: 'Ran out of time', refuse: 'Too scared to jump',
};

// Fan requests: little goals that give bonus fans.
export const QUESTS = [
  { id: 'q_one',     text: 'Make a level where exactly 1 robot wins', fans: 15 },
  { id: 'q_fair3',   text: 'Get "Tough but fair" 3 times', fans: 20, count: 3 },
  { id: 'q_springs', text: 'Use 3 springs in a level a robot beats', fans: 12, needs: 'spring' },
  { id: 'q_stomp',   text: 'Make a robot stomp a Chomper', fans: 12, needs: 'walker' },
  { id: 'q_levels',  text: 'Make 3 different levels', fans: 10 },
  { id: 'q_crumble', text: 'Make a robot fall through a Crumble block', fans: 12, needs: 'crumble' },
  { id: 'q_theme',   text: 'Build a level in a new theme', fans: 10, needsTheme: true },
  { id: 'q_laserwait', text: 'Make a robot wait for a Laser and win', fans: 15, needs: 'laser' },
  { id: 'q_bossbeat',  text: 'Make a robot beat the Boss', fans: 40, needs: 'boss' },
  { id: 'q_all6',      text: 'Get all 6 testers in one fair level', fans: 25, needsTester: 'gizmo' },
];

// Physics
export const PHYS = {
  gravity: 28, robotW: 0.6, robotH: 0.8, spring: 15.5, coyote: 0.1,
  walkerSpeed: 1.7, walkerW: 0.8, walkerH: 0.62,
  bossW: 1.5, bossH: 1.15, bossSpeed: 1.0, bossHop: 9, bossHp: 2,
  laserPeriod: 2.4, crumbleDelay: 0.45, spawnGap: 0.75,
};

export function starterLevel(name = 'My First Level') {
  const grid = {};
  for (let x = 0; x < W; x++) grid[x + ',0'] = 'block';
  return { id: 'L' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), name, theme: 'neon', grid, start: [1, 1], goal: [18, 1], best: 0, bestVerdict: '' };
}
