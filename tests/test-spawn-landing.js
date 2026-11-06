const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
const fs = require('fs');

(async () => {
  console.log('=== STARTING "BALL RETURNS TO SPAWN POINT" VERIFICATION ===\n');

  const html = fs.readFileSync('index.html', 'utf8');

  // 1. Static checks on index.html
  console.log('--- 1. STATIC CONSTANTS CHECK ---');
  assert.ok(/const SPAWN_POINT\s*=\s*\{\s*X:\s*START_X,\s*Y:\s*START_Y\s*\}/.test(html), 'SPAWN_POINT exposed at top with START_X and START_Y');
  assert.ok(/spawnX:\s*SPAWN_POINT\.X/.test(html), 'ball.spawnX initialized from SPAWN_POINT.X');
  assert.ok(/spawnY:\s*SPAWN_POINT\.Y/.test(html), 'ball.spawnY initialized from SPAWN_POINT.Y');
  assert.ok(/isGrounded:\s*true/.test(html), 'ball.isGrounded initialized to true');
  console.log('PASS: SPAWN_POINT constant and ball resting properties verified in source.\n');

  // Launch Playwright for live browser verification
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });

  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true
    });

    const consoleErrors = [];
    page.on('pageerror', err => consoleErrors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-play');
    await page.click('#btn-play');
    await page.waitForTimeout(200);

    // 2. Initial State: Resting at spawn point
    console.log('--- 2. INITIAL RESTING STATE AT SPAWN POINT ---');
    const initState = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      const s = g.getState();
      const b = s.ball;
      return {
        spawnX: b.spawnX,
        spawnY: b.spawnY,
        x: b.x,
        y: b.y,
        vy: b.vy,
        isGrounded: b.isGrounded,
        started: s.started
      };
    });
    console.log('Initial ball state:', initState);
    assert.strictEqual(initState.x, initState.spawnX, 'Ball x equals spawnX (180)');
    assert.strictEqual(initState.y, initState.spawnY, 'Ball y equals spawnY (0)');
    assert.strictEqual(initState.vy, 0, 'Ball initial vy is 0');
    assert.strictEqual(initState.isGrounded, true, 'Ball isGrounded is true');
    assert.strictEqual(initState.started, false, 'Game not started yet');

    // Step 60 frames without tapping: ball must remain completely motionless at spawn
    const motionlessState = await page.evaluate(() => {
      const g = window.__csa;
      g.step(60);
      const b = g.getState().ball;
      return { x: b.x, y: b.y, vy: b.vy, isGrounded: b.isGrounded };
    });
    console.log('Motionless after 60 frames:', motionlessState);
    assert.strictEqual(motionlessState.y, 0, 'Ball y remains exactly 0 (no gravity drift)');
    assert.strictEqual(motionlessState.vy, 0, 'Ball vy remains 0');
    assert.strictEqual(motionlessState.isGrounded, true, 'isGrounded remains true');
    console.log('PASS: Ball starts resting at spawn point and remains rock-solid motionless.\n');

    // 3. Jump from resting state
    console.log('--- 3. TAP LAUNCHES BALL UPWARD FROM GROUNDED ---');
    const jumpState = await page.evaluate(() => {
      const g = window.__csa;
      g.tap();
      const b = g.getState().ball;
      return { y: b.y, vy: b.vy, isGrounded: b.isGrounded, started: g.getState().started };
    });
    console.log('Immediately after tap:', jumpState);
    assert.strictEqual(jumpState.started, true, 'Game started upon tap');
    assert.strictEqual(jumpState.isGrounded, false, 'isGrounded becomes false upon tap');
    assert.ok(jumpState.vy < -300, `Upward impulse applied (vy = ${jumpState.vy})`);
    console.log('PASS: Tap launches ball upward and clears grounded flag.\n');

    // 4. Arc and smooth return to spawn point
    console.log('--- 4. BALL ARCS AND RETURNS EXACTLY TO SPAWN POINT ---');
    const returnArcState = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      g.tap();
      // Step 25 frames up to peak
      for (let i = 0; i < 25; i++) g.step(1);
      const peakY = g.getState().ball.y;
      const peakVy = g.getState().ball.vy;

      // Step until ball falls back down (e.g. 50 more frames)
      for (let i = 0; i < 50; i++) g.step(1);
      const landedState = g.getState().ball;
      return {
        peakY,
        peakVy,
        landedY: landedState.y,
        landedVy: landedState.vy,
        landedGrounded: landedState.isGrounded,
        landedSquash: landedState.squash
      };
    });
    console.log('Arc & landing results:', returnArcState);
    assert.ok(returnArcState.peakY < -30, `Ball climbed during jump (peakY = ${returnArcState.peakY})`);
    assert.strictEqual(returnArcState.landedY, 0, `Ball stopped exactly at spawnY (0), got ${returnArcState.landedY}`);
    assert.strictEqual(returnArcState.landedVy, 0, 'Ball vy clamped to 0 on landing');
    assert.strictEqual(returnArcState.landedGrounded, true, 'isGrounded set to true on landing');
    assert.ok(returnArcState.landedSquash >= 0, 'Landing squash applied smoothly');
    console.log('PASS: Ball climbs, arcs, and lands precisely at spawn point with vy = 0 and isGrounded = true.\n');

    // 5. Zero bounce / Zero drift over extended time
    console.log('--- 5. SOLID RESTING FLOOR (NO BOUNCE, DRIFT, OR JITTER) ---');
    const extendedRestState = await page.evaluate(() => {
      const g = window.__csa;
      // Step for 120 more frames (2 seconds at 60fps) while at rest
      const positions = [];
      for (let i = 0; i < 120; i++) {
        g.step(1);
        positions.push(g.getState().ball.y);
      }
      const b = g.getState().ball;
      const allZeros = positions.every(y => y === 0);
      return {
        allZeros,
        finalY: b.y,
        finalVy: b.vy,
        isGrounded: b.isGrounded
      };
    });
    console.log('Extended rest test (120 frames):', extendedRestState);
    assert.strictEqual(extendedRestState.allZeros, true, 'All 120 frames remained exactly at y = 0');
    assert.strictEqual(extendedRestState.finalY, 0, 'Final y is 0');
    assert.strictEqual(extendedRestState.finalVy, 0, 'Final vy is 0');
    assert.strictEqual(extendedRestState.isGrounded, true, 'isGrounded remains true');
    console.log('PASS: Ball resting floor is rock-solid with 0 bounce, 0 drift, and 0 jitter.\n');

    // 6. Immediate re-tap while grounded & rapid tapping
    console.log('--- 6. RE-TAP FROM GROUNDED & RAPID TAPPING ---');
    const rapidTappingState = await page.evaluate(() => {
      const g = window.__csa;
      // Ball is currently grounded; tap immediately
      g.tap();
      const firstJumpVy = g.getState().ball.vy;
      const firstGrounded = g.getState().ball.isGrounded;

      // Tap 5 times rapidly
      for (let i = 0; i < 5; i++) {
        g.tap();
        g.step(1);
      }
      const afterRapidVy = g.getState().ball.vy;
      const afterRapidY = g.getState().ball.y;

      // Now let it fall back down to floor
      for (let i = 0; i < 80; i++) g.step(1);
      const returnY = g.getState().ball.y;
      const returnVy = g.getState().ball.vy;
      const returnGrounded = g.getState().ball.isGrounded;

      return {
        firstJumpVy,
        firstGrounded,
        afterRapidY,
        afterRapidVy,
        returnY,
        returnVy,
        returnGrounded
      };
    });
    console.log('Rapid tapping & re-landing state:', rapidTappingState);
    assert.ok(rapidTappingState.firstJumpVy < -300, 'Immediate tap while grounded launched cleanly');
    assert.strictEqual(rapidTappingState.firstGrounded, false, 'isGrounded cleared immediately on tap');
    assert.ok(rapidTappingState.afterRapidY < 0, 'Ball climbed during rapid taps');
    assert.strictEqual(rapidTappingState.returnY, 0, 'Ball safely returned to spawn point after rapid tapping');
    assert.strictEqual(rapidTappingState.returnVy, 0, 'vy clamped to 0 on re-landing');
    assert.strictEqual(rapidTappingState.returnGrounded, true, 'isGrounded true on re-landing');
    console.log('PASS: Re-tapping while grounded launches upward cleanly; rapid taps handled without glitches.\n');

    // 7. Mid-fall tap recovery
    console.log('--- 7. MID-FALL TAP RECOVERY (BEFORE REACHING FLOOR) ---');
    const midFallRecovery = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      g.tap();
      // Jump and reach falling phase
      for (let i = 0; i < 28; i++) g.step(1); // falling downward (vy > 0)
      const fallingVy = g.getState().ball.vy;
      const fallingY = g.getState().ball.y;

      // Mid-fall tap
      g.tap();
      const recoveredVy = g.getState().ball.vy;
      const recoveredY = g.getState().ball.y;

      return {
        fallingVy,
        fallingY,
        recoveredVy,
        recoveredY
      };
    });
    console.log('Mid-fall recovery state:', midFallRecovery);
    assert.ok(midFallRecovery.fallingVy > 0, 'Ball was falling downward before mid-fall tap');
    assert.ok(midFallRecovery.recoveredVy < -300, 'Mid-fall tap instantly reset velocity upward');
    console.log('PASS: Mid-fall tap cleanly cancels downward fall and imparts full jump impulse.\n');

    // 8. Bottom boundary safety net vs Resting Floor
    console.log('--- 8. SAFETY NET: BOTTOM BOUNDARY NEVER FIRES WHILE RESTING/LANDING ---');
    const safetyNetTest = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      g.tap();
      // Let ball fall and land at spawn floor
      for (let i = 0; i < 70; i++) g.step(1);
      const restingOver = g.getState().over;

      // Stay resting for another 60 frames
      for (let i = 0; i < 60; i++) g.step(1);
      const extendedRestOver = g.getState().over;

      return { restingOver, extendedRestOver };
    });
    console.log('Safety net resting test:', safetyNetTest);
    assert.strictEqual(safetyNetTest.restingOver, false, 'Game over did NOT fire upon landing at spawn floor');
    assert.strictEqual(safetyNetTest.extendedRestOver, false, 'Game over did NOT fire while resting at spawn floor');
    console.log('PASS: Bottom boundary safety net never fires when landing or resting at spawn point.\n');

    // 9. Resize & Viewport Scaling Behavior
    console.log('--- 9. RESIZE & VIEWPORT SCALING WITH SPAWN POINT ---');
    const resizeResting = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      const b = g.getState().ball;
      // Trigger canvas resize
      window.dispatchEvent(new Event('resize'));
      return {
        spawnX: b.spawnX,
        spawnY: b.spawnY,
        x: b.x,
        y: b.y,
        isGrounded: b.isGrounded
      };
    });
    console.log('Resting ball after resize:', resizeResting);
    assert.strictEqual(resizeResting.x, 180, 'Resting ball x remains at spawnX');
    assert.strictEqual(resizeResting.y, 0, 'Resting ball y remains at spawnY');
    assert.strictEqual(resizeResting.isGrounded, true, 'isGrounded remains true');

    const resizeMidJump = await page.evaluate(() => {
      const g = window.__csa;
      g.restart();
      g.tap();
      for (let i = 0; i < 15; i++) g.step(1);
      const preResizeY = g.getState().ball.y;
      window.dispatchEvent(new Event('resize'));
      const postResizeY = g.getState().ball.y;
      return { preResizeY, postResizeY, diff: Math.abs(preResizeY - postResizeY) };
    });
    console.log('Mid-jump ball after resize:', resizeMidJump);
    assert.ok(resizeMidJump.diff < 0.01, 'Mid-jump height relative to spawn floor is preserved during resize');
    console.log('PASS: Viewport resize maintains spawn position and preserves mid-jump jump trajectories.\n');

    // 10. Console errors check
    console.log('--- 10. CONSOLE ERRORS CHECK ---');
    console.log('Console errors captured:', consoleErrors);
    assert.strictEqual(consoleErrors.length, 0, 'Zero console errors during spawn-landing verification');
    console.log('PASS: 0 console errors.\n');

    console.log('========================================================================');
    console.log('ALL "BALL RETURNS TO SPAWN POINT" VERIFICATION CHECKS PASSED PERFECTLY!');
    console.log('========================================================================');
  } finally {
    await browser.close();
  }
})();

