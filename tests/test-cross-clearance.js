// tests/test-cross-clearance.js
// Verification suite for Rotating Cross Obstacle Clearance & Geometry

const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const C = require('../levels.js');

console.log('===============================================================');
console.log('ROTATING CROSS CLEARANCE & GEOMETRY VERIFICATION');
console.log('===============================================================\n');

// 1. Inspect source file index.html
const html = fs.readFileSync('index.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  console.error('FAIL: No script tag found in index.html');
  process.exit(1);
}
const code = scriptMatch[1];

// Setup headless browser mock
const mockStorage = {};
const mockWindow = {
  innerWidth: 390,
  innerHeight: 844,
  visualViewport: { width: 390, height: 844, addEventListener: () => {}, removeEventListener: () => {} },
  addEventListener: () => {},
  removeEventListener: () => {},
  matchMedia: () => ({ matches: false }),
  location: { search: '?test=1' },
  CSA_CAMPAIGN: C
};

const mockDocument = {
  documentElement: { classList: { add: () => {}, remove: () => {} } },
  querySelector: () => ({ offsetHeight: 62 }),
  getElementById: () => ({ scrollIntoView: () => {} }),
  addEventListener: () => {},
  removeEventListener: () => {}
};

const mockCtx = {
  setTransform: () => {}, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
  fillRect: () => {}, strokeRect: () => {}, beginPath: () => {}, closePath: () => {},
  arc: () => {}, moveTo: () => {}, lineTo: () => {}, stroke: () => {}, fill: () => {},
  save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
  setLineDash: () => {}, fillText: () => {}, rect: () => {}
};

const mockCanvas = {
  getContext: () => mockCtx,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
  width: 390, height: 844, style: {}
};

const mockReact = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useRef: (init) => ({ current: init === null ? mockCanvas : init }),
  useEffect: (fn) => fn(),
  useCallback: (fn) => fn
};

const mockReactDOM = {
  createRoot: () => ({
    render: (element) => {
      if (element && typeof element.type === 'function') {
        element.type();
      }
    }
  })
};

const sandbox = {
  window: mockWindow,
  document: mockDocument,
  navigator: { maxTouchPoints: 0 },
  React: mockReact,
  ReactDOM: mockReactDOM,
  localStorage: {
    getItem: (k) => mockStorage[k] || null,
    setItem: (k, v) => { mockStorage[k] = v; },
    removeItem: (k) => { delete mockStorage[k]; }
  },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  AudioContext: function() {
    return {
      state: 'running', currentTime: 0,
      createOscillator: () => ({ connect: () => {}, start: () => {}, stop: () => {}, frequency: { value: 0 } }),
      createGain: () => ({ connect: () => {}, gain: { value: 0, exponentialRampToValueAtTime: () => {} } }),
      destination: {}
    };
  },
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  console
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('levels.js', 'utf8'), sandbox);
vm.runInContext(code, sandbox);

const csa = sandbox.window.__csa;
assert(csa, 'window.__csa must exist');
assert(typeof csa.computeCrossGeometry === 'function', 'computeCrossGeometry must be exposed on __csa');

// --- CHECK 1: Constants & Clearance Math ---
console.log('--- CHECK 1: Constants & Clearance Math ---');
assert(code.includes('CENTER_CLEARANCE_MARGIN'), 'CENTER_CLEARANCE_MARGIN constant must exist');
assert(code.includes('MIN_CENTER_GAP'), 'MIN_CENTER_GAP constant must exist');
assert(code.includes('DEBUG_CROSS_CENTER'), 'DEBUG_CROSS_CENTER constant must exist');

const geomStd = csa.computeCrossGeometry(9.5, 1.0, false);
const geomEasy = csa.computeCrossGeometry(9.5, 1.0, true);

console.log('Standard Mode Cross Geometry:', geomStd);
console.log('Easy Mode Cross Geometry:', geomEasy);

const R = 9.5;
const D = R * 2; // 19
const CENTER_CLEARANCE_MARGIN = 1.6 * R; // 15.2
const MIN_CENTER_GAP = R + CENTER_CLEARANCE_MARGIN; // 24.7 (2.6 * R)
const CLEARANCE_MARGIN = 0.6 * R; // 5.7
const MIN_GAP = D + 2 * CLEARANCE_MARGIN; // 30.4

assert(geomStd.innerOffset >= MIN_CENTER_GAP, `Standard innerOffset (${geomStd.innerOffset}) must be >= MIN_CENTER_GAP (${MIN_CENTER_GAP})`);
assert(geomEasy.innerOffset >= MIN_CENTER_GAP, `Easy innerOffset (${geomEasy.innerOffset}) must be >= MIN_CENTER_GAP (${MIN_CENTER_GAP})`);
assert(geomStd.innerOffset === 36, `Standard innerOffset should be 36px, got ${geomStd.innerOffset}`);
assert(geomStd.gapWidth >= MIN_GAP, `Standard gapWidth (${geomStd.gapWidth}) must be >= MIN_GAP (${MIN_GAP})`);
assert(geomEasy.gapWidth >= MIN_GAP, `Easy gapWidth (${geomEasy.gapWidth}) must be >= MIN_GAP (${MIN_GAP})`);
assert(geomStd.armThickness >= 1.2 * R, `Arm thickness (${geomStd.armThickness}) must be >= 1.2 * R (${1.2 * R})`);
assert(geomStd.armLength >= 2 * geomStd.armThickness, `Arm length (${geomStd.armLength}) must be >= 2 * armThickness (${2 * geomStd.armThickness})`);

console.log(`PASS: innerOffset (${geomStd.innerOffset}px) >= MIN_CENTER_GAP (${MIN_CENTER_GAP.toFixed(2)}px)`);
console.log(`PASS: gapWidth (${geomStd.gapWidth.toFixed(2)}px) >= MIN_GAP (${MIN_GAP.toFixed(2)}px)`);
console.log(`PASS: armThickness (${geomStd.armThickness}px) >= 1.2 * R (${(1.2 * R).toFixed(2)}px)`);
console.log(`PASS: armLength (${geomStd.armLength}px) >= 2 * armThickness (${2 * geomStd.armThickness}px)`);

// --- CHECK 2: Central Opening Clearance ---
console.log('\n--- CHECK 2: Central Opening Clearance ---');
const centerRadius = geomStd.innerOffset;
const centerDiameter = centerRadius * 2;
const freeTravelFromCenter = centerRadius - R;
console.log(`Central Opening Radius: ${centerRadius}px, Diameter: ${centerDiameter}px, Ball Diameter: ${D}px`);
console.log(`Free Travel beyond Ball Edge: ${freeTravelFromCenter.toFixed(2)}px (required margin: ${CENTER_CLEARANCE_MARGIN.toFixed(2)}px)`);
assert(centerDiameter >= D, `Central opening diameter (${centerDiameter}) must fit the ball (${D})`);
assert(freeTravelFromCenter >= CENTER_CLEARANCE_MARGIN, 'Free travel from pivot must exceed CENTER_CLEARANCE_MARGIN');
console.log('PASS: Central opening leaves completely unobstructed circular opening around pivot.');

// --- CHECK 3: Total Outer Extent & Game Area Fit ---
console.log('\n--- CHECK 3: Total Outer Extent & Game Area Fit ---');
console.log(`Outer Tip Radius: ${geomStd.outerRadius}px (Total Diameter: ${geomStd.outerRadius * 2}px)`);
assert(geomStd.outerRadius * 2 < 360, 'Cross must fit inside horizontal screen width (360px)');
assert(Math.abs(geomStd.outerRadius - 96) <= 2, 'Outer reach preserves ~96px boundary of original design');
console.log('PASS: Cross fits cleanly within playfield bounds');

// --- CHECK 4: Code Architecture & KINDS mapping ---
console.log('\n--- CHECK 4: KINDS Definition & DEBUG Flag ---');
assert(code.includes('cross: {') && code.includes('KINDS.c = KINDS.cross;'), 'KINDS.cross and KINDS.c alias must exist');
assert(code.includes('DEBUG_CROSS_COLLISION'), 'DEBUG_CROSS_COLLISION flag must exist');
assert(code.includes('DEBUG_CROSS_CENTER'), 'DEBUG_CROSS_CENTER flag must exist');
console.log('PASS: KINDS.cross and KINDS.c unified with DEBUG_CROSS_CENTER and DEBUG_CROSS_COLLISION flags');

// --- CHECK 5: Collision Tests at Center and Arms Across Angles ---
console.log('\n--- CHECK 5: Collision Behavior (Center Free Passage & Mismatch Fatal) ---');
csa.startLevel(81);
const s = csa.getState();
const crossObs = s.obs.find(o => o.kind === 'c' || o.type === 'cross');
assert(crossObs, 'Level 81 must contain a cross obstacle');

const testAngles = [0, 15, 30, 45, 60, 75, 90, 120, 135, 180, 225, 270];
let assertionsCount = 0;

// Test A: Ball at Pivot (lx=0, ly=0) NEVER collides at any angle for ANY color
for (const deg of testAngles) {
  crossObs.rot = (deg * Math.PI) / 180;
  s.ball.x = 180; // center X
  s.ball.y = crossObs.y; // pivot Y

  for (let c = 0; c < 4; c++) {
    s.ball.col = c;
    const hitPivot = csa.hit(crossObs);
    assert.strictEqual(hitPivot, false, `Ball at pivot MUST NEVER collide! Failed at ${deg}° with ball color ${c}`);
    assertionsCount++;
  }
}
console.log(`PASS: Ball at pivot tested across ${testAngles.length} angles x 4 colors (${assertionsCount} assertions) — 0 collisions!`);

// Test B: Ball within central free circle (radius s - R - 2px) NEVER collides
for (const deg of testAngles) {
  crossObs.rot = (deg * Math.PI) / 180;
  const offRadius = geomStd.innerOffset - R - 2; // safely inside free circle
  for (let angleStep = 0; angleStep < 8; angleStep++) {
    const a = (angleStep * Math.PI) / 4;
    s.ball.x = 180 + Math.cos(a) * offRadius;
    s.ball.y = crossObs.y + Math.sin(a) * offRadius;
    for (let c = 0; c < 4; c++) {
      s.ball.col = c;
      const hitCenter = csa.hit(crossObs);
      assert.strictEqual(hitCenter, false, `Ball within central circle collided at ${deg}° rot, angleStep ${angleStep}, col ${c}`);
      assertionsCount++;
    }
  }
}
console.log(`PASS: Off-center ball inside central circle verified (${assertionsCount} total assertions) — 100% free passage.`);

// Test C: Ball touching arm exterior - matching color passes, mismatched color triggers fatal
crossObs.rot = 0; // Arm 0 along +X, Arm 1 along +Y, Arm 2 along -X, Arm 3 along -Y
const midArmRadius = (geomStd.innerOffset + geomStd.halfThickness + geomStd.outerRadius - geomStd.halfThickness) / 2; // midway along arm 0
s.ball.x = 180 + midArmRadius; // on Arm 0 (+X)
s.ball.y = crossObs.y;

// Matching color for Arm 0
const arm0Col = crossObs.cols ? crossObs.cols[0] : 0;
s.ball.col = arm0Col;
assert.strictEqual(csa.hit(crossObs), false, 'Matching color ball on Arm 0 must pass without collision');

// Mismatched colors for Arm 0
for (let c = 0; c < 4; c++) {
  if (c === arm0Col) continue;
  s.ball.col = c;
  assert.strictEqual(csa.hit(crossObs), true, `Mismatched color ball (${c}) on Arm 0 must trigger fatal collision!`);
}
console.log('PASS: Color matching rules verified on arm bodies (matching passes, mismatched triggers fatal).');

// --- CHECK 6: Autoplay Campaign Levels containing Cross ---
console.log('\n--- CHECK 6: Autoplay Campaign Levels with Rotating Cross ---');
const crossLevels = [81, 85, 99];
for (const id of crossLevels) {
  const res = csa.autoplay(id);
  assert(res.won, `Level ${id} with rotating cross should win! Result: ${JSON.stringify(res)}`);
  console.log(`Level ${id}: WON in ${res.steps} steps (${res.seconds}s), score: ${res.score}`);
}

console.log('\n===============================================================');
console.log('ALL CROSS CLEARANCE & GEOMETRY UNIT CHECKS PASSED!');
console.log('===============================================================\n');
