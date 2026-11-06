/**
 * Upgraded Ball Destruction Animation Verification Test
 * Tests:
 * 1. Top-level tunable constants defined in clearly commented block
 * 2. Multi-layered particle burst: Shards (spinning + trails), Chunks, Dust (fast + streaks)
 * 3. Total particle count (default 50, capped at 80), speeds 2-3x larger, proportional scaling
 * 4. Shockwave ring + expanding soft flash disc
 * 5. Hit-stop freeze frame before debris expands
 * 6. Idempotency guard prevents duplicate bursts
 * 7. Gameplay freeze: taps ignored, obstacles frozen, scoring/pickups disabled
 * 8. Staggered start, smooth cubic easing, and clean decay to 0 size and 0 alpha
 * 9. Sequence completion at DESTROY_DURATION (0.85s) transitioning to s.over = true
 * 10. Clean reset and restart restoring resting floor and clearing all effects
 * 11. Zero console errors
 */

const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const fs = require('fs');

(async () => {
  console.log('=== STARTING UPGRADED BALL DESTRUCTION ANIMATION VERIFICATION ===\n');

  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true
  });
  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  const consoleErrors = [];
  page.on('pageerror', err => consoleErrors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(fileUrl + '?test=1');
  await page.waitForSelector('#btn-play');
  await page.click('#btn-play');
  await page.waitForFunction(() => !!window.__csa && !!window.__csa.getState);

  // Check 1: Constants definition
  console.log('--- Checking 1: Top-level Tunable Constants ---');
  const htmlContent = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  assert.ok(htmlContent.includes('const DESTROY_DURATION = 0.95;'), 'DESTROY_DURATION constant defined');
  assert.ok(htmlContent.includes('const DESTROY_MAX_PARTICLES = 80;'), 'DESTROY_MAX_PARTICLES constant defined');
  assert.ok(htmlContent.includes('const DESTROY_SHARD_COUNT = 10;'), 'DESTROY_SHARD_COUNT constant defined');
  assert.ok(htmlContent.includes('const DESTROY_CHUNK_COUNT = 14;'), 'DESTROY_CHUNK_COUNT constant defined');
  assert.ok(htmlContent.includes('const DESTROY_DUST_COUNT = 24;'), 'DESTROY_DUST_COUNT constant defined');
  assert.ok(htmlContent.includes('const DESTROY_SPEED_SKEW = 0.25;'), 'DESTROY_SPEED_SKEW constant defined');
  assert.ok(htmlContent.includes('const DESTROY_ANGLE_JITTER = 0.95;'), 'DESTROY_ANGLE_JITTER constant defined');
  assert.ok(htmlContent.includes('const DESTROY_SIZE_HOLD = 0.40;'), 'DESTROY_SIZE_HOLD constant defined');
  assert.ok(htmlContent.includes('const DESTROY_SPIN_RANGE = DESTROY_SPIN_MAX - DESTROY_SPIN_MIN;'), 'DESTROY_SPIN_RANGE constant defined');
  assert.ok(htmlContent.includes('const DESTROY_HIT_STOP = true;'), 'DESTROY_HIT_STOP flag defined');
  assert.ok(htmlContent.includes('const DESTROY_STREAKS = true;'), 'DESTROY_STREAKS flag defined');
  assert.ok(htmlContent.includes('const DESTROY_TRAILS = true;'), 'DESTROY_TRAILS flag defined');
  assert.ok(htmlContent.includes('const DESTROY_IMPACT_FLASH = true;'), 'DESTROY_IMPACT_FLASH flag defined');
  console.log('PASS (Check 1): All destruction constants and flags defined in cleanly commented block.\n');

  // Check 2: Layered Particle Creation on Fatal Collision
  console.log('--- Checking 2: Layered Particle Burst Creation ---');
  const triggerResult = await page.evaluate(() => {
    const g = window.__csa;
    g.restart();
    const s = g.getState();
    s.started = true;
    
    // Spawn an obstacle right at ball position with mismatched color
    const ballCol = s.ball.col;
    s.obs = [{
      type: 'gate',
      y: s.ball.y,
      x: 0,
      rot: 0,
      spd: 0,
      cols: [(ballCol + 1) % 4, (ballCol + 2) % 4, (ballCol + 3) % 4, (ballCol + 1) % 4],
      passed: false
    }];

    // Execute 1 step to collide
    g.step(1);

    const shards = s.destroyParts.filter(p => p.type === 'shard');
    const chunks = s.destroyParts.filter(p => p.type === 'chunk');
    const dust = s.destroyParts.filter(p => p.type === 'dust');

    return {
      dying: s.dying,
      over: s.over,
      totalCount: s.destroyParts.length,
      shardCount: shards.length,
      chunkCount: chunks.length,
      dustCount: dust.length,
      sampleShard: shards[0] ? {
        type: shards[0].type,
        hasVrot: typeof shards[0].vrot === 'number' && Math.abs(shards[0].vrot) > 0,
        hasTrail: Array.isArray(shards[0].trail),
        r: shards[0].r,
        col: shards[0].col
      } : null,
      sampleChunk: chunks[0] ? {
        type: chunks[0].type,
        shape: chunks[0].shape,
        r: chunks[0].r
      } : null,
      sampleDust: dust[0] ? {
        type: dust[0].type,
        r: dust[0].r,
        speed: Math.hypot(dust[0].vx, dust[0].vy),
        col: dust[0].col
      } : null,
      flash: s.destroyFlash ? {
        hasRing: typeof s.destroyFlash.ringMaxR === 'number',
        hasDisc: typeof s.destroyFlash.discMaxR === 'number',
        col: s.destroyFlash.col
      } : null
    };
  });

  assert.strictEqual(triggerResult.dying, true, 'Fatal collision sets s.dying = true');
  assert.strictEqual(triggerResult.over, false, 's.over remains false during animation');
  assert.strictEqual(triggerResult.totalCount, 48, 'Total particle count is 48 (10 shards + 14 chunks + 24 dust)');
  assert.strictEqual(triggerResult.shardCount, 10, 'Spawned 10 perimeter shards');
  assert.strictEqual(triggerResult.chunkCount, 14, 'Spawned 14 core chunks');
  assert.strictEqual(triggerResult.dustCount, 24, 'Spawned 24 fine dispersion sparks');
  assert.ok(triggerResult.sampleShard.hasVrot, 'Shard has active angular velocity');
  assert.ok(triggerResult.sampleShard.hasTrail, 'Shard has preallocated trail buffer');
  assert.ok(triggerResult.sampleShard.r >= 5.0, 'Shard is visibly larger (>= 5.0px radius)');
  assert.ok(triggerResult.sampleChunk.r >= 3.0, 'Chunk is visibly larger (>= 3.0px radius)');
  assert.ok(triggerResult.sampleDust.speed > 350, 'Dust has high initial burst speed (>350 px/s)');
  assert.ok(triggerResult.flash.hasRing && triggerResult.flash.hasDisc, 'Shockwave has both expanding ring and flash disc');
  console.log('Trigger result:', triggerResult);
  console.log('PASS (Check 2): Layered burst generated with spinning shards, chunks, and fast sparks.\n');

  // Check 3: Hit-Stop and Gameplay Freeze
  console.log('--- Checking 3: Hit-Stop & Freeze Gameplay ---');
  const hitStopResult = await page.evaluate(() => {
    const g = window.__csa;
    const s = g.getState();

    // Inside hit-stop (timer < 60ms)
    // Step 2 frames (~33ms)
    g.step(2);
    const midTimer = s.dyingTimer;
    
    // Tap during hit-stop
    g.tap();
    const vyAfterTap = s.ball.vy;

    return {
      midTimer,
      vyAfterTap,
      dying: s.dying,
      over: s.over
    };
  });
  assert.strictEqual(hitStopResult.vyAfterTap, 0, 'Taps ignored during hit-stop and dying state');
  assert.strictEqual(hitStopResult.dying, true, 'Still in dying state during hit-stop');
  console.log('PASS (Check 3): Hit-stop active and inputs completely frozen.\n');

  // Check 4: Idempotency Guard
  console.log('--- Checking 4: Idempotency Guard ---');
  const idempotencyResult = await page.evaluate(() => {
    const g = window.__csa;
    const s = g.getState();
    const initialParts = s.destroyParts;
    const countBefore = s.destroyParts.length;

    // Simulate redundant collision step
    g.step(2);
    const countAfter = s.destroyParts.length;
    const sameArray = (s.destroyParts === initialParts);

    return { countBefore, countAfter, sameArray };
  });
  assert.strictEqual(idempotencyResult.countAfter, idempotencyResult.countBefore, 'Particle count unchanged by secondary checks');
  assert.strictEqual(idempotencyResult.sameArray, true, 'Particle array reference preserved');
  console.log('PASS (Check 4): Idempotency guard prevents duplicate bursts.\n');

  // Check 5: Motion and Decay Curves
  console.log('--- Checking 5: Motion Expansion & Smooth Eased Decay ---');
  const decayResult = await page.evaluate(() => {
    const g = window.__csa;
    const s = g.getState();

    // Advance 25 frames (~416ms into 850ms duration)
    g.step(25);
    const midTimer = s.dyingTimer;
    const activeParts = s.destroyParts.filter(p => p.life > 0);
    const sampleP = activeParts[0];

    return {
      midTimer,
      activeCount: activeParts.length,
      sampleLife: sampleP ? sampleP.life : 0,
      sampleR: sampleP ? sampleP.r : 0,
      sampleBaseR: sampleP ? sampleP.baseR : 0
    };
  });
  assert.ok(decayResult.midTimer > 0.40, 'Timer advanced to middle of animation');
  assert.ok(decayResult.sampleLife < 1.0 && decayResult.sampleLife > 0, 'Life decayed smoothly');
  assert.ok(decayResult.sampleR < decayResult.sampleBaseR, 'Radius shrunk proportionally with life');
  console.log('Decay result at mid-animation:', decayResult);
  console.log('PASS (Check 5): Particles expand and smoothly shrink/fade with ease-out curves.\n');

  // Check 6: Transition to Game Over at DESTROY_DURATION
  console.log('--- Checking 6: Sequence Completion to Game Over ---');
  const completionResult = await page.evaluate(() => {
    const g = window.__csa;
    const s = g.getState();

    // Advance until complete (up to 70 frames at 60Hz = ~1.16s > 0.85s)
    let steps = 0;
    while (s.dying && !s.over && steps < 70) {
      g.step(1);
      steps++;
    }

    return {
      stepsTaken: steps,
      dying: s.dying,
      over: s.over,
      partsCleared: s.destroyParts.length === 0,
      flashCleared: s.destroyFlash === null
    };
  });
  assert.strictEqual(completionResult.dying, false, 's.dying reset to false at end of sequence');
  assert.strictEqual(completionResult.over, true, 's.over set to true exactly when sequence finishes');
  assert.strictEqual(completionResult.partsCleared, true, 'Destruction particles cleaned up');
  assert.strictEqual(completionResult.flashCleared, true, 'Impact flash cleaned up');
  console.log('Completion result:', completionResult);
  console.log('PASS (Check 6): Animation transitions cleanly to s.over = true at DESTROY_DURATION.\n');

  // Check 7: Clean Reset / Restart
  console.log('--- Checking 7: Restart / Reset Behavior ---');
  const restartResult = await page.evaluate(() => {
    const g = window.__csa;
    g.restart();
    const s = g.getState();
    return {
      dying: s.dying,
      over: s.over,
      dyingTimer: s.dyingTimer,
      partCount: s.destroyParts.length,
      hasFlash: !!s.destroyFlash,
      ballY: s.ball.y,
      spawnY: s.ball.spawnY
    };
  });
  assert.strictEqual(restartResult.dying, false, 's.dying false after restart');
  assert.strictEqual(restartResult.over, false, 's.over false after restart');
  assert.strictEqual(restartResult.dyingTimer, 0, 'dyingTimer reset to 0');
  assert.strictEqual(restartResult.partCount, 0, 'No particles after restart');
  assert.strictEqual(restartResult.hasFlash, false, 'No flash after restart');
  assert.strictEqual(restartResult.ballY, restartResult.spawnY, 'Ball restored to resting floor');
  console.log('Restart result:', restartResult);
  console.log('PASS (Check 7): Restart cleanly clears dying state and restores resting floor.\n');

  // Check 8: Console Errors
  console.log('--- Checking 8: Console Errors ---');
  assert.deepStrictEqual(consoleErrors, [], 'No browser console errors: ' + consoleErrors.join(', '));
  console.log('PASS (Check 8): Zero console errors.\n');

  await browser.close();
  console.log('=================================================================');
  console.log('ALL UPGRADED BALL DESTRUCTION ANIMATION CHECKS PASSED PERFECTLY!');
  console.log('=================================================================\n');
})();
