// Playwright smoke test for Color Switch Arcade
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('--- Starting Playwright Browser Smoke Test ---');
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });

  try {
    const page = await browser.newPage();
    const errors = [];

    // Track unhandled exceptions and console errors
    page.on('pageerror', err => {
      console.error('[Browser PageError]', err.message);
      errors.push('Page error: ' + err.message);
    });

    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error('[Browser ConsoleError]', msg.text());
        errors.push('Console error: ' + msg.text());
      }
    });

    const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
    console.log('Navigating to:', fileUrl + '?test=1');
    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-campaign');

    // Reset storage for a clean test run
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('#btn-campaign');

    // -----------------------------------------------------------------
    // 1. Level screen shows exactly 100 cards, 10 per stage, no "undefined"
    // -----------------------------------------------------------------
    console.log('\n[Check 1] Verifying Level Select screen structure...');
    await page.click('#btn-campaign');
    await page.waitForSelector('.campaign-body');

    const stages = await page.$$('.stage-section');
    assert.strictEqual(stages.length, 10, 'Expected exactly 10 stage sections, found ' + stages.length);

    for (let i = 0; i < stages.length; i++) {
      const header = await stages[i].$('.stage-header');
      const headerText = await header.innerText();
      assert.ok(
        !headerText.toLowerCase().includes('undefined'),
        'Stage ' + (i + 1) + ' header contains "undefined": ' + headerText
      );
      assert.ok(
        headerText.includes('★'),
        'Stage ' + (i + 1) + ' header must contain stage star total (★), got: ' + headerText
      );

      const stageCards = await stages[i].$$('.level-card');
      assert.strictEqual(
        stageCards.length,
        10,
        'Stage ' + (i + 1) + ' must have exactly 10 level cards, found ' + stageCards.length
      );
    }

    const allCards = await page.$$('.level-card');
    assert.strictEqual(allCards.length, 100, 'Expected total of 100 level cards, found ' + allCards.length);
    console.log('PASS: 100 level cards found across 10 stages (10 per stage), with zero "undefined" headers.');

    // -----------------------------------------------------------------
    // 2. Locked level cannot be opened
    // -----------------------------------------------------------------
    console.log('\n[Check 2] Verifying locked level cannot be opened...');
    const card2 = await page.$('#level-card-2');
    const class2 = await card2.getAttribute('class');
    const class2ListBefore = class2.split(/\s+/);
    assert.ok(class2ListBefore.includes('locked'), 'Level 2 should have "locked" class initially');
    assert.ok(!class2ListBefore.includes('unlocked'), 'Level 2 should not have "unlocked" class initially');

    await card2.click();

    // Verify modal did not open
    const modalAfterLockedClick = await page.$('.modal-card');
    assert.strictEqual(modalAfterLockedClick, null, 'Level intro modal must not open when clicking a locked card');

    // Verify toast notification appears
    await page.waitForSelector('.csa-toast', { timeout: 2000 });
    const toastText = await page.innerText('.csa-toast');
    assert.ok(
      toastText.includes('Complete Level 1 first'),
      'Toast should instruct to complete Level 1 first, got: ' + toastText
    );
    console.log('PASS: Clicking locked level shows prerequisite toast and does not open modal.');

    // -----------------------------------------------------------------
    // 3. Win then Next Level opens next level intro and does not auto-start
    // -----------------------------------------------------------------
    console.log('\n[Check 3] Verifying Win -> Next Level transitions to next level intro without auto-starting...');
    const card1 = await page.$('#level-card-1');
    await card1.click();

    // Intro for Level 1 appears
    await page.waitForSelector('.modal-card');
    const intro1Text = await page.innerText('.modal-card');
    assert.ok(intro1Text.includes('Level 1'), 'Level 1 intro modal did not open');
    assert.ok(intro1Text.includes('Clear level') || intro1Text.includes('finish line'), 'Level 1 intro modal must show 1 star goal');
    assert.ok(intro1Text.includes('perfect passes'), 'Level 1 intro modal must show perfect-pass ratio goals');

    // Click START
    await page.click('#btn-start-level');

    // Play level 1 via autoplay hook
    const winResult = await page.evaluate(() => window.__csa.autoplay(1));
    assert.ok(winResult.won, 'Autoplay on Level 1 should win');

    // Wait for Win screen
    await page.waitForSelector('#btn-next-level', { timeout: 5000 });
    const winModalText = await page.innerText('.modal-card');
    assert.ok(
      winModalText.includes('LEVEL 1 COMPLETE') || winModalText.includes('First Steps'),
      'Expected Level 1 Complete win modal, got: ' + winModalText
    );

    // Click "NEXT LEVEL"
    await page.click('#btn-next-level');

    // Should transition to Level 2 intro modal
    await page.waitForSelector('.modal-card', { timeout: 3000 });
    const intro2Text = await page.innerText('.modal-card');
    assert.ok(
      intro2Text.includes('Level 2'),
      'Next Level button should open Level 2 intro modal, got: ' + intro2Text
    );

    const startBtnL2 = await page.waitForSelector('#btn-start-level');
    assert.ok(await startBtnL2.isVisible(), 'START button must be visible on Level 2 intro modal');

    // Wait to confirm it does not auto-start
    await page.waitForTimeout(600);
    assert.ok(
      await page.isVisible('#btn-start-level'),
      'Level 2 must remain on intro screen and not auto-start gameplay'
    );
    console.log('PASS: Win -> Next Level opens Level 2 intro modal and does not auto-start.');

    // -----------------------------------------------------------------
    // 4. Progress survives a reload
    // -----------------------------------------------------------------
    console.log('\n[Check 4] Verifying progress survives page reload...');
    await page.reload();
    await page.waitForSelector('#btn-campaign');

    const savedCamp = await page.evaluate(() => JSON.parse(localStorage.getItem('csa_camp') || '{}'));
    assert.ok(savedCamp.unlocked >= 2, 'Expected campaign.unlocked >= 2 in localStorage, got ' + savedCamp.unlocked);
    assert.ok(savedCamp.lv && savedCamp.lv['1'], 'Expected Level 1 completion saved in localStorage');

    console.log('savedCamp in storage:', JSON.stringify(savedCamp));
    await page.click('#btn-campaign');
    await page.waitForSelector('.campaign-body');

    const card1AfterReload = await page.$('#level-card-1');
    const class1After = await card1AfterReload.getAttribute('class');
    console.log('Card 1 class after reload:', class1After);
    assert.ok(class1After.includes('completed'), 'Level 1 card should have "completed" class after reload');

    const card2AfterReload = await page.$('#level-card-2');
    const class2After = await card2AfterReload.getAttribute('class');
    console.log('Card 2 class after reload:', class2After);
    const class2List = class2After.split(/\s+/);
    assert.ok(class2List.includes('unlocked'), 'Level 2 card should have "unlocked" class after reload');
    assert.ok(!class2List.includes('locked'), 'Level 2 card should no longer have "locked" class');
    console.log('PASS: Progress successfully survived page reload.');

    // -----------------------------------------------------------------
    // 5. Phase 3 UI features: Stats and Save Backup
    // -----------------------------------------------------------------
    console.log('\n[Check 5] Verifying Phase 3 features (Stats screen & Save backup)...');
    await page.click('#btn-back-home');
    await page.waitForSelector('#btn-stats');

    // Open Stats view
    await page.click('#btn-stats');
    await page.waitForSelector('#stats-total-attempts');
    const attemptsText = await page.innerText('#stats-total-attempts');
    assert.ok(parseInt(attemptsText, 10) >= 1, 'Expected at least 1 attempt recorded in stats, got ' + attemptsText);
    await page.click('#btn-back-stats');
    await page.waitForSelector('#btn-settings');

    // Open Settings view and verify backup export
    await page.click('#btn-settings');
    await page.waitForSelector('#btn-export-backup');
    await page.click('#btn-export-backup');
    const exportedText = await page.inputValue('#backup-json-textarea');
    const parsedExport = JSON.parse(exportedText);
    assert.strictEqual(parsedExport.v, 2, 'Exported backup must have schema version v: 2');
    assert.ok(parsedExport.unlocked >= 2, 'Exported backup must have unlocked >= 2');
    console.log('PASS: Phase 3 Stats view and Save Backup export verified successfully.');

    // -----------------------------------------------------------------
    // 6. Phase 4 Accessibility & Reach
    // -----------------------------------------------------------------
    console.log('\n[Check 6] Verifying Phase 4 accessibility & reach features...');

    // 6a. Check aria-labels on buttons and level cards
    const backBtnAria = await page.getAttribute('#btn-back-settings', 'aria-label');
    assert.strictEqual(backBtnAria, 'Back to home', 'Expected Back button aria-label to be "Back to home"');

    // Return to campaign level select
    await page.click('#btn-back-settings');
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('.campaign-body');

    const card1Aria = await page.getAttribute('#level-card-1', 'aria-label');
    assert.ok(card1Aria && card1Aria.includes('completed') && card1Aria.includes('star'), 'Level 1 card aria-label must mention completed & stars, got: ' + card1Aria);

    const card2Aria = await page.getAttribute('#level-card-2', 'aria-label');
    assert.ok(card2Aria && card2Aria.includes('unlocked'), 'Level 2 card aria-label must mention unlocked, got: ' + card2Aria);

    const card3Aria = await page.getAttribute('#level-card-3', 'aria-label');
    assert.ok(card3Aria && card3Aria.includes('locked'), 'Level 3 card aria-label must mention locked, got: ' + card3Aria);

    // 6b. Level grid keyboard navigation
    await page.focus('#level-card-1');
    await page.keyboard.press('ArrowRight');
    const focusedCardAfterRight = await page.evaluate(() => document.activeElement ? document.activeElement.id : null);
    assert.strictEqual(focusedCardAfterRight, 'level-card-2', 'ArrowRight should move focus to level-card-2');

    await page.keyboard.press('ArrowDown');
    const focusedCardAfterDown = await page.evaluate(() => document.activeElement ? document.activeElement.id : null);
    assert.strictEqual(focusedCardAfterDown, 'level-card-7', 'ArrowDown should move focus down 1 row (+5)');

    await page.keyboard.press('ArrowLeft');
    const focusedCardAfterLeft = await page.evaluate(() => document.activeElement ? document.activeElement.id : null);
    assert.strictEqual(focusedCardAfterLeft, 'level-card-6', 'ArrowLeft should move focus to level-card-6');

    await page.keyboard.press('ArrowUp');
    const focusedCardAfterUp = await page.evaluate(() => document.activeElement ? document.activeElement.id : null);
    assert.strictEqual(focusedCardAfterUp, 'level-card-1', 'ArrowUp should move focus back to level-card-1');

    await page.keyboard.press('Enter');
    await page.waitForSelector('.modal-card');
    assert.ok(await page.isVisible('#btn-start-level'), 'Pressing Enter on level card should open level intro modal');
    await page.click('#btn-back-intro');
    await page.waitForSelector('.campaign-body');

    // 6c. Colorblind Safe palette option in Settings
    await page.click('#btn-back-home');
    await page.waitForSelector('#btn-settings');
    await page.click('#btn-settings');
    await page.waitForSelector('#btn-palette');

    // Cycle palette: currently neon -> click to dusk -> click to cb
    await page.click('#btn-palette'); // dusk
    await page.click('#btn-palette'); // cb
    const palText = await page.innerText('#btn-palette');
    assert.ok(palText.includes('Colorblind Safe'), 'Expected palette button to display "Colorblind Safe", got: ' + palText);
    const hasThemeCb = await page.evaluate(() => document.documentElement.classList.contains('theme-cb'));
    assert.ok(hasThemeCb, 'document.documentElement should have "theme-cb" class when Colorblind Safe palette is selected');

    // 6d. Web app manifest and service worker
    const manifestLink = await page.$('link[rel="manifest"]');
    assert.ok(manifestLink, 'Expected link[rel="manifest"] in document head');
    const manifestHref = await manifestLink.getAttribute('href');
    assert.strictEqual(manifestHref, 'manifest.json', 'Manifest href should be "manifest.json"');

    await page.click('#btn-back-settings');
    console.log('PASS: Phase 4 accessibility, keyboard navigation, colorblind palette, and PWA manifest verified.');

    // -----------------------------------------------------------------
    // 7. Zero console errors
    // -----------------------------------------------------------------
    console.log('\n[Check 7] Verifying zero console or runtime errors...');
    assert.strictEqual(
      errors.length,
      0,
      'Expected 0 browser console/page errors, but found ' + errors.length + ':\n' + errors.join('\n')
    );
    console.log('PASS: Zero console or runtime errors during browser session.');

    console.log('\n========================================');
    console.log('ALL PLAYWRIGHT SMOKE CHECKS PASSED (7/7)!');
    console.log('========================================');
  } finally {
    await browser.close();
  }
})();
