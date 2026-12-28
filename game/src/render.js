// Pebblelight rendering: the whole club drawn in code on one canvas —
// pebbled ice, painted house, granite stones with handles, brush and its
// polished trail, scoreboard, aim preview and power meter. No images.

import { SHEET, TEAMS, distToButton, previewPath } from './physics.js';
import { DIFFICULTIES } from './ai.js';

export const W = 1280, H = 720;
const SIDE_X = 962;

let icePattern = null;
function makeIcePattern() {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const g = c.getContext('2d');
  g.fillStyle = '#dceef7';
  g.fillRect(0, 0, 180, 180);
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 180, y = rnd() * 180, r = 0.6 + rnd() * 1.7;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,190,215,0.35)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function text(g, str, x, y, size, color, align = 'left', weight = 700) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

export function drawScene(g, G, t) {
  if (!icePattern) icePattern = makeIcePattern();
  drawArena(g, t);
  drawSheet(g, G);
  drawTrail(g, G);
  if (G.state === 'aim' || G.state === 'charge') {
    drawAimPreview(g, G, t);
    drawStone(g, { team: 0, x: SHEET.releaseX, y: SHEET.cy, r: SHEET.stoneR, angle: G.spin * 0.4 }, null);
  }
  for (const s of G.stones) if (!s.removed) drawStone(g, s, G);
  if (G.state === 'slide') drawBrush(g, G, t);
  drawCountingRings(g, G, t);
  drawTopBar(g, G);
  drawSidebar(g, G, t);
  drawBottomBar(g, G);
  if (G.banner) drawBanner(g, G, t);
  if (G.state === 'title') drawTitle(g, G, t);
  if (G.paused) drawPaused(g);
  if (G.showHelp) drawHelp(g);
}

function drawArena(g, t) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d2138');
  grad.addColorStop(0.55, '#102a45');
  grad.addColorStop(1, '#081728');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Crowd sparkle in the dark stands above and below the sheet.
  let seed = 987654;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 950;
    const y = rnd() < 0.5 ? 66 + rnd() * 30 : 632 + rnd() * 34;
    g.fillStyle = `rgba(${170 + rnd() * 70},${200 + rnd() * 40},255,${0.12 + rnd() * 0.3})`;
    g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill();
  }
  // Floodlight glow over the house.
  const glow = g.createRadialGradient(SHEET.houseX, SHEET.cy, 40, SHEET.houseX, SHEET.cy, 430);
  glow.addColorStop(0, 'rgba(190,225,255,0.20)');
  glow.addColorStop(1, 'rgba(190,225,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
}

function drawSheet(g, G) {
  const { x0, x1, y0, y1, cy } = SHEET;
  // Boards around the ice with club lettering.
  g.fillStyle = '#5a3d22';
  rr(g, x0 - 14, y0 - 14, x1 - x0 + 28, y1 - y0 + 28, 16); g.fill();
  g.fillStyle = '#7a552f';
  rr(g, x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18, 12); g.fill();
  text(g, 'BUTTONWOOD CURLING CLUB', x0 + 6, y0 - 7, 11, 'rgba(255,235,200,0.85)');
  text(g, 'PEBBLELIGHT · EST. 1962', x1 - 6, y1 + 8, 11, 'rgba(255,235,200,0.85)', 'right');
  // Ice.
  g.save();
  rr(g, x0, y0, x1 - x0, y1 - y0, 8); g.clip();
  const ice = g.createLinearGradient(x0, y0, x1, y1);
  ice.addColorStop(0, '#eef7fc');
  ice.addColorStop(0.5, '#d9edf8');
  ice.addColorStop(1, '#cfe7f5');
  g.fillStyle = ice;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.globalAlpha = 0.85;
  g.fillStyle = g.createPattern(icePattern, 'repeat');
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.globalAlpha = 1;
  // Lane shading either side of the centre line.
  g.fillStyle = 'rgba(120,175,215,0.10)';
  g.fillRect(x0, y0, x1 - x0, (y1 - y0) / 2);
  // Faint club crest painted under the ice at the delivery end.
  g.save();
  g.globalAlpha = 0.16;
  g.strokeStyle = '#2b6cb0';
  g.lineWidth = 5;
  g.beginPath(); g.arc(330, cy, 86, 0, 7); g.stroke();
  g.strokeStyle = '#d53a2c';
  g.beginPath(); g.arc(330, cy, 58, 0, 7); g.stroke();
  text(g, 'PEBBLELIGHT', 330, cy - 8, 21, '#1d4e79', 'center', 900);
  text(g, 'CURLING CLUB', 330, cy + 20, 15, '#1d4e79', 'center', 800);
  g.restore();
  drawHouse(g);
  // Sheet lines: centre, tee, hog and back lines.
  g.strokeStyle = 'rgba(40,90,140,0.55)';
  g.lineWidth = 2;
  line(g, x0, cy, x1, cy);
  line(g, SHEET.houseX, y0, SHEET.houseX, y1);
  g.strokeStyle = '#c33';
  g.lineWidth = 5;
  line(g, SHEET.hogX, y0, SHEET.hogX, y1);
  g.strokeStyle = 'rgba(40,90,140,0.8)';
  g.lineWidth = 3;
  line(g, SHEET.backX, y0, SHEET.backX, y1);
  text(g, 'HOG LINE', SHEET.hogX - 6, y0 + 16, 11, '#a33', 'right');
  text(g, 'BACK LINE', SHEET.backX - 6, y0 + 16, 10, '#356', 'right');
  // The hack at the delivery end.
  g.fillStyle = '#33475e';
  rr(g, SHEET.hackX - 26, cy - 30, 14, 60, 5); g.fill();
  g.fillStyle = '#f2f7fb';
  rr(g, SHEET.hackX - 23, cy - 26, 8, 52, 4); g.fill();
  text(g, 'HACK', SHEET.hackX - 19, cy + 48, 10, '#456', 'center');
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  rr(g, x0, y0, x1 - x0, y1 - y0, 8); g.stroke();
}

function line(g, x1, y1, x2, y2) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}

function drawHouse(g) {
  const { houseX: hx, houseY: hy, houseR: R } = SHEET;
  const rings = [
    [R, '#2b6cb0'], [R * 0.67, '#f4fafd'], [R * 0.34, '#d53a2c'], [R * 0.13, '#f4fafd'],
  ];
  for (const [r, color] of rings) {
    g.fillStyle = color;
    g.beginPath(); g.arc(hx, hy, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(30,70,110,0.35)';
    g.lineWidth = 1.5; g.stroke();
  }
  g.fillStyle = '#d53a2c';
  g.beginPath(); g.arc(hx, hy, 4, 0, 7); g.fill();
  text(g, 'THE HOUSE', hx, hy + R + 18, 11, 'rgba(40,90,140,0.75)', 'center');
}

function drawTrail(g, G) {
  // Polished brush trail: a glossy streak that fades behind the stone.
  for (const p of G.trail) {
    const a = Math.max(0, p.life) * 0.5;
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.ellipse(p.x, p.y, 26, 13, p.dir, 0, 7);
    g.fill();
  }
  for (const p of G.sparkles) {
    g.fillStyle = `rgba(255,255,255,${Math.max(0, p.life)})`;
    g.beginPath(); g.arc(p.x, p.y, 2, 0, 7); g.fill();
  }
}

function drawAimPreview(g, G, t) {
  const power = G.state === 'charge' ? G.power : Math.max(G.power, 0.46);
  const pts = previewPath(G.aimAngle, power, G.spin, G.stones);
  pts.forEach((p, i) => {
    if (p.end) {
      g.strokeStyle = '#e23b2e';
      g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, SHEET.stoneR, 0, 7); g.stroke();
      g.beginPath(); g.arc(p.x, p.y, 3, 0, 7);
      g.fillStyle = '#e23b2e'; g.fill();
    } else {
      const pulse = 3.4 + Math.sin(t * 6 - i * 0.7) * 0.9;
      g.fillStyle = p.hit ? '#e23b2e' : 'rgba(20,80,140,0.75)';
      g.beginPath(); g.arc(p.x, p.y, p.hit ? 6 : pulse, 0, 7); g.fill();
    }
  });
  // Broom target where the skip wants it: the house centre.
  g.strokeStyle = 'rgba(226,59,46,0.8)';
  g.lineWidth = 2.5;
  const bx = SHEET.houseX, by = SHEET.houseY;
  line(g, bx - 12, by, bx + 12, by);
  line(g, bx, by - 12, bx, by + 12);
}

export function drawStone(g, s, G) {
  const team = TEAMS[s.team];
  // Soft shadow and ice reflection.
  g.fillStyle = 'rgba(30,60,90,0.28)';
  g.beginPath(); g.ellipse(s.x + 3, s.y + 6, s.r, s.r * 0.82, 0, 0, 7); g.fill();
  // Granite body.
  const grad = g.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, s.r + 2);
  grad.addColorStop(0, '#f4f7f9');
  grad.addColorStop(0.55, '#c3ccd2');
  grad.addColorStop(1, '#77828b');
  g.fillStyle = grad;
  g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(50,65,78,0.65)';
  g.lineWidth = 1.6; g.stroke();
  // Running band speckle.
  g.strokeStyle = 'rgba(90,105,118,0.5)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(s.x, s.y, s.r - 3.5, 0, 7); g.stroke();
  // Coloured handle: a raised bar across the top, turning with the stone.
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  g.fillStyle = team.dark;
  rr(g, -11, -5.5, 22, 11, 5.5); g.fill();
  const hg = g.createLinearGradient(0, -6, 0, 6);
  hg.addColorStop(0, team.light);
  hg.addColorStop(0.5, team.main);
  hg.addColorStop(1, team.dark);
  g.fillStyle = hg;
  rr(g, -11, -6.5, 22, 10, 5); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill();
  g.restore();
  if (G && G.delivered === s && G.state === 'slide') {
    g.strokeStyle = 'rgba(255,210,80,0.9)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(s.x, s.y, s.r + 5, 0, 7); g.stroke();
  }
}

function drawBrush(g, G, t) {
  const s = G.delivered;
  if (!s || s.removed) return;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp < 8) return;
  const ux = s.vx / sp, uy = s.vy / sp;
  const sweeping = G.sweeping;
  const wiggle = sweeping ? Math.sin(t * 34) * 15 : Math.sin(t * 3) * 4;
  const bx = s.x + ux * 46 - uy * wiggle;
  const by = s.y + uy * 46 + ux * wiggle;
  // Handle reaching back toward the sweepers.
  g.strokeStyle = '#8a5a2b';
  g.lineWidth = 5;
  g.lineCap = 'round';
  line(g, bx, by, bx - ux * 58 - uy * 22, by - uy * 58 + ux * 22);
  // Brush head with bristles, pressed down hard while sweeping.
  g.save();
  g.translate(bx, by);
  g.rotate(Math.atan2(uy, ux) + Math.PI / 2);
  g.fillStyle = sweeping ? '#ffd24d' : '#d9b23c';
  rr(g, -24, -7, 48, 14, 6); g.fill();
  g.strokeStyle = 'rgba(120,85,10,0.8)';
  g.lineWidth = 2;
  for (let i = -20; i <= 20; i += 5) line(g, i, 6, i + (sweeping ? 3 : 0), 13);
  g.restore();
  if (sweeping) {
    text(g, 'SWEEP!', bx, by - 34, 19, '#b8860b', 'center', 900);
  }
}

function drawCountingRings(g, G, t) {
  if (!G.counting || !G.counting.length) return;
  G.counting.forEach((s, i) => {
    const pulse = 1 + Math.sin(t * 5 + i) * 0.06;
    g.strokeStyle = '#f5b301';
    g.lineWidth = 4;
    g.beginPath(); g.arc(s.x, s.y, (s.r + 7) * pulse, 0, 7); g.stroke();
    g.fillStyle = '#f5b301';
    g.beginPath(); g.arc(s.x + s.r, s.y - s.r, 11, 0, 7); g.fill();
    text(g, String(i + 1), s.x + s.r, s.y - s.r + 1, 14, '#3a2a00', 'center', 900);
  });
  // Measuring line from the button to the shot stone.
  const shot = G.counting[0];
  g.strokeStyle = 'rgba(245,179,1,0.85)';
  g.lineWidth = 2;
  g.setLineDash([6, 5]);
  line(g, SHEET.houseX, SHEET.houseY, shot.x, shot.y);
  g.setLineDash([]);
}

function drawTopBar(g, G) {
  g.fillStyle = 'rgba(6,18,32,0.92)';
  g.fillRect(0, 0, W, 58);
  g.fillStyle = '#f5b301';
  g.fillRect(0, 58, W, 3);
  text(g, 'PEBBLELIGHT CURLING CLUB', 22, 30, 21, '#ffffff', 'left', 900);
  const hammerTeam = TEAMS[G.hammer];
  text(g, `END ${G.end} OF ${G.totalEnds}`, 430, 30, 20, '#bfe3f7', 'center', 900);
  text(g, `HAMMER: ${hammerTeam.name}`, 620, 30, 20, hammerTeam.light, 'center', 900);
  text(g, `${TEAMS[0].name}  ${G.totals[0]} — ${G.totals[1]}  ${TEAMS[1].name}`,
    880, 30, 24, '#ffffff', 'center', 900);
  text(g, DIFFICULTIES[G.difficulty].name, 1256, 30, 15, '#8fb8d4', 'right', 800);
}

function drawSidebar(g, G, t) {
  const x = SIDE_X, w = W - SIDE_X - 16;
  g.fillStyle = 'rgba(8,24,42,0.94)';
  rr(g, x, 74, w, 552, 14); g.fill();
  g.strokeStyle = 'rgba(140,195,235,0.35)';
  g.lineWidth = 1.5; g.stroke();
  let y = 104;
  text(g, 'SCOREBOARD', x + w / 2, y, 17, '#f5b301', 'center', 900);
  y += 30;
  // End-by-end table.
  const colW = (w - 138) / G.totalEnds;
  for (let e = 0; e < G.totalEnds; e++) {
    text(g, String(e + 1), x + 94 + colW * e + colW / 2, y, 14, '#8fb8d4', 'center', 800);
  }
  text(g, 'TOT', x + w - 24, y, 13, '#8fb8d4', 'center', 800);
  for (let team = 0; team < 2; team++) {
    y += 30;
    if (G.hammer === team) {
      g.fillStyle = 'rgba(245,179,1,0.18)';
      rr(g, x + 8, y - 14, w - 16, 28, 7); g.fill();
    }
    g.fillStyle = TEAMS[team].main;
    g.beginPath(); g.arc(x + 24, y, 9, 0, 7); g.fill();
    text(g, TEAMS[team].name, x + 40, y, 14, '#ffffff', 'left', 900);
    if (G.hammer === team) text(g, 'HAMMER', x + 40, y + 0, 1, 'rgba(0,0,0,0)');
    for (let e = 0; e < G.totalEnds; e++) {
      const v = G.endScores[e] ? G.endScores[e][team] : null;
      text(g, v === null ? '·' : String(v), x + 94 + colW * e + colW / 2, y, 16,
        e + 1 === G.end ? '#ffd24d' : '#dceef7', 'center', 900);
    }
    text(g, String(G.totals[team]), x + w - 26, y, 18, '#ffffff', 'center', 900);
  }
  y += 26;
  text(g, G.hammer === 0 ? 'You hold the hammer — last stone' : 'Glacier holds the hammer',
    x + w / 2, y, 13, '#ffd24d', 'center', 800);
  // Stones remaining this end.
  y += 34;
  text(g, 'STONES LEFT THIS END', x + w / 2, y, 12, '#8fb8d4', 'center', 800);
  for (let team = 0; team < 2; team++) {
    y += 24;
    const thrown = G.stones.filter((s) => s.team === team).length +
      (G.delivered && G.delivered.team === team && !G.stones.includes(G.delivered) ? 1 : 0);
    text(g, TEAMS[team].name, x + 16, y, 12, '#dceef7', 'left', 800);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i < 8 - thrown ? TEAMS[team].main : 'rgba(255,255,255,0.14)';
      g.beginPath(); g.arc(x + 96 + i * 22, y, 8, 0, 7); g.fill();
      if (i < 8 - thrown) {
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.beginPath(); g.arc(x + 96 + i * 22, y, 2.4, 0, 7); g.fill();
      }
    }
  }
  // Shot call and commentary.
  y += 40;
  g.fillStyle = 'rgba(255,255,255,0.07)';
  rr(g, x + 12, y - 16, w - 24, 64, 10); g.fill();
  text(g, G.call || '—', x + w / 2, y + 2, 17, '#ffffff', 'center', 900);
  text(g, G.subCall || '', x + w / 2, y + 26, 12.5, '#a9cde6', 'center', 600);
  y += 78;
  text(g, 'FROM THE SKIP', x + 16, y, 12, '#8fb8d4', 'left', 800);
  G.log.slice(-4).forEach((entry, i) => {
    text(g, entry, x + 16, y + 22 + i * 20, 13, i === G.log.slice(-4).length - 1 ? '#ffffff' : '#9db9cf', 'left', 600);
  });
  // Power and curl meters.
  const my = 512;
  text(g, 'POWER', x + 16, my, 13, '#8fb8d4', 'left', 900);
  const pw = w - 32;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  rr(g, x + 16, my + 14, pw, 20, 9); g.fill();
  const shown = G.state === 'charge' || G.state === 'slide' ? G.power : Math.max(G.power, 0.46);
  const pgrad = g.createLinearGradient(x + 16, 0, x + 16 + pw, 0);
  pgrad.addColorStop(0, '#37b6d9');
  pgrad.addColorStop(0.55, '#f5b301');
  pgrad.addColorStop(1, '#e23b2e');
  g.fillStyle = pgrad;
  if (shown > 0.01) { rr(g, x + 16, my + 14, pw * shown, 20, 9); g.fill(); }
  // Draw-weight marker: the power that stops on the button.
  g.fillStyle = '#ffffff';
  g.fillRect(x + 16 + pw * 0.456 - 1.5, my + 10, 3, 28);
  text(g, 'DRAW', x + 16 + pw * 0.456, my + 46, 10, '#dceef7', 'center', 800);
  text(g, 'GUARD', x + 16 + pw * 0.2, my + 46, 10, '#8fb8d4', 'center', 700);
  text(g, 'TAKEOUT', x + 16 + pw * 0.82, my + 46, 10, '#8fb8d4', 'center', 700);
  text(g, G.spin < 0 ? 'CURL: IN-TURN  (Q / E)' : 'CURL: OUT-TURN  (Q / E)',
    x + w / 2, my + 72, 13.5, '#ffd24d', 'center', 900);
  // Closest stone readout.
  const live = G.stones.filter((s) => !s.removed && distToButton(s) <= SHEET.houseR + s.r)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (live.length) {
    text(g, `Shot stone: ${TEAMS[live[0].team].name}`, x + w / 2, my + 96, 13,
      TEAMS[live[0].team].light, 'center', 800);
  }
}

function drawBottomBar(g, G) {
  g.fillStyle = 'rgba(6,18,32,0.92)';
  g.fillRect(0, 676, W, 44);
  let hint = 'Mouse aims · hold SPACE / mouse to charge · release to deliver · Q/E curl';
  if (G.state === 'slide') hint = 'HOLD SPACE / mouse / S to SWEEP — polishing the ice carries the stone farther and straighter';
  if (G.state === 'aiAim') hint = 'Glacier skip is reading the house…';
  if (G.state === 'endScore') hint = 'End scored — next end coming up';
  if (G.state === 'matchEnd') hint = 'Press R for a rematch';
  text(g, hint, 22, 698, 15.5, '#dceef7', 'left', 700);
  text(g, 'P pause · M mute · H help · R restart', 1256, 698, 13, '#8fb8d4', 'right', 700);
}

function drawBanner(g, G, t) {
  const a = Math.min(1, G.bannerAge * 4);
  g.save();
  g.globalAlpha = a;
  g.fillStyle = 'rgba(6,18,32,0.88)';
  rr(g, 170, 132, 640, 108, 18); g.fill();
  g.strokeStyle = '#f5b301';
  g.lineWidth = 3; g.stroke();
  text(g, G.banner, 490, 172, 38, '#ffffff', 'center', 900);
  if (G.bannerSub) text(g, G.bannerSub, 490, 212, 18, '#ffd24d', 'center', 800);
  g.restore();
}

function drawTitle(g, G, t) {
  g.fillStyle = 'rgba(5,15,28,0.62)';
  g.fillRect(0, 61, 950, 615);
  text(g, 'PEBBLELIGHT', 490, 196, 76, '#ffffff', 'center', 900);
  text(g, 'CURLING CLUB', 490, 256, 44, '#ffd24d', 'center', 900);
  text(g, 'Four ends against the Glacier skip. Closest to the button scores —', 490, 316, 19, '#dceef7', 'center', 600);
  text(g, 'every stone nearer than theirs counts. Hammer throws last.', 490, 344, 19, '#dceef7', 'center', 600);
  const lines = [
    'MOUSE aims the delivery · Q / E choose the curl',
    'HOLD Space or mouse to charge power — release to deliver',
    'HOLD again while it slides to SWEEP it farther and straighter',
    'Draw, guard, freeze, takeout: mind the hog line!',
  ];
  lines.forEach((s, i) => text(g, s, 490, 396 + i * 30, 17, '#a9cde6', 'center', 700));
  const pulse = 0.75 + Math.sin(t * 4) * 0.25;
  g.save();
  g.globalAlpha = pulse;
  text(g, 'CLICK OR PRESS SPACE TO PLAY', 490, 548, 26, '#ffffff', 'center', 900);
  g.restore();
  text(g, `Difficulty: ${DIFFICULTIES[G.difficulty].name}  (press 1 / 2 / 3)`, 490, 592, 16, '#ffd24d', 'center', 800);
}

function drawPaused(g) {
  g.fillStyle = 'rgba(5,15,28,0.7)';
  g.fillRect(0, 61, W, 615);
  text(g, 'PAUSED', 640, 340, 54, '#ffffff', 'center', 900);
  text(g, 'Press P to resume', 640, 392, 20, '#a9cde6', 'center', 700);
}

function drawHelp(g) {
  g.fillStyle = 'rgba(5,15,28,0.88)';
  rr(g, 240, 120, 800, 480, 18); g.fill();
  g.strokeStyle = '#f5b301'; g.lineWidth = 2.5; g.stroke();
  text(g, 'HOW TO CURL AT PEBBLELIGHT', 640, 162, 28, '#ffffff', 'center', 900);
  const lines = [
    'Each end: 8 stones a side, thrown alternately. The hammer team throws last.',
    'Aim with the mouse (arrow keys nudge). Q / E set in-turn or out-turn curl.',
    'Hold Space or the mouse button: the power meter fills. Release to deliver.',
    'The white DRAW mark is button weight. Less for a guard, much more for a takeout.',
    'While your stone slides, hold Space / mouse / S to sweep: the brush polishes',
    'the pebble, so the stone runs farther and holds a straighter line.',
    'Stones curl sideways as they slow. A stone stopping short of the hog line',
    'without touching anything is removed. Past the back line is out too.',
    'Scoring: only the team closest to the button scores, one point per stone',
    'nearer than the other team\'s best. Blank end: hammer stays put.',
    'After 4 ends the higher total wins the club trophy. Tied? One extra end.',
    '',
    'P pause · M mute · R restart · 1/2/3 difficulty · H close help',
  ];
  lines.forEach((s, i) => text(g, s, 640, 208 + i * 28, 16.5, '#dceef7', 'center', 600));
}
