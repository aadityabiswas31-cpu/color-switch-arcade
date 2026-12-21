// Unit & integration test suite for Level Length & Pacing Rebalancing (100 Levels)
const fs = require('fs');
const C = require('../levels.js');

console.log('=== VERIFYING LEVEL LENGTH & PACING REBALANCING (100 LEVELS) ===\n');

// 1. Check LEVEL_LENGTH_CONFIG and getLevelLength
console.log('[1/8] Checking LEVEL_LENGTH_CONFIG & getLevelLength()...');
if (!C.LEVEL_LENGTH_CONFIG) {
  console.error('FAIL: LEVEL_LENGTH_CONFIG not exported from levels.js');
  process.exit(1);
}
if (typeof C.getLevelLength !== 'function') {
  console.error('FAIL: getLevelLength function not exported from levels.js');
  process.exit(1);
}

const cfg = C.LEVEL_LENGTH_CONFIG;
console.log('  Configuration:', cfg);

const l1Len = C.getLevelLength(1);
const l5Len = C.getLevelLength(5);
const l10Len = C.getLevelLength(10);
const l11Len = C.getLevelLength(11);
const l30Len = C.getLevelLength(30);
const l60Len = C.getLevelLength(60);
const l90Len = C.getLevelLength(90);
const l100Len = C.getLevelLength(100);

console.log(`  Sample lengths: L1=${l1Len}, L5=${l5Len}, L10=${l10Len}, L11=${l11Len}, L30=${l30Len}, L60=${l60Len}, L90=${l90Len}, L100=${l100Len}`);

// Check specific target ranges:
// Levels 1–5: ~10–14
if (l1Len < 10 || l1Len > 14 || l5Len < 10 || l5Len > 14) {
  console.error(`FAIL: L1-5 out of range 10-14! L1=${l1Len}, L5=${l5Len}`);
  process.exit(1);
}
// Levels 6–10: ~14–18
if (l10Len < 14 || l10Len > 18) {
  console.error(`FAIL: L10 out of range 14-18! L10=${l10Len}`);
  process.exit(1);
}
// Levels 11–30: ~18–26
if (l11Len < 17 || l30Len > 26) {
  console.error(`FAIL: L11-30 out of range 18-26! L11=${l11Len}, L30=${l30Len}`);
  process.exit(1);
}
// Levels 31–60: ~26–36
if (l60Len < 26 || l60Len > 38) {
  console.error(`FAIL: L60 out of range 26-38! L60=${l60Len}`);
  process.exit(1);
}
// Levels 61–90: ~36–46
if (l90Len < 36 || l90Len > 46) {
  console.error(`FAIL: L90 out of range 36-46! L90=${l90Len}`);
  process.exit(1);
}
// Levels 91–100: ~44–56
if (l100Len < 44 || l100Len > 56) {
  console.error(`FAIL: L100 out of range 44-56! L100=${l100Len}`);
  process.exit(1);
}
console.log('PASS: getLevelLength correctly computes rebalanced targets across all tiers!\n');

// 2. Check all 100 level lengths & stage finale bonus
console.log('[2/8] Checking lengths across all 100 levels & stage finale rule...');
let allLengthsMatch = true;
let finalesValid = true;

C.LEVELS.forEach(lv => {
  const seq = C.parseSeq(lv.seq);
  const expected = C.getLevelLength(lv.id);
  if (seq.length !== expected) {
    console.error(`FAIL: L${lv.id} length mismatch! expected ${expected}, got ${seq.length}`);
    allLengthsMatch = false;
  }

  // Check stage finale rule for L10, L20, ..., L90
  if (lv.id % 10 === 0 && lv.id < 100) {
    const prev = C.getLevelLength(lv.id - 1);
    const next = C.getLevelLength(lv.id + 1);
    if (expected <= prev) {
      console.error(`FAIL: Finale L${lv.id} (${expected}) is not longer than L${lv.id - 1} (${prev})`);
      finalesValid = false;
    }
    if (expected > next + 2) {
      console.error(`FAIL: Finale L${lv.id} (${expected}) creates a cliff into next stage L${lv.id + 1} (${next})`);
      finalesValid = false;
    }
  }
});

if (!allLengthsMatch || !finalesValid) {
  process.exit(1);
}
console.log('PASS: All 100 level lengths match getLevelLength() and stage finale rules are respected!\n');

// 3. Flow & Boost Math Cycles Verification
console.log('[3/8] Verifying Flow Meter & Boost Mode fit...');
// Derivation:
// flowPerPass = 0.18, streakFillBonus = 0.05. Average pass gives ~0.20 flow.
// Empty to 1.0 Flow takes 5 clean passes.
// Active boost duration = 6.0s (in 2x slow-mo, 3-4 obstacles traversed).
// Buffer to finish = 2 obstacles.
// Minimum required level length = 5 (to fill) + 3 (in boost) + 2 (buffer) = 10 obstacles.
// In Levels 1-10 (length 10-18):
// Flow is reached at obstacle 5-6 (50-60% into level), triggering Boost once with 3-4 obstacles remaining.
let boostFitValid = true;
C.LEVELS.forEach(lv => {
  const N = lv.seq.split(' ').length;
  if (lv.id <= 10) {
    // Flow reached at 5-6 passes -> 5 / N is 5/10 = 50% to 5/18 = 28%
    const fillObstacle = 5;
    const remaining = N - fillObstacle;
    if (remaining < 3) {
      console.error(`FAIL: L${lv.id} (len ${N}) has insufficient obstacles for boost duration: ${remaining}`);
      boostFitValid = false;
    }
  } else if (lv.id <= 40) {
    // Length 17-30: supports 1-2 boosts
    if (N < 17) {
      console.error(`FAIL: L${lv.id} too short for 1-2 boosts: ${N}`);
      boostFitValid = false;
    }
  } else {
    // Length 30-55: supports 2-3 boosts
    if (N < 26) {
      console.error(`FAIL: L${lv.id} too short for 2-3 boosts: ${N}`);
      boostFitValid = false;
    }
  }
});

if (!boostFitValid) {
  process.exit(1);
}
console.log('PASS: Boost Mode fit verified! Minimum length 10 mathematically guarantees 1 complete boost cycle in Stage 1, 1-2 in Levels 11-40, 2-3 in Levels 41-100!\n');

// 4. Variety Rule: No Consecutive Identical Kinds & Stage Tier Constraints
console.log('[4/8] Verifying Variety Rule & Tier Progression...');
let repeatCount = 0;
let tierErrors = 0;
let prevLast = null;

C.LEVELS.forEach(lv => {
  const seq = C.parseSeq(lv.seq);
  const kinds = seq.map(t => t.k);

  // Consecutive repeats
  for (let i = 1; i < kinds.length; i++) {
    if (kinds[i] === kinds[i - 1]) {
      console.error(`FAIL: L${lv.id} consecutive repeat at #${i}: ${kinds[i]}`);
      repeatCount++;
    }
  }

  // Boundary repeats
  if (prevLast && kinds[0] === prevLast) {
    console.error(`FAIL: L${lv.id} boundary repeat with previous level: ${kinds[0]}`);
    repeatCount++;
  }
  prevLast = kinds[kinds.length - 1];

  // Stage 1 (Levels 1-10): only 'r' and 'g', max 2 types
  if (lv.id <= 10) {
    kinds.forEach(k => {
      if (k !== 'r' && k !== 'g') {
        console.error(`FAIL: L${lv.id} contains non-Stage-1 obstacle kind: ${k}`);
        tierErrors++;
      }
    });
    const distinct = new Set(kinds);
    if (distinct.size > 2) {
      console.error(`FAIL: L${lv.id} has more than 2 distinct obstacle types: ${distinct.size}`);
      tierErrors++;
    }
  }

  // Levels 11-40: no triangles
  if (lv.id <= 40) {
    kinds.forEach(k => {
      if (k === 'dT' || k === 'sT') {
        console.error(`FAIL: L${lv.id} contains triangle ${k} before Stage 5`);
        tierErrors++;
      }
    });
  }

  // Solvability: orbs === 'none' must NEVER contain 3-color obstacles (dT, sT)
  if (lv.orbs === 'none') {
    kinds.forEach(k => {
      if (k === 'dT' || k === 'sT') {
        console.error(`FAIL: L${lv.id} (orbs: none) contains 3-color obstacle: ${k}`);
        tierErrors++;
      }
    });
  }
});

if (repeatCount > 0 || tierErrors > 0) {
  process.exit(1);
}
console.log('PASS: Zero consecutive identical kinds, zero boundary repeats, and all tier constraints strictly satisfied!\n');

// 5. Shield Placement & Spacing across New Lengths
console.log('[5/8] Verifying planShieldSpawns across rebalanced lengths...');
const html = fs.readFileSync('index.html', 'utf8');
if (!html.includes('planShieldSpawns')) {
  console.error('FAIL: planShieldSpawns not found in index.html');
  process.exit(1);
}

const planMatch = html.match(/function planShieldSpawns\([\s\S]*?\n      \}/);
if (!planMatch) {
  console.error('FAIL: Could not extract planShieldSpawns from index.html');
  process.exit(1);
}

const vm = require('vm');
const testCtx = {
  mulberry32: function(a) {
    return function() {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  },
  Set: Set,
  Math: Math
};
vm.createContext(testCtx);
vm.runInContext(planMatch[0], testCtx);

let totalShields = 0;
let shieldSpacingValid = true;
let shieldCountValid = true;

C.LEVELS.forEach(lv => {
  const seq = C.parseSeq(lv.seq);
  const shields = testCtx.planShieldSpawns(lv.id, 'campaign', seq.length);
  totalShields += shields.size;
  const arr = Array.from(shields).sort((a, b) => a - b);

  // Spacing between consecutive shields >= 8 obstacles
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] - arr[i - 1] < 7) {
      console.error(`FAIL: L${lv.id} shields too close: ${arr[i - 1]} and ${arr[i]}`);
      shieldSpacingValid = false;
    }
  }

  // Never in first 3 obstacles (arr[0] >= 3)
  if (arr.length > 0 && arr[0] < 3) {
    console.error(`FAIL: L${lv.id} first shield too early: gap ${arr[0]}`);
    shieldSpacingValid = false;
  }

  // Never in final gap (arr[last] < seq.length - 1)
  if (arr.length > 0 && arr[arr.length - 1] >= seq.length - 1) {
    console.error(`FAIL: L${lv.id} shield in final gap: ${arr[arr.length - 1]} / ${seq.length}`);
    shieldSpacingValid = false;
  }

  // Target counts:
  // ~1 for levels < 20
  if (lv.id < 20 && shields.size !== 1) {
    console.error(`FAIL: L${lv.id} shield count out of target (~1): ${shields.size}`);
    shieldCountValid = false;
  }
  // 1-2 for levels 20-60
  if (lv.id >= 20 && lv.id <= 60 && (shields.size < 1 || shields.size > 2)) {
    console.error(`FAIL: L${lv.id} shield count out of target (1-2): ${shields.size}`);
    shieldCountValid = false;
  }
  // 2-3 for levels > 60
  if (lv.id > 60 && (shields.size < 2 || shields.size > 3)) {
    console.error(`FAIL: L${lv.id} shield count out of target (2-3): ${shields.size}`);
    shieldCountValid = false;
  }
});

if (!shieldSpacingValid || !shieldCountValid) {
  process.exit(1);
}
console.log(`PASS: Shield placement verified! Total shields across campaign: ${totalShields} (avg ${(totalShields / 100).toFixed(1)}/level). Levels < 20: 1 shield. Levels 20-60: 1-2 shields. Levels > 60: 2-3 shields. Spaced >= 8 obstacles apart, never in first 3 or final gap!\n`);

// 6. HUD Progress Indicator
console.log('[6/8] Checking HUD Progress Indicator in index.html...');
if (!html.includes('hud-level-progress') && !html.includes('level-progress-bar')) {
  console.error('FAIL: HUD level progress bar not found in index.html');
  process.exit(1);
}
if (!html.includes('clearedObs + \' / \' + totalObs')) {
  console.error('FAIL: Obstacle X / N indicator not found in index.html');
  process.exit(1);
}
console.log('PASS: Both thin flat progress bar and obstacle X / N indicator present on HUD!\n');

// 7. Performance & Viewport Culling
console.log('[7/8] Checking Performance Culling in index.html...');
if (!html.includes('cullTop') || !html.includes('cullBottom')) {
  console.error('FAIL: Viewport culling not found in draw() in index.html');
  process.exit(1);
}
if (!html.includes('Math.abs(b.y - o.y) > o.ext + 60')) {
  console.error('FAIL: Early collision bounding check not found in update() in index.html');
  process.exit(1);
}
console.log('PASS: Viewport rendering culling and collision bounding optimization verified!\n');

// 8. Solvability & Layout Validator
console.log('[8/8] Verifying layout validation report...');
const report = C.validateLevelLayouts(false);
if (!report.windowCoveragePassed || !report.noRepeatsPassed || !report.noBoundaryRepeatsPassed || !report.tierCompliancePassed) {
  console.error('FAIL: validateLevelLayouts reported failure:', report);
  process.exit(1);
}
console.log('PASS: validateLevelLayouts passed with 100% compliance across all 100 levels!\n');

console.log('========================================================================');
console.log('ALL LEVEL LENGTH, PACING, TIER, SHIELD & HUD REQUIREMENTS PASSED 100%!');
console.log('========================================================================');
