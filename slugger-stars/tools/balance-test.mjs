// A robot plays lots of games really fast to check the numbers are fair.
// Run with:  node tools/balance-test.mjs
import { Match } from '../js/match.js';
import { HEROES, ARENAS } from '../js/data.js';

function play(skill, arenaIdx, games = 3000) {
  const hero = { ...HEROES[0], powerX: 1, contactX: 1, speedX: 1 };
  let wins = 0, runs = 0, innings = 0, pitches = 0, hr = 0;
  for (let g = 0; g < games; g++) {
    const m = new Match({ hero, arena: ARENAS[arenaIdx], rivalMean: 1.0 + ARENAS[arenaIdx].rivalBoost * 0.5 });
    let guard = 0;
    while (!m.over && guard++ < 500) {
      if (m.half === 'top') { m.simRivalHalf(); continue; }
      if (m.superReady()) m.useSuper();
      const p = m.nextPitch();
      // the robot: swings at most strikes and some balls, timing error ~ normal(0, skill) seconds
      const swing = p.isStrike ? Math.random() < 0.92 : Math.random() < 0.3;
      const g = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
      const err = g * skill;
      m.apply(m.resolve(p, swing, err));
    }
    if (m.result.won) wins++;
    runs += m.result.runs; innings += m.result.innings; pitches += m.result.pitches; hr += m.result.hr;
  }
  return { winPct: Math.round(wins / games * 100), runsPerInning: +(runs / innings).toFixed(2), pitchesPerGame: Math.round(pitches / games), hrPerGame: +(hr / games).toFixed(2) };
}
for (const skill of [0.04, 0.06, 0.08, 0.11]) for (const a of [0, 3]) console.log(`timing wobble ${skill}s  ${ARENAS[a].name.padEnd(14)}`, JSON.stringify(play(skill, a)));
