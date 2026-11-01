const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== VERIFYING CAMPAIGN MOBILE SCROLLING ===\n');
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });

  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });

    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-campaign');

    // Click on campaign
    await page.click('#btn-campaign');
    await page.waitForSelector('.campaign-body');

    // 1. Verify campaign-ov overlays the stage cleanly
    const campaignOv = await page.$('.campaign-ov');
    assert.ok(campaignOv, '.campaign-ov must exist');

    // 2. Verify scroll container dimensions
    const scrollMetrics = await page.evaluate(() => {
      const el = document.getElementById('campaign-scroll-body');
      return {
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        scrollTop: el.scrollTop,
        touchAction: window.getComputedStyle(el).touchAction,
        overflowY: window.getComputedStyle(el).overflowY
      };
    });

    console.log('Scroll metrics:', scrollMetrics);
    assert.ok(scrollMetrics.scrollHeight > scrollMetrics.clientHeight,
      `scrollHeight (${scrollMetrics.scrollHeight}) must be greater than clientHeight (${scrollMetrics.clientHeight})`);
    assert.strictEqual(scrollMetrics.overflowY, 'auto', 'overflowY must be auto');
    assert.ok(scrollMetrics.touchAction.includes('pan-y'), 'touchAction must include pan-y');

    // 3. Level 100 should initially be below the fold (not visible in the viewport)
    const card100InitialBox = await (await page.$('#level-card-100')).boundingBox();
    console.log('Level 100 initial Y position:', card100InitialBox ? card100InitialBox.y : 'null');
    assert.ok(card100InitialBox.y > 800, 'Level 100 must initially be below viewport fold');

    // 4. Scroll down to the bottom
    await page.evaluate(() => {
      const el = document.getElementById('campaign-scroll-body');
      el.scrollTo({ top: el.scrollHeight, behavior: 'instant' });
    });

    await page.waitForTimeout(100);

    const scrolledMetrics = await page.evaluate(() => {
      const el = document.getElementById('campaign-scroll-body');
      return {
        scrollTop: el.scrollTop,
        maxScroll: el.scrollHeight - el.clientHeight
      };
    });
    console.log('Scrolled metrics:', scrolledMetrics);
    assert.ok(scrolledMetrics.scrollTop > 500, 'scrollTop must have scrolled down');

    // 5. Level 100 is now visible in the viewport!
    const card100ScrolledBox = await (await page.$('#level-card-100')).boundingBox();
    console.log('Level 100 scrolled Y position:', card100ScrolledBox ? card100ScrolledBox.y : 'null');
    assert.ok(card100ScrolledBox.y >= 0 && card100ScrolledBox.y <= 844,
      `Level 100 must now be visible in the viewport (got y=${card100ScrolledBox.y})`);

    // 6. Test scroll down via mouse wheel / scroll gesture
    await page.evaluate(() => {
      const el = document.getElementById('campaign-scroll-body');
      el.scrollTop = 0; // reset to top
    });

    const bodyEl = await page.$('.campaign-body');
    await bodyEl.hover();
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(150);

    const wheelScrollTop = await page.evaluate(() => document.getElementById('campaign-scroll-body').scrollTop);
    console.log('After wheel scroll scrollTop:', wheelScrollTop);
    assert.ok(wheelScrollTop > 0, 'Wheel scroll must increase scrollTop');

    // 7. Test smooth auto-scroll to unplayed level (e.g. Level 60)
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      camp.unlocked = 60;
      camp.lv = {};
      for (let i = 1; i < 60; i++) camp.lv[i] = { best: 100, stars: 2 };
      localStorage.setItem('csa_camp', JSON.stringify(camp));
    });
    await page.reload();
    await page.waitForSelector('#btn-campaign');
    await page.click('#btn-campaign');
    await page.waitForSelector('.campaign-body');

    // Wait for the 70ms auto-scroll effect
    await page.waitForTimeout(300);

    const card60Box = await (await page.$('#level-card-60')).boundingBox();
    console.log('Level 60 auto-scrolled Y position:', card60Box ? card60Box.y : 'null');
    assert.ok(card60Box.y >= 50 && card60Box.y <= 750,
      `Level 60 should be centered in view via auto-scroll (got y=${card60Box.y})`);

    assert.strictEqual(errors.length, 0, 'Zero errors expected');
    console.log('\nALL CAMPAIGN MOBILE SCROLLING CHECKS PASSED!');
  } finally {
    await browser.close();
  }
})();
