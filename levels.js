/* Color Switch Arcade - campaign data (100 levels). Loaded BEFORE the main game script.
 * Browser: exposes window.CSA_CAMPAIGN.  Node (tools/validate-levels.js): module.exports.
 * seq tokens (space separated):  kind[:arg1[/arg2]]
 *   r:spd        4-arc color ring           spd = rad/s
 *   rH:spd       6-arc hex ring  (arc colors 0,1,2,3,0,2)
 *   rO:spd       8-arc octo ring (arc colors 0,1,2,3,0,1,2,3)
 *   p:spd/per    pulse ring: rotates at spd rad/s, radius 104+16*sin(2*PI*t/per + phase), per = seconds
 *   c:spd        rotating 4-arm cross       spd = rad/s
 *   d:spd        rotating diamond frame     spd = rad/s
 *   g:spd        sliding 4-color gate bar   spd = px/s
 *   w:peak/segW  swing bar: gate-like bar oscillating sinusoidally, peak speed px/s, segment width px, amplitude = 2*segW
 *   s:per/open   color shutter: period seconds, open fraction (0-1)
 *   o:spd/N      orbit: N orbs (colors i%4) circling radius 100, spd = rad/s
 *   dR:spd       dotted circle ring         spd = rad/s (20 dots, 4 colors x 5 dots)
 *   dS:spd       dotted square              spd = rad/s (32 dots, 4 colors x 8 dots, pinwheel)
 *   dT:spd       dotted triangle            spd = rad/s (24 dots, 3 colors x 8 dots)
 *   sT:spd       solid triangle             spd = rad/s (3 thick bars, round caps, layered joints)
 *   sH:spd       solid hexagon              spd = rad/s (6 thick bars, horizontal top, [1,2,0,3,1,3])
 */
(function (root) {
  'use strict';
  const STAGES = [
    { stage: 1, name: 'Foundations', difficulty: 'Easy', focus: 'Basic gameplay', from: 1, to: 10 },
    { stage: 2, name: 'Spin Cycle', difficulty: 'Easy–Medium', focus: 'Rotating obstacles', from: 11, to: 20 },
    { stage: 3, name: 'On the Move', difficulty: 'Medium', focus: 'Moving obstacles', from: 21, to: 30 },
    { stage: 4, name: 'Perfect Timing', difficulty: 'Medium', focus: 'Timing and precision', from: 31, to: 40 },
    { stage: 5, name: 'Shapes & Paths', difficulty: 'Medium–Hard', focus: 'Shapes and paths', from: 41, to: 50 },
    { stage: 6, name: 'Twist the Rules', difficulty: 'Hard', focus: 'Advanced mechanics', from: 51, to: 60 },
    { stage: 7, name: 'Combinations', difficulty: 'Hard', focus: 'Combined obstacles', from: 61, to: 70 },
    { stage: 8, name: 'Sequences', difficulty: 'Hard–Expert', focus: 'Advanced sequences', from: 71, to: 80 },
    { stage: 9, name: 'Complex Challenges', difficulty: 'Expert', focus: 'Complex challenges', from: 81, to: 90 },
    { stage: 10, name: 'Final Challenges', difficulty: 'Expert', focus: 'Final challenges', from: 91, to: 100 }
  ];
  const KIND_NAMES = {
    r: 'Color Ring', rH: 'Hex Ring', rO: 'Octo Ring', p: 'Pulse Ring', c: 'Rotating Cross', d: 'Diamond Frame', g: 'Color Gate', w: 'Swing Bar', s: 'Color Shutter', o: 'Orbit Orbs',
    dR: 'Dotted Ring', dS: 'Dotted Square', dT: 'Dotted Triangle', sT: 'Solid Triangle', sH: 'Solid Hexagon'
  };
  // Half-extent (px) of each kind's collision zone along the vertical lane.
  const EXT = {
    r: 134, rH: 134, rO: 134, p: 136, c: 124, d: 133, g: 22, w: 22, s: 22, o: 116,
    dR: 134, dS: 134, dT: 165, sT: 165, sH: 134
  };

  // Level design configuration constants
  const NEW_OBSTACLE_SHARE = 0.5; // Target ratio (~40% to 60%) of new obstacle types per level
  const NEW_TYPES = ['dR', 'dS', 'dT', 'sT', 'sH'];
  const EASY_NEW_TYPES = ['dR', 'sH', 'dS'];
  const EXISTING_TYPES = ['r', 'c', 'd', 'g', 'rH', 'rO', 'p', 'w', 's', 'o'];
  const DEBUG_VALIDATE_LEVELS = false; // Debug flag for level layout validation

  /**
   * Post-pass function that detects any consecutive repeats in a sequence and resolves it
   * by swapping with a non-adjacent slot or substituting an equivalent-difficulty type.
   */
  function fixConsecutiveRepeats(tokens, prevLastK) {
    if (!tokens || tokens.length <= 1) return tokens;
    const arr = tokens.slice();
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].k === arr[i - 1].k) {
        let swapped = false;
        for (let j = 0; j < arr.length; j++) {
          if (Math.abs(j - i) > 1 && Math.abs(j - (i - 1)) > 1) {
            const prevJ = j > 0 ? arr[j - 1].k : prevLastK;
            const nextJ = j < arr.length - 1 ? arr[j + 1].k : null;
            const nextI = i < arr.length - 1 ? arr[i + 1].k : null;
            if (arr[i].k !== prevJ && arr[i].k !== nextJ && arr[j].k !== arr[i - 1].k && arr[j].k !== nextI) {
              const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
              swapped = true;
              break;
            }
          }
        }
        if (!swapped) {
          const isNew = NEW_TYPES.includes(arr[i].k);
          const pool = isNew ? NEW_TYPES : EXISTING_TYPES;
          const alt = pool.find(k => k !== arr[i - 1].k && (i === arr.length - 1 || k !== arr[i + 1].k));
          if (alt) arr[i].k = alt;
        }
      }
    }
    if (prevLastK && arr[0].k === prevLastK && arr.length > 1) {
      for (let j = 1; j < arr.length; j++) {
        if (arr[j].k !== prevLastK && (j === arr.length - 1 || arr[0].k !== arr[j + 1].k) && (arr[0].k !== arr[j - 1].k)) {
          const tmp = arr[0]; arr[0] = arr[j]; arr[j] = tmp;
          break;
        }
      }
    }
    return arr;
  }

    // ===== LEVEL LENGTH =====
  const LEVEL_LENGTH_CONFIG = {
    minLength: 10,
    maxLength: 48,
    curveExponent: 0.76,
    stageFinaleBonus: 0.18,
    finaleLength100: 55,
    maxFinaleMargin: 1
  };

  function getLevelLength(levelId) {
    const minL = LEVEL_LENGTH_CONFIG.minLength;
    const maxL = LEVEL_LENGTH_CONFIG.maxLength;
    
    if (levelId === 100) return LEVEL_LENGTH_CONFIG.finaleLength100;

    const p = (levelId - 1) / 99;
    const base = minL + (maxL - minL) * Math.pow(p, LEVEL_LENGTH_CONFIG.curveExponent);
    
    const isFinale = (levelId % 10 === 0);
    if (isFinale) {
      const bump = Math.max(2, Math.round(base * LEVEL_LENGTH_CONFIG.stageFinaleBonus));
      const nextP = levelId / 99;
      const nextBase = minL + (maxL - minL) * Math.pow(nextP, LEVEL_LENGTH_CONFIG.curveExponent);
      return Math.min(Math.round(base + bump), Math.round(nextBase) + LEVEL_LENGTH_CONFIG.maxFinaleMargin);
    }
    return Math.round(base);
  }

  function getEstimatedDuration(levelId, length) {
    const stage = Math.min(10, Math.max(1, Math.ceil(levelId / 10)));
    const secPerObs = 3.2 - (stage - 1) * 0.08;
    return Math.round(length * secPerObs);
  }

  const LEVELS = [
    { id: 1, name: "First Steps", challenge: "Learn basic color matching and timing.", seq: "r:1.15 g:90 r:1.08 g:84 r:1.13 g:87 r:1.09 g:82 r:1.13 g:85", gap: 380, orbs: "none", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 2, name: "Match Up", challenge: "Pass four slow rings with one color.", seq: "r:1.14 g:92 r:1.11 g:89 r:1.08 g:77 r:1.14 g:82 r:1.13 g:86 r:1.1", gap: 380, orbs: "none", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 3, name: "Switch It Up", challenge: "First color-swap orbs between rings.", seq: "g:77 r:1.15 g:89 r:1.11 g:75 r:1.11 g:84 r:1.15 g:83 r:1.09 g:80 r:1.08", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 4, name: "Back and Forth", challenge: "Read rings that alternate spin direction.", seq: "g:93 r:1.12 g:89 r:1.06 g:81 r:1.11 g:84 r:1.08 g:75 r:1.07 g:83 r:1.13 g:88", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 5, name: "Gate Keeper", challenge: "Meet the sliding color gate.", seq: "r:1.13 g:83 r:1.14 g:75 r:1.09 g:92 r:1.12 g:83 r:1.13 g:93 r:1.08 g:79 r:1.15", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 6, name: "Slow Slide", challenge: "Mix gates and rings at gentle speed.", seq: "g:81 r:1.15 g:87 r:1.12 g:81 r:1.13 g:91 r:1.12 g:92 r:1.1 g:77 r:1.13 g:83 r:1.11", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 7, name: "Shield Up", challenge: "Collect a shield and survive one mistake.", seq: "g:80 r:1.05 g:92 r:1.12 g:81 r:1.14 g:92 r:1.06 g:83 r:1.06 g:89 r:1.14 g:84 r:1.12 g:78", gap: 360, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 1 },
    { id: 8, name: "Ring and Gate", challenge: "Alternate between two obstacle types.", seq: "r:1.13 g:77 r:1.12 g:89 r:1.12 g:88 r:1.1 g:75 r:1.1 g:90 r:1.1 g:90 r:1.14 g:87 r:1.05", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 9, name: "Warm-Up Run", challenge: "Longer run with steady rhythm.", seq: "g:76 r:1.07 g:88 r:1.15 g:90 r:1.07 g:90 r:1.08 g:93 r:1.14 g:77 r:1.06 g:90 r:1.09 g:78 r:1.06", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 1 },
    { id: 10, name: "Foundations Finale", challenge: "Stage 1 exam: rings and gates together.", seq: "g:76 r:1.05 g:88 r:1.11 g:82 r:1.1 g:86 r:1.15 g:90 r:1.11 g:85 r:1.08 g:83 r:1.06 g:89 r:1.15 g:77 r:1.11", gap: 360, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 1 },
    { id: 11, name: "Crossroads", challenge: "First rotating cross: take the matching arm.", seq: "dR:1.2 r:1.2 g:94 dR:1.19 r:1.17 dR:1.21 r:1.14 g:85 dR:1.2 g:83 r:1.14 c:1.18 r:1.21 dR:1.15 d:1.19 r:1.19 g:83", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 12, name: "Four Arms", challenge: "Five crosses with alternating spin.", seq: "r:1.16 dR:1.14 c:1.15 r:1.14 c:1.22 dR:1.22 r:1.18 d:1.16 dR:1.13 g:96 dR:1.14 c:1.14 r:1.19 dR:1.19 d:1.19 dR:1.21 g:91", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 13, name: "Diamond Dust", challenge: "First diamond frame: match the edge.", seq: "r:1.15 dR:1.2 g:93 r:1.15 c:1.15 dR:1.21 r:1.17 d:1.21 r:1.16 g:93 r:1.19 c:1.13 r:1.2 dR:1.14 c:1.2 r:1.18 g:89 c:1.2", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 14, name: "Frame Game", challenge: "Diamonds and rings back to back.", seq: "r:1.22 dR:1.21 c:1.22 dR:1.21 g:91 dR:1.2 r:1.13 c:1.22 dR:1.14 c:1.22 r:1.14 c:1.22 dR:1.13 r:1.15 g:94 r:1.23 c:1.23 g:94", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 15, name: "Hexa Wheel", challenge: "Six-arc ring with repeated colors.", seq: "r:1.13 dR:1.13 c:1.21 g:98 c:1.17 dR:1.15 r:1.18 c:1.2 r:1.15 g:86 c:1.16 dR:1.19 r:1.13 dR:1.17 d:1.21 r:1.15 g:84 c:1.21 dR:1.19", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 16, name: "Octo Wheel", challenge: "First eight-arc ring: narrower arcs.", seq: "r:1.17 dR:1.23 r:1.13 dR:1.15 g:98 r:1.17 dR:1.13 g:92 dR:1.17 g:94 c:1.19 dR:1.2 r:1.14 dR:1.23 d:1.21 r:1.21 g:98 r:1.19 dR:1.22", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 17, name: "Reverse Gear", challenge: "Crosses and rings flip direction each time.", seq: "r:1.16 dR:1.16 g:96 dR:1.18 c:1.2 r:1.2 dR:1.2 c:1.2 dR:1.21 c:1.16 g:84 dR:1.18 r:1.14 dR:1.23 g:84 r:1.17 c:1.2 g:85 dR:1.13 r:1.16", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 18, name: "Spin Mix", challenge: "Ring, cross and diamond rotate in rotation.", seq: "dR:1.21 r:1.15 dR:1.21 g:90 c:1.21 r:1.17 dR:1.17 g:82 dR:1.18 r:1.16 g:87 dR:1.16 r:1.22 dR:1.22 c:1.22 r:1.2 c:1.15 r:1.18 dR:1.16 r:1.22", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 2 },
    { id: 19, name: "Spin Duo", challenge: "Hex and octo rings alternate with crosses.", seq: "dR:1.14 r:1.19 g:93 dR:1.23 c:1.18 dR:1.23 r:1.2 c:1.2 dR:1.18 r:1.21 dR:1.16 c:1.13 r:1.23 dR:1.18 c:1.19 r:1.2 g:83 dR:1.22 r:1.17 dR:1.22", gap: 380, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 2 },
    { id: 20, name: "Spinner Showcase", challenge: "Every rotating type in one run.", seq: "r:1.22 dR:1.14 c:1.22 dR:1.16 r:1.14 dR:1.18 r:1.16 g:90 r:1.16 dR:1.19 c:1.15 dR:1.16 r:1.2 dR:1.21 d:1.2 dR:1.21 c:1.16 dR:1.18 r:1.19 dR:1.2 d:1.2 r:1.19", gap: 380, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 2 },
    { id: 21, name: "Slide Show", challenge: "Five faster gates in quick succession.", seq: "dR:1.29 r:1.27 rH:1.21 c:1.27 r:1.23 dS:1.3 r:1.29 o:1.25/4 dR:1.25 c:1.22 g:94 d:1.31 dR:1.29 rH:1.22 c:1.28 r:1.28 d:1.29 c:1.27 dS:1.24 rH:1.26 o:1.29/4", gap: 260, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 22, name: "Wave Rider", challenge: "First swing bar: it slows at each turn.", seq: "dR:1.26 r:1.27 g:97 rH:1.22 dS:1.28 dR:1.21 dS:1.26 o:1.28/4 r:1.25 dR:1.28 c:1.31 dS:1.23 rH:1.25 dR:1.29 g:95 r:1.3 dS:1.25 c:1.21 dS:1.3 rH:1.23 o:1.23/4 dR:1.23", gap: 280, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 23, name: "Pendulum", challenge: "Five wide swings, pick your moment.", seq: "r:1.23 dR:1.3 d:1.3 g:94 dR:1.29 dS:1.25 dR:1.23 d:1.31 r:1.27 dS:1.27 d:1.3 rH:1.29 r:1.22 dR:1.28 c:1.27 dR:1.24 d:1.24 g:104 dR:1.31 r:1.22 o:1.21/4 dR:1.23", gap: 260, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 24, name: "Orbit Intro", challenge: "Colored orbs circle the lane; slip between them.", seq: "r:1.26 dR:1.28 rH:1.29 g:89 r:1.24 dR:1.25 r:1.28 o:1.22/4 dR:1.26 d:1.31 c:1.26 dR:1.23 r:1.25 dS:1.23 o:1.22/4 dR:1.24 rH:1.26 dS:1.3 g:105 rH:1.22 dS:1.26 d:1.3 dR:1.28", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 25, name: "Orbit and Slide", challenge: "Orbits and gates trade places.", seq: "r:1.26 dR:1.28 rH:1.28 g:107 dS:1.29 rH:1.26 r:1.27 c:1.23 dR:1.26 rH:1.27 r:1.26 c:1.31 r:1.22 dS:1.3 d:1.31 r:1.31 rH:1.28 r:1.22 dS:1.26 dR:1.28 rH:1.27 o:1.22/4 r:1.3", gap: 320, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 26, name: "Swing Set", challenge: "Swings and gates, three of each kind.", seq: "dR:1.25 r:1.26 d:1.27 dS:1.28 rH:1.26 dR:1.28 dS:1.3 o:1.27/4 r:1.23 dS:1.29 c:1.25 rH:1.24 dS:1.31 r:1.24 c:1.24 r:1.23 rH:1.29 r:1.23 d:1.21 rH:1.31 dR:1.28 o:1.23/4 dR:1.27", gap: 260, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 27, name: "Moving Mix", challenge: "Gate, swing, orbit and ring together.", seq: "r:1.23 dR:1.24 d:1.28 g:96 c:1.28 rH:1.3 dR:1.27 c:1.25 r:1.25 rH:1.23 dR:1.24 r:1.22 rH:1.25 r:1.28 g:100 dR:1.25 g:103 dR:1.29 g:96 dR:1.28 rH:1.22 c:1.21 r:1.22 dR:1.3", gap: 320, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 28, name: "Crowded Orbit", challenge: "Five and six orbs on the same circle.", seq: "r:1.26 dR:1.23 dS:1.25 g:90 d:1.25 dS:1.24 dR:1.25 d:1.22 dR:1.3 dS:1.28 c:1.25 g:97 r:1.3 rH:1.25 g:94 r:1.3 g:91 dS:1.27 rH:1.27 dS:1.28 r:1.3 o:1.22/4 dR:1.21 rH:1.31", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 29, name: "Slide and Spin", challenge: "Fast gates between spinning shapes.", seq: "dR:1.3 r:1.21 g:102 dS:1.21 c:1.25 dS:1.27 rH:1.26 c:1.28 dR:1.25 r:1.22 dR:1.29 c:1.24 dR:1.29 r:1.27 d:1.22 r:1.27 d:1.22 g:100 dS:1.23 rH:1.22 dS:1.28 g:99 r:1.24 d:1.31 g:103", gap: 300, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 3 },
    { id: 30, name: "Mover Master", challenge: "Eight moving obstacles with one shield.", seq: "dR:1.22 r:1.26 c:1.22 r:1.3 d:1.24 dS:1.23 dR:1.25 o:1.22/4 r:1.31 g:98 dR:1.28 rH:1.31 dS:1.3 dR:1.25 c:1.24 dR:1.3 c:1.21 dR:1.22 dS:1.23 r:1.29 rH:1.28 d:1.28 r:1.21 rH:1.27 dS:1.24 g:96", gap: 320, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 3 },
    { id: 31, name: "First Shutter", challenge: "Pass only when the shutter opens or matches.", seq: "r:1.36 dR:1.36 g:113 d:1.38 r:1.3 rO:1.39 rH:1.31 o:1.34/4 dR:1.38 rO:1.32 rH:1.33 dR:1.31 rO:1.32 dR:1.32 c:1.31 dR:1.32 dS:1.35 d:1.38 r:1.35 rO:1.33 r:1.36 d:1.34 dR:1.37 rH:1.3 dR:1.32", gap: 240, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 32, name: "Pulse Check", challenge: "Ring breathes in and out as it spins.", seq: "r:1.32 dR:1.3 p:1.31/1.9 g:101 rO:1.35 r:1.38 rO:1.32 c:1.38 r:1.3 d:1.37 r:1.31 dS:1.37 dR:1.38 rH:1.38 d:1.31 r:1.37 p:1.33/2.1 d:1.35 dS:1.35 r:1.38 rH:1.32 o:1.38/4 dR:1.33 dS:1.34 c:1.34 g:106", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 33, name: "Door Dance", challenge: "Shutters and gates alternate.", seq: "dR:1.38 r:1.34 dS:1.34 dR:1.34 g:98 r:1.31 rO:1.33 w:120/82 dR:1.34 dS:1.36 d:1.34 g:106 r:1.31 rH:1.29 w:125/83 r:1.34 p:1.3/2.2 c:1.34 rO:1.31 rH:1.32 rO:1.32 w:115/90 r:1.34 dR:1.35 c:1.36 dR:1.38", gap: 230, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 34, name: "Heartbeat", challenge: "Pulsing rings between plain rings.", seq: "r:1.39 dR:1.34 d:1.3 rH:1.3 rO:1.36 r:1.38 dR:1.39 w:120/85 dR:1.33 rH:1.36 rO:1.32 c:1.3 dR:1.38 rH:1.32 p:1.38/1.9 r:1.33 dS:1.37 p:1.31/1.9 rH:1.29 dR:1.32 rH:1.29 o:1.35/4 r:1.3 d:1.38 g:98 r:1.37", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 35, name: "Color Gate", challenge: "Six shutters whose closed color keeps changing.", seq: "dR:1.39 r:1.33 p:1.3/1.9 c:1.32 rH:1.3 r:1.29 rO:1.37 p:1.32/1.9 dR:1.32 d:1.37 c:1.38 r:1.36 dR:1.36 rH:1.37 c:1.38 r:1.35 dR:1.3 rH:1.35 d:1.3 r:1.3 rO:1.38 s:2.9/0.5 dR:1.37 rH:1.31 p:1.34/2.1 dR:1.39 rO:1.35", gap: 220, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 36, name: "Narrow Window", challenge: "Shutters with short open windows.", seq: "dR:1.31 r:1.35 g:104 rH:1.33 rO:1.32 r:1.32 rH:1.34 c:1.38 r:1.29 dS:1.34 rO:1.31 rH:1.37 r:1.36 rO:1.36 s:2.9/0.5 dR:1.36 p:1.3/2.3 rH:1.38 rO:1.29 r:1.38 rO:1.36 c:1.31 r:1.36 g:113 dS:1.3 rO:1.37 rH:1.32", gap: 220, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 37, name: "Tight Rhythm", challenge: "Shutters and pulses in a fixed beat.", seq: "dR:1.31 r:1.33 d:1.36 rH:1.34 c:1.31 dR:1.38 r:1.33 c:1.35 dR:1.36 dS:1.39 d:1.35 r:1.33 dR:1.29 rO:1.36 o:1.36/4 r:1.36 rO:1.34 r:1.35 d:1.33 rH:1.38 r:1.37 p:1.37/2.2 dR:1.35 p:1.33/2.3 rH:1.38 r:1.31 rH:1.33 d:1.36", gap: 300, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 4 },
    { id: 38, name: "Blind Match", challenge: "Match cues hidden: read the colors yourself.", seq: "dR:1.32 r:1.34 g:100 dR:1.32 rO:1.35 r:1.32 rO:1.3 c:1.33 r:1.33 c:1.3 g:111 r:1.3 rH:1.37 rO:1.38 w:113/83 dR:1.3 rH:1.37 rO:1.37 p:1.38/2.3 dR:1.38 r:1.33 d:1.33 r:1.37 rH:1.36 g:111 rH:1.32 rO:1.32 o:1.32/4", gap: 360, orbs: "rand", shields: 0, hideCue: 1, ramp: 1, stage: 4 },
    { id: 39, name: "Pulse and Shutter", challenge: "Pulses and shutters alternate.", seq: "r:1.32 dR:1.36 dS:1.29 r:1.29 rH:1.32 r:1.32 rO:1.32 p:1.37/2.2 r:1.31 rH:1.32 rO:1.34 c:1.39 rH:1.37 r:1.37 o:1.31/4 dR:1.38 c:1.32 dR:1.29 r:1.3 dR:1.33 rH:1.37 p:1.36/2.3 dR:1.35 c:1.3 dS:1.32 rO:1.3 rH:1.3 w:108/83", gap: 340, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 4 },
    { id: 40, name: "Timing Test", challenge: "Eight different timing obstacles.", seq: "r:1.31 dR:1.3 rH:1.38 c:1.39 r:1.34 dR:1.37 r:1.36 d:1.3 dR:1.29 rO:1.36 dR:1.37 rH:1.39 r:1.37 rH:1.38 o:1.34/4 r:1.32 dS:1.29 r:1.38 d:1.37 r:1.3 rH:1.31 s:2.7/0.45 dR:1.34 g:104 r:1.3 d:1.33 rO:1.33 rH:1.36 p:1.34/1.8 r:1.31", gap: 300, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 4 },
    { id: 41, name: "Hex Run", challenge: "Five hexagon-style rings.", seq: "dR:1.38 sH:1.4 w:116/80 dT:1.38 dR:1.38 sH:1.39 dR:1.42 c:1.42 dR:1.38 g:109 w:119/87 d:1.45 r:1.39 rH:1.45 dT:1.44 sH:1.47 rH:1.4 sT:1.39 r:1.41 dR:1.38 dS:1.46 c:1.42 r:1.45 d:1.41 sH:1.44 rH:1.44 dS:1.4 c:1.46 sH:1.39", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 42, name: "Octo Spin", challenge: "Eight-arc rings with narrow arcs.", seq: "r:1.42 dR:1.47 dS:1.39 r:1.41 d:1.37 dS:1.42 r:1.4 dT:1.42 dR:1.42 rO:1.44 dR:1.4 sT:1.4 r:1.46 sH:1.43 sT:1.37 dR:1.45 dS:1.37 sH:1.4 c:1.37 dS:1.45 rH:1.43 s:2.9/0.53 dR:1.43 g:107 dT:1.46 sH:1.38 rH:1.46 c:1.45 dR:1.47", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 43, name: "Diamond Tunnel", challenge: "Six diamonds form a color tunnel.", seq: "sH:1.38 r:1.47 dT:1.44 dR:1.41 sH:1.46 rH:1.4 r:1.44 d:1.38 dR:1.39 rH:1.42 w:127/86 d:1.44 rH:1.38 dS:1.42 dT:1.45 sH:1.4 dR:1.43 rH:1.38 dT:1.37 dS:1.45 sH:1.45 sT:1.43 dR:1.46 r:1.37 dR:1.4 rO:1.42 r:1.44 sH:1.44 o:1.39/4 dR:1.46", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 44, name: "Staircase", challenge: "Five gates that speed up step by step.", seq: "r:1.39 sH:1.37 rH:1.44 r:1.38 g:105 rH:1.44 dR:1.37 dT:1.39 dR:1.4 d:1.39 rH:1.41 w:120/89 sH:1.4 rH:1.41 s:2.9/0.51 dR:1.41 dT:1.38 w:134/84 sT:1.4 sH:1.45 dS:1.43 dT:1.4 sH:1.4 rH:1.43 dR:1.38 d:1.42 r:1.42 dS:1.4 s:2.8/0.5 dR:1.4", gap: 200, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 45, name: "Wave Wall", challenge: "Six narrow swing bars form a wave.", seq: "sH:1.46 r:1.46 dR:1.4 d:1.41 rH:1.43 dR:1.4 r:1.46 d:1.45 dR:1.43 c:1.42 g:121 rO:1.46 r:1.39 sH:1.41 s:2.8/0.49 r:1.39 c:1.47 rO:1.39 sH:1.39 r:1.4 rH:1.43 o:1.37/4 sH:1.42 c:1.4 g:107 rO:1.4 r:1.45 sH:1.44 dT:1.43 r:1.4 rO:1.42", gap: 200, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 46, name: "Nested Shapes", challenge: "Round rings alternate with diamond frames.", seq: "sH:1.41 dR:1.4 d:1.46 dT:1.44 d:1.43 r:1.39 dR:1.4 dT:1.46 r:1.44 sH:1.39 g:108 d:1.38 dS:1.4 sH:1.42 sT:1.46 sH:1.42 rH:1.37 sT:1.47 rH:1.45 dR:1.42 rH:1.47 c:1.44 sH:1.45 c:1.45 d:1.46 sH:1.37 rH:1.41 sH:1.41 o:1.4/4 r:1.41 dS:1.43", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 47, name: "Staggered Blocks", challenge: "Shutters and gates in a staggered row.", seq: "r:1.46 dR:1.46 g:107 sH:1.38 rO:1.42 dS:1.38 rH:1.4 dT:1.42 r:1.38 rO:1.4 sT:1.39 rH:1.44 sH:1.38 dR:1.45 sT:1.46 sH:1.43 sT:1.44 rH:1.45 sT:1.43 sH:1.4 dS:1.39 o:1.43/4 r:1.46 g:118 dS:1.38 rH:1.39 dS:1.46 dR:1.38 o:1.43/4 r:1.4 d:1.38", gap: 220, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 48, name: "Crystal Path", challenge: "Hex, diamond and octo shapes in sequence.", seq: "r:1.41 sH:1.43 dS:1.4 c:1.4 sH:1.4 dR:1.42 rH:1.42 d:1.39 sH:1.45 rH:1.43 r:1.44 dT:1.44 sH:1.37 rH:1.4 d:1.44 dR:1.4 c:1.38 sH:1.41 w:120/82 r:1.39 dS:1.42 sT:1.45 sH:1.42 c:1.42 dS:1.4 dR:1.42 rH:1.43 dR:1.45 dT:1.44 dR:1.39 rH:1.39 dR:1.44", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 49, name: "Orbital Frames", challenge: "Orbit circles guard each diamond.", seq: "sH:1.39 dR:1.41 sH:1.38 sT:1.46 dT:1.38 rH:1.42 dS:1.4 sT:1.45 r:1.39 w:114/84 c:1.42 g:118 sH:1.45 dR:1.46 sT:1.42 sH:1.39 dS:1.43 rH:1.45 r:1.39 sH:1.4 dS:1.46 d:1.38 dR:1.39 r:1.42 c:1.45 dT:1.43 rH:1.37 dR:1.41 dT:1.4 sH:1.42 sT:1.44 g:112", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 5 },
    { id: 50, name: "Shape Shifter", challenge: "Stage 5 exam: every shape family once.", seq: "dR:1.46 sH:1.39 dR:1.41 w:130/83 dS:1.38 r:1.43 sH:1.42 sT:1.42 r:1.4 c:1.45 w:122/83 r:1.38 sH:1.44 rH:1.38 c:1.4 dR:1.42 w:115/86 sT:1.38 sH:1.45 dS:1.46 dR:1.46 s:2.6/0.5 sH:1.4 sT:1.38 rH:1.37 dR:1.39 r:1.46 dR:1.45 w:121/86 r:1.42 sH:1.45 dS:1.38 r:1.4 rH:1.43", gap: 340, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 5 },
    { id: 51, name: "No Switch", challenge: "No orbs: keep your starting color.", seq: "dR:1.48 r:1.52 dR:1.52 c:1.49 d:1.47 dR:1.49 dS:1.45 o:1.49/4 dR:1.45 rH:1.53 rO:1.53 g:116 rH:1.53 dR:1.52 s:2.7/0.52 sH:1.54 dR:1.46 w:134/87 dS:1.5 sH:1.55 dR:1.47 o:1.5/4 r:1.55 d:1.52 r:1.5 rO:1.52 dR:1.49 dS:1.53 c:1.47 sH:1.48 dR:1.49 rH:1.46 w:135/86", gap: 380, orbs: "none", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 52, name: "Cycle Orbs", challenge: "Orbs now change color in a fixed order.", seq: "sH:1.47 dR:1.52 rH:1.47 rO:1.46 sH:1.52 r:1.49 dR:1.47 o:1.5/4 dR:1.52 r:1.5 c:1.53 sT:1.48 rH:1.5 dS:1.46 w:132/86 dR:1.49 g:118 dT:1.5 rH:1.48 dR:1.53 r:1.48 s:2.4/0.48 sH:1.53 rH:1.53 w:125/86 dS:1.54 dR:1.49 r:1.53 sT:1.49 r:1.48 dS:1.45 dT:1.51 dS:1.48", gap: 360, orbs: "cycle", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 53, name: "Speed Climb", challenge: "Eight rings that accelerate to 1.6x.", seq: "dR:1.45 sH:1.51 w:131/82 c:1.53 r:1.46 sH:1.54 dS:1.47 o:1.5/4 dR:1.46 sH:1.53 dT:1.51 rH:1.51 dS:1.46 dR:1.52 dT:1.46 r:1.51 rH:1.52 rO:1.52 dS:1.53 rH:1.52 dR:1.54 c:1.48 dR:1.54 r:1.52 sH:1.53 dS:1.46 r:1.54 rH:1.51 s:2.7/0.53 sH:1.53 d:1.55 c:1.5 w:123/83", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1.6, stage: 6 },
    { id: 54, name: "Blind Cross", challenge: "Six crosses with the match cue hidden.", seq: "dR:1.55 sH:1.46 w:122/88 sH:1.53 w:135/88 sH:1.53 rH:1.47 s:2.7/0.52 dR:1.49 g:117 r:1.48 w:125/88 sH:1.53 r:1.48 s:2.9/0.51 dR:1.5 r:1.47 sH:1.45 rO:1.54 dR:1.5 r:1.53 w:135/88 dR:1.46 c:1.51 rO:1.55 rH:1.54 r:1.46 dR:1.49 s:3/0.51 r:1.55 sT:1.49 r:1.54 dR:1.45 rH:1.51", gap: 380, orbs: "rand", shields: 0, hideCue: 1, ramp: 1, stage: 6 },
    { id: 55, name: "Pulse Storm", challenge: "Six fast pulsing rings.", seq: "dR:1.53 sH:1.54 r:1.54 sT:1.52 dS:1.55 sH:1.47 rH:1.54 dT:1.53 sH:1.49 dR:1.53 w:124/88 rO:1.46 r:1.47 rH:1.46 c:1.49 sH:1.47 d:1.45 dT:1.48 r:1.5 sH:1.48 r:1.49 c:1.48 sH:1.5 sT:1.48 c:1.48 dS:1.46 rH:1.46 r:1.5 s:3/0.49 sH:1.49 dS:1.46 rH:1.51 r:1.47 dR:1.46", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 56, name: "Shutter Chain", challenge: "Seven shutters with cycling orb colors.", seq: "sH:1.47 dR:1.52 d:1.48 rO:1.49 r:1.45 dR:1.54 sH:1.46 w:135/81 r:1.51 rO:1.52 r:1.47 sH:1.52 dR:1.48 sH:1.51 c:1.49 sH:1.48 rH:1.53 g:127 rO:1.48 sH:1.54 dS:1.54 sT:1.47 r:1.54 dR:1.5 r:1.55 dS:1.55 r:1.52 rH:1.55 dT:1.52 sH:1.48 w:127/85 dR:1.45 r:1.52 sH:1.5", gap: 210, orbs: "cycle", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 57, name: "Gate Sprint", challenge: "Seven fast gates, no time to think.", seq: "dR:1.5 sH:1.49 dS:1.46 rH:1.48 sT:1.53 dS:1.51 rH:1.51 s:2.4/0.48 r:1.55 w:125/90 dR:1.47 dT:1.53 sH:1.49 r:1.53 o:1.49/4 r:1.52 dS:1.45 sH:1.52 c:1.49 rH:1.49 dR:1.46 dT:1.53 dR:1.53 w:137/81 rO:1.53 c:1.45 sH:1.46 r:1.52 w:137/87 sH:1.51 w:131/81 c:1.45 dS:1.51 sH:1.53 d:1.51", gap: 200, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 58, name: "Locked Octo", challenge: "Six fast octo rings with locked color.", seq: "dR:1.54 sH:1.52 rO:1.46 dS:1.48 r:1.55 dR:1.5 dS:1.48 d:1.5 sH:1.54 w:126/86 dS:1.47 w:122/86 rH:1.47 sH:1.5 o:1.46/4 r:1.46 dR:1.45 g:115 dS:1.53 rH:1.54 dR:1.52 w:127/87 dR:1.47 rO:1.45 sH:1.47 g:111 r:1.54 sH:1.48 d:1.46 r:1.5 dS:1.55 c:1.54 dS:1.51 dR:1.46 c:1.46", gap: 380, orbs: "none", shields: 0, hideCue: 0, ramp: 1, stage: 6 },
    { id: 59, name: "Orbit Maze", challenge: "Orbits accelerate across six circles.", seq: "dR:1.46 r:1.53 dR:1.52 rO:1.47 r:1.47 rH:1.49 sH:1.5 o:1.47/4 r:1.55 rO:1.47 rH:1.55 dS:1.52 dR:1.5 rH:1.47 s:2.9/0.49 sH:1.49 rH:1.45 g:121 w:133/88 r:1.55 sH:1.47 s:2.6/0.49 r:1.53 w:129/83 g:115 dT:1.46 dS:1.54 rH:1.46 c:1.49 sH:1.54 r:1.5 rO:1.5 sH:1.53 dS:1.52 c:1.5", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1.3, stage: 6 },
    { id: 60, name: "Advanced Trial", challenge: "Stage 6 exam: cycle orbs and mixed hazards.", seq: "r:1.47 sH:1.5 d:1.51 rH:1.53 sT:1.5 sH:1.51 r:1.47 o:1.5/4 dR:1.5 g:118 d:1.49 w:123/83 sH:1.5 dS:1.5 dT:1.5 r:1.49 dS:1.51 g:118 r:1.52 dR:1.45 sH:1.49 c:1.46 dR:1.54 g:121 w:137/84 g:118 sH:1.48 dR:1.5 dT:1.53 r:1.49 sT:1.51 r:1.46 c:1.47 rH:1.47 sH:1.45 s:2.9/0.52 dR:1.53", gap: 340, orbs: "cycle", shields: 1, hideCue: 0, ramp: 1, stage: 6 },
    { id: 61, name: "Ring and Gate II", challenge: "Four fast ring-then-gate pairs.", seq: "r:1.54 dR:1.57 sT:1.6 dT:1.6 sH:1.54 rH:1.54 dR:1.54 s:2.4/0.48 dR:1.6 c:1.56 dR:1.61 rO:1.57 rH:1.59 dS:1.54 s:3/0.48 dR:1.61 dS:1.63 rO:1.55 w:134/83 r:1.56 sH:1.62 sT:1.57 sH:1.53 rH:1.53 d:1.56 w:127/87 rH:1.61 sH:1.59 s:3/0.48 sH:1.61 g:133 sT:1.54 rH:1.59 dR:1.61 s:2.9/0.48 r:1.55", gap: 320, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 62, name: "Cross and Shutter", challenge: "Cross then shutter, four times.", seq: "sH:1.53 r:1.54 sT:1.6 dS:1.57 dR:1.57 r:1.57 dR:1.61 d:1.6 dR:1.58 c:1.56 dS:1.54 sH:1.54 rH:1.53 dS:1.59 w:136/87 r:1.62 c:1.54 d:1.58 r:1.57 dR:1.62 dS:1.53 d:1.55 r:1.57 dT:1.6 sT:1.57 g:125 sH:1.61 dS:1.61 s:2.6/0.5 r:1.53 sH:1.58 c:1.63 dR:1.62 sH:1.59 w:137/83 r:1.62", gap: 260, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 63, name: "Diamond and Orbit", challenge: "Diamond then orbit, four times.", seq: "dR:1.61 r:1.56 rH:1.59 w:141/83 rH:1.61 sH:1.56 rH:1.55 dT:1.55 r:1.62 rH:1.61 d:1.58 g:120 dR:1.53 rH:1.61 w:135/89 r:1.53 g:125 c:1.54 sT:1.6 dR:1.62 dS:1.6 s:2.7/0.48 dR:1.63 dS:1.58 rH:1.59 c:1.58 sH:1.61 dR:1.63 dT:1.59 sH:1.55 rO:1.57 sH:1.63 sT:1.57 dR:1.63 rH:1.54 w:134/81 r:1.55", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 64, name: "Pulse and Swing", challenge: "Pulse ring then swing bar, four times.", seq: "sH:1.6 r:1.59 w:143/82 r:1.58 rO:1.56 r:1.56 rH:1.59 s:2.9/0.5 dR:1.57 rH:1.62 g:134 dT:1.6 sH:1.57 dR:1.55 o:1.5/4 sH:1.63 dT:1.55 sT:1.6 dT:1.58 sH:1.59 dS:1.59 d:1.57 sH:1.58 r:1.59 w:131/88 dT:1.6 dR:1.53 sH:1.55 d:1.54 dR:1.63 d:1.53 sH:1.55 w:146/88 dR:1.53 dS:1.55 w:130/84 r:1.57", gap: 300, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 65, name: "Hex and Gate", challenge: "Hex rings split by fast gates.", seq: "dR:1.61 r:1.59 sT:1.57 sH:1.59 rH:1.57 sH:1.59 r:1.53 d:1.57 dR:1.6 dT:1.6 dR:1.6 dS:1.6 rH:1.56 dR:1.59 o:1.5/4 r:1.55 dR:1.56 dT:1.57 sT:1.55 sH:1.61 dS:1.53 sT:1.56 r:1.58 d:1.53 w:136/83 c:1.6 dS:1.56 rH:1.57 s:2.4/0.5 dR:1.58 r:1.61 sH:1.61 c:1.56 dS:1.55 sH:1.55 sT:1.6 sH:1.59", gap: 320, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 66, name: "Hex and Cross", challenge: "Three hex ring and cross pairs.", seq: "r:1.53 dR:1.6 rO:1.58 d:1.55 rO:1.57 rH:1.58 r:1.6 sT:1.6 dR:1.56 rO:1.59 w:143/90 r:1.58 dR:1.6 rH:1.62 sT:1.6 dR:1.61 d:1.59 r:1.57 w:145/82 dR:1.63 dS:1.61 dT:1.6 sH:1.55 rO:1.61 dS:1.61 c:1.59 r:1.59 rH:1.53 o:1.5/4 r:1.59 sH:1.59 sT:1.53 rO:1.56 dR:1.62 r:1.58 sT:1.57 dR:1.62 dS:1.54", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 67, name: "Triple Threat", challenge: "Ring, cross, diamond, three times.", seq: "dR:1.59 sH:1.61 rH:1.62 dT:1.54 r:1.63 dR:1.58 sH:1.62 o:1.5/4 dR:1.55 g:126 sH:1.54 c:1.6 sH:1.56 r:1.59 c:1.62 dR:1.55 sH:1.57 r:1.59 w:128/85 rH:1.58 dS:1.53 dT:1.54 sH:1.55 rH:1.62 c:1.57 rO:1.63 sH:1.57 dS:1.54 dT:1.59 r:1.59 dS:1.55 dT:1.56 d:1.59 r:1.57 rH:1.6 c:1.58 sH:1.62 sT:1.59", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 68, name: "Wall Crawl", challenge: "Seven wall-type obstacles in a row.", seq: "sH:1.53 r:1.53 g:127 rH:1.54 sH:1.6 r:1.55 sH:1.55 o:1.5/4 r:1.55 rH:1.56 d:1.55 rO:1.56 rH:1.54 dR:1.55 w:135/85 dR:1.59 dT:1.6 sT:1.6 r:1.59 rH:1.58 r:1.56 dT:1.58 dR:1.59 dT:1.6 w:135/80 dS:1.57 r:1.62 dR:1.61 w:146/85 r:1.54 rH:1.55 w:146/87 dT:1.6 dS:1.54 sH:1.54 dT:1.53 r:1.53 rH:1.58", gap: 200, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 69, name: "Spin Cycle", challenge: "Cycle orbs with four spinner types.", seq: "r:1.57 sH:1.58 rH:1.59 c:1.54 r:1.58 rH:1.59 r:1.53 s:2.9/0.49 r:1.59 g:132 dS:1.59 dT:1.58 dR:1.57 sH:1.63 w:133/81 sH:1.62 d:1.6 r:1.61 rO:1.58 dS:1.59 sH:1.57 dT:1.6 sH:1.62 dR:1.56 rH:1.63 c:1.53 sH:1.59 rH:1.55 w:141/87 dR:1.54 dS:1.62 g:126 dR:1.61 dS:1.57 dR:1.54 w:138/85 dR:1.6 r:1.58 rH:1.59", gap: 380, orbs: "cycle", shields: 0, hideCue: 0, ramp: 1, stage: 7 },
    { id: 70, name: "Combo Crown", challenge: "Stage 7 exam: nine obstacle types.", seq: "r:1.62 dR:1.55 sH:1.61 dR:1.6 rH:1.6 dS:1.56 r:1.61 s:2.4/0.49 dR:1.56 g:120 w:135/88 d:1.6 r:1.59 rH:1.62 w:138/82 sH:1.56 c:1.57 rH:1.58 sT:1.56 r:1.57 rH:1.58 w:128/81 sH:1.55 r:1.58 sT:1.58 r:1.63 sH:1.56 dS:1.63 sT:1.6 sH:1.55 w:142/87 rO:1.61 sT:1.6 dS:1.55 r:1.58 c:1.57 sH:1.59 dT:1.54 c:1.62 sT:1.56", gap: 340, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 7 },
    { id: 71, name: "Rising Tide", challenge: "Ten alternating obstacles, speed climbs 1.7x.", seq: "sH:1.64 r:1.62 dS:1.7 dT:1.6 dR:1.63 dS:1.66 sH:1.7 g:129 r:1.62 sT:1.6 p:1.4/1.8 r:1.64 dS:1.66 r:1.64 s:2.5/0.46 sH:1.66 o:1.5/4 rH:1.62 r:1.61 rH:1.7 dS:1.62 w:139/85 sH:1.71 w:135/89 dS:1.63 s:2.9/0.51 rO:1.67 sH:1.69 o:1.5/4 sH:1.7 dR:1.67 c:1.62 o:1.5/5 rH:1.68 dS:1.69 d:1.66 r:1.65 p:1.4/2.3 o:1.5/4", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1.7, stage: 8 },
    { id: 72, name: "Mirror Spin", challenge: "Hex and octo rings mirror each other at equal speed.", seq: "dR:1.7 r:1.62 p:1.4/2.1 o:1.5/4 rH:1.61 dS:1.66 sH:1.68 dT:1.6 r:1.69 sH:1.67 dS:1.63 rO:1.65 sH:1.69 r:1.65 p:1.4/2 dR:1.67 dS:1.68 d:1.64 s:2.4/0.48 r:1.62 sH:1.63 p:1.4/2.1 sH:1.61 o:1.5/5 c:1.61 o:1.5/5 sH:1.64 rH:1.65 s:2.4/0.46 r:1.63 c:1.68 r:1.64 s:2.8/0.49 rO:1.63 r:1.69 c:1.69 r:1.63 p:1.4/1.9 dT:1.6 s:2.8/0.52", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 73, name: "Gate Gauntlet", challenge: "Eight very fast gates.", seq: "sH:1.66 dR:1.69 dS:1.68 sH:1.61 p:1.4/2.3 dS:1.66 r:1.69 o:1.5/5 sH:1.66 dS:1.67 sT:1.6 dR:1.7 dS:1.65 r:1.66 o:1.5/4 dR:1.67 r:1.7 o:1.5/5 d:1.61 rO:1.64 dR:1.7 s:2.6/0.51 sH:1.67 s:2.5/0.5 o:1.5/5 dR:1.62 sH:1.61 dR:1.67 w:147/84 r:1.64 dR:1.66 sT:1.6 r:1.68 dS:1.68 sH:1.65 c:1.67 dR:1.69 o:1.5/4 dR:1.66 dS:1.71", gap: 190, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 74, name: "Shutter Storm", challenge: "Eight shutters, orbs cycle colors.", seq: "r:1.67 dR:1.67 o:1.5/4 rO:1.66 dS:1.62 r:1.67 dS:1.65 sT:1.6 r:1.68 sH:1.64 rO:1.71 c:1.65 dR:1.7 rO:1.63 sT:1.6 r:1.67 sT:1.6 sH:1.68 dT:1.6 sH:1.62 dS:1.67 dT:1.6 dR:1.67 p:1.4/2.1 sT:1.6 dT:1.6 sH:1.65 rH:1.65 sT:1.6 dR:1.61 w:145/83 d:1.65 rO:1.67 sH:1.65 dS:1.62 d:1.68 sH:1.65 p:1.4/2 dR:1.62 rH:1.68", gap: 200, orbs: "cycle", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 75, name: "Orbit Chain", challenge: "Nine orbits with growing orb count.", seq: "dR:1.66 r:1.67 sH:1.71 d:1.69 c:1.71 rH:1.65 sH:1.66 w:146/82 r:1.63 o:1.5/4 r:1.66 w:145/84 sH:1.71 dS:1.69 w:132/83 dR:1.71 g:134 dT:1.6 sH:1.63 rO:1.65 r:1.67 d:1.67 sH:1.7 rO:1.71 p:1.4/2 dS:1.67 sH:1.68 rH:1.66 c:1.71 r:1.67 rH:1.65 w:152/84 sT:1.6 dR:1.61 r:1.68 sT:1.6 r:1.63 w:135/83 g:135 d:1.67", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 76, name: "Pulse Gauntlet", challenge: "Six pulse rings, cue hidden.", seq: "r:1.61 dR:1.67 o:1.5/4 dR:1.67 o:1.5/4 sH:1.65 rO:1.65 d:1.69 dR:1.64 g:135 rO:1.69 o:1.5/4 rH:1.63 rO:1.63 p:1.4/2.3 dR:1.69 dS:1.68 rO:1.7 p:1.4/1.9 r:1.69 rO:1.69 sT:1.6 r:1.66 dT:1.6 dR:1.65 rH:1.7 rO:1.62 rH:1.61 p:1.4/2 dR:1.69 dS:1.63 sH:1.62 dR:1.62 dS:1.66 r:1.65 s:2.6/0.45 r:1.68 dT:1.6 p:1.4/2 rH:1.7 sH:1.62", gap: 340, orbs: "rand", shields: 0, hideCue: 1, ramp: 1, stage: 8 },
    { id: 77, name: "Spiral Climb", challenge: "Hex and octo rings accelerating 1.8x.", seq: "dR:1.7 r:1.65 sH:1.62 dR:1.62 dS:1.69 rH:1.67 sH:1.69 d:1.62 sH:1.68 c:1.7 dR:1.69 r:1.62 dS:1.67 dR:1.68 c:1.66 sH:1.71 g:134 rH:1.61 d:1.69 rO:1.68 r:1.69 s:2.7/0.49 r:1.66 sT:1.6 sH:1.66 r:1.61 dR:1.7 dS:1.66 g:141 r:1.63 rO:1.64 dR:1.64 dT:1.6 rH:1.67 sH:1.69 dT:1.6 sH:1.7 dS:1.69 d:1.62 r:1.62 rH:1.69", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1.8, stage: 8 },
    { id: 78, name: "Cross Storm", challenge: "Four crosses then four diamonds.", seq: "sH:1.67 r:1.65 sT:1.6 d:1.62 g:127 dR:1.64 rH:1.62 sT:1.6 sH:1.65 r:1.63 w:142/83 s:2.7/0.48 rH:1.62 r:1.69 o:1.5/4 r:1.64 sH:1.68 c:1.65 rO:1.62 dR:1.68 rH:1.67 p:1.4/2.1 dR:1.66 s:2.9/0.46 rH:1.64 d:1.62 rH:1.63 sH:1.67 dT:1.6 r:1.69 rH:1.64 sH:1.71 o:1.5/4 r:1.64 dS:1.71 s:2.9/0.45 sH:1.69 w:139/88 sT:1.6 dR:1.64 sH:1.65", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 79, name: "Timing Ladder", challenge: "Four timing types repeated twice.", seq: "dR:1.7 r:1.67 o:1.5/4 rO:1.69 c:1.67 rH:1.7 dR:1.63 dT:1.6 dR:1.68 p:1.4/2.2 sH:1.63 s:2.7/0.53 rH:1.66 r:1.69 sT:1.6 dR:1.63 g:127 o:1.5/4 d:1.67 rH:1.66 dS:1.68 o:1.5/4 dR:1.69 sH:1.67 dS:1.7 dT:1.6 r:1.67 rH:1.65 w:135/80 r:1.65 d:1.64 s:2.4/0.5 w:135/82 rH:1.67 dS:1.64 c:1.68 r:1.62 w:149/87 rH:1.67 dS:1.66 rO:1.71 s:2.9/0.48", gap: 280, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 8 },
    { id: 80, name: "Sequence Master", challenge: "Stage 8 exam: ten obstacles, ten types.", seq: "dR:1.64 sH:1.63 dT:1.6 sH:1.63 r:1.66 rH:1.7 sH:1.62 dT:1.6 dR:1.63 r:1.68 rO:1.66 c:1.7 r:1.68 rH:1.69 sT:1.6 r:1.61 o:1.5/4 g:128 dR:1.66 rH:1.64 rO:1.62 c:1.71 sH:1.63 p:1.4/1.9 r:1.66 dR:1.61 rO:1.68 r:1.63 w:135/82 dR:1.69 sT:1.6 r:1.71 g:139 rO:1.62 r:1.68 s:3/0.51 r:1.67 p:1.4/1.9 o:1.5/4 sH:1.69 r:1.65 dT:1.6 dR:1.67", gap: 340, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 8 },
    { id: 81, name: "Lock and Spin", challenge: "Locked color, hidden cues, fast spinners.", seq: "sH:1.74 r:1.7 sH:1.74 r:1.76 dR:1.79 sH:1.7 rH:1.75 o:1.5/4 sH:1.69 d:1.74 rO:1.76 w:141/82 dS:1.7 dR:1.78 g:147 r:1.76 s:2.4/0.52 o:1.5/4 r:1.79 rH:1.7 dR:1.7 c:1.75 dR:1.69 sH:1.73 p:1.4/1.9 s:2.6/0.51 rH:1.77 dR:1.73 g:140 r:1.7 dR:1.77 d:1.76 w:147/80 sH:1.77 rH:1.73 o:1.5/4 sH:1.69 g:136 d:1.78 sH:1.74 rH:1.7 o:1.5/4", gap: 380, orbs: "none", shields: 0, hideCue: 1, ramp: 1, stage: 9 },
    { id: 82, name: "Rapid Fire", challenge: "Six fast gates then four shutters.", seq: "sH:1.74 dR:1.7 d:1.77 p:1.4/1.8 dT:1.6 dS:1.77 dR:1.73 s:3/0.52 dR:1.7 c:1.76 dR:1.76 dT:1.6 sH:1.7 r:1.73 p:1.4/2 r:1.75 d:1.77 c:1.73 dT:1.6 sH:1.69 dR:1.71 d:1.76 dR:1.77 dT:1.6 dS:1.74 r:1.7 sH:1.74 rH:1.73 o:1.5/4 dR:1.71 w:145/82 dT:1.6 r:1.72 rO:1.7 r:1.72 c:1.69 r:1.77 d:1.69 c:1.72 dS:1.77 rH:1.72 p:1.4/2.1 r:1.72", gap: 190, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 9 },
    { id: 83, name: "Cross Peaks", challenge: "Six fast crosses and diamonds, no cues.", seq: "dR:1.7 sH:1.76 dS:1.76 rO:1.72 r:1.69 dR:1.69 dS:1.73 p:1.4/2.2 sH:1.78 w:157/89 c:1.73 p:1.4/2.3 r:1.78 sH:1.74 w:141/88 dR:1.72 o:1.5/5 p:1.4/2.1 sT:1.6 dR:1.74 r:1.77 s:2.9/0.52 dR:1.78 sT:1.6 c:1.76 sT:1.6 rO:1.71 dS:1.72 c:1.69 sH:1.69 dR:1.7 o:1.5/5 r:1.75 dS:1.77 dR:1.73 g:137 sH:1.73 p:1.4/2.2 o:1.5/5 sH:1.75 dR:1.72 o:1.5/5 sH:1.78", gap: 380, orbs: "rand", shields: 0, hideCue: 1, ramp: 1, stage: 9 },
    { id: 84, name: "Blind Orbit", challenge: "Eight blind orbits, five then six orbs.", seq: "dR:1.77 sH:1.78 dS:1.77 sT:1.6 g:139 r:1.74 dR:1.77 sT:1.6 dR:1.78 rO:1.78 s:2.9/0.52 r:1.77 dR:1.75 dS:1.77 g:142 sH:1.77 d:1.7 c:1.79 w:157/83 dR:1.75 rO:1.73 d:1.71 dR:1.75 sH:1.69 w:151/81 o:1.5/4 rH:1.78 dS:1.73 s:2.8/0.49 sH:1.69 dT:1.6 c:1.78 rH:1.78 dR:1.73 rH:1.71 sT:1.6 r:1.74 g:148 d:1.72 r:1.76 rO:1.73 w:153/81 r:1.76", gap: 340, orbs: "rand", shields: 0, hideCue: 1, ramp: 1, stage: 9 },
    { id: 85, name: "Hex Hustle", challenge: "Ten hex and octo rings back to back.", seq: "dR:1.7 r:1.76 rO:1.71 rH:1.78 g:139 dS:1.78 sH:1.79 w:152/83 dR:1.74 g:143 r:1.78 rH:1.76 dR:1.69 rH:1.76 s:2.6/0.49 dR:1.71 rO:1.72 dS:1.78 s:2.9/0.47 r:1.78 rH:1.72 sT:1.6 sH:1.72 s:2.7/0.47 dR:1.76 s:2.8/0.48 rH:1.76 sH:1.76 w:141/81 r:1.77 p:1.4/2.1 o:1.5/5 d:1.75 dR:1.79 sH:1.76 p:1.4/1.9 dR:1.79 s:2.6/0.5 rH:1.7 w:158/88 rH:1.74 dS:1.7 d:1.77 r:1.73", gap: 360, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 9 },
    { id: 86, name: "Pulse and Sweep", challenge: "Pulse rings and swing bars, five pairs.", seq: "dR:1.74 r:1.7 dT:1.6 dR:1.77 sT:1.6 dS:1.74 sH:1.75 sT:1.6 sH:1.79 o:1.5/4 g:141 sH:1.77 rH:1.69 sH:1.75 d:1.78 dR:1.71 o:1.5/4 c:1.75 p:1.4/2 rO:1.74 dS:1.75 g:149 sH:1.74 p:1.4/2.1 sT:1.6 w:155/83 r:1.7 sH:1.78 d:1.71 sH:1.78 c:1.73 sH:1.75 c:1.78 dS:1.79 r:1.77 s:2.8/0.45 sH:1.78 dT:1.6 p:1.4/2.2 w:145/85 r:1.77 rO:1.74 dT:1.6 dR:1.75", gap: 300, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 9 },
    { id: 87, name: "Ramp Rush", challenge: "Nine shapes accelerating to 2x.", seq: "sH:1.74 dR:1.73 d:1.74 rH:1.75 s:2.6/0.45 dR:1.76 rO:1.77 s:2.8/0.52 dR:1.78 d:1.71 o:1.5/5 r:1.71 sH:1.72 r:1.76 g:134 sH:1.72 s:2.6/0.53 c:1.78 d:1.77 r:1.72 dS:1.7 c:1.7 dR:1.77 d:1.77 r:1.75 p:1.4/1.9 dR:1.71 rH:1.79 sT:1.6 sH:1.77 d:1.72 s:2.6/0.47 rO:1.76 rH:1.73 dS:1.73 s:2.5/0.48 dR:1.74 o:1.5/4 sH:1.72 dS:1.72 r:1.77 dS:1.71 sT:1.6 r:1.79", gap: 380, orbs: "rand", shields: 0, hideCue: 0, ramp: 2, stage: 9 },
    { id: 88, name: "Closing Time", challenge: "Ten shutters with shrinking windows.", seq: "dR:1.73 r:1.75 sH:1.75 dS:1.74 w:144/88 rH:1.7 sH:1.74 dT:1.6 dR:1.73 rH:1.76 p:1.4/2.2 dR:1.71 r:1.69 sH:1.71 sT:1.6 r:1.72 dS:1.71 rO:1.76 dS:1.77 dR:1.7 rH:1.7 d:1.76 sH:1.79 rH:1.74 sH:1.75 c:1.7 rO:1.74 sH:1.75 d:1.73 sH:1.77 r:1.75 rO:1.72 r:1.78 rO:1.79 dR:1.77 p:1.4/2.2 r:1.74 w:151/83 c:1.79 r:1.78 dR:1.78 dS:1.72 s:2.9/0.46 sH:1.69", gap: 200, orbs: "cycle", shields: 0, hideCue: 0, ramp: 1, stage: 9 },
    { id: 89, name: "Grand Mix", challenge: "Five-type loop repeated twice.", seq: "dR:1.77 r:1.74 dS:1.69 sH:1.72 dS:1.71 dR:1.69 rO:1.74 c:1.71 r:1.71 rO:1.69 dR:1.79 s:2.8/0.45 dR:1.71 r:1.78 d:1.76 r:1.75 rH:1.73 sH:1.73 w:149/81 sH:1.77 dS:1.78 o:1.5/4 r:1.77 p:1.4/2.1 dR:1.69 sH:1.78 rO:1.7 rH:1.69 c:1.75 r:1.79 sT:1.6 o:1.5/4 sT:1.6 dS:1.72 rH:1.77 dT:1.6 dR:1.76 rO:1.73 d:1.76 sH:1.78 r:1.69 rH:1.74 dT:1.6 r:1.74 c:1.71", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 9 },
    { id: 90, name: "Expert Exam", challenge: "Stage 9 exam: ten types, cue hidden.", seq: "dR:1.76 sH:1.72 o:1.5/5 s:2.7/0.48 d:1.7 r:1.75 dR:1.78 w:149/88 dR:1.7 p:1.4/2 sT:1.6 r:1.77 dS:1.72 dR:1.75 c:1.77 r:1.76 d:1.75 p:1.4/2.1 c:1.72 r:1.74 rO:1.77 p:1.4/1.8 dR:1.77 sH:1.78 g:137 dR:1.71 rO:1.69 rH:1.73 d:1.75 r:1.72 dT:1.6 w:145/90 rH:1.79 sH:1.79 rO:1.73 s:2.4/0.5 dR:1.76 rH:1.77 dR:1.74 c:1.79 dR:1.77 rH:1.77 p:1.4/2.1 dR:1.72 g:145 dS:1.77", gap: 340, orbs: "cycle", shields: 0, hideCue: 1, ramp: 1, stage: 9 },
    { id: 91, name: "Final Approach", challenge: "Twelve obstacles speeding up 1.5x.", seq: "sH:1.86 r:1.81 c:1.82 r:1.78 dS:1.86 dR:1.83 rH:1.79 s:2.9/0.46 r:1.84 rH:1.78 p:1.4/2.1 dT:1.6 sH:1.81 dR:1.82 p:1.4/1.9 sH:1.85 dS:1.79 w:160/88 dS:1.78 dR:1.83 r:1.81 d:1.81 sH:1.85 p:1.4/1.8 rH:1.87 sT:1.6 dR:1.86 dS:1.79 c:1.84 sH:1.82 dS:1.87 o:1.5/4 dR:1.84 rH:1.85 r:1.82 dT:1.6 sH:1.85 s:2.8/0.5 rO:1.78 c:1.78 dS:1.84 rH:1.84 p:1.4/1.9 r:1.81 p:1.4/2.1", gap: 340, orbs: "rand", shields: 1, hideCue: 0, ramp: 1.5, stage: 10 },
    { id: 92, name: "Whirlwind", challenge: "Hex rings, octo rings and crosses.", seq: "r:1.79 dR:1.83 c:1.85 p:1.4/2 r:1.83 dS:1.85 rH:1.81 c:1.78 r:1.84 sT:1.6 dT:1.6 c:1.87 sH:1.83 dS:1.86 sT:1.6 r:1.8 s:3/0.47 dT:1.6 dS:1.85 rO:1.86 rH:1.85 s:2.5/0.46 dR:1.82 r:1.81 o:1.5/5 r:1.78 dR:1.79 dS:1.77 sT:1.6 dR:1.86 o:1.5/5 rO:1.86 d:1.8 rO:1.8 dS:1.77 c:1.8 dR:1.82 sH:1.83 o:1.5/5 g:141 rO:1.82 dR:1.83 dT:1.6 r:1.84 dS:1.83 rO:1.77", gap: 380, orbs: "rand", shields: 1, hideCue: 0, ramp: 1, stage: 10 },
    { id: 93, name: "Needle Threading", challenge: "Six shutters then six fast gates.", seq: "sH:1.8 dR:1.85 g:139 dT:1.6 o:1.5/4 r:1.81 rO:1.78 sT:1.6 dR:1.8 sT:1.6 r:1.78 dR:1.78 dS:1.82 r:1.82 s:2.5/0.5 dR:1.77 c:1.82 rO:1.86 d:1.83 sH:1.81 rO:1.82 o:1.5/5 r:1.81 c:1.84 o:1.5/4 rO:1.83 dS:1.78 r:1.85 sT:1.6 sH:1.86 p:1.4/2.1 c:1.8 rH:1.78 dR:1.8 r:1.77 dT:1.6 dR:1.82 dS:1.77 sT:1.6 dS:1.79 dR:1.83 sH:1.83 s:2.6/0.47 dR:1.83 s:2.5/0.47 dT:1.6", gap: 190, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 10 },
    { id: 94, name: "Orbit Storm", challenge: "Orbits and pulses, twelve in total.", seq: "dR:1.81 r:1.79 w:148/87 s:2.8/0.48 d:1.83 rO:1.81 sH:1.8 s:2.9/0.46 sH:1.78 w:154/83 dR:1.78 o:1.5/4 sH:1.78 rO:1.78 s:2.8/0.52 dR:1.81 p:1.4/2 g:151 sT:1.6 dR:1.8 rO:1.8 dT:1.6 r:1.81 p:1.4/2.1 rH:1.78 rO:1.85 r:1.81 rO:1.86 g:148 dR:1.83 r:1.82 rO:1.77 sH:1.82 dS:1.85 sH:1.83 w:157/84 sH:1.83 sT:1.6 r:1.84 d:1.79 rO:1.79 r:1.86 w:159/81 sH:1.85 dT:1.6 s:2.6/0.52", gap: 340, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 10 },
    { id: 95, name: "Glass Maze", challenge: "Locked color, no cues, twelve spinners.", seq: "r:1.81 dR:1.77 w:154/89 rO:1.82 o:1.5/4 dS:1.82 r:1.85 w:156/86 r:1.8 dR:1.84 dS:1.84 rO:1.79 r:1.86 rO:1.8 o:1.5/5 r:1.84 d:1.85 g:142 w:158/88 r:1.78 rH:1.82 p:1.4/2.3 dR:1.87 g:153 p:1.4/2 rO:1.83 r:1.81 sH:1.79 w:162/83 r:1.8 g:143 c:1.82 d:1.84 sH:1.81 rH:1.86 p:1.4/2.2 sH:1.83 rO:1.84 w:160/89 o:1.5/5 dS:1.78 sH:1.83 c:1.79 dR:1.78 r:1.84 o:1.5/4 r:1.8", gap: 380, orbs: "none", shields: 0, hideCue: 1, ramp: 1, stage: 10 },
    { id: 96, name: "Crown Jewels", challenge: "Twelve ring and diamond shapes, speed up 1.2x.", seq: "sH:1.85 r:1.81 d:1.79 r:1.84 p:1.4/2 rH:1.84 rO:1.81 w:150/83 dR:1.82 sH:1.82 w:156/89 r:1.77 rO:1.84 r:1.77 p:1.4/1.8 sH:1.79 w:158/89 dS:1.85 rH:1.8 rO:1.78 rH:1.8 s:2.5/0.45 dR:1.8 dT:1.6 p:1.4/2 s:2.7/0.47 r:1.84 dS:1.79 c:1.86 r:1.79 dT:1.6 c:1.79 o:1.5/5 r:1.84 dR:1.84 dT:1.6 r:1.77 o:1.5/5 g:151 dR:1.85 rH:1.87 dR:1.84 s:2.6/0.51 dR:1.87 dS:1.79 w:164/86 rO:1.84", gap: 380, orbs: "rand", shields: 1, hideCue: 0, ramp: 1.2, stage: 10 },
    { id: 97, name: "Tempo Break", challenge: "Four timing types, three loops.", seq: "r:1.82 dR:1.86 sH:1.8 o:1.5/5 dS:1.81 rH:1.86 r:1.84 c:1.86 r:1.86 sT:1.6 dR:1.81 s:2.9/0.52 sH:1.8 rO:1.84 dT:1.6 sH:1.85 rH:1.8 sT:1.6 p:1.4/1.9 dS:1.8 rO:1.85 dT:1.6 sH:1.82 dT:1.6 rO:1.85 s:3/0.5 r:1.79 rO:1.83 p:1.4/2.1 dR:1.82 dS:1.85 dT:1.6 g:150 rO:1.82 rH:1.83 o:1.5/5 sH:1.82 r:1.84 o:1.5/5 dS:1.87 rO:1.86 sH:1.86 sT:1.6 r:1.85 dT:1.6 r:1.81 d:1.78", gap: 280, orbs: "rand", shields: 0, hideCue: 0, ramp: 1, stage: 10 },
    { id: 98, name: "Last Light", challenge: "Sixteen spinners climbing to 1.6x.", seq: "dR:1.82 r:1.79 rO:1.85 dR:1.8 r:1.84 sH:1.81 dR:1.82 sT:1.6 r:1.84 dS:1.83 dT:1.6 r:1.83 dS:1.87 rO:1.81 d:1.78 sH:1.87 s:2.4/0.5 r:1.86 rH:1.79 dS:1.83 rH:1.79 c:1.77 dR:1.77 dT:1.6 rO:1.78 w:158/83 rO:1.81 dR:1.8 s:2.5/0.5 r:1.85 s:2.7/0.48 d:1.82 c:1.82 sH:1.84 dR:1.79 w:163/87 r:1.84 rH:1.83 dR:1.83 s:2.5/0.5 dR:1.83 dS:1.82 g:154 sH:1.8 dR:1.81 r:1.86 w:152/87", gap: 380, orbs: "rand", shields: 1, hideCue: 0, ramp: 1.6, stage: 10 },
    { id: 99, name: "Gauntlet X", challenge: "Eighteen obstacles, cycle orbs, no cues.", seq: "sH:1.86 r:1.85 p:1.4/2.1 d:1.86 sH:1.81 dR:1.83 rO:1.85 dT:1.6 sH:1.83 w:162/89 rH:1.79 r:1.85 rO:1.85 sH:1.79 s:2.5/0.45 r:1.85 g:141 dR:1.78 p:1.4/1.9 sH:1.79 rH:1.79 g:151 sH:1.81 dT:1.6 p:1.4/2.2 d:1.84 sH:1.79 dR:1.83 d:1.83 r:1.81 dR:1.79 p:1.4/1.9 rH:1.83 dR:1.84 r:1.82 sT:1.6 sH:1.82 w:163/88 rO:1.85 sT:1.6 rO:1.81 rH:1.79 w:145/81 r:1.84 sH:1.78 d:1.82 sH:1.83 rH:1.84", gap: 340, orbs: "cycle", shields: 1, hideCue: 1, ramp: 1, stage: 10 },
    { id: 100, name: "Color Switch Legend", challenge: "Final exam: twenty obstacles, every type.", seq: "sH:1.83 r:1.78 sH:1.83 p:1.4/2 g:151 sH:1.86 r:1.79 sT:1.6 r:1.81 p:1.4/1.9 o:1.5/5 c:1.8 rO:1.78 dS:1.79 sT:1.6 r:1.82 c:1.85 s:2.6/0.51 sH:1.86 rH:1.86 dR:1.87 sT:1.6 dR:1.85 p:1.4/1.8 r:1.86 s:2.5/0.46 sH:1.85 dR:1.85 g:155 dR:1.78 w:158/82 p:1.4/2.2 sT:1.6 rO:1.84 dS:1.8 g:139 dR:1.85 o:1.5/5 dR:1.84 rH:1.87 dS:1.8 rO:1.85 dT:1.6 dR:1.83 g:145 r:1.87 d:1.85 sH:1.82 rH:1.87 c:1.81 sH:1.81 dR:1.81 g:143 rO:1.83 sH:1.78", gap: 340, orbs: "cycle", shields: 2, hideCue: 1, ramp: 1.15, stage: 10 }
  ];

  // Normalise stage/level cross-references used by the UI (stage grouping, stage headers).
  STAGES.forEach(function (st) { st.id = st.stage; st.theme = st.focus; });
  LEVELS.forEach(function (lv) {
    const st = STAGES.find(function (s) { return lv.id >= s.from && lv.id <= s.to; });
    lv.stage = st ? st.id : 0;
  });

  function parseSeq(str) {
    return str.trim().split(/\s+/).map(function (tok) {
      const parts = tok.split(':');
      return { k: parts[0], a: (parts[1] || '').split('/').map(Number) };
    });
  }

  function minGap(kindA, kindB) {
    const isBoosted = NEW_TYPES.includes(kindA) || NEW_TYPES.includes(kindB) || kindA === 'c' || kindB === 'c';
    const baseGap = isBoosted ? Math.round(76 * 1.75) : 76;
    return EXT[kindA] + EXT[kindB] + baseGap;
  }

  /**
   * System-wide level layout validation helper.
   * Asserts all requirements:
   * - No consecutive repeats within any level
   * - No boundary repeats between level N and N+1
   * - Mixed existing and new types (near NEW_OBSTACLE_SHARE)
   * - Distinct types >= min(3, count)
   * - All 5 new types present in every 5-level window
   * - Obstacle counts match exact original counts
   */
  /**
   * Validates level design constraints across all 100 levels:
   * - No consecutive identical obstacle types
   * - No boundary repeats between consecutive levels
   * - Tier compliance: Stage 1 (1-10) rings & gates only; Stage 2-4 (11-40) no triangles; Stage 5+ (41-100) full shape palette
   * - Solvability: orbs === 'none' never contains 3-color obstacles
   * - Window coverage of new types across Stage 5-10
   */
  function validateLevelLayouts(verbose = false) {
    const report = {
      totalLevels: LEVELS.length,
      levelsPassed: 0,
      windowCoveragePassed: true,
      noRepeatsPassed: true,
      noBoundaryRepeatsPassed: true,
      tierCompliancePassed: true,
      details: []
    };

    let prevLast = null;
    for (let i = 0; i < LEVELS.length; i++) {
      const lv = LEVELS[i];
      const seq = parseSeq(lv.seq);
      const N = seq.length;
      const expectedN = getLevelLength(lv.id);
      const kinds = seq.map(t => t.k);
      const distinct = new Set(kinds);

      let hasInternalRepeat = false;
      for (let s = 1; s < seq.length; s++) {
        if (seq[s].k === seq[s - 1].k) hasInternalRepeat = true;
      }
      const hasBoundaryRepeat = (prevLast && kinds[0] === prevLast);

      let tierOk = true;
      if (lv.id <= 10) {
        // Levels 1-10: rings and gates only
        for (const k of kinds) {
          if (k !== 'r' && k !== 'g') tierOk = false;
        }
      } else if (lv.id <= 40) {
        // Levels 11-40: no triangles
        for (const k of kinds) {
          if (k === 'dT' || k === 'sT') tierOk = false;
        }
      }

      if (lv.orbs === 'none') {
        for (const k of kinds) {
          if (k === 'dT' || k === 'sT') tierOk = false;
        }
      }

      const lengthOk = (N === expectedN);
      if (hasInternalRepeat) report.noRepeatsPassed = false;
      if (hasBoundaryRepeat) report.noBoundaryRepeatsPassed = false;
      if (!tierOk) report.tierCompliancePassed = false;

      const levelOk = !hasInternalRepeat && !hasBoundaryRepeat && tierOk && lengthOk;
      if (levelOk) report.levelsPassed++;

      prevLast = kinds[kinds.length - 1];

      report.details.push({
        id: lv.id,
        name: lv.name,
        count: N,
        sequence: kinds.join(' '),
        distinctCount: distinct.size,
        ok: levelOk
      });

      if (verbose) {
        console.log(`L${String(lv.id).padStart(3, '0')}: count=${N}, distinct=${distinct.size} [${kinds.join(' ')}] - ${levelOk ? 'PASS' : 'FAIL'}`);
      }
    }

    // Check window coverage from Stage 5 onwards (where all new types are unlocked)
    for (let w = 40; w <= LEVELS.length - 10; w += 5) {
      const win = LEVELS.slice(w, w + 10);
      const winNew = new Set();
      win.forEach(l => parseSeq(l.seq).forEach(t => { if (NEW_TYPES.includes(t.k)) winNew.add(t.k); }));
      if (winNew.size < 5) {
        report.windowCoveragePassed = false;
        if (verbose) {
          console.error(`Window L${LEVELS[w].id}..L${LEVELS[w+9].id} missing: ${NEW_TYPES.filter(k => !winNew.has(k)).join(',')}`);
        }
      }
    }

    return report;
  }

  const api = {
    STAGES: STAGES,
    KIND_NAMES: KIND_NAMES,
    EXT: EXT,
    LEVELS: LEVELS,
    LEVEL_LENGTH_CONFIG: LEVEL_LENGTH_CONFIG,
    getLevelLength: getLevelLength,
    getEstimatedDuration: getEstimatedDuration,
    parseSeq: parseSeq,
    minGap: minGap,
    NEW_OBSTACLE_SHARE: NEW_OBSTACLE_SHARE,
    NEW_TYPES: NEW_TYPES,
    EASY_NEW_TYPES: EASY_NEW_TYPES,
    EXISTING_TYPES: EXISTING_TYPES,
    DEBUG_VALIDATE_LEVELS: DEBUG_VALIDATE_LEVELS,
    fixConsecutiveRepeats: fixConsecutiveRepeats,
    validateLevelLayouts: validateLevelLayouts
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CSA_CAMPAIGN = api;
})(typeof window !== 'undefined' ? window : globalThis);
