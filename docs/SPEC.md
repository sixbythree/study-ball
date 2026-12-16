# Spec: Study Ball v2 (quiz demo)

`app/study_ball_demo/`, a p5.js page. For the ball, the firmware and the Winter Show quiz, see `how-it-works.md`.

## Screens

| Screen | What's on it | Press | Hold / S |
| --- | --- | --- | --- |
| Subjects | Seven subjects in a ring around the ball, each with a mastery bar; the chosen subject's question count, mastery, number to review, best stars | Start (or resume the paused round) | — (Esc: back to the round) |
| Play | Subject pill, progress dots, streak + multiplier, level; question; options A–D with the white circle; the ball | Submit (no answer chosen: show the answer) / next | Subjects |
| Results | Title, 1–3 stars, right first time, best streak, XP, mastery bar (before → after), review note | Play again | Subjects |

## Input

All input arrives as the firmware's message (`button counter spin turned   held   idle`) from the keyboard ball or the real ball, then goes through `BallInterpreter`:
- **Turn**: the counter changed with the mode unchanged. A step of ±1 is worked out from the counter's range (4 or 7), so only the change counts, not the value.
- **Press**: the button went 0 → 1 with a hold under 300 ms, and the press neither started nor ended subject select.
- **Subject open / close**: the spin digit goes 0 → 1 / 1 → 0.
- **Hold ring**: while the button is down outside subject select, the ring shows hold ÷ 500 ms.

Keyboard: ↑↓ / ←→ turn; Space or Enter press; hold Space, or S, opens subjects; 1–7 pick a subject; Esc goes back; M mutes. Mouse/touch: tap an option to select it, tap it again to submit; tap a subject, tap again to start; press and hold the ball; tap the subject pill for subjects.

## Rounds and repetition

- 10 questions a round: up to 4 to review (missed before, lowest box first), then new questions in CSV order (roughly easy to hard), then the least-known of the rest. The order is two new questions, then one review.
- Each question has a box, saved per subject: a first answer right → 3 (counts as mastered), right on a later round → +1 (max 5), wrong or shown → 0, right on the in-round retry → 1.
- A miss is put back into the round 3 questions later, once per question.
- Mastery = share of a subject's questions in box ≥ 3. "To review" = questions seen and in box < 3.
- Stars come from right-first-time out of 10: ≥ 9 → 3, ≥ 7 → 2, ≥ 4 → 1.

## Score

- Right: 10 XP × multiplier (×2 from a streak of 3, ×3 from 6), +5 if answered within 5 s; right on the retry: 5 XP.
- Levels: 100 XP to level 2, then 50 more for each level after.
- The smiley grows 9 % per answer in the streak (up to 8), and a ring is added at ×2 and ×3.

## Saved data

`localStorage`: `studyball.v2` = `{ xp, bestStreak, subjects: { [id]: { box: { [row]: n }, rounds, bestStars } } }`; `studyball.sound` = `on` / `off`.
