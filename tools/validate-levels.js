#!/usr/bin/env node
/* Headless solvability + sanity validator for the 100 campaign levels.
 * Usage:  node tools/validate-levels.js            (all levels)
 *         node tools/validate-levels.js 17 18      (selected levels)
 * It MIRRORS the in-game collision rules (index.html hit()). If you change a hit() rule or a kind's
 * geometry in the game, change it here too, then re-run. Exit code 1 on any failure.
 * A level passes when a greedy bot (taps only when the next 60px step is collision-free, exactly like the
 * engine's _safe()) reaches the finish line in Easy AND Standard mode for 3 start offsets x 3 seeds
 * and never waits longer than MAX_WAIT seconds for a single tap.                                      */
const C = require('../levels.js');
const W = 360, BR = 9.5, STEPPX = 60, MOVET = .21, TAU = Math.PI * 2, QT = Math.PI / 2, DT = 1 / 120;
const MAX_WAIT = 5, EXT = C.EXT;
const PAT = {r: [0, 1, 2, 3], rH: [0, 1, 2, 3, 0, 2], rO: [0, 1, 2, 3, 0, 1, 2, 3]};
const norm = a => ((a % TAU) + TAU) % TAU;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function build(lv, firstOffset, rnd) {
  const seq = C.parseSeq(lv.seq), n = seq.length, obs = [];
  let y = -firstOffset;
  seq.forEach((o, i) => {
    if (i > 0) y -= Math.max(lv.gap, C.minGap(seq[i - 1].k, o.k));
    const m = 1 + (lv.ramp - 1) * (n > 1 ? i / (n - 1) : 0);
    let a = o.a.slice();
    if (o.k === 's') { /* timing fixed */ }
    else if (o.k === 'p' || o.k === 'w' || o.k === 'o') a[0] *= m;
    else a = a.map(v => v * m);
    obs.push({i: i, k: o.k, y: y, dir: i % 2 ? 1 : -1, ph: rnd() * TAU, a: a});
  });
  return obs;
}
function ringHit(dy, R, rot, pat, col, e, r) {
  if (Math.abs(Math.abs(dy) - R) >= (e ? 7 : 9) + r) return false;
  const ang = norm(Math.atan2(dy, 0) - rot), N = pat.length, w = TAU / N;
  let best = 9;
  for (let j = 0; j < N; j++) if (pat[j] === col) {
    let d = Math.abs(((ang - (j + .5) * w) + 3 * Math.PI) % TAU - Math.PI);
    d = Math.max(0, d - w / 2); if (d < best) best = d;
  }
  return best > (e ? .45 : .28);
}
function hit(o, by, t, col, e) {
  const dy = by - o.y, r = BR * (e ? .65 : .78), s = o.dir;
  switch (o.k) {
    case 'r': case 'rH': case 'rO': return ringHit(dy, 118, o.ph + s * o.a[0] * t, PAT[o.k], col, e, r);
    case 'dR': return ringHit(dy, 120.3, o.ph + s * o.a[0] * t, PAT.r, col, e, r);
    case 'dS': {
      const R = 85.06, rot = o.ph + s * o.a[0] * t;
      if (Math.abs(dy) > R * 1.42 + 25 || Math.abs(dy) < (e ? 44 : 36)) return false;
      const hw = (e ? 6 : 8) + r; let danger = false, near = false;
      for (let k = 0; k < 4; k++) {
        const a1 = rot + k * QT, a2 = rot + (k + 1) * QT, x1 = R * Math.cos(a1), y1 = R * Math.sin(a1),
          x2 = R * Math.cos(a2), y2 = R * Math.sin(a2), dx = x2 - x1, dd = y2 - y1, l2 = dx * dx + dd * dd;
        const u = Math.max(0, Math.min(1, ((0 - x1) * dx + (dy - y1) * dd) / l2));
        const dist = Math.hypot(x1 + u * dx, dy - (y1 + u * dd));
        if (k === col) { if (dist < hw + (e ? 16 : 10)) near = true; } else if (dist < hw) danger = true;
      }
      return near ? false : danger;
    }
    case 'dT': case 'sT': {
      const R = (o.k === 'dT' ? 151.99 : 150.38), inR = (o.k === 'dT' ? 76.0 : 75.19), rot = o.ph + s * o.a[0] * t;
      if (Math.abs(dy) > R + 25 || Math.abs(dy) < (e ? 38 : 30)) return false;
      const hw = (e ? 6 : 8) + r; let danger = false, near = false;
      const cosA = Math.cos(rot), sinA = Math.sin(rot);
      const v0 = { x: -R * sinA, y: -R * cosA };
      const v1 = { x: (R * 0.866) * cosA - inR * sinA, y: (R * 0.866) * sinA + inR * cosA };
      const v2 = { x: (-R * 0.866) * cosA - inR * sinA, y: (-R * 0.866) * sinA + inR * cosA };
      const verts = [v0, v1, v2];
      for (let k = 0; k < 3; k++) {
        const p1 = verts[k], p2 = verts[(k + 1) % 3];
        const dx = p2.x - p1.x, dd = p2.y - p1.y, l2 = dx * dx + dd * dd;
        const u = Math.max(0, Math.min(1, ((0 - p1.x) * dx + (dy - p1.y) * dd) / l2));
        const dist = Math.hypot(p1.x + u * dx, dy - (p1.y + u * dd));
        if (k === 0) { if (dist < hw + (e ? 16 : 10)) near = true; } else if (dist < hw) danger = true;
      }
      return near ? false : danger;
    }
    case 'sH': {
      const R = 119.11, rot = o.ph + s * o.a[0] * t;
      if (Math.abs(dy) > R + 25 || Math.abs(dy) < (e ? 52 : 46)) return false;
      const hw = (e ? 6 : 8) + r; let danger = false, near = false;
      const hexCols = [1, 2, 0, 3, 1, 3];
      const verts = [];
      for (let k = 0; k < 6; k++) {
        const a = rot - Math.PI * 2 / 3 + k * (Math.PI / 3);
        verts.push({ x: R * Math.cos(a), y: R * Math.sin(a) });
      }
      for (let k = 0; k < 6; k++) {
        const p1 = verts[k], p2 = verts[(k + 1) % 6];
        const dx = p2.x - p1.x, dd = p2.y - p1.y, l2 = dx * dx + dd * dd;
        const u = Math.max(0, Math.min(1, ((0 - p1.x) * dx + (dy - p1.y) * dd) / l2));
        const dist = Math.hypot(p1.x + u * dx, dy - (p1.y + u * dd));
        if (hexCols[k] === col) { if (dist < hw + (e ? 16 : 10)) near = true; } else if (dist < hw) danger = true;
      }
      return near ? false : danger;
    }
    case 'p': return ringHit(dy, 104 + 16 * Math.sin(TAU * t / o.a[1] + o.ph), o.ph + s * o.a[0] * t, PAT.r, col, e, r);
    case 'c': {
      const rot = o.ph + s * o.a[0] * t, hw = (e ? 5 : 6.5) + r * .7;
      for (let k = 0; k < 4; k++) {
        const a = rot + k * QT, tt = dy * Math.sin(a), sv = -dy * Math.cos(a);
        if (tt > 43.5 - r && tt < 112.5 + r && Math.abs(sv) < hw && k !== col) return true;
      }
      return false;
    }
    case 'd': {
      const R = 106, rot = o.ph + s * o.a[0] * t;
      if (Math.abs(dy) > R + 25 || Math.abs(dy) < (e ? 44 : 38)) return false;
      const hw = (e ? 6 : 8) + r; let danger = false, near = false;
      for (let k = 0; k < 4; k++) {
        const a1 = rot + k * QT, a2 = rot + (k + 1) * QT, x1 = R * Math.cos(a1), y1 = R * Math.sin(a1),
          x2 = R * Math.cos(a2), y2 = R * Math.sin(a2), dx = x2 - x1, dd = y2 - y1, l2 = dx * dx + dd * dd;
        const u = Math.max(0, Math.min(1, ((0 - x1) * dx + (dy - y1) * dd) / l2));
        const dist = Math.hypot(x1 + u * dx, dy - (y1 + u * dd));
        if (k === col) { if (dist < hw + (e ? 16 : 10)) near = true; } else if (dist < hw) danger = true;
      }
      return near ? false : danger;
    }
    case 'g': {
      if (Math.abs(dy) >= (e ? 6 : 8) + r) return false;
      const rot = o.ph * 57 + s * o.a[0] * t, p = ((W / 2 - rot) % 360 + 360) % 360, d = ((p - col * 90 - 45) + 540) % 360 - 180;
      return Math.abs(d) > 45 + (e ? 34 : 20);
    }
    case 'w': {
      if (Math.abs(dy) >= (e ? 6 : 8) + r) return false;
      const sw = o.a[1], A = 2 * sw, P = TAU * A / o.a[0], off = A * Math.sin(TAU * t / P + o.ph), M = 4 * sw;
      const p = (((W / 2 - off) % M) + M) % M, d = ((p - col * sw - sw / 2) + 2 * sw + M) % M - 2 * sw;
      return Math.abs(d) > sw / 2 + (e ? 34 : 20);
    }
    case 's': {
      if (Math.abs(dy) >= 9 + r) return false;
      const u = t / o.a[0] + o.ph / TAU, idx = Math.floor(u), f = u - idx;
      if (f < o.a[1]) return false;
      return ((idx % 4) + 4) % 4 !== col;
    }
    case 'o': {
      const N = o.a[1];
      for (let i = 0; i < N; i++) {
        if (i % 4 === col) continue;
        const th = o.ph + s * o.a[0] * t + i * TAU / N;
        if (Math.hypot(100 * Math.cos(th), dy - 100 * Math.sin(th)) < 9 + r) return true;
      }
      return false;
    }
  }
  throw new Error('unknown kind ' + o.k);
}
function run(lv, e, fo, seed) {
  const rnd = mulberry(seed * 131 + lv.id * 7919), obs = build(lv, fo, rnd), n = obs.length;
  const last = obs[n - 1], finishY = last.y - (EXT[last.k] + 80);
  const orbs = [];
  for (let i = 1; i < n; i++) orbs.push({y: ((obs[i].y + EXT[obs[i].k]) + (obs[i - 1].y - EXT[obs[i - 1].k])) / 2, got: false});
  let col = Math.floor(rnd() * 4), t = 0, by = 0, mt = 1, from = 0, to = 0, wait = 0, maxWait = 0, ign = null;
  const near = y => obs.filter(o => Math.abs(o.y - y) < 260);
  function pickup() {
    for (const it of orbs) if (!it.got && Math.abs(by - it.y) < BR + 18) {
      it.got = true;
      if (lv.orbs === 'rand') { let c; do c = Math.floor(rnd() * 4); while (c === col); col = c; }
      else if (lv.orbs === 'cycle') col = (col + 1) % 4;
    }
  }
  function safeTap() {
    const ign0 = obs.filter(o => hit(o, by, t, col, e)).map(o => o.i), tmp = new Set(ign0), y0 = by, tg = y0 - STEPPX;
    for (let k = 1, m = 0; m < 1; k++) {
      const tt = t + k * DT; m = Math.min(1, k * DT / MOVET);
      const yy = y0 + (tg - y0) * (m * m * (3 - 2 * m));
      for (const o of near(yy)) { const h = hit(o, yy, tt, col, e); if (tmp.has(o.i)) { if (!h) tmp.delete(o.i); } else if (h) return null; }
    }
    return new Set(ign0);
  }
  for (let tick = 0; tick < 1200 / DT; tick++) {
    t += DT;
    if (mt < 1) {
      mt = Math.min(1, mt + DT / MOVET); by = from + (to - from) * (mt * mt * (3 - 2 * mt));
      for (const o of near(by)) { const h = hit(o, by, t, col, e); if (ign && ign.has(o.i)) { if (!h) ign.delete(o.i); } else if (h) return {ok: false, why: 'collision with obstacle ' + (o.i + 1) + ' (' + o.k + ')'}; }
    }
    pickup();
    if (by <= finishY) return {ok: true, t: t, maxWait: maxWait};
    if (mt >= 1) {
      const g = safeTap();
      if (g) { ign = g; from = by; to = by - STEPPX; mt = 0; wait = 0; }
      else { wait += DT; if (wait > maxWait) maxWait = wait; if (wait > MAX_WAIT) return {ok: false, why: 'waited > ' + MAX_WAIT + 's near y=' + Math.round(by)}; }
    }
  }
  return {ok: false, why: 'timeout'};
}
function lint(lv) {
  const errs = [], seq = C.parseSeq(lv.seq);
  if (seq.length < 3 || seq.length > 70) errs.push('obstacle count out of range 3-70');
  seq.forEach((o, i) => {
    if (!(o.k in EXT)) errs.push('unknown kind ' + o.k);
    if (o.k === 's' && o.a[0] * o.a[1] < .5) errs.push('shutter open window < 0.5s at #' + (i + 1));
    if (o.k === 'w' && o.a[0] > 300) errs.push('swing peak speed > 300 px/s at #' + (i + 1));
    if (o.k === 'o' && (o.a[1] < 4 || o.a[1] > 6)) errs.push('orbit count must be 4-6 at #' + (i + 1));
    if (o.k === 'o' && o.a[1] === 6 && o.a[0] > 2.5) errs.push('6-orb orbit faster than 2.5 rad/s at #' + (i + 1));
    if (['r', 'rH', 'rO', 'c', 'd', 'p', 'o', 'dR', 'dS', 'dT', 'sT', 'sH'].includes(o.k) && o.a[0] > 3.2 * lv.ramp) errs.push('rotation > 3.2 rad/s at #' + (i + 1));
    if (o.k === 'g' && o.a[0] > 300) errs.push('gate faster than 300 px/s at #' + (i + 1));
  });
  return errs;
}
const want = process.argv.slice(2).map(Number);
let bad = 0, worst = 0;
if (C.LEVELS.length !== 100) { console.error('FAIL: expected exactly 100 levels, found ' + C.LEVELS.length); bad++; }
const names = new Set();
const leaderboard = [];
C.LEVELS.forEach((lv, i) => {
  if (lv.id !== i + 1) { console.error('FAIL: level index ' + i + ' has id ' + lv.id); bad++; }
  if (names.has(lv.name)) { console.error('FAIL: duplicate name ' + lv.name); bad++; } names.add(lv.name);
  if (want.length && !want.includes(lv.id)) return;
  const errs = lint(lv); let why = '', mw = 0, tm = 0;
  for (const e of [true, false]) for (const fo of [300, 320, 340]) for (let sd = 1; sd <= 3; sd++) {
    const r = run(lv, e, fo, sd);
    if (!r.ok) { why = why || ((e ? 'Easy' : 'Standard') + ' fo=' + fo + ' seed=' + sd + ': ' + r.why); }
    else { mw = Math.max(mw, r.maxWait); tm = Math.max(tm, r.t); }
  }
  if (errs.length || why) { bad++; console.error('FAIL L' + lv.id + ' ' + lv.name + ' :: ' + errs.concat(why ? [why] : []).join('; ')); }
  else {
    worst = Math.max(worst, mw);
    leaderboard.push({ id: lv.id, name: lv.name, mw: mw });
    console.log('ok   L' + String(lv.id).padStart(3, '0') + ' ' + lv.name.padEnd(22) + ' bot-time<=' + tm.toFixed(0) + 's  longest-wait<=' + mw.toFixed(1) + 's');
  }
});
console.log(bad ? '\n' + bad + ' PROBLEM(S)' : '\nALL LEVELS PASS (longest single wait ' + worst.toFixed(1) + 's)');
if (leaderboard.length) {
  console.log('\nFive longest-wait levels:');
  leaderboard.sort((a, b) => b.mw - a.mw).slice(0, 5).forEach((item, idx) => {
    console.log(`  ${idx + 1}. L${String(item.id).padStart(3, '0')} ${item.name.padEnd(22)} ${item.mw.toFixed(1)}s`);
  });
}
process.exit(bad ? 1 : 0);
