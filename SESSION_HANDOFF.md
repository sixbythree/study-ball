# Session handoff

**Project:** Study Ball, a handheld quiz device (NYU ITP, fall 2024), kept as portfolio work. Repo: `sixbythree/study-ball`.

**Status (2026-12-16):** the archive is complete. Study Ball v2, the quiz demo, is built in `app/study_ball_demo/` and was tested headless at laptop and phone sizes. It hasn't been tried with the real ball yet.

**v2 in one line:** the show quiz rebuilt in p5.js. It plays without the ball (keyboard, mouse, touch) and connects to it over Bluetooth, and adds an on-screen ball that turns and clicks with the real one, rounds of 10 with stars, missed questions that come back, mastery per subject, a streak multiplier, XP, levels and sound. It keeps the 2024 look: a colour per question, the white circle, the orange circle and the smiley.

**Run:** `npx serve app/study_ball_demo`. Keys: ↑↓ turn · Space press · S or hold Space for subjects · 1–7 pick · Esc back · M mute.

**Key facts**
- The Winter Show quiz `app/study_ball_ble/` is deliberately unchanged.
- All input goes through the firmware's message format (`docs/how-it-works.md`), so the keyboard and the ball behave the same.
- The user wants portfolio pieces to be designed, not just to work (gamification, tactile feel). See the roadmap for next ideas.

**Character (decided 2026-12-16, not in the demo yet):** the ball is the character, eyes only, no mouth; sad eyes on a miss; each streak answer lights one rib white, with an orange glow that grows. Board: https://claude.ai/artifact/BrYHJsBQBAdM5aGxDEPifW (Animations + Colourways).

**Next:** bring the character into the demo, then the real-ball test, answer-key fixes, hosting, pass-the-ball mode. See `docs/roadmap.md` and `docs/MASTER_TRACKER.md`.
