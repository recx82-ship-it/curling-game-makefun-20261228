// Pebblelight Curling Club — match flow and input.
// Four ends against the Glacier skip, 8 stones a side per end, hammer
// throws last. Aim with the mouse, hold to charge, release to deliver,
// hold again to sweep. ?shot=1..4 stages real states for screenshots.

import { SHEET, TEAMS, makeStone, stepStones, anyMoving, hogged, scoreEnd, powerToSpeed, speedOf } from './physics.js';
import { planAiShot, aiWantsSweep } from './ai.js';
import { drawScene, W, H } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
let seed = Number(params.get('seed') || 7);
function rng() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

const G = {
  state: 'title', paused: false, showHelp: false,
  difficulty: 1, totalEnds: 4, end: 1, hammer: 0, shot: 0,
  stones: [], delivered: null, aimAngle: 0, spin: -1, power: 0,
  chargeDir: 1, sweeping: false, sweepHeld: false,
  totals: [0, 0], endScores: [], counting: [],
  call: 'Welcome to Pebblelight', subCall: 'Four ends · hammer throws last',
  log: ['Ice is pebbled and keen tonight.'],
  banner: '', bannerSub: '', bannerAge: 0, timer: 0,
  trail: [], sparkles: [], aiPlan: null, frozen: false,
};

function say(line) {
  G.log.push(line);
  if (G.log.length > 30) G.log.shift();
  statusEl.textContent = line;
}
function banner(main, sub) {
  G.banner = main; G.bannerSub = sub || ''; G.bannerAge = 0;
}

function currentTeam() {
  const first = 1 - G.hammer;
  return G.shot % 2 === 0 ? first : G.hammer;
}

function resetMatch() {
  G.end = 1; G.hammer = rng() < 0.5 ? 0 : 1;
  G.totals = [0, 0]; G.endScores = [];
  G.log = ['Ice is pebbled and keen tonight.'];
  startEnd();
  banner('END 1', G.hammer === 0 ? 'You hold the hammer' : 'Glacier holds the hammer');
}

function startEnd() {
  G.stones = [];
  G.shot = 0;
  G.delivered = null;
  G.counting = [];
  G.trail = [];
  nextShot();
}

function nextShot() {
  G.delivered = null;
  G.sweeping = false;
  if (G.shot >= 16) { finishEnd(); return; }
  const team = currentTeam();
  const stoneNo = Math.floor(G.shot / 2) + 1;
  if (team === 0) {
    G.state = 'aim';
    G.aimAngle = -0.028; G.spin = -1; G.power = 0;
    G.call = `Your stone ${stoneNo} of 8`;
    G.subCall = G.shot === 15 ? 'Hammer stone — make it count' : 'Aim, charge, deliver, sweep';
  } else {
    G.state = 'aiAim';
    G.timer = 1.15;
    G.aiPlan = planAiShot(G, rng);
    G.call = `Glacier stone ${stoneNo} of 8`;
    G.subCall = G.aiPlan.call;
  }
}

function deliver(team, angle, power, spin) {
  const s = makeStone(team, SHEET.releaseX, SHEET.cy);
  const v = powerToSpeed(power);
  s.vx = Math.cos(angle) * v;
  s.vy = Math.sin(angle) * v;
  s.spin = spin;
  s.angle = spin * 0.4;
  s.delivered = true;
  s.moving = true;
  G.stones.push(s);
  G.delivered = s;
  G.power = power;
  G.state = 'slide';
  G.trail = [];
  sfx.releaseSound();
}

function finishEnd() {
  const result = scoreEnd(G.stones);
  G.counting = result.counting;
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    G.totals[result.team] += result.points;
  }
  G.endScores[G.end - 1] = row;
  G.state = 'endScore';
  G.timer = 3.4;
  if (result.team === -1) {
    banner(`END ${G.end} — BLANK`, 'No score · hammer stays put');
    say(`End ${G.end} blanked. Hammer stays with ${TEAMS[G.hammer].name}.`);
  } else {
    banner(`${TEAMS[result.team].name} SCORE ${result.points}`,
      `End ${G.end} · ${TEAMS[0].name} ${G.totals[0]} — ${G.totals[1]} ${TEAMS[1].name}`);
    say(`End ${G.end}: ${TEAMS[result.team].name} take ${result.points}.`);
    sfx.scoreChime(result.points);
    G.hammer = 1 - result.team; // scored-against team gets the hammer
  }
}

function afterEnd() {
  G.banner = '';
  if (G.end >= G.totalEnds) {
    if (G.totals[0] === G.totals[1]) {
      G.totalEnds += 1;
      G.end += 1;
      banner('TIED — EXTRA END', 'Winner takes the club trophy');
      say('All square. One extra end for the trophy.');
      startEnd();
      return;
    }
    G.state = 'matchEnd';
    const won = G.totals[0] > G.totals[1];
    banner(won ? 'YOU WIN THE TROPHY' : 'GLACIER TAKE THE TROPHY',
      `Final: ${TEAMS[0].name} ${G.totals[0]} — ${G.totals[1]} ${TEAMS[1].name} · press R to play again`);
    say(won ? 'You win the Pebblelight trophy!' : 'Glacier win the trophy this time.');
    if (won) sfx.winFanfare();
    return;
  }
  G.end += 1;
  banner(`END ${G.end}`, G.hammer === 0 ? 'You hold the hammer' : 'Glacier holds the hammer');
  startEnd();
}

function settleShot() {
  const s = G.delivered;
  if (s && hogged(s)) {
    s.removed = true;
    say(`${TEAMS[s.team].name} hogged it — stone removed.`);
    sfx.hogSound();
  } else if (s && !s.removed) {
    const result = scoreEnd(G.stones);
    if (result.team === s.team && result.points > 0) {
      say(`${TEAMS[s.team].name} sitting ${result.points} in the house.`);
    } else if (s.touched) {
      say('Contact made — the house has changed shape.');
    }
  }
  G.shot += 1;
  G.delivered = null;
  nextShot();
}

// ---- input -------------------------------------------------------------
const keys = new Set();
let mouseDown = false;

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * W / rect.width,
    y: (ev.clientY - rect.top) * H / rect.height,
  };
}

canvas.addEventListener('mousemove', (ev) => {
  if (G.state !== 'aim' && G.state !== 'charge') return;
  const p = canvasPos(ev);
  const a = Math.atan2(p.y - SHEET.cy, Math.max(60, p.x - SHEET.releaseX));
  G.aimAngle = Math.max(-0.2, Math.min(0.2, a));
});
canvas.addEventListener('mousedown', (ev) => {
  ev.preventDefault();
  sfx.initAudio();
  mouseDown = true;
  pressAction();
});
window.addEventListener('mouseup', () => {
  mouseDown = false;
  releaseAction();
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) ev.preventDefault();
  if (ev.repeat) return;
  keys.add(k);
  sfx.initAudio();
  if (k === 'p') G.paused = !G.paused;
  if (k === 'm') say(sfx.toggleMute() ? 'Sound off.' : 'Sound on.');
  if (k === 'h') G.showHelp = !G.showHelp;
  if (k === 'r' && G.state !== 'title') { resetMatch(); say('New match. Good curling!'); }
  if (k === '1' || k === '2' || k === '3') {
    G.difficulty = Number(k) - 1;
    say(`Difficulty set.`);
  }
  if (k === 'q') G.spin = -1;
  if (k === 'e') G.spin = 1;
  if (k === ' ') pressAction();
});
window.addEventListener('keyup', (ev) => {
  const k = ev.key.toLowerCase();
  keys.delete(k);
  if (k === ' ') releaseAction();
});

function pressAction() {
  if (G.paused || G.showHelp) return;
  if (G.state === 'title') { resetMatch(); return; }
  if (G.state === 'matchEnd') { resetMatch(); return; }
  if (G.state === 'aim') {
    G.state = 'charge';
    G.power = 0;
    G.chargeDir = 1;
  }
}
function releaseAction() {
  if (G.state === 'charge') {
    deliver(0, G.aimAngle, Math.max(0.05, G.power), G.spin);
  }
}
function sweepInputHeld() {
  return mouseDown || keys.has(' ') || keys.has('s');
}

// ---- update ------------------------------------------------------------
let last = performance.now();
let sweepTick = 0;

function update(dt, t) {
  if (G.banner) G.bannerAge += dt;
  if (G.banner && G.bannerAge > 2.6 && G.state !== 'matchEnd' && G.state !== 'endScore') G.banner = '';
  // Trail and sparkles fade.
  for (const p of G.trail) p.life -= dt * 0.55;
  G.trail = G.trail.filter((p) => p.life > 0);
  for (const p of G.sparkles) { p.life -= dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt; }
  G.sparkles = G.sparkles.filter((p) => p.life > 0);

  if (G.state === 'aim' || G.state === 'charge') {
    if (keys.has('arrowup') || keys.has('a')) G.aimAngle -= dt * 0.09;
    if (keys.has('arrowdown') || keys.has('d')) G.aimAngle += dt * 0.09;
    G.aimAngle = Math.max(-0.2, Math.min(0.2, G.aimAngle));
  }
  if (G.state === 'charge') {
    G.power += G.chargeDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.chargeDir = -1; }
    if (G.power <= 0) { G.power = 0; G.chargeDir = 1; }
  }
  if (G.state === 'aiAim') {
    G.timer -= dt;
    if (G.timer <= 0) {
      const plan = G.aiPlan;
      G.call = `Glacier: ${plan.call}`;
      deliver(1, plan.angle, plan.power, plan.spin);
    }
  }
  if (G.state === 'slide') {
    const s = G.delivered;
    G.sweeping = s && s.team === 0 ? sweepInputHeld() : aiWantsSweep(G);
    const events = stepStones(G.stones, dt, s, G.sweeping);
    for (const ev of events) {
      if (ev.type === 'hit') {
        sfx.clack(ev.impact);
        if (ev.impact > 190) say('Big takeout — granite flies!');
        for (let i = 0; i < 7; i++) {
          G.sparkles.push({
            x: (ev.a.x + ev.b.x) / 2, y: (ev.a.y + ev.b.y) / 2,
            vx: (rng() - 0.5) * 130, vy: (rng() - 0.5) * 130, life: 0.7,
          });
        }
      }
      if (ev.type === 'out') say(`${TEAMS[ev.stone.team].name} stone through the house and out.`);
    }
    if (s && !s.removed && speedOf(s) > 25) {
      const dir = Math.atan2(s.vy, s.vx);
      G.trail.push({
        x: s.x + Math.cos(dir) * 34, y: s.y + Math.sin(dir) * 34,
        dir, life: G.sweeping ? 1 : 0.45,
      });
      if (G.trail.length > 90) G.trail.shift();
      if (G.sweeping) {
        sweepTick -= dt;
        if (sweepTick <= 0) { sfx.sweepSound(); sweepTick = 0.16; }
        for (let i = 0; i < 2; i++) {
          G.sparkles.push({
            x: s.x + Math.cos(dir) * 46 + (rng() - 0.5) * 36,
            y: s.y + Math.sin(dir) * 46 + (rng() - 0.5) * 36,
            vx: -s.vx * 0.12, vy: (rng() - 0.5) * 60, life: 0.55,
          });
        }
      }
    }
    sfx.setRumble(s && !s.removed ? speedOf(s) / 900 : 0);
    if (!anyMoving(G.stones)) {
      sfx.setRumble(0);
      G.sweeping = false;
      settleShot();
    }
  } else {
    sfx.setRumble(0);
  }
  if (G.state === 'endScore') {
    G.timer -= dt;
    if (G.timer <= 0) afterEnd();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.paused && !G.frozen) update(dt, now / 1000);
  drawScene(g, G, now / 1000);
  requestAnimationFrame(frame);
}

// ---- screenshot staging: real states, frozen mid-action ----------------
function place(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle || 0;
  G.stones.push(s);
  return s;
}
function stageShot(n) {
  G.frozen = true;
  G.difficulty = 1;
  if (n === 1) {
    // Cover: end 3, hammer stone sliding in under the brush.
    G.end = 3; G.hammer = 0; G.totals = [4, 3];
    G.endScores = [[2, 0], [0, 2], null, null];
    G.endScores[0] = [2, 1]; G.endScores[1] = [2, 2];
    G.shot = 13;
    place(1, 806, 338, 0.6); place(0, 764, 392, -0.4);
    place(1, 842, 402, 1.1); place(0, 724, 322, 0.2);
    place(1, 688, 372, -0.8); place(0, 874, 318, 0.9);
    place(1, 756, 300, 0.1);
    const s = place(0, 548, 352, -0.5);
    s.vx = 235; s.vy = 14; s.spin = -1; s.delivered = true; s.moving = true;
    G.delivered = s; G.state = 'slide'; G.sweeping = true; G.power = 0.5;
    G.call = 'Your stone 7 of 8'; G.subCall = 'Sweeping it onto the button';
    G.log = ['Glacier sitting shot, barely.', 'Draw around the guard…', 'SWEEP! Hard! Hard!'];
    for (let i = 0; i < 26; i++) {
      G.trail.push({ x: 548 + 30 - i * 15, y: 354 - i * 0.8, dir: 0.05, life: 1 - i / 30 });
    }
  } else if (n === 2) {
    // Aiming: dotted preview curling around a guard, power charging.
    G.end = 2; G.hammer = 1; G.totals = [2, 1];
    G.endScores = [[2, 1], null, null, null];
    G.shot = 6;
    place(1, 700, 384, 0.4); place(1, 812, 330, -0.7);
    place(0, 848, 398, 0.9); place(0, 668, 440, 0.2);
    place(0, SHEET.releaseX, SHEET.cy, -0.4);
    G.stones.pop();
    G.state = 'charge'; G.aimAngle = -0.045; G.spin = 1; G.power = 0.52;
    G.call = 'Your stone 4 of 8'; G.subCall = 'Freezing onto the Glacier shot stone';
    G.log = ['Glacier guard is up.', 'Out-turn freeze, draw weight…'];
  } else if (n === 3) {
    // Takeout moment at the edge of the house.
    G.end = 4; G.hammer = 0; G.totals = [5, 5];
    G.endScores = [[2, 1], [1, 2], [2, 2], null];
    G.shot = 14;
    place(1, 822, 366, 1.2); place(0, 768, 318, -0.3);
    place(1, 872, 330, 0.5); place(0, 730, 414, 0.8);
    place(1, 700, 300, -0.9);
    const s = place(0, 750, 360, 0.3);
    s.vx = 310; s.vy = 8; s.spin = 1; s.delivered = true; s.moving = true;
    const victim = G.stones[0];
    victim.vx = 260; victim.vy = 42;
    G.delivered = s; G.state = 'slide'; G.sweeping = false; G.power = 0.84;
    G.call = 'Your stone 8 of 8'; G.subCall = 'Hammer takeout — granite flies';
    G.log = ['Glacier shot stone on the button.', 'Takeout weight… CRACK!'];
    for (let i = 0; i < 18; i++) {
      G.trail.push({ x: 750 + 30 - i * 17, y: 360 - i * 0.4, dir: 0.02, life: 0.8 - i / 26 });
    }
    for (let i = 0; i < 16; i++) {
      G.sparkles.push({ x: 804 + (rng() - 0.5) * 60, y: 363 + (rng() - 0.5) * 60, vx: 0, vy: 0, life: 0.9 });
    }
  } else {
    // Scoring the final end: counting stones ringed in gold.
    G.end = 4; G.hammer = 0; G.totals = [7, 5];
    G.endScores = [[2, 1], [1, 2], [2, 2], [2, 0]];
    G.shot = 16;
    const a = place(0, 798, 356, 0.4);
    const b = place(0, 762, 398, -0.6);
    place(1, 846, 330, 0.9); place(1, 724, 330, 0.1);
    place(0, 884, 404, 1.3); place(1, 688, 392, -0.2);
    G.counting = [a, b];
    G.state = 'endScore';
    G.call = 'End 4 scored'; G.subCall = 'Two red stones count';
    G.log = ['Measuring… red is shot.', 'And second shot too!', 'You take 2 and the trophy.'];
    banner('YOU SCORE 2 — TROPHY!', 'Final: YOU 7 — 5 GLACIER');
    G.bannerAge = 1;
  }
}

if (shotMode) stageShot(Number(shotMode));
window.__pebblelight = G; // for play-testing tools
requestAnimationFrame(frame);
