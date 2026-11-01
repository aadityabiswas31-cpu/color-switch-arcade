// Test Phase 6: Visual Polish, CSS and Responsiveness
const fs = require('fs');

const html = fs.readFileSync('index.html', 'utf8');

console.log('--- Checking Phase 6 CSS & Responsiveness ---');

const checks = [
  { name: '44px min card size', test: html.includes('min-width: 44px') },
  { name: '5-column level grid', test: html.includes('grid-template-columns: repeat(5, 1fr)') },
  { name: '4-column mobile breakpoint (<=340px)', test: html.includes('repeat(4, 1fr)') && html.includes('max-width: 340px') },
  { name: 'Safe area insets', test: html.includes('env(safe-area-inset-top') && html.includes('env(safe-area-inset-bottom') },
  { name: 'Touch action manipulation', test: html.includes('touch-action: manipulation') },
  { name: 'Campaign header and body scrolling', test: html.includes('.campaign-header') && html.includes('.campaign-body') },
  { name: 'Stage section & headers', test: html.includes('.stage-section') && html.includes('.stage-header') },
  { name: 'Level card states (locked, unlocked, completed)', test: html.includes('.level-card.locked') && html.includes('.level-card.unlocked') && html.includes('.level-card.completed') },
  { name: 'Lock SVG icon inline', test: html.includes("x: 3, y: 11") },
  { name: 'Toast notification container & animation', test: html.includes('.csa-toast') && html.includes('@keyframes toastIn') },
  { name: 'Rotate device prompt', test: html.includes('.rotate-overlay') && html.includes('ROTATE YOUR DEVICE') },
  { name: 'Level intro modal styles', test: html.includes('.lintro-challenge') && html.includes('.lintro-stats') },
  { name: 'Win stars animation & display', test: html.includes('.win-stars-display') && html.includes('@keyframes starPop') },
  { name: 'No continuous tier banners or obsolete elements', test: !html.includes('STAGE BANNER') }
];

let allOk = true;
checks.forEach(c => {
  if (c.test) {
    console.log('PASS:', c.name);
  } else {
    console.error('FAIL:', c.name);
    allOk = false;
  }
});

if (!allOk) {
  process.exit(1);
}
console.log('\nALL PHASE 6 VISUAL AND RESPONSIVE CHECKS PASSED!');
