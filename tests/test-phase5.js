// Test Phase 5 requirements: Progression, persistence, scoring, practice mode, corruption recovery
const fs = require('fs');
const vm = require('vm');
const C = require('../levels.js');

const html = fs.readFileSync('index.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);

let mockStorage = {};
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
  setTransform: () => {},
  fillRect: () => {},
  beginPath: () => {},
  closePath: () => {},
  arc: () => {},
  moveTo: () => {},
  lineTo: () => {},
  stroke: () => {},
  fill: () => {},
  save: () => {},
  restore: () => {},
  translate: () => {},
  rotate: () => {},
  scale: () => {},
  setLineDash: () => {},
  fillText: () => {},
  rect: () => {}
};

const mockCanvas = {
  width: 390,
  height: 844,
  getBoundingClientRect: () => ({ width: 390, height: 844, top: 0, left: 0 }),
  getContext: () => mockCtx
};

function createEnv(initialStorage = {}) {
  const envStorage = { ...initialStorage };
  const stateSlots = [];
  let stateIdx = 0;
  let componentFn = null;

  function rerender() {
    stateIdx = 0;
    if (componentFn) componentFn();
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
        stateSlots[slot] = nextVal;
        rerender();
      };
      return [stateSlots[slot], setter];
    },
    useRef: (init) => ({ current: init === null ? mockCanvas : init }),
    useEffect: (fn) => fn(),
    useCallback: (fn) => fn
  };

  const sandbox = {
    window: { ...mockWindow },
    document: mockDocument,
    navigator: { maxTouchPoints: 0 },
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
      getItem: (k) => (k in envStorage ? envStorage[k] : null),
      setItem: (k, v) => { envStorage[k] = String(v); },
      removeItem: (k) => { delete envStorage[k]; }
    },
    performance: { now: () => Date.now() },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    AudioContext: function() {
      return {
        state: 'running',
        currentTime: 0,
        createOscillator: () => ({ connect: () => {}, start: () => {}, stop: () => {}, frequency: { value: 0 } }),
        createGain: () => ({ connect: () => {}, gain: { value: 0, exponentialRampToValueAtTime: () => {} } }),
        destination: {}
      };
    },
    setTimeout: (fn) => fn(),
    clearTimeout: () => {},
    console: console
  };
  sandbox.window.window = sandbox.window;
  sandbox.window.document = mockDocument;

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('levels.js', 'utf8'), sandbox);
  vm.runInContext(scriptMatch[1], sandbox);

  return { sandbox, storage: envStorage };
}

console.log('--- 1. Testing Fresh Profile Initialization ---');
const env1 = createEnv({});
const initCamp = JSON.parse(env1.storage['csa_camp'] || '{"unlocked":1}');
if (initCamp.unlocked !== 1) throw new Error('Expected fresh profile unlocked=1');
console.log('PASS: Fresh profile has unlocked = 1');

console.log('\n--- 2. Testing Progression: Winning Level 1 unlocks Level 2 ---');
env1.sandbox.window.__csa.autoplay(1);
const afterWin1 = JSON.parse(env1.storage['csa_camp']);
console.log('After Level 1 Win camp state:', afterWin1);
if (afterWin1.unlocked < 2) throw new Error('Expected level 2 to be unlocked after level 1 win');
if (!afterWin1.lv[1] || afterWin1.lv[1].best <= 0 || afterWin1.lv[1].stars < 1) throw new Error('Expected level 1 record to be saved');
console.log('PASS: Level 1 win unlocked Level 2 with stars:', afterWin1.lv[1].stars, 'and score:', afterWin1.lv[1].best);

console.log('\n--- 3. Testing Replay: Best score and stars never decrease ---');
// Seed a profile where Level 1 was previously completed with high score (500) and 3 stars
const envReplay = createEnv({
  csa_camp: JSON.stringify({ v: 1, unlocked: 2, lv: { 1: { best: 500, stars: 3 } } })
});
// Replay Level 1 with autoplay; Level 1 autoplay achieves score ~295 and 1 star (lower than 500 and 3 stars)
const replayResult = envReplay.sandbox.window.__csa.autoplay(1);
if (!replayResult.won) throw new Error('Replay failed to complete level 1');
if (replayResult.score >= 500) throw new Error('Expected replay score (' + replayResult.score + ') to be lower than saved best (500)');
const afterReplay = JSON.parse(envReplay.storage['csa_camp']);
console.log('Replay result score:', replayResult.score, 'Saved camp state:', afterReplay.lv[1]);
if (afterReplay.lv[1].best !== 500) {
  throw new Error('Replay decreased best score! Expected 500, got ' + afterReplay.lv[1].best);
}
if (afterReplay.lv[1].stars !== 3) {
  throw new Error('Replay decreased stars! Expected 3, got ' + afterReplay.lv[1].stars);
}
console.log('PASS: Replay preserves best score and stars');

console.log('\n--- 4. Testing Practice Mode: Wins do NOT save progress ---');
const envPrac = createEnv({
  csa_camp: JSON.stringify({ v: 1, unlocked: 3, lv: { 1: { best: 80, stars: 2 }, 2: { best: 90, stars: 2 } } }),
  csa_prac: 'true'
});
envPrac.sandbox.window.__csa.autoplay(3);
const afterPracWin = JSON.parse(envPrac.storage['csa_camp']);
if (afterPracWin.unlocked !== 3 || afterPracWin.lv[3]) throw new Error('Practice mode win modified campaign storage!');
console.log('PASS: Practice mode win saved nothing to campaign storage');

console.log('\n--- 5. Testing Corrupt Storage Recovery ---');
// Test 5a: Bad schema / non-numeric types
const envCorrupt = createEnv({
  csa_camp: '{"unlocked": "garbage", "lv": "invalid"}'
});
const campRecovered = envCorrupt.sandbox.window.__csa.getCampaign();
if (campRecovered.unlocked !== 1) throw new Error('Expected corrupt unlocked to reset to 1, got: ' + campRecovered.unlocked);
if (!campRecovered.lv || typeof campRecovered.lv !== 'object' || Object.keys(campRecovered.lv).length !== 0) {
  throw new Error('Expected corrupt lv to reset to empty object, got: ' + JSON.stringify(campRecovered.lv));
}

// Test 5b: Malformed / unparseable JSON string
const envInvalidJson = createEnv({
  csa_camp: '{invalid:json:syntax-error'
});
const campFromInvalidJson = envInvalidJson.sandbox.window.__csa.getCampaign();
if (campFromInvalidJson.unlocked !== 1) throw new Error('Expected invalid JSON to reset unlocked to 1, got: ' + campFromInvalidJson.unlocked);
if (!campFromInvalidJson.lv || Object.keys(campFromInvalidJson.lv).length !== 0) {
  throw new Error('Expected invalid JSON to reset lv to empty object');
}

// Test 5c: Verify game can play and successfully save new progress after recovering
envCorrupt.sandbox.window.__csa.autoplay(1);
const campAfterCorruptWin = JSON.parse(envCorrupt.storage['csa_camp']);
if (campAfterCorruptWin.unlocked !== 2 || !campAfterCorruptWin.lv[1]) {
  throw new Error('Failed to save progress after corruption recovery');
}
console.log('PASS: Corrupt storage resets to unlocked=1 with empty lv and successfully recovers');

console.log('\n--- 6. Testing Dev Hook unlockAll ---');
env1.sandbox.window.__csa.unlockAll();
const allUnlocked = JSON.parse(env1.storage['csa_camp']);
if (allUnlocked.unlocked !== 100 || Object.keys(allUnlocked.lv).length !== 100) throw new Error('unlockAll did not unlock 100 levels');
console.log('PASS: unlockAll unlocked all 100 levels');

console.log('\n--- 7. Testing v:1 to v:2 Migration and Stats Tracking ---');
const envV1 = createEnv({
  csa_camp: JSON.stringify({ v: 1, unlocked: 2, lv: { 1: { best: 100, stars: 2 } } })
});
const campV2 = envV1.sandbox.window.__csa.getCampaign();
if (campV2.v !== 2) throw new Error('Expected migrated save to have v=2, got: ' + campV2.v);
if (campV2.lv[1].attempts < 1) throw new Error('Expected attempts backfilled to >= 1');
if (campV2.stats.totalAttempts < 1) throw new Error('Expected totalAttempts backfilled');
console.log('PASS: v:1 save seamlessly migrated to v:2 with stats');

console.log('\nALL PHASE 5 TESTS PASSED!');
