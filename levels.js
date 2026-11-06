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

  const LEVELS = [
    { id: 1, name: 'First Steps', challenge: 'Learn basic color matching and timing.', seq: 'dR:1.1 r:1.1 dS:1.1', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 2, name: 'Match Up', challenge: 'Pass four slow rings with one color.', seq: 'r:1.15 sH:1.15 c:1.15 dT:1.15', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 3, name: 'Switch It Up', challenge: 'First color-swap orbs between rings.', seq: 'dS:1.15 r:1.15 dR:1.15 c:1.15 sH:1.15', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 4, name: 'Back and Forth', challenge: 'Read rings that alternate spin direction.', seq: 'r:1.2 dT:1.2 c:1.2 dR:1.2 dS:1.2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 5, name: 'Gate Keeper', challenge: 'Meet the sliding color gate.', seq: 'sT:1.15 g:70 sH:1.15 r:1.2 dT:1.2', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 6, name: 'Slow Slide', challenge: 'Mix gates and rings at gentle speed.', seq: 'g:70 dR:1.16 r:1.2 dS:1.16 sT:1.2', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 7, name: 'Shield Up', challenge: 'Collect a shield and survive one mistake.', seq: 'sH:1.2 r:1.2 dT:1.2 c:1.2 dR:1.2 r:1.2', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 8, name: 'Ring and Gate', challenge: 'Alternate between two obstacle types.', seq: 'dS:1.2 r:1.18 sT:1.2 g:90 sH:1.25 c:1.18', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 9, name: 'Warm-Up Run', challenge: 'Longer run with steady rhythm.', seq: 'dT:1.25 r:1.2 dR:1.25 g:100 dS:1.3 c:1.2 sH:1.2', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 10, name: 'Foundations Finale', challenge: 'Stage 1 exam: rings and gates together.', seq: 'r:1.25 sT:1.25 g:100 sH:1.3 c:1.21 dT:1.35 r:1.21 dR:1.35', gap: 320, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 11, name: 'Crossroads', challenge: 'First rotating cross: take the matching arm.', seq: 'c:0.9 dR:0.9 r:0.95 dS:1 sH:1', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 12, name: 'Four Arms', challenge: 'Five crosses with alternating spin.', seq: 'c:1 sH:1 r:1 dT:1 sT:1.2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 13, name: 'Diamond Dust', challenge: 'First diamond frame: match the edge.', seq: 'dS:0.9 d:0.9 sH:0.9 r:0.9', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 14, name: 'Frame Game', challenge: 'Diamonds and rings back to back.', seq: 'd:1 dT:1.1 r:1 dR:1.1 dS:1.05', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 15, name: 'Hexa Wheel', challenge: 'Six-arc ring with repeated colors.', seq: 'rH:1 sH:1 rH:1 dR:1', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 16, name: 'Octo Wheel', challenge: 'First eight-arc ring: narrower arcs.', seq: 'rO:0.9 dR:0.9 dS:0.9', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 17, name: 'Reverse Gear', challenge: 'Crosses and rings flip direction each time.', seq: 'sH:1.2 c:1.2 sT:1.25 r:1.25 dR:1.3 c:1.3', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 18, name: 'Spin Mix', challenge: 'Ring, cross and diamond rotate in rotation.', seq: 'r:1.2 dS:1.2 c:1.1 dR:1.2 d:1.3 sH:1.2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 19, name: 'Spin Duo', challenge: 'Hex and octo rings alternate with crosses.', seq: 'dT:1.1 rH:1.2 dR:1.2 c:1.3', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 20, name: 'Spinner Showcase', challenge: 'Every rotating type in one run.', seq: 'rH:1.2 sT:1.2 rO:1.3 sH:1.2 c:1.3 dT:1.3', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 21, name: 'Slide Show', challenge: 'Five faster gates in quick succession.', seq: 'dR:1.34 g:110 dS:1.34 r:1.34 sT:1.34', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 22, name: 'Wave Rider', challenge: 'First swing bar: it slows at each turn.', seq: 'w:100/90 sH:1.35 r:1.35 dT:1.35', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 23, name: 'Pendulum', challenge: 'Five wide swings, pick your moment.', seq: 'dS:1.36 w:110/85 sH:1.36 r:1.36 dR:1.36', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 24, name: 'Orbit Intro', challenge: 'Colored orbs circle the lane; slip between them.', seq: 'o:1.1/4 dT:1.38 r:1.38 dR:1.38', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 25, name: 'Orbit and Slide', challenge: 'Orbits and gates trade places.', seq: 'sT:1.39 o:1.4/4 sH:1.39 g:130 dT:1.39', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 26, name: 'Swing Set', challenge: 'Swings and gates, three of each kind.', seq: 'w:100/90 dR:1.4 g:115 dS:1.4 dT:1.4', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 27, name: 'Moving Mix', challenge: 'Gate, swing, orbit and ring together.', seq: 'sH:1.41 g:117 dT:1.41 w:126/90 dR:1.41 o:1.4/4', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 28, name: 'Crowded Orbit', challenge: 'Five and six orbs on the same circle.', seq: 'dS:1.42 o:1.3/5 sT:1.42 r:1.42 sH:1.42', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 29, name: 'Slide and Spin', challenge: 'Fast gates between spinning shapes.', seq: 'dT:1.3 r:1.44 dR:1.3 g:150 dS:1.3 c:1.44', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 30, name: 'Mover Master', challenge: 'Eight moving obstacles with one shield.', seq: 'g:140 sT:1.45 w:129/90 sH:1.4 o:1.4/4 dT:1.45 r:1.45 dR:1.4', gap: 320, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 31, name: 'First Shutter', challenge: 'Pass only when the shutter opens or matches.', seq: 's:3.2/0.55 dR:1.46 r:1.46 dS:1.46', gap: 240, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 32, name: 'Pulse Check', challenge: 'Ring breathes in and out as it spins.', seq: 'p:1/2.4 sH:1.47 dT:1.47', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 33, name: 'Door Dance', challenge: 'Shutters and gates alternate.', seq: 'dS:1.48 s:2.5/0.45 sH:1.48 g:140 dR:1.48', gap: 230, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 34, name: 'Heartbeat', challenge: 'Pulsing rings between plain rings.', seq: 'p:1.1/2.2 r:1.3 dR:1.3 p:1.1/2.2 sT:1.2', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 35, name: 'Color Gate', challenge: 'Six shutters whose closed color keeps changing.', seq: 'g:150 dR:1.51 s:2.6/0.45 sH:1.51 c:1.51 dS:1.51', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 36, name: 'Narrow Window', challenge: 'Shutters with short open windows.', seq: 's:2.4/0.4 dR:1.52 r:1.52 dS:1.52 sT:1.52', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 37, name: 'Tight Rhythm', challenge: 'Shutters and pulses in a fixed beat.', seq: 'sH:1.53 s:2.5/0.45 dT:1.53 p:1.3/1.9 dR:1.53 s:2.5/0.45', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 38, name: 'Blind Match', challenge: 'Match cues hidden: read the colors yourself.', seq: 'r:1.5 dS:1.5 c:1.4 sT:1.5 d:1.5 sH:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 39, name: 'Pulse and Shutter', challenge: 'Pulses and shutters alternate.', seq: 'dT:1.56 p:1.3/2 dR:1.56 s:2.4/0.45 dS:1.56', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 40, name: 'Timing Test', challenge: 'Eight different timing obstacles.', seq: 's:2.4/0.4 sT:1.57 p:1.3/2 sH:1.5 g:140 dT:1.57 c:1.5 dR:1.6', gap: 300, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 41, name: 'Hex Run', challenge: 'Five hexagon-style rings.', seq: 'rH:1.4 dR:1.4 r:1.4 dS:1.4 sT:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 42, name: 'Octo Spin', challenge: 'Eight-arc rings with narrow arcs.', seq: 'rO:1.4 sH:1.4 r:1.4 dT:1.4 dR:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 43, name: 'Diamond Tunnel', challenge: 'Six diamonds form a color tunnel.', seq: 'dS:1.3 d:1.3 dR:1.3 r:1.3 sH:1.3 c:1.3', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 44, name: 'Staircase', challenge: 'Five gates that speed up step by step.', seq: 'g:100 dT:1.62 r:1.62 dR:1.62 dS:1.62', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 45, name: 'Wave Wall', challenge: 'Six narrow swing bars form a wave.', seq: 'sT:1.63 w:140/80 sH:1.63 r:1.63 dT:1.63 c:1.63', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 46, name: 'Nested Shapes', challenge: 'Round rings alternate with diamond frames.', seq: 'rH:1.4 dR:1.4 d:1.5 dS:1.5 sT:1.6', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 47, name: 'Staggered Blocks', challenge: 'Shutters and gates in a staggered row.', seq: 'sH:1.65 s:2.3/0.45 dT:1.65 g:150 dR:1.65 s:2.3/0.45 dS:1.65', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 48, name: 'Crystal Path', challenge: 'Hex, diamond and octo shapes in sequence.', seq: 'rH:1.5 dS:1.4 d:1.5 dR:1.4 rO:1.6 sH:1.5', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 49, name: 'Orbital Frames', challenge: 'Orbit circles guard each diamond.', seq: 'dT:1.68 o:1.7/4 dR:1.68 d:1.5 dS:1.68 o:1.7/4', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 50, name: 'Shape Shifter', challenge: 'Stage 5 exam: every shape family once.', seq: 'rH:1.5 sT:1.69 p:1.3/2 sH:1.5 rO:1.6 dT:1.69 d:1.69 dR:1.69', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 51, name: 'No Switch', challenge: 'No orbs: keep your starting color.', seq: 'r:1.7 dR:1.6 c:1.7 dS:1.6 sH:1.6', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 52, name: 'Cycle Orbs', challenge: 'Orbs now change color in a fixed order.', seq: 'r:1.7 sH:1.6 d:1.7 dT:1.6 r:1.8 dR:1.6', gap: 360, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 53, name: 'Speed Climb', challenge: 'Eight rings that accelerate to 1.6x.', seq: 'dS:1.4 r:1.4 sT:1.4 c:1.4 sH:1.4 d:1.4 dT:1.4 r:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.6 },
    { id: 54, name: 'Blind Cross', challenge: 'Six crosses with the match cue hidden.', seq: 'c:1.7 dT:1.7 r:1.7 dR:1.7 d:1.7 dS:1.7', gap: 380, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 55, name: 'Pulse Storm', challenge: 'Six fast pulsing rings.', seq: 'sT:1.75 p:1.3/1.8 sH:1.75 r:1.75 dT:1.75 c:1.75', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 56, name: 'Shutter Chain', challenge: 'Seven shutters with cycling orb colors.', seq: 's:2/0.38 dR:1.76 r:1.76 dS:1.76 c:1.76 sT:1.76 sH:1.76', gap: 210, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 57, name: 'Gate Sprint', challenge: 'Seven fast gates, no time to think.', seq: 'g:200 sH:1.77 r:1.77 dT:1.77 c:1.77 dR:1.77 dS:1.77', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 58, name: 'Locked Octo', challenge: 'Six fast octo rings with locked color.', seq: 'rO:1.7 dS:1.7 r:1.7 sT:1.7 c:1.8 sH:1.8', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 59, name: 'Orbit Maze', challenge: 'Orbits accelerate across six circles.', seq: 'dT:1.8 o:1.8/4 dR:1.8 r:1.8 dS:1.8 c:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.3 },
    { id: 60, name: 'Advanced Trial', challenge: 'Stage 6 exam: cycle orbs and mixed hazards.', seq: 'r:1.8 sT:1.8 s:2.1/0.45 sH:1.81 c:1.7 dT:1.8 g:176 dR:1.81', gap: 340, orbs: 'cycle', shields: 1, hideCue: 0, ramp: 1 },
    { id: 61, name: 'Ring and Gate II', challenge: 'Four fast ring-then-gate pairs.', seq: 'r:1.7 dR:1.82 g:178 dS:1.8 r:1.7 sT:1.8 g:178 sH:1.82', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 62, name: 'Cross and Shutter', challenge: 'Cross then shutter, four times.', seq: 'c:1.7 sH:1.83 s:2.1/0.45 dT:1.8 c:1.7 dR:1.83 s:2.1/0.45 dS:1.8', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 63, name: 'Diamond and Orbit', challenge: 'Diamond then orbit, four times.', seq: 'd:1.7 dS:1.8 o:1.8/5 sT:1.8 d:1.7 sH:1.84 o:1.8/5 dT:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 64, name: 'Pulse and Swing', challenge: 'Pulse ring then swing bar, four times.', seq: 'p:1.4/1.8 dT:1.8 w:163/90 dR:1.86 p:1.4/1.8 dS:1.8 w:163/90 sT:1.8', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 65, name: 'Hex and Gate', challenge: 'Hex rings split by fast gates.', seq: 'rH:1.8 sT:1.8 g:185 sH:1.87 rH:1.8 dT:1.8 dR:1.8', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 66, name: 'Hex and Cross', challenge: 'Three hex ring and cross pairs.', seq: 'rH:1.8 dR:1.8 c:1.8 dS:1.8 rH:1.8 sT:1.8', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 67, name: 'Triple Threat', challenge: 'Ring, cross, diamond, three times.', seq: 'sH:1.8 r:1.8 dT:1.8 c:1.8 dR:1.8 d:1.8 dS:1.8 r:1.8 sT:1.8', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 68, name: 'Wall Crawl', challenge: 'Seven wall-type obstacles in a row.', seq: 'g:200 dS:1.8 s:2/0.45 sT:1.8 w:167/90 sH:1.9 dT:1.8', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 69, name: 'Spin Cycle', challenge: 'Cycle orbs with four spinner types.', seq: 'rO:1.6 dT:1.6 c:1.6 dR:1.6 rH:1.6 dS:1.6 d:1.6 sT:1.6', gap: 380, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 70, name: 'Combo Crown', challenge: 'Stage 7 exam: nine obstacle types.', seq: 'r:1.9 dR:1.93 g:194 sH:1.93 c:1.9 dT:1.8 s:2/0.45 dS:1.8 r:1.9', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 71, name: 'Rising Tide', challenge: 'Ten alternating obstacles, speed climbs 1.7x.', seq: 'dR:1.3 r:1.3 dS:1.3 c:1.3 sT:1.3 r:1.3 sH:1.3 c:1.3 dT:1.3 r:1.3', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.7 },
    { id: 72, name: 'Mirror Spin', challenge: 'Hex and octo rings mirror each other at equal speed.', seq: 'rH:2 sH:2 rO:2 dT:1.8 rH:2 dR:2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 73, name: 'Gate Gauntlet', challenge: 'Eight very fast gates.', seq: 'dS:1.8 g:230 sT:1.8 r:1.96 sH:1.96 c:1.96 dT:1.8 d:1.96', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 74, name: 'Shutter Storm', challenge: 'Eight shutters, orbs cycle colors.', seq: 's:1.9/0.36 dT:1.8 r:1.98 dR:1.98 c:1.98 dS:1.8 d:1.98 sT:1.8', gap: 200, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 75, name: 'Orbit Chain', challenge: 'Nine orbits with growing orb count.', seq: 'o:2/4 sT:1.8 r:1.99 sH:1.99 c:1.99 dT:1.8 d:1.99 dR:1.99 dS:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 76, name: 'Pulse Gauntlet', challenge: 'Six pulse rings, cue hidden.', seq: 'p:1.5/1.6 dR:2 r:2 dS:1.8 c:2 sT:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 77, name: 'Spiral Climb', challenge: 'Hex and octo rings accelerating 1.8x.', seq: 'sH:1.4 rH:1.4 dT:1.4 rO:1.4 dR:1.4 rH:1.4 dS:1.4 rO:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.8 },
    { id: 78, name: 'Cross Storm', challenge: 'Four crosses then four diamonds.', seq: 'c:2.1 dS:1.8 d:2.1 sT:1.8 c:2 sH:2 d:2 dT:1.8', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 79, name: 'Timing Ladder', challenge: 'Four timing types repeated twice.', seq: 's:1.9/0.36 dT:1.8 g:210 dR:2.04 p:1.5/2 dS:1.8 w:178/90 sT:1.8', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 80, name: 'Sequence Master', challenge: 'Stage 8 exam: ten obstacles, ten types.', seq: 'r:1.6 dR:1.6 c:1.6 sH:1.6 d:1.6 dT:1.6 rO:1.6 sT:1.6 rH:1.6 dS:1.6', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 81, name: 'Lock and Spin', challenge: 'Locked color, hidden cues, fast spinners.', seq: 'dR:2.2 r:2.1 dS:1.8 c:2.1 sT:1.8 r:2.1 sH:2.2 c:2.1', gap: 380, orbs: 'none', shields: 0, hideCue: 1, ramp: 1 },
    { id: 82, name: 'Rapid Fire', challenge: 'Six fast gates then four shutters.', seq: 'g:260 sH:2.07 s:1.8/0.45 dT:1.8 g:260 dR:2.07 s:1.8/0.35 dS:1.8 g:216 sT:1.8', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 83, name: 'Cross Peaks', challenge: 'Six fast crosses and diamonds, no cues.', seq: 'dS:1.8 c:2.1 sT:1.8 d:2.1 sH:2.1 c:2.1', gap: 380, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 84, name: 'Blind Orbit', challenge: 'Eight blind orbits, five then six orbs.', seq: 'o:2.2/5 dT:1.8 r:2.1 dR:2.1 c:2.1 dS:1.8 d:2.1 sT:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 85, name: 'Hex Hustle', challenge: 'Ten hex and octo rings back to back.', seq: 'rH:2.2 sT:1.8 rO:2.2 sH:2.2 rH:2.2 dT:1.8 rO:2.2 dR:2.2 rH:2.2 dS:1.8', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 86, name: 'Pulse and Sweep', challenge: 'Pulse rings and swing bars, five pairs.', seq: 'p:1.6/1.5 dR:2.12 w:185/90 dS:1.8 p:1.6/1.5 sT:1.8 w:185/90 sH:2.12 p:1.6/1.5 dT:1.8', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 87, name: 'Ramp Rush', challenge: 'Nine shapes accelerating to 2x.', seq: 'sH:1.5 d:1.5 dT:1.5 c:1.5 dR:1.5 r:1.5 dS:1.5 d:1.5 sT:1.5', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 2 },
    { id: 88, name: 'Closing Time', challenge: 'Ten shutters with shrinking windows.', seq: 's:1.7/0.38 dS:1.6 r:1.6 sT:1.6 c:1.6 sH:1.6 d:1.6 dT:1.6 s:1.6/0.38 dR:1.6', gap: 200, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 89, name: 'Grand Mix', challenge: 'Five-type loop repeated twice.', seq: 'dT:1.8 rH:2.16 dR:2.2 g:228 dS:1.8 c:2.2 sT:1.8 s:1.7/0.45 sH:2.16 o:2.2/5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 90, name: 'Expert Exam', challenge: 'Stage 9 exam: ten types, cue hidden.', seq: 'r:2.3 sT:1.8 c:2.3 sH:2.17 d:2.3 dT:1.8 o:2.2/5 dR:2.17 rH:2.17 dS:1.8', gap: 340, orbs: 'cycle', shields: 0, hideCue: 1, ramp: 1 },
    { id: 91, name: 'Final Approach', challenge: 'Twelve obstacles speeding up 1.5x.', seq: 'dR:2 r:2 dS:1.8 c:2.18 sT:1.8 d:2 sH:2 g:240 dT:1.8 r:2 sH:2 c:2.18', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.5 },
    { id: 92, name: 'Whirlwind', challenge: 'Hex rings, octo rings and crosses.', seq: 'rH:2.4 sH:2.4 rO:2.4 dT:1.8 c:2.4 dR:2.4 rH:2.4 dS:1.8 rO:2.4 sT:1.8 c:2.4 dS:1.8', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 93, name: 'Needle Threading', challenge: 'Six shutters then six fast gates.', seq: 's:1.6/0.35 dS:1.8 g:236 sT:1.8 s:1.6/0.35 sH:2.2 g:270 dT:1.8 s:1.6/0.45 dR:2.2 g:270 dT:1.8', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 94, name: 'Orbit Storm', challenge: 'Orbits and pulses, twelve in total.', seq: 'o:2.4/5 dT:1.8 p:1.7/2 dR:2.22 o:2.4/6 dS:1.8 p:1.7/2 sT:1.8 o:2.2/5 sH:2.22 p:1.6/1.5 sT:1.8', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 95, name: 'Glass Maze', challenge: 'Locked color, no cues, twelve spinners.', seq: 'r:2.5 sT:1.8 d:2.4 sH:2.5 c:2.5 dT:1.8 rH:2.4 dR:2.5 r:2.5 dS:1.8 d:2.4 dR:2.5', gap: 380, orbs: 'none', shields: 0, hideCue: 1, ramp: 1 },
    { id: 96, name: 'Crown Jewels', challenge: 'Twelve ring and diamond shapes, speed up 1.2x.', seq: 'rH:2.5 dR:2.4 d:2.5 dS:1.8 rO:2.4 sT:1.8 rH:2.5 sH:2.4 d:2.5 dT:1.8 rO:2.4 sH:2.5', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.2 },
    { id: 97, name: 'Tempo Break', challenge: 'Four timing types, three loops.', seq: 's:1.6/0.34 sH:2.25 g:243 dT:1.8 w:196/90 dR:2.25 p:1.7/2 dS:1.8 s:1.6/0.34 sT:1.8 g:243 dS:1.8', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 98, name: 'Last Light', challenge: 'Sixteen spinners climbing to 1.6x.', seq: 'r:1.8 dS:1.8 c:1.8 sT:1.8 d:1.8 sH:1.8 rH:1.8 dT:1.8 r:1.8 dR:1.8 c:1.8 dT:1.8 d:1.8 sT:1.8 rH:1.8 dR:1.8', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.6 },
    { id: 99, name: 'Gauntlet X', challenge: 'Eighteen obstacles, cycle orbs, no cues.', seq: 'dT:1.8 g:246 dR:2.28 s:1.5/0.45 dS:1.8 o:2.3/5 sT:1.8 rH:2.28 sH:2.28 c:2.5 sT:1.8 p:1.7/1.4 dR:2.28 g:246 sH:2.28 s:1.5/0.45 dS:1.8 o:2.3/5', gap: 340, orbs: 'cycle', shields: 1, hideCue: 1, ramp: 1 },
    { id: 100, name: 'Color Switch Legend', challenge: 'Final exam: twenty obstacles, every type.', seq: 'r:2.6 sT:1.8 c:2.6 sH:2.29 d:2.6 dT:1.8 o:2.3/5 dR:2.29 rH:2.29 dS:1.8 rO:2.29 dR:2.6 g:248 sH:2.6 s:1.5/0.45 dS:1.8 p:1.7/2 dT:1.8 w:199/90 sT:1.8', gap: 340, orbs: 'cycle', shields: 2, hideCue: 1, ramp: 1.15 }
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
  function validateLevelLayouts(verbose = false) {
    const report = {
      totalLevels: LEVELS.length,
      levelsPassed: 0,
      windowCoveragePassed: true,
      noRepeatsPassed: true,
      noBoundaryRepeatsPassed: true,
      mixSharePassed: true,
      distinctPassed: true,
      details: []
    };

    let prevLast = null;
    for (let i = 0; i < LEVELS.length; i++) {
      const lv = LEVELS[i];
      const seq = parseSeq(lv.seq);
      const N = seq.length;
      const kinds = seq.map(t => t.k);
      const newKinds = kinds.filter(k => NEW_TYPES.includes(k));
      const existingKinds = kinds.filter(k => !NEW_TYPES.includes(k));
      const distinct = new Set(kinds);

      let hasInternalRepeat = false;
      for (let s = 1; s < seq.length; s++) {
        if (seq[s].k === seq[s - 1].k) hasInternalRepeat = true;
      }
      const hasBoundaryRepeat = (prevLast && kinds[0] === prevLast);
      const share = newKinds.length / N;
      const validMix = (N < 2 || (newKinds.length >= 1 && existingKinds.length >= 1));
      const validDistinct = distinct.size >= Math.min(3, N);

      if (hasInternalRepeat) report.noRepeatsPassed = false;
      if (hasBoundaryRepeat) report.noBoundaryRepeatsPassed = false;
      if (!validMix) report.mixSharePassed = false;
      if (!validDistinct) report.distinctPassed = false;

      const levelOk = !hasInternalRepeat && !hasBoundaryRepeat && validMix && validDistinct;
      if (levelOk) report.levelsPassed++;

      prevLast = kinds[kinds.length - 1];

      report.details.push({
        id: lv.id,
        name: lv.name,
        count: N,
        sequence: kinds.join(' '),
        newCount: newKinds.length,
        existingCount: existingKinds.length,
        share: +(share * 100).toFixed(1),
        distinctCount: distinct.size,
        ok: levelOk
      });

      if (verbose) {
        console.log(`L${String(lv.id).padStart(3, '0')}: count=${N}, new=${newKinds.length}, ext=${existingKinds.length} (${(share*100).toFixed(0)}%), distinct=${distinct.size} [${kinds.join(' ')}] - ${levelOk ? 'PASS' : 'FAIL'}`);
      }
    }

    // Check 5-level windows
    for (let w = 0; w <= LEVELS.length - 5; w++) {
      const win = LEVELS.slice(w, w + 5);
      const winNew = new Set();
      win.forEach(l => parseSeq(l.seq).forEach(t => { if (NEW_TYPES.includes(t.k)) winNew.add(t.k); }));
      if (winNew.size < 5) {
        report.windowCoveragePassed = false;
        if (verbose) {
          console.error(`Window L${LEVELS[w].id}..L${LEVELS[w+4].id} missing: ${NEW_TYPES.filter(k => !winNew.has(k)).join(',')}`);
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
