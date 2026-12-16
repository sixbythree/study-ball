# Handoff: technical guide

## What's where

| Path | What |
| --- | --- |
| `firmware/study_ball_ble/` | Final Arduino sketch (Nano 33 BLE-style board, ArduinoBLE): encoder on pins 15/19, button on 5 |
| `firmware/study_ball_serial/`, `firmware/history/` | Wired version and dated earlier sketches |
| `app/study_ball_ble/` | Winter Show quiz (p5.js 0.8 + p5.ble), kept as shown in Dec 2024. Needs the song file or the `loadSound` line removed to load |
| `app/study_ball_serial/` | Serial beta (p5.serialport) |
| `app/study_ball_demo/` | **Study Ball v2**, the demo that works without the ball (see below) |
| `hardware/` | STLs |
| `original/` | Photos, renders, drawings, videos (720p) |
| `docs/` | How it works, write-up, description, media list, tracker/spec/roadmap, daily logs |
| `study-ball-media/` | Raw build media, git-ignored |

## Study Ball v2 (`app/study_ball_demo/`)

- **Stack:** p5.js 1.11.1 (cdnjs), p5.ble 0.0.4 (unpkg), Nunito (Google Fonts). No build step and no npm.
- **Files:**
  - `input.js`: `KeyboardBall` (copies the firmware state and writes its message), `BallLink` (Web Bluetooth via p5.ble), `BallInterpreter` (messages → `onBallTurn` / `onBallDown` / `onBallUp` / `onBallPress` / `onSubjectOpen` / `onSubjectClose`), key and button wiring.
  - `sound.js`: Web Audio sounds and vibration.
  - `sketch.js`: game state, rounds and repetition, drawing (ball, smiley, HUD, screens), mouse/touch, shortcuts.
  - `*.csv`: the seven question sets (copies of `app/study_ball_ble/`).
- **Run:** `npx serve app/study_ball_demo` (any static server; `loadTable` needs http). Bluetooth needs Chrome/Edge on localhost or https.
- **Reset progress:** clear the site's localStorage (`studyball.v2`).
- **Gotchas:**
  - Don't name globals after p5 functions (`round`, `pop`…). The round state is `roundState` for that reason.
  - Game handlers must be global functions: `callGame` looks them up on `window`, and they're ignored until `setup()` has run.
- **Testing:** no test suite. It was checked with puppeteer-core driving the installed Chrome headless (scripts were kept in the session scratchpad, not in the repo).
