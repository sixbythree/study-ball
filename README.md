# Study Ball

A study device you hold in your hand. Turn the top half to choose an answer, press it down to submit, and hold it down to change subject. An Arduino inside reads a rotary encoder and a push button and sends what you do over Bluetooth LE to a p5.js quiz in the browser, which asks the questions and keeps score. There are 699 multiple-choice questions in seven subjects. Everything sits in a 110 mm 3D-printed sphere designed in Shapr3D.

It was made with the students Samuel was tutoring in mind: a way to practise a topic without having to come up with the practice problems on the spot. It started as a button that asked math questions (the midterm "Study Button", October 2024) and became a ball for the final. It was shown at the ITP Winter Show on 15 December 2024. Built in fall 2024 for Introduction to Physical Computing and ICM at NYU ITP.

| Folder | What's in it |
| --- | --- |
| [firmware/study_ball_ble](firmware/study_ball_ble/) | The final sketch (15 December 2024, the Winter Show version): reads the encoder and button and streams the state over Bluetooth LE as a "Study Ball" peripheral. |
| [firmware/study_ball_serial](firmware/study_ball_serial/) | The wired version (2 December 2024): the same input logic sent over USB serial. |
| [firmware/history](firmware/history/) | Earlier sketches by date: the midterm math button (Oct 6), encoder + OLED test (Nov 14), the first Bluetooth versions and a Bluetooth test (Dec 7–9). |
| [app/study_ball_ble](app/study_ball_ble/) | The quiz shown at the Winter Show: p5.js + p5.ble (Web Bluetooth), seven question sets as CSV. |
| [app/study_ball_demo](app/study_ball_demo/) | Study Ball v2, built on the show quiz in p5.js: rounds of 10 with stars, missed questions that come back (and a mastery meter per subject), a streak multiplier, XP and levels, and an on-screen ball that turns, clicks and sinks with the real one. Plays without the ball (keyboard, mouse or touch); **Connect ball** still works over Bluetooth. |
| [app/study_ball_serial](app/study_ball_serial/) | The quiz's serial beta (5 December 2024), using p5.serialport. |
| [hardware](hardware/) | STL files for the final ball (top cap, bottom cap, rotation ring) and the midterm button. |
| [docs](docs/) | Write-up ([typed](docs/writeup.md), [handwritten PDF](docs/study-ball-write-up.pdf)), [how it works](docs/how-it-works.md), the [project description](docs/description.md), concept and section sketches (PDF) and a [list of the media](docs/media.md). |
| [original](original/) | Build and show photos (`photos/`), sketches and diagrams (`drawings/`), Shapr3D renders (`renders/`) and clips (`videos/`, 720p) from fall 2024. |

## Running it

**Ball**
1. Arduino IDE library: ArduinoBLE.
2. Open `firmware/study_ball_ble/study_ball_ble.ino` and upload it to the board. The encoder goes on pins 15 and 19, the button on pin 5 (all with internal pull-ups).

**Quiz**
1. Serve `app/study_ball_ble/` from a local web server (for example `npx serve app/study_ball_ble`) and open it in Chrome, which supports Web Bluetooth.
2. Click **Connect** and pick "Study Ball".
3. The show version also played a song (ford., "The Color of Nothing") on click. The track is not included here. Put an MP3 with the file name `sketch.js` expects in the folder, or remove the `loadSound` line in `preload()`.

**Demo without the ball**
1. Serve `app/study_ball_demo/` (for example `npx serve app/study_ball_demo`) and open it in any browser.
2. Arrow keys turn, Space presses, hold Space to change subject. On a phone, tap an answer and tap again to submit. Progress is saved in the browser.
3. To use the real ball, click **Connect the ball** in Chrome or Edge.

By [Samuel Oge](https://samuel-oge.com). Shown here as portfolio work.
