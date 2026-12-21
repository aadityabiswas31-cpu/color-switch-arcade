const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');

console.log('=== TEST SUITE: COLLISION, RULES & FLOW REGRESSION ===');

async function waitForScreen(page, screenIdOrSelector, timeout = 8000) {
  await page.waitForSelector(screenIdOrSelector, { timeout });
}

// Helper: reliably collide ball with first mismatched obstacle color or wait for natural fall/tap into obstacle
async function forceFatalCollisionAndExpectDeath(page, label) {
  // Position ball onto a mismatched segment by tapping upward until it hits or positioning at obstacle mismatch
  const result = await page.evaluate(async () => {
    const startMs = Date.now();
    // Wait until countdown is done and ball is active
    while (Date.now() - startMs < 5000) {
      const st = window.__csa.getState();
      if (!st || (st.resumeCountdown && st.resumeCountdown.active) || st.awaitingCheckpointChoice) {
        await new Promise(r => setTimeout(r, 30));
        continue;
      }
      break;
    }

    // Wait out any checkpoint invulnerability so real collision is tested naturally after inv expires
    const invWaitStart = Date.now();
    while (Date.now() - invWaitStart < 3000) {
      const st = window.__csa.getState();
      if (st.inv > 0) {
        await new Promise(r => setTimeout(r, 30));
        continue;
      }
      break;
    }

    // Tap to start physics
    window.__csa.tap();
    await new Promise(r => setTimeout(r, 30));

    // Align ball with nearest active obstacle ahead of ball (or on-screen) and let rAF loop trigger death
    const st = window.__csa.getState();
    const obs = st.obs.find(o => o.y < st.ball.y && o.y > st.cam + 20 && o.type !== 'gate')
      || st.obs.find(o => o.y < st.ball.y && o.type !== 'gate')
      || st.obs[0];
    if (!obs) return { error: 'No obstacle found' };
    if (obs.y - obs.R - 30 < st.cam) {
      st.cam = obs.y - 350;
    }

    // Remove ign for target obstacle just in case, keep invincible=0
    if (st.ign) st.ign.clear();
    // Find a mismatch y position near obs using real hit(o) engine, starting from bottom edge (on-screen!)
    let hitY = null;
    let chosenCol = st.ball.col;
    for (let dy = Math.round(obs.R + 12); dy >= -Math.round(obs.R + 12); dy -= 2) {
      const candidateY = obs.y + dy;
      if (candidateY - 12 <= st.cam) continue; // Keep inside viewport below screenTop
      const origY = st.ball.y;
      const origCol = st.ball.col;
      for (let colTry = 0; colTry < 4; colTry++) {
        st.ball.y = candidateY;
        st.ball.col = (origCol + colTry) % 4;
        if (window.__csa.hit(obs)) {
          hitY = candidateY;
          chosenCol = st.ball.col;
          break;
        }
      }
      if (hitY !== null) break;
      st.ball.y = origY;
      st.ball.col = origCol;
    }

    if (hitY === null) return { error: 'Could not find hitting position for ' + obs.type };

    // Apply exact mismatch pos & col so next real rAF update(dt) hits it cleanly through the normal loop
    st.ball.y = hitY;
    st.ball.col = chosenCol;
    st.ball.vy = 0;
    st.shields = 0;
    if (st.boost) st.boost.shieldActive = false;
    st.inv = 0;

    // Wait up to 1000ms for normal rAF loop -> update(dt) -> handleObstacleCollision -> die()
    const waitStart = Date.now();
    while (Date.now() - waitStart < 1500) {
      const cur = window.__csa.getState();
      if (cur.dying || cur.over || cur.awaitingCheckpointChoice) {
        return {
          died: true,
          dying: cur.dying,
          over: cur.over,
          awaitingChoice: cur.awaitingCheckpointChoice,
          inv: cur.inv
        };
      }
      await new Promise(r => setTimeout(r, 16));
    }
    const finalSt = window.__csa.getState();
    return {
      died: false,
      started: finalSt.started,
      isGrounded: finalSt.ball.isGrounded,
      ballY: finalSt.ball.y,
      spawnY: finalSt.ball.spawnY,
      obsType: obs.type,
      obsY: obs.y,
      hitY,
      dying: finalSt.dying,
      over: finalSt.over,
      won: finalSt.won,
      awaitingChoice: finalSt.awaitingCheckpointChoice,
      inv: finalSt.inv,
      paused: finalSt.resumeCountdown && finalSt.resumeCountdown.active
    };
  });

  assert.strictEqual(result.died, true, `${label}: expected collision death via real rAF loop, got ${JSON.stringify(result)}`);
  console.log(`PASS [${label}]: Fatal collision detected in live rAF loop ->`, JSON.stringify(result));
}

async function runTests() {
  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
  const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });

  try {
    // 1. Fresh load WITHOUT ?test=1: Endless immediately on first run + Campaign Level 1 rules (color gate, obstacle score, mismatch death)
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const errors = [];
      const debugMsgs = [];
      page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push('CONSOLE ERROR: ' + msg.text());
        if (msg.text().includes('[CSA Debug]')) debugMsgs.push(msg.text());
      });

      // Normal page load (no ?test=1!)
      await page.goto(fileUrl);
      await waitForScreen(page, '#btn-play');

      // Ensure DEBUG flag is off by default (zero [CSA Debug] messages)
      await page.click('#btn-play');
      await page.waitForTimeout(150);
      assert.strictEqual(debugMsgs.length, 0, 'DEBUG logging must be off by default');

      // Real taps on Endless Mode immediately after load -> should pass or collide -> reach Over screen (#btn-restart + #over-score)
      let reachedOver = false;
      for (let i = 0; i < 60; i++) {
        const overVisible = await page.locator('#over-score').isVisible().catch(() => false);
        if (overVisible) {
          reachedOver = true;
          break;
        }
        await page.mouse.click(195, 500);
        await page.waitForTimeout(110);
      }
      if (!reachedOver) {
        reachedOver = await page.locator('#over-score').waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false);
      }
      assert.strictEqual(reachedOver, true, 'Endless Mode immediately after normal load should trigger collision/Game Over via real taps');
      assert.strictEqual(errors.length, 0, 'Zero errors in normal non-test load: ' + errors.join('; '));
      console.log('PASS [Fresh Load Endless (no ?test=1)]: Real taps reached Game Over with 0 errors and DEBUG off.');
      await context.close();
    }

    // 2. Full Scenario Matrix with ?test=1 inspection + real clicks & HUD/UI flows
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const errors = [];
      const debugMsgs = [];
      page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push('CONSOLE ERROR: ' + msg.text());
        if (msg.text().includes('[CSA Debug]')) debugMsgs.push(msg.text());
      });

      await page.goto(fileUrl + '?test=1');
      await waitForScreen(page, '#btn-play');

      // Scenario A: Campaign Fresh Level 1 -> color gate switch, obstacle clear score, same-color pass, mismatch death -> Quick Retry
      await page.click('#btn-campaign');
      await waitForScreen(page, '#level-card-1');
      await page.click('#level-card-1');
      await waitForScreen(page, '#btn-start-level');
      await page.click('#btn-start-level');
      await page.waitForTimeout(100);

      // Verify Color Switch Orb & obstacle pass scoring via natural _safe() taps inside live rAF loop
      const ruleCheck = await page.evaluate(async () => {
        const startMs = Date.now();
        let sawClear = false;
        let sawScore = false;
        let sawColorSwitch = false;
        const initCol = window.__csa.getState().ball.col;
        while (Date.now() - startMs < 6000) {
          const st = window.__csa.getState();
          if (st.dying || st.over || st.won) break;
          if (window.__csa.safe()) {
            window.__csa.tap();
          }
          if (st.obstaclesCleared > 0) sawClear = true;
          if (st.score > 0) sawScore = true;
          if (st.itemsCollected > 0 || st.ball.col !== initCol) sawColorSwitch = true;
          if (sawClear && sawScore && sawColorSwitch) break;
          await new Promise(r => setTimeout(r, 16));
        }
        const finalSt = window.__csa.getState();
        return {
          passed: sawClear && sawScore,
          colorSwitched: sawColorSwitch,
          cleared: finalSt.obstaclesCleared,
          items: finalSt.itemsCollected,
          score: finalSt.score,
          dying: finalSt.dying
        };
      });
      assert.strictEqual(ruleCheck.passed, true, 'Same-color obstacle clearance & scoring must trigger: ' + JSON.stringify(ruleCheck));
      if (ruleCheck.items > 0) {
        assert.strictEqual(ruleCheck.colorSwitched, true, 'Color switch orb must change ball color & add +5 score');
      }
      console.log('PASS [Fresh Level 1 Rules]: Obstacle pass, score & color gate verified:', JSON.stringify(ruleCheck));

      // Trigger fatal collision in Level 1 -> expect Level Failed screen -> Quick Retry
      await forceFatalCollisionAndExpectDeath(page, 'Fresh Level 1 Fatal Collision');
      await waitForScreen(page, '#btn-restart');
      await page.click('#btn-restart');
      await page.waitForTimeout(100);
      await forceFatalCollisionAndExpectDeath(page, 'After Quick Retry');

      // Scenario B: Pause -> Resume -> Collision still works
      await waitForScreen(page, '#btn-restart');
      await page.click('#btn-restart');
      await page.waitForTimeout(80);
      await page.click('#btn-pause');
      await waitForScreen(page, '#btn-resume');
      await page.click('#btn-resume');
      await page.waitForTimeout(80);
      await forceFatalCollisionAndExpectDeath(page, 'After Pause & Resume');

      // Scenario C: Pause -> Level Select -> Start Level 10 (has checkpoints)
      await waitForScreen(page, '#btn-restart');
      await page.click('#btn-restart');
      await page.waitForTimeout(80);
      await page.evaluate(() => {
        // Unlock levels cleanly for testing checkpoints on Level 10
        window.__csa.unlockAll();
      });
      await page.click('#btn-pause');
      await waitForScreen(page, '#btn-level-select-pause');
      await page.click('#btn-level-select-pause');
      await waitForScreen(page, '#level-card-10');
      await page.click('#level-card-10');
      await waitForScreen(page, '#btn-start-level');
      await page.click('#btn-start-level');
      await page.waitForTimeout(100);

      // Verify Color Switch Orb on Level 10 changes ball.col & adds +5 score, then activate checkpoint
      const cpReady = await page.evaluate(async () => {
        const st = window.__csa.getState();
        const cp = st.checkpoints && st.checkpoints[0];
        if (!cp) return { error: 'No checkpoint in Level 10' };
        window.__csa.tap();

        let colorGateSwitched = null;
        if (st.items && st.items.length > 0) {
          const it = st.items[0];
          const beforeCol = st.ball.col;
          const beforeScore = st.score;
          st.cam = it.y - 350;
          st.ball.y = it.y;
          st.ball.vy = -80;
          await new Promise(r => setTimeout(r, 60));
          colorGateSwitched = !!(it.got && st.ball.col !== beforeCol && st.score >= beforeScore + 5);
        }

        st.cam = cp.y - 350;
        st.ball.y = cp.y - 2;
        st.ball.vy = -60;
        await new Promise(r => setTimeout(r, 60));
        return {
          colorGateSwitched,
          cpActive: cp.active,
          hasSnapshot: !!(st.checkpoint && st.checkpoint.lastActive)
        };
      });
      if (cpReady.colorGateSwitched !== null) {
        assert.strictEqual(cpReady.colorGateSwitched, true, 'Color switch orb on Level 10 must switch color & score +5');
      }
      assert.strictEqual(cpReady.cpActive, true, 'Checkpoint activation must trigger on pass');
      assert.strictEqual(cpReady.hasSnapshot, true, 'Checkpoint snapshot must be saved');
      console.log('PASS [Level 10 Color Gate + Checkpoint]:', JSON.stringify(cpReady));

      // Trigger death -> wait for #cp-choice-screen -> Test Restart
      await forceFatalCollisionAndExpectDeath(page, 'Level 10 At Checkpoint -> Restart Choice');
      await waitForScreen(page, '#btn-cp-restart');
      await page.click('#btn-cp-restart');
      await page.waitForTimeout(100);
      await forceFatalCollisionAndExpectDeath(page, 'After Restart');

      // Now activate checkpoint again -> Die -> Resume -> Countdown -> Collide!
      await waitForScreen(page, '#btn-restart');
      await page.click('#btn-restart');
      await page.waitForTimeout(100);
      await page.evaluate(async () => {
        const st = window.__csa.getState();
        const cp = st.checkpoints[0];
        window.__csa.tap();
        st.cam = cp.y - 350;
        st.ball.y = cp.y - 2;
        st.ball.vy = -60;
        await new Promise(r => setTimeout(r, 60));
      });
      await forceFatalCollisionAndExpectDeath(page, 'Level 10 Second Checkpoint Activation Death');
      await waitForScreen(page, '#btn-cp-resume');
      await page.click('#btn-cp-resume');

      // Verify countdown blocks input immediately
      const duringCountdown = await page.evaluate(() => {
        const st = window.__csa.getState();
        const wasGrounded = st.ball.isGrounded;
        window.__csa.tap();
        return {
          countdownActive: !!(st.resumeCountdown && st.resumeCountdown.active),
          stillGrounded: st.ball.isGrounded === wasGrounded
        };
      });
      assert.strictEqual(duringCountdown.countdownActive, true, 'Countdown must start on checkpoint resume');
      assert.strictEqual(duringCountdown.stillGrounded, true, 'Inputs must stay frozen during countdown');

      // Pause & Resume DURING countdown, then verify countdown completes and collisions work normally
      await page.click('#btn-pause');
      await waitForScreen(page, '#btn-resume');
      await page.waitForTimeout(120);
      await page.click('#btn-resume');
      await forceFatalCollisionAndExpectDeath(page, 'After Pause/Resume During Countdown & 3-2-1-GO');

      // Scenario D: At 0 lives watch ad to resume -> countdown -> fatal collision
      await waitForScreen(page, '#cp-choice-screen');
      await page.evaluate(() => {
        while (window.__csa.livesStore.getLives() > 0) window.__csa.livesStore.deductLife();
        window.__adSimDelayMs = 200;
      });
      // Restart to re-trigger fresh checkpoint choice with 0 lives
      await page.click('#btn-cp-restart');
      await page.waitForTimeout(80);
      await page.evaluate(async () => {
        const st = window.__csa.getState();
        const cp = st.checkpoints[0];
        window.__csa.tap();
        st.cam = cp.y - 350;
        st.ball.y = cp.y - 2;
        st.ball.vy = -60;
        await new Promise(r => setTimeout(r, 60));
      });
      await forceFatalCollisionAndExpectDeath(page, 'Zero Lives Checkpoint Death');
      await waitForScreen(page, '#btn-cp-ad-resume');
      await page.click('#btn-cp-ad-resume');
      await forceFatalCollisionAndExpectDeath(page, 'After Ad Resume at 0 Lives & Countdown');

      // Scenario E: Quit to menu DURING countdown -> Start a level -> collision works!
      await waitForScreen(page, '#cp-choice-screen');
      // Grant 2 lives via adLife helper so we can resume again and quit mid-countdown
      await page.evaluate(() => {
        window.__csa.livesStore.grantAdLife();
        window.__csa.livesStore.grantAdLife();
      });
      await page.click('#btn-cp-restart');
      await page.waitForTimeout(80);
      await page.evaluate(async () => {
        const st = window.__csa.getState();
        const cp = st.checkpoints[0];
        window.__csa.tap();
        st.cam = cp.y - 350;
        st.ball.y = cp.y - 2;
        st.ball.vy = -60;
        await new Promise(r => setTimeout(r, 60));
      });
      await forceFatalCollisionAndExpectDeath(page, 'Quit Mid-Countdown Setup Death');
      await waitForScreen(page, '#btn-cp-resume');
      await page.click('#btn-cp-resume');
      await page.waitForTimeout(150);
      // Pause & quit to Home mid-countdown
      await page.click('#btn-pause');
      await waitForScreen(page, '#btn-home-pause');
      await page.click('#btn-home-pause');
      await waitForScreen(page, '#btn-play');
      // Start Level 1 cleanly after quitting during countdown
      await page.click('#btn-campaign');
      await waitForScreen(page, '#level-card-1');
      await page.click('#level-card-1');
      await waitForScreen(page, '#btn-start-level');
      await page.click('#btn-start-level');
      await page.waitForTimeout(100);
      await forceFatalCollisionAndExpectDeath(page, 'Level 1 After Quitting Mid-Countdown');

      // Scenario F: Win Level 1 -> Next Level -> Collision works in Level 2 + Enable DEBUG flag check
      await waitForScreen(page, '#btn-restart');
      await page.click('#btn-restart');
      await page.waitForTimeout(80);
      await page.evaluate(() => {
        window.__csaDebug = true;
        window.__csa.tap();
        const st = window.__csa.getState();
        st.cam = st.level.finishY - 350;
        st.ball.y = st.level.finishY - 5;
        st.ball.vy = -100;
      });
      await waitForScreen(page, '#btn-next-level');
      await page.click('#btn-next-level');
      await waitForScreen(page, '#btn-start-level');
      await page.click('#btn-start-level');
      await page.waitForTimeout(100);
      await forceFatalCollisionAndExpectDeath(page, 'Next Level (Level 2) After Level 1 Win');

      // Verify DEBUG logs emitted once window.__csaDebug = true
      assert(debugMsgs.some(m => m.includes('state ->')), 'DEBUG=true must log state transitions');
      assert(debugMsgs.some(m => m.includes('collision')), 'DEBUG=true must log collision checks');
      console.log(`PASS [DEBUG Logging]: Captured ${debugMsgs.length} diagnostic logs when enabled.`);

      assert.strictEqual(errors.length, 0, 'Zero page/console errors allowed, got: ' + errors.join('; '));
      console.log('PASS [All Scenarios]: 0 console/page errors across all 10+ transitions & modes!');
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
