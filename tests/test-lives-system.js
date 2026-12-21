const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('=== TEST SUITE: 5 SYSTEM LIVES IN COLOR SWITCH ARCADE ===');

const levelsContent = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');
const indexContent = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function createHarness(initialStorage = {}, initialNow = 1700000000000) {
  let mockNow = initialNow;
  const storageMap = new Map(Object.entries(initialStorage));
  const listeners = { document: {}, window: {} };

  const levelsSandbox = { window: {} };
  vm.createContext(levelsSandbox);
  vm.runInContext(levelsContent, levelsSandbox);
  const CSA_CAMPAIGN = levelsSandbox.window.CSA_CAMPAIGN;

  const mockGradient = { addColorStop: () => { } };
  const mockCanvasInstance = {
    width: 360,
    height: 640,
    getContext: () => ({
      setTransform: () => { }, save: () => { }, restore: () => { }, translate: () => { }, rotate: () => { }, scale: () => { },
      beginPath: () => { }, closePath: () => { }, arc: () => { }, moveTo: () => { }, lineTo: () => { }, rect: () => { },
      roundRect: () => { }, fill: () => { }, stroke: () => { }, fillRect: () => { }, fillText: () => { }, drawImage: () => { },
      measureText: () => ({ width: 50 }), createRadialGradient: () => mockGradient, createLinearGradient: () => mockGradient,
      setLineDash: () => { }, clearRect: () => { }, getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData: () => { }
    }),
    getBoundingClientRect: () => ({ width: 360, height: 640, top: 0, left: 0 })
  };

  let stateSlots = [], stateIdx = 0;
  let refSlots = [], refIdx = 0;
  let effectSlots = [], effectIdx = 0;
  let componentFn = null;
  let isRerendering = false;
  let lastRenderedTree = null;

  function rerender() {
    if (isRerendering) return;
    isRerendering = true;
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    try {
      if (componentFn) lastRenderedTree = componentFn();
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

  const MockDate = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [mockNow]));
    }
    static now() { return mockNow; }
  };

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
    Date: MockDate,
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => { storageMap.set(k, String(v)); },
      removeItem: (k) => { storageMap.delete(k); }
    },
    window: {
      CSA_CAMPAIGN,
      location: { hostname: 'localhost', protocol: 'http:', search: '?test=1' },
      __adSimDelayMs: 5,
      addEventListener: (ev, fn) => { listeners.window[ev] = listeners.window[ev] || []; listeners.window[ev].push(fn); },
      removeEventListener: () => { },
      visualViewport: { width: 360, height: 640, addEventListener: () => { }, removeEventListener: () => { } },
      innerWidth: 360,
      innerHeight: 640,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false, addEventListener: () => { } }),
      AudioContext: function () {
        return {
          createGain: () => ({ connect: () => { }, gain: { value: 1, setValueAtTime: () => { } } }),
          createOscillator: () => ({ connect: () => { }, start: () => { }, stop: () => { }, type: 'sine', frequency: { value: 440, setValueAtTime: () => { } } }),
          destination: {}, currentTime: 0
        };
      }
    },
    document: {
      hidden: false,
      documentElement: { classList: { add: () => { }, remove: () => { } } },
      querySelector: () => ({ offsetHeight: 62 }),
      addEventListener: (ev, fn) => { listeners.document[ev] = listeners.document[ev] || []; listeners.document[ev].push(fn); },
      removeEventListener: () => { },
      createElement: (tag) => (tag === 'canvas' ? mockCanvasInstance : { style: {} }),
      getElementById: (id) => (id === 'app' ? { appendChild: () => { } } : null)
    },
    navigator: { vibrate: () => { } },
    setTimeout, clearTimeout, setInterval, clearInterval,
    performance: { now: () => mockNow },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => { },
    Image: function () { this.src = ''; },
    console
  };
  env.window.window = env.window;
  env.window.document = env.document;
  env.window.React = mockReact;
  env.window.localStorage = env.localStorage;

  vm.createContext(env);
  const scriptMatches = indexContent.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi);
  const gameScript = scriptMatches[scriptMatches.length - 1].replace(/<script[^>]*>/i, '').replace(/<\/script>/i, '');
  vm.runInContext(gameScript, env);

  function findNodesById(node, id, out = []) {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { node.forEach(n => findNodesById(n, id, out)); return out; }
    if (node.props && node.props.id === id) out.push(node);
    if (node.children) findNodesById(node.children, id, out);
    return out;
  }

  return {
    csa: env.window.__csa,
    env,
    storageMap,
    setNow: (t) => { mockNow = t; },
    getNow: () => mockNow,
    advanceNow: (ms) => { mockNow += ms; },
    getTree: () => lastRenderedTree,
    findById: (id) => findNodesById(lastRenderedTree, id),
    triggerVisibilityVisible: () => {
      env.document.hidden = false;
      (listeners.document.visibilitychange || []).forEach(fn => fn());
    }
  };
}

function makeBallDie(csa, targetObs) {
  let st = csa.getState();
  st.started = true;
  st.inv = 0;
  st.shields = 0;
  if (st.protectShield) st.protectShield.active = false;
  if (st.boost) { st.boost.state = 'IDLE'; st.boost.shieldActive = false; }
  st.ball.isGrounded = false;
  const o = targetObs || st.obs[0];
  const extent = o.ext || 120;
  let found = false;
  for (let dy = -extent; dy <= extent; dy += 2) {
    st.ball.y = o.y + dy;
    for (let col = 0; col < 4; col++) {
      st.ball.col = col;
      if (csa.hit(o)) { found = true; break; }
    }
    if (found) break;
  }
  st.ball.vy = 0;
  if (st.ign) st.ign.clear();
  st.cam = st.ball.y - 300;
  st.ball.spawnY = st.ball.y + 100;
  let steps = 0;
  while (!st.dying && steps < 10) { csa.step(1, 1 / 60); st = csa.getState(); steps++; }
  assert(st.dying, 'Expected fatal collision to enter dying state');
  return st;
}

function runDyingAnimation(csa) {
  let st = csa.getState();
  let steps = 0;
  while (st.dying && steps < 70) {
    csa.step(1, 1 / 60);
    st = csa.getState();
    steps++;
  }
  return st;
}

function finishResumeCountdown(csa) {
  let st = csa.getState();
  let steps = 0;
  while (st.resumeCountdown && st.resumeCountdown.active && steps < 200) {
    csa.step(1, 1 / 60);
    st = csa.getState();
    steps++;
  }
  return st;
}

function reachCheckpoint(csa, cpIndex = 0) {
  let st = csa.getState();
  const cp = st.checkpoints[cpIndex];
  st.score = 120 + cpIndex * 100;
  st.obstaclesCleared = cp.gapIndex;
  st.ball.y = cp.y + 10;
  st.ball.vy = -300;
  st.ball.isGrounded = false;
  st.ball.spawnY = cp.y + 100;
  st.cam = cp.y - 300;
  st.started = true;
  csa.step(4, 1 / 60);
  st = csa.getState();
  assert.strictEqual(st.checkpoint.activeId, cpIndex, 'Checkpoint should become active');
  return st;
}

async function runTests() {
  // TEST 1: Constants & New Game & Corrupt Storage Validation
  {
    const h = createHarness();
    assert.strictEqual(h.csa.MAX_LIVES, 5, 'MAX_LIVES must be 5');
    assert.strictEqual(h.csa.REGEN_INTERVAL_MS, 3600000, 'REGEN_INTERVAL_MS must be 3600000');
    assert.strictEqual(h.csa.AD_LIFE_REWARD, 1, 'AD_LIFE_REWARD must be 1');
    assert.strictEqual(h.csa.livesStore.getLives(), 5, 'New game starts with 5 lives');
    assert.strictEqual(h.csa.livesStore.getAnchor(), null, 'Full lives has null anchor');

    // Corrupt storage recovery (test mode isolates keys with csa_test_* prefix)
    const bad1 = createHarness({ csa_test_lives_v1: '{bad json' });
    assert.strictEqual(bad1.csa.livesStore.getLives(), 5, 'Corrupt JSON falls back to MAX_LIVES');

    const bad2 = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: 999, anchor: 123 }) });
    assert.strictEqual(bad2.csa.livesStore.getLives(), 5, 'Out-of-range >5 clamped to 5');
    assert.strictEqual(bad2.csa.livesStore.getAnchor(), null, 'Clamped full clears anchor');

    const bad3 = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: -5, anchor: 1700000000000 }) });
    assert.strictEqual(bad3.csa.livesStore.getLives(), 0, 'Negative clamped to 0');

    const bad4 = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: NaN, anchor: 'oops' }) });
    assert.strictEqual(bad4.csa.livesStore.getLives(), 5, 'NaN recovers to MAX_LIVES');
    console.log('PASS 1: Constants, fresh game (5 lives), and corrupt/invalid localStorage recovery.');
  }

  // TEST 2: Dying WITHOUT Checkpoint costs nothing and restarts/fails normally
  {
    const h = createHarness();
    h.csa.startLevel(1);
    const st0 = h.csa.getState();
    makeBallDie(h.csa, st0.obs[0]);
    const stAfter = runDyingAnimation(h.csa);
    assert.strictEqual(stAfter.over, true, 'No checkpoint -> Game Over finalized');
    assert.strictEqual(stAfter.awaitingCheckpointChoice, false, 'No checkpoint choice screen shown');
    assert.strictEqual(h.csa.livesStore.getLives(), 5, 'Dying with no checkpoint deducts 0 lives');
    console.log('PASS 2: Dying without checkpoint costs 0 lives and proceeds to failed screen.');
  }

  // TEST 3: Dying WITH Checkpoint -> Choice Screen, Double-Tap Guard, Independence, Force-Close
  {
    const h = createHarness({}, 1700000000000);
    h.csa.startLevel(10);
    reachCheckpoint(h.csa, 0);
    let st = h.csa.getState();
    assert.strictEqual('lives' in st.checkpoint.lastActive, false, 'Checkpoint snapshot must NOT store lives');
    const clearedBeforeResume = st.obstaclesCleared;
    const snapSpawnY = st.checkpoint.lastActive.spawnY;
    assert(clearedBeforeResume > 0, 'Obstacles cleared before death should be > 0');
    const cpObs = st.obs[st.checkpoints[0].gapIndex];

    // Die after checkpoint
    makeBallDie(h.csa, cpObs);
    st = runDyingAnimation(h.csa);
    assert.strictEqual(st.awaitingCheckpointChoice, true, 'Enters awaitingCheckpointChoice after dying animation');
    assert.strictEqual(h.csa.getScreen(), 'cpchoice', 'React screen switches to cpchoice');
    assert.strictEqual(h.csa.livesStore.getLives(), 5, 'Opening choice screen deducts NOTHING');

    // Simulate closing app while choice screen is open (reload from storage)
    h.csa.livesStore.reload(h.getNow());
    assert.strictEqual(h.csa.livesStore.getLives(), 5, 'Closing app on choice screen deducts NOTHING');

    // Confirm Resume (and test double-tap / re-entrancy protection)
    const r1 = h.csa.confirmCheckpointResume();
    const r2 = h.csa.confirmCheckpointResume(); // 2nd call when awaitingCheckpointChoice is already false
    assert.strictEqual(r1, true, 'First Resume confirms');
    assert.strictEqual(r2, false, 'Second Resume ignored');
    assert.strictEqual(h.csa.livesStore.getLives(), 4, 'Exactly 1 life deducted (5 -> 4)');

    // Verify saved to localStorage immediately
    const persisted = JSON.parse(h.storageMap.get('csa_test_lives_v1'));
    assert.strictEqual(persisted.lives, 4, 'Life deduction persisted immediately BEFORE resume');
    assert.strictEqual(persisted.anchor, 1700000000000, 'Anchor started at deduction timestamp');

    // Verify force-close right after Resume cannot refund
    h.csa.livesStore.reload(h.getNow() + 1000);
    assert.strictEqual(h.csa.livesStore.getLives(), 4, 'Reloading right after Resume keeps 4 lives (no refund)');

    st = h.csa.getState();
    assert.strictEqual(st.awaitingCheckpointChoice, false, 'Choice state cleared after resume');
    assert.strictEqual(st.ball.y, snapSpawnY, 'Respawned at snap.spawnY');
    assert.strictEqual(st.resumeCountdown.active, true, 'Resume countdown activated');
    assert.strictEqual(st.obstaclesCleared, clearedBeforeResume, 'obstaclesCleared preserved after checkpoint resume');
    assert(st.obs.filter(o => o.y < st.ball.y).length > 0, 'Obstacles ahead preserved');

    // Checkpoint restore alone does not change lives
    h.csa.respawnAtCheckpoint();
    assert.strictEqual(h.csa.livesStore.getLives(), 4, 'respawnAtCheckpoint never alters lives');
    console.log('PASS 3: Checkpoint choice screen, double-tap guard, immediate save, force-close behavior, checkpoint independence.');
  }

  // TEST 4: Restart on Choice Screen & Level Completion Carries Over Lives
  {
    const h = createHarness();
    h.csa.startLevel(10);
    reachCheckpoint(h.csa, 0);
    let st = h.csa.getState();
    makeBallDie(h.csa, st.obs[st.checkpoints[0].gapIndex]);
    runDyingAnimation(h.csa);

    // Spend 1 life on resume -> 4
    h.csa.confirmCheckpointResume();
    assert.strictEqual(h.csa.livesStore.getLives(), 4);
    finishResumeCountdown(h.csa);

    // Die again -> pick Restart
    st = h.csa.getState();
    makeBallDie(h.csa, st.obs[st.checkpoints[0].gapIndex]);
    runDyingAnimation(h.csa);
    assert.strictEqual(h.csa.confirmCheckpointRestart(), true, 'Restart executes');
    assert.strictEqual(h.csa.livesStore.getLives(), 4, 'Restart deducts 0 lives');
    st = h.csa.getState();
    assert.strictEqual(st.checkpoint.activeId, -1, 'Restart clears checkpoint');
    assert.strictEqual(st.checkpoint.lastActive, null, 'Restart clears snapshot');
    assert.strictEqual(st.obstaclesCleared, 0, 'Restart resets obstaclesCleared to 0');

    // Complete Level 1 cleanly: remaining 4 lives carry over
    h.csa.startLevel(1);
    st = h.csa.getState();
    st.started = true;
    st.ball.y = st.level.finishY - 5;
    st.cam = st.ball.y - 300;
    h.csa.step(2, 1 / 60);
    st = h.csa.getState();
    assert.strictEqual(st.won, true, 'Level 1 won');
    assert.strictEqual(h.csa.livesStore.getLives(), 4, 'Completing level keeps 4 lives and carries forward');
    console.log('PASS 4: Free restart clears checkpoint and deducts 0 lives; winning preserves lives.');
  }

  // TEST 5: Checkpoint Choice at 0 Lives + Watch Ad to Resume (completed / failed / skipped)
  {
    const T0 = 1700000000000;
    const h = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: 0, anchor: T0 }) }, T0 + 10000);
    assert.strictEqual(h.csa.livesStore.getLives(), 0);

    // Start Level 10 as freeRestart (or simulate already in level when spending last life!)
    const h2 = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: 1, anchor: T0 }) }, T0 + 10000);
    h2.csa.startLevel(10);
    reachCheckpoint(h2.csa, 0);
    let st = h2.csa.getState();
    // Spend last life to hit 0 lives
    makeBallDie(h2.csa, st.obs[st.checkpoints[0].gapIndex]);
    runDyingAnimation(h2.csa);
    h2.csa.confirmCheckpointResume();
    assert.strictEqual(h2.csa.livesStore.getLives(), 0, 'Spent last life -> 0 lives');
    finishResumeCountdown(h2.csa);

    // Die again while at 0 lives with checkpoint still having respawns remaining (2 left)
    st = h2.csa.getState();
    makeBallDie(h2.csa, st.obs[st.checkpoints[0].gapIndex]);
    runDyingAnimation(h2.csa);
    assert.strictEqual(h2.csa.getScreen(), 'cpchoice', 'Shows choice screen at 0 lives');
    assert(h2.findById('btn-cp-ad-resume').length === 1, 'Shows Watch Ad to Resume button at 0 lives');
    assert(h2.findById('btn-cp-resume').length === 0, 'Normal Resume button hidden at 0 lives');
    assert(h2.findById('btn-cp-restart').length === 1, 'Restart button still available at 0 lives');

    // Failed ad
    h2.env.window.__adSimResult = 'failed';
    const failRes = await h2.csa.watchAd(() => h2.csa.confirmCheckpointResume());
    assert.strictEqual(failRes, 'failed');
    assert.strictEqual(h2.csa.livesStore.getLives(), 0, 'Failed ad grants nothing');
    assert.strictEqual(h2.csa.getScreen(), 'cpchoice', 'Stays on choice screen after failed ad');

    // Skipped ad
    h2.env.window.__adSimResult = 'skipped';
    const skipRes = await h2.csa.watchAd(() => h2.csa.confirmCheckpointResume());
    assert.strictEqual(skipRes, 'skipped');
    assert.strictEqual(h2.csa.livesStore.getLives(), 0, 'Skipped ad grants nothing');
    assert.strictEqual(h2.csa.getScreen(), 'cpchoice', 'Stays on choice screen after skipped ad');

    // Completed ad -> grants +1 then immediately resumes (deducts 1 -> back to 0)
    h2.env.window.__adSimResult = 'completed';
    const okRes = await h2.csa.watchAd(() => h2.csa.confirmCheckpointResume());
    assert.strictEqual(okRes, 'completed');
    assert.strictEqual(h2.csa.livesStore.getLives(), 0, 'Ad +1 followed by Resume -1 leaves lives at 0');
    assert.strictEqual(h2.csa.getScreen(), 'play', 'Game resumed to play screen');
    st = h2.csa.getState();
    assert.strictEqual(st.ball.y, st.checkpoints[0].y, 'Respawned at checkpoint after ad');
    console.log('PASS 5: Choice screen at 0 lives (Watch Ad to Resume, failed/skipped vs completed, free Restart).');
  }

  // TEST 6: Next-Level Progression Gate (Condition A & Condition B) & Saving Win at 0 Lives
  {
    const T0 = 1700000000000;
    const h = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: 1, anchor: T0 }) }, T0 + 10000);
    // Win Level 1 while spending the last life on checkpoint, then crossing finish at 0 lives
    h.csa.startLevel(1);
    reachCheckpoint(h.csa, 0);
    let st = h.csa.getState();
    makeBallDie(h.csa, st.obs[st.checkpoints[0].gapIndex]);
    runDyingAnimation(h.csa);
    h.csa.confirmCheckpointResume();
    assert.strictEqual(h.csa.livesStore.getLives(), 0);
    finishResumeCountdown(h.csa);

    // Clear Level 1 at 0 lives
    st = h.csa.getState();
    st.started = true;
    st.ball.y = st.level.finishY - 5;
    st.cam = st.ball.y - 300;
    h.csa.step(2, 1 / 60);
    assert.strictEqual(h.csa.getState().won, true, 'Cleared Level 1 at 0 lives');
    assert.strictEqual(h.csa.getCampaign().unlocked, 2, 'Level 2 unlocked immediately');
    assert(h.csa.getCampaign().lv[1], 'Level 1 completion saved even at 0 lives');

    // Reload persistence check: cleared level + 0 lives survive reload
    const savedCamp = h.storageMap.get('csa_test_camp');
    const savedLives = h.storageMap.get('csa_test_lives_v1');
    const reloaded = createHarness({ csa_test_camp: savedCamp, csa_test_lives_v1: savedLives }, T0 + 15000);
    assert(reloaded.csa.getCampaign().lv[1], 'Cleared Level 1 survived reload');
    assert.strictEqual(reloaded.csa.getCampaign().unlocked, 2, 'Unlock survived reload');
    assert.strictEqual(reloaded.csa.livesStore.getLives(), 0, '0 lives survived reload');

    // Try entering Level 2 (Condition A true, Condition B false) -> blocked with Lives Gate
    const enter2Blocked = reloaded.csa.tryEnterLevel(2);
    assert.strictEqual(enter2Blocked, false, 'Cannot start Level 2 with 0 lives');
    assert.strictEqual(reloaded.csa.getLivesUIState().showLivesGate, true, 'Lives gate prompt displayed');
    assert.strictEqual(reloaded.csa.getLivesUIState().pendingLevelToStart.id, 2, 'Pending level is 2');

    // Try entering Level 3 (Condition A false) -> blocked even at 0 lives; watching ad must NOT unlock Level 3!
    const enter3Blocked = reloaded.csa.tryEnterLevel(3);
    assert.strictEqual(enter3Blocked, false, 'Level 3 locked');

    // Watch ad on gate -> grants +1 life and starts Level 2
    reloaded.env.window.__adSimResult = 'completed';
    const adOk = await reloaded.csa.watchAd(() => {
      const uiState = reloaded.csa.getLivesUIState();
      if (uiState.pendingLevelToStart) reloaded.csa.startLevel(uiState.pendingLevelToStart.id, { skipLivesGate: true });
    });
    assert.strictEqual(adOk, 'completed');
    assert.strictEqual(reloaded.csa.livesStore.getLives(), 1, 'Ad granted +1 life');
    assert.strictEqual(reloaded.csa.getScreen(), 'play', 'Level 2 started after ad');
    assert.strictEqual(reloaded.csa.getState().level.def.id, 2, 'Playing Level 2');

    // Try Level 3 again with 1 life -> STILL locked because Level 2 is not cleared!
    assert.strictEqual(reloaded.csa.tryEnterLevel(3), false, 'Ad NEVER bypasses Condition A (Level 3 stays locked)');

    // Restarting current level at 0 lives (freeRestart) ALWAYS allowed
    reloaded.csa.livesStore.deductLife(T0 + 16000);
    assert.strictEqual(reloaded.csa.livesStore.getLives(), 0);
    const freeRestartOk = reloaded.csa.startLevel(2, { freeRestart: true });
    assert.strictEqual(freeRestartOk, true, 'Free restart of current level succeeds even at 0 lives');
    console.log('PASS 6: Two-condition progression gate, cleared level preserved at 0 lives & reload, free retry allowed at 0 lives.');
  }

  // TEST 7: Regeneration (1/hr, remainder preservation, cap at 5, backwards clock) & Ad Rules
  {
    const T0 = 1700000000000;
    const h = createHarness({}, T0);
    const store = h.csa.livesStore;
    const HR = h.csa.REGEN_INTERVAL_MS;

    // 5 -> 4 starts anchor at T0
    store.deductLife(T0);
    assert.strictEqual(store.getLives(), 4);
    assert.strictEqual(store.getAnchor(), T0);

    // Deduct again 15m later -> anchor MUST NOT reset
    store.deductLife(T0 + 15 * 60 * 1000);
    assert.strictEqual(store.getLives(), 3);
    assert.strictEqual(store.getAnchor(), T0, 'Deduction does not reset running anchor');

    // Drain to 0 at T0 + 20m
    store.deductLife(T0 + 20 * 60 * 1000);
    store.deductLife(T0 + 20 * 60 * 1000);
    store.deductLife(T0 + 20 * 60 * 1000);
    assert.strictEqual(store.getLives(), 0);
    assert.strictEqual(store.getAnchor(), T0);

    // Backwards clock -> grants nothing, keeps anchor, countdown valid
    store.tick(T0 - 50000);
    assert.strictEqual(store.getLives(), 0, 'Backwards clock grants 0 lives');
    assert.strictEqual(store.getAnchor(), T0, 'Backwards clock does not move anchor');
    assert.strictEqual(store.getCountdownMs(T0 - 50000), HR, 'Countdown stays bounded on backwards clock');

    // 59m59s elapsed -> still 0
    store.tick(T0 + HR - 1);
    assert.strictEqual(store.getLives(), 0);

    // 1h 10m elapsed -> +1 life, anchor advances by 1h (10m remainder kept!)
    store.tick(T0 + HR + 10 * 60 * 1000);
    assert.strictEqual(store.getLives(), 1, 'After 1h -> 1 life');
    assert.strictEqual(store.getAnchor(), T0 + HR, 'Remainder preserved on anchor');

    // Simulate closing app for 4 more hours -> 1 + 4 = 5 lives, anchor cleared
    store.reload(T0 + 5 * HR + 12345);
    assert.strictEqual(store.getLives(), 5, 'After 5h total (offline) -> 5 lives');
    assert.strictEqual(store.getAnchor(), null, 'Full lives clears anchor');

    // Never exceeds MAX_LIVES even after 100 hours
    store.tick(T0 + 100 * HR);
    assert.strictEqual(store.getLives(), 5);

    // Multiple ads in a row + running countdown unchanged + double-callback guard
    const hAd = createHarness({ csa_test_lives_v1: JSON.stringify({ lives: 2, anchor: T0 }) }, T0 + 5000);
    hAd.env.window.__adSimResult = 'completed';
    const [a1, a2] = await Promise.all([hAd.csa.watchAd(), hAd.csa.watchAd()]);
    assert.strictEqual(a1, 'completed');
    assert.strictEqual(a2, 'ignored', 'Concurrent second ad call ignored');
    assert.strictEqual(hAd.csa.livesStore.getLives(), 3, 'Exactly +1 life granted');
    assert.strictEqual(hAd.csa.livesStore.getAnchor(), T0, 'Ad preserves running anchor below 5');

    await hAd.csa.watchAd();
    assert.strictEqual(hAd.csa.livesStore.getLives(), 4);
    assert.strictEqual(hAd.csa.livesStore.getAnchor(), T0);

    await hAd.csa.watchAd();
    assert.strictEqual(hAd.csa.livesStore.getLives(), 5, 'Stops at 5');
    assert.strictEqual(hAd.csa.livesStore.getAnchor(), null, 'Anchor cleared at 5');

    const atFull = await hAd.csa.watchAd();
    assert.strictEqual(atFull, 'ignored', 'Ad ignored when already at MAX_LIVES');
    assert.strictEqual(hAd.csa.livesStore.getLives(), 5);
    console.log('PASS 7: Hourly regen, remainder preservation, offline reload regen, backwards clock, ad +1 & cap & concurrency guard.');
  }

  // TEST 8: Endless Mode Completely Unchanged & Lives UI Hidden
  {
    const h = createHarness();
    h.csa.startEndless();
    let st = h.csa.getState();
    assert.strictEqual(st.level, null, 'Endless has null level');
    assert.strictEqual(h.findById('hud-lives').length, 0, 'Lives HUD hidden in Endless mode');
    // Force game over in Endless
    h.csa.step(1, 1 / 60);
    // Ensure Endless never pauses for checkpoint choice and never touches lives
    st = h.csa.getState();
    assert.strictEqual(st.checkpoints.length, 0);
    assert.strictEqual(h.csa.livesStore.getLives(), 5, 'Endless mode never touches lives');
    console.log('PASS 8: Endless mode isolated — no lives UI, no lives logic.');
  }

  // TEST 9: Unlimited Resumes on Single Checkpoint (5 lives + 1 ad = 6 resumes) & Stale Save Tolerance
  {
    const T0 = 1700000000000;
    const h = createHarness({
      csa_test_lives_v1: JSON.stringify({ lives: 5, anchor: null, respawnsRemaining: 0, maxRespawns: 3 }),
      csa_test_camp: JSON.stringify({ v: 2, unlocked: 10, lv: {}, respawnsLeft: 0, stats: { totalAttempts: 1, totalDeaths: 0 } })
    }, T0);
    h.csa.startLevel(10);
    reachCheckpoint(h.csa, 0);
    let st = h.csa.getState();

    // Check HUD checkpoint counter element is removed cleanly
    assert.strictEqual(h.findById('hud-checkpoint').length, 0, 'HUD checkpoint indicator removed');

    const cpObs = st.obs[st.checkpoints[0].gapIndex];
    for (let i = 1; i <= 5; i++) {
      makeBallDie(h.csa, cpObs);
      runDyingAnimation(h.csa);
      assert.strictEqual(h.csa.getScreen(), 'cpchoice', `Choice screen opens on death #${i}`);
      assert(h.findById('btn-cp-resume').length === 1, `Resume button enabled on death #${i}`);
      assert.strictEqual(h.csa.confirmCheckpointResume(), true, `Resume #${i} succeeded`);
      assert.strictEqual(h.csa.livesStore.getLives(), 5 - i, `Lives decremented to ${5 - i}`);
      st = finishResumeCountdown(h.csa);
    }

    // 6th death at 0 lives -> Watch Ad to Resume -> 6th resume on same checkpoint!
    makeBallDie(h.csa, cpObs);
    runDyingAnimation(h.csa);
    assert.strictEqual(h.csa.getScreen(), 'cpchoice');
    assert(h.findById('btn-cp-ad-resume').length === 1, 'Watch Ad to Resume always available at 0 lives');
    h.env.window.__adSimResult = 'completed';
    const adRes = await h.csa.watchAd(() => h.csa.confirmCheckpointResume());
    assert.strictEqual(adRes, 'completed');
    assert.strictEqual(h.csa.livesStore.getLives(), 0);
    assert.strictEqual(h.csa.getScreen(), 'play', '6th resume on same checkpoint succeeded via ad');
    console.log('PASS 9: Unlimited resumes at same checkpoint (5 by lives + 6th via ad) & stale save tolerance.');
  }

  // =========================================================================
  // PASS 10: COMPLETED vs STARTED-ONLY LEVEL RULES
  // =========================================================================
  {
    const T0 = 1700000000000;
    // a) Started/died-in level (best: 0, stars: 0) at unlocked frontier is NOT completed
    const hA = createHarness({
      csa_test_lives_v1: JSON.stringify({ lives: 0, anchor: T0 })
    }, T0 + 1000);
    Object.assign(hA.csa.getCampaign(), { unlocked: 3, lv: { 1: { best: 10, stars: 1 }, 2: { best: 10, stars: 1 }, 3: { best: 0, stars: 0, attempts: 2 } } });
    assert.strictEqual(hA.csa.tryEnterLevel(3), true, 'Started-only frontier level 3 enters at 0 lives');

    const hN = createHarness({
      csa_test_lives_v1: JSON.stringify({ lives: 0, anchor: T0 })
    }, T0 + 1000);
    Object.assign(hN.csa.getCampaign(), { unlocked: 3, lv: { 1: { best: 10, stars: 1 }, 2: { best: 10, stars: 1 } } });
    assert.strictEqual(hN.csa.tryEnterLevel(3), false, 'Brand-new frontier level 3 (no record) is gated at 0 lives');

    // b) Level with best > 0 is completed: enters at 0 lives and Resume is free
    assert.strictEqual(hA.csa.tryEnterLevel(1), true, 'Completed level 1 (best > 0) enters freely at 0 lives');

    // c) Level below campaign.unlocked is completed even if record is missing or has best: 0
    const hC = createHarness({
      csa_test_lives_v1: JSON.stringify({ lives: 0, anchor: T0 })
    }, T0 + 1000);
    Object.assign(hC.csa.getCampaign(), { unlocked: 4, lv: { 2: { best: 0, stars: 0 } } });
    assert.strictEqual(hC.csa.tryEnterLevel(1), true, 'Level 1 < unlocked (4) enters freely even with missing record');
    assert.strictEqual(hC.csa.tryEnterLevel(2), true, 'Level 2 < unlocked (4) enters freely even with best: 0');

    // d) Completed level still deducts 1 life on checkpoint Resume (3 -> 2)
    const hD = createHarness({
      csa_test_lives_v1: JSON.stringify({ lives: 3, anchor: T0 })
    }, T0 + 1000);
    Object.assign(hD.csa.getCampaign(), { unlocked: 11, lv: { 10: { best: 20, stars: 2 } } });
    hD.csa.startLevel(10);
    reachCheckpoint(hD.csa, 0);
    const stD = hD.csa.getState();
    makeBallDie(hD.csa, stD.obs[stD.checkpoints[0].gapIndex]);
    runDyingAnimation(hD.csa);
    assert.strictEqual(hD.csa.confirmCheckpointResume(), true, 'Resume succeeds on completed level');
    assert.strictEqual(hD.csa.livesStore.getLives(), 2, 'Completed level Resume deducts 1 life (3 -> 2)');
    console.log('PASS 10: Started-only levels enter at 0 lives and brand-new levels are gated.');
  }

  console.log('\n========================================');
  console.log('ALL 5 SYSTEM LIVES TESTS PASSED 100%!');
  console.log('========================================\n');
  process.exit(0);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
