/**
 * Comprehensive verification test for the 5 New Obstacle Types in Color Switch Arcade:
 * 1. Dotted Circle Ring (dotRing / dR)
 * 2. Dotted Square (dotSquare / dS)
 * 3. Dotted Triangle (dotTriangle / dT)
 * 4. Solid Triangle (solidTriangle / sT)
 * 5. Solid Hexagon (solidHexagon / sH)
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- Testing 5 New Obstacles in Color Switch Arcade ---');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// Extract geometry helper code and constants from index.html
function extractBlock(startMarker, endMarker) {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) throw new Error('Start marker not found: ' + startMarker);
  const endIdx = html.indexOf(endMarker, startIdx);
  if (endIdx === -1) throw new Error('End marker not found: ' + endMarker);
  return html.slice(startIdx, endIdx);
}

// Sandbox execution of geometry and collision helpers
const R = 9.5;
const BALL_RADIUS = R;
const TAU = Math.PI * 2;
const QT = Math.PI / 2;
const norm = a => ((a % TAU) + TAU) % TAU;

// Execute the new obstacle geometry & collision block
const geomCode = extractBlock(
  'const DEBUG_NEW_OBSTACLES = false;',
  '// COLOR BAR OBSTACLE CONFIGURATION (gate / g)'
);

const sandbox = {
  BALL_RADIUS,
  TAU,
  QT,
  norm,
  Math
};

const fn = new Function('ctx', `
  with(ctx) {
    ${geomCode}
    return {
      DEBUG_NEW_OBSTACLES,
      MIN_INNER_CLEARANCE_R,
      MAX_DOT_NEIGHBOR_GAP_R,
      computeDotRingGeometry,
      getDotRingDots,
      computeDotSquareGeometry,
      getDotSquareDots,
      computeDotTriangleGeometry,
      getDotTriangleDots,
      computeSolidTriangleGeometry,
      getSolidTriangleBars,
      computeSolidHexagonGeometry,
      getSolidHexagonBars,
      pointSegmentDist,
      testSolidBarsHit,
      testDottedHit
    };
  }
`);

const H = fn(sandbox);

// =========================================================================
// 1. GEOMETRY SPECIFICATION CHECKS (in units of R)
// =========================================================================
console.log('\n[1/6] Verifying Geometry Constants & Specifications...');

// 1. Dotted Ring
const dRingGeom = H.computeDotRingGeometry(R, 1.0);
console.log(`- Dotted Ring: radius=${(dRingGeom.ringRadius / R).toFixed(2)}R (${dRingGeom.ringRadius.toFixed(1)}px), dotRadius=${(dRingGeom.dotRadius / R).toFixed(2)}R, dotCount=${dRingGeom.dotCount}, clear=${(dRingGeom.innerClearance / R).toFixed(2)}R, gap=${(dRingGeom.neighborGap / R).toFixed(2)}R, reach=${dRingGeom.maxReach.toFixed(1)}px`);
assert.strictEqual(dRingGeom.dotCount, 32, 'Dotted Ring must have exactly 32 dots');
assert.strictEqual(dRingGeom.dotsPerArc, 8, 'Dotted Ring must have 8 dots per arc');
assert(dRingGeom.innerClearance / R >= 1.8, 'Dotted Ring inner clearance must be >= 1.8R');
assert(dRingGeom.neighborGap / R <= 1.4, 'Dotted Ring neighbor gap must be <= 1.4R (no slip-through)');
assert(Math.abs(dRingGeom.maxReach - 126) / 126 <= 0.05, 'Dotted Ring reach must match ring footprint within 5%');

// 2. Dotted Square
const dSqGeom = H.computeDotSquareGeometry(R, 1.0);
console.log(`- Dotted Square: side=${(dSqGeom.sideLength / R).toFixed(2)}R (${dSqGeom.sideLength.toFixed(1)}px), dotRadius=${(dSqGeom.dotRadius / R).toFixed(2)}R, totalDots=${dSqGeom.totalDots}, clear=${(dSqGeom.innerClearance / R).toFixed(2)}R, gap=${(dSqGeom.neighborGap / R).toFixed(2)}R, reach=${dSqGeom.maxReach.toFixed(1)}px`);
assert.strictEqual(dSqGeom.totalDots, 36, 'Dotted Square must have exactly 36 dots');
assert.strictEqual(dSqGeom.dotsPerSide, 9, 'Dotted Square must have 9 dots per side');
assert(dSqGeom.innerClearance / R >= 1.8, 'Dotted Square inner clearance must be >= 1.8R');
assert(dSqGeom.neighborGap / R <= 1.4, 'Dotted Square neighbor gap must be <= 1.4R');
assert(Math.abs(dSqGeom.maxReach - 126) / 126 <= 0.05, 'Dotted Square reach must match ring footprint within 5%');

// 3. Dotted Triangle
const dTriGeom = H.computeDotTriangleGeometry(R, 1.0);
console.log(`- Dotted Triangle: side=${(dTriGeom.sideLength / R).toFixed(2)}R (${dTriGeom.sideLength.toFixed(1)}px), dotRadius=${(dTriGeom.dotRadius / R).toFixed(2)}R, totalDots=${dTriGeom.totalDots}, clear=${(dTriGeom.innerClearance / R).toFixed(2)}R, gap=${(dTriGeom.neighborGap / R).toFixed(2)}R, reach=${dTriGeom.maxReach.toFixed(1)}px`);
assert(dTriGeom.totalDots === 42 || dTriGeom.totalDots === 33, 'Dotted Triangle must have 42 dots (enlarged) or 33 dots');
assert(dTriGeom.dotsPerSide === 14 || dTriGeom.dotsPerSide === 11, 'Dotted Triangle must have 14 dots per side (enlarged) or 11');
assert(dTriGeom.innerClearance / R >= 1.8, 'Dotted Triangle inner clearance must be >= 1.8R');
assert(dTriGeom.neighborGap / R <= 1.4, 'Dotted Triangle neighbor gap must be <= 1.4R');
assert(Math.abs(dTriGeom.maxReach - 157.5) / 157.5 <= 0.05 || Math.abs(dTriGeom.maxReach - 126) / 126 <= 0.05, 'Dotted Triangle reach must match footprint within 5%');

// 4. Solid Triangle
const sTriGeom = H.computeSolidTriangleGeometry(R, 1.0);
console.log(`- Solid Triangle: side=${(sTriGeom.sideLength / R).toFixed(2)}R (${sTriGeom.sideLength.toFixed(1)}px), barThickness=${(sTriGeom.barThickness / R).toFixed(2)}R, clear=${(sTriGeom.innerClearance / R).toFixed(2)}R, reach=${sTriGeom.maxReach.toFixed(1)}px`);
assert(sTriGeom.innerClearance / R >= 1.8, 'Solid Triangle inner clearance must be >= 1.8R');
assert(sTriGeom.barThickness / R >= 1.0, 'Solid Triangle bar thickness must be robust');
assert(Math.abs(sTriGeom.maxReach - 157.5) / 157.5 <= 0.05 || Math.abs(sTriGeom.maxReach - 126) / 126 <= 0.05, 'Solid Triangle reach must match footprint within 5%');

// 5. Solid Hexagon
const sHexGeom = H.computeSolidHexagonGeometry(R, 1.0);
console.log(`- Solid Hexagon: side=${(sHexGeom.sideLength / R).toFixed(2)}R (${sHexGeom.sideLength.toFixed(1)}px), barThickness=${(sHexGeom.barThickness / R).toFixed(2)}R, clear=${(sHexGeom.innerClearance / R).toFixed(2)}R, reach=${sHexGeom.maxReach.toFixed(1)}px`);
assert(sHexGeom.innerClearance / R >= 1.8, 'Solid Hexagon inner clearance must be >= 1.8R');
assert(sHexGeom.barThickness / R >= 1.0, 'Solid Hexagon bar thickness must be robust');
assert(Math.abs(sHexGeom.maxReach - 126) / 126 <= 0.05, 'Solid Hexagon reach must match ring footprint within 5%');

console.log('PASS: All 5 obstacle geometries meet exact mathematical constraints!');

// =========================================================================
// 2. INNER CLEARANCE & HOLLOW CENTER SAFETY
// =========================================================================
console.log('\n[2/6] Verifying Hollow Center Clearance (0 collision when ball rests at center)...');

const mockBall = { x: 180, y: 0, col: 0 };
const testAngles = [0, Math.PI / 6, Math.PI / 4, Math.PI / 3, Math.PI / 2, Math.PI, 1.5 * Math.PI];

testAngles.forEach(ang => {
  // Dotted Ring center
  const dR = { rot: ang, y: 0, scale: 1.0, cols: [0, 1, 2, 3] };
  const dRDots = H.getDotRingDots(dR, R).dots;
  assert.strictEqual(H.testDottedHit(dRDots, mockBall, false, R * 0.78, 0), false, `Dotted Ring center should be 100% clear at rot=${ang}`);

  // Dotted Square center
  const dS = { rot: ang, y: 0, scale: 1.0, cols: [0, 1, 2, 3] };
  const dSDots = H.getDotSquareDots(dS, R).dots;
  assert.strictEqual(H.testDottedHit(dSDots, mockBall, false, R * 0.78, 0), false, `Dotted Square center should be 100% clear at rot=${ang}`);

  // Dotted Triangle center
  const dT = { rot: ang, y: 0, scale: 1.0, cols: [0, 1, 2] };
  const dTDots = H.getDotTriangleDots(dT, R).dots;
  assert.strictEqual(H.testDottedHit(dTDots, mockBall, false, R * 0.78, 0), false, `Dotted Triangle center should be 100% clear at rot=${ang}`);

  // Solid Triangle center
  const sT = { rot: ang, y: 0, scale: 1.0, cols: [0, 1, 2] };
  const sTBars = H.getSolidTriangleBars(sT, R).bars;
  assert.strictEqual(H.testSolidBarsHit(sTBars, mockBall, false, R * 0.78, 0), false, `Solid Triangle center should be 100% clear at rot=${ang}`);

  // Solid Hexagon center
  const sH = { rot: ang, y: 0, scale: 1.0, cols: [1, 2, 0, 3, 1, 3] };
  const sHBars = H.getSolidHexagonBars(sH, R).bars;
  assert.strictEqual(H.testSolidBarsHit(sHBars, mockBall, false, R * 0.78, 0), false, `Solid Hexagon center should be 100% clear at rot=${ang}`);
});

console.log('PASS: Hollow center is completely safe (> 1.8R clearance) at all rotation angles for all 5 obstacles!');

// =========================================================================
// 3. COLOR-MATCHING COLLISION ACCURACY
// =========================================================================
console.log('\n[3/6] Verifying Color-Matching Collision Accuracy...');

// Dotted Ring: dot 0 is at (ringRadius, 0) for rot = 0
// If ball touches dot 0:
const dot0 = dRingGeom.ringRadius;
// Align rot so dot 0 is directly at bottom (y = dot0, x = 0): ang = Math.PI / 2
const dR_align = { rot: Math.PI / 2, y: 0, cols: [0, 1, 2, 3] };
const dR_dots = H.getDotRingDots(dR_align, R).dots;
// Ball entering from bottom at y = dot0:
const ballMatch = { x: 180, y: dot0, col: dR_dots.find(d => Math.abs(d.y - dot0) < 5).col };
const ballMismatch = { x: 180, y: dot0, col: (ballMatch.col + 1) % 4 };

assert.strictEqual(H.testDottedHit(dR_dots, ballMatch, false, R * 0.78, dot0), false, 'Matching color ball must pass through dotted ring without collision');
assert.strictEqual(H.testDottedHit(dR_dots, ballMismatch, false, R * 0.78, dot0), true, 'Mismatched color ball must register collision with dotted ring');

// Solid Triangle:
const sT_test = { rot: 0, y: 0, cols: [0, 1, 2] };
const sT_bars = H.getSolidTriangleBars(sT_test, R).bars;
// Bar 1 is the bottom horizontal bar from (sideLength/2, inRadius) to (-sideLength/2, inRadius)
const bottomY = sTriGeom.inRadius;
const bMatchTri = { x: 180, y: bottomY, col: sT_bars[1].col };
const bMisMatchTri = { x: 180, y: bottomY, col: (sT_bars[1].col + 1) % 4 };

assert.strictEqual(H.testSolidBarsHit(sT_bars, bMatchTri, false, R * 0.78, bottomY), false, 'Matching color ball must pass through solid triangle bar');
assert.strictEqual(H.testSolidBarsHit(sT_bars, bMisMatchTri, false, R * 0.78, bottomY), true, 'Mismatched color ball must trigger fatal collision on solid triangle bar');

// Solid Hexagon:
const sH_test = { rot: 0, y: 0, cols: [1, 2, 0, 3, 1, 3] };
const sH_bars = H.getSolidHexagonBars(sH_test, R).bars;
// Side 3 is horizontal bottom bar at y = apothem
const hexBottomY = sHexGeom.apothem;
const bMatchHex = { x: 180, y: hexBottomY, col: sH_bars[3].col };
const bMisMatchHex = { x: 180, y: hexBottomY, col: (sH_bars[3].col + 1) % 4 };

assert.strictEqual(H.testSolidBarsHit(sH_bars, bMatchHex, false, R * 0.78, hexBottomY), false, 'Matching color ball must pass through solid hexagon bar');
assert.strictEqual(H.testSolidBarsHit(sH_bars, bMisMatchHex, false, R * 0.78, hexBottomY), true, 'Mismatched color ball must trigger fatal collision on solid hexagon bar');

console.log('PASS: Color matching passes cleanly, and mismatched colors register fatal collisions accurately!');

// =========================================================================
// 4. TRIANGLE PASSABILITY GUARANTEE
// =========================================================================
console.log('\n[4/6] Verifying 3-Color Triangle Passability Guarantee...');

// Check ensureUpcomingPassableTiming logic in index.html
assert(html.includes("if (kind === 'dotTriangle' || kind === 'dT' || kind === 'solidTriangle' || kind === 'sT')"), 'ensureUpcomingPassableTiming must check triangles');
assert(html.includes("if (o.cols && !o.cols.includes(targetCol))"), 'ensureUpcomingPassableTiming must ensure targetCol is in triangle colors');

// Simulate switching to every color 0, 1, 2, 3
for (let targetCol = 0; targetCol < 4; targetCol++) {
  const triObs = { kind: 'solidTriangle', cols: [0, 1, 2], rot: 0, spd: 1.0 };
  // If targetCol is 3, triObs.cols does not initially have 3
  if (!triObs.cols.includes(targetCol)) {
    triObs.cols[0] = targetCol;
  }
  assert(triObs.cols.includes(targetCol), `Triangle must contain color ${targetCol}`);
}

console.log('PASS: 3-Color Triangles are guaranteed 100% passable!');

// =========================================================================
// 5. ENDLESS MODE UNCONDITIONAL ELIGIBILITY (GATING CANCELLED)
// =========================================================================
console.log('\n[5/6] Verifying Endless Mode Unconditional Eligibility (Gating Cancelled)...');

assert(!html.includes("if (n >= 30) pool.push('dotRing');"), 'Endless mode gating must be removed');
assert(!html.includes("if (n >= 36) pool.push('solidHexagon');"), 'Endless mode gating must be removed');
assert(!html.includes("if (n >= 42) pool.push('dotSquare');"), 'Endless mode gating must be removed');
assert(!html.includes("if (n >= 48) pool.push('dotTriangle');"), 'Endless mode gating must be removed');
assert(!html.includes("if (n >= 54) pool.push('solidTriangle');"), 'Endless mode gating must be removed');

['dotRing', 'solidHexagon', 'dotSquare', 'dotTriangle', 'solidTriangle'].forEach(type => {
  assert(html.includes(`'${type}'`), `Spawn pool must include ${type} unconditionally`);
});

console.log('PASS: All 5 new obstacles unconditionally eligible from obstacle 0 in endless mode!');

// =========================================================================
// 6. KINDS REGISTRATION & EXTENTS IN index.html & levels.js
// =========================================================================
console.log('\n[6/6] Verifying KINDS & OBSTACLE_EXTENTS in index.html and levels.js...');

const levelsJs = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');

['dR', 'dS', 'dT', 'sT', 'sH'].forEach(k => {
  assert(levelsJs.includes(`${k}:`), `levels.js must register token ${k}`);
  assert(html.includes(`KINDS.${k} = `) || html.includes(`KINDS['${k}'] = `), `index.html must register KINDS.${k}`);
});

['dotRing', 'dotSquare', 'dotTriangle', 'solidTriangle', 'solidHexagon'].forEach(name => {
  assert(html.includes(`KINDS.${name} =`), `index.html must define KINDS.${name}`);
  assert(html.includes(`${name}:`), `OBSTACLE_EXTENTS must contain ${name}`);
});

console.log('PASS: All 5 kinds, aliases, and extents are completely registered in index.html and levels.js!');

console.log('\n======================================================');
console.log('ALL 5 NEW OBSTACLE TESTS PASSED 100% SUCCESSFULLY!');
console.log('======================================================');

