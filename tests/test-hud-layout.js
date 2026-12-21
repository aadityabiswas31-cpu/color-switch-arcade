const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  console.log('=== PLAYWRIGHT HUD LAYOUT & CHECKPOINT REMOVAL VERIFICATION ===');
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
    { name: '844x390', w: 844, h: 390 },
    { name: '1280x800', w: 1280, h: 800 },
    { name: '1440x900', w: 1440, h: 900 }
  ];

  try {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

      await page.goto(fileUrl + '?test=1');
      await page.waitForSelector('#btn-campaign');

      // Unlock all 100 levels in campaign store for testing Level 1, 10, 100
      await page.evaluate(() => {
        const raw = localStorage.getItem('csa_camp');
        const camp = raw ? JSON.parse(raw) : { v: 2, unlocked: 100, lv: {}, stats: { totalAttempts: 0, totalDeaths: 0 } };
        camp.unlocked = 100;
        localStorage.setItem('csa_camp', JSON.stringify(camp));
      });
      await page.reload();
      await page.waitForSelector('#btn-campaign');

      const inspectHud = async (label, expectLives) => {
        const m = await page.evaluate(() => {
          const bar = document.getElementById('game-dashboard');
          const left = bar.querySelector('.hud-left');
          const score = document.getElementById('hud-score');
          const height = document.getElementById('hud-height');
          const lives = document.getElementById('hud-lives');
          const pause = document.getElementById('btn-pause');
          const cp = document.getElementById('hud-checkpoint');

          const rect = el => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
          };
          const checkText = el => {
            const spans = Array.from(el.querySelectorAll('span'));
            return spans.map(sp => {
              const cs = getComputedStyle(sp);
              return {
                cls: sp.className,
                text: sp.textContent,
                scrollW: sp.scrollWidth,
                clientW: sp.clientWidth,
                truncated: sp.scrollWidth > sp.clientWidth + 0.5,
                ellipsis: cs.textOverflow
              };
            });
          };

          const barCs = getComputedStyle(bar);
          const pauseCs = pause ? getComputedStyle(pause) : null;
          const prog = document.getElementById('hud-level-progress');

          return {
            barText: bar.textContent,
            barDisplay: barCs.display,
            hasCpEl: !!cp || !!bar.querySelector('.checkpoint-dash'),
            hasControlsWrapper: !!document.getElementById('hud-controls') || !!bar.querySelector('.hud-controls'),
            hasMuteEl: !!document.getElementById('btn-mute'),
            hasDividerEl: !!bar.querySelector('.hud-control-divider'),
            barScrollW: bar.scrollWidth,
            barClientW: bar.clientWidth,
            padLeft: parseFloat(barCs.paddingLeft),
            padRight: parseFloat(barCs.paddingRight),
            progTop: prog ? prog.getBoundingClientRect().top : null,
            pauseBorderW: pauseCs ? parseFloat(pauseCs.borderTopWidth) : 0,
            pauseRadius: pauseCs ? parseFloat(pauseCs.borderTopLeftRadius) : 0,
            pauseBarsCount: pause ? pause.querySelectorAll('.pause-bar').length : 0,
            pauseCount: document.querySelectorAll('#btn-pause').length,
            bar: rect(bar),
            left: rect(left),
            score: rect(score),
            height: rect(height),
            lives: rect(lives),
            pause: rect(pause),
            scoreTexts: checkText(score),
            heightTexts: checkText(height)
          };
        });

        assert.strictEqual(m.hasCpEl, false, `${vp.name} [${label}]: checkpoint counter element must not exist`);
        assert(!m.barText.includes('⚑'), `${vp.name} [${label}]: flag icon must not appear in HUD`);
        assert.strictEqual(m.hasControlsWrapper, false, `${vp.name} [${label}]: #hud-controls wrapper must be removed`);
        assert.strictEqual(m.hasMuteEl, false, `${vp.name} [${label}]: #btn-mute must be removed from HUD`);
        assert.strictEqual(m.hasDividerEl, false, `${vp.name} [${label}]: .hud-control-divider must be removed from HUD`);
        assert(m.barScrollW <= m.barClientW + 0.5, `${vp.name} [${label}]: HUD overflow scrollW=${m.barScrollW} > clientW=${m.barClientW}`);

        // Standalone square pause button assertions
        assert.strictEqual(m.pauseCount, 1, `${vp.name} [${label}]: exactly 1 #btn-pause`);
        assert.strictEqual(m.pauseBarsCount, 2, `${vp.name} [${label}]: #btn-pause keeps 2 pause bars`);
        assert(m.pauseBorderW > 0, `${vp.name} [${label}]: #btn-pause keeps outer border`);
        assert(m.pauseRadius > 0, `${vp.name} [${label}]: #btn-pause keeps rounded corners`);
        assert(m.pause.w >= 44 && m.pause.h >= 44, `${vp.name} [${label}]: #btn-pause target >= 44x44 (${m.pause.w}x${m.pause.h})`);
        assert(Math.abs(m.pause.w - m.pause.h) <= 1, `${vp.name} [${label}]: #btn-pause is square (${m.pause.w}x${m.pause.h})`);

        // Outer padding symmetry (left === right, top === visual bottom)
        const edgeLeft = m.score.x - m.bar.x;
        const edgeRight = m.bar.r - m.pause.r;
        assert(Math.abs(edgeLeft - edgeRight) <= 1.5, `${vp.name} [${label}]: left/right edge padding mismatch (${edgeLeft.toFixed(1)} vs ${edgeRight.toFixed(1)})`);
        const padTop = m.score.y - m.bar.y;
        const padBottom = (m.progTop !== null ? m.progTop : (m.bar.b - 1)) - m.score.b;
        assert(Math.abs(padTop - padBottom) <= 1.5, `${vp.name} [${label}]: top/bottom vertical padding mismatch (${padTop.toFixed(1)} vs ${padBottom.toFixed(1)})`);

        const leftGap = m.height.x - m.score.r;

        // Equal Score & Level tile widths
        assert(Math.abs(m.score.w - m.height.w) <= 1, `${vp.name} [${label}]: score width ${m.score.w} !== level width ${m.height.w}`);

        // Same height & vertical center alignment
        assert(Math.abs(m.score.h - m.pause.h) <= 1, `${vp.name} [${label}]: score height ${m.score.h} !== pause height ${m.pause.h}`);
        assert(Math.abs(m.height.h - m.pause.h) <= 1, `${vp.name} [${label}]: height tile height ${m.height.h} !== pause height ${m.pause.h}`);
        assert(Math.abs(m.score.cy - m.pause.cy) <= 1, `${vp.name} [${label}]: score cy ${m.score.cy} !== pause cy ${m.pause.cy}`);
        assert(Math.abs(m.height.cy - m.pause.cy) <= 1, `${vp.name} [${label}]: height cy ${m.height.cy} !== pause cy ${m.pause.cy}`);

        const isGrid = m.barClientW >= 406;
        if (isGrid) {
          assert.strictEqual(m.barDisplay, 'grid', `${vp.name} [${label}]: expected 3-zone grid at width ${m.barClientW}`);
        } else {
          assert.strictEqual(m.barDisplay, 'flex', `${vp.name} [${label}]: expected flex fallback at narrow width ${m.barClientW}`);
        }

        if (expectLives) {
          assert(m.lives, `${vp.name} [${label}]: lives pill must be visible`);
          assert(Math.abs(m.lives.h - m.pause.h) <= 1, `${vp.name} [${label}]: lives height ${m.lives.h} !== pause height ${m.pause.h}`);
          assert(Math.abs(m.lives.cy - m.pause.cy) <= 1, `${vp.name} [${label}]: lives cy ${m.lives.cy} !== pause cy ${m.pause.cy}`);
          const gapBeforeLives = m.lives.x - m.left.r;
          const gapAfterLives = m.pause.x - m.lives.r;
          assert(gapBeforeLives >= leftGap - 1 && gapAfterLives >= leftGap - 1,
            `${vp.name} [${label}]: lives pill overlaps or crowds (${gapBeforeLives.toFixed(1)}, ${gapAfterLives.toFixed(1)}, leftGap=${leftGap.toFixed(1)})`);
          if (isGrid) {
            const barCx = m.bar.x + m.bar.w / 2;
            assert(Math.abs(m.lives.cx - barCx) <= 1.5,
              `${vp.name} [${label}]: lives pill not centered relative to bar (${m.lives.cx.toFixed(1)} vs ${barCx.toFixed(1)})`);
          } else {
            assert(Math.abs(gapBeforeLives - leftGap) <= 1.5 && Math.abs(gapAfterLives - leftGap) <= 1.5,
              `${vp.name} [${label}]: narrow flex gaps unequal (score-lv=${leftGap.toFixed(1)}, lv-lives=${gapBeforeLives.toFixed(1)}, lives-pause=${gapAfterLives.toFixed(1)})`);
          }
        } else {
          assert.strictEqual(m.lives, null, `${vp.name} [${label}]: lives pill must be hidden in Endless`);
          assert(m.pause.x - m.left.r >= leftGap - 1, `${vp.name} [${label}]: endless left/pause collide`);
        }

        const truncs = [...m.scoreTexts, ...m.heightTexts].filter(t => t.truncated);
        console.log(
          `${vp.name} [${label}] (${m.barDisplay}): score=${m.score.w.toFixed(1)}x${m.score.h.toFixed(1)} height=${m.height.w.toFixed(1)}x${m.height.h.toFixed(1)} ` +
          `lives=${m.lives ? m.lives.w.toFixed(1) : 'none'} pause=${m.pause.w.toFixed(1)}x${m.pause.h.toFixed(1)} ` +
          `gap=${leftGap.toFixed(1)} edge=${edgeLeft.toFixed(1)} padY=${padTop.toFixed(1)}/${padBottom.toFixed(1)} truncs=${truncs.length ? truncs.map(t => `${t.text}(${t.scrollW}/${t.clientW})`).join(',') : 'NONE'}`
        );
        return { m, truncs };
      };

      // Endless Mode check
      await page.click('#btn-play');
      await page.waitForSelector('#hud-score');
      const endlessRes = await inspectHud('Endless', false);
      if (vp.h > 480) {
        assert.strictEqual(endlessRes.truncs.length, 0, `${vp.name} Endless had truncated HUD text`);
      }

      // Test pause button action & sound setting preserved inside pause menu
      await page.click('#btn-pause');
      await page.waitForSelector('#btn-home-pause');
      const soundBtn = page.locator('.modal-card button', { hasText: /Sound (On|Off)/ });
      assert.strictEqual(await soundBtn.count(), 1, `${vp.name}: Pause menu still has Sound On/Off toggle`);
      await soundBtn.click();
      assert(await page.locator('.modal-card button', { hasText: 'Sound Off' }).count() === 1, `${vp.name}: Pause Sound toggle works`);
      await soundBtn.click(); // restore Sound On
      await page.click('#btn-home-pause');
      await page.waitForSelector('#btn-campaign');

      // Campaign Levels 1, 2 (COLOR GATE), 10, 100
      for (const lvId of [1, 2, 10, 100]) {
        await page.evaluate((id) => { window.__csa.startLevel(id); }, lvId);
        await page.waitForSelector('#hud-lives');
        const lvRes = await inspectHud(`Level ${lvId}`, true);
        if (vp.h > 480) {
          // Score badge/val & Level badge/val must NEVER truncate anywhere
          const criticalTruncs = [...lvRes.m.scoreTexts, ...lvRes.m.heightTexts.slice(0, 2)].filter(t => t.truncated);
          assert.strictEqual(criticalTruncs.length, 0, `${vp.name} Level ${lvId} critical text truncated: ${JSON.stringify(criticalTruncs)}`);
          if (lvId <= 2) {
            assert.strictEqual(lvRes.truncs.length, 0, `${vp.name} Level ${lvId} had truncated HUD text: ${JSON.stringify(lvRes.truncs)}`);
          }
        }
      }

      // Checkpoint reach, death, resume countdown, and lives decrement check on 360x640
      if (vp.w === 360) {
        await page.evaluate(() => {
          const csa = window.__csa;
          csa.startLevel(10);
          let st = csa.getState();
          const cp = st.checkpoints[0];
          st.started = true;
          st.score = 150;
          st.obstaclesCleared = cp.gapIndex;
          st.ball.y = cp.y + 10;
          st.ball.vy = -300;
          st.ball.isGrounded = false;
          st.cam = cp.y - 300;
          csa.step(4, 1 / 60);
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
        await page.waitForSelector('#btn-cp-resume');
        await page.click('#btn-cp-resume');
        await page.waitForSelector('#hud-lives');
        const livesText = await page.textContent('#hud-lives');
        assert(livesText.includes('4/5'), `Expected lives 4/5 after checkpoint resume, got ${livesText}`);
        const savedScore = await page.evaluate(() => window.__csa.getState().score);
        assert.strictEqual(savedScore, 150, `Score preserved after checkpoint resume (got ${savedScore})`);
        // Pause & resume during checkpoint countdown using HUD pause button and Escape shortcut
        await page.click('#btn-pause');
        await page.waitForSelector('#btn-resume');
        await page.click('#btn-resume');
        await page.waitForSelector('#btn-pause');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#btn-resume');
        await page.keyboard.press('Escape');
      }

      assert.strictEqual(errors.length, 0, `${vp.name} console/page errors: ${errors.join('; ')}`);
      await page.close();
    }

    console.log('PASS: HUD layout verified across all 7 viewports and modes with zero errors.');
  } finally {
    await browser.close();
  }
})();
