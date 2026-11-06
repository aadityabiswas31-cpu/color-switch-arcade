// tests/test-square-collision.js
// Verification suite for Rotating Square / Diamond Obstacle Collision & Color Matching

const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const C = require('../levels.js');

console.log('===============================================================');
console.log('ROTATING SQUARE / DIAMOND COLLISION & COLOR-MATCHING VERIFICATION');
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
assert(typeof csa.getSquareSides === 'function', 'getSquareSides must be exposed on __csa');
assert(typeof csa.computeSquareGeometry === 'function', 'computeSquareGeometry must be exposed on __csa');

// --- CHECK 1: Architecture, KINDS & Single Source of Truth ---
console.log('--- CHECK 1: Architecture, KINDS & Single Source of Truth ---');
assert(code.includes('DEBUG_SQUARE_GAP'), 'DEBUG_SQUARE_GAP constant must exist');
assert(code.includes('DEBUG_SQUARE_COLLISION'), 'DEBUG_SQUARE_COLLISION constant must exist');
assert(code.includes('CLEARANCE_MARGIN_SQUARE'), 'CLEARANCE_MARGIN_SQUARE constant must exist');
assert(code.includes('MIN_INNER_HALF'), 'MIN_INNER_HALF constant must exist');
assert(code.includes('CORNER_GRACE'), 'CORNER_GRACE constant must exist');
assert(code.includes('KINDS.diamond =') || code.includes('diamond: {'), 'diamond must be in KINDS');
assert(code.includes('KINDS.d = KINDS.diamond;'), 'KINDS.d alias must exist');
assert(code.includes('KINDS.square = KINDS.diamond;'), 'KINDS.square alias must exist');

// Verify computeSquareGeometry calculations
const stdGeom = csa.computeSquareGeometry(9.5, 1, false);
const easyGeom = csa.computeSquareGeometry(9.5, 1, true);
assert(stdGeom.innerHalf >= 9.5 * 1.8, `innerHalf (${stdGeom.innerHalf}) must be >= MIN_INNER_HALF (${9.5 * 1.8})`);
assert(stdGeom.sideOffset === 88, `sideOffset should be 88, got ${stdGeom.sideOffset}`);
assert(stdGeom.sideLength === 176, `sideLength should be 176, got ${stdGeom.sideLength}`);
assert(stdGeom.innerHalf === 81, `std innerHalf should be 81, got ${stdGeom.innerHalf}`);
assert(easyGeom.innerHalf === 82, `easy innerHalf should be 82, got ${easyGeom.innerHalf}`);
const freeTravel = stdGeom.innerHalf - 9.5;
assert(freeTravel >= 0.8 * 9.5, `Free travel (${freeTravel}) must comfortably exceed CLEARANCE_MARGIN (${0.8 * 9.5})`);
console.log(`PASS: computeSquareGeometry verified. innerHalf=${stdGeom.innerHalf}px (std) / ${easyGeom.innerHalf}px (easy), free travel=${freeTravel}px.`);

// --- CHECK 2: Geometry Generation & Symmetry ---
console.log('\n--- CHECK 2: Geometry Generation & Symmetry ---');
const dummyObstacle = { rot: 0, cols: [0, 1, 2, 3] };
const sides = csa.getSquareSides(dummyObstacle, false);
assert.strictEqual(sides.length, 4, 'Must return exactly 4 sides');

// Verify unrotated coordinates using dsize = stdGeom.cornerDistance
const dsize = stdGeom.cornerDistance;
const expectedPts = [
  { x: 0, y: -dsize },
  { x: dsize, y: 0 },
  { x: 0, y: dsize },
  { x: -dsize, y: 0 }
];

for (let i = 0; i < 4; i++) {
  const p1 = sides[i].p1;
  const p2 = sides[i].p2;
  const exp1 = expectedPts[i];
  const exp2 = expectedPts[(i + 1) % 4];
  assert(Math.abs(p1.x - exp1.x) < 0.001 && Math.abs(p1.y - exp1.y) < 0.001, `Side ${i} p1 mismatch`);
  assert(Math.abs(p2.x - exp2.x) < 0.001 && Math.abs(p2.y - exp2.y) < 0.001, `Side ${i} p2 mismatch`);
  assert.strictEqual(sides[i].col, i, `Side ${i} color index mismatch`);
  assert.strictEqual(sides[i].thickness, 14, `Side ${i} thickness in standard mode should be 14`);
}
console.log('PASS: Unrotated square geometry matches exact vertices and colors.');

// --- CHECK 3: Comprehensive Test Matrix ---
console.log('\n--- CHECK 3: Comprehensive Test Matrix Across Angles and Colors ---');
const testAnglesDeg = [0, 17, 30, 45, 60, 90, 135, 180, 270];
const BALL_R = 9.5;
const CORNER_GRACE = 0.08 * BALL_R;

// Helper to execute hit test directly from sandbox game state
csa.startLevel(13);
const s = csa.getState();
const obs = s.obs.find(o => o.type === 'diamond' || o.kind === 'd');
obs.y = 0;
obs.R = 106;
obs.cols = [0, 1, 2, 3];

let testCount = 0;
let passCount = 0;

for (const deg of testAnglesDeg) {
  const rad = (deg * Math.PI) / 180;
  obs.rot = rad;
  const currentSides = csa.getSquareSides(obs, false);

  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const side = currentSides[sideIdx];
    const sideCol = side.col;
    const midX = side.center.x;
    const midY = side.center.y;
    const normX = side.normal.x;
    const normY = side.normal.y;

    // Contact point on side exterior: center + normal * (halfThickness + 0.5 * BALL_R)
    // Penetration depth will be 0.5 * BALL_R (~4.75px)
    const testBallX = 180 + midX + normX * (side.halfThickness + 0.5 * BALL_R);
    const testBallY = midY + normY * (side.halfThickness + 0.5 * BALL_R);

    // a) Ball touching matching color from outside: MUST PASS (hit === false)
    s.ball.x = testBallX;
    s.ball.y = testBallY;
    s.ball.col = sideCol;
    testCount++;
    const matchResult = csa.hit(obs);
    assert.strictEqual(matchResult, false, `Failed 9.a: Matching color blocked at ${deg} deg on side ${sideIdx}`);
    passCount++;

    // b) Ball touching mismatched color from outside: MUST BE FATAL (hit === true)
    for (let c = 0; c < 4; c++) {
      if (c === sideCol) continue;
      s.ball.col = c;
      testCount++;
      const mismatchResult = csa.hit(obs);
      assert.strictEqual(mismatchResult, true, `Failed 9.b: Mismatched color ${c} passed at ${deg} deg on side ${sideIdx}`);
      passCount++;
    }
  }

  // c) Ball inside hollow center: MUST BE FREE (hit === false) for all colors
  s.ball.x = 180; // center
  s.ball.y = 0;   // center
  for (let c = 0; c < 4; c++) {
    s.ball.col = c;
    testCount++;
    const centerResult = csa.hit(obs);
    assert.strictEqual(centerResult, false, `Failed 9.c: Hollow center blocked at ${deg} deg for color ${c}`);
    passCount++;
  }

  // d) Corner and junction test:
  // At corner vertex between side 0 and side 1:
  const cornerV = currentSides[0].p2; // junction vertex
  // Ball touching right at the vertex with side 0's color:
  // Ball center positioned so penetration into side 0 is 2px, but penetration into side 1 is <= CORNER_GRACE (~0.5px)
  // Tangent vector along side 0:
  const t0x = currentSides[0].axis.x, t0y = currentSides[0].axis.y;
  const n0x = currentSides[0].normal.x, n0y = currentSides[0].normal.y;
  // Position slightly back from corner along side 0:
  const grazBallX = 180 + (cornerV.x - t0x * 2.0) + n0x * (currentSides[0].halfThickness + BALL_R - 2.0);
  const grazBallY = (cornerV.y - t0y * 2.0) + n0y * (currentSides[0].halfThickness + BALL_R - 2.0);
  s.ball.x = grazBallX;
  s.ball.y = grazBallY;
  s.ball.col = currentSides[0].col; // matching side 0
  testCount++;
  const cornerGraceResult = csa.hit(obs);
  assert.strictEqual(cornerGraceResult, false, `Failed 9.d: Corner grace blocked matching side at ${deg} deg`);
  passCount++;

  // e) Two adjacent sides with same color:
  const origCols = obs.cols;
  obs.cols = [1, 1, 2, 3]; // sides 0 and 1 both have color 1
  s.ball.x = 180 + cornerV.x + (n0x + currentSides[1].normal.x) * 0.5 * (currentSides[0].halfThickness + BALL_R - 2.0);
  s.ball.y = cornerV.y + (n0y + currentSides[1].normal.y) * 0.5 * (currentSides[0].halfThickness + BALL_R - 2.0);
  s.ball.col = 1; // matches both sides
  testCount++;
  const sameColorCornerResult = csa.hit(obs);
  assert.strictEqual(sameColorCornerResult, false, `Failed 9.e: Same color junction blocked at ${deg} deg`);
  passCount++;
  obs.cols = origCols;
}

console.log(`PASS: Test Matrix Completed! Ran ${testCount} scenario assertions across 9 angles (0°, 17°, 30°, 45°, 60°, 90°, 135°, 180°, 270°). All ${passCount} passed.`);

// --- CHECK 4: Autoplay Campaign Levels containing Diamond ---
console.log('\n--- CHECK 4: Campaign Autoplay on Levels containing Diamond ---');
const sampleDiamondLevels = [13, 14, 18, 20, 29, 38, 40, 98];
for (const id of sampleDiamondLevels) {
  const res = csa.autoplay(id);
  assert(res.won, `Campaign Level ${id} with rotating square should win! Result: ${JSON.stringify(res)}`);
  console.log(`Level ${id}: WON in ${res.steps} steps (${res.seconds}s), score: ${res.score}`);
}

console.log('\n===============================================================');
console.log('ALL ROTATING SQUARE COLLISION & COLOR TESTS PASSED PERFECTLY!');
console.log('===============================================================\n');
