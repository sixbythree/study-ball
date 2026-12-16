# How it works

Read from the final sketch (`firmware/study_ball_ble`) and the show version of the quiz (`app/study_ball_ble`).

## The ball

- **Input:** one rotary encoder and one push button. The top half of the ball sits on a rotation ring: turning it turns the encoder, and pressing it down presses the button. Springs under the top cap push it back up (see `docs/2024-11-27_section-sketch.pdf` and `original/drawings/section-drawing.png`).
- **Size:** a 110 mm sphere printed in three main parts: top cap, bottom cap and rotation ring (`hardware/final/`).
- **Board:** an Arduino Nano with Bluetooth LE on a soldered protoboard inside the bottom cap.

## Firmware

- **Encoder:** both pins trigger an interrupt. A lookup table turns the pin changes into steps, and four steps make one click. Turning fast (less than 25 ms between clicks) jumps 10 at a time.
- **Press or hold:** the sketch times every press.
  - A short press (under 300 ms) submits the answer, or moves to the next question.
  - Holding for more than 500 ms switches to subject select. Turning then picks one of seven subjects. A short press goes back to answering.
- **Press or release:** the mode change runs when the button is released, not when it goes down: only then is the hold time known, so a short press and a long hold can be told apart. Leaving subject select is also handled on release, so it doesn't change the question as well. Getting this placement right fixed a long-running glitch.
- **Counter range:** 0–3 when answering (A–D), 0–6 when choosing a subject. It wraps around in both directions.
- **Bluetooth LE:** the board advertises as "Study Ball" with one service and one string characteristic (`4beab14c-1b6e-4b7c-9eaa-fc4185257b6b`, read + notify, up to 31 characters). While a browser is connected it writes the current state about every 100 ms.

### The message

One string, for example `1201   0   1534`:

| Position | Meaning |
| --- | --- |
| 1st digit | Button: `1` up, `0` pressed. The quiz takes a `0` as "submit" |
| 2nd digit | Counter: the answer (0–3 = A–D) or the subject (0–6) |
| 3rd digit | `1` in subject select, `0` when answering |
| 4th digit | `1` if the ball was just turned |
| then | How long the button was last held, and how long it sat idle before that (ms) |

## Quiz (p5.js)

- **Connecting:** a **Connect** button opens the browser's Bluetooth picker (Web Bluetooth via p5.ble). The page reads the characteristic over and over and acts on the latest string.
- **Questions:** 699 in seven CSV files: algebra, arithmetic, calculus, geometry, precalculus, trigonometry and vocabulary (columns: Question, Option A–D, Correct Answer).
- **Answering:** turning the ball moves a white circle between A–D. A press submits:
  - A smiley appears: smiling if right, a flat mouth if wrong.
  - If wrong, an orange circle marks the right answer.
  - After two seconds the next question comes up.
- **Streak:** the smiley grows 50 px with every right answer in a row and goes back to its starting size after a wrong one.
- **Colour:** the background moves through blue, red, purple, green and pink with each question.
- **Subject:** while in subject select, the box in the lower right shows the subject being picked.

## Versions

| Date | Sketch | What changed |
| --- | --- | --- |
| 6 Oct 2024 | `history/2024_10_06_math_button` | Midterm: one button, math questions over serial |
| 14 Nov 2024 | `history/2024_11_14_encoder_oled` | Rotary encoder added, read with interrupts (OLED libraries included but not used yet) |
| 2 Dec 2024 | `study_ball_serial` | Press/hold timing, over USB serial to p5.serialport |
| 7–9 Dec 2024 | `history/2024_12_07_ble_first`, `2024_12_09_ble`, `2024_12_09_ble_test` | Subject select (hold), and moving from the cable to Bluetooth LE |
| 15 Dec 2024 | `study_ball_ble` | Show version: string characteristic, "just turned" flag |
