const { chromium } = require('playwright');
const path = require('path');

async function testSimulateSpecificLevels() {
  console.log('=== SIMULATING LEVELS 1, 3, 10, 40, 75, 100 & ENDLESS ===');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const filePath = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
  await page.goto(filePath + '?test=1&lifelineDebug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);

  const report = await page.evaluate(() => {
    const results = [];
    const checkLevels = [1, 3, 10, 40, 75, 100];
    const camp = window.CSA_CAMPAIGN;
    const planLifelineSpawns = window.__csa.planLifelineSpawns;
    const planShieldSpawns = window.__csa.planShieldSpawns;
    const LIFELINE_CONFIG = window.__csa.LIFELINE_CONFIG;

    for (const lvlId of checkLevels) {
      const lvObj = camp.LEVELS[lvlId - 1];
      const seqObs = camp.parseSeq(lvObj.seq);
      const totalObs = seqObs.length;
      const plan = planLifelineSpawns(lvlId, 'campaign', totalObs, 0);
      const shieldPlan = Array.from(planShieldSpawns(lvlId, 'campaign', totalObs) || []);

      results.push({
        level: lvlId,
        totalObs,
        lifelineCount: plan.length,
        types: plan.map(p => p.type),
        gapIndices: plan.map(p => p.gapIndex),
        shields: shieldPlan
      });
    }

    // Endless sample: first 60 obstacles
    let endlessLifelines = [];
    let lastLifeObs = -999;
    for (let n = 1; n <= 60; n++) {
      if (n >= LIFELINE_CONFIG.minGapIndex && (n - lastLifeObs >= LIFELINE_CONFIG.endlessInterval)) {
        endlessLifelines.push(n);
        lastLifeObs = n;
      }
    }
    results.push({
      mode: 'Endless',
      sampleObstacles: 60,
      lifelineSpawnsAtObs: endlessLifelines
    });

    return results;
  });

  console.log('Level Simulation Report:');
  console.log(JSON.stringify(report, null, 2));

  await browser.close();
}

testSimulateSpecificLevels().catch(err => {
  console.error(err);
  process.exit(1);
});
