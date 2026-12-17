# Roadmap

## Next
- **Character in the demo:** the eyes-only animations from the character board (https://claude.ai/artifact/BrYHJsBQBAdM5aGxDEPifW) replace the orange smiley pop-up; lit ribs become the streak counter
- Test v2 with the real ball over Bluetooth; listen through the sounds
- Fix the question-set answer keys (geometry surface-area key, all-A trigonometry, the precalculus row without a letter, garbled precalculus LaTeX)
- Host the demo for a portfolio link (Vercel or GitHub Pages)
- First-run tip that points out the hold / S key

## Later
- **Colourways:** a ball colour picker in the demo (the character matches the cap), once more ball colours exist
- **Pass-the-ball group mode:** players take turns with the ball, with a scoreboard (the write-up pitches group study)
- **Subject ladder:** arithmetic → algebra → precalculus → trigonometry → calculus; mastering one opens the next
- **Explanations:** a CSV column shown after a wrong answer
- **Shot clock mode** (optional, never the default): a clock on each question that shows how long you have left to answer. The time allowed depends on how hard the question is, so difficulty has to be assessed first:
  - add a `Difficulty` column to the CSVs (e.g. 1–3), set from reading length, how many steps the working takes, and the subject's level (arithmetic → calculus)
  - turn difficulty into seconds (a base time plus reading time, more for harder questions)
  - later, tune the times from real answer times (median time to a right answer per question)
  - fits the ball: a ticking sound and a ring draining around the ball; a miss on time counts as wrong and the question comes back as usual
- Set up versioning (`vinit`)
