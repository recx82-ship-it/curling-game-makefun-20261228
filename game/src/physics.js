// Pebblelight physics: sheet geometry, stone motion with pebble friction
// and curl, elastic stone-on-stone collisions, hog/back-line removal and
// end scoring. Pure functions over plain stone objects; no DOM here.

export const SHEET = {
  x0: 34, x1: 946, y0: 104, y1: 624,
  cy: 364,
  houseX: 792, houseY: 364, houseR: 118,
  hackX: 118, releaseX: 152,
  hogX: 618, backX: 922,
  stoneR: 17,
};

export const TEAMS = [
  { id: 0, name: 'YOU', club: 'Ember', main: '#e23b2e', dark: '#8f1d14', light: '#ff8a70' },
  { id: 1, name: 'GLACIER', club: 'Glacier', main: '#1299b5', dark: '#075d70', light: '#7fe3f2' },
];

export const FRICTION = 135;        // px/s^2 of pebble drag on a plain stone
export const SWEPT_FRICTION = 110;  // sweeping polishes the pebble: less drag
export const CURL_ACCEL = 7.5;      // sideways pull from the stone's rotation
export const RESTITUTION = 0.92;    // granite on granite is nearly elastic

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, r: SHEET.stoneR,
    angle: 0, spin: 0, moving: false, removed: false,
    delivered: false, touched: false, id: Math.random().toString(36).slice(2, 8),
  };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

export function powerToSpeed(power) { return 270 + 320 * power; }
export function speedToPower(speed) { return (speed - 270) / 320; }

// Speed that stops a plain (unswept) stone after travelling `dist` px.
export function drawSpeed(dist) { return Math.sqrt(2 * FRICTION * Math.max(0, dist)); }

// Advance every live stone by dt seconds. `sweeping` polishes the ice in
// front of the delivered stone: less friction and a straighter line.
// Returns collision events [{a, b, impact}] for sound and commentary.
export function stepStones(stones, dt, delivered, sweeping) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.removed) continue;
      const sp = speedOf(s);
      if (sp <= 0) { s.moving = false; continue; }
      const swept = sweeping && s === delivered;
      const drag = swept ? SWEPT_FRICTION : FRICTION;
      // Curl grows as the stone slows, like a real turning stone.
      if (s.delivered && sp > 30) {
        const curl = s.spin * CURL_ACCEL * (1.25 - Math.min(1, sp / 620)) * (swept ? 0.3 : 1);
        const px = -s.vy / sp, py = s.vx / sp;
        s.vx += px * curl * h;
        s.vy += py * curl * h;
      }
      const ns = Math.max(0, sp - drag * h);
      if (ns === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
      else {
        s.vx *= ns / sp; s.vy *= ns / sp;
        s.x += s.vx * h; s.y += s.vy * h;
        s.angle += s.spin * h * 0.9;
        s.moving = true;
      }
      // Side boards: a soft bounce keeps play on the sheet.
      if (s.y < SHEET.y0 + s.r) { s.y = SHEET.y0 + s.r; s.vy = Math.abs(s.vy) * 0.55; }
      if (s.y > SHEET.y1 - s.r) { s.y = SHEET.y1 - s.r; s.vy = -Math.abs(s.vy) * 0.55; }
      // Fully past the back line, or off the delivery end: out of play.
      if (s.x - s.r > SHEET.backX || s.x + s.r < SHEET.x0) {
        s.removed = true; s.vx = 0; s.vy = 0; s.moving = false;
        events.push({ type: 'out', stone: s });
      }
    }
    // Pairwise elastic collisions between equal-mass stones.
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (a.removed) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (b.removed) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy, min = a.r + b.r;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const impulse = rel * (1 + RESTITUTION) / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = b.moving = true;
        a.touched = b.touched = true;
        b.delivered = b.delivered || false;
        events.push({ type: 'hit', a, b, impact: rel });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && speedOf(s) > 2);
}

// A delivered stone that stops short of the hog line without touching
// anything is hogged and comes off the sheet.
export function hogged(stone) {
  return stone && !stone.removed && !stone.touched &&
    stone.x + stone.r < SHEET.hogX;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

export function inHouse(s) {
  return !s.removed && distToButton(s) <= SHEET.houseR + s.r;
}

// Score an end: the team with the stone closest to the button counts one
// for every stone nearer than the other team's best. Returns the scoring
// team (-1 for a blank end), the points and the counting stones.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery for the aim preview: dotted path points until the
// stone would stop, leave play, or first touch another stone.
export function previewPath(angle, power, spin, stones) {
  const ghost = makeStone(0, SHEET.releaseX, SHEET.cy);
  const v = powerToSpeed(power);
  ghost.vx = Math.cos(angle) * v;
  ghost.vy = Math.sin(angle) * v;
  ghost.spin = spin;
  ghost.delivered = true;
  const pts = [];
  const others = stones.filter((s) => !s.removed);
  for (let i = 0; i < 260; i++) {
    stepStones([ghost], 1 / 60, ghost, false);
    if (i % 7 === 0) pts.push({ x: ghost.x, y: ghost.y });
    if (ghost.removed || speedOf(ghost) <= 2) break;
    const hit = others.find((s) => Math.hypot(s.x - ghost.x, s.y - ghost.y) < s.r + ghost.r + 2);
    if (hit) { pts.push({ x: ghost.x, y: ghost.y, hit: true }); break; }
  }
  pts.push({ x: ghost.x, y: ghost.y, end: true });
  return pts;
}
