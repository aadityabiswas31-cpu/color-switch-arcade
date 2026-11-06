const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== PHASE 4 CHECKLIST VERIFICATION ===\n');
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

    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-play');

    // 1. Enter endless/play screen
    await page.click('#btn-play');
    await page.waitForSelector('#control-hub');

    // Check 1: Ball rests at the start point when idle
    const state0 = await page.evaluate(() => window.__csa.getState());
    console.log('[Check 1] Idle ball state:', {
      state: state0.ball.state,
      x: state0.ball.x,
      y: state0.ball.y
    });
    assert.strictEqual(state0.ball.state, 'IDLE');
    assert.strictEqual(state0.ball.x, 180);
    assert.strictEqual(state0.ball.y, 0);
    console.log('PASS: Ball rests at start point (180, 0) when idle.');

    // Check 2: Taps outside the hub must NOT move the ball
    const stageBox = await (await page.$('.stage')).boundingBox();
    // Click at top of stage (far away from hub)
    await page.mouse.click(stageBox.x + stageBox.width / 2, stageBox.y + 100);
    const stateAfterStageClick = await page.evaluate(() => window.__csa.getState());
    assert.strictEqual(stateAfterStageClick.ball.state, 'IDLE', 'State must remain IDLE after non-hub tap');
    assert.strictEqual(stateAfterStageClick.ball.y, 0, 'Ball y must remain 0 after non-hub tap');
    console.log('PASS: Non-hub tap did not move the ball.');

    // Check 3: Only hub taps start movement + smooth step forward then smooth return
    await page.click('#control-hub');
    const stateStepping = await page.evaluate(() => window.__csa.getState());
    console.log('[Check 3] State immediately after hub tap:', {
      state: stateStepping.ball.state,
      y: stateStepping.ball.y
    });
    assert.strictEqual(stateStepping.ball.state, 'STEPPING');

    // Step forward 12 physics frames (0.1s into step)
    await page.evaluate(() => window.__csa.step(12));
    const stateMidStep = await page.evaluate(() => window.__csa.getState());
    console.log('Mid-step position (should be negative y):', stateMidStep.ball.y);
    assert.ok(stateMidStep.ball.y < -5 && stateMidStep.ball.y > -60);

    // Step another 20 frames (finish stepping, enter returning)
    await page.evaluate(() => window.__csa.step(20));
    const stateReturning = await page.evaluate(() => window.__csa.getState());
    console.log('Returning state & position:', {
      state: stateReturning.ball.state,
      y: stateReturning.ball.y
    });
    assert.strictEqual(stateReturning.ball.state, 'RETURNING');

    // Step another 35 frames (finish returning to IDLE)
    await page.evaluate(() => window.__csa.step(35));
    const stateBackIdle = await page.evaluate(() => window.__csa.getState());
    console.log('Back to idle state & position:', {
      state: stateBackIdle.ball.state,
      y: stateBackIdle.ball.y
    });
    assert.strictEqual(stateBackIdle.ball.state, 'IDLE');
    assert.strictEqual(stateBackIdle.ball.y, 0);
    console.log('PASS: Smooth step forward then smooth return to start (180, 0).');

    // Check 4: No double-steps from rapid tapping
    // Wait until state is IDLE
    await page.evaluate(() => {
      const state = window.__csa.getState();
      state.ball.state = 'IDLE';
      state.ball.y = 0;
      state.ball.from = 0;
      state.ball.to = 0;
    });

    // Tap once to start STEPPING
    await page.click('#control-hub');
    const stateStart = await page.evaluate(() => window.__csa.getState());
    assert.strictEqual(stateStart.ball.state, 'STEPPING', 'First tap should enter STEPPING');
    assert.strictEqual(stateStart.ball.to, -60, 'Target position should be -60');

    // Immediately try tapping again during STEPPING
    await page.click('#control-hub');
    const stateDuringStep = await page.evaluate(() => window.__csa.getState());
    assert.strictEqual(stateDuringStep.ball.to, -60, 'Target must stay -60; rapid tap must not trigger a second step');

    // Step into RETURNING
    await page.evaluate(() => window.__csa.step(26));
    const stateInReturn = await page.evaluate(() => window.__csa.getState());
    assert.strictEqual(stateInReturn.ball.state, 'RETURNING', 'Should be RETURNING');

    // Try tapping during RETURNING
    await page.click('#control-hub');
    const stateDuringReturn = await page.evaluate(() => window.__csa.getState());
    assert.strictEqual(stateDuringReturn.ball.state, 'RETURNING', 'Taps during RETURNING must be ignored');
    assert.strictEqual(stateDuringReturn.ball.to, 0, 'Target must remain 0 (returning to home)');
    console.log('PASS: No double-steps from rapid tapping; taps during STEPPING and RETURNING ignored.');

    // Check 5 & 6: Touch / Mouse & Hub Hit Area
    const hubBox = await (await page.$('#control-hub')).boundingBox();
    console.log('[Check 6] Hub hit area bounding box:', hubBox);
    assert.ok(hubBox.width >= 48 && hubBox.height >= 48, 'Hub hit area must be >= 48x48px');
    console.log('PASS: Hub hit area is >= 48x48 CSS px.');

    // Check 8: Console errors
    assert.strictEqual(errors.length, 0, 'Zero errors expected');
    console.log('PASS: No console errors.');

    console.log('\n=== CHECKLIST VERIFICATION COMPLETE ===');
  } finally {
    await browser.close();
  }
})();
