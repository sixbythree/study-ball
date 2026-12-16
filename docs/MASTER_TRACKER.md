# Master tracker

Study Ball: the fall 2024 NYU ITP device (firmware, quiz, hardware, media), kept as portfolio work, plus Study Ball v2, the quiz demo that runs without the ball.

## Done

### Archive (2024 build, organised 2026)
- [x] Firmware: final BLE sketch, serial version, dated history sketches
- [x] Quiz: Winter Show version (`app/study_ball_ble`) and serial beta (`app/study_ball_serial`)
- [x] Hardware STLs (final ball, midterm button)
- [x] Media: photos, renders, drawings, videos, with metadata removed (`docs/media.md`)
- [x] Docs: README, how it works, write-up (typed + PDF), project description

### Study Ball v2: the quiz demo (`app/study_ball_demo`), 2026-12-16
- [x] Runs without the ball: the keyboard plays the ball and writes the firmware's message format
- [x] Bluetooth still works (p5.ble, same UUID); the keyboard takes over if the ball disconnects
- [x] Missing song removed from `preload()`
- [x] On-screen ball (top-down view of the real one): ribbed cap turns with detents, sinks on press, hold ring
- [x] Rounds of 10 with a results screen (stars, right first time, best streak, XP)
- [x] Repetition: missed questions come back 3 questions later and in later rounds; mastery meter per subject (localStorage)
- [x] Streak multiplier (×2 at 3, ×3 at 6), quick bonus, XP and levels
- [x] Subject select as a ring around the ball
- [x] Synthesized sounds (Web Audio) and phone vibration; mute with M
- [x] Mouse and touch: tap an answer, tap again to submit; press-and-hold the ball
- [x] Keyboard shortcuts for the hold: S, 1–7, Esc; clicking the subject name
- [x] Responsive: laptop and phone layouts
- [x] Interpreter counts a press only on a short release, which avoids the firmware's hold-also-submits behaviour

## In progress
- None

## Not started
- [ ] Test v2 with the real ball over Bluetooth
- [ ] Listen through the sounds on a real machine (headless tests had no audio)
- [ ] Fix question-set answer keys (geometry surface-area key wrong; every trigonometry answer is A; one precalculus row has no letter; garbled LaTeX in precalculus)
- [ ] Host the demo for a portfolio link (Vercel or GitHub Pages)
- [ ] Pass-the-ball group mode
- [ ] Subject ladder: mastering one subject opens the next
- [ ] Explanation column in the CSVs, shown on wrong answers
- [ ] Optional timed sprint mode
- [ ] First-run tip that points out the hold / S key
- [ ] Set up versioning (`vinit`)
