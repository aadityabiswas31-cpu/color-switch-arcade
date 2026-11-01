# COLOR SWITCH ARCADE (PRISM SHIFT)

> A polished, minimalist mobile-first 2D arcade game built with **React 18 (UMD, createElement)**, **HTML5 Canvas 2D**, **CSS3**, and **Web Audio API**.

---

## 🎨 Visual Design System: Minimalist & Flat Geometry

The game visual redesign follows a **minimalist, flat design, clean geometry, and subtle neon accents** philosophy:

- **Enhanced Visuals Without Clutter**: Free of excessive gradients, blurry text-shadows, 3D skeuomorphism, and distracting starfield particles.
- **Consistent Design Tokens**:
  - **Background**: `#10121F` (Dark Space) / `#0E1020` (Obsidian)
  - **Main Surface**: `#171A2A`
  - **Secondary Surface**: `#202438`
  - **Subtle Borders**: `1px solid rgba(255, 255, 255, 0.10)`
  - **Primary Text**: `#F7F8FF`
  - **Secondary Text**: `#A6ADC8`
  - **Cyan Accent**: `#20D9FF`
  - **Pink Accent**: `#FF4FD8`
  - **Yellow Accent**: `#FFD447`
  - **Purple Accent**: `#8B5CFF`
- **Clean Gameplay Screen**:
  - Deep, flat, dark background with zero distracting dots or noise.
  - Player ball features a clean silhouette, crisp solid color, subtle inner ring, centered geometric symbol, and a restrained 6px visibility glow.
  - Obstacles feature uniform stroke widths (13–14px), flat palette colors, and clean concentric indicator lines for safe passages.
  - Collectibles (orbs and shields) feature clean flat geometric silhouettes and lightweight effects.
- **Top HUD Row (`[ SCORE ] [ HEIGHT ] [ PAUSE ]`)**:
  - Clean horizontal row positioned at the top-left inside the screen's safe area.
  - Surface cards with `#171A2A`, thin borders `rgba(255, 255, 255, 0.10)`, and subtle accent borders (pink for Score, cyan for Height).
  - Clear typography without blurry neon glow, leaving over 114px of breathing room on the right.
  - Compact pause button (36px × 38px) with twin pause bars.

---

## ⚡ Core Mechanics & Physics

- **Portrait Aspect Ratio**: Logical coordinates $360 \times 640$, scaled responsively to any screen width or height with safe-area inset support (`env(safe-area-inset-top)`).
- **Stationary Ball Physics**: No gravity, continuous bouncing, falling, or drifting. The ball is 100% stationary between taps. The player has unlimited time to time each move.
- **One Tap = One Smooth Step**: Each tap advances the ball upward by exactly 60px over 0.21 seconds using a smoothstep curve ($3t^2 - 2t^3$) for velvety acceleration and deceleration.
- **Input Queuing Guard**: Taps during a step are ignored; no accidental double-steps or spamming.
- **Fixed Physics Substeps**: Game updates run at a fixed 1/120s timestep for consistent, frame-rate independent collision detection and smooth camera easing.
- **Multi-Input Controls**:
  - Touch / Tap / Click on stage
  - Spacebar on desktop keyboard
  - `Escape` key pauses
  - Auto-pause when browser tab is hidden (`visibilitychange`).

---

## 🎨 Visual Palettes & Colorblind Accessibility

Every obstacle contains all 4 gameplay colors, ensuring every obstacle sequence is 100% mathematically solvable.

### 1. Neon Arcade (Default)
- **Cyan**: `#20D9FF` (Symbol 0: Circle)
- **Pink**: `#FF4FD8` (Symbol 1: Square)
- **Yellow**: `#FFD447` (Symbol 2: Triangle)
- **Purple**: `#8B5CFF` (Symbol 3: Diamond)
- **Background**: `#10121F`

### 2. Prism Dusk (Alternative Palette)
- **Aqua**: `#2FE6D4` (Symbol 0: Circle)
- **Ember**: `#FF6B4A` (Symbol 1: Square)
- **Lime**: `#B8F23C` (Symbol 2: Triangle)
- **Orchid**: `#B66CFF` (Symbol 3: Diamond)
- **Background**: `#0E1020`

### 3. Colorblind Safe (Universal Palette)
- **Sky Blue**: `#3CA0FF` (Symbol 0: Circle)
- **Amber Orange**: `#FF9E1B` (Symbol 1: Square)
- **Vivid Yellow**: `#F5EB38` (Symbol 2: Triangle)
- **Lavender Orchid**: `#C275FF` (Symbol 3: Diamond)
- **Background**: `#0E121E`

### Accessibility & Multimodal Cues
- **Geometric Symbol Cues**: Each color is paired with a distinct geometric symbol (Circle, Square, Triangle, Diamond) drawn on the ball and at the midpoint of obstacle segments (enlarged to 6.2px for crisp readability at small resolutions), ensuring color is never the sole visual signal.
- **Keyboard Grid Navigation**: Arrow keys (`←`, `→`, `↑`, `↓`), `Home`, `End`, and `Enter`/`Space` provide seamless keyboard navigation through the 100-level campaign grid.
- **Screen Reader ARIA Semantics**: Descriptive `aria-label` tags on all icon buttons (`#btn-pause`, all Back buttons, skins) and level cards (e.g. `"Level 12, completed, 2 stars"`, `"Level 40, locked"`).
- **Comprehensive Reduced Motion**: Honors `prefers-reduced-motion: reduce` and the Settings toggle, disabling animations and transitions across all screens, toasts, and canvas particle bursts.

---

## 🔄 Obstacles & Progression

Obstacles spawn with alternating rotation directions and dynamically scale rotation speed based on progress:

1. **Ring Obstacle (Spawn index $n < 8$)**: 4 colored concentric arcs with enlarged safe passage windows (+17° in Easy mode, +8° in Standard mode). Ring radius is enlarged to 118px.
2. **Cross Obstacle (Spawn index $8 \le n < 16$)**: 4 colored orthogonal arms rotating around an enlarged circular hub ($R=40\text{px}$) with rounded bar ends and a dashed safe haven pocket.
3. **Gate Obstacle (Spawn index $16 \le n < 24$)**: 4 colored sliding horizontal segments with generous matching color forgiveness.
4. **Diamond Obstacle (Spawn index $n \ge 24$)**: 4 colored rhombic segments forming a spinning diamond with a central safe sanctuary ($R \le 38\text{px}$) and clean matching side guide.

### Collision Rules & Fairness
- **Collision only judged while moving**: Resting balls can never be killed by an obstacle rotating into them.
- **Pre-existing contact immunity**: Any contact that already existed when a tap began is ignored until the ball clears the geometry.
- **Practice Mode**: Instead of Game Over, wrong-color collisions push the ball back one step safely.

---

## 🛡️ Pickups & Scoring

- **Color Switch Orbs**: Midpoint between obstacles; changes ball color cleanly with short geometric burst, expanding shockwave, and audio feedback (+5 bonus points).
- **Phase Shield Pickups**: Spawns every 6th obstacle; absorbs one lethal wrong-color collision, granting 1.0s invulnerability, deflect sound, and a rotating hexagonal shield wireframe.
- **Obstacle Clears**: +10 points per obstacle.
- **Perfect Pass Bonus**: Crossing within the central 22% of the safe window awards ⭐ **PERFECT PASS! +15 PTS** and an ascending harmonious triad chord.
- **Height Scoring**: Tracks peak vertical climb (10 units per 60px step / 1m per 6px). Height never increases on pushbacks or stationary states.
- **Milestone Rewards**:
  - 100m reached: +25 bonus points
  - 250m reached: +50 bonus points
  - 500m reached: +100 bonus points
  - 1,000m reached: +250 bonus points

---

## 🎭 7 Progressive Cosmetic Skins

Players unlock visual skins through score and height achievements:
1. **Classic** (0m / 0 pts): Pure minimalist core with central symbol.
2. **Ringed** (40m / 40 pts): Dual concentric inner ring contour.
3. **Comet** (100m / 100 pts): Luminous ghost motion trail.
4. **Prism** (180m / 180 pts): Crystalline faceted diamond highlights.
5. **Pearl** (280m / 280 pts): Opalescent double halo and soft pearly core.
6. **Ember** (400m / 400 pts): Radiating solar spark flares.
7. **Orbit** (550m / 550 pts): Cosmic micro-satellite revolving around the ball.

---

## 🔊 Web Audio Synthesizer

Pure synthesized Web Audio API sound generator (0 external audio files):
- **Step**: Clean sine blip ($440\text{Hz}$, $0.07\text{s}$)
- **Obstacle Pass**: Harmonic triangle chime ($660\text{Hz}$, $0.1\text{s}$)
- **Perfect Pass**: Ascending C-Major chord ($523\text{Hz}$, $659\text{Hz}$, $784\text{Hz}$, $1046\text{Hz}$)
- **Color Switch**: Crisp square wave tone ($880\text{Hz}$, $0.12\text{s}$)
- **Phase Shield Pickup**: Shimmering quad chord ($440\text{Hz}$, $554\text{Hz}$, $659\text{Hz}$, $880\text{Hz}$)
- **Shield Deflect**: Heavy sawtooth deflect buzz ($280\text{Hz}$, $0.25\text{s}$)
- **Milestone / Record**: Fanfare chords ($523\text{Hz}$ to $1318\text{Hz}$)
- **Game Over**: Low descending sawtooth rumble ($120\text{Hz}$, $0.5\text{s}$)

---

## 🧪 Testing Suite & Quality Assurance

The project features a comprehensive test harness across offline bots, headless sandboxes, and real-browser automation.

### 1. Offline Solvability Validator (`tools/validate-levels.js`)
- Simulates exact engine collision logic (`hit()` rules) in a deterministic simulation loop.
- Enforces a maximum wait time constraint (`MAX_WAIT <= 5s`) across all 100 levels, failing if any level stalls the player for longer than 5 seconds.
- Verifies 100/100 level solvability in both Easy and Standard modes.
- Prints the 5 longest-wait levels at the end of each validation run.

### 2. Campaign Progression & Persistence Tests (`tests/test-phase5.js`)
- **Fresh Profile Initialization**: Asserts fresh storage initializes with `unlocked = 1` and empty level progress.
- **Progression**: Asserts completing Level 1 unlocks Level 2 and records score and stars.
- **Replay Preservation**: Replays levels with lower scores and asserts that saved best score and stars never decrease.
- **Practice Mode Isolation**: Asserts Practice Mode runs do not save progress or unlock campaign levels.
- **Corrupt Storage Recovery**: Asserts malformed JSON and corrupted storage objects gracefully reset to `unlocked = 1` with an empty `lv` object without crashing.
- **Dev Hook `unlockAll`**: Verifies that `window.__csa.unlockAll()` unlocks all 100 levels with full records.

### 3. Responsive & CSS Architecture Checks (`tests/test-phase6.js`)
- Asserts 44px minimum touch targets for all cards and buttons.
- Verifies responsive 5-column level grid layout and 4-column mobile breakpoint ($\le 340\text{px}$).
- Validates safe-area insets (`env(safe-area-inset-*)`), `touch-action: manipulation`, toast notifications, modal styles, and win star display.

### 4. Full 100-Level Engine Simulation (`tests/test-campaign.js`)
- Runs `validate-levels.js` first.
- Mounts the actual game engine in a headless Node VM sandbox.
- Exercises all 100 levels via `window.__csa.autoplay(id)` in both Easy and Standard modes (200 total runs), ensuring 100% solvability with zero crashes.

### 5. Real-Browser Playwright Smoke Test (`tests/browser-smoke.js`)
Automates Chromium to verify real browser behavior and end-to-end integration:
- **Campaign Grid**: Checks that the Level Select screen displays exactly 100 cards (10 per stage across 10 stages) and no stage header contains `"undefined"`.
- **Locked Level Guard**: Confirms locked levels cannot be opened and display a prerequisite toast notification.
- **Win & Progression Flow**: Completes Level 1, asserts the Win modal appears, clicks "NEXT LEVEL", and verifies it opens the Level 2 intro modal without auto-starting gameplay.
- **Persistence Across Reloads**: Asserts that earned progress and unlocked levels survive a page reload.
- **Zero Console Errors**: Listens for `pageerror` and `console.error` events, asserting 0 runtime errors throughout the test.

---

## 🛠️ NPM Scripts

The project includes convenient npm scripts in `package.json`:

```bash
# Run offline level solvability validation
npm run validate

# Run headless unit and progression test suites
npm test

# Run real-browser Playwright smoke test
npm run test:browser

# Run real-browser multi-viewport matrix & playthrough verification
npm run test:verify

# Run all test suites (validator + headless + smoke + verification)
npm run test:all
```

---

## 🔧 Developer Hooks (`?test=1`)

Appending `?test=1` to the URL (e.g. `index.html?test=1`) exposes `window.__csa` for automated testing and debugging:

- `window.__csa.getState()`: Returns the live engine state (ball position, score, height, camera, mode, etc.).
- `window.__csa.getCampaign()`: Returns the active in-memory campaign state (`{ v: 2, unlocked, lv, stats }`).
- `window.__csa.startLevel(id)`: Starts a campaign level by ID (1–100).
- `window.__csa.autoplay(id)`: Autoplays a level headlessly until victory or death, returning run metrics.
- `window.__csa.unlockAll()`: Instantly unlocks all 100 levels with 3 stars.
- `window.__csa.step(n)`: Steps physics forward by `n` simulation ticks (1/120s each).
- `window.__csa.tap()`: Simulates a player tap / step forward.
- `window.__csa.safe()`: Runs the look-ahead solver to evaluate whether stepping forward now is collision-safe.
- `window.__csa.levels`: Direct reference to the array of 100 level definitions.

---

## 🌟 Player Experience & Campaign Features

- **Level Screen Auto-Scroll & Stage Stars**: Opening Campaign auto-scrolls directly to the next unplayed level card (`#level-card-N`). Each stage header displays earned stars out of total possible stars (`X / 30 ★`).
- **Clear Star Requirements**: Level intro modals display the exact criteria for 1, 2, and 3 stars based on level obstacle counts (1★: Finish level, 2★: $\ge 40\%$ perfect passes, 3★: $\ge 80\%$ perfect passes + 0 shields used).
- **Instant Retry**: Fast restart buttons on both the fail screen (`#btn-quick-retry`) and pause menu (`#btn-quick-restart`), plus keyboard shortcut (`R` key) for instant retry without intermediate screens.
- **Stage Complete Modal**: Clearing the final level of a stage (Levels 10, 20, ..., 90) for the first time displays a Stage Complete summary with stars earned, 10/10 clear status, and a "Next Stage" button. It never auto-starts gameplay.
- **Haptic Vibration**: Short vibration pulses via `navigator.vibrate` on color switches (15ms), obstacle/shield collisions (40ms), and level wins ([25ms, 40ms, 35ms]). Configurable via a toggle in Settings; automatically disabled when Reduced Motion is enabled.
- **Lifetime Statistics**: Comprehensive game stats tracking total attempts, total deaths, levels cleared, and stars earned, plus per-level breakdown of attempts, fails, and best completion times.
- **Save Backup & Restore**: Settings includes a Save Backup & Restore utility allowing players to export and import their campaign progress as validated JSON text. Migrations safely upgrade older `v: 1` saves to `v: 2` without data loss.

---

## 🔒 Reliability, PWA & Offline Support

- **Subresource Integrity (SRI)**: React and ReactDOM 18.3.1 scripts load from CDN using verified SHA-384 integrity hashes (`crossorigin="anonymous"`).
- **Local Vendor Fallback**: If the CDN is blocked or offline, script `onerror` handlers automatically fall back to local copies in `vendor/react.production.min.js` and `vendor/react-dom.production.min.js`.
- **Web App Manifest (`manifest.json`)**: Configured for standalone PWA installation with dark theme colors and SVG application icons.
- **Service Worker (`sw.js`)**: Network-First strategy ensures cached versions can never block updates while enabling full offline gameplay. Automatically guards against `file://` registration.

---

## 🚀 How to Run

1. **Direct File Open**:
   Open `index.html` directly in any modern browser (Chrome, Safari, Firefox, Edge).
   *Note: Requires internet connection on initial load to fetch React 18 from CDN.*

2. **Local HTTP Server**:
   ```bash
   npx serve .
   # or
   python -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser.

---

## 📱 Responsive Changelog

### 1. Viewport & Layout Architecture
- **Root & Body Viewport Locking**: Set `height: 100vh; height: 100dvh;` with fallback and switched `#root` to `100%` width/height (replacing `100vw` which caused horizontal scrollbar spill). The root body is locked via `position: fixed; inset: 0` to permanently eliminate rubber-banding and page bounce on iOS Safari.
- **Dynamic Visual Viewport Tracking**: Integrated `window.visualViewport` (listening to both `resize` and `scroll`) debounced via `requestAnimationFrame` and timer, with fallback to `window.resize` and `orientationchange`. This prevents layout shifts and clipping when mobile browser address bars collapse or keyboards open.
- **Safe Area Insets**: Stage padding and HUD layout respect `env(safe-area-inset-*)` on all 4 edges, safeguarding against notches, dynamic islands, home bars, and landscape edge cutouts.

### 2. Fair Playfield Clamping & Letterbox Rules
- **Constant Logical Width**: Fixed at $W = 360$ logical coordinates.
- **Fair Visible Height Clamping ($560 \le viewH \le 860$)**: Look-ahead visibility is strictly bounded between 560px and 860px. No device gets an unfair advantage of seeing too far ahead or too little:
  - **Wide Displays / Desktops ($H/W < 1.5556$)**: Stage pillarboxes horizontally with centered obsidian background `var(--bg)`, clamping stage width to a maximum of 540px.
  - **Ultra-Tall Aspect Ratios ($H/W > 2.3889$)**: Stage letterboxes vertically at $viewH = 860$, centered.
  - **Ultra-Narrow Devices**: Removed the legacy 320px minimum clamp. The stage cleanly downscales to 280px (e.g., Samsung Galaxy Z Fold cover screen at $280 \times 653$), ensuring zero cutoffs and no horizontal overflow.
- **Camera & Culling Bounds**: Ball rest position dynamically calculated via `getTargetBallY(viewH)` with expanded spawn/cull ranges ($s.cam - 400$ to $s.cam + viewH + 200$) to eliminate obstacle pop-in.

### 3. Landscape & Adaptive Overlays
- **Mobile Landscape Guard**: On touch devices in landscape with height $< 500\text{px}$, an animated "Rotate your device" overlay appears and the game auto-pauses. Returning to portrait automatically resumes the session cleanly.
- **Desktop & Mouse Resilience**: Desktop windows with fine pointer / mouse input never show the rotate overlay, even when resized to short or wide aspect ratios, scaling and pillarboxing the stage dynamically.
- **Tablets in Landscape**: Tablets ($\ge 700\text{px}$ height) play normally inside a centered, pillarboxed playfield.
- **Modal Overflow Protection**: Settings, Skins, Pause, and Game Over dialogs adapt with `max-height: calc(100dvh - 32px)` and smooth custom scrolling (`overflow-y: auto`), allowing all items and buttons to remain accessible on small screens down to $320 \times 568$.

### 4. Input & Touch Hardening
- **Gesture Suppression**: Added `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, and `-webkit-tap-highlight-color: transparent`. Handled `gesturestart`, `gesturechange`, and `gestureend` to prevent pinch-zooming and accidental double-tap zoom.
- **Multi-Touch & Event Safety**: Handled `pointercancel`, filtered secondary pointers (`!e.isPrimary`), and debounced clicks by 60ms to eliminate emulated double-tap fires.
- **Accessible Touch Targets**: Pause button enlarged to a minimum touch target of $44 \times 44\text{px}$ (`.dash-pause-btn`), and all buttons (`.btn`, `.btn.sm`, `.option-btn`) and `.skin-card` adhere to $\ge 44\text{px}$.
- **Typography Minimums**: Enforced $\ge 10\text{px}$ minimum font sizes across all badges, secondary labels, and best score metrics.

### 5. Performance & Engine Optimizations
- **Canvas Reallocation Guard**: Canvas dimensions only reallocate when integer pixel values change, avoiding GPU pipeline thrashing on subtle resize events.
- **Adaptive DPR Cap**: Standard DPR capped at 2. On ultra-high-resolution displays, DPR scales down dynamically to cap total canvas pixels $\le 1.6\text{M}$ pixels.
- **Low-End Hardware Fallback**: Detects low hardware concurrency ($\le 4$) or low device memory ($< 4\text{GB}$) or `prefers-reduced-transparency` and disables expensive `backdrop-filter: blur`, replacing it with high-contrast semi-opaque dark surfaces.
- **Resilient Storage**: In-memory dictionary fallback protects against quota exceptions and Safari Private Browsing mode blocks.
- **Web Audio Interaction Unlock**: Auto-resumes `AudioContext` on first user gesture (`pointerdown`, `keydown`, `click`) to meet iOS WebKit and Android Chrome autoplay policies.

---

## 📐 Layout Changelog: Ball at Bottom, Ring Centered & Separated HUD

### 1. Dedicated Top HUD Bar (Zero Gameplay Overlap)
- **Separated Layout Row**: Converted `.stage` into a vertical flex column: `[HUD bar]` at the top, followed by `[canvas playfield wrapper]` filling the remaining height (`flex: 1 1 0; min-height: 0; overflow: hidden;`).
- **Physical Separation**: The canvas does not extend under the HUD. Obstacles, items, particles, and popups can never scroll or render behind the HUD bar; they are clipped at the canvas top edge.
- **Full-Width Opaque Bar**: Rendered with `#171A2A` surface, subtle bottom border `rgba(255, 255, 255, 0.10)`, and safe-area top/side padding.
- **Balanced Row Layout**: `[SCORE card, flex: 1] [HEIGHT card, flex: 1] [PAUSE button, 44×44px square]`. Cards share row width evenly without clinging to the left.
- **Stacked Card Typography**: 3-tier vertical stack (Label $\to$ Tabular Value $\to$ Tabular "BEST <val>"), ensuring full visibility without ellipsis or truncation even down to 280px screen width.

### 2. Ball Anchored at Bottom
- **Camera Target**: `getTargetBallY(viewH)` computes `ballScreenY = viewH - bottomMargin`, where `bottomMargin = max(90, viewH * 0.12) + safeAreaBottomLogical`.
- **Practice Mode Pushback Safe**: `bottomMargin` guarantees $\ge 80.5\text{px}$ clearance at rest and $\ge 20.5\text{px}$ clearance during a Practice Mode pushback (+60px down), keeping the ball strictly visible above the canvas bottom edge at all times.
- **Continuous Camera Anchoring**: Smooth upward camera follow maintains the ball's resting position near the bottom throughout the entire climb.

### 3. First Ring Centered in Playfield
- **Centered Initial Obstacle**: Replaced the legacy fixed -300 offset with dynamic `firstOffset = ballScreenY - ringCenterScreenY`, where `ringCenterScreenY = clamp(viewH / 2, minCY, maxCY)`.
  - `minCY = R + strokeHalf + 8` ($126 + 8 = 134\text{px}$), ensuring the ring top is always inside the canvas by $\ge 8\text{px}$.
  - `maxCY = ballScreenY - (R + strokeHalf + ballRadius + 40)`, ensuring a clear gap of $\ge 40\text{px}$ between the ring outer edge and the ball.
- **Pre-Tap Resize Re-Anchoring**: While `!s.started`, any window resize or device rotation dynamically updates `firstOffset`, repositioning initial obstacles and collectible orbs/shields to maintain perfect playfield centering.


