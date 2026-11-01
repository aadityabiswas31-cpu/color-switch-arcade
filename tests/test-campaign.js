// Comprehensive headless test for Color Switch Arcade 100-Level Campaign
const fs = require('fs');
const vm = require('vm');
const C = require('../levels.js');

console.log('--- 1. Testing validate-levels.js ---');
const { execSync } = require('child_process');
const valOut = execSync('node tools/validate-levels.js', { encoding: 'utf8' });
console.log(valOut.split('\n').filter(l => l.includes('ALL LEVELS PASS') || l.includes('PROBLEM')).join('\n'));

console.log('\n--- 2. Testing Engine & Headless Autoplay on 100 Levels ---');

// Setup mock browser environment for index.html inline script
const html = fs.readFileSync('index.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  console.error('No inline script found in index.html');
  process.exit(1);
}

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
  setTransform: () => {},
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  lineCap: '',
  fillRect: () => {},
  strokeRect: () => {},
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
  requestAnimationFrame: (cb) => 1,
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
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  console: console
};

sandbox.window.window = sandbox.window;
sandbox.window.document = mockDocument;

vm.createContext(sandbox);

// Run levels.js and inline index.html in the sandbox
const levelsCode = fs.readFileSync('levels.js', 'utf8');
vm.runInContext(levelsCode, sandbox);
vm.runInContext(scriptMatch[1], sandbox);

console.log('Game initialized in sandbox.');
console.log('window.__csa present:', typeof sandbox.window.__csa === 'object');

if (!sandbox.window.__csa) {
  console.error('FAIL: window.__csa dev hook not found!');
  process.exit(1);
}

// Test autoplay across all 100 levels with Easy Mode ON
console.log('\n--- Testing all 100 levels via __csa.autoplay (Easy ON) ---');
let wonCount = 0;
const results = [];
for (let id = 1; id <= 100; id++) {
  const r = sandbox.window.__csa.autoplay(id);
  results.push(r);
  if (r.won) {
    wonCount++;
    if (id <= 5 || id === 15 || id === 16 || id === 22 || id === 24 || id === 31 || id === 32 || id >= 98) {
      console.log('Level ' + String(id).padStart(3, ' ') + ': WON in ' + r.steps + ' steps (' + r.seconds + 's), score: ' + r.score);
    }
  } else {
    console.error('Level ' + id + ' FAILED:', r);
  }
}
console.log('Total won (Easy ON): ' + wonCount + ' / 100');

if (wonCount !== 100) {
  console.error('FAIL: Not all levels won in Easy mode!');
  process.exit(1);
}

// Test autoplay across all 100 levels with Easy Mode OFF (Standard Mode)
console.log('\n--- Testing all 100 levels via __csa.autoplay (Easy OFF / Standard Mode) ---');
// Toggle easy off
mockStorage['csa_easy'] = JSON.stringify(false);
// Re-initialize sandbox for clean state with easy=false
const sandboxStd = { ...sandbox, localStorage: {
  getItem: (k) => (k === 'csa_easy' ? 'false' : mockStorage[k] || null),
  setItem: (k, v) => { mockStorage[k] = v; },
  removeItem: (k) => { delete mockStorage[k]; }
}};
vm.createContext(sandboxStd);
vm.runInContext(levelsCode, sandboxStd);
vm.runInContext(scriptMatch[1], sandboxStd);

let wonStdCount = 0;
for (let id = 1; id <= 100; id++) {
  const r = sandboxStd.window.__csa.autoplay(id);
  if (r.won) {
    wonStdCount++;
    if (id <= 5 || id === 15 || id === 16 || id === 22 || id === 24 || id === 31 || id === 32 || id >= 98) {
      console.log('Level ' + String(id).padStart(3, ' ') + ': WON in ' + r.steps + ' steps (' + r.seconds + 's), score: ' + r.score);
    }
  } else {
    console.error('Level ' + id + ' FAILED in Standard mode:', r);
  }
}
console.log('Total won (Easy OFF): ' + wonStdCount + ' / 100');

if (wonStdCount !== 100) {
  console.error('FAIL: Not all levels won in Standard mode!');
  process.exit(1);
}

console.log('\nALL 100 LEVELS PASS BOTH EASY AND STANDARD MODES!');
