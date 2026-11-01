COLOR SWITCH ARCADE
===================
Single-file game: React 18.3.1 (loaded from cdnjs) + HTML5 Canvas + CSS + levels.js.

Modes:
- Campaign: 100 handcrafted levels across 10 themed stages with star ratings, custom obstacle types (Hex Ring, Octo Ring, Pulse Ring, Swing Bar, Color Shutter, Orbit Orbs), and progression saved in localStorage.
- Endless: Original procedural endless mode with personal best height and score tracking, milestones, and cosmetic unlockable skins.

Run: open index.html in any modern browser (internet needed once to load React).
Or serve locally:  python3 -m http.server 8000 (or node tools/validate-levels.js)

Controls: tap / click / Space = one step forward. Esc = pause.
Settings: Easy Mode (default), Practice Mode, Reduced Motion, Palette Theme, Sound, Reset Campaign.
Saved in localStorage: best score, sound, skin, settings, campaign progression.

Developer / Test Automation:
Append ?test=1 to the URL to access window.__csa dev hooks:
- __csa.getState(): Current engine state
- __csa.step(n): Advance n simulation steps (1/120s each)
- __csa.tap(): Trigger ball tap
- __csa.safe(): Safe-tap collision predictor
- __csa.startLevel(id): Start specific level (1-100)
- __csa.unlockAll(): Unlock all 100 campaign levels
- __csa.levels: Array of all 100 level definitions
- __csa.autoplay(id): Run autonomous bot simulation on level id

Validation:
Run `node tools/validate-levels.js` to run offline solvability validation.
