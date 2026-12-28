// The Glacier skip: reads the house, then calls a draw, a guard, a freeze
// or a takeout, and delivers it with human-sized error. Difficulty scales
// the error, never the physics — the same ice for both teams.

import { SHEET, drawSpeed, speedToPower, distToButton, inHouse } from './physics.js';

export const DIFFICULTIES = [
  { name: 'CLUB NIGHT', error: 0.055, powerError: 0.045 },
  { name: 'LEAGUE', error: 0.03, powerError: 0.026 },
  { name: 'CHAMPIONSHIP', error: 0.014, powerError: 0.013 },
];

function gauss(rng) {
  let u = 0, v = 0;
  while (!u) u = rng();
  while (!v) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Plan Glacier's shot. G carries stones, shot index, scores and hammer.
// Returns {angle, power, spin, call} ready for the shared delivery code.
export function planAiShot(G, rng) {
  const diff = DIFFICULTIES[G.difficulty];
  const mine = G.stones.filter((s) => !s.removed && s.team === 1);
  const theirs = G.stones.filter((s) => !s.removed && s.team === 0);
  const houseTheirs = theirs.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const houseMine = mine.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const stonesLeft = 16 - G.shot; // including this one
  const lastStone = stonesLeft === 1;
  let targetX = SHEET.houseX, targetY = SHEET.houseY;
  let extraSpeed = 0, call = 'Draw to the button';

  if (houseTheirs.length && (!houseMine.length || distToButton(houseTheirs[0]) < distToButton(houseMine[0]))) {
    // Behind in the house: remove their shot stone, harder late in the end.
    const victim = houseTheirs[0];
    targetX = victim.x; targetY = victim.y;
    extraSpeed = lastStone ? 150 : 105 + rng() * 45;
    call = lastStone ? 'Takeout for the end' : 'Takeout on shot stone';
  } else if (houseMine.length && stonesLeft > 4 && rng() < 0.55) {
    // Sitting shot: hide it behind a centre guard.
    targetX = SHEET.hogX + 86;
    targetY = SHEET.cy + (houseMine[0].y - SHEET.cy) * 0.55;
    call = 'Centre guard';
  } else if (houseMine.length && houseTheirs.length) {
    // Freeze onto their stone to steal the count.
    const victim = houseTheirs[0];
    targetX = victim.x - SHEET.stoneR * 2 - 4;
    targetY = victim.y;
    call = 'Freeze to their stone';
  } else {
    // Open draw, tucked a touch off-centre so it is harder to remove.
    targetX = SHEET.houseX - 12 + rng() * 30;
    targetY = SHEET.houseY + (rng() - 0.5) * 64;
    call = mine.length ? 'Draw around the guard' : 'Draw to the button';
  }

  const spin = targetY >= SHEET.cy ? -1 : 1; // curl back toward the middle
  const dist = Math.hypot(targetX - SHEET.releaseX, targetY - SHEET.cy);
  const speed = drawSpeed(dist) + extraSpeed;
  // Aim off by the curl the stone will pick up on the way down.
  const curlDrift = 26 * Math.min(1, dist / 640);
  const aimY = targetY - spin * curlDrift;
  let angle = Math.atan2(aimY - SHEET.cy, targetX - SHEET.releaseX);
  angle += gauss(rng) * diff.error * 0.32;
  let power = speedToPower(speed) + gauss(rng) * diff.powerError;
  power = Math.max(0.08, Math.min(0.98, power));
  return { angle, power, spin, call };
}

// Should Glacier's sweepers work? Yes when the stone is light for its call.
export function aiWantsSweep(G) {
  const s = G.delivered;
  if (!s || s.removed) return false;
  const sp = Math.hypot(s.vx, s.vy);
  const reach = s.x + (sp * sp) / (2 * 135);
  return reach < SHEET.houseX - 30 && sp > 60;
}
