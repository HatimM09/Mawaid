# Hyperframes Composition Brief: Al-Mawaid

## Objective
Create a 20-second polished launch-style brag video for Al-Mawaid (`المَوَائِد`), a daily community tiffin service and food survey system.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080 (30fps)
- Duration: 20s

## Source Material
- Project root: `d:\Mawaid-main`
- Primary files read: `index.html`, `DESIGN.md`, `package.json`, `src/member/pages/HomePage.jsx`, `src/member/pages/SurveyPage.jsx`, `src/admin/Dashboard.jsx`
- Product name: Al-Mawaid (`المَوَائِد`)
- Tagline / strongest claim: Daily Tiffin Service — 12-Meal Weekly Survey & 600 DPI QR Thali Packing Cockpit
- Key UI or visual moment to recreate:
  1. The concentric gold orbital splash emblem (`index.html`)
  2. The 12-meal Weekly Survey pill grid with live `Applied` / `Skipped` / `Pending` states (`SurveyPage.jsx`)
  3. The Admin Packing Cockpit with tabular `Sr #` rows and 600 DPI gold-header QR Thali sticker scan (`Dashboard.jsx`, `DESIGN.md`)
- Copy that must appear verbatim:
  - `Al-Mawaid`
  - `المَوَائِد`
  - `Daily Tiffin Service`
  - `Applied` / `Skipped`

## Creative Direction
- Tone preset: `polished`
- Creative direction: quiet institutional elegance — royal champagne gold on deep obsidian
- Interpretation: Unhurried, crisp entrances (0.35–0.55s) with generous reading holds, zero visual clutter, and restrained low-risk audio cues.
- Angle: Al-Mawaid replaces messy tiffin spreadsheets with a midnight-and-gold cockpit — from a member's 12-meal weekly survey to a 600 DPI QR thali sticker scan.
- Hook: Concentric `#D4AF37` gold rings + `al-mawaid.png` emblem + `"Twelve meals a week. Zero guesswork."`
- Outro / punchline: `Al-Mawaid` (`المَوَائِد`) + `"Daily Tiffin Service"` + `"Survey · Pack · Scan · Deliver"`
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Real user/member names or database records (use fictional stand-ins only)

## Visual Identity
- Background: `#060d1a` (splash/hero) & `#0a0d14` (cockpit)
- Surface: `rgba(18, 22, 32, 0.85)` with `rgba(197, 160, 89, 0.18)` hairline borders
- Text: `#f8fafc` (primary), `rgba(248, 250, 252, 0.65)` (muted)
- Accent: `#D4AF37` / `#c5a059` (Royal Champagne Gold), `#34d399` (Emerald Mint), `#ef4444` (Rose Crimson), `#f59e0b` (Amber Glow)
- Display font: `Playfair Display` + `Amiri` (Arabic)
- Body font: `DM Sans`, monospace tabular numbers (`Space Grotesk` / `JetBrains Mono`)
- Visual references from the project: `public/al-mawaid.png`, `index.html` splash rings, `DESIGN.md` `SrBadge` & `AdminCard`

## Storyboard
Use the storyboard in `brag-output/brag-plan.md` as the creative contract.

Scene summary:
1. Splash & Hook — 3.5s (0.0s–3.5s) — Concentric gold rings, `al-mawaid.png`, `"Al-Mawaid"`, `"المَوَائِد"`, `"Twelve meals a week. Zero guesswork."`
2. Weekly Survey Flow — 6.0s (3.5s–9.5s) — 12-meal Mon–Sat Lunch/Dinner grid; simulated cursor clicks Wed Dinner (`Pending` → `Applied`), completing `12 / 12` at `8.74s` (beat-locked).
3. Kitchen Cockpit & 600 DPI QR Scan — 6.0s (9.5s–15.5s) — Tabular `Sr #` packing rows + 600 DPI gold-header QR sticker (`Thali #042 · Hussain M.`); gold scanline verifies `"Scan Verified · Packed"` at `13.11s` (beat-locked).
4. Outro & Brand Lockup — 4.5s (15.5s–20.0s) — `Al-Mawaid` shimmer lockup + `"Daily Tiffin Service"` + `"Survey · Pack · Scan · Deliver"` landing at `17.47s` (beat-locked).

## Audio
- Audio role: sparse professional accents over a steady, clean music bed
- Audio arc: Warm music fades in at 0s (`0.28` volume), supports tactile UI click + chime on survey completion, clean impact on QR scan, resonant bell on outro lockup, and fades out smoothly over `18.5s–20.0s`.
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3`
- Music treatment: `data-volume="0.28"`, `data-fade-in="0.6"`, `data-fade-out="1.5"`
- Music cue guidance: Bundled preset `.agents/skills/brag/assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` (109.96 BPM). Strong cues: `8.74s`, `13.11s`, `17.47s`.
- Audio-reactive treatment: subtle; gentle radial glow breathing on the `#D4AF37` hero halo (no waveform/equalizer visuals).
- Audio-coupled moments:
  - Scene 1 emblem settle (`0.3s`) — `interface/drop_001.ogg`
  - Scene 2 simulated cursor click (`7.8s`) — `interface/click_003.ogg`
  - Scene 2 `12 / 12 Complete` (`8.74s`) — `interface/bong_001.ogg`
  - Scene 3 QR scan verified (`13.11s`) — `impact/impactSoft_medium_001.ogg`
  - Scene 4 logo lockup (`17.47s`) — `impact/impactBell_heavy_000.ogg`
- SFX selection guidance: Low/medium HF risk only from `sfx-analysis.md`.
- Audio files: copied into `brag-output/composition/assets/`
