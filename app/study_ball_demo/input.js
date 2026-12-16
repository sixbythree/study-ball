// Study Ball: where the ball's input comes from.
//
// Everything arrives as the string the firmware sends (docs/how-it-works.md),
// for example "1201   0   1534":
//   1st digit  button: 1 up, 0 pressed
//   2nd digit  counter: 0-3 when answering, 0-6 in subject select
//   3rd digit  1 in subject select ("spin mode"), 0 when answering
//   4th digit  1 if the ball was just turned
//   then       how long the button was last held, and how long it sat idle before that (ms)
//
// Two sources write it:
//   KeyboardBall  the keyboard (or mouse/touch) playing the ball; the default
//   BallLink      the real ball over Web Bluetooth (p5.ble), when connected
// BallInterpreter turns the stream of messages into game events.

const SERVICE_UUID = "4beab14c-1b6e-4b7c-9eaa-fc4185257b6b";

// Timings from firmware/study_ball_ble
const SHORT_PRESS_MS = 300; // released sooner than this: a short press
const HOLD_MS = 500; // held longer than this: subject select

let latestData = null; // the latest message, whichever source it came from
let source = "keyboard"; // "keyboard" or "ball"

// ---------------------------------------------------------------------------
// Keyboard ball: arrow keys turn, Space presses, holding Space is a long hold.
// Keeps the same state as the firmware and writes the same message.
// ---------------------------------------------------------------------------
class KeyboardBall {
  constructor() {
    this.down = false;
    this.counter = 0;
    this.spinMode = 0;
    this.holdTime = 0;
    this.idleTime = 0;
    this.startPress = 0;
    this.endPress = 0;
    this.turnedUntil = 0;
    setInterval(() => this.tick(), 16);
  }

  turn(step) {
    const range = this.spinMode ? 7 : 4;
    this.counter = (((this.counter + step) % range) + range) % range;
    this.turnedUntil = performance.now() + 100;
    this.emit();
  }

  press() {
    if (this.down) return;
    this.down = true;
    this.startPress = performance.now();
    this.idleTime = Math.round(this.startPress - this.endPress);
    this.holdTime = 0;
    this.emit();
  }

  release() {
    if (!this.down) return;
    const now = performance.now();
    this.down = false;
    this.endPress = now;
    this.holdTime = Math.round(now - this.startPress);
    // Like changeMode() in the firmware: decided on release, once the hold time is known.
    // A short press leaves subject select (and the counter goes back into 0-3).
    if (this.holdTime < SHORT_PRESS_MS && this.spinMode) {
      this.spinMode = 0;
      if (this.counter > 3) this.counter = 0;
    }
    this.emit();
  }

  // Keyboard shortcut for the long hold: straight into subject select...
  enterSubjects() {
    if (this.spinMode) return;
    this.spinMode = 1;
    this.emit();
  }

  // ...and out again, like the short press that leaves it on the ball
  leaveSubjects() {
    if (!this.spinMode) return;
    this.spinMode = 0;
    if (this.counter > 3) this.counter = 0;
    this.emit();
  }

  // Let go without it counting as a press (the window lost focus mid-press).
  cancel() {
    if (!this.down) return;
    this.down = false;
    this.endPress = performance.now();
    this.holdTime = Math.max(this.holdTime, SHORT_PRESS_MS);
    this.emit();
  }

  tick() {
    if (this.down) {
      this.holdTime = Math.round(performance.now() - this.startPress);
      if (this.holdTime > HOLD_MS && !this.spinMode) this.spinMode = 1;
    }
    this.emit();
  }

  message() {
    const button = this.down ? 0 : 1;
    const turned = performance.now() < this.turnedUntil ? 1 : 0;
    return `${button}${this.counter}${this.spinMode}${turned}   ${this.holdTime}   ${this.idleTime}`;
  }

  emit() {
    receive(this.message(), "keyboard");
  }
}

// ---------------------------------------------------------------------------
// The real ball over Web Bluetooth (Chrome / Edge, on https or localhost).
// Reads the characteristic over and over, as the show version did.
// ---------------------------------------------------------------------------
const BallLink = {
  ble: null,
  characteristic: null,
  connected: false,

  available() {
    return typeof p5ble !== "undefined" && !!navigator.bluetooth;
  },

  connect() {
    if (!this.available()) return;
    this.ble = this.ble || new p5ble();
    setStatus("Pick “Study Ball” in the list…");
    this.ble.connect(SERVICE_UUID, (error, characteristics) => {
      if (error || !characteristics || !characteristics.length) {
        console.log("Bluetooth:", error);
        setStatus("");
        return;
      }
      this.characteristic = characteristics[0];
      this.connected = true;
      source = "ball";
      interpreter.reset();
      this.ble.onDisconnected(() => this.lost("The ball disconnected"));
      setStatus("Ball connected");
      updateConnectButton();
      this.read();
    });
  },

  read() {
    if (!this.connected) return;
    this.ble.read(this.characteristic, "string", (error, value) => {
      if (!this.connected) return;
      if (error) {
        console.log("Bluetooth read:", error);
        this.lost("Lost the ball");
        return;
      }
      if (value) receive(value, "ball");
      this.read();
    });
  },

  disconnect() {
    if (!this.connected) return;
    this.connected = false;
    this.ble.disconnect();
    this.lost("");
  },

  lost(text) {
    this.connected = false;
    source = "keyboard";
    interpreter.reset();
    setStatus(text);
    updateConnectButton();
  },
};

// ---------------------------------------------------------------------------
// Messages -> game events. Works the same for both sources, and for the
// firmware's habit of reporting "pressed" for the whole time the button is down:
// a press only counts once the button comes back up, and only if it was short
// and didn't start or end subject select.
// ---------------------------------------------------------------------------
function parseMessage(msg) {
  if (!msg) return null;
  const parts = String(msg).trim().split(/\s+/);
  const d = parts[0] || "";
  if (d.length < 3) return null;
  return {
    button: d[0] === "0" ? 0 : 1,
    counter: parseInt(d[1], 10) || 0,
    spin: d[2] === "1" ? 1 : 0,
    turned: d[3] === "1" ? 1 : 0,
    hold: parseInt(parts[1], 10) || 0,
    idle: parseInt(parts[2], 10) || 0,
  };
}

class BallInterpreter {
  constructor() {
    this.prev = null;
    this.now = null;
    this.pressSpin = 0; // spin mode when the current press started
  }

  reset() {
    this.prev = null;
  }

  // 0-1 while a press is heading for a hold (drawn as a ring around the ball)
  holdProgress() {
    const m = this.now;
    if (!m || m.button !== 0 || m.spin || this.pressSpin) return 0;
    return Math.min(1, m.hold / HOLD_MS);
  }

  isDown() {
    return !!this.now && this.now.button === 0;
  }

  feed(msg) {
    const m = parseMessage(msg);
    if (!m) return;
    const p = this.prev;
    this.prev = m;
    this.now = m;
    if (!p) return;

    // Turning: the counter moved while the mode stayed the same
    if (m.counter !== p.counter && m.spin === p.spin) {
      const range = m.spin ? 7 : 4;
      let step = m.counter - p.counter;
      if (step > range / 2) step -= range;
      if (step < -range / 2) step += range;
      if (step) callGame("onBallTurn", step);
    }

    if (p.button === 1 && m.button === 0) {
      this.pressSpin = p.spin;
      callGame("onBallDown");
    }

    if (p.spin === 0 && m.spin === 1) callGame("onSubjectOpen");

    if (p.button === 0 && m.button === 1) {
      callGame("onBallUp");
      if (!this.pressSpin && !p.spin && !m.spin && m.hold < SHORT_PRESS_MS) {
        callGame("onBallPress");
      }
    }

    if (p.spin === 1 && m.spin === 0) callGame("onSubjectClose");
  }
}

function callGame(name, arg) {
  if (!window.__studyBallReady) return;
  if (typeof window[name] === "function") window[name](arg);
}

const interpreter = new BallInterpreter();

function receive(msg, from) {
  if (from !== source) return;
  latestData = msg;
  interpreter.feed(msg);
}

const keyboardBall = new KeyboardBall();

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------
const TURN_KEYS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  Sound.unlock();
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault(); // no page scroll, no button click
    if (source === "keyboard" && !e.repeat) keyboardBall.press();
  } else if (e.key in TURN_KEYS) {
    e.preventDefault();
    if (source === "keyboard") keyboardBall.turn(TURN_KEYS[e.key]);
  } else if (e.key === "m" || e.key === "M") {
    toggleSound();
  } else if (e.key === "s" || e.key === "S") {
    callGame("shortcutSubjects"); // the hold, without holding
  } else if (e.key === "Escape") {
    callGame("shortcutBack");
  } else if (/^[1-7]$/.test(e.key)) {
    callGame("shortcutSubject", parseInt(e.key, 10) - 1);
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    if (source === "keyboard") keyboardBall.release();
  }
});

window.addEventListener("blur", () => keyboardBall.cancel());

// ---------------------------------------------------------------------------
// Buttons over the canvas
// ---------------------------------------------------------------------------
function setStatus(text) {
  document.getElementById("status").textContent = text;
}

function updateConnectButton() {
  const button = document.getElementById("connect");
  if (!BallLink.available()) {
    button.disabled = true;
    button.title = "Bluetooth needs Chrome or Edge";
    return;
  }
  button.disabled = false;
  button.classList.toggle("on", BallLink.connected);
  button.querySelector("span").textContent = BallLink.connected ? "Disconnect" : "Connect ball";
}

document.getElementById("connect").addEventListener("click", (e) => {
  e.currentTarget.blur(); // keep Space for the game
  Sound.unlock();
  if (BallLink.connected) BallLink.disconnect();
  else BallLink.connect();
});

document.getElementById("sound").addEventListener("click", (e) => {
  e.currentTarget.blur();
  toggleSound();
});

function toggleSound() {
  Sound.setOn(!Sound.on);
  document.getElementById("sound").classList.toggle("off", !Sound.on);
}

updateConnectButton();
document.getElementById("sound").classList.toggle("off", !Sound.on);
