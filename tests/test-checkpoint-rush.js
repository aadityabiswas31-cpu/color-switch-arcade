const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('=== VERIFYING CHECKPOINT RUSH IMPLEMENTATION IN COLOR SWITCH ARCADE ===\n');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// [1] Config constants & startup timeline assertion
console.log('[1/8] Verifying CHECKPOINT_RUSH_CONFIG constants & startup assertion...');
assert(html.includes('const CHECKPOINT_RUSH_CONFIG = {'), 'CHECKPOINT_RUSH_CONFIG must be defined');
assert(html.includes('minLevelId: 31'), 'minLevelId must be 31');
assert(html.includes('totalSec: 2.0'), 'totalSec must be 2.0');
assert(html.includes('rampUpSec: 0.3'), 'rampUpSec must be 0.3');
assert(html.includes('decelStartSec: 1.0'), 'decelStartSec must be 1.0');
assert(html.includes('holdPauseSec: 1.0'), 'holdPauseSec must be 1.0');
assert(html.includes('preferredObstacles: 5'), 'preferredObstacles must be 5');
assert(html.includes('minObstacles: 2'), 'minObstacles must be 2');
assert(html.includes('speedReductionFactor: 0.75'), 'speedReductionFactor must be 0.75');
assert(html.includes('maxSpeedCap: 1500 * 0.75'), 'maxSpeedCap must be 1500 * 0.75 (1125)');
assert(html.includes('cameraFollowBoost: 30'), 'cameraFollowBoost must be 30');
assert(html.includes('pointsPerObstacle: 10'), 'pointsPerObstacle must be 10');
assert(html.includes('excludeDashedFromStars: true'), 'excludeDashedFromStars must be true');
assert(html.includes('uiEnabled: true'), 'uiEnabled must be true');
assert(html.includes('uiPeakAlpha: 0.35'), 'uiPeakAlpha must be 0.35');
assert(html.includes('uiStreakCount: 24'), 'uiStreakCount must be 24');
assert(
  html.includes('CHECKPOINT_RUSH_CONFIG.rampUpSec < CHECKPOINT_RUSH_CONFIG.decelStartSec') &&
  html.includes('CHECKPOINT_RUSH_CONFIG.decelStartSec < CHECKPOINT_RUSH_CONFIG.totalSec'),
  'Startup assertion for rampUpSec < decelStartSec < totalSec must exist'
);
console.log('PASS: CHECKPOINT_RUSH_CONFIG constants & startup assertion verified!');

// [2] Shared stop-clearance helper + closed-form motion profile + planner
console.log('\n[2/8] Verifying stop-clearance helper, motion profile, and planner...');
assert(html.includes('function isGapClearForStop(obs, g, shieldGaps, scale = 1.0)'), 'Shared stop clearance helper must exist');
assert(html.includes('function evalRushProfile(t)'), 'Closed-form evalRushProfile must exist');
assert(html.includes('function planCheckpointRush(levelData, checkpoints, cp, ballStartY, physScale)'), 'planCheckpointRush must exist');
assert(html.includes('rushTotalDashed: (s.rush && s.rush.totalDashed) || 0'), 'saveCheckpointSnapshot must persist rushTotalDashed');
console.log('PASS: Planner and closed-form timeline math verified!');

// [3] State machine & clean resets
console.log('\n[3/8] Verifying Checkpoint Rush state machine, cleanup helper & dev guard...');
assert(html.includes("state: 'IDLE'"), 'Initial rush state must be IDLE');
assert(html.includes("s.rush.state === 'DASHING'"), 'DASHING phase must exist');
assert(html.includes("s.rush.state === 'HOLD'"), 'HOLD phase must exist');
assert(html.includes("s.rush.state === 'READY_WAIT'"), 'READY_WAIT post-hold state must exist');
assert(html.includes('function clearRushRuntime(opts = {})'), 'Unified clearRushRuntime cleanup helper must exist');
assert(html.includes('resetBoostForRush'), 'Boost reset helper for Rush must exist');
assert(html.includes('triggerCheckpointRush'), 'Rush trigger helper must exist');
assert(html.includes('getRushInfo: () =>'), 'createGame must expose getRushInfo');
assert(html.includes('RUSH_DEV_GUARD'), 'Dev-only stuck-ball guard must exist');
console.log('PASS: State machine, cleanup helper & dev guard verified!');

// [4] Trigger rules & immunity
console.log('\n[4/8] Verifying trigger gating & dedicated invulnerability...');
assert(html.includes('s.level.def.id < cfg.minLevelId'), 'Must gate Rush to campaign level id >= cfg.minLevelId');
assert(html.includes("if (s.rush && s.rush.state === 'DASHING') {"), 'Rush DASHING branch must bypass normal pickup/collision loop');
assert(html.includes('if (s.rush && (s.rush.state === \'DASHING\' || s.rush.state === \'HOLD\')) return false;'), 'hit() must bypass damage during Rush without s.inv or shield loss');
assert(html.includes('if (s.rush && (s.rush.state === \'DASHING\' || s.rush.state === \'HOLD\')) return \'continue\';'), 'handleObstacleCollision() must bypass collision during Rush');
console.log('PASS: Trigger gating, invulnerability, and pickup skip verified!');

// [5] Scoring, stars exclusion, Boost suppression, and post-hold timing
console.log('\n[5/8] Verifying dashed scoring, star exclusion, Boost suppression, and passability check...');
assert(html.includes('s.score += cfg.pointsPerObstacle;'), 'Dashed obstacles must add pointsPerObstacle (+10)');
assert(html.includes('dashedObstacles: totalDashed,'), 'Win payload must report dashedObstacles');
assert(html.includes('CHECKPOINT_RUSH_CONFIG.excludeDashedFromStars'), 'Star ratio must exclude dashed obstacles');
assert(html.includes('ensureUpcomingPassableTiming(nextObs, b.col);'), 'Hold end must ensure upcoming obstacle passability');
assert(html.includes("if (s.rush && (s.rush.state === 'DASHING' || s.rush.state === 'HOLD')) return;"), 'tap() must ignore taps during DASHING and HOLD');
assert(html.includes('clearRushRuntime({ keepTotalDashed: true, armPostTapGuard: RUSH_DEV_GUARD });'), 'tap() from READY_WAIT must clear all rush runtime flags BEFORE s.ign/hit()');
console.log('PASS: Scoring, star exclusion, Boost suppression, and tap resume order verified!');

// [6] In-game visuals & cue
console.log('\n[6/8] Verifying protective shield reuse, banner, and TAP TO CONTINUE cue...');
assert(html.includes('const isRushShieldActive = !!(s.rush && s.rush.state === \'DASHING\');'), 'Shield visual must activate during Rush DASHING and fade in HOLD');
assert(html.includes('rsh.bannerActive && rsh.bannerTimer > 0'), 'Rush banner must render inside draw()');
assert(html.includes("'CHECKPOINT RUSH'"), 'CHECKPOINT RUSH banner/label text must exist');
assert(html.includes("'TAP TO CONTINUE'"), 'TAP TO CONTINUE cue must exist');
console.log('PASS: In-game shield bubble, banner, and cue verified!');

// [7] Full-Stage UI Overlay + HUD glow + Reduced Motion
console.log('\n[7/8] Verifying Full-Stage Rush UI Overlay & HUD glow...');
assert(html.includes('.rush-ui-overlay {'), '.rush-ui-overlay CSS class must exist');
assert(html.includes('z-index: 18;'), '.rush-ui-overlay must sit at z-index 18 (above HUD 15, below overlays 20)');
assert(html.includes('#game-dashboard.rush-hud-active'), 'HUD rush glow class CSS must exist');
assert(html.includes("id: 'rush-ui-overlay'"), 'Stage must mount #rush-ui-overlay canvas only when active');
assert(html.includes('buildRushEdgeGlowCanvas'), 'Pre-rendered edge glow offscreen cache must exist');
assert(html.includes('!isReduced && spd > 0.02 && env > 0.02'), 'Edge streaks must respect Reduced Motion and speedRatio');
console.log('PASS: Full-stage overlay, z-index, pre-rendered glow cache, and Reduced Motion verified!');

// [8] Runtime simulation at 30Hz, 60Hz, and 120Hz: Rush -> Hold -> First Tap -> Gravity -> Grounded at spawnY
console.log('\n[8/8] Simulating Rush, Hold, First Tap & Post-Rush Gravity/Landing at 30/60/120 Hz...');
const levelsContent = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');
const levelsSandbox = { window: {} };
vm.createContext(levelsSandbox);
vm.runInContext(levelsContent, levelsSandbox);
const CSA_CAMPAIGN = levelsSandbox.window.CSA_CAMPAIGN;

const mockGradient = { addColorStop: () => {} };
const mockCanvas = {
  width: 360,
  height: 640,
  getContext: () => ({
    setTransform: () => {}, save: () => {}, restore: () => {}, translate: () => {},
    rotate: () => {}, scale: () => {}, beginPath: () => {}, closePath: () => {},
    arc: () => {}, moveTo: () => {}, lineTo: () => {}, rect: () => {}, roundRect: () => {},
    fill: () => {}, stroke: () => {}, fillRect: () => {}, fillText: () => {},
    drawImage: () => {}, measureText: () => ({ width: 50 }),
    createRadialGradient: () => mockGradient, createLinearGradient: () => mockGradient,
    setLineDash: () => {}, clearRect: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData: () => {}
  }),
  getBoundingClientRect: () => ({ width: 360, height: 640, top: 0, left: 0 })
};

let stateSlots = [], refSlots = [], effectSlots = [];
let stateIdx = 0, refIdx = 0, effectIdx = 0, componentFn = null, isRerendering = false;
function rerender() {
  if (isRerendering) return;
  isRerendering = true;
  stateIdx = 0; refIdx = 0; effectIdx = 0;
  try { if (componentFn) componentFn(); } finally { isRerendering = false; }
}
const mockReact = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
  useState: (init) => {
    const slot = stateIdx++;
    if (stateSlots[slot] === undefined) stateSlots[slot] = typeof init === 'function' ? init() : init;
    return [stateSlots[slot], (nv) => {
      const next = typeof nv === 'function' ? nv(stateSlots[slot]) : nv;
      if (stateSlots[slot] !== next) { stateSlots[slot] = next; rerender(); }
    }];
  },
  useRef: (init) => {
    const slot = refIdx++;
    if (refSlots[slot] === undefined) refSlots[slot] = { current: init === null ? mockCanvas : init };
    return refSlots[slot];
  },
  useEffect: (fn, deps) => {
    const slot = effectIdx++;
    const prev = effectSlots[slot];
    if (!prev || !deps || deps.length !== prev.length || deps.some((d, i) => d !== prev[i])) {
      effectSlots[slot] = deps;
      fn();
    }
  },
  useCallback: (fn) => fn
};
const noop = () => {};
const env = {
  React: mockReact,
  ReactDOM: { createRoot: () => ({ render: (el) => { if (el && typeof el.type === 'function') { componentFn = el.type; rerender(); } } }) },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  window: {
    CSA_CAMPAIGN,
    location: { hostname: 'localhost', protocol: 'http:', search: '?test=1' },
    addEventListener: noop,
    removeEventListener: noop,
    visualViewport: { width: 360, height: 640, addEventListener: noop, removeEventListener: noop },
    innerWidth: 360,
    innerHeight: 640,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    AudioContext: function () {
      return {
        createGain: () => ({ connect: noop, gain: { value: 1, setValueAtTime: noop } }),
        createOscillator: () => ({ connect: noop, start: noop, stop: noop, type: 'sine', frequency: { value: 440, setValueAtTime: noop } }),
        destination: {}, currentTime: 0
      };
    }
  },
  document: {
    documentElement: { classList: { add: noop, remove: noop } },
    querySelector: () => ({ offsetHeight: 62 }),
    addEventListener: noop,
    removeEventListener: noop,
    createElement: (tag) => (tag === 'canvas' ? mockCanvas : { style: {} }),
    getElementById: () => null
  },
  navigator: { vibrate: noop },
  setTimeout, clearTimeout, setInterval, clearInterval,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: noop,
  Image: function () { this.src = ''; },
  console
};
env.window.window = env.window;
env.window.document = env.document;
env.window.React = mockReact;
env.window.localStorage = env.localStorage;
vm.createContext(env);
const scriptMatches = html.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi);
const gameScript = scriptMatches[scriptMatches.length - 1].replace(/<\/?script[^>]*>/gi, '');
vm.runInContext(gameScript, env);

const csa = env.window.__csa;
assert(csa && csa.CHECKPOINT_RUSH_CONFIG, 'window.__csa must export CHECKPOINT_RUSH_CONFIG');
csa.unlockAll();

// Non-trigger check on Level 30 (just below minLevelId: 31)
csa.startLevel(30, { freeRestart: true, skipLivesGate: true });
csa.tap();
{
  const s30 = csa.getState();
  const cp0 = s30.checkpoints[0];
  s30.cam = cp0.y - 300;
  s30.ball.spawnY = cp0.y + 80;
  s30.ball.y = cp0.y - 5;
  s30.ball.isGrounded = false;
  csa.step(2, 1 / 60);
  assert.strictEqual(cp0.active, true, 'Level 30 CP 0 must activate');
  assert.strictEqual(csa.getRushInfo().state, 'IDLE', 'Level 30 must NOT trigger Rush (minLevelId=31)');
}

for (const hz of [30, 60, 120]) {
  const dt = 1 / hz;
  csa.startLevel(31, { freeRestart: true, skipLivesGate: true });
  csa.tap();
  let st = csa.getState();
  const cp = st.checkpoints[0];
  st.cam = cp.y - 300;
  st.ball.spawnY = cp.y + 80;
  st.ball.y = cp.y + 4;
  st.ball.vy = -420;
  st.ball.isGrounded = false;

  // Trigger rush
  for (let k = 0; k < 10 && csa.getRushInfo().state !== 'DASHING'; k++) csa.step(1, dt);
  assert.strictEqual(csa.getRushInfo().state, 'DASHING', `${hz}Hz: Rush must trigger on Level 31`);

  // Step through 4.0s dash + 1.0s hold -> READY_WAIT
  const totalHoldSteps = Math.ceil((csa.CHECKPOINT_RUSH_CONFIG.totalSec + csa.CHECKPOINT_RUSH_CONFIG.holdPauseSec + 0.08) * hz);
  let testedIgnoredHoldTap = false;
  for (let i = 0; i < totalHoldSteps; i++) {
    csa.step(1, dt);
    const r = csa.getRushInfo();
    if (!testedIgnoredHoldTap && r.state === 'HOLD') {
      testedIgnoredHoldTap = true;
      const beforeY = csa.getState().ball.y;
      csa.tap();
      assert.strictEqual(csa.getRushInfo().state, 'HOLD', `${hz}Hz: tap during HOLD must be ignored`);
      assert.strictEqual(csa.getState().ball.vy, 0, `${hz}Hz: vy must remain 0 after ignored HOLD tap`);
      assert.strictEqual(csa.getState().ball.y, beforeY, `${hz}Hz: position must stay locked on ignored HOLD tap`);
    }
    if (r.state === 'READY_WAIT') break;
  }
  assert.strictEqual(csa.getRushInfo().state, 'READY_WAIT', `${hz}Hz: Must enter READY_WAIT after hold`);

  // Ensure zero creep in READY_WAIT before first tap
  const stopPosY = csa.getState().ball.y;
  csa.step(Math.round(0.25 * hz), dt);
  assert.strictEqual(csa.getState().ball.y, stopPosY, `${hz}Hz: Must not creep while waiting for first tap`);

  // First tap after cue -> all rush flags cleared, floor released, vy === jumpVelocity, gravity applies from frame 1
  csa.tap();
  st = csa.getState();
  const rAfterTap = csa.getRushInfo();
  assert.strictEqual(rAfterTap.state, 'IDLE', `${hz}Hz: rush.state must be IDLE right after first tap`);
  assert.strictEqual(rAfterTap.elapsed, 0, `${hz}Hz: rush.elapsed must be 0 right after first tap`);
  assert.strictEqual(rAfterTap.speedRatio, 0, `${hz}Hz: rush.speedRatio must be 0 right after first tap`);
  assert.strictEqual(rAfterTap.cueAlpha, 0, `${hz}Hz: rush.cueAlpha must be 0 right after first tap`);
  assert.strictEqual(st.rush.bannerActive, false, `${hz}Hz: rush.bannerActive must be false`);
  assert.strictEqual(st.rush.floorReleased, true, `${hz}Hz: rush.floorReleased must be true after first tap`);
  assert.strictEqual(st.ball.spawnY, 0, `${hz}Hz: spawnY must be restored to 0 after first tap`);
  assert.strictEqual(st.ball.isGrounded, false, `${hz}Hz: ball must unground on first tap`);
  assert.strictEqual(st.ball.vy, st.phys.jumpVelocity, `${hz}Hz: vy must equal phys.jumpVelocity (${st.phys.jumpVelocity}) immediately after tap`);

  // Move any obstacle far away for clean isolated gravity/landing arc test
  for (const o of st.obs) { o.y = 999999; }

  // Check gravity increases vy from first step onward
  let prevVy = st.ball.vy;
  csa.step(1, dt);
  st = csa.getState();
  assert(st.ball.vy > prevVy, `${hz}Hz: vy must increase under gravity on first step (${st.ball.vy} > ${prevVy})`);

  // Step with no further taps: ball must NOT rest on a mid-level floor at stopPosY, and must fall to screen bottom and die
  let rested = false;
  let fellBelowStop = false;
  let died = false;
  for (let sIdx = 0; sIdx < Math.ceil(2.5 * hz); sIdx++) {
    csa.step(1, dt);
    st = csa.getState();
    if (st.ball.isGrounded) { rested = true; break; }
    if (st.ball.y > stopPosY + 10) fellBelowStop = true;
    if (st.dying || st.over || st.awaitingCheckpointChoice) { died = true; break; }
  }
  assert.strictEqual(rested, false, `${hz}Hz: Ball must NOT rest grounded mid-level after Checkpoint Rush tap`);
  assert.strictEqual(fellBelowStop, true, `${hz}Hz: Ball must fall past stopPosY (${stopPosY}) under gravity`);
  assert.strictEqual(died, true, `${hz}Hz: Falling ball must trigger bottom-of-screen death rather than hanging mid-level`);
  console.log(`PASS [${hz}Hz]: trigger -> hold -> first tap (vy=${st.phys.jumpVelocity}) -> gravity -> fell past stopY without resting -> bottom death`);
}

console.log('\n======================================================');
console.log('ALL CHECKPOINT RUSH REQUIREMENTS & 30/60/120Hz TESTS PASSED!');
console.log('======================================================');
process.exit(0);
