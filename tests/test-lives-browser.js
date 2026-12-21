const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== BROWSER VERIFICATION: 5 SYSTEM LIVES ===');
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });
  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  try {
    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-campaign');
    await page.evaluate(() => { window.__adSimDelayMs = 80; });

    // 1. Check Endless mode has NO lives UI in HUD or Pause
    await page.click('#btn-play');
    await page.waitForSelector('#hud-score');
    assert.strictEqual(await page.locator('#hud-lives').count(), 0, 'HUD lives hidden in Endless');
    await page.click('#btn-pause');
    await page.waitForSelector('#btn-home-pause');
    assert.strictEqual(await page.locator('#pause-lives-panel').count(), 0, 'Pause lives panel hidden in Endless');
    await page.click('#btn-home-pause');
    await page.waitForSelector('#btn-campaign');
    console.log('PASS [Browser 1]: Endless mode completely free of lives UI.');

    // 2. Campaign Level Select lives banner at full (5/5)
    await page.click('#btn-campaign');
    await page.waitForSelector('#levels-lives-panel');
    const bannerText = await page.textContent('#levels-lives-panel');
    assert(bannerText.includes('Lives 5/5'), `Expected Lives 5/5, got: ${bannerText}`);
    assert(bannerText.includes('Full'), `Expected Full label when at 5/5, got: ${bannerText}`);
    assert.strictEqual(await page.locator('#btn-levels-watch-ad').count(), 0, 'Ad button hidden when lives=5');

    // Start Level 1, check HUD lives indicator and phone HUD bounding fit
    await page.click('#level-card-1');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#hud-lives');
    const hudText = await page.textContent('#hud-lives');
    assert(hudText.includes('5/5'), `HUD should show 5/5, got: ${hudText}`);
    const hudOverflow = await page.evaluate(() => {
      const bar = document.getElementById('game-dashboard');
      return bar ? (bar.scrollWidth > bar.clientWidth + 2) : true;
    });
    assert.strictEqual(hudOverflow, false, 'HUD bar must fit cleanly on 360px phone without horizontal overflow');
    console.log('PASS [Browser 2]: Level Select lives banner & compact 360px HUD indicator verified.');

    // 3. Pause screen in Level Mode shows lives panel; Quick Restart is free
    await page.click('#btn-pause');
    await page.waitForSelector('#pause-lives-panel');
    const pauseLivesTxt = await page.textContent('#pause-lives-panel');
    assert(pauseLivesTxt.includes('Lives 5/5'), 'Pause shows Lives 5/5');
    await page.click('#btn-resume');

    // 4. Reach checkpoint on Level 10, die -> choice screen -> double-tap Resume -> 4/5
    await page.evaluate(() => {
      const csa = window.__csa;
      csa.startLevel(10);
      let st = csa.getState();
      const cp = st.checkpoints[0];
      st.started = true;
      st.score = 100;
      st.obstaclesCleared = cp.gapIndex;
      st.ball.y = cp.y + 10;
      st.ball.vy = -300;
      st.ball.isGrounded = false;
      st.cam = cp.y - 300;
      csa.step(4, 1 / 60);

      // Force collision on upcoming obstacle
      st = csa.getState();
      const o = st.obs[cp.gapIndex];
      st.inv = 0; st.shields = 0; st.ball.isGrounded = false;
      for (let dy = -(o.ext || 100); dy <= (o.ext || 100); dy += 2) {
        st.ball.y = o.y + dy;
        for (let col = 0; col < 4; col++) {
          st.ball.col = col;
          if (csa.hit(o)) break;
        }
        if (csa.hit(o)) break;
      }
      st.ball.vy = 0;
      if (st.ign) st.ign.clear();
      st.cam = st.ball.y - 300;
      for (let i = 0; i < 80 && !st.awaitingCheckpointChoice; i++) {
        csa.step(1, 1 / 60);
        st = csa.getState();
      }
    });

    await page.waitForSelector('#cp-choice-screen');
    const cpLivesTxt = await page.textContent('#cp-choice-lives');
    assert(cpLivesTxt.includes('Lives 5/5'), `Choice screen shows Lives 5/5, got: ${cpLivesTxt}`);
    assert.strictEqual((await page.textContent('#btn-cp-resume')).trim(), 'Resume (-)');
    assert.strictEqual(await page.locator('#btn-cp-resume svg path').count(), 1, 'Resume button displays HUD heart SVG icon');
    assert.strictEqual(await page.textContent('#btn-cp-restart'), 'Restart');

    // Check choice screen fits inside 360x640 phone viewport
    const cpFits = await page.evaluate(() => {
      const card = document.querySelector('#cp-choice-screen .modal-card');
      if (!card) return false;
      const r = card.getBoundingClientRect();
      return r.left >= 0 && r.right <= 360 && r.top >= 0 && r.bottom <= 640;
    });
    assert.strictEqual(cpFits, true, 'Checkpoint choice modal must fit inside 360x640 phone viewport');

    // Double-click Resume rapidly -> must deduct only 1 life (5 -> 4)
    await page.evaluate(() => {
      const btn = document.getElementById('btn-cp-resume');
      btn.click();
      btn.click();
    });
    await page.waitForSelector('#hud-lives');
    assert((await page.textContent('#hud-lives')).includes('4/5'), 'Double-click Resume deducted only 1 life (4/5)');
    console.log('PASS [Browser 3]: Choice screen renders cleanly on phone, double-click Resume deducts 1 life.');

    // 5. Real page reload preserves 4/5 lives + countdown + Level Select Watch Ad
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.evaluate(() => { window.__adSimDelayMs = 80; });
    await page.click('#btn-campaign');
    await page.waitForSelector('#levels-lives-countdown');
    assert((await page.textContent('#levels-lives-panel')).includes('Lives 4/5'), '4/5 lives persisted across page.reload()');
    assert(await page.isVisible('#btn-levels-watch-ad'), 'Watch Ad button visible below MAX_LIVES');

    // Watch Ad in Level Select refills 4 -> 5
    await page.click('#btn-levels-watch-ad');
    await page.waitForFunction(() => document.getElementById('levels-lives-panel').textContent.includes('Lives 5/5'));
    console.log('PASS [Browser 4]: Page reload persistence, countdown timer display, and Level Select Watch Ad (+1) verified.');

    // 6. Test 0 lives at Checkpoint Choice & Next-Level Gate
    await page.evaluate(() => {
      // Seed 0 lives with running anchor + Level 1 cleared (unlocked: 2)
      localStorage.setItem('csa_lives_v1', JSON.stringify({ lives: 0, anchor: Date.now() - 5000 }));
      localStorage.setItem('csa_camp', JSON.stringify({
        v: 2, unlocked: 2,
        lv: { 1: { best: 100, stars: 3, attempts: 1, deaths: 0, bestTime: 5 } },
        stats: { totalAttempts: 1, totalDeaths: 0 }
      }));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.evaluate(() => { window.__adSimDelayMs = 60; });
    await page.click('#btn-campaign');
    await page.waitForSelector('#levels-lives-panel');
    assert((await page.textContent('#levels-lives-panel')).includes('Lives 0/5'), 'Shows 0/5 lives');

    // Locked Level 3 stays locked
    await page.click('#level-card-3');
    await page.waitForSelector('#csa-toast');
    assert.strictEqual(await page.locator('#lives-gate-modal').count(), 0, 'Locked Level 3 does not open lives gate');

    // Unlocked Level 2 at 0 lives opens Lives Gate Modal
    await page.click('#level-card-2');
    await page.waitForSelector('#lives-gate-modal');
    assert((await page.textContent('#gate-lives-count')).includes('Lives 0/5'), 'Gate shows 0/5');
    assert(await page.isVisible('#gate-lives-countdown'), 'Gate shows countdown');

    // Skipped ad on gate -> stays on gate with message
    await page.evaluate(() => { window.__adSimResult = 'skipped'; });
    await page.click('#btn-gate-watch-ad');
    await page.waitForSelector('#gate-ad-msg');
    assert(await page.isVisible('#lives-gate-modal'), 'Stays on gate when ad skipped');

    // Completed ad on gate -> grants +1 and starts Level 2!
    await page.evaluate(() => { window.__adSimResult = 'completed'; });
    await page.click('#btn-gate-watch-ad');
    await page.waitForSelector('#hud-lives');
    assert((await page.textContent('#hud-height')).includes('LEVEL 2'), 'Level 2 started after completing gate ad');
    console.log('PASS [Browser 5]: Next-Level Lives Gate, locked level protection, skipped ad handling, and ad-to-start verified.');

    assert.strictEqual(errors.length, 0, `Expected 0 console/page errors, got: ${JSON.stringify(errors)}`);
    console.log('\n========================================');
    console.log('ALL BROWSER LIVES TESTS PASSED (0 ERRORS)!');
    console.log('========================================\n');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
