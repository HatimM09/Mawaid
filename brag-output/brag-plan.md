# Brag Plan: Al-Mawaid (المَوَائِد)

## What is this app?
Al-Mawaid is a daily community tiffin service platform with a 12-meal weekly survey, live edit windows, 600 DPI QR thali stickers, and an admin packing cockpit.

## The angle
Most tiffin operations run on messy spreadsheets and last-minute WhatsApp messages. Al-Mawaid turns community meal logistics into a royal champagne-gold cockpit — from a member's 12-meal weekly survey to a 600 DPI QR thali sticker scan at the kitchen counter.

## Hook (first 2-3 seconds)
The signature Al-Mawaid splash emblem (`#060d1a` midnight canvas, concentric `#D4AF37` gold rings, rotating orbital dot) opens into `"Al-Mawaid · المَوَائِد"` and `"Twelve meals a week. Zero guesswork."`

## Key moments (the middle)
- **Weekly Survey (`12 meals`):** Real Mon–Sat Lunch & Dinner pill grid (`Applied` `#34d399`, `Skipped` `#ef4444`, `Pending` `#f59e0b`) with a simulated tap that flips the final meal to `Applied` and completes `12 / 12`.
- **Kitchen Cockpit & 600 DPI QR Thali Hub:** Tabular `Sr #` packing rows (`#01`, `#02`, `#03`) alongside a gold-header QR Thali sticker (`Thali #042` — fictional placeholder) with an animated scanline confirming pickup.

## Outro / punchline
`Al-Mawaid` (`المَوَائِد`) logo lockup with champagne gold shimmer, `"Daily Tiffin Service"`, and `"Survey · Pack · Scan · Deliver"`.

## User flow worth showing
Member opens Al-Mawaid → toggles Lunch/Dinner in the 12-meal Weekly Survey to reach `12 / 12 Complete` → Kitchen Admin scans the 600 DPI QR Thali sticker in the Packing Cockpit.

## Tone
- Preset: `polished`
- Creative direction: quiet institutional elegance — royal champagne gold on deep obsidian
- Interpretation: Confident, unhurried reveals (0.35–0.55s entrances) with generous reading holds, crisp tabular typography, and restrained, warm audio accents.

## Format: landscape — 1920x1080
## Duration: 20s

## Visual identity (from the project)
- Background: `#060d1a` (deep midnight) / `#0a0d14` (deep charcoal cockpit)
- Surface: `rgba(18, 22, 32, 0.82)` (Zinc Obsidian)
- Accent: `#D4AF37` / `#c5a059` (Royal Champagne Gold), `#34d399` (Emerald Mint), `#ef4444` (Rose Crimson), `#f59e0b` (Amber Glow)
- Text: `#f8fafc` (primary), `rgba(248, 250, 252, 0.65)` (secondary)
- Display font: `Playfair Display` + `Amiri` (Arabic `المَوَائِد`)
- Body font: `DM Sans`, monospace tabular numbers (`Space Grotesk` / `JetBrains Mono`)
- Strongest visual element: Concentric gold orbital splash emblem + 600 DPI gold-header QR thali sticker + tabular `Sr #` cockpit cards

## Share copy (draft)
Al-Mawaid turns daily community tiffin logistics into a midnight-and-gold cockpit — from 12-meal weekly surveys to 600 DPI QR thali scans.

## Audio direction
- Role: sparse professional accents over a steady, clean music bed
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (109.96 BPM)
- Music treatment: Start at 0s at volume `0.28`, fade in over `0.6s`, fade out over `1.5s` at the end (`18.5s–20.0s`)
- Music cue guidance: Bundled preset `assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` (109.96 BPM). Strong cues targeted: `8.74s` (Scene 2 `12 / 12 Complete` badge), `13.11s` (Scene 3 QR scan confirmation), `17.47s` (Scene 4 `Al-Mawaid` logo lockup).
- Audio-reactive treatment: subtle; gently breathe the `#D4AF37` radial hero glow scale/opacity with the music bed (no waveform/equalizer graphics).
- SFX posture: minimal, low/medium HF risk only (`interface/drop_001.ogg`, `interface/click_003.ogg`, `interface/bong_001.ogg`, `impact/impactSoft_medium_001.ogg`, `impact/impactBell_heavy_000.ogg`)
- Audio-coupled moments: button click on Wednesday Dinner pill, `12 / 12` completion chime, QR scan confirmation hit, outro logo bell
- Restraint rule: No aggressive punches, no glitches, no high-frequency click spam.

## Storyboard

### Scene 1 — Splash & Hook — 3.5s (0.0s – 3.5s)
Deep `#060d1a` canvas with concentric `#D4AF37` rings, rotating orbital dot, and `al-mawaid.png` emblem. Headline: `"Al-Mawaid"` + `"المَوَائِد"` + `"Twelve meals a week. Zero guesswork."`
Sequential/interaction: Rings expand smoothly; emblem scales in, then headline and Arabic subtitle settle.
Audio intent: Warm, welcoming opening.
Audio-coupled idea: Soft drop (`interface/drop_001.ogg`) as the emblem settles.
Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (fades in).
Transition mood: soft crossfade → Scene 2

### Scene 2 — Weekly Survey Flow — 6.0s (3.5s – 9.5s)
Recreated Member Weekly Survey card (`12 Meals · Mon–Sat`). Lunch & Dinner pills for Mon–Sat appear (`Applied` in `#34d399`, `Skipped` in `#ef4444`), with Wed Dinner in `Pending` (`#f59e0b`). A subtle cursor moves to Wed Dinner, clicks it (`interface/click_003.ogg`), flipping it to `Applied`, and the progress bar + badge locks to `12 / 12 Complete` at `8.74s` (beat-locked).
Sequential/interaction: yes — simulated cursor click on Wed Dinner pill + progress bar completion.
Audio intent: Crisp, tactile UI feedback.
Audio-coupled idea: UI click on toggle, warm bong (`interface/bong_001.ogg`) at `8.74s` completion.
Transition mood: clean slide → Scene 3

### Scene 3 — Kitchen Cockpit & 600 DPI QR Scan — 6.0s (9.5s – 15.5s)
Recreated Admin Cockpit (`#0a0d14`) with two panels: left shows `Today's Thalis` (`148`) and tabular `Sr #` packing rows (`#01`, `#02`, `#03` with fictional member names); right shows a **600 DPI Gold-Header QR Thali Sticker** (`Thali #042 · Hussain M.`). A gold laser scanline sweeps down the QR code and locks `"Scan Verified · Packed"` at `13.11s` (beat-locked).
Sequential/interaction: yes — 3 tabular rows arrive sequentially, then QR scanline sweeps and verifies.
Audio intent: Precision logistics.
Audio-coupled idea: Soft drop on sticker, clean soft impact (`impact/impactSoft_medium_001.ogg`) at `13.11s` scan verification.
Transition mood: soft crossfade → Scene 4

### Scene 4 — Outro & Brand Lockup — 4.5s (15.5s – 20.0s)
Centered `Al-Mawaid` emblem, `"Al-Mawaid"` shimmer title, `"المَوَائِد"`, `"Daily Tiffin Service"`, and `"Survey · Pack · Scan · Deliver"` landing cleanly on `17.47s` (beat-locked). Holds cleanly while music fades out.
Sequential/interaction: none — clean, confident lockup and hold.
Audio intent: Dignified resolution.
Audio-coupled idea: Deep resonant bell (`impact/impactBell_heavy_000.ogg`) at `17.47s` as the lockup settles.
Transition mood: fade to hold

**Music mood for this video:** polished
**Audio summary:** A clean, steady business-moves music bed with subtle low-risk UI clicks and warm resonant accents locked to the 12/12 survey completion, QR scan verification, and final logo.
