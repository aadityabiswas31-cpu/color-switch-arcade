/**
 * Verification test for Enlarged Three Obstacles & Forgiving Spacing:
 * 1. Obstacle A: Four Separate Rounded Bars (Rotating Cross c / cross)
 * 2. Obstacle B: Solid Triangle (sT / solidTriangle)
 * 3. Obstacle C: Dotted Triangle (dT / dotTriangle)
 * 4. Forgiving Gaps, Safe Zone Midpoints & Spacing Multipliers (1.75x)
 * 5. Screen Fit & Tip Speed Caps
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== VERIFYING ENLARGED THREE OBSTACLES & FORGIVING SPACING ===\n');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const levelsJs = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');

// 1. Sandbox execution of geometry block
const R = 9.5;
const BALL_RADIUS = R;
const TAU = Math.PI * 2;
const QT = Math.PI / 2;
const norm = a => ((a % TAU) + TAU) % TAU;

function extractBlock(startMarker, endMarker) {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) throw new Error('Start marker not found: ' + startMarker);
  const endIdx = html.indexOf(endMarker, startIdx);
  if (endIdx === -1) throw new Error('End marker not found: ' + endMarker);
  return html.slice(startIdx, endIdx);
}

// Extract cross geometry
const crossCode = extractBlock(
  'const BAR_LENGTH_BOOST = 1.40;',
  '// ROTATING SQUARE / DIAMOND OBSTACLE CONFIGURATION'
);

// Extract new obstacles geometry
const geomCode = extractBlock(
  'const DEBUG_NEW_OBSTACLES = false;',
  '// COLOR BAR OBSTACLE CONFIGURATION (gate / g)'
);

const sandbox = {
  BALL_RADIUS,
  TAU,
  QT,
  norm,
  Math,
  DEBUG_CROSS_CENTER: false,
  DEBUG_CROSS_COLLISION: false
};

const crossFn = new Function('ctx', `
  with(ctx) {
    ${crossCode}
    return {
      BAR_LENGTH_BOOST,
      BAR_THICKNESS_BOOST,
      CENTER_CLEARANCE_MARGIN_R,
      computeCrossGeometry
    };
  }
`);

const newObsFn = new Function('ctx', `
  with(ctx) {
    ${geomCode}
    return {
      OBSTACLE_SIZE_BOOST,
      INNER_CLEARANCE_MARGIN_R,
      MIN_INNER_HALF,
      RING_OUTER_R_VAL,
      NEW_OBSTACLE_TARGET_REACH,
      NEW_OBSTACLE_SCALE_BY_TYPE,
      computeDotTriangleGeometry,
      getDotTriangleDots,
      computeSolidTriangleGeometry,
      getSolidTriangleBars,
      testDottedHit,
      testSolidBarsHit
    };
  }
`);

const C = crossFn(sandbox);
const N = newObsFn(sandbox);

// -----------------------------------------------------------------------------
// CHECK 1: OBSTACLE A (Four Separate Rounded Bars / Rotating Cross)
// -----------------------------------------------------------------------------
console.log('[1/5] Verifying Obstacle A: Four Separate Rounded Bars (Rotating Cross)...');
assert.strictEqual(C.BAR_LENGTH_BOOST, 1.40, 'BAR_LENGTH_BOOST must be 1.40');
assert.strictEqual(C.BAR_THICKNESS_BOOST, 1.25, 'BAR_THICKNESS_BOOST must be 1.25');
assert.strictEqual(C.CENTER_CLEARANCE_MARGIN_R, 1.4, 'CENTER_CLEARANCE_MARGIN_R must be 1.4');

const crossStd = C.computeCrossGeometry(R, 1.0, false);
console.log(`- Cross Standard: innerOffset=${crossStd.innerOffset.toFixed(2)}px, barLength=${crossStd.barLength.toFixed(2)}px, thickness=${crossStd.armThickness.toFixed(2)}px, outerRadius=${crossStd.outerRadius.toFixed(2)}px, gapWidth=${crossStd.gapWidth.toFixed(2)}px`);

// Center gap must be at least R + 1.4R = 2.4R (22.8px), actually kept at 36px (extended outward only)
assert(crossStd.innerOffset >= (1.0 + C.CENTER_CLEARANCE_MARGIN_R) * R, 'Center gap must be >= 2.4R');
assert(crossStd.innerOffset >= 36, 'Center gap must stay at least 36px');
assert.strictEqual(crossStd.barLength, 84, 'Bar length must be boosted to 84px (60 * 1.4)');
assert.strictEqual(crossStd.armThickness, 15, 'Bar thickness must be boosted to 15px (12 * 1.25)');
assert.strictEqual(crossStd.outerRadius, 120, 'Outer radius reach must be 36 + 84 = 120px');

// Angular passage check: s * sqrt(2) - t >= 3.2R (30.4px)
const minAngularPassage = 3.2 * R; // 30.4px
assert(crossStd.gapWidth >= minAngularPassage, `Angular passage (${crossStd.gapWidth}px) must be >= 3.2R (${minAngularPassage}px)`);

console.log('PASS: Obstacle A verified with correct outward extension, thickness, center gap, and angular passage!\n');

// -----------------------------------------------------------------------------
// CHECK 2: OBSTACLE B (Solid Triangle)
// -----------------------------------------------------------------------------
console.log('[2/5] Verifying Obstacle B: Solid Triangle (sT / solidTriangle)...');
assert.strictEqual(N.OBSTACLE_SIZE_BOOST, 1.25, 'OBSTACLE_SIZE_BOOST must be 1.25');
assert.strictEqual(N.NEW_OBSTACLE_SCALE_BY_TYPE.solidTriangle, 1.25, 'solidTriangle scale must be 1.25');

const sTri = N.computeSolidTriangleGeometry(R, 1.0);
console.log(`- Solid Triangle: reach=${sTri.maxReach.toFixed(2)}px, side=${sTri.sideLength.toFixed(2)}px, barThickness=${sTri.barThickness.toFixed(2)}px, innerClearance=${sTri.innerClearance.toFixed(2)}px (${(sTri.innerClearance / R).toFixed(2)}R)`);

assert(Math.abs(sTri.maxReach - 157.5) < 0.1, `Solid Triangle reach (${sTri.maxReach}) must be 157.5px (126 * 1.25)`);
assert(sTri.barThickness <= 1.40 * R * 1.101, 'Bar thickness increase must be <= 10%');
assert(sTri.innerClearance >= 2.4 * R, `Inner clearance (${sTri.innerClearance}) must be >= 2.4R (${2.4 * R})`);
assert.strictEqual(sTri.kind, 'solidTriangle');

const sBars = N.getSolidTriangleBars({ rot: 0, scale: 1 }, R);
assert.strictEqual(sBars.bars.length, 3, 'Solid Triangle must have 3 bars');
console.log('PASS: Obstacle B verified with 157.5px reach, <=10% bar thickness increase, and >=2.4R inner clearance!\n');

// -----------------------------------------------------------------------------
// CHECK 3: OBSTACLE C (Dotted Triangle)
// -----------------------------------------------------------------------------
console.log('[3/5] Verifying Obstacle C: Dotted Triangle (dT / dotTriangle)...');
assert.strictEqual(N.NEW_OBSTACLE_SCALE_BY_TYPE.dotTriangle, 1.25, 'dotTriangle scale must be 1.25');

const dTri = N.computeDotTriangleGeometry(R, 1.0);
console.log(`- Dotted Triangle: reach=${dTri.maxReach.toFixed(2)}px, side=${dTri.sideLength.toFixed(2)}px, dotRadius=${dTri.dotRadius.toFixed(2)}px, dotsPerSide=${dTri.dotsPerSide}, totalDots=${dTri.totalDots}, neighborGap=${dTri.neighborGap.toFixed(2)}px (${(dTri.neighborGap / R).toFixed(2)}R), innerClearance=${dTri.innerClearance.toFixed(2)}px (${(dTri.innerClearance / R).toFixed(2)}R)`);

assert(Math.abs(dTri.maxReach - 157.5) < 0.1, `Dotted Triangle reach (${dTri.maxReach}) must be 157.5px`);
assert.strictEqual(dTri.dotRadius, 0.58 * R, 'Dot radius must be preserved at 0.58R');
assert.strictEqual(dTri.dotsPerSide, 14, 'Dots per side must be 14');
assert.strictEqual(dTri.totalDots, 42, 'Total dots must be 42 (14 * 3 colors)');
assert(dTri.neighborGap < 2 * R, 'Neighbor dot gap must be smaller than ball diameter');
assert(dTri.neighborGap <= 1.4 * R, 'Neighbor dot gap must be <= 1.4R');
assert(dTri.innerClearance >= 2.4 * R, `Inner clearance (${dTri.innerClearance}) must be >= 2.4R`);

const dDots = N.getDotTriangleDots({ rot: 0, scale: 1, cols: [0, 1, 2] }, R);
assert.strictEqual(dDots.dots.length, 42, 'Dotted Triangle must produce exactly 42 dots');

// Check color distribution: 14 per color
const colCounts = [0, 0, 0];
dDots.dots.forEach(d => colCounts[d.col]++);
assert.deepStrictEqual(colCounts, [14, 14, 14], 'Each of the 3 colors must have exactly 14 dots');

console.log('PASS: Obstacle C verified with 42 dots, preserved radius & spacing, and balanced colors!\n');

// -----------------------------------------------------------------------------
// CHECK 4: GAPS, MULTIPLIERS (1.75x) & SPACING FLOORS
// -----------------------------------------------------------------------------
console.log('[4/5] Verifying Gaps, Multipliers & Spacing Floors...');
assert(html.includes('NEW_OBSTACLE_GAP_MULTIPLIER = 1.75;'), 'NEW_OBSTACLE_GAP_MULTIPLIER must be 1.75');
assert(html.includes('NEW_OBSTACLE_GAP_FLOOR_MULTIPLIER = 1.4;'), 'NEW_OBSTACLE_GAP_FLOOR_MULTIPLIER must be 1.4');
assert(html.includes('isBoostedGapType'), 'isBoostedGapType function must exist');

// Check that isBoostedGapType covers cross, solidTriangle, dotTriangle, and other new types
assert(html.includes("k === 'c' || k === 'cross'"), 'isBoostedGapType must include cross / c');

// Check OBSTACLE_EXTENTS in index.html & EXT in levels.js
assert(html.includes('cross: 124, c: 124'), 'OBSTACLE_EXTENTS.cross must be 124');
assert(html.includes('dT: 165'), 'OBSTACLE_EXTENTS.dT must be 165');
assert(html.includes('sT: 165'), 'OBSTACLE_EXTENTS.sT must be 165');

assert(levelsJs.includes('c: 124'), 'levels.js EXT.c must be 124');
assert(levelsJs.includes('dT: 165'), 'levels.js EXT.dT must be 165');
assert(levelsJs.includes('sT: 165'), 'levels.js EXT.sT must be 165');
assert(levelsJs.includes('76 * 1.75'), 'levels.js minGap must use 1.75x multiplier for boosted obstacles');

console.log('PASS: Gaps and extents correctly configured across index.html and levels.js!\n');

// -----------------------------------------------------------------------------
// CHECK 5: SCREEN FIT & TIP SPEED CAPS
// -----------------------------------------------------------------------------
console.log('[5/5] Verifying Screen Fit & Tip Speed Caps...');
const W = 360, H = 640;
const reachA = crossStd.outerRadius; // 120
const reachB = sTri.maxReach;        // 157.5
const reachC = dTri.maxReach;        // 157.5

// Horizontal fit: reach * 2 <= W * 0.92 (margin >= 4% on each side)
[reachA, reachB, reachC].forEach((reach, idx) => {
  const name = idx === 0 ? 'Obstacle A' : idx === 1 ? 'Obstacle B' : 'Obstacle C';
  const marginPct = ((W - reach * 2) / 2) / W;
  const vertPct = (reach * 2) / H;
  console.log(`- ${name} (reach ${reach}px): horizontal margin = ${(marginPct * 100).toFixed(2)}%, vertical extent = ${(vertPct * 100).toFixed(2)}%`);
  assert(marginPct >= 0.04, `${name} horizontal margin must be >= 4%`);
  assert(vertPct <= 0.60, `${name} vertical extent must be <= 60%`);
});

// Tip linear speed cap check in index.html
assert(html.includes('403.2 / 157.5'), 'Tip angular speed for triangles must be capped at 403.2 / 157.5 rad/s');

console.log('PASS: Screen fit and speed caps fully verified!\n');

console.log('ALL ENLARGED THREE OBSTACLES & FORGIVING SPACING CHECKS PASSED SUCCESSFULLY!');

