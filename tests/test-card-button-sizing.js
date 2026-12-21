const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== VERIFYING UNIFORM ACTION BUTTON SIZING ACROSS ALL 4 CARDS ===');
  const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  const viewports = [
    { w: 320, h: 568, name: '320x568 (Narrow Phone)' },
    { w: 360, h: 640, name: '360x640 (Standard Phone)' },
    { w: 1280, h: 800, name: '1280x800 (Desktop)' }
  ];

  async function inspectCardButtons(page, label, expectedIds, vp) {
    await page.mouse.move(0, 0); // Clear any hover state from prior clicks
    await page.waitForTimeout(260); // Wait for ovIn 0.2s scale entrance animation to settle
    const metrics = await page.evaluate((ids) => {
      const card = document.querySelector('.modal-card');
      const group = document.querySelector('.modal-card .card-btn-group');
      const cardRect = card.getBoundingClientRect();
      const cardStyle = getComputedStyle(card);
      const contentWidth = cardRect.width - parseFloat(cardStyle.paddingLeft) - parseFloat(cardStyle.paddingRight) - parseFloat(cardStyle.borderLeftWidth) - parseFloat(cardStyle.borderRightWidth);
      const groupRect = group.getBoundingClientRect();
      const prevEl = group.previousElementSibling;
      const topGap = prevEl ? (groupRect.top - prevEl.getBoundingClientRect().bottom) : null;

      const btns = ids.map(id => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          id,
          text: el.textContent,
          width: Math.round(r.width * 100) / 100,
          height: Math.round(r.height * 100) / 100,
          top: Math.round(r.top * 100) / 100,
          bottom: Math.round(r.bottom * 100) / 100,
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
          letterSpacing: cs.letterSpacing,
          borderRadius: cs.borderRadius,
          paddingLeft: cs.paddingLeft,
          paddingRight: cs.paddingRight,
          backgroundColor: cs.backgroundColor,
          color: cs.color,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          hasMainClass: el.classList.contains('main')
        };
      });
      return {
        cardScrollW: card.scrollWidth,
        cardClientW: card.clientWidth,
        cardLeft: cardRect.left,
        cardRight: cardRect.right,
        contentWidth: Math.round(contentWidth * 100) / 100,
        topGap: topGap !== null ? Math.round(topGap * 100) / 100 : null,
        btns
      };
    }, expectedIds);

    assert(metrics.cardLeft >= -0.5 && metrics.cardRight <= vp.w + 0.5, `${label} @ ${vp.name}: card fits horizontally (${metrics.cardLeft}..${metrics.cardRight})`);
    assert(metrics.cardScrollW <= metrics.cardClientW + 1, `${label} @ ${vp.name}: no card horizontal overflow (${metrics.cardScrollW} <= ${metrics.cardClientW})`);

    const primary = metrics.btns[0];
    assert.strictEqual(primary.hasMainClass, true, `${label} @ ${vp.name}: first button must be primary`);
    assert(Math.abs(primary.width - metrics.contentWidth) <= 1.5, `${label} @ ${vp.name}: primary width (${primary.width}) matches card content width (${metrics.contentWidth})`);
    assert(primary.height >= 48, `${label} @ ${vp.name}: primary height >= 48px (${primary.height})`);

    const gaps = [];
    for (let i = 0; i < metrics.btns.length; i++) {
      const b = metrics.btns[i];
      assert(b.scrollWidth <= b.clientWidth + 1, `${label} @ ${vp.name}: "${b.text}" fits on single line without overflow (${b.scrollWidth} <= ${b.clientWidth})`);
      assert(Math.abs(b.width - primary.width) <= 0.5, `${label} @ ${vp.name}: "${b.text}" width (${b.width}) === primary (${primary.width})`);
      assert(Math.abs(b.height - primary.height) <= 0.5, `${label} @ ${vp.name}: "${b.text}" height (${b.height}) === primary (${primary.height})`);
      assert.strictEqual(b.fontSize, primary.fontSize, `${label} @ ${vp.name}: "${b.text}" fontSize === primary`);
      assert.strictEqual(b.fontWeight, primary.fontWeight, `${label} @ ${vp.name}: "${b.text}" fontWeight === primary`);
      assert.strictEqual(b.letterSpacing, primary.letterSpacing, `${label} @ ${vp.name}: "${b.text}" letterSpacing === primary`);
      assert.strictEqual(b.borderRadius, primary.borderRadius, `${label} @ ${vp.name}: "${b.text}" borderRadius === primary`);
      assert.strictEqual(b.paddingLeft, primary.paddingLeft, `${label} @ ${vp.name}: "${b.text}" paddingLeft === primary`);
      assert.strictEqual(b.paddingRight, primary.paddingRight, `${label} @ ${vp.name}: "${b.text}" paddingRight === primary`);
      if (i > 0) {
        assert.strictEqual(b.hasMainClass, false, `${label} @ ${vp.name}: "${b.text}" keeps secondary styling`);
        assert.notStrictEqual(b.backgroundColor, primary.backgroundColor, `${label} @ ${vp.name}: "${b.text}" keeps distinct secondary background`);
        const g = Math.round((b.top - metrics.btns[i - 1].bottom) * 100) / 100;
        gaps.push(g);
      }
    }

    for (let i = 1; i < gaps.length; i++) {
      assert(Math.abs(gaps[i] - gaps[0]) <= 0.5, `${label} @ ${vp.name}: consistent vertical gaps (${JSON.stringify(gaps)})`);
    }

    return { label, topGap: metrics.topGap, gap: gaps[0], height: primary.height, width: primary.width, fontSize: primary.fontSize };
  }

  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto(fileUrl + '?test=1');
    await page.waitForSelector('#btn-campaign');
    await page.evaluate(() => window.__csa.unlockAll());

    // 1. Level Intro Card
    await page.click('#btn-campaign');
    await page.waitForSelector('#level-card-1');
    await page.click('#level-card-1');
    await page.waitForSelector('#btn-start-level');
    const lintroStats = await inspectCardButtons(page, 'Level Intro', ['btn-start-level', 'btn-back-intro'], vp);
    assert.strictEqual(await page.locator('#lintro-stars-guide').count(), 0, 'Level Intro must not show star requirements box');
    const lintroRhythm = await page.evaluate(() => {
      const ov = document.querySelector('.ov');
      const card = document.querySelector('.lintro-card');
      const children = Array.from(card.children).map(el => el.getBoundingClientRect());
      return {
        fitsNoScroll: card.scrollHeight <= ov.clientHeight + 1,
        g1: Math.round((children[1].top - children[0].bottom) * 100) / 100,
        g2: Math.round((children[2].top - children[1].bottom) * 100) / 100
      };
    });
    assert.strictEqual(lintroRhythm.fitsNoScroll, true, `Level Intro @ ${vp.name}: fits without vertical scrolling`);
    assert(Math.abs(lintroRhythm.g1 - lintroRhythm.g2) <= 0.5, `Level Intro @ ${vp.name}: equal section spacing (${lintroRhythm.g1} vs ${lintroRhythm.g2})`);

    // Verify Back works -> Levels -> Start Level 1
    await page.click('#btn-back-intro');
    await page.waitForSelector('#level-card-1');
    await page.click('#level-card-1');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-start-level');
    await page.waitForSelector('#btn-pause');

    // 2. Level Failed Card
    await page.evaluate(() => {
      const csa = window.__csa;
      const st = csa.getState();
      const o = st.obs[0];
      st.started = true; st.inv = 0; st.shields = 0; st.ball.isGrounded = false;
      for (let dy = -(o.ext || 100); dy <= (o.ext || 100); dy += 2) {
        st.ball.y = o.y + dy;
        for (let col = 0; col < 4; col++) { st.ball.col = col; if (csa.hit(o)) break; }
        if (csa.hit(o)) break;
      }
      st.ball.vy = 0; if (st.ign) st.ign.clear(); st.cam = st.ball.y - 300;
      for (let i = 0; i < 80 && !st.over; i++) csa.step(1, 1 / 60);
    });
    await page.waitForSelector('#btn-restart');
    const lfailStats = await inspectCardButtons(page, 'Level Failed', ['btn-restart', 'btn-level-select', 'btn-home'], vp);

    // 3. Level Complete Card
    await page.click('#btn-restart');
    await page.waitForSelector('#btn-pause');
    await page.evaluate(() => {
      const csa = window.__csa;
      const st = csa.getState();
      st.started = true; st.ball.y = st.level.finishY - 5; st.cam = st.ball.y - 300;
      csa.step(2, 1 / 60);
    });
    await page.waitForSelector('#btn-next-level');
    const winStats = await inspectCardButtons(page, 'Level Complete', ['btn-next-level', 'btn-replay', 'btn-level-select'], vp);
    assert.strictEqual(await page.locator('#rewards-summary').count(), 0, 'Level Complete must not show rewards summary');
    assert.strictEqual(await page.locator('#over-best-streak').count(), 0, 'Level Complete must not show best streak row');
    assert.strictEqual(await page.locator('#win-record-line').count(), 0, 'Personal record line collapses completely when not applicable');
    const winRhythm = await page.evaluate(() => {
      const ov = document.querySelector('.ov');
      const card = document.querySelector('.win-card');
      const children = Array.from(card.children).map(el => el.getBoundingClientRect());
      return {
        fitsNoScroll: card.scrollHeight <= ov.clientHeight + 1,
        g1: Math.round((children[1].top - children[0].bottom) * 100) / 100,
        g2: Math.round((children[2].top - children[1].bottom) * 100) / 100,
        g3: Math.round((children[3].top - children[2].bottom) * 100) / 100,
        starSize: parseFloat(getComputedStyle(document.querySelector('.win-card .win-star')).fontSize)
      };
    });
    assert.strictEqual(winRhythm.fitsNoScroll, true, `Level Complete @ ${vp.name}: fits without vertical scrolling`);
    assert(winRhythm.starSize >= 36, `Level Complete @ ${vp.name}: stars larger visual focus (${winRhythm.starSize}px >= 36px)`);
    assert(Math.abs(winRhythm.g1 - winRhythm.g2) <= 0.5 && Math.abs(winRhythm.g2 - winRhythm.g3) <= 0.5,
      `Level Complete @ ${vp.name}: even section spacing (${winRhythm.g1}, ${winRhythm.g2}, ${winRhythm.g3})`);

    // Verify Next Level button works cleanly
    await page.click('#btn-next-level');
    await page.waitForSelector('#btn-start-level');
    await page.click('#btn-back-intro');
    await page.waitForSelector('#level-card-10');

    // 4. Stage Complete Card (first clear of Level 10)
    await page.evaluate(() => {
      const camp = window.__csa.getCampaign();
      delete camp.lv[10];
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
    await page.evaluate(() => {
      const csa = window.__csa;
      const st = csa.getState();
      st.started = true; st.ball.y = st.level.finishY - 5; st.cam = st.ball.y - 300;
      csa.step(2, 1 / 60);
    });
    await page.waitForSelector('#btn-next-stage');
    const stagedoneStats = await inspectCardButtons(page, 'Stage Complete', ['btn-next-stage', 'btn-level-select'], vp);

    // Cross-card consistency checks on this viewport
    const all4 = [lintroStats, lfailStats, winStats, stagedoneStats];
    for (const s of all4) {
      assert(Math.abs(s.gap - all4[0].gap) <= 0.5, `${vp.name}: vertical button gap equal across all 4 cards (${JSON.stringify(all4.map(x => ({ l: x.label, g: x.gap })))})`);
      assert(Math.abs(s.height - all4[0].height) <= 0.5, `${vp.name}: button heights match across cards`);
    }
    assert(Math.abs(lintroStats.topGap - winStats.topGap) <= 0.5, `${vp.name}: Level Intro & Level Complete share identical section rhythm`);
    assert(Math.abs(lfailStats.topGap - stagedoneStats.topGap) <= 0.5, `${vp.name}: Level Failed & Stage Complete preserve matching top spacing`);

    assert.strictEqual(errors.length, 0, `${vp.name}: 0 console errors, got ${JSON.stringify(errors)}`);
    console.log(`PASS [${vp.name}]: All 4 cards uniform — w=${winStats.width}px, h=${winStats.height}px, font=${winStats.fontSize}, gap=${winStats.gap}px, topGap=${winStats.topGap}px.`);
    await page.close();
  }

  await browser.close();
  console.log('\n========================================');
  console.log('ALL CARD BUTTON SIZING TESTS PASSED 100%!');
  console.log('========================================\n');
})();
