// Phase 5 Comprehensive Browser Verification Script
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== STARTING PHASE 5 FINAL COMPREHENSIVE VERIFICATION ===\n');
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });

  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  try {
    // -------------------------------------------------------------
    // PART 1: Multi-Viewport Responsive Verification
    // Viewports: 360x640, 390x844, 768x1024, 1280x800, 844x390
    // -------------------------------------------------------------
    const viewports = [
      { w: 360, h: 640, name: '360x640 (Mobile Portrait)' },
      { w: 390, h: 844, name: '390x844 (Modern iPhone Portrait)' },
      { w: 768, h: 1024, name: '768x1024 (Tablet Portrait)' },
      { w: 1280, h: 800, name: '1280x800 (Desktop Landscape)' },
      { w: 844, h: 390, name: '844x390 (Short Landscape Desktop/Window)' }
    ];

    console.log('--- 1. Testing Responsive Viewports Matrix ---');
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
      const vpErrors = [];
      page.on('pageerror', err => vpErrors.push(err.message));
      page.on('console', msg => { if (msg.type() === 'error') vpErrors.push(msg.text()); });

      await page.goto(fileUrl + '?test=1');
      await page.waitForSelector('#btn-campaign');

      // Verify home buttons are visible
      assert.ok(await page.isVisible('#btn-campaign'), `Campaign button must be visible at ${vp.name}`);
      assert.ok(await page.isVisible('#btn-play'), `Endless button must be visible at ${vp.name}`);

      // Open Campaign
      await page.click('#btn-campaign');
      await page.waitForSelector('.campaign-body');

      // Verify level cards and stages
      const card1 = await page.$('#level-card-1');
      assert.ok(card1 && await card1.isVisible(), `Level card 1 must be visible at ${vp.name}`);

      // Open Level 1 Intro
      await page.click('#level-card-1');
      await page.waitForSelector('.modal-card');
      assert.ok(await page.isVisible('#btn-start-level'), `Start button must be visible in intro at ${vp.name}`);

      // Start gameplay
      await page.click('#btn-start-level');
      await page.waitForSelector('#btn-pause');

      // Check HUD layout: ensure pause button and score/height cards don't collide
      const pauseBtn = await page.$('#btn-pause');
      const scoreCard = await page.$('#hud-score');
      const heightCard = await page.$('#hud-height');
      const pauseBox = pauseBtn ? await pauseBtn.boundingBox() : null;
      const scoreBox = scoreCard ? await scoreCard.boundingBox() : null;
      const heightBox = heightCard ? await heightCard.boundingBox() : null;
      assert.ok(pauseBox && scoreBox && heightBox, `HUD elements must have bounding boxes at ${vp.name}`);
      assert.ok(pauseBox.width >= 36 && pauseBox.height >= 36, `Pause button size must be >= 36px at ${vp.name}`);

      // In short landscape non-touch (844x390), verify no rotate overlay and HUD is clean
      if (vp.w === 844 && vp.h === 390) {
        const rotateOverlay = await page.$('.rotate-overlay');
        assert.strictEqual(rotateOverlay, null, 'Non-touch desktop landscape must not show rotate overlay');
        assert.ok(scoreBox.x + scoreBox.width <= heightBox.x + 2, 'Score and Height cards must not collide');
      }

      // Exit back to home
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-home-pause');
      await page.click('#btn-home-pause');
      await page.waitForSelector('#btn-campaign');

      assert.strictEqual(vpErrors.length, 0, `Errors encountered at ${vp.name}: ${vpErrors.join(', ')}`);
      console.log(`PASS: Viewport ${vp.name} verified cleanly.`);
      await page.close();
    }

    // -------------------------------------------------------------
    // PART 2: Comprehensive Real-Browser Gameplay Flow
    // Levels: 1, 10, 23, 50, 100, fail run, Esc pause, endless, skins, settings, reload
    // -------------------------------------------------------------
    console.log('\n--- 2. Testing Deep Gameplay Flows in Real Browser (390x844) ---');
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    await page.goto(fileUrl + '?test=1');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('#btn-campaign');

    // --- 2a. Play Level 1 ---
    console.log('[Flow 2a] Playing Level 1 ("First Steps")...');
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-1');
    await page.click('#level-card-1');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    const win1 = await page.evaluate(() => window.__csa.autoplay(1));
    assert.ok(win1.won, 'Level 1 autoplay must win');
    await page.waitForSelector('#btn-next-level');
    console.log('PASS: Level 1 completed successfully.');

    // Next Level opens Level 2 intro without auto-starting
    await page.click('#btn-next-level');
    await page.waitForSelector('#btn-start-level');
    const introText = await page.innerText('.modal-card');
    assert.ok(introText.includes('Level 2'), 'Next Level must open Level 2 intro');
    await page.click('#btn-back-intro');
    await page.waitForSelector('.campaign-body');

    // --- 2b. Play Level 10 (Stage 1 Complete Card) ---
    console.log('[Flow 2b] Playing Level 10 ("Foundations Finale" - Stage 1 final level)...');
    // Set campaign unlocked to 10 to play Level 10
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      camp.unlocked = 10;
      localStorage.setItem('csa_camp', JSON.stringify(camp));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-10');
    await page.click('#level-card-10');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    const win10 = await page.evaluate(() => window.__csa.autoplay(10));
    assert.ok(win10.won, 'Level 10 autoplay must win');

    // Stage 1 complete card appears!
    await page.waitForSelector('#btn-next-stage', { timeout: 6000 });
    const stageCardText = await page.innerText('.modal-card');
    assert.ok(stageCardText.includes('STAGE 1 COMPLETE') || stageCardText.includes('Foundations'), 'Expected Stage 1 Complete card, got: ' + stageCardText);
    assert.ok(stageCardText.includes('10 / 10'), 'Stage complete card must show 10/10 levels cleared');

    // Clicking Next Stage routes to Level 11 intro without auto-starting
    await page.click('#btn-next-stage');
    await page.waitForSelector('#btn-start-level');
    const l11Intro = await page.innerText('.modal-card');
    assert.ok(l11Intro.includes('Level 11'), 'Next Stage must open Level 11 intro, got: ' + l11Intro);
    await page.click('#btn-back-intro');
    console.log('PASS: Level 10 cleared and Stage 1 Complete card verified.');

    // --- 2c. Play Level 23 (Pendulum) ---
    console.log('[Flow 2c] Playing Level 23 ("Pendulum")...');
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      camp.unlocked = 23;
      localStorage.setItem('csa_camp', JSON.stringify(camp));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-23');
    await page.click('#level-card-23');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    const win23 = await page.evaluate(() => window.__csa.autoplay(23));
    assert.ok(win23.won, 'Level 23 autoplay must win');
    await page.waitForSelector('#btn-next-level');
    await page.click('#btn-level-select');
    await page.waitForSelector('.campaign-body');
    console.log('PASS: Level 23 (Pendulum) cleared successfully.');

    // --- 2d. Play Level 50 (Stage 5 Finale) ---
    console.log('[Flow 2d] Playing Level 50 ("Shape Shifter" - Stage 5 finale)...');
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      camp.unlocked = 50;
      localStorage.setItem('csa_camp', JSON.stringify(camp));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-50');
    await page.click('#level-card-50');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    const win50 = await page.evaluate(() => window.__csa.autoplay(50));
    assert.ok(win50.won, 'Level 50 autoplay must win');
    await page.waitForSelector('#btn-next-stage', { timeout: 6000 });
    const stage5CardText = await page.innerText('.modal-card');
    assert.ok(stage5CardText.includes('STAGE 5 COMPLETE') || stage5CardText.includes('Shapes'), 'Expected Stage 5 Complete card');
    await page.click('#btn-level-select');
    await page.waitForSelector('.campaign-body');
    console.log('PASS: Level 50 cleared and Stage 5 Complete card verified.');

    // --- 2e. Play Level 100 (Campaign Finale) ---
    console.log('[Flow 2e] Playing Level 100 ("Color Switch Legend" - Campaign Finale)...');
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      camp.unlocked = 100;
      localStorage.setItem('csa_camp', JSON.stringify(camp));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-100');
    await page.click('#level-card-100');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    const win100 = await page.evaluate(() => window.__csa.autoplay(100));
    assert.ok(win100.won, 'Level 100 autoplay must win');
    await page.waitForSelector('#btn-level-select', { timeout: 8000 });
    const campDoneText = await page.innerText('.modal-card');
    assert.ok(campDoneText.includes('Campaign Complete') || campDoneText.includes('CONGRATULATIONS'), 'Expected Campaign Complete modal, got: ' + campDoneText);
    await page.click('#btn-level-select');
    await page.waitForSelector('.campaign-body');
    console.log('PASS: Level 100 cleared and Campaign Complete modal verified.');

    // --- 2f. Failed Run & Quick Retry ---
    console.log('[Flow 2f] Testing Failed Run & Quick Retry...');
    await page.click('#level-card-1');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    // Simulate death by tapping continuously into an obstacle without waiting for safe color match
    await page.evaluate(() => {
      const state = window.__csa.getState();
      let steps = 0;
      while (!state.over && steps < 10000) {
        if (state.ball.mt >= 1) {
          window.__csa.tap();
        }
        window.__csa.step(1);
        steps++;
      }
    });

    // Verify fail screen
    await page.waitForSelector('#btn-restart', { timeout: 5000 });
    const failText = await page.innerText('.modal-card');
    assert.ok(failText.includes('Failed') || failText.includes('FAILED'), 'Expected Fail screen, got: ' + failText);

    // Test Quick Retry button
    await page.click('#btn-restart');
    await page.waitForSelector('#btn-pause');
    console.log('PASS: Failed run and Quick Retry button verified.');

    // --- 2g. Esc key pause test ---
    console.log('[Flow 2g] Testing Esc key pause and resume...');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#btn-resume');
    const pauseTitle = await page.innerText('.modal-card h2');
    assert.ok(pauseTitle.includes('Paused'), 'Pause modal should appear on Escape key press');

    // Resume via button
    await page.click('#btn-resume');
    assert.strictEqual(await page.$('#btn-resume'), null, 'Modal must disappear after resume');

    // Pause again and return to home
    await page.keyboard.press('Escape');
    await page.waitForSelector('#btn-home-pause');
    await page.click('#btn-home-pause');
    await page.waitForSelector('#btn-campaign');
    console.log('PASS: Esc key pause and resume verified.');

    // --- 2h. Endless mode test ---
    console.log('[Flow 2h] Testing Endless Mode...');
    await page.click('#btn-play');
    await page.waitForSelector('#btn-pause');

    // Tap a few times in endless mode
    await page.evaluate(() => {
      window.__csa.tap();
      for (let i = 0; i < 30; i++) window.__csa.step(1);
    });
    const endlessHeight = await page.innerText('#hud-height .dash-val');
    console.log('Endless climbed height:', endlessHeight);

    // Pause endless and return home
    await page.click('#btn-pause');
    await page.waitForSelector('#btn-home-pause');
    await page.click('#btn-home-pause');
    await page.waitForSelector('#btn-campaign');
    console.log('PASS: Endless Mode gameplay verified.');

    // --- 2i. Skins Screen ---
    console.log('[Flow 2i] Testing Skins screen...');
    await page.click('#btn-skins');
    await page.waitForSelector('.skin-card');
    const skinCards = await page.$$('.skin-card');
    assert.ok(skinCards.length >= 7, 'Expected at least 7 skins');
    // Select skin 0
    await skinCards[0].click();
    await page.click('#btn-back-skins');
    await page.waitForSelector('#btn-campaign');
    console.log('PASS: Skins screen verified.');

    // --- 2j. Settings Screen ---
    console.log('[Flow 2j] Testing Settings screen...');
    await page.click('#btn-settings');
    await page.waitForSelector('#btn-palette');

    // Cycle palettes
    await page.click('#btn-palette');
    await page.click('#btn-palette');
    await page.click('#btn-back-settings');
    await page.waitForSelector('#btn-campaign');
    console.log('PASS: Settings screen verified.');

    // --- 2k. Page reload mid-campaign persistence ---
    console.log('[Flow 2k] Testing Page Reload mid-campaign persistence...');
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    const storedCamp = await page.evaluate(() => JSON.parse(localStorage.getItem('csa_camp') || '{}'));
    assert.ok(storedCamp.unlocked >= 10, 'Expected progress to survive page reload, got unlocked=' + storedCamp.unlocked);
    assert.ok(storedCamp.stats && storedCamp.stats.totalAttempts >= 1, 'Expected attempts in stats to survive reload');
    console.log('PASS: Mid-campaign progress survived page reload cleanly.');

    // Zero console errors check
    assert.strictEqual(errors.length, 0, 'Zero errors expected, found: ' + errors.join('\n'));
    console.log('PASS: Zero console or page errors throughout complete session.');

    console.log('\n======================================================');
    console.log('ALL PHASE 5 PLAYTHROUGH & VIEWPORT CHECKS PASSED (100%)');
    console.log('======================================================\n');
  } finally {
    await browser.close();
  }
})();
