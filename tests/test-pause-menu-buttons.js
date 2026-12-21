const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== PLAYWRIGHT PAUSE MENU BUTTON TYPOGRAPHY VERIFICATION ===');
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files']
  });
  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');

  const viewports = [
    { name: '320x568', w: 320, h: 568 },
    { name: '360x640', w: 360, h: 640 },
    { name: '390x844', w: 390, h: 844 },
    { name: '768x1024', w: 768, h: 1024 },
    { name: '1280x800', w: 1280, h: 800 }
  ];

  try {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

      await page.goto(fileUrl + '?test=1');
      await page.waitForSelector('#btn-campaign');

      // Start Level 1 and open Pause Menu
      await page.evaluate(() => window.__csa.startLevel(1));
      await page.waitForSelector('#btn-pause');
      await page.click('#btn-pause');
      await page.waitForSelector('.pause-modal #btn-resume');

      const inspectPauseButtons = async (soundLabel) => {
        const info = await page.evaluate(() => {
          const modal = document.querySelector('.pause-modal');
          const btns = Array.from(modal.querySelectorAll('.btn'));
          return btns.map(b => {
            const cs = getComputedStyle(b);
            const r = b.getBoundingClientRect();
            return {
              id: b.id || '',
              text: b.textContent,
              isMain: b.classList.contains('main'),
              fontSize: cs.fontSize,
              fontWeight: cs.fontWeight,
              letterSpacing: cs.letterSpacing,
              lineHeight: cs.lineHeight,
              textTransform: cs.textTransform,
              whiteSpace: cs.whiteSpace,
              bg: cs.backgroundColor,
              color: cs.color,
              borderW: parseFloat(cs.borderTopWidth),
              width: r.width,
              height: r.height,
              scrollW: b.scrollWidth,
              clientW: b.clientWidth
            };
          });
        });

        assert.strictEqual(info.length, 5, `${vp.name} [${soundLabel}]: expected 5 pause buttons`);
        assert.deepStrictEqual(
          info.map(b => b.text),
          ['Resume', 'Quick Restart', 'Level Select', soundLabel, 'Home'],
          `${vp.name}: unexpected pause button labels`
        );

        const ref = info[0];
        assert.strictEqual(ref.isMain, true, 'Resume must keep .main class');
        assert.notStrictEqual(ref.bg, info[1].bg, 'Resume keeps cyan fill distinct from dark secondary buttons');
        assert.notStrictEqual(ref.color, info[1].color, 'Resume keeps dark text distinct from light secondary text');

        for (const b of info) {
          assert.strictEqual(b.fontSize, ref.fontSize, `${vp.name} [${soundLabel}] "${b.text}" fontSize ${b.fontSize} !== ${ref.fontSize}`);
          assert.strictEqual(b.fontWeight, ref.fontWeight, `${vp.name} [${soundLabel}] "${b.text}" fontWeight ${b.fontWeight} !== ${ref.fontWeight}`);
          assert.strictEqual(b.letterSpacing, ref.letterSpacing, `${vp.name} [${soundLabel}] "${b.text}" letterSpacing ${b.letterSpacing} !== ${ref.letterSpacing}`);
          assert.strictEqual(b.lineHeight, ref.lineHeight, `${vp.name} [${soundLabel}] "${b.text}" lineHeight ${b.lineHeight} !== ${ref.lineHeight}`);
          assert.strictEqual(b.textTransform, ref.textTransform, `${vp.name} [${soundLabel}] "${b.text}" textTransform ${b.textTransform} !== ${ref.textTransform}`);
          assert.strictEqual(b.whiteSpace, 'nowrap', `${vp.name} [${soundLabel}] "${b.text}" whiteSpace must be nowrap`);
          assert(Math.abs(b.height - ref.height) <= 0.5 && b.height >= 44, `${vp.name} [${soundLabel}] "${b.text}" height ${b.height} !== ${ref.height}`);
          assert(Math.abs(b.width - ref.width) <= 0.5, `${vp.name} [${soundLabel}] "${b.text}" width ${b.width} !== ${ref.width}`);
          assert(b.scrollW <= b.clientW + 0.5, `${vp.name} [${soundLabel}] "${b.text}" clipped: ${b.scrollW} > ${b.clientW}`);
        }

        console.log(`${vp.name} [${soundLabel}]: all 5 buttons font=${ref.fontSize} weight=${ref.fontWeight} letterSpacing=${ref.letterSpacing} lineHeight=${ref.lineHeight} width=${ref.width.toFixed(1)} height=${ref.height.toFixed(1)}`);
        return info;
      };

      const onInfo = await inspectPauseButtons('Sound On');
      // Toggle Sound On -> Sound Off and re-check
      await page.locator('.pause-modal .btn', { hasText: 'Sound On' }).click();
      const offInfo = await inspectPauseButtons('Sound Off');
      assert.strictEqual(offInfo[0].fontSize, onInfo[0].fontSize, 'Sound On/Off must preserve exact same font size');
      // Restore Sound On
      await page.locator('.pause-modal .btn', { hasText: 'Sound Off' }).click();

      // Verify button actions work
      await page.click('#btn-resume');
      await page.waitForSelector('#btn-pause');
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-restart-pause');
      await page.click('#btn-restart-pause');
      await page.waitForSelector('#btn-pause');
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-level-select-pause');
      await page.click('#btn-level-select-pause');
      await page.waitForSelector('#level-card-1');

      assert.strictEqual(errors.length, 0, `${vp.name} errors: ${errors.join('; ')}`);
      await page.close();
    }

    console.log('PASS: Pause menu button typography verified across all 5 viewports.');
  } finally {
    await browser.close();
  }
})();
