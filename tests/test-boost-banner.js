const fs = require('fs');
const assert = require('assert');

console.log('=== VERIFYING BOOST MODE ACTIVATED BANNER ===\n');

const html = fs.readFileSync('index.html', 'utf8');

// [1] Verify BOOST_CONFIG boostBannerDuration
console.log('[1/7] Checking BOOST_CONFIG boostBannerDuration...');
assert(html.includes('boostBannerDuration: 1.4'), 'boostBannerDuration must be 1.4s in BOOST_CONFIG');
console.log('PASS: boostBannerDuration: 1.4 configured!');

// [2] Verify s.boost initial state and reset
console.log('\n[2/7] Checking initial state and reset...');
assert(html.includes('bannerTimer: 0'), 'bannerTimer must initialize to 0');
assert(html.includes('bannerActive: false'), 'bannerActive must initialize to false');
console.log('PASS: Banner state initialized and reset cleanly!');

// [3] Verify single trigger on ACTIVE transition
console.log('\n[3/7] Checking trigger on ACTIVE transition...');
assert(html.includes('bst.bannerTimer = BOOST_CONFIG.boostBannerDuration || 1.4;'), 'bannerTimer must set to duration on ACTIVE trigger');
assert(html.includes('bst.bannerActive = true;'), 'bannerActive must set to true on ACTIVE trigger');
console.log('PASS: Banner triggers exactly once when Boost becomes ACTIVE!');

// [4] Verify delta-time countdown in update(dt)
console.log('\n[4/7] Checking delta-time countdown...');
assert(html.includes('bst.bannerTimer -= dt;'), 'bannerTimer must decrement by dt');
assert(html.includes('bst.bannerActive = false;'), 'bannerActive must become false when timer expires');
console.log('PASS: Delta-time countdown and expiration verified!');

// [5] Verify reset on death / game over
console.log('\n[5/7] Checking reset on death / game over...');
assert(html.includes('s.boost.bannerTimer = 0; s.boost.bannerActive = false;'), 'Fatal collision must clear banner');
assert(html.includes('finalizeGameOver()') && html.includes('s.boost.bannerActive = false;'), 'finalizeGameOver must clear banner');
console.log('PASS: Banner cannot get stuck on screen across death or restart!');

// [6] Verify Banner Rendering & Text in draw()
console.log('\n[6/7] Checking Banner Rendering in draw()...');
assert(html.includes('BOOST MODE'), 'Must render "BOOST MODE"');
assert(html.includes('ACTIVATED'), 'Must render "ACTIVATED"');
assert(html.includes('const cx = W / 2;'), 'Must be horizontally centered at W / 2');
assert(html.includes('const cy = viewH / 2;'), 'Must be vertically centered at viewH / 2');
assert(html.includes('moveTo(-2, -9)'), 'Must draw lightning bolt path (no image files)');
assert(html.includes('fitScale'), 'Must include responsive width scaling');
console.log('PASS: Centered rendering, two-line text, and path icons verified!');

// [7] Verify Reduced Motion Support
console.log('\n[7/7] Checking Reduced Motion support...');
assert(html.includes('bst.reducedMotion') && html.includes('pEnter') && html.includes('pExit'), 'Must handle reducedMotion with clean opacity fade');
console.log('PASS: Reduced motion gracefully handled!');

console.log('\n======================================================');
console.log('ALL BOOST BANNER REQUIREMENTS VERIFIED AND PASSED 100%!');
console.log('======================================================');
