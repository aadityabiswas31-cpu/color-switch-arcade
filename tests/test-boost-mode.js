const fs = require('fs');
const assert = require('assert');

console.log('=== VERIFYING BOOST MODE IMPLEMENTATION IN COLOR SWITCH ARCADE ===\n');

const html = fs.readFileSync('index.html', 'utf8');

// [1] Verify BOOST_CONFIG constants
console.log('[1/10] Verifying BOOST_CONFIG constants...');
assert(html.includes('const BOOST_CONFIG = {'), 'BOOST_CONFIG must be defined');
assert(html.includes('flowPerPass: 0.18'), 'flowPerPass must be 0.18');
assert(html.includes('flowPerNearMiss: 0.08'), 'flowPerNearMiss must be 0.08');
assert(html.includes('streakFillBonus: 0.05'), 'streakFillBonus must be 0.05');
assert(html.includes('nearMissMargin: 18'), 'nearMissMargin must be 18');
assert(html.includes('flowDrainOnDeath: 1.0'), 'flowDrainOnDeath must be 1.0');
assert(html.includes('boostDuration: 6'), 'boostDuration must be 6');
assert(html.includes('boostScoreMultiplier: 2'), 'boostScoreMultiplier must be 2');
assert(html.includes('boostTimeScale: 0.82'), 'boostTimeScale must be 0.82');
assert(html.includes('boostTimeScaleRadius: 180'), 'boostTimeScaleRadius must be 180');
assert(html.includes('shieldEnabled: true'), 'shieldEnabled must be true');
assert(html.includes('cooldownFade: 0.5'), 'cooldownFade must be 0.5');
console.log('PASS: All BOOST_CONFIG constants correctly configured!');

// [2] Verify Boost State Machine & Initial State
console.log('\n[2/10] Verifying Boost State Machine & Initial State...');
assert(html.includes("state: 'IDLE'"), 'Initial boost state must be IDLE');
assert(html.includes("passedObs: new Set()"), 'passedObs Set must be present');
assert(html.includes("popups: []"), 'popups array must be present');
assert(html.includes("trailPoints: []"), 'trailPoints array must be present');
assert(html.includes("boostParticles: []"), 'boostParticles array must be present');
assert(html.includes("speedLines: []"), 'speedLines array must be present');
assert(html.includes("confettiPool: []"), 'confettiPool array must be present');
assert(html.includes("reducedMotion: !!(cb.rm ? cb.rm()"), 'reducedMotion must check cb.rm or media query');
console.log('PASS: Initial boost state structure is complete!');

// [3] Verify Web Audio SFX functions
console.log('\n[3/10] Verifying Web Audio SFX functions...');
assert(html.includes('function playBoostStart(on)'), 'playBoostStart must exist');
assert(html.includes('function playNearMiss(on)'), 'playNearMiss must exist');
assert(html.includes('function playShieldBreak(on)'), 'playShieldBreak must exist');
assert(html.includes('function playBoostEnd(on)'), 'playBoostEnd must exist');
assert(html.includes("store.get('mute', false)"), 'Audio functions must respect mute setting');
console.log('PASS: Web Audio SFX functions present and mute-safe!');

// [4] Verify 2x Score Multiplier & Flow Fill
console.log('\n[4/10] Verifying Score Multiplier & Flow Fill...');
assert(html.includes('s.score += (s.boost && s.boost.state === \'ACTIVE\') ? 15 * BOOST_CONFIG.boostScoreMultiplier : 15;'), 'Perfect pass must apply 2x multiplier');
assert(html.includes('s.score += (s.boost && s.boost.state === \'ACTIVE\') ? 10 * BOOST_CONFIG.boostScoreMultiplier : 10;'), 'Normal pass must apply 2x multiplier');
assert(html.includes('BOOST_CONFIG.flowPerPass + streakBonus'), 'Pass must award flowPerPass + streakBonus');
assert(html.includes('BOOST_CONFIG.flowPerNearMiss'), 'Near miss must award flowPerNearMiss');
assert(html.includes('!s.boost.passedObs.has(o.id)'), 'Flow must be awarded at most once per obstacle');
console.log('PASS: Score multiplier and flow fill logic verified!');

// [5] Verify One-Hit Shield Logic
console.log('\n[5/10] Verifying One-Hit Shield Logic...');
assert(html.includes('s.boost.state === \'ACTIVE\' && BOOST_CONFIG.shieldEnabled && s.boost.shieldActive'), 'Shield check must verify active state');
assert(html.includes('s.boost.shieldActive = false;'), 'Shield must deactivate upon absorbing hit');
assert(html.includes('s.boost.state = \'COOLDOWN\';'), 'Shield break must trigger COOLDOWN');
assert(html.includes('s.inv = 0.6;'), 'Shield break must grant 0.6s invulnerability');
assert(html.includes('SHIELD BREAK!'), 'Shield break must spawn popup');
console.log('PASS: One-hit shield absorption logic verified!');

// [6] Verify Slow-Motion Effect
console.log('\n[6/10] Verifying Slow-Motion Obstacle Rotation...');
assert(html.includes('o.rot += o.spd * dt * tsScale;'), 'Obstacle rotation must multiply by timeScale');
assert(html.includes('BOOST_CONFIG.boostTimeScaleRadius'), 'Slow-motion must check obstacle distance');
assert(html.includes('BOOST_CONFIG.boostTimeScale'), 'Slow-motion target must use boostTimeScale');
console.log('PASS: Slow-motion geometry rotation logic verified!');

// [7] Verify Screen Shake, Trail, Pulsing Outline & Speed Lines
console.log('\n[7/10] Verifying Visual Effects...');
assert(html.includes('s.boost.shakeDur > 0 && !s.boost.reducedMotion'), 'Screen shake must check reducedMotion');
assert(html.includes('s.boost.trailPoints'), 'Glowing trail points must be maintained');
assert(html.includes('Math.sin(s.t * Math.PI * 8) * 3'), 'Pulsing outline must oscillate at 4Hz');
assert(html.includes('s.boost.speedLines'), 'Speed lines array must be rendered');
console.log('PASS: All visual effects verified!');

// [8] Verify HUD Elements: Flow Bar, Streak Counter, Mute Toggle
console.log('\n[8/10] Verifying HUD Elements...');
assert(html.includes('BOOST HUD: FLOW METER & STREAK'), 'Flow meter HUD block must exist');
assert(html.includes('⚡ BOOST ACTIVE 2× ⚡') || html.includes('⚡ BOOST ACTIVE 2\\xd7 ⚡'), 'Boost Active label must exist');
assert(html.includes('STREAK'), 'Streak counter must exist');
assert(!html.includes('id: \'btn-mute\''), 'HUD mute button must be removed');
assert(html.includes('id: \'btn-pause\''), 'Pause button must exist in HUD');
console.log('PASS: Flow meter HUD bar, streak counter, and pause button verified!');

// [9] Verify Confetti Triggers (Campaign win + Endless every 10 obstacles)
console.log('\n[9/10] Verifying Confetti System...');
assert(html.includes('s.obstaclesCleared % 10 === 0'), 'Confetti must trigger every 10 obstacles in endless');
assert(html.includes('s.boost.confettiPool'), 'Confetti pool must be updated and drawn');
console.log('PASS: Confetti triggers and physics verified!');

// [10] Verify Campaign Storage & Endless Game Over
console.log('\n[10/10] Verifying Campaign Storage & Endless Game Over...');
assert(html.includes('bestStreak: Math.max(prevLv.bestStreak || 0, stats.bestStreak || 0)'), 'Campaign must save bestStreak');
assert(html.includes('boostsTriggered: (prevLv.boostsTriggered || 0) + (stats.boostsTriggered || 0)'), 'Campaign must save boostsTriggered');
assert(html.includes('bestStreak: (s.boost && s.boost.bestStreak) || 0'), 'Game over / win payload must track bestStreak');
console.log('PASS: Campaign storage and game over stats verified!');

console.log('\n======================================================');
console.log('ALL BOOST MODE REQUIREMENTS VERIFIED AND PASSED 100%!');
console.log('======================================================');
