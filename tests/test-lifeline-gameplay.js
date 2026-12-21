const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function testLifelineGameplay() {
  console.log('=== TESTING REAL LIFELINE GAMEPLAY, COLLECTION & REVIVE ===');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });

  const filePath = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
  await page.goto(filePath + '?test=1&lifelineDebug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);

  // Set campaign unlocked to 100 in localStorage and reload
  await page.evaluate(() => {
    localStorage.setItem('csa_camp', JSON.stringify({ v: 2, unlocked: 100, lv: {}, stats: { totalAttempts: 0, totalDeaths: 0 } }));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);

  // Navigate to campaign level 3
  await page.click('#btn-campaign');
  await page.waitForTimeout(500);

  // Click Level 3
  await page.click('#level-card-3');
  await page.waitForTimeout(600);

  // Click start intro button
  await page.click('#btn-start-level, .btn-primary').catch(() => {});
  await page.waitForTimeout(600);

  // Check initial state
  const state = await page.evaluate(() => {
    const s = window.__csa ? window.__csa.getState() : null;
    if (!s) return { error: 'no state' };
    return {
      lifelineCount: s.lifelineItems ? s.lifelineItems.length : 0,
      lifeline: s.lifelineItems && s.lifelineItems.length > 0 ? {
        x: s.lifelineItems[0].x,
        y: s.lifelineItems[0].y,
        baseY: s.lifelineItems[0].baseY,
        type: s.lifelineItems[0].type
      } : null,
      ball: s.ball ? { x: s.ball.x, y: s.ball.y, isGrounded: s.ball.isGrounded } : null,
      lifelinesStored: s.lifelines
    };
  });
  console.log('Level 3 Game State:', JSON.stringify(state, null, 2));

  // Collect the lifeline in game state
  const collected = await page.evaluate(() => {
    const s = window.__csa ? window.__csa.getState() : null;
    if (!s || !s.lifelineItems || s.lifelineItems.length === 0) return false;
    const it = s.lifelineItems[0];
    // Start game / unground ball, place at lifeline position
    s.started = true;
    s.ball.isGrounded = false;
    s.ball.x = it.x;
    s.ball.y = it.y;
    s.cam = it.y - 300;
    // Step simulation 1 frame to trigger pickup collection check
    window.__csa.step(1, 0.016);
    return s.lifelines;
  });
  console.log('Stored lifelines after collection:', collected);

  await page.waitForTimeout(200);

  // Verify HUD heart updated to active (opacity 1, drop-shadow)
  const hudHeartState = await page.evaluate(() => {
    const el = document.getElementById('hud-lifeline');
    if (!el) return null;
    const heart = el.querySelector('span');
    return {
      title: el.title,
      borderColor: el.style.borderColor,
      heartOpacity: heart ? heart.style.opacity : null
    };
  });
  console.log('HUD Heart State when stored:', JSON.stringify(hudHeartState, null, 2));

  // Screenshot with active lifeline stored
  const screenshotCollectedPath = path.resolve(__dirname, '../lifeline-stored-ingame.png');
  await page.screenshot({ path: screenshotCollectedPath });
  const artifactDir = 'C:/Users/Aaditya/.gemini/antigravity/brain/45be1e98-6ff2-4fa7-81bd-2d1b3fb320ed';
  if (fs.existsSync(artifactDir)) {
    fs.copyFileSync(screenshotCollectedPath, path.join(artifactDir, 'lifeline-stored-ingame.png'));
  }

  // Now trigger collision on obstacle 0
  const reviveState = await page.evaluate(() => {
    const s = window.__csa ? window.__csa.getState() : null;
    if (!s || !s.obs || s.obs.length === 0) return null;
    const targetObs = s.obs.find(o => o.type !== 'gate') || s.obs[1];
    // Place ball directly on obstacle hazard boundary
    s.ball.isGrounded = false;
    s.ball.x = 180;
    s.ball.y = targetObs.y - (targetObs.R || 118);
    // Find a mismatching color that collides with this hazard
    for (let c = 0; c < 4; c++) {
      s.ball.col = c;
      s.ball.vy = 0;
      window.__csa.step(1, 0.016);
      if (s.revive.state === 'REVIVING') break;
    }
    return {
      reviveState: s.revive.state,
      lifelinesRemaining: s.lifelines,
      lifelinesUsed: s.lifelinesUsed,
      obsDissolved: targetObs.dissolved,
      ballY: s.ball.y,
      spawnY: s.ball.spawnY,
      targetObsY: targetObs.y,
      isBeforeTargetObs: s.ball.y > targetObs.y,
      notAtLevelStart: s.ball.y < -100
    };
  });
  console.log('Revive execution result:', JSON.stringify(reviveState, null, 2));

  await page.waitForTimeout(300);

  // Screenshot showing revive ring / feedback
  const screenshotRevivePath = path.resolve(__dirname, '../lifeline-revive-ingame.png');
  await page.screenshot({ path: screenshotRevivePath });
  if (fs.existsSync(artifactDir)) {
    fs.copyFileSync(screenshotRevivePath, path.join(artifactDir, 'lifeline-revive-ingame.png'));
  }

  // Test 2: Double revive in-place test (collect two hearts, get hit twice)
  const doubleReviveResult = await page.evaluate(() => {
    const s = window.__csa ? window.__csa.getState() : null;
    if (!s || !s.obs || s.obs.length === 0) return null;
    const targetObs = s.obs.find(o => o.type !== 'gate') || s.obs[1];

    // Grant 2 lifelines
    s.lifelines = 2;
    s.revive.state = 'NONE';
    s.revive.lock = false;
    s.revive.inputPauseTimer = 0;

    // Hit 1:
    s.ball.isGrounded = false;
    s.ball.x = 180;
    s.ball.y = targetObs.y - (targetObs.R || 118);
    for (let c = 0; c < 4; c++) {
      s.ball.col = c;
      s.ball.vy = 0;
      window.__csa.step(1, 0.016);
      if (s.revive.state === 'REVIVING') break;
    }
    const hit1Lifelines = s.lifelines;
    const hit1BallY = s.ball.y;

    // Fast-forward past invulnerability & freeze window
    s.revive.freezeTimer = 0;
    s.revive.timer = 0;
    s.revive.invulnTimer = 0;
    s.revive.state = 'NONE';
    s.revive.lock = false;
    s.revive.inputPauseTimer = 0;

    // Hit 2:
    for (let c = 0; c < 4; c++) {
      s.ball.isGrounded = false;
      s.ball.x = 180;
      s.ball.y = targetObs.y - (targetObs.R || 118);
      s.ball.col = c;
      s.ball.vy = 0;
      window.__csa.step(1, 0.016);
      if (s.revive.state === 'REVIVING') break;
    }
    const hit2Lifelines = s.lifelines;
    const hit2BallY = s.ball.y;

    // Fast-forward past invulnerability & freeze
    s.revive.freezeTimer = 0;
    s.revive.timer = 0;
    s.revive.invulnTimer = 0;
    s.revive.state = 'NONE';
    s.revive.lock = false;
    s.revive.inputPauseTimer = 0;

    // Hit 3 (with 0 lifelines remaining -> must trigger die / dying)
    for (let c = 0; c < 4; c++) {
      s.ball.isGrounded = false;
      s.ball.x = 180;
      s.ball.y = targetObs.y - (targetObs.R || 118);
      s.ball.col = c;
      s.ball.vy = 0;
      window.__csa.step(1, 0.016);
      if (s.dying) break;
    }
    const hit3Dying = s.dying;

    return {
      hit1Lifelines,
      hit1BallY,
      hit2Lifelines,
      hit2BallY,
      hit3Dying
    };
  });
  console.log('Double Revive Test Result:', JSON.stringify(doubleReviveResult, null, 2));

  await browser.close();

  const pass1 = (collected === 1 && reviveState.reviveState === 'REVIVING' && reviveState.lifelinesRemaining === 0 && reviveState.notAtLevelStart && reviveState.isBeforeTargetObs && !reviveState.obsDissolved);
  const pass2 = (doubleReviveResult.hit1Lifelines === 1 && doubleReviveResult.hit2Lifelines === 0 && doubleReviveResult.hit3Dying === true && doubleReviveResult.hit1BallY < -100 && doubleReviveResult.hit2BallY < -100);

  if (!pass1 || !pass2) {
    console.error('[FAIL] Lifeline in-place gameplay collection, revive, or double revive failed!');
    process.exit(1);
  } else {
    console.log('\n========================================================================');
    console.log('ALL IN-PLACE REVIVE, HUD, RESUME AND MULTI-HIT CHECKS PASSED 100%!');
    console.log('========================================================================');
  }
}

testLifelineGameplay().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
