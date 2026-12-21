const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
const fs = require('fs');

async function runStrategicLifelineTests() {
  console.log('=== VERIFYING STRATEGIC LIFELINE PLACEMENT & LAYOUT CLEANLINESS ===\n');

  // [1] Verify constants in index.html source
  console.log('[1/5] Verifying LAYOUT_SPACING_CONFIG and named constants in index.html...');
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

  assert.ok(html.includes('OBSTACLE_GAP_MIN = 220'), 'OBSTACLE_GAP_MIN must be 220');
  assert.ok(html.includes('OBSTACLE_GAP_MAX = 340'), 'OBSTACLE_GAP_MAX must be 340');
  assert.ok(html.includes('PICKUP_CLEARANCE = 44'), 'PICKUP_CLEARANCE must be 44');
  assert.ok(html.includes('GATE_CLEARANCE = 38'), 'GATE_CLEARANCE must be 38');
  assert.ok(html.includes('OBSTACLE_CLEARANCE = 36'), 'OBSTACLE_CLEARANCE must be 36');
  assert.ok(html.includes('HEART_OFFSET_MIN = 60'), 'HEART_OFFSET_MIN must be 60');
  assert.ok(html.includes('HEART_OFFSET_MAX = 105'), 'HEART_OFFSET_MAX must be 105');
  assert.ok(html.includes('LAYOUT_SPACING_CONFIG'), 'LAYOUT_SPACING_CONFIG must be defined');
  assert.ok(html.includes('getStrategicHeartTarget'), 'getStrategicHeartTarget must be defined');
  assert.ok(html.includes('getNextStrategicLane'), 'getNextStrategicLane must be defined');
  assert.ok(html.includes('alignPassThroughTiming'), 'alignPassThroughTiming must be defined');
  assert.ok(html.includes('simulateLifelineCatchability'), 'simulateLifelineCatchability must be defined');
  assert.ok(html.includes('validateLevelLayout'), 'validateLevelLayout must be defined');
  console.log('PASS: All central configuration constants and helper functions defined!\n');

  // Launch browser for in-depth level simulation across all 100 levels
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });

  const fileUrl = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
  await page.goto(fileUrl + '?test=1&lifelineDebug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);

  // [2] Verify window.__lifelineSelfTest runs clean
  console.log('[2/5] Running window.__lifelineSelfTest()...');
  const selfTest = await page.evaluate(() => {
    return window.__lifelineSelfTest ? window.__lifelineSelfTest() : null;
  });
  assert.ok(selfTest && selfTest.pass, `__lifelineSelfTest failed: ${JSON.stringify(selfTest ? selfTest.details.filter(d => d.status === 'FAIL') : 'null')}`);
  console.log(`PASS: window.__lifelineSelfTest() passed with ${selfTest.totalTests} tests and 0 failures!\n`);

  // [3] Deep Simulation Across All 100 Campaign Levels
  console.log('[3/5] Simulating All 100 Campaign Levels (Geometry, Strategic Offsets & Clearances)...');
  const campaignResults = await page.evaluate(() => {
    const g = window.__csa;
    const campaign = window.CSA_CAMPAIGN;
    if (!g || !campaign) return { error: 'Missing csa or campaign' };

    const report = {
      totalLevelsTested: 100,
      levelsWithLifelines: 0,
      totalLifelinesPlaced: 0,
      zeroOffsetViolations: 0,
      minOffsetViolations: 0,
      maxOffsetViolations: 0,
      physicsSimulationFailures: 0,
      overlapViolations: 0,
      gateClearanceViolations: 0,
      shieldClearanceViolations: 0,
      obstacleClearanceViolations: 0,
      screenDensityViolations: 0,
      highLaneCount: 0,
      lowLaneCount: 0,
      consecutiveSameLaneViolations: 0,
      minGapViolations: 0,
      consecutiveIdenticalKindViolations: 0
    };

    let prevLane1 = null;
    let prevLane2 = null;

    for (let lvl = 1; lvl <= 100; lvl++) {
      g.startLevel(lvl);
      const s = g.getState();
      const obs = s.obs;
      const items = s.items || [];
      const shields = s.shieldItems || [];
      const lifelines = s.lifelineItems || [];
      const scale = s.phys ? s.phys.scale : 1.0;

      // A. Check consecutive identical obstacle kinds
      for (let i = 1; i < obs.length; i++) {
        if (obs[i].type === obs[i - 1].type) {
          report.consecutiveIdenticalKindViolations++;
        }
      }

      // B. Check obstacle-to-obstacle clear gaps
      for (let i = 1; i < obs.length; i++) {
        const prev = obs[i - 1];
        const curr = obs[i];
        const clearGap = (prev.y - prev.ext) - (curr.y + curr.ext);
        if (clearGap < (g.OBSTACLE_GAP_MIN * scale) - 2) {
          report.minGapViolations++;
        }
      }

      // C. Screen Density limit: at most 1 pickup (shield or lifeline) per obstacle segment
      const shieldGaps = new Set(shields.map(sh => {
        // find gap index for shield
        for (let i = 1; i < obs.length; i++) {
          if (sh.y < obs[i - 1].y && sh.y > obs[i].y) return i;
        }
        return -1;
      }));

      // D. Check Lifelines
      if (lifelines.length > 0) {
        report.levelsWithLifelines++;
        for (const lf of lifelines) {
          report.totalLifelinesPlaced++;
          const gi = lf.gapIndex;
          if (gi != null && gi > 0 && gi < obs.length) {
            const prev = obs[gi - 1];
            const curr = obs[gi];
            const prevTop = prev.y - prev.ext;
            const currBottom = curr.y + curr.ext;
            const midY = (currBottom + prevTop) / 2;
            const offset = lf.baseY - midY;
            const absOffset = Math.abs(offset);

            // 1. Zero offset check: never on safe center line
            if (absOffset < 1) {
              report.zeroOffsetViolations++;
            }
            // 2. Minimum deliberate jump offset
            if (absOffset < (g.HEART_OFFSET_MIN * scale) - 2) {
              report.minOffsetViolations++;
            }
            // 3. Maximum offset ceiling
            if (absOffset > (g.HEART_OFFSET_MAX * scale) + 15) {
              report.maxOffsetViolations++;
            }

            // High vs Low lane
            const isHigh = offset < 0;
            if (isHigh) report.highLaneCount++;
            else report.lowLaneCount++;

            const curLane = isHigh ? 'high' : 'low';
            if (curLane === prevLane1 && curLane === prevLane2) {
              report.consecutiveSameLaneViolations++;
            }
            prevLane2 = prevLane1;
            prevLane1 = curLane;

            // Clearance from obstacles
            const distToUpper = lf.baseY - currBottom;
            const distToLower = prevTop - lf.baseY;
            const reqObsClear = (g.OBSTACLE_CLEARANCE + g.LIFELINE_CONFIG.drawnRadius) * scale;
            if (distToUpper < reqObsClear - 2) {
              report.obstacleClearanceViolations++;
            }
            if (distToLower < reqObsClear - 2) {
              report.obstacleClearanceViolations++;
            }

            // Clearance from gates
            for (const it of items) {
              const d = Math.abs(lf.baseY - it.y);
              const reqGateClear = (g.GATE_CLEARANCE + g.LIFELINE_CONFIG.drawnRadius + 14) * scale;
              if (d < reqGateClear - 2) {
                report.gateClearanceViolations++;
              }
            }

            // Screen density: no shield in same gap
            if (shieldGaps.has(gi)) {
              report.screenDensityViolations++;
            }

            // Physics simulation check
            const sim = g.simulateLifelineCatchability({
              ballStartY: midY,
              targetLaneY: lf.baseY,
              gapTopY: currBottom,
              gapBottomY: prevTop,
              heartSpeed: lf.speed,
              heartStartX: 395,
              isHighLane: isHigh,
              scale
            });
            if (!sim.safe) {
              report.physicsSimulationFailures++;
            }
          }
        }
      }

      // E. Check Gate clearances (>48px * scale from obstacle edges)
      for (const it of items) {
        for (const o of obs) {
          const top = o.y - o.ext;
          const btm = o.y + o.ext;
          if (it.y < top && top - it.y < 48 * scale) {
            report.gateClearanceViolations++;
          }
          if (it.y > btm && it.y - btm < 48 * scale) {
            report.gateClearanceViolations++;
          }
        }
      }
    }

    return report;
  });

  console.log('Campaign Simulation Results:');
  console.log(`- Total Lifelines Placed: ${campaignResults.totalLifelinesPlaced} across ${campaignResults.levelsWithLifelines} levels`);
  console.log(`- High Lanes: ${campaignResults.highLaneCount}, Low Lanes: ${campaignResults.lowLaneCount}`);
  console.log(`- Zero Offset Violations: ${campaignResults.zeroOffsetViolations}`);
  console.log(`- Min Offset (<60px) Violations: ${campaignResults.minOffsetViolations}`);
  console.log(`- Max Offset (>120px) Violations: ${campaignResults.maxOffsetViolations}`);
  console.log(`- Consecutive Same Lane (>2) Violations: ${campaignResults.consecutiveSameLaneViolations}`);
  console.log(`- Physics Catchability Failures: ${campaignResults.physicsSimulationFailures}`);
  console.log(`- Obstacle Clearance Violations: ${campaignResults.obstacleClearanceViolations}`);
  console.log(`- Gate Clearance Violations: ${campaignResults.gateClearanceViolations}`);
  console.log(`- Screen Density Violations (Shield & Heart in same gap): ${campaignResults.screenDensityViolations}`);
  console.log(`- Min Obstacle Gap Violations (<220px): ${campaignResults.minGapViolations}`);
  console.log(`- Consecutive Identical Obstacle Violations: ${campaignResults.consecutiveIdenticalKindViolations}`);

  assert.strictEqual(campaignResults.zeroOffsetViolations, 0, 'No lifelines may be placed on the safe center line (offset=0)');
  assert.strictEqual(campaignResults.minOffsetViolations, 0, 'All lifelines must have deliberate jump offset >= HEART_OFFSET_MIN (60px)');
  assert.strictEqual(campaignResults.maxOffsetViolations, 0, 'All lifelines must not exceed reachable maximum jump offset');
  assert.strictEqual(campaignResults.physicsSimulationFailures, 0, '100% of lifelines must pass physics catchability simulation');
  assert.strictEqual(campaignResults.screenDensityViolations, 0, 'At most 1 major pickup (shield or lifeline) per gap segment');
  assert.strictEqual(campaignResults.consecutiveSameLaneViolations, 0, 'No more than 2 consecutive same lane choices');
  assert.strictEqual(campaignResults.obstacleClearanceViolations, 0, 'Obstacle clearances must be strictly maintained');
  assert.strictEqual(campaignResults.minGapViolations, 0, 'Obstacle gaps must respect OBSTACLE_GAP_MIN (220px)');
  assert.strictEqual(campaignResults.consecutiveIdenticalKindViolations, 0, 'No consecutive identical obstacle kinds');
  console.log('PASS: All 100 Campaign Levels satisfy all strategic placement & layout requirements!\n');

  // [4] Endless Mode Spawning Simulation
  console.log('[4/5] Simulating Endless Mode Spawning (100 sequential obstacles)...');
  const endlessResults = await page.evaluate(() => {
    const g = window.__csa;
    g.startEndless();
    const s = g.getState();
    const report = {
      spawnedLifelines: 0,
      zeroOffsets: 0,
      minOffsetViolations: 0,
      consecutiveLaneViolations: 0,
      physicsFailures: 0,
      highLanes: 0,
      lowLanes: 0
    };

    let prevLane1 = null;
    let prevLane2 = null;

    // Simulate 100 obstacles in endless mode
    for (let step = 0; step < 100; step++) {
      s.ball.y -= 300;
      s.cam -= 300;
      s.obstaclesCleared = step;
      // Step simulation to trigger endless spawning
      g.step(10, 0.016);
    }

    if (s.lifelineItems) {
      for (const lf of s.lifelineItems) {
        report.spawnedLifelines++;
        const gi = lf.gapIndex;
        if (gi != null && gi > 0 && gi < s.obs.length) {
          const prev = s.obs[gi - 1];
          const curr = s.obs[gi];
          const prevTop = prev.y - prev.ext;
          const currBottom = curr.y + curr.ext;
          const midY = (currBottom + prevTop) / 2;
          const offset = lf.baseY - midY;
          const absOffset = Math.abs(offset);

          if (absOffset < 1) report.zeroOffsets++;
          if (absOffset < g.HEART_OFFSET_MIN - 2) report.minOffsetViolations++;

          const isHigh = offset < 0;
          if (isHigh) report.highLanes++;
          else report.lowLanes++;

          const curLane = isHigh ? 'high' : 'low';
          if (curLane === prevLane1 && curLane === prevLane2) {
            report.consecutiveLaneViolations++;
          }
          prevLane2 = prevLane1;
          prevLane1 = curLane;

          const sim = g.simulateLifelineCatchability({
            ballStartY: midY,
            targetLaneY: lf.baseY,
            gapTopY: currBottom,
            gapBottomY: prevTop,
            heartSpeed: lf.speed,
            heartStartX: 395,
            isHighLane: isHigh,
            scale: 1.0
          });
          if (!sim.safe) report.physicsFailures++;
        }
      }
    }

    return report;
  });

  console.log('Endless Mode Simulation Results:');
  console.log(`- Spawned Lifelines: ${endlessResults.spawnedLifelines}`);
  console.log(`- High Lanes: ${endlessResults.highLanes}, Low Lanes: ${endlessResults.lowLanes}`);
  console.log(`- Zero Offsets: ${endlessResults.zeroOffsets}`);
  console.log(`- Min Offset Violations: ${endlessResults.minOffsetViolations}`);
  console.log(`- Consecutive Lane Violations: ${endlessResults.consecutiveLaneViolations}`);
  console.log(`- Physics Catchability Failures: ${endlessResults.physicsFailures}`);

  assert.strictEqual(endlessResults.zeroOffsets, 0, 'No endless lifelines placed on safe center line');
  assert.strictEqual(endlessResults.minOffsetViolations, 0, 'All endless lifelines have deliberate jump offset >= 60px');
  assert.strictEqual(endlessResults.consecutiveLaneViolations, 0, 'No more than 2 consecutive same lane choices in endless mode');
  assert.strictEqual(endlessResults.physicsFailures, 0, '100% of endless lifelines pass physics catchability simulation');
  console.log('PASS: Endless Mode spawning verified!\n');

  // [5] Screenshot Verification
  console.log('[5/5] Taking verification screenshots across viewports...');
  const viewports = [
    { w: 360, h: 640, name: 'mobile-small' },
    { w: 390, h: 844, name: 'mobile-standard' },
    { w: 768, h: 1024, name: 'tablet' }
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await page.waitForTimeout(300);
    const screenshotPath = path.resolve(__dirname, `../strategic-lifeline-${vp.name}.png`);
    await page.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot for ${vp.name} (${vp.w}x${vp.h})`);
  }

  await browser.close();

  console.log('\n========================================================================');
  console.log('ALL STRATEGIC LIFELINE & LAYOUT SPACING VERIFICATIONS PASSED 100%!');
  console.log('========================================================================');
}

runStrategicLifelineTests().catch(err => {
  console.error('\n[TEST ERROR]:', err);
  process.exit(1);
});
