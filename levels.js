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
 * Level fields: gap = base spacing px (clamped up to minGap per pair), orbs = 'rand'|'none'|'cycle',
 *   shields = pickups placed, hideCue = 1 hides the matching-color indicator, ramp = final speed multiplier (linear across the sequence).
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
  const KIND_NAMES = { r: 'Color Ring', rH: 'Hex Ring', rO: 'Octo Ring', p: 'Pulse Ring', c: 'Rotating Cross', d: 'Diamond Frame', g: 'Color Gate', w: 'Swing Bar', s: 'Color Shutter', o: 'Orbit Orbs' };
  // Half-extent (px) of each kind's collision zone along the vertical lane.
  const EXT = { r: 134, rH: 134, rO: 134, p: 136, c: 124, d: 133, g: 22, w: 22, s: 22, o: 116 };
  const LEVELS = [
    { id: 1, name: 'First Steps', challenge: 'Learn basic color matching and timing.', seq: 'r:1.1 r:1.1 r:1.1', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 2, name: 'Match Up', challenge: 'Pass four slow rings with one color.', seq: 'r:1.15 r:1.15 r:1.15 r:1.15', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 3, name: 'Switch It Up', challenge: 'First color-swap orbs between rings.', seq: 'r:1.15 r:1.15 r:1.15 r:1.15 r:1.15', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 4, name: 'Back and Forth', challenge: 'Read rings that alternate spin direction.', seq: 'r:1.2 r:1.2 r:1.2 r:1.2 r:1.2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 5, name: 'Gate Keeper', challenge: 'Meet the sliding color gate.', seq: 'g:70 g:70 g:75 r:1.2 r:1.2', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 6, name: 'Slow Slide', challenge: 'Mix gates and rings at gentle speed.', seq: 'g:70 g:80 r:1.2 g:90 r:1.2', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 7, name: 'Shield Up', challenge: 'Collect a shield and survive one mistake.', seq: 'r:1.2 r:1.2 r:1.2 r:1.2 r:1.2 r:1.2', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 8, name: 'Ring and Gate', challenge: 'Alternate between two obstacle types.', seq: 'r:1.2 g:90 r:1.2 g:90 r:1.25 g:95', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 9, name: 'Warm-Up Run', challenge: 'Longer run with steady rhythm.', seq: 'r:1.25 g:95 r:1.25 g:100 r:1.3 g:100 r:1.3', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 10, name: 'Foundations Finale', challenge: 'Stage 1 exam: rings and gates together.', seq: 'r:1.25 r:1.25 g:100 r:1.3 g:105 r:1.35 g:105 r:1.35', gap: 320, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 11, name: 'Crossroads', challenge: 'First rotating cross: take the matching arm.', seq: 'c:.9 c:.9 c:.95 r:1.05 r:1.05', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 12, name: 'Four Arms', challenge: 'Five crosses with alternating spin.', seq: 'c:1 c:1 c:1 c:1 c:1', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 13, name: 'Diamond Dust', challenge: 'First diamond frame: match the edge.', seq: 'd:.9 d:.9 d:.9 d:.9', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 14, name: 'Frame Game', challenge: 'Diamonds and rings back to back.', seq: 'd:1 r:1.1 d:1 r:1.1 d:1.05', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 15, name: 'Hexa Wheel', challenge: 'Six-arc ring with repeated colors.', seq: 'rH:1 rH:1 rH:1 rH:1', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 16, name: 'Octo Wheel', challenge: 'First eight-arc ring: narrower arcs.', seq: 'rO:.9 rO:.9 rO:.9', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 17, name: 'Reverse Gear', challenge: 'Crosses and rings flip direction each time.', seq: 'c:1.2 r:1.2 c:1.25 r:1.25 c:1.3 r:1.3', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 18, name: 'Spin Mix', challenge: 'Ring, cross and diamond rotate in rotation.', seq: 'r:1.2 c:1.2 d:1.1 r:1.2 c:1.3 d:1.2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 19, name: 'Spin Duo', challenge: 'Hex and octo rings alternate with crosses.', seq: 'rH:1.1 c:1.2 rO:1.2 c:1.3', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 20, name: 'Spinner Showcase', challenge: 'Every rotating type in one run.', seq: 'rH:1.2 rO:1.2 c:1.3 d:1.2 rO:1.3 r:1.3', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 21, name: 'Slide Show', challenge: 'Five faster gates in quick succession.', seq: 'g:110 g:110 g:110 g:110 g:110', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 22, name: 'Wave Rider', challenge: 'First swing bar: it slows at each turn.', seq: 'w:100/90 w:100/90 w:100/90 w:100/90', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 23, name: 'Pendulum', challenge: 'Five wide swings, pick your moment.', seq: 'w:110/85 w:110/85 w:110/85 w:110/85 w:110/85', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 24, name: 'Orbit Intro', challenge: 'Colored orbs circle the lane; slip between them.', seq: 'o:1.1/4 o:1.1/4 o:1.1/4 o:1.1/4', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 25, name: 'Orbit and Slide', challenge: 'Orbits and gates trade places.', seq: 'o:1.2/4 g:120 o:1.2/4 g:130 o:1.3/4', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 26, name: 'Swing Set', challenge: 'Swings and gates, three of each kind.', seq: 'w:100/90 g:120 w:110/100 g:130 w:120/110', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 27, name: 'Moving Mix', challenge: 'Gate, swing, orbit and ring together.', seq: 'g:120 w:110/100 o:1.2/4 r:1.2 g:130 w:110/100', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 28, name: 'Crowded Orbit', challenge: 'Five and six orbs on the same circle.', seq: 'o:1.3/5 o:1.3/5 o:1.3/5 o:1.4/6 o:1.4/6', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 29, name: 'Slide and Spin', challenge: 'Fast gates between spinning shapes.', seq: 'r:1.3 g:140 c:1.3 g:150 d:1.3 g:160', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 30, name: 'Mover Master', challenge: 'Eight moving obstacles with one shield.', seq: 'g:140 w:120/85 o:1.4/4 r:1.4 g:150 w:130/85 o:1.4/5 c:1.4', gap: 320, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 31, name: 'First Shutter', challenge: 'Pass only when the shutter opens or matches.', seq: 's:3.2/.55 s:3.2/.55 s:3.2/.55 s:3.2/.55', gap: 240, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 32, name: 'Pulse Check', challenge: 'Ring breathes in and out as it spins.', seq: 'p:1/2.4 p:1/2.4 p:1/2.4', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 33, name: 'Door Dance', challenge: 'Shutters and gates alternate.', seq: 's:2.8/.5 g:130 s:2.8/.5 g:140 s:2.6/.5', gap: 230, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 34, name: 'Heartbeat', challenge: 'Pulsing rings between plain rings.', seq: 'p:1.1/2.2 r:1.3 p:1.2/2 r:1.4 p:1.2/2', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 35, name: 'Color Gate', challenge: 'Six shutters whose closed color keeps changing.', seq: 's:2.6/.45 s:2.6/.45 s:2.6/.45 s:2.6/.45 s:2.6/.45 s:2.6/.45', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 36, name: 'Narrow Window', challenge: 'Shutters with short open windows.', seq: 's:2.4/.4 s:2.4/.4 s:2.4/.4 s:2.4/.4 s:2.4/.4', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 37, name: 'Tight Rhythm', challenge: 'Shutters and pulses in a fixed beat.', seq: 's:2.6/.45 p:1.2/2 s:2.4/.45 p:1.3/1.9 s:2.4/.45 p:1.3/1.9', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 38, name: 'Blind Match', challenge: 'Match cues hidden: read the colors yourself.', seq: 'r:1.5 c:1.5 d:1.4 r:1.5 c:1.5 d:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 39, name: 'Pulse and Shutter', challenge: 'Pulses and shutters alternate.', seq: 'p:1.3/2 s:2.4/.45 p:1.3/2 s:2.4/.45 p:1.4/1.9', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 40, name: 'Timing Test', challenge: 'Eight different timing obstacles.', seq: 's:2.4/.4 p:1.3/1.9 g:150 c:1.5 s:2.2/.4 w:140/85 d:1.5 r:1.6', gap: 300, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 41, name: 'Hex Run', challenge: 'Five hexagon-style rings.', seq: 'rH:1.4 rH:1.4 rH:1.4 rH:1.4 rH:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 42, name: 'Octo Spin', challenge: 'Eight-arc rings with narrow arcs.', seq: 'rO:1.4 rO:1.4 rO:1.4 rO:1.4 rO:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 43, name: 'Diamond Tunnel', challenge: 'Six diamonds form a color tunnel.', seq: 'd:1.3 d:1.3 d:1.3 d:1.3 d:1.3 d:1.3', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 44, name: 'Staircase', challenge: 'Five gates that speed up step by step.', seq: 'g:100 g:130 g:160 g:190 g:220', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 45, name: 'Wave Wall', challenge: 'Six narrow swing bars form a wave.', seq: 'w:140/80 w:140/80 w:140/80 w:140/80 w:140/80 w:140/80', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 46, name: 'Nested Shapes', challenge: 'Round rings alternate with diamond frames.', seq: 'rH:1.4 d:1.4 rO:1.5 d:1.5 rH:1.6', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 47, name: 'Staggered Blocks', challenge: 'Shutters and gates in a staggered row.', seq: 's:2.2/.4 g:140 s:2.2/.4 g:150 s:2.2/.4 g:160 s:2.2/.4', gap: 220, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 48, name: 'Crystal Path', challenge: 'Hex, diamond and octo shapes in sequence.', seq: 'rH:1.5 d:1.4 rO:1.5 d:1.4 rH:1.6 d:1.5', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 49, name: 'Orbital Frames', challenge: 'Orbit circles guard each diamond.', seq: 'o:1.5/5 d:1.4 o:1.6/5 d:1.5 o:1.6/6 d:1.5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 50, name: 'Shape Shifter', challenge: 'Stage 5 exam: every shape family once.', seq: 'rH:1.5 p:1.5/2 rO:1.6 d:1.5 c:1.6 w:150/90 s:2.2/.4 o:1.6/5', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 51, name: 'No Switch', challenge: 'No orbs: keep your starting color.', seq: 'r:1.7 c:1.6 r:1.7 c:1.6 r:1.7', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 52, name: 'Cycle Orbs', challenge: 'Orbs now change color in a fixed order.', seq: 'r:1.7 d:1.6 r:1.7 d:1.6 r:1.8 d:1.6', gap: 360, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 53, name: 'Speed Climb', challenge: 'Eight rings that accelerate to 1.6x.', seq: 'r:1.4 r:1.4 r:1.4 r:1.4 r:1.4 r:1.4 r:1.4 r:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.6 },
    { id: 54, name: 'Blind Cross', challenge: 'Six crosses with the match cue hidden.', seq: 'c:1.7 c:1.7 c:1.7 c:1.7 c:1.7 c:1.7', gap: 380, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 55, name: 'Pulse Storm', challenge: 'Six fast pulsing rings.', seq: 'p:1.3/1.8 p:1.3/1.8 p:1.3/1.8 p:1.3/1.8 p:1.4/1.7 p:1.4/1.7', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 56, name: 'Shutter Chain', challenge: 'Seven shutters with cycling orb colors.', seq: 's:2/.38 s:2/.38 s:2/.38 s:2/.38 s:2/.38 s:2/.38 s:2/.38', gap: 210, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 57, name: 'Gate Sprint', challenge: 'Seven fast gates, no time to think.', seq: 'g:200 g:200 g:200 g:200 g:230 g:230 g:230', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 58, name: 'Locked Octo', challenge: 'Six fast octo rings with locked color.', seq: 'rO:1.7 rO:1.7 rO:1.7 rO:1.7 rO:1.8 rO:1.8', gap: 380, orbs: 'none', shields: 0, hideCue: 0, ramp: 1 },
    { id: 59, name: 'Orbit Maze', challenge: 'Orbits accelerate across six circles.', seq: 'o:1.8/4 o:1.8/4 o:1.8/4 o:1.8/5 o:1.8/5 o:1.8/5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.3 },
    { id: 60, name: 'Advanced Trial', challenge: 'Stage 6 exam: cycle orbs and mixed hazards.', seq: 'r:1.8 s:2/.38 c:1.8 g:210 d:1.7 p:1.4/1.7 rH:1.8 w:160/90', gap: 340, orbs: 'cycle', shields: 1, hideCue: 0, ramp: 1 },
    { id: 61, name: 'Ring and Gate II', challenge: 'Four fast ring-then-gate pairs.', seq: 'r:1.7 g:200 r:1.7 g:200 r:1.7 g:200 r:1.7 g:200', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 62, name: 'Cross and Shutter', challenge: 'Cross then shutter, four times.', seq: 'c:1.7 s:2/.38 c:1.7 s:2/.38 c:1.7 s:2/.38 c:1.7 s:2/.38', gap: 260, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 63, name: 'Diamond and Orbit', challenge: 'Diamond then orbit, four times.', seq: 'd:1.7 o:1.8/5 d:1.7 o:1.8/5 d:1.7 o:1.8/5 d:1.7 o:1.8/5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 64, name: 'Pulse and Swing', challenge: 'Pulse ring then swing bar, four times.', seq: 'p:1.4/1.8 w:160/90 p:1.4/1.8 w:160/90 p:1.4/1.8 w:160/90 p:1.4/1.8 w:160/90', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 65, name: 'Hex and Gate', challenge: 'Hex rings split by fast gates.', seq: 'rH:1.8 g:210 rH:1.8 g:210 rH:1.8 g:210 rH:1.8', gap: 320, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 66, name: 'Hex and Cross', challenge: 'Three hex ring and cross pairs.', seq: 'rH:1.8 c:1.8 rH:1.8 c:1.8 rH:1.8 c:1.8', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 67, name: 'Triple Threat', challenge: 'Ring, cross, diamond, three times.', seq: 'r:1.8 c:1.8 d:1.8 r:1.8 c:1.8 d:1.8 r:1.8 c:1.8 d:1.8', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 68, name: 'Wall Crawl', challenge: 'Seven wall-type obstacles in a row.', seq: 'g:200 s:2/.38 w:150/90 g:210 s:2/.36 w:160/90 g:220', gap: 200, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 69, name: 'Spin Cycle', challenge: 'Cycle orbs with four spinner types.', seq: 'rO:1.8 c:1.9 rH:1.8 d:1.8 rO:1.8 c:1.9 rH:1.8 d:1.8', gap: 380, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 70, name: 'Combo Crown', challenge: 'Stage 7 exam: nine obstacle types.', seq: 'r:1.9 g:220 c:1.9 s:1.9/.36 d:1.9 w:170/85 rH:1.9 p:1.4/1.7 o:1.9/5', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 71, name: 'Rising Tide', challenge: 'Ten alternating obstacles, speed climbs 1.7x.', seq: 'r:1.3 c:1.3 r:1.3 c:1.3 r:1.3 c:1.3 r:1.3 c:1.3 r:1.3 c:1.3', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.7 },
    { id: 72, name: 'Mirror Spin', challenge: 'Hex and octo rings mirror each other at equal speed.', seq: 'rH:2 rO:2 rH:2 rO:2 rH:2 rO:2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 73, name: 'Gate Gauntlet', challenge: 'Eight very fast gates.', seq: 'g:230 g:230 g:230 g:230 g:230 g:230 g:230 g:230', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 74, name: 'Shutter Storm', challenge: 'Eight shutters, orbs cycle colors.', seq: 's:1.9/.36 s:1.9/.36 s:1.9/.36 s:1.9/.36 s:1.9/.36 s:1.9/.36 s:1.9/.36 s:1.9/.36', gap: 200, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 75, name: 'Orbit Chain', challenge: 'Nine orbits with growing orb count.', seq: 'o:2/4 o:2.1/5 o:2.1/6 o:2/4 o:2.1/5 o:2.1/6 o:2/4 o:2.1/5 o:2.1/6', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 76, name: 'Pulse Gauntlet', challenge: 'Six pulse rings, cue hidden.', seq: 'p:1.5/1.6 p:1.5/1.6 p:1.5/1.6 p:1.5/1.6 p:1.5/1.6 p:1.5/1.6', gap: 340, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 77, name: 'Spiral Climb', challenge: 'Hex and octo rings accelerating 1.8x.', seq: 'rH:1.4 rO:1.4 rH:1.4 rO:1.4 rH:1.4 rO:1.4 rH:1.4 rO:1.4', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1.8 },
    { id: 78, name: 'Cross Storm', challenge: 'Four crosses then four diamonds.', seq: 'c:2.1 c:2.1 c:2.1 c:2.1 d:2 d:2 d:2 d:2', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 79, name: 'Timing Ladder', challenge: 'Four timing types repeated twice.', seq: 's:1.9/.36 g:230 p:1.5/1.6 w:170/85 s:1.9/.36 g:230 p:1.5/1.6 w:170/85', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 80, name: 'Sequence Master', challenge: 'Stage 8 exam: ten obstacles, ten types.', seq: 'r:2 c:2 d:2 rO:2.1 rH:2 g:240 s:1.8/.35 p:1.5/1.6 w:170/85 o:2.1/5', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 81, name: 'Lock and Spin', challenge: 'Locked color, hidden cues, fast spinners.', seq: 'r:2.2 c:2.1 r:2.2 c:2.1 r:2.2 c:2.1 r:2.2 c:2.1', gap: 380, orbs: 'none', shields: 0, hideCue: 1, ramp: 1 },
    { id: 82, name: 'Rapid Fire', challenge: 'Six fast gates then four shutters.', seq: 'g:260 g:260 g:260 g:260 g:260 g:260 s:1.8/.35 s:1.8/.35 s:1.8/.35 s:1.8/.35', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 83, name: 'Cross Peaks', challenge: 'Six fast crosses and diamonds, no cues.', seq: 'c:2.1 d:2.1 c:2.1 d:2.1 c:2.1 d:2.1', gap: 380, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 84, name: 'Blind Orbit', challenge: 'Eight blind orbits, five then six orbs.', seq: 'o:2.2/5 o:2.2/5 o:2.2/5 o:2.2/5 o:2.2/6 o:2.2/6 o:2.2/6 o:2.2/6', gap: 340, orbs: 'rand', shields: 0, hideCue: 1, ramp: 1 },
    { id: 85, name: 'Hex Hustle', challenge: 'Ten hex and octo rings back to back.', seq: 'rH:2.2 rO:2.2 rH:2.2 rO:2.2 rH:2.2 rO:2.2 rH:2.2 rO:2.2 rH:2.2 rO:2.2', gap: 360, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 86, name: 'Pulse and Sweep', challenge: 'Pulse rings and swing bars, five pairs.', seq: 'p:1.6/1.5 w:180/80 p:1.6/1.5 w:180/80 p:1.6/1.5 w:180/80 p:1.6/1.5 w:180/80 p:1.6/1.5 w:180/80', gap: 300, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 87, name: 'Ramp Rush', challenge: 'Nine shapes accelerating to 2x.', seq: 'd:1.5 c:1.5 r:1.5 d:1.5 c:1.5 r:1.5 d:1.5 c:1.5 r:1.5', gap: 380, orbs: 'rand', shields: 0, hideCue: 0, ramp: 2 },
    { id: 88, name: 'Closing Time', challenge: 'Ten shutters with shrinking windows.', seq: 's:1.7/.34 s:1.7/.34 s:1.7/.34 s:1.7/.34 s:1.7/.34 s:1.7/.34 s:1.6/.33 s:1.6/.33 s:1.6/.33 s:1.6/.33', gap: 200, orbs: 'cycle', shields: 0, hideCue: 0, ramp: 1 },
    { id: 89, name: 'Grand Mix', challenge: 'Five-type loop repeated twice.', seq: 'rH:2.2 g:250 c:2.2 s:1.7/.34 o:2.2/5 rH:2.2 g:250 c:2.2 s:1.7/.34 o:2.2/5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 90, name: 'Expert Exam', challenge: 'Stage 9 exam: ten types, cue hidden.', seq: 'r:2.3 c:2.3 d:2.3 o:2.3/5 rH:2.3 rO:2.3 g:260 s:1.6/.33 p:1.6/1.5 w:190/80', gap: 340, orbs: 'cycle', shields: 0, hideCue: 1, ramp: 1 },
    { id: 91, name: 'Final Approach', challenge: 'Twelve obstacles speeding up 1.5x.', seq: 'r:2 c:2 d:2 g:240 r:2 c:2 d:2 g:240 r:2 c:2 d:2 g:240', gap: 340, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.5 },
    { id: 92, name: 'Whirlwind', challenge: 'Hex rings, octo rings and crosses.', seq: 'rH:2.4 rH:2.4 rH:2.4 rH:2.4 rO:2.4 rO:2.4 rO:2.4 rO:2.4 c:2.4 c:2.4 c:2.4 c:2.4', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1 },
    { id: 93, name: 'Needle Threading', challenge: 'Six shutters then six fast gates.', seq: 's:1.6/.35 s:1.6/.35 s:1.6/.35 s:1.6/.35 s:1.6/.35 s:1.6/.35 g:270 g:270 g:270 g:270 g:270 g:270', gap: 190, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 94, name: 'Orbit Storm', challenge: 'Orbits and pulses, twelve in total.', seq: 'o:2.4/5 o:2.4/5 o:2.4/5 o:2.4/5 o:2.4/6 o:2.4/6 o:2.4/6 o:2.4/6 p:1.6/1.5 p:1.6/1.5 p:1.6/1.5 p:1.6/1.5', gap: 340, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 95, name: 'Glass Maze', challenge: 'Locked color, no cues, twelve spinners.', seq: 'r:2.5 d:2.4 c:2.4 rH:2.5 r:2.5 d:2.4 c:2.4 rH:2.5 r:2.5 d:2.4 c:2.4 rH:2.5', gap: 380, orbs: 'none', shields: 0, hideCue: 1, ramp: 1 },
    { id: 96, name: 'Crown Jewels', challenge: 'Twelve ring and diamond shapes, speed up 1.2x.', seq: 'rH:2.5 d:2.4 rO:2.5 rH:2.5 d:2.4 rO:2.5 rH:2.5 d:2.4 rO:2.5 rH:2.5 d:2.4 rO:2.5', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.2 },
    { id: 97, name: 'Tempo Break', challenge: 'Four timing types, three loops.', seq: 's:1.6/.34 g:270 w:200/80 p:1.6/1.5 s:1.6/.34 g:270 w:200/80 p:1.6/1.5 s:1.6/.34 g:270 w:200/80 p:1.6/1.5', gap: 280, orbs: 'rand', shields: 0, hideCue: 0, ramp: 1 },
    { id: 98, name: 'Last Light', challenge: 'Sixteen spinners climbing to 1.6x.', seq: 'r:1.8 c:1.8 d:1.8 rH:1.8 r:1.8 c:1.8 d:1.8 rH:1.8 r:1.8 c:1.8 d:1.8 rH:1.8 r:1.8 c:1.8 d:1.8 rH:1.8', gap: 380, orbs: 'rand', shields: 1, hideCue: 0, ramp: 1.6 },
    { id: 99, name: 'Gauntlet X', challenge: 'Eighteen obstacles, cycle orbs, no cues.', seq: 'g:270 s:1.6/.34 o:2.4/5 rH:2.5 c:2.6 p:1.7/1.4 g:270 s:1.6/.34 o:2.4/5 rH:2.5 c:2.6 p:1.7/1.4 g:270 s:1.6/.34 o:2.4/5 rH:2.5 c:2.6 p:1.7/1.4', gap: 340, orbs: 'cycle', shields: 1, hideCue: 1, ramp: 1 },
    { id: 100, name: 'Color Switch Legend', challenge: 'Final exam: twenty obstacles, every type.', seq: 'r:2.6 c:2.6 d:2.6 o:2.4/5 rH:2.6 rO:2.6 g:280 s:1.6/.34 p:1.7/1.4 w:200/75 o:2.4/6 r:2.6 c:2.6 d:2.6 o:2.4/5 rH:2.6 rO:2.6 g:280 s:1.6/.34 p:1.7/1.4', gap: 340, orbs: 'cycle', shields: 2, hideCue: 1, ramp: 1.15 }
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
  function minGap(kindA, kindB) { return EXT[kindA] + EXT[kindB] + 76; }
  const api = { STAGES: STAGES, KIND_NAMES: KIND_NAMES, EXT: EXT, LEVELS: LEVELS, parseSeq: parseSeq, minGap: minGap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSA_CAMPAIGN = api;
})(typeof window !== 'undefined' ? window : globalThis);