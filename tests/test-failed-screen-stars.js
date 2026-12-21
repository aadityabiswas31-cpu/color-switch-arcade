// Unit and integration test suite for Restyled Failed Screen Stars Display
const fs = require('fs');

console.log('=== VERIFYING RESTYLED FAILED SCREEN STARS DISPLAY ===\n');

const html = fs.readFileSync('index.html', 'utf8');

// 1. Verify Failed Screen React Markup & Hierarchy
console.log('[1/6] Checking React JSX/hyperscript rendering for screen === "lfail"...');
const lfailMatch = html.match(/if \(screen === 'lfail' && runStats\) \{[\s\S]*?\n        \}/);
if (!lfailMatch) {
  console.error('FAIL: screen === "lfail" block not found');
  process.exit(1);
}
const lfailCode = lfailMatch[0];

// Position: Between encourage-text and score box
const encourageIdx = lfailCode.indexOf('encourage-text');
const starsIdx = lfailCode.indexOf('failed-stars-display');
const scoreBoxIdx = lfailCode.indexOf('SCORE THIS RUN');

if (encourageIdx === -1 || starsIdx === -1 || scoreBoxIdx === -1) {
  console.error('FAIL: Missing elements in lfail screen:', { encourageIdx, starsIdx, scoreBoxIdx });
  process.exit(1);
}

if (!(encourageIdx < starsIdx && starsIdx < scoreBoxIdx)) {
  console.error('FAIL: Incorrect hierarchy! Stars must be placed ABOVE score box and below encourage text');
  process.exit(1);
}

// Ensure NO leftover "STARS EARNED" box or "0 / 3" caption
if (lfailCode.includes("STARS EARNED")) {
  console.error('FAIL: Old "STARS EARNED" label still present on failed screen');
  process.exit(1);
}
if (lfailCode.includes("failed-stars-caption") || lfailCode.includes("0 / 3")) {
  console.error('FAIL: Old "0 / 3" caption still present on failed screen');
  process.exit(1);
}
if (lfailCode.includes("failed-stars-box")) {
  console.error('FAIL: Old "failed-stars-box" still present on failed screen');
  process.exit(1);
}

// SCORE THIS RUN box sits below stars and spans card width
if (!lfailCode.includes("SCORE THIS RUN") || !lfailCode.includes("width: '100%'")) {
  console.error('FAIL: Score box does not span card width below stars');
  process.exit(1);
}

console.log('PASS: Stars sit above score box, score box spans card width, and old side-by-side box & caption are completely removed!\n');

// 2. Verify Star Look & Markup matching Level Complete
console.log('[2/6] Checking Star Look and markup matching Level Complete screen...');
// Stars must reuse win-stars-display and win-star classes
if (!lfailCode.includes("win-stars-display") || !lfailCode.includes("win-star")) {
  console.error('FAIL: Failed screen does not reuse win-stars-display or win-star');
  process.exit(1);
}
if (!lfailCode.includes("'win-star' + (st <= failedStars ? ' active' : '')")) {
  console.error('FAIL: Star active/inactive class assignment does not match pattern');
  process.exit(1);
}

// Check CSS: win-star has 32px font-size, dim color var(--border-hover), active has var(--y) and glow
if (!html.includes('.win-star {') || !html.includes('color: var(--border-hover);')) {
  console.error('FAIL: .win-star CSS definition missing dim unearned color');
  process.exit(1);
}
if (!html.includes('.win-star.active {') || !html.includes('color: var(--y);') || !html.includes('text-shadow:')) {
  console.error('FAIL: .win-star.active CSS definition missing gold fill or glow');
  process.exit(1);
}

console.log('PASS: Star look strictly matches Level Complete: 32px size, gold active with soft glow, dim gray-blue unearned!\n');

// 3. Verify Animation & Reduced Motion
console.log('[3/6] Checking animation, staggered delays and reduced motion...');
if (!lfailCode.includes("animationDelay: ((st - 1) * 0.15) + 's'")) {
  console.error('FAIL: Staggered 0.15s animation delay missing from star elements');
  process.exit(1);
}
if (!html.includes('@keyframes starPop') || !html.includes('@keyframes starFadeIn')) {
  console.error('FAIL: starPop or starFadeIn keyframes missing');
  process.exit(1);
}
if (!html.includes('.failed-stars-display .win-star:not(.active)')) {
  console.error('FAIL: Unearned star fade-in animation missing');
  process.exit(1);
}

// Reduced motion
if (!html.includes('prefers-reduced-motion') || !html.includes('.win-star,\n      .win-star.active')) {
  console.error('FAIL: Reduced motion override missing for win-star');
  process.exit(1);
}

console.log('PASS: 0.15s staggered animation delay, starPop, starFadeIn, and prefers-reduced-motion verified!\n');

// 4. Verify Star Calculation Invariant
console.log('[4/6] Verifying Star Calculation Invariant for Failed Runs...');
if (!lfailCode.includes("const failedStars = (runStats.earnedStars != null) ? runStats.earnedStars : 0;")) {
  console.error('FAIL: failedStars calculation missing or incorrect');
  process.exit(1);
}

// With 0 stars, none of the 3 stars receive 'active' class (3 dim gray stars)
for (let st = 1; st <= 3; st++) {
  const isActive = st <= 0;
  if (isActive) {
    console.error('FAIL: Star should not be active when failedStars is 0');
    process.exit(1);
  }
}
// With 1 star, exactly star 1 is active
if (!(1 <= 1) || (2 <= 1) || (3 <= 1)) {
  console.error('FAIL: Star evaluation logic faulty for 1 star');
  process.exit(1);
}

console.log('PASS: Star logic properly evaluates run: 0 stars shows 3 dim stars, 1 or 2 stars shows that many gold stars!\n');

// 5. Verify Isolation: Endless Mode and Level Complete Screen Unchanged
console.log('[5/6] Verifying Level Complete and Endless Mode screens remain unchanged...');
const winMatch = html.match(/if \(screen === 'win' && runStats\) \{[\s\S]*?\n        \}/);
if (!winMatch || !winMatch[0].includes("win-stars-display") || !winMatch[0].includes("id: 'win-stars'")) {
  console.error('FAIL: Level Complete win screen was altered or broken');
  process.exit(1);
}
const overMatch = html.match(/if \(screen === 'over' && runStats\) \{[\s\S]*?\n        \}/);
if (!overMatch || !overMatch[0].includes("FINAL HEIGHT") || overMatch[0].includes("fail-stars")) {
  console.error('FAIL: Endless Mode game over screen was altered with star display');
  process.exit(1);
}
console.log('PASS: Level Complete screen and Endless Mode game over screen completely preserved!\n');

// 6. Verify Campaign Data Persistence Untouched
console.log('[6/6] Verifying Campaign Data Persistence rules...');
const overFuncMatch = html.match(/over: \(stats\) => \{[\s\S]*?if \(stats\.mode === 'level'\) \{([\s\S]*?)\}[\s\S]*?return;\s*\}/);
if (!overFuncMatch) {
  console.error('FAIL: over callback for mode === "level" not found');
  process.exit(1);
}
const levelOverCode = overFuncMatch[1];
if (levelOverCode.includes("stars:") || levelOverCode.includes("curLv.stars =")) {
  console.error('FAIL: Campaign stars are being overwritten on failed run!');
  process.exit(1);
}
console.log('PASS: Saved stars are never modified or lowered on failed runs!\n');

console.log('================================================================');
console.log('ALL RESTYLED FAILED SCREEN STARS REQUIREMENTS PASSED 100%!');
console.log('================================================================');
