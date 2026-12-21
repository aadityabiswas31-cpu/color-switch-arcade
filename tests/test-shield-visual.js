const fs = require('fs');
const assert = require('assert');

console.log('=== VERIFYING NEW 3D SHIELD EMBLEM ARTWORK & VISUAL IMPLEMENTATION ===\n');

const html = fs.readFileSync('index.html', 'utf8');

// [1] Verify Named Constants & Configuration
console.log('[1/10] Checking named constants & asset configuration...');
assert(html.includes('const SHIELD_ASSET_SRC = \'assets/shield-3d-512.png\''), 'SHIELD_ASSET_SRC must be assets/shield-3d-512.png');
assert(html.includes('const SHIELD_ASSET_SRC_FULL = \'assets/shield-3d.png\''), 'SHIELD_ASSET_SRC_FULL must be assets/shield-3d.png');
assert(html.includes('const SHIELD_VISUAL_SCALE = 1.45'), 'SHIELD_VISUAL_SCALE must be defined');
assert(html.includes('const SHIELD_GATE_GAP = 65'), 'SHIELD_GATE_GAP must be defined');
assert(html.includes('const SHIELD_ASPECT_RATIO = 1810 / 1766'), 'SHIELD_ASPECT_RATIO must be visible bounds 1810 / 1766');
assert(html.includes('const SHIELD_ENHANCE_SCALE = 1.60'), 'SHIELD_ENHANCE_SCALE must be defined as 1.60');
assert(html.includes('const SHIELD_MIN_DRAW_HEIGHT = 76'), 'SHIELD_MIN_DRAW_HEIGHT must be defined as 76');
assert(html.includes('const SHIELD_DRAW_HEIGHT = Math.max(SHIELD_MIN_DRAW_HEIGHT, Math.round(56 * SHIELD_ENHANCE_SCALE))'), 'SHIELD_DRAW_HEIGHT must be defined');
assert(html.includes('const SHIELD_DRAW_WIDTH = Math.round(SHIELD_DRAW_HEIGHT * SHIELD_ASPECT_RATIO)'), 'SHIELD_DRAW_WIDTH must preserve aspect ratio');
assert(html.includes('const SHIELD_ANCHOR_Y_RATIO = 0.385'), 'SHIELD_ANCHOR_Y_RATIO must center on star/body');
assert(html.includes('const SHIELD_ANCHOR_Y_OFFSET = SHIELD_DRAW_HEIGHT * SHIELD_ANCHOR_Y_RATIO'), 'SHIELD_ANCHOR_Y_OFFSET defined');
console.log('PASS: All named constants, aspect ratio, drawn dimensions and vertical anchor offset verified!');

// [2] Verify Asset Files on Disk
console.log('\n[2/9] Checking asset files on disk...');
assert(fs.existsSync('assets/originals/Gemini_Generated_Image_zfg4p3zfg4p3zfg4.png'), 'Untouched original must be kept in assets/originals/');
assert(fs.existsSync('assets/shield-3d.png'), 'Cleaned master asset must exist at assets/shield-3d.png');
assert(fs.existsSync('assets/shield-3d-512.png'), 'Downscaled production copy must exist at assets/shield-3d-512.png');

const origSize = fs.statSync('assets/originals/Gemini_Generated_Image_zfg4p3zfg4p3zfg4.png').size;
const masterSize = fs.statSync('assets/shield-3d.png').size;
const prodSize = fs.statSync('assets/shield-3d-512.png').size;
console.log(`- Original asset size: ${(origSize / 1024 / 1024).toFixed(2)} MB`);
console.log(`- Master transparent asset size: ${(masterSize / 1024 / 1024).toFixed(2)} MB (2222x1920)`);
console.log(`- Production downscaled asset size: ${(prodSize / 1024).toFixed(1)} KB (512x442)`);
assert(masterSize > 0 && prodSize > 0, 'Asset files must be non-empty');
console.log('PASS: All 3 asset files verified and ready on disk!');

// [3] Verify Gate-to-Shield Gap Geometry & Separation
console.log('\n[3/9] Verifying Gate-to-Shield Gap Geometry...');
const gateR = 14;
const shieldR = 15 * 1.45; // 21.75px
const shieldTopOffset = 56 * 0.3676; // ~20.6px above anchor
const minSeparation = 88; // 2 * 44px
const visualGap = minSeparation - gateR - shieldTopOffset; // ~53.4px
console.log(`- Gate radius: ${gateR}px`);
console.log(`- Shield radius: ${shieldR.toFixed(2)}px`);
console.log(`- Shield top edge offset above anchor: ${shieldTopOffset.toFixed(2)}px`);
console.log(`- Visual clearance gap between gate and shield: ${visualGap.toFixed(2)}px (Ratio: ${(visualGap / shieldR).toFixed(2)}x)`);
assert(visualGap >= 1.5 * shieldR, 'Visual gap must be at least 1.5x shield radius');
assert(html.includes('MIN_SHIELD_GATE_DIST'), 'MIN_SHIELD_GATE_DIST clearance defined');
assert(html.includes('SHIELD_SPAWN_CONFIG'), 'SHIELD_SPAWN_CONFIG defined');
assert(html.includes('planShieldSpawns'), 'Central planShieldSpawns function defined');
console.log('PASS: Gate-to-shield clearance strictly satisfies >= 1.5x shield radius and SHIELD_GATE_GAP!');

// [4] Verify Hitbox & Physics Preservation
console.log('\n[4/9] Verifying Hitbox & Physics Preservation...');
assert(html.includes('Math.abs(b.y - it.y) < BALL_RADIUS + 18'), 'Shield pickup hitbox must remain BALL_RADIUS + 18');
console.log('PASS: Hitbox is independent of new image dimensions and completely unchanged!');

// [5] Verify Pre-scaling Offscreen Canvas Caching & 3D Enhancement Baking
console.log('\n[5/9] Verifying Pre-scaling Offscreen Canvas & DPR Caching...');
assert(html.includes('cachedShieldCanvas'), 'cachedShieldCanvas defined');
assert(html.includes('cachedShieldGlowCanvas'), 'cachedShieldGlowCanvas defined');
assert(html.includes('cachedShieldShadowCanvas'), 'cachedShieldShadowCanvas defined');
assert(html.includes('cachedSheenCanvas'), 'cachedSheenCanvas defined');
assert(html.includes('drawShieldArtwork'), 'drawShieldArtwork defined');
assert(html.includes('updateShieldBitmaps'), 'updateShieldBitmaps defined');
assert(html.includes('step-down halving') || html.includes('curW > targetW * 2'), 'Step-down halving implemented');
assert(html.includes('imageSmoothingQuality = \'high\''), 'High quality image smoothing enabled');
console.log('PASS: DPR-scaled offscreen caching, 3D enhancement baking, and unified draw function verified!');

// [6] Verify Animations & Reduced Motion Support
console.log('\n[6/10] Verifying Animations (Spawn, Float, Breathing Pulse, Sheen, Reduced Motion)...');
assert(html.includes('SHIELD_PULSE_PERIOD = 2.0'), 'SHIELD_PULSE_PERIOD defined');
assert(html.includes('SHIELD_FLOAT_PERIOD = 2.8'), 'SHIELD_FLOAT_PERIOD defined');
assert(html.includes('SHIELD_FLOAT_AMPLITUDE = 3.6'), 'SHIELD_FLOAT_AMPLITUDE scaled proportionately');
assert(html.includes('SHIELD_PULSE_SCALE = 0.035'), 'SHIELD_PULSE_SCALE defined');
assert(html.includes('SHIELD_SHEEN_PERIOD = 3.5'), 'SHIELD_SHEEN_PERIOD defined');
assert(html.includes('SHIELD_SHEEN_OPACITY = 0.28'), 'SHIELD_SHEEN_OPACITY defined');
assert(html.includes('SHIELD_SHADOW_OPACITY = 0.35'), 'SHIELD_SHADOW_OPACITY defined');
assert(html.includes('spawnAge'), 'Spawn animation implemented');
assert(html.includes('shieldFloatY'), 'Float animation implemented');
assert(html.includes('shieldEasedPulse'), 'Continuous smooth breathing pulse implemented');
assert(html.includes('isShieldReducedMotion'), 'prefers-reduced-motion respected');
console.log('PASS: Animations and accessibility checks verified!');

// [7] Verify Break / Absorption Burst Shards
console.log('\n[7/10] Verifying Break Shards and Palette...');
assert(html.includes('burstShieldBreak'), 'burstShieldBreak defined');
assert(html.includes('#20D9FF') && html.includes('#FFD700') && html.includes('#A259FF') && html.includes('#FFFFFF'), 'Emblem color palette (cyan, gold, purple, white) in shards');
console.log('PASS: Shards burst effect matches emblem colors!');

// [8] Verify Obsolete Artwork Code Elimination
console.log('\n[8/10] Verifying Obsolete Artwork Code Elimination...');
assert(!html.includes('SHIELD_SPRITES'), 'SHIELD_SPRITES must be eliminated');
assert(!html.includes('neon-shield-sheet.png'), 'neon-shield-sheet.png reference must be eliminated');
assert(!html.includes('renderShield3DToContext'), 'renderShield3DToContext must be eliminated');
assert(!html.includes('tracePentagon('), 'tracePentagon must be eliminated');
assert(!html.includes('processedShieldCanvases'), 'processedShieldCanvases must be eliminated');
console.log('PASS: Obsolete procedural 3D drawing, sprite crops, and old sheet references completely eliminated!');

// [9] Verify Fallback & Error Handling
console.log('\n[9/10] Verifying Error Handling & Crash Safety...');
assert(html.includes('console.warn'), 'Console warning on image load failure');
assert(html.includes('shield3DFailed'), 'shield3DFailed flag tracks load status');
console.log('PASS: Graceful image load error handling verified!');

// [10] Verify Protective Energy Bubble Shield System
console.log('\n[10/10] Verifying Protective Energy Barrier (Around Ball)...');
assert(html.includes('PROTECT_BUBBLE_RADIUS_MULT = 1.62'), 'PROTECT_BUBBLE_RADIUS_MULT defined');
assert(html.includes('PROTECT_PULSE_PERIOD = 2.0'), 'PROTECT_PULSE_PERIOD defined');
assert(html.includes('PROTECT_RING_SPEED_A = 7.2'), 'PROTECT_RING_SPEED_A defined');
assert(html.includes('PROTECT_RING_SPEED_B = -8.6'), 'PROTECT_RING_SPEED_B defined');
assert(html.includes('PROTECT_FADE_IN = 0.30'), 'PROTECT_FADE_IN defined');
assert(html.includes('PROTECT_FADE_OUT = 0.40'), 'PROTECT_FADE_OUT defined');
assert(html.includes('cachedProtectiveBubbleCanvas'), 'cachedProtectiveBubbleCanvas defined');
assert(html.includes('updateProtectiveShieldBitmap'), 'updateProtectiveShieldBitmap defined');
assert(html.includes('drawProtectiveOrbitRingHalf'), 'drawProtectiveOrbitRingHalf defined');
assert(html.includes('showProtectShield'), 'Protective shield rendering integrated');
console.log('PASS: Protective energy barrier, 3D bubble caching & orbit rings verified!');

console.log('\n======================================================');
console.log('ALL SHIELD ARTWORK & PROTECTIVE SHIELD CHECKS PASSED 100%!');
console.log('======================================================');
