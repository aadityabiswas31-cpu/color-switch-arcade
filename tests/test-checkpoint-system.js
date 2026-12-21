const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('=== TEST SUITE: CHECKPOINT SYSTEM IN COLOR SWITCH ARCADE ===');

// 1. Load campaign levels definition
const levelsContent = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');
const levelsSandbox = { window: {} };
vm.createContext(levelsSandbox);
vm.runInContext(levelsContent, levelsSandbox);
const CSA_CAMPAIGN = levelsSandbox.window.CSA_CAMPAIGN;
assert(CSA_CAMPAIGN && CSA_CAMPAIGN.LEVELS && CSA_CAMPAIGN.LEVELS.length === 100, 'Campaign levels loaded');

// 2. Extract checkpoint system and helper functions from index.html
const indexContent = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function extractBlock(content, startMarker, endMarker) {
  const s = content.indexOf(startMarker);
  if (s === -1) throw new Error('Start marker not found: ' + startMarker);
  const e = content.indexOf(endMarker, s);
  if (e === -1) throw new Error('End marker not found: ' + endMarker);
  return content.substring(s, e);
}

// Set up simulated browser environment
const mockGradient = { addColorStop: () => {} };
function createMockCanvas() {
  return {
    width: 360,
    height: 640,
    getContext: () => ({
      setTransform: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      beginPath: () => {},
      closePath: () => {},
      arc: () => {},
      moveTo: () => {},
      lineTo: () => {},
      rect: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      fillRect: () => {},
      fillText: () => {},
      drawImage: () => {},
      measureText: () => ({ width: 50 }),
      createRadialGradient: () => mockGradient,
      createLinearGradient: () => mockGradient,
      setLineDash: () => {},
      clearRect: () => {},
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      putImageData: () => {}
    }),
    getBoundingClientRect: () => ({ width: 360, height: 640, top: 0, left: 0 })
  };
}

  let stateSlots = [];
  let stateIdx = 0;
  let refSlots = [];
  let refIdx = 0;
  let effectSlots = [];
  let effectIdx = 0;
  let componentFn = null;
  let isRerendering = false;
  function rerender() {
    if (isRerendering) return;
    isRerendering = true;
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    try {
      if (componentFn) componentFn();
    } finally {
      isRerendering = false;
    }
  }

  const mockReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: (init) => {
      const slot = stateIdx++;
      if (stateSlots[slot] === undefined) {
        stateSlots[slot] = typeof init === 'function' ? init() : init;
      }
      const setter = (newVal) => {
        const nextVal = typeof newVal === 'function' ? newVal(stateSlots[slot]) : newVal;
        if (stateSlots[slot] !== nextVal) {
          stateSlots[slot] = nextVal;
          rerender();
        }
      };
      return [stateSlots[slot], setter];
    },
    useRef: (init) => {
      const slot = refIdx++;
      if (refSlots[slot] === undefined) {
        refSlots[slot] = { current: init === null ? mockCanvasInstance : init };
      }
      return refSlots[slot];
    },
    useEffect: (fn, deps) => {
      const slot = effectIdx++;
      const prevDeps = effectSlots[slot];
      let hasChanged = true;
      if (prevDeps && deps) {
        hasChanged = deps.length !== prevDeps.length || deps.some((d, i) => d !== prevDeps[i]);
      }
      if (hasChanged) {
        effectSlots[slot] = deps;
        fn();
      }
    },
    useCallback: (fn) => fn
  };

  const mockCanvasInstance = createMockCanvas();

  const env = {
    React: mockReact,
    ReactDOM: {
      createRoot: () => ({
        render: (element) => {
          if (element && typeof element.type === 'function') {
            componentFn = element.type;
            rerender();
          }
        }
      })
    },
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    window: {
      CSA_CAMPAIGN,
      location: { hostname: 'localhost', protocol: 'http:', search: '?test=1' },
      addEventListener: () => {},
      removeEventListener: () => {},
      visualViewport: { width: 360, height: 640, addEventListener: () => {}, removeEventListener: () => {} },
      innerWidth: 360,
      innerHeight: 640,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
      AudioContext: function () {
        return {
          createGain: () => ({ connect: () => {}, gain: { value: 1, setValueAtTime: () => {} } }),
          createOscillator: () => ({ connect: () => {}, start: () => {}, stop: () => {}, type: 'sine', frequency: { value: 440, setValueAtTime: () => {} } }),
          destination: {},
          currentTime: 0
        };
      }
    },
    document: {
      documentElement: { classList: { add: () => {}, remove: () => {} } },
      querySelector: () => ({ offsetHeight: 62 }),
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: (tag) => {
        if (tag === 'canvas') return mockCanvasInstance;
        return { style: {} };
      },
      getElementById: (id) => {
        if (id === 'app') return { appendChild: () => {} };
        return null;
      }
    },
    navigator: { vibrate: () => {} },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance: { now: () => Date.now() },
    requestAnimationFrame: (cb) => setTimeout(cb, 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    Image: function () {
      this.src = '';
      this.onload = null;
      this.onerror = null;
    },
    console
  };
  env.window.window = env.window;
  env.window.document = env.document;
  env.window.React = mockReact;
  env.window.localStorage = env.localStorage;

vm.createContext(env);

// Load script tag content from index.html into sandbox
const scriptMatches = indexContent.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi);
assert(scriptMatches && scriptMatches.length > 0, 'Found script tag in index.html');
const gameScript = scriptMatches[scriptMatches.length - 1]
  .replace(/<script[^>]*>/i, '')
  .replace(/<\/script>/i, '');

// Execute game script in sandbox
try {
  vm.runInContext(gameScript, env);
} catch (e) {
  console.error('Error running gameScript in sandbox:', e);
  throw e;
}

const csa = env.window.__csa;
assert(csa, 'window.__csa must be exported in test mode');
assert(csa.CHECKPOINT_CONFIG, 'CHECKPOINT_CONFIG must be exported');
assert(csa.computeCheckpoints, 'computeCheckpoints must be exported');
assert(csa.getCheckpointCount, 'getCheckpointCount must be exported');

console.log('\n--- PART 1: PLACEMENT & SCALING RULES ACROSS ALL 100 LEVELS ---');
const config = csa.CHECKPOINT_CONFIG;
console.log('CHECKPOINT_CONFIG:', JSON.stringify(config, null, 2));

const stageCounts = {};
let totalCheckpointsAllLevels = 0;

for (let lvl = 1; lvl <= 100; lvl++) {
  const lvDef = CSA_CAMPAIGN.LEVELS.find(l => l.id === lvl);
  assert(lvDef, `Level ${lvl} definition exists`);
  const seq = CSA_CAMPAIGN.parseSeq(lvDef.seq);
  const n = seq.length;

  const count = csa.getCheckpointCount(lvl, n);
  assert(count >= 1 && count <= 4, `Level ${lvl} count ${count} must be between 1 and 4`);

  if (n < 18) {
    assert(count === 1, `Level ${lvl} (length ${n} < 18) must have count 1, got ${count}`);
  } else if (n < 32) {
    assert(count === 2, `Level ${lvl} (length ${n} < 32) must have count 2, got ${count}`);
  } else if (n < 46) {
    assert(count === 3, `Level ${lvl} (length ${n} < 46) must have count 3, got ${count}`);
  } else {
    assert(count === 4, `Level ${lvl} (length ${n} >= 46) must have count 4, got ${count}`);
  }

  const stage = Math.ceil(lvl / 10);
  if (!stageCounts[stage]) stageCounts[stage] = [];
  stageCounts[stage].push(count);

  // Now test actual level build and computed checkpoints
  csa.startLevel(lvl);
  const state = csa.getState();
  assert(state, `State for level ${lvl} retrieved`);
  const cps = state.checkpoints;
  assert(Array.isArray(cps), `Level ${lvl} state.checkpoints is array`);
  assert(cps.length === count, `Level ${lvl} actual checkpoint count ${cps.length} matches expected ${count}`);

  totalCheckpointsAllLevels += cps.length;

  // Check placement properties
  const shieldGaps = csa.planShieldSpawns(lvl, 'campaign', n);
  for (let ci = 0; ci < cps.length; ci++) {
    const cp = cps[ci];
    assert(!shieldGaps.has(cp.gapIndex), `Level ${lvl} CP ${ci} in gap ${cp.gapIndex} must NOT conflict with shield gap`);
    assert(cp.gapIndex >= config.minGapIndex, `Level ${lvl} CP ${ci} gap ${cp.gapIndex} >= minGapIndex ${config.minGapIndex}`);
    assert(cp.gapIndex <= n - 2, `Level ${lvl} CP ${ci} gap ${cp.gapIndex} <= n - 2`);

    if (ci > 0) {
      const prevCp = cps[ci - 1];
      const gapDiff = Math.abs(cp.gapIndex - prevCp.gapIndex);
      assert(gapDiff >= config.minCheckpointSpacing, `Level ${lvl} spacing between CP ${ci - 1} and ${ci} (${gapDiff}) >= ${config.minCheckpointSpacing}`);
    }

    // Clearance and runway checks
    const scale = (state.phys && state.phys.scale) ? state.phys.scale : 1.0;
    const prevObs = state.obs[cp.gapIndex - 1];
    const currObs = state.obs[cp.gapIndex];
    const y_lower_edge = prevObs.y - prevObs.ext;
    const y_upper_edge = currObs.y + currObs.ext;
    const runway = cp.y - y_upper_edge;
    const prevClearance = y_lower_edge - cp.y;

    assert(runway >= config.recoveryRunway * scale - 0.1, `Level ${lvl} CP ${ci} runway (${runway.toFixed(1)}px) >= recoveryRunway (${(config.recoveryRunway * scale).toFixed(1)}px)`);
    assert(prevClearance >= config.minObstacleClearance * scale - 0.1, `Level ${lvl} CP ${ci} clearance (${prevClearance.toFixed(1)}px) >= minObstacleClearance (${(config.minObstacleClearance * scale).toFixed(1)}px)`);

    // Verify clearance from color gates (orbs)
    for (const orb of state.items) {
      const dist = Math.abs(cp.y - orb.y);
      assert(dist >= config.minGateClearance * scale - 0.1, `Level ${lvl} CP ${ci} distance to orb (${dist.toFixed(1)}px) >= minGateClearance (${(config.minGateClearance * scale).toFixed(1)}px)`);
    }
  }

  // Verify determinism: rebuilding level gives identical checkpoint coordinates
  const firstCoords = cps.map(c => ({ gap: c.gapIndex, y: c.y }));
  csa.startLevel(lvl);
  const secondState = csa.getState();
  const secondCoords = secondState.checkpoints.map(c => ({ gap: c.gapIndex, y: c.y }));
  assert.deepStrictEqual(firstCoords, secondCoords, `Level ${lvl} checkpoint placement is 100% deterministic`);
}

console.log('PASS: All 100 campaign levels verified for count scaling, spacing, runway, clearances, and determinism.');
console.log(`Total checkpoints across all 100 levels: ${totalCheckpointsAllLevels}`);
console.log('Stage checkpoint distribution:');
for (let s = 1; s <= 10; s++) {
  console.log(`  Stage ${s} (Levels ${(s - 1) * 10 + 1}-${s * 10}): [${stageCounts[s].join(', ')}]`);
}

console.log('\n--- PART 2: ENDLESS MODE (0 CHECKPOINTS) ---');
csa.startEndless();
const endlessState = csa.getState();
assert(endlessState.checkpoints.length === 0, 'Endless mode has 0 checkpoints');
console.log('PASS: Endless mode correctly initialized with 0 checkpoints.');

console.log('\n--- PART 3: CHECKPOINT ACTIVATION, TOAST, SNAPSHOT & RESPAWN ---');
csa.startLevel(10); // Level 10 has 2 checkpoints
let st = csa.getState();
assert.strictEqual(st.checkpoint.activeId, -1, 'Initial activeId is -1');
assert.strictEqual('respawnsRemaining' in st.checkpoint, false, 'Per-checkpoint resume cap removed');
assert.strictEqual('maxRespawns' in config, false, 'CHECKPOINT_CONFIG.maxRespawns removed');
assert.strictEqual(st.checkpoint.lastActive, null, 'Initial lastActive is null');

const cp0 = st.checkpoints[0];
console.log(`Level 10 CP 0: gap=${cp0.gapIndex}, y=${cp0.y}`);

// Move ball and camera up to reach CP 0
st.score = 150;
st.obstaclesCleared = cp0.gapIndex;
st.ball.y = cp0.y + 10;
st.ball.vy = -300;
st.ball.isGrounded = false;
st.ball.spawnY = cp0.y + 100;
st.cam = cp0.y - 300;
st.started = true;

console.log('Before step: ball.y =', st.ball.y, 'cp0.y =', cp0.y, 'cam =', st.cam);
csa.step(4, 1 / 60);
st = csa.getState();
console.log('After step: ball.y =', st.ball.y, 'isGrounded =', st.ball.isGrounded, 'dying =', st.dying);
assert.strictEqual(cp0.active, true, 'CP 0 marked active upon reach');
assert.strictEqual(st.checkpoint.activeId, 0, 'st.checkpoint.activeId updated to 0');
assert(st.checkpoint.lastActive !== null, 'st.checkpoint.lastActive snapshot saved');
assert.strictEqual(st.checkpoint.lastActive.score, 150, 'Snapshot stored score');
assert.strictEqual(st.checkpoint.lastActive.obstaclesCleared, cp0.gapIndex, 'Snapshot stored obstaclesCleared');
assert(st.checkpoint.toast !== null, 'Toast generated on checkpoint reach');
assert.strictEqual(st.checkpoint.toast.text, 'CHECKPOINT 1/2', 'Toast text format correct');

console.log('PASS: Checkpoint 0 reached, snapshot saved, toast triggered.');

console.log('\n--- PART 4: FATAL COLLISION & RESPAWN FLOW ---');
// Simulate fatal collision past CP 0: place ball on obstacle circumference with non-matching color
const upcomingObs = st.obs[cp0.gapIndex];

function makeBallDie(targetObs) {
  st.inv = 0;
  st.ball.isGrounded = false;
  const o = targetObs || st.obs[cp0.gapIndex];
  const extent = o.ext || 120;
  let found = false;
  for (let dy = -extent; dy <= extent; dy += 2) {
    st.ball.y = o.y + dy;
    for (let col = 0; col < 4; col++) {
      st.ball.col = col;
      if (csa.hit(o)) {
        found = true;
        break;
      }
    }
    if (found) break;
  }
  st.ball.vy = 0;
  if (st.ign) st.ign.clear();
  st.cam = st.ball.y - 300;
  st.ball.spawnY = st.ball.y + 100;

  let steps = 0;
  while (!st.dying && steps < 10) {
    csa.step(1, 1 / 60);
    st = csa.getState();
    steps++;
  }
}

makeBallDie(upcomingObs);
assert(st.dying, 'Fatal collision triggered dying state');
console.log('Ball destruction triggered. Advancing frames through death animation...');

// Advance frames through dyingTimer and confirm checkpoint choice resume
function finishDyingAndConfirmResume() {
  let steps = 0;
  while (st.dying && steps < 70) {
    csa.step(1, 1 / 60);
    st = csa.getState();
    steps++;
  }
  if (st.awaitingCheckpointChoice) {
    if (csa.livesStore.getLives() <= 0) csa.livesStore.grantAdLife();
    csa.confirmCheckpointResume();
    st = csa.getState();
    let cdSteps = 0;
    while (st.resumeCountdown && st.resumeCountdown.active && cdSteps < 200) {
      csa.step(1, 1 / 60);
      st = csa.getState();
      cdSteps++;
    }
  }
  return steps;
}

let dyingSteps = finishDyingAndConfirmResume();

assert(!st.dying, 'Dying state cleared after respawn');
assert(!st.over, 'Game is not over; player respawned');
assert.strictEqual(st.ball.x, cp0.x, 'Ball X placed at checkpoint spawn point');
assert.strictEqual(st.ball.y, cp0.y, 'Ball Y placed at checkpoint spawn point');
assert.strictEqual(st.ball.vy, 0, 'Ball vy zeroed');
assert.strictEqual(st.ball.isGrounded, true, 'Ball isGrounded true (waiting for tap)');
assert(st.inv > 1.0, `Invulnerability granted (s.inv=${st.inv}s)`);
assert.strictEqual(st.boost.flow, 0, 'Boost flow cleanly reset to 0');
assert.strictEqual(st.boost.state, 'IDLE', 'Boost state reset to IDLE');
assert.strictEqual(st.score, 150, 'Score preserved from snapshot');
assert.strictEqual(st.obstaclesCleared, cp0.gapIndex, 'Obstacles cleared preserved from snapshot');

console.log('PASS: Respawn 1 restored state cleanly, placed ball on grounded checkpoint, invulnerable 1.5s.');

console.log('\n--- PART 5: UNLIMITED RESUMES AT SAME CHECKPOINT (LIMITED ONLY BY LIVES) ---');
// Resume 2nd, 3rd, 4th, and 5th times from the SAME checkpoint (lives: 4 -> 3 -> 2 -> 1 -> 0)
for (let r = 2; r <= 5; r++) {
  makeBallDie(upcomingObs);
  dyingSteps = finishDyingAndConfirmResume();
  assert(!st.over, `Player still alive on resume #${r} (no per-checkpoint 3-use cap)`);
  assert.strictEqual(st.ball.y, cp0.y, `Ball respawned at CP 0 on resume #${r}`);
}
assert.strictEqual(csa.livesStore.getLives(), 0, 'All 5 lives spent across 5 consecutive resumes on same checkpoint');

// 6th death at 0 lives still offers checkpoint choice (via Watch Ad to Resume)
makeBallDie(upcomingObs);
dyingSteps = 0;
while (st.dying && dyingSteps < 70) {
  csa.step(1, 1 / 60);
  st = csa.getState();
  dyingSteps++;
}
assert.strictEqual(st.awaitingCheckpointChoice, true, 'Checkpoint choice still offered at 0 lives (via Ad or Restart)');
console.log('PASS: 5+ resumes at same checkpoint succeeded with no 3-use limit.');

console.log('\n--- PART 6: QUICK RETRY / RESTART RESETS CHECKPOINT STATE ---');
csa.restart();
st = csa.getState();
assert.strictEqual(st.checkpoint.activeId, -1, 'Restart reset activeId to -1');
assert.strictEqual(st.checkpoint.lastActive, null, 'Restart reset lastActive snapshot');
console.log('PASS: Restart completely resets checkpoint state.');

console.log('\n--- PART 7: PREVENTING CULLING BUG & RESPAWN IN POPULATED AREA ---');
// Ensure lives available before entering Level 50
while (csa.livesStore.getLives() < 2) csa.livesStore.grantAdLife();
// Start Level 50 (a long stage 5 level with 35+ obstacles and 3 checkpoints)
csa.startLevel(50);
st = csa.getState();
const totalLevel50Obs = st.obs.length;
assert(totalLevel50Obs >= 30, `Level 50 has ${totalLevel50Obs} obstacles`);
const l50cp0 = st.checkpoints[0];

// Reach checkpoint 0
st.score = 200;
st.obstaclesCleared = l50cp0.gapIndex;
st.ball.y = l50cp0.y + 10;
st.ball.vy = -300;
st.ball.isGrounded = false;
st.ball.spawnY = l50cp0.y + 100;
st.cam = l50cp0.y - 300;
st.started = true;
csa.step(4, 1 / 60);
st = csa.getState();
assert.strictEqual(l50cp0.active, true, 'Level 50 CP 0 reached and active');
assert.strictEqual(st.checkpoint.activeId, 0, 'Level 50 CP 0 activeId is 0');
assert(st.checkpoint.lastActive !== null, 'Snapshot saved at CP 0');

// Level 50 (id >= 31) triggers Checkpoint Rush on checkpoint activation: complete the rush normally before testing highObs death
for (let rf = 0; rf < 300 && st.rush && (st.rush.state === 'DASHING' || st.rush.state === 'HOLD'); rf++) {
  csa.step(1, 1 / 60);
  st = csa.getState();
}
if (st.rush && st.rush.state === 'READY_WAIT') {
  csa.tap();
  st = csa.getState();
}

// Now simulate climbing 6 obstacles higher into the level (before reaching CP 1)
// Camera moves up by > 2000px, which previously culled obstacles around CP 0
const highObs = st.obs[l50cp0.gapIndex + 6];
st.ball.y = highObs.y;
st.cam = highObs.y - 200; // Camera moves far above checkpoint 0
st.ball.spawnY = highObs.y + 100;
st.ball.isGrounded = false;

// Step 30 frames while camera is scrolled far up
csa.step(30, 1 / 60);
st = csa.getState();

// Verify that in level mode, s.obs was NOT culled!
assert.strictEqual(st.obs.length, totalLevel50Obs, `Obstacles count maintained without culling (${st.obs.length} === ${totalLevel50Obs})`);

// Now die up here near highObs
makeBallDie(highObs);
assert(st.dying, 'Died at high obstacle');
dyingSteps = finishDyingAndConfirmResume();

// Player must respawn at CP 0!
assert.strictEqual(st.ball.y, l50cp0.y, 'Respawned at CP 0');
assert.strictEqual(st.checkpoint.activeId, 0, 'Active CP is 0');
assert.strictEqual(st.obs.length, totalLevel50Obs, 'All obstacles present on respawn');

// Verify that the world immediately ahead of the ball is NOT empty!
const aheadWithin1_5Screens = st.obs.filter(o => o.y < st.ball.y && o.y >= st.ball.y - 640 * 1.5);
assert(aheadWithin1_5Screens.length >= 2, `World ahead of checkpoint has obstacles (${aheadWithin1_5Screens.length} >= 2)`);
console.log(`PASS: Obstacles preserved after climbing 15 obstacles ahead. Respawn lands in populated area with ${aheadWithin1_5Screens.length} obstacles ahead.`);

console.log('\n--- PART 8: ADVANCING TO SUBSEQUENT CHECKPOINTS (CP 0 -> CP 1) ---');
// From CP 0, climb to CP 1
const l50cp1 = st.checkpoints[1];
assert(l50cp1.y < l50cp0.y, 'CP 1 is higher up in the level than CP 0');
st.score = 500;
st.obstaclesCleared = l50cp1.gapIndex;
st.ball.y = l50cp1.y + 10;
st.ball.vy = -300;
st.ball.isGrounded = false;
st.ball.spawnY = l50cp1.y + 100;
st.cam = l50cp1.y - 300;

csa.step(4, 1 / 60);
st = csa.getState();
assert.strictEqual(l50cp1.active, true, 'CP 1 is now active');
assert.strictEqual(st.checkpoint.activeId, 1, 'Active checkpoint ID updated to 1');
assert.strictEqual(st.checkpoint.lastActive.id, 1, 'Snapshot updated to CP 1');
assert.strictEqual(st.checkpoint.lastActive.spawnY, l50cp1.y, 'Snapshot spawnY is CP 1 y');

for (let rf = 0; rf < 300 && st.rush && (st.rush.state === 'DASHING' || st.rush.state === 'HOLD'); rf++) {
  csa.step(1, 1 / 60);
  st = csa.getState();
}
if (st.rush && st.rush.state === 'READY_WAIT') {
  csa.tap();
  st = csa.getState();
}

// Now die after CP 1
const obsPastCp1 = st.obs[l50cp1.gapIndex];
makeBallDie(obsPastCp1);
dyingSteps = finishDyingAndConfirmResume();

// Verify respawn is at CP 1, NOT CP 0
assert.strictEqual(st.ball.y, l50cp1.y, 'Respawned at CP 1 (not CP 0)');
assert.strictEqual(st.checkpoint.activeId, 1, 'Active CP is 1');
const aheadOfCp1 = st.obs.filter(o => o.y < st.ball.y && o.y >= st.ball.y - 640 * 1.5);
assert(aheadOfCp1.length >= 2, `World ahead of CP 1 is populated (${aheadOfCp1.length} obstacles)`);
console.log(`PASS: Advanced to CP 1, died, and cleanly respawned at CP 1.`);

console.log('\n--- PART 9: SAFETY NET REBUILD VERIFICATION ---');
// Intentionally corrupt s.obs by removing all obstacles ahead of CP 1 to simulate edge-case data loss
st.obs = st.obs.filter(o => o.y >= l50cp1.y); // Delete everything ahead!
assert.strictEqual(st.obs.filter(o => o.y < l50cp1.y && o.y >= l50cp1.y - 640 * 1.5).length, 0, 'Artificially emptied obstacles ahead');

// Trigger respawn at checkpoint
csa.respawnAtCheckpoint();
st = csa.getState();

// The safety net MUST have rebuilt the level sequence from definition!
const safetyNetAhead = st.obs.filter(o => o.y < l50cp1.y && o.y >= l50cp1.y - 640 * 1.5);
assert(safetyNetAhead.length >= 2, `Safety net reconstructed level ahead of CP 1 (${safetyNetAhead.length} obstacles restored)`);
assert.strictEqual(st.ball.y, l50cp1.y, 'Ball correctly positioned at CP 1 after safety net rebuild');
console.log(`PASS: Safety net successfully rebuilt level sequence when obstacles were empty ahead.`);

console.log('\n--- PART 10: SHIELD & BOOST INTERACTION WITH CHECKPOINTS ---');
// Ensure at least 1 life before entering Level 20
if (csa.livesStore.getLives() <= 0) csa.livesStore.grantAdLife();
// Start Level 20
csa.startLevel(20);
st = csa.getState();
const l20cp0 = st.checkpoints[0];

// Give player shield before crossing CP 0
st.shields = 1;
if (st.protectShield) {
  st.protectShield.active = true;
  st.protectShield.wasActive = true;
}

// Reach CP 0
st.ball.y = l20cp0.y + 10;
st.ball.vy = -300;
st.ball.isGrounded = false;
st.ball.spawnY = l20cp0.y + 100;
st.cam = l20cp0.y - 300;
st.started = true;
csa.step(4, 1 / 60);
st = csa.getState();

assert.strictEqual(l20cp0.active, true, 'CP 0 reached');
assert.strictEqual(st.checkpoint.lastActive.shields, 1, 'Snapshot captured active shield');
assert.strictEqual(st.checkpoint.lastActive.protectShieldWasActive, true, 'Snapshot captured protectShield');

// Put player in Boost mode
if (st.boost) {
  st.boost.state = 'ACTIVE';
  st.boost.flow = 0.8;
  st.boost.timeScale = 0.5;
  st.boost.bannerActive = true;
}

// Hit 1: Obstacle hit absorbs the shield
const l20obs = st.obs[l20cp0.gapIndex];
makeBallDie(l20obs);
assert.strictEqual(st.shields, 0, 'First hit consumed the active shield (deflected death)');
assert.strictEqual(st.dying, false, 'Player survived first hit thanks to shield');

// Hit 2: Now without shield, second hit triggers death
makeBallDie(l20obs);
assert.strictEqual(st.dying, true, 'Second hit without shield triggers death');

dyingSteps = finishDyingAndConfirmResume();

// Check that shield was restored according to snapshot
assert.strictEqual(st.shields, 1, 'Shield restored from checkpoint snapshot');
if (st.protectShield) {
  assert.strictEqual(st.protectShield.active, true, 'Protective shield active after respawn');
}

// Check that boost mode was cleanly reset
if (st.boost) {
  assert.strictEqual(st.boost.state, 'IDLE', 'Boost state reset to IDLE');
  assert.strictEqual(st.boost.flow, 0, 'Boost flow reset to 0');
  assert.strictEqual(st.boost.timeScale, 1.0, 'Slow-mo / timeScale reset to 1.0');
  assert.strictEqual(st.boost.bannerActive, false, 'Boost banner deactivated');
}

// Test double-reset / respawning re-entrancy guard
st.checkpoint.respawning = true;
st.inv = 0;
csa.respawnAtCheckpoint();
assert.strictEqual(st.inv, 0, 'Re-entrant respawnAtCheckpoint blocked by respawning flag');
st.checkpoint.respawning = false;

console.log('PASS: Shield cleanly restored, Boost mode cleanly reset, and respawning concurrency guard verified.');

console.log('\n========================================');
console.log('ALL CHECKPOINT SYSTEM TESTS PASSED 100%!');
console.log('========================================\n');
process.exit(0);
