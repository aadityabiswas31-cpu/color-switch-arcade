const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');

console.log('=== TEST SUITE: RESUME COUNTDOWN (3 -> 2 -> 1 -> GO!) ===');

const levelsContent = fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8');
const indexContent = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function createHarness(initialStorage = {}, options = {}) {
  let mockNow = options.now || 1700000000000;
  const storageMap = new Map(Object.entries(initialStorage));
  if (options.reducedMotion) {
    storageMap.set('csa_rm', 'true');
  }
  const sfxLog = [];

  const levelsSandbox = { window: {} };
  vm.createContext(levelsSandbox);
  vm.runInContext(levelsContent, levelsSandbox);
  const CSA_CAMPAIGN = levelsSandbox.window.CSA_CAMPAIGN;

  const mockGradient = { addColorStop: () => {} };
  const mockCanvasInstance = {
    width: 360,
    height: 640,
    getContext: () => ({
      setTransform: () => {}, save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
      beginPath: () => {}, closePath: () => {}, arc: () => {}, moveTo: () => {}, lineTo: () => {}, rect: () => {},
      roundRect: () => {}, fill: () => {}, stroke: () => {}, fillRect: () => {}, fillText: () => {}, strokeText: () => {},
      drawImage: () => {}, measureText: () => ({ width: 50 }), createRadialGradient: () => mockGradient,
      createLinearGradient: () => mockGradient, setLineDash: () => {}, clearRect: () => {},
      getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData: () => {}
    }),
    getBoundingClientRect: () => ({ width: 360, height: 640, top: 0, left: 0 })
  };

  let stateSlots = [], stateIdx = 0;
  let refSlots = [], refIdx = 0;
  let effectSlots = [], effectIdx = 0;
  let componentFn = null;
  let isRerendering = false;
  function rerender() {
    if (isRerendering) return;
    isRerendering = true;
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    try { if (componentFn) componentFn(); } finally { isRerendering = false; }
  }

  const mockReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: (init) => {
      const slot = stateIdx++;
      if (stateSlots[slot] === undefined) stateSlots[slot] = typeof init === 'function' ? init() : init;
      const setter = (newVal) => {
        const nextVal = typeof newVal === 'function' ? newVal(stateSlots[slot]) : newVal;
        if (stateSlots[slot] !== nextVal) { stateSlots[slot] = nextVal; rerender(); }
      };
      return [stateSlots[slot], setter];
    },
    useRef: (init) => {
      const slot = refIdx++;
      if (refSlots[slot] === undefined) refSlots[slot] = { current: init === null ? mockCanvasInstance : init };
      return refSlots[slot];
    },
    useEffect: (fn, deps) => {
      const slot = effectIdx++;
      const prevDeps = effectSlots[slot];
      const changed = !prevDeps || !deps || deps.length !== prevDeps.length || deps.some((d, i) => d !== prevDeps[i]);
      if (changed) { effectSlots[slot] = deps; fn(); }
    },
    useCallback: (fn) => fn
  };

  const MockDate = class extends Date {
    constructor(...args) { super(...(args.length ? args : [mockNow])); }
    static now() { return mockNow; }
  };

  const env = {
    React: mockReact,
    Date: MockDate,
    ReactDOM: {
      createRoot: () => ({
        render: (el) => {
          if (el && typeof el.type === 'function') { componentFn = el.type; rerender(); }
        }
      })
    },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    window: {
      CSA_CAMPAIGN,
      location: { search: '?test=1' },
      __adSimDelayMs: 5,
      addEventListener: () => {},
      removeEventListener: () => {},
      visualViewport: { width: 360, height: 640, addEventListener: () => {}, removeEventListener: () => {} },
      innerWidth: 360,
      innerHeight: 640,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: !!options.reducedMotion, addEventListener: () => {} }),
      AudioContext: function () {
        return {
          createGain: () => ({ connect: () => {}, gain: { value: 1, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } }),
          createOscillator: () => ({
            connect: () => {},
            start: () => { sfxLog.push(Date.now()); },
            stop: () => {},
            type: 'sine',
            frequency: { value: 440, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} }
          }),
          destination: {}, currentTime: 0
        };
      }
    },
    document: {
      hidden: false,
      documentElement: { classList: { add: () => {}, remove: () => {} } },
      querySelector: () => ({ offsetHeight: 62 }),
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: (tag) => (tag === 'canvas' ? mockCanvasInstance : { style: {} }),
      getElementById: (id) => (id === 'app' ? { appendChild: () => {} } : null)
    },
    navigator: { vibrate: () => {} },
    setTimeout, clearTimeout, setInterval, clearInterval,
    performance: { now: () => mockNow },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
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

  return { csa: env.window.__csa, env, storageMap, sfxLog };
}

function triggerDeathAtCheckpoint(csa) {
  let st = csa.getState();
  const cp = st.checkpoints[0];
  st.started = true;
  st.score = 150;
  st.obstaclesCleared = cp.gapIndex;
  st.ball.y = cp.y + 10;
  st.ball.vy = -300;
  st.ball.isGrounded = false;
  st.cam = cp.y - 300;
  csa.step(4, 1 / 60);
  st = csa.getState();
  assert.strictEqual(st.checkpoint.activeId, 0, 'Checkpoint 0 activated');

  const o = st.obs[cp.gapIndex];
  st.inv = 0; st.shields = 0; st.ball.isGrounded = false;
  for (let dy = -(o.ext || 100); dy <= (o.ext || 100); dy += 2) {
    st.ball.y = o.y + dy;
    for (let col = 0; col < 4; col++) {
      st.ball.col = col;
      if (csa.hit(o)) break;
    }
    if (csa.hit(o)) break;
  }
  st.ball.vy = 0;
  if (st.ign) st.ign.clear();
  st.cam = st.ball.y - 300;
  for (let i = 0; i < 80 && !st.awaitingCheckpointChoice; i++) {
    csa.step(1, 1 / 60);
    st = csa.getState();
  }
  assert.strictEqual(st.awaitingCheckpointChoice, true, 'Reached checkpoint choice screen');
  return st;
}

async function runTests() {
  // PART 1: Constants, Sequence (3 -> 2 -> 1 -> GO!), Freezing World, Tap Blocking, Particle Cap
  {
    const h = createHarness();
    const { csa } = h;
    assert.strictEqual(csa.COUNTDOWN_STEP_MS, 700, 'COUNTDOWN_STEP_MS must be 700');
    assert.strictEqual(csa.GO_MS, 600, 'GO_MS must be 600');

    csa.startLevel(10);
    let st = csa.getState();
    assert.strictEqual(st.resumeCountdown.active, false, 'Normal level start has NO resume countdown');

    triggerDeathAtCheckpoint(csa);
    assert.strictEqual(csa.confirmCheckpointResume(), true, 'Confirm Resume starts flow');
    assert.strictEqual(csa.livesStore.getLives(), 4, 'Life deducted once before restore');

    // Double-tap / double confirm ignored
    assert.strictEqual(csa.confirmCheckpointResume(), false, 'Second Resume rejected');
    assert.strictEqual(csa.livesStore.getLives(), 4, 'Life count remains 4');

    st = csa.getState();
    assert.strictEqual(st.resumeCountdown.active, true, 'Countdown is active immediately after checkpoint restore');
    assert(st.resumeCountdown.particles.length <= 40, `Particle pool (${st.resumeCountdown.particles.length}) <= 40`);

    const initT = st.t;
    const initInv = st.inv;
    const initScore = st.score;
    const initCam = st.cam;
    const initBallY = st.ball.y;
    const initObsRot = st.obs.map(o => o.rot);
    const initOrbAngles = st.items.map(it => it.a);

    // Step 1 frame -> phase COUNTDOWN step 0 ("3")
    csa.step(1, 1 / 60);
    st = csa.getState();
    assert.strictEqual(st.resumeCountdown.phase, 'COUNTDOWN');
    assert.strictEqual(st.resumeCountdown.stepIndex, 0, 'Step 0 (3)');

    // Try tapping during countdown -> ignored & NOT buffered
    csa.tap();
    assert.strictEqual(st.ball.vy, 0, 'Tap ignored during countdown (vy stays 0)');
    assert.strictEqual(st.ball.isGrounded, true, 'Ball remains grounded');

    // Advance to ~800ms -> step 1 ("2")
    while (st.resumeCountdown.elapsedMs < 800) {
      csa.step(1, 1 / 60);
      st = csa.getState();
    }
    assert.strictEqual(st.resumeCountdown.phase, 'COUNTDOWN');
    assert.strictEqual(st.resumeCountdown.stepIndex, 1, 'Step 1 (2)');

    // Advance to ~1500ms -> step 2 ("1")
    while (st.resumeCountdown.elapsedMs < 1500) {
      csa.step(1, 1 / 60);
      st = csa.getState();
    }
    assert.strictEqual(st.resumeCountdown.phase, 'COUNTDOWN');
    assert.strictEqual(st.resumeCountdown.stepIndex, 2, 'Step 2 (1)');

    // Advance to ~2200ms -> GO! phase
    while (st.resumeCountdown.elapsedMs < 2200) {
      csa.step(1, 1 / 60);
      st = csa.getState();
    }
    assert.strictEqual(st.resumeCountdown.phase, 'GO', 'Entered GO! phase after 2100ms');
    assert.strictEqual(st.resumeCountdown.stepIndex, 3);
    assert(st.resumeCountdown.particles.some(p => p.active), 'GO! activated radial particle burst');

    // Verify world & timers remained 100% frozen throughout countdown + GO
    assert.strictEqual(st.t, initT, 'Game time s.t did not advance during countdown');
    assert.strictEqual(st.inv, initInv, 'Invulnerability timer did not elapse during countdown');
    assert.strictEqual(st.score, initScore, 'Score unchanged during countdown');
    assert.strictEqual(st.cam, initCam, 'Camera unchanged during countdown');
    assert.strictEqual(st.ball.y, initBallY, 'Ball did not move during countdown');
    assert.deepStrictEqual(st.obs.map(o => o.rot), initObsRot, 'Obstacles did not rotate during countdown');
    assert.deepStrictEqual(st.items.map(it => it.a), initOrbAngles, 'Color orbs did not rotate during countdown');

    // Finish GO! (~2700ms total)
    let safety = 0;
    while (st.resumeCountdown.active && safety < 100) {
      csa.step(1, 1 / 60);
      st = csa.getState();
      safety++;
    }
    assert.strictEqual(st.resumeCountdown.active, false, 'Countdown ended after GO!');
    assert.strictEqual(st.ball.vy, 0, 'No buffered jump occurred after GO!');
    assert.strictEqual(st.ball.isGrounded, true, 'Ball remains at checkpoint until player taps after GO');

    // First tap AFTER GO works immediately
    csa.tap();
    st = csa.getState();
    assert(st.ball.vy < 0 && Math.abs(st.ball.vy - st.phys.jumpVelocity) < 0.01, `Tap immediately after GO jumps ball (vy=${st.ball.vy})`);
    console.log('PASS [Unit 1]: 3 -> 2 -> 1 -> GO! timing, world/timer freeze, tap non-buffering, and post-GO jump verified.');
  }

  // PART 2: Ad-at-0-Lives Resume Triggers Countdown; Restart/LevelStart/Endless Do NOT
  {
    const T0 = 1700000000000;
    const h = createHarness({ csa_lives_v1: JSON.stringify({ lives: 0, anchor: T0 }) }, { now: T0 + 1000 });
    const { csa } = h;
    csa.startLevel(10, { freeRestart: true });
    triggerDeathAtCheckpoint(csa);
    assert.strictEqual(csa.livesStore.getLives(), 0);

    h.env.window.__adSimResult = 'completed';
    const res = await csa.watchAd(() => csa.confirmCheckpointResume());
    assert.strictEqual(res, 'completed');
    assert.strictEqual(csa.livesStore.getLives(), 0, 'Ad +1 then Resume -1 returns to 0');
    assert.strictEqual(csa.getState().resumeCountdown.active, true, 'Countdown starts after ad-at-0-lives resume');

    // Finish countdown, die again, and pick Restart -> NO countdown
    let st = csa.getState();
    while (st.resumeCountdown.active) { csa.step(1, 1 / 60); st = csa.getState(); }
    triggerDeathAtCheckpoint(csa);
    assert.strictEqual(csa.confirmCheckpointRestart(), true);
    assert.strictEqual(csa.getState().resumeCountdown.active, false, 'Restart does NOT trigger countdown');

    // Endless mode -> NO countdown
    csa.startEndless();
    assert.strictEqual(csa.getState().resumeCountdown.active, false, 'Endless Mode has NO countdown');
    console.log('PASS [Unit 2]: Ad-at-0-lives resume plays countdown; Restart/Endless skip countdown.');
  }

  // PART 3: Delta-Time Clamp, Pause/Resume Freeze, Cancel on Quit, Reduced Motion
  {
    const hRM = createHarness({}, { reducedMotion: true });
    hRM.csa.startLevel(10);
    triggerDeathAtCheckpoint(hRM.csa);
    hRM.csa.confirmCheckpointResume();
    let st = hRM.csa.getState();
    assert.strictEqual(st.resumeCountdown.active, true);

    // Simulate a huge dt spike (e.g. 5s tab switch) -> clamped to MAX_DT (1/30s = 33.33ms)
    hRM.csa.step(1, 5.0);
    st = hRM.csa.getState();
    assert(st.resumeCountdown.elapsedMs < 100, `dt clamped cleanly (elapsed=${st.resumeCountdown.elapsedMs.toFixed(1)}ms)`);

    // Cancel cleanly mid-countdown (quit to menu)
    hRM.csa.cancelResumeCountdown();
    st = hRM.csa.getState();
    assert.strictEqual(st.resumeCountdown.active, false, 'Cancelled cleanly on quit');
    assert.strictEqual(st.resumeCountdown.phase, 'IDLE');
    assert.strictEqual(hRM.csa.livesStore.getLives(), 4, 'Deducted life remains deducted after quit');

    // Run full reduced-motion countdown to verify no burst particles/rings spawn
    hRM.csa.startLevel(10);
    triggerDeathAtCheckpoint(hRM.csa);
    hRM.csa.confirmCheckpointResume();
    st = hRM.csa.getState();
    let maxParticlesActive = 0;
    while (st.resumeCountdown.active) {
      hRM.csa.step(1, 1 / 60);
      st = hRM.csa.getState();
      const activeP = st.resumeCountdown.particles.filter(p => p.active).length;
      if (activeP > maxParticlesActive) maxParticlesActive = activeP;
    }
    assert.strictEqual(maxParticlesActive, 0, 'Reduced motion skips spark burst particles');
    console.log('PASS [Unit 3]: dt clamp, quit cancellation, and reduced-motion behavior verified.');
  }

  // PART 4: Real Browser Verification (Playwright 360x640 phone + Pause/Resume + Quit)
  {
    console.log('\n--- PART 4: PLAYWRIGHT BROWSER RESUME COUNTDOWN VERIFICATION (360x640) ---');
    const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    try {
      const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
      await page.goto(fileUrl + '?test=1');
      await page.waitForSelector('#btn-campaign');

      // Enter Level 10, reach checkpoint, trigger death -> choice screen
      await page.evaluate(() => {
        const csa = window.__csa;
        csa.startLevel(10);
        let st = csa.getState();
        const cp = st.checkpoints[0];
        st.started = true; st.score = 200; st.obstaclesCleared = cp.gapIndex;
        st.ball.y = cp.y + 10; st.ball.vy = -300; st.ball.isGrounded = false; st.cam = cp.y - 300;
        csa.step(4, 1 / 60);
        st = csa.getState();
        const o = st.obs[cp.gapIndex];
        st.inv = 0; st.shields = 0; st.ball.isGrounded = false;
        for (let dy = -(o.ext || 100); dy <= (o.ext || 100); dy += 2) {
          st.ball.y = o.y + dy;
          for (let col = 0; col < 4; col++) { st.ball.col = col; if (csa.hit(o)) break; }
          if (csa.hit(o)) break;
        }
        st.ball.vy = 0; if (st.ign) st.ign.clear(); st.cam = st.ball.y - 300;
        for (let i = 0; i < 80 && !st.awaitingCheckpointChoice; i++) {
          csa.step(1, 1 / 60); st = csa.getState();
        }
      });

      await page.waitForSelector('#btn-cp-resume');
      await page.click('#btn-cp-resume');
      await page.waitForSelector('#hud-lives');

      // Countdown should now be active in the real rAF loop
      const initialCd = await page.evaluate(() => {
        const st = window.__csa.getState();
        return { active: st.resumeCountdown.active, elapsed: st.resumeCountdown.elapsedMs, phase: st.resumeCountdown.phase };
      });
      assert.strictEqual(initialCd.active, true, 'Browser rAF countdown active after Resume click');

      // Tap playfield during countdown -> ball must NOT jump
      await page.click('#game-playfield');
      const midVy = await page.evaluate(() => window.__csa.getState().ball.vy);
      assert.strictEqual(midVy, 0, 'Playfield tap during countdown ignored in browser');

      // Test Pause during countdown freezes elapsedMs, and Resume continues cleanly
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-resume');
      const pausedElapsed1 = await page.evaluate(() => window.__csa.getState().resumeCountdown.elapsedMs);
      await page.waitForTimeout(220);
      const pausedElapsed2 = await page.evaluate(() => window.__csa.getState().resumeCountdown.elapsedMs);
      assert.strictEqual(pausedElapsed2, pausedElapsed1, 'Countdown elapsedMs frozen while paused');

      // Resume and wait for GO! to complete (~2.7s total from start)
      await page.click('#btn-resume');
      await page.waitForSelector('#hud-lives');
      await page.waitForFunction(() => !window.__csa.getState().resumeCountdown.active, null, { timeout: 6000 });

      // Tap after GO -> ball immediately jumps!
      await page.click('#game-playfield');
      const postGoCheck = await page.evaluate(() => {
        const s = window.__csa.getState();
        return { vy: s.ball.vy, jumpVel: s.phys ? s.phys.jumpVelocity : -360 };
      });
      assert(postGoCheck.vy < 0, `Tap immediately after GO jumps ball in browser (vy=${postGoCheck.vy})`);

      // Verify Pause -> Home during countdown cancels cleanly
      await page.evaluate(() => {
        const csa = window.__csa;
        csa.startLevel(10);
        let st = csa.getState();
        const cp = st.checkpoints[0];
        st.started = true; st.ball.y = cp.y + 10; st.ball.vy = -300; st.ball.isGrounded = false; st.cam = cp.y - 300;
        csa.step(4, 1 / 60);
        st = csa.getState();
        const o = st.obs[cp.gapIndex];
        st.inv = 0; st.shields = 0; st.ball.isGrounded = false;
        for (let dy = -(o.ext || 100); dy <= (o.ext || 100); dy += 2) {
          st.ball.y = o.y + dy;
          for (let col = 0; col < 4; col++) { st.ball.col = col; if (csa.hit(o)) break; }
          if (csa.hit(o)) break;
        }
        st.ball.vy = 0; if (st.ign) st.ign.clear(); st.cam = st.ball.y - 300;
        for (let i = 0; i < 80 && !st.awaitingCheckpointChoice; i++) {
          csa.step(1, 1 / 60); st = csa.getState();
        }
      });
      await page.waitForSelector('#btn-cp-resume');
      await page.click('#btn-cp-resume');
      await page.waitForSelector('#btn-pause');
      assert.strictEqual(await page.evaluate(() => window.__csa.getState().resumeCountdown.active), true);
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-home-pause');
      await page.click('#btn-home-pause');
      await page.waitForSelector('#btn-campaign');
      assert.strictEqual(await page.evaluate(() => window.__csa.getState().resumeCountdown.active), false, 'Countdown cancelled cleanly on Home exit');

      assert.strictEqual(errors.length, 0, `Expected 0 browser errors, got: ${JSON.stringify(errors)}`);
      console.log('PASS [Browser]: Live rAF countdown, tap block, pause freeze, post-GO tap, and quit cleanup verified.');
    } finally {
      await browser.close();
    }
  }

  console.log('\n========================================');
  console.log('ALL RESUME COUNTDOWN TESTS PASSED 100%!');
  console.log('========================================\n');
  process.exit(0);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
