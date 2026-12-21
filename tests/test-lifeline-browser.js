const { chromium } = require('playwright');
const path = require('path');

async function runBrowserLifelineTest() {
  console.log('=== RUNNING BROWSER LIFELINE & SELF-TEST VERIFICATION ===');
  const browser = await chromium.launch({ headless: true });

  const viewports = [
    { width: 360, height: 640, name: 'mobile-small' },
    { width: 390, height: 844, name: 'mobile-standard' },
    { width: 1280, height: 720, name: 'desktop' }
  ];

  let allPassed = true;

  for (const vp of viewports) {
    console.log(`\nTesting viewport: ${vp.name} (${vp.width}x${vp.height})...`);
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2
    });

    const filePath = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
    await page.goto(filePath + '?test=1&lifelineDebug=1', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // 1. Check window.__lifelineSelfTest
    const selfTestResult = await page.evaluate(() => {
      if (typeof window.__lifelineSelfTest !== 'function') {
        return { error: '__lifelineSelfTest is not defined' };
      }
      return window.__lifelineSelfTest();
    });

    if (selfTestResult.error || !selfTestResult.pass) {
      console.error(`[FAIL] ${vp.name} self-test failed:`, selfTestResult);
      allPassed = false;
    } else {
      console.log(`[PASS] ${vp.name} window.__lifelineSelfTest(): ${selfTestResult.totalTests} tests passed, 0 failed`);
    }

    // 2. Start endless game to check HUD
    await page.click('#btn-play');
    await page.waitForTimeout(500);

    // 3. Inspect #hud-lifeline
    const lifelineHudInfo = await page.evaluate(() => {
      const el = document.getElementById('hud-lifeline');
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const scoreRect = document.getElementById('hud-score')?.getBoundingClientRect();
      const heightRect = document.getElementById('hud-height')?.getBoundingClientRect();
      const muteRect = document.getElementById('btn-mute')?.getBoundingClientRect();
      const pauseRect = document.getElementById('btn-pause')?.getBoundingClientRect();
      return {
        exists: true,
        text: el.innerText.trim(),
        rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
        overlapMute: muteRect ? (rect.right > muteRect.left) : false,
        overlapHeight: heightRect ? (rect.left < heightRect.right) : false
      };
    });

    if (!lifelineHudInfo) {
      console.error(`[FAIL] ${vp.name}: #hud-lifeline element not found in DOM`);
      allPassed = false;
    } else {
      console.log(`[PASS] ${vp.name}: #hud-lifeline found (Heart text: "${lifelineHudInfo.text}", width: ${lifelineHudInfo.rect.w}px)`);
    }

    // Take screenshot
    const screenshotPath = path.resolve(__dirname, `../lifeline-hud-${vp.name}.png`);
    await page.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot to ${screenshotPath}`);

    // Also copy screenshot to artifact dir if it exists
    const artifactDir = 'C:/Users/Aaditya/.gemini/antigravity/brain/45be1e98-6ff2-4fa7-81bd-2d1b3fb320ed';
    try {
      const fs = require('fs');
      if (fs.existsSync(artifactDir)) {
        fs.copyFileSync(screenshotPath, path.join(artifactDir, `lifeline-hud-${vp.name}.png`));
      }
    } catch (e) {}

    await page.close();
  }

  await browser.close();

  if (!allPassed) {
    console.error('\nOne or more lifeline tests failed!');
    process.exit(1);
  } else {
    console.log('\n======================================================');
    console.log('ALL LIFELINE & SELF-TEST BROWSER CHECKS PASSED 100%!');
    console.log('======================================================');
  }
}

runBrowserLifelineTest().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
