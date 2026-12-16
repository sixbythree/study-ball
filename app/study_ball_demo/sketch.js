// Study Ball, v2 of the quiz (p5.js).
//
// Built on the Winter Show version (app/study_ball_ble, Dec 2024) and keeping its
// look: a bold colour per question (blue, red, purple, green, pink), the white
// circle that picks an answer, the orange circle on the right answer, and the
// orange smiley that grows with every right answer in a row.
//
// New in v2:
// - rounds of 10 with a results screen and stars
// - repetition: missed questions come back later in the roundState and next session,
//   and each subject has a mastery meter (saved in the browser)
// - a visible streak with a multiplier, XP and levels
// - the ball on screen: turns, clicks and sinks with the real one (or the keyboard)
//
// Input arrives as ball events from input.js: onBallTurn, onBallDown, onBallUp,
// onBallPress, onSubjectOpen, onSubjectClose.

const COLORS = ["#1f3bff", "#ff3b30", "#7b2cbf", "#12a150", "#ff6fb5"];
const SUBJECT_BG = "#1f3bff";
const ORANGE = "#ffa500";
const SUBJECTS = [
  { id: "algebra", name: "Algebra" },
  { id: "arithmetic", name: "Arithmetic" },
  { id: "calculus", name: "Calculus" },
  { id: "geometry", name: "Geometry" },
  { id: "precalculus", name: "Precalculus" },
  { id: "trigonometry", name: "Trigonometry" },
  { id: "vocabulary", name: "Vocabulary" },
];
const LETTERS = ["A", "B", "C", "D"];
const ROUND_SIZE = 10;
const RETRY_GAP = 3; // a missed question comes back this many questions later
const KNOWN_BOX = 3; // repetition box from which a question counts as mastered
const STORE_KEY = "studyball.v2";

let rawTables = [];
let questions = {}; // subject id -> [{ text, options, ans }]
let store;

let screen = "subjects"; // subjects | play | results
let subjectIdx = 0;
let returnTo = null; // the screen to go back to when subject select was opened mid-roundState
let roundState = null;
let q = null; // the question on screen
let sel = null; // chosen answer 0-3, null until the ball is turned
let phase = "answer"; // answer | reveal
let lastRight = false;
let advanceTimer = null;
let streak = 0;
let colorIndex = 0;

// animation state
let bg, bgTarget;
const ball = { angle: -45, vel: 0, target: -45, press: 0 };
let circleY = null;
let circleAlpha = 0;
let smileyPop = 0;
let shakeAt = -9999;
let qAppear = 0;
let resultsAt = 0;
let particles = [];
let floaters = [];
let toast = null;
let holdReadyPlayed = false;
let labelScale = SUBJECTS.map(() => 1);
let chips = { turn: 0, press: 0, hold: 0 };
let mouseOnBall = false;
let hits = { ball: null, options: [], labels: [], pill: null };
let L; // layout for this frame

// ---------------------------------------------------------------------------
// p5
// ---------------------------------------------------------------------------
function preload() {
  for (const s of SUBJECTS) rawTables.push(loadTable(s.id + ".csv", "csv", "header"));
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  angleMode(DEGREES);
  textFont("Nunito");
  SUBJECTS.forEach((s, i) => (questions[s.id] = tableToQuestions(rawTables[i])));
  store = loadStore();
  bg = color(SUBJECT_BG);
  bgTarget = color(SUBJECT_BG);
  setPointer(0);
  window.__studyBallReady = true;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  animate();
  L = layout();
  hits = { ball: null, options: [], labels: [], pill: null };

  background(bg);
  backdrop();

  if (screen === "subjects") drawSubjects();
  else if (screen === "play") drawPlay();
  else drawResults();

  drawParticles();
  drawFloaters();
  drawToast();
  drawFocusHint();
}

// ---------------------------------------------------------------------------
// Questions and saved progress
// ---------------------------------------------------------------------------
function tableToQuestions(table) {
  const list = [];
  for (const row of table.getRows()) {
    const text = row.getString("Question").replace(/^\s*\d+\.\s*/, "").trim();
    if (!text) continue;
    const options = ["Option A", "Option B", "Option C", "Option D"].map((k) => row.getString(k).trim());
    const key = row.getString("Correct Answer").trim();
    let ans = LETTERS.indexOf(key.toUpperCase());
    if (ans < 0) ans = options.findIndex((o) => o.toLowerCase() === key.toLowerCase());
    list.push({ text, options, ans });
  }
  return list;
}

function loadStore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && s.subjects) return s;
  } catch (e) {}
  return { xp: 0, bestStreak: 0, subjects: {} };
}

function saveStore() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch (e) {}
}

function subjectStore(id) {
  if (!store.subjects[id]) store.subjects[id] = { box: {}, rounds: 0, bestStars: 0 };
  return store.subjects[id];
}

function mastery(id) {
  const s = subjectStore(id);
  const n = questions[id].length || 1;
  let known = 0;
  for (const k in s.box) if (s.box[k] >= KNOWN_BOX) known++;
  return known / n;
}

function toReview(id) {
  const s = subjectStore(id);
  let n = 0;
  for (const k in s.box) if (s.box[k] < KNOWN_BOX) n++;
  return n;
}

function levelInfo(xp) {
  let level = 1;
  let need = 100;
  while (xp >= need) {
    xp -= need;
    level++;
    need = 100 + (level - 1) * 50;
  }
  return { level, into: xp, need };
}

function multiplier() {
  return streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
}

// A round: questions to review first (missed before), then new ones in order
// (the sets run roughly easy to hard), then the least-known of the rest.
function buildRound(id) {
  const s = subjectStore(id);
  const n = questions[id].length;
  const all = [...Array(n).keys()];
  const seen = (i) => s.box[i] !== undefined;

  const review = all.filter((i) => seen(i) && s.box[i] < KNOWN_BOX).sort((a, b) => s.box[a] - s.box[b]);
  const fresh = all.filter((i) => !seen(i));
  const known = shuffle(all.filter((i) => seen(i) && s.box[i] >= KNOWN_BOX)).sort((a, b) => s.box[a] - s.box[b]);

  const revs = review.slice(0, 4);
  const news = fresh.slice(0, ROUND_SIZE - revs.length);
  let extra = review.slice(4).concat(known);
  while (revs.length + news.length < ROUND_SIZE && extra.length) news.push(extra.shift());

  // mix the reviews in: two new, one review, ...
  const order = [];
  while (news.length || revs.length) {
    if (news.length) order.push({ qi: news.shift(), review: false });
    if (news.length) order.push({ qi: news.shift(), review: false });
    if (revs.length) order.push({ qi: revs.shift(), review: true });
  }
  return order.map((o) => ({ ...o, retry: false, result: null }));
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------
function startRound(id) {
  clearTimeout(advanceTimer);
  subjectIdx = SUBJECTS.findIndex((s) => s.id === id);
  roundState = {
    subject: id,
    queue: buildRound(id),
    pos: 0,
    firstRight: 0,
    firstTotal: 0,
    xp: 0,
    bestStreak: streak,
    masteryBefore: mastery(id),
    done: false,
  };
  roundState.firstTotal = roundState.queue.length;
  screen = "play";
  returnTo = null;
  showQuestion();
}

function showQuestion() {
  const item = roundState.queue[roundState.pos];
  const src = questions[roundState.subject][item.qi];
  q = { ...src, item, start: millis() };
  sel = null;
  phase = "answer";
  qAppear = 0;
  smileyPop = 0;
  circleAlpha = 0;
  colorIndex = (colorIndex + 1) % COLORS.length;
  bgTarget = color(COLORS[colorIndex]);
  setPointer(-45); // resting between D and A until the ball is turned
}

function submit() {
  phase = "reveal";
  const item = q.item;
  const s = subjectStore(roundState.subject);
  const right = sel !== null && sel === q.ans;
  lastRight = right;
  smileyPop = 0;

  if (right) {
    streak++;
    roundState.bestStreak = max(roundState.bestStreak, streak);
    store.bestStreak = max(store.bestStreak || 0, streak);
    const mult = multiplier();
    const quick = !item.retry && millis() - q.start < 5000;
    let gain = item.retry ? 5 : 10 * mult;
    if (quick) gain += 5;
    if (!item.retry) roundState.firstRight++;

    const box = s.box[item.qi];
    s.box[item.qi] = item.retry ? 1 : box === undefined ? KNOWN_BOX : min(5, box + 1);
    item.result = "right";

    addXP(gain);
    const sx = L.bx;
    const sy = L.by - L.ballR * 1.15;
    floatText("+" + gain + " XP", sx, sy, 255);
    if (mult > 1) floatText("×" + mult + " streak", sx, sy + 30, 255, 220);
    if (quick) floatText("Quick!", sx, sy + 58, 255, 380);
    confetti(L.bx, L.by, 22 * mult);
    Sound.correct(mult);
    advanceTimer = setTimeout(next, 1700);
  } else {
    streak = 0;
    s.box[item.qi] = 0;
    item.result = sel === null ? "skip" : "wrong";
    shakeAt = millis();
    if (!item.retry) {
      const at = min(roundState.queue.length, roundState.pos + 1 + RETRY_GAP);
      roundState.queue.splice(at, 0, { qi: item.qi, review: false, retry: true, result: null });
      floatText("↻ comes back soon", L.bx, L.by - L.ballR * 1.15, 255);
    }
    Sound.wrong();
    advanceTimer = setTimeout(next, 3200);
  }
  saveStore();
}

function next() {
  clearTimeout(advanceTimer);
  if (screen !== "play" || phase !== "reveal") return;
  roundState.pos++;
  if (roundState.pos >= roundState.queue.length) finishRound();
  else showQuestion();
}

function finishRound() {
  const s = subjectStore(roundState.subject);
  const ratio = roundState.firstRight / max(1, roundState.firstTotal);
  roundState.stars = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.4 ? 1 : 0;
  roundState.masteryAfter = mastery(roundState.subject);
  roundState.missed = roundState.queue.filter((it) => !it.retry && it.result !== "right").length;
  roundState.done = true;
  s.rounds++;
  s.bestStars = max(s.bestStars, roundState.stars);
  saveStore();
  screen = "results";
  resultsAt = millis();
  smileyPop = 0;
  setPointer(0);
  Sound.roundEnd(roundState.stars);
  if (roundState.stars >= 2) confetti(width / 2, height * 0.3, 90);
}

function addXP(gain) {
  const before = levelInfo(store.xp).level;
  store.xp += gain;
  roundState.xp += gain;
  const after = levelInfo(store.xp).level;
  if (after > before) {
    toast = { text: "Level " + after + "!", at: millis() };
    Sound.levelUp();
  }
}

function openSubjects() {
  clearTimeout(advanceTimer);
  returnTo = screen;
  screen = "subjects";
  if (roundState) subjectIdx = SUBJECTS.findIndex((s) => s.id === roundState.subject);
  bgTarget = color(SUBJECT_BG);
  setPointer((subjectIdx * 360) / 7);
  Sound.open();
}

function startOrResume() {
  const id = SUBJECTS[subjectIdx].id;
  if (returnTo === "play" && roundState && !roundState.done && roundState.subject === id) {
    screen = "play";
    returnTo = null;
    bgTarget = color(COLORS[colorIndex]);
    setPointer(sel === null ? -45 : sel * 90);
    if (phase === "reveal") advanceTimer = setTimeout(next, 900);
    return;
  }
  startRound(id);
}

// ---------------------------------------------------------------------------
// Ball events (from input.js)
// ---------------------------------------------------------------------------
function onBallTurn(step) {
  chips.turn = 1;
  Sound.tick();
  if (screen === "subjects") {
    subjectIdx = (subjectIdx + step + 7 * 10) % 7;
    ball.target += (step * 360) / 7;
  } else if (screen === "play" && phase === "answer") {
    if (sel === null) {
      sel = step > 0 ? 0 : 3;
      ball.target += step > 0 ? 45 : -45;
    } else {
      sel = (sel + step + 40) % 4;
      ball.target += step * 90;
    }
  } else {
    ball.target += step * 90;
  }
}

function onBallDown() {
  chips.press = 1;
  Sound.down();
}

function onBallUp() {
  Sound.up();
}

function onBallPress() {
  if (screen === "subjects") startOrResume();
  else if (screen === "play") phase === "answer" ? submit() : next();
  else if (screen === "results") startRound(roundState.subject);
}

function onSubjectOpen() {
  chips.hold = 1;
  if (screen !== "subjects") openSubjects();
}

function onSubjectClose() {
  if (screen === "subjects") startOrResume();
}

// ---------------------------------------------------------------------------
// Shortcuts for the hold (S, Esc, 1-7, or clicking the subject name).
// With the keyboard ball they go through its subject mode, so the message
// stays the same as the ball's.
// ---------------------------------------------------------------------------
function shortcutSubjects() {
  if (screen === "subjects") {
    confirmSubjects();
    return;
  }
  chips.hold = 1;
  if (source === "keyboard") keyboardBall.enterSubjects();
  else openSubjects();
}

function confirmSubjects() {
  if (source === "keyboard" && keyboardBall.spinMode) keyboardBall.leaveSubjects();
  else startOrResume();
}

// Esc: back to the round, same subject
function shortcutBack() {
  if (screen !== "subjects" || !returnTo || !roundState) return;
  subjectIdx = SUBJECTS.findIndex((s) => s.id === roundState.subject);
  if (returnTo === "results") {
    // nothing to resume: just go back to the results
    if (source === "keyboard" && keyboardBall.spinMode) {
      keyboardBall.spinMode = 0;
      if (keyboardBall.counter > 3) keyboardBall.counter = 0;
      interpreter.reset();
      keyboardBall.emit();
    }
    screen = "results";
    returnTo = null;
    bgTarget = color(COLORS[colorIndex]);
    return;
  }
  confirmSubjects();
}

// 1-7: pick that subject (opening subject select if needed)
function shortcutSubject(i) {
  if (screen !== "subjects") shortcutSubjects();
  let step = i - subjectIdx;
  if (step > 3) step -= 7;
  if (step < -3) step += 7;
  if (step) onBallTurn(step);
}

// ---------------------------------------------------------------------------
// Mouse and touch (for people without a ball or a keyboard)
// ---------------------------------------------------------------------------
function mousePressed(e) {
  if (e && e.target && e.target.tagName !== "CANVAS") return;
  Sound.unlock();

  if (hits.pill && inside(hits.pill)) {
    shortcutSubjects();
    return false;
  }

  if (hits.ball && dist(mouseX, mouseY, hits.ball.x, hits.ball.y) < hits.ball.r) {
    if (source === "keyboard") {
      mouseOnBall = true;
      keyboardBall.press();
    }
    return false;
  }

  if (screen === "play") {
    if (phase === "reveal") {
      next();
      return false;
    }
    const i = hits.options.findIndex((h) => inside(h));
    if (i >= 0) {
      if (sel === i) {
        submit();
      } else {
        sel = i;
        setPointer(i * 90);
        Sound.tick();
      }
    }
  } else if (screen === "subjects") {
    const i = hits.labels.findIndex((h) => inside(h));
    if (i >= 0) {
      if (i === subjectIdx) startOrResume();
      else {
        let step = i - subjectIdx;
        if (step > 3) step -= 7;
        if (step < -3) step += 7;
        onBallTurn(step);
      }
    }
  } else if (screen === "results") {
    startRound(roundState.subject);
  }
  return false;
}

function mouseReleased() {
  if (mouseOnBall) {
    mouseOnBall = false;
    keyboardBall.release();
  }
}

function inside(h) {
  return mouseX >= h.x && mouseX <= h.x + h.w && mouseY >= h.y && mouseY <= h.y + h.h;
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------
function animate() {
  const dt = min(deltaTime || 16, 50) / 16.67;

  bg = lerpColor(bg, bgTarget, 0.08 * dt);

  // The cap snaps into each detent with a little overshoot
  ball.vel += (ball.target - ball.angle) * 0.2 * dt;
  ball.vel *= pow(0.62, dt);
  ball.angle += ball.vel * dt;
  ball.press = lerp(ball.press, interpreter.isDown() ? 1 : 0, 0.35 * dt);

  const hp = interpreter.holdProgress();
  if (hp >= 1 && !holdReadyPlayed) {
    holdReadyPlayed = true;
    Sound.holdReady();
  }
  if (hp === 0) holdReadyPlayed = false;

  qAppear = min(1, qAppear + 0.07 * dt);
  smileyPop = min(1, smileyPop + 0.06 * dt);
  circleAlpha = lerp(circleAlpha, sel === null ? 0 : 255, 0.3 * dt);
  for (const k in chips) chips[k] = max(0, chips[k] - 0.03 * dt);
  for (let i = 0; i < 7; i++) {
    labelScale[i] = lerp(labelScale[i], i === subjectIdx ? 1.12 : 1, 0.25 * dt);
  }
}

function setPointer(angle) {
  ball.target = angle + 360 * Math.round((ball.target - angle) / 360);
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
function layout() {
  const w = width;
  const h = height;
  const land = w >= h * 1.1 && w >= 720;
  const pad = constrain(min(w, h) * 0.05, 18, 56);
  const hudH = land ? constrain(h * 0.1, 60, 84) : 92;
  const o = { w, h, land, pad, hudH };
  if (land) {
    o.ballR = min(w * 0.12, h * 0.2);
    o.bx = w - pad - o.ballR * 1.6;
    o.by = hudH + (h - hudH) * 0.47;
    o.cx = pad * 1.4;
    o.cw = o.bx - o.ballR * 1.7 - o.cx;
    o.top = hudH + pad * 0.5;
    o.bottom = h - 70;
  } else {
    o.ballR = min(w * 0.17, h * 0.085);
    o.bx = w / 2;
    o.by = h - 112 - o.ballR;
    o.cx = pad;
    o.cw = w - pad * 2;
    o.top = hudH + 12;
    o.bottom = o.by - o.ballR * 1.45;
  }
  return o;
}

function ink(a = 255) {
  return bgIsLight() ? color(17, 17, 17, a) : color(255, 255, 255, a);
}

function bgIsLight() {
  return red(bg) * 0.299 + green(bg) * 0.587 + blue(bg) * 0.114 > 165;
}

function backdrop() {
  // Soft rings around the ball, like ripples from where you hold it
  push();
  noFill();
  const x = screen === "subjects" ? width / 2 : L.bx;
  const y = screen === "subjects" ? subjectsGeom().cy : L.by;
  for (let i = 1; i <= 4; i++) {
    stroke(255, 255, 255, 14 - i * 2);
    strokeWeight(2);
    circle(x, y, L.ballR * (2.6 + i * 1.5) + sin(frameCount * 1.2 + i * 40) * 6);
  }
  pop();
}

// ---------------------------------------------------------------------------
// Play screen
// ---------------------------------------------------------------------------
function drawPlay() {
  drawHUD();

  const item = q.item;
  const appear = easeOutCubic(qAppear);
  const qSize = L.land ? constrain(L.cw * 0.05, 22, 40) : constrain(width * 0.058, 19, 28);

  push();
  translate(0, (1 - appear) * 18);

  // centre the question and options in the space there is
  textStyle(BOLD);
  textSize(qSize);
  const nLines = wrapLines(q.text, L.cw).length;
  const hasTag = item.retry || item.review;
  const blockH = (hasTag ? 36 : 0) + nLines * qSize * 1.25 + qSize * 0.8 + 4 * qSize * 2.6;
  const spare = max(0, L.bottom - L.top - blockH);

  // tag line
  let y = L.top + spare * 0.4;
  textStyle(BOLD);
  textSize(13);
  textAlign(LEFT, TOP);
  const tags = [];
  if (item.retry) tags.push("↻ Try it again");
  else if (item.review) tags.push("↻ Review: missed last time");
  let tx = L.cx;
  for (const t of tags) {
    const tw = textWidth(t) + 20;
    noStroke();
    fill(255, 255, 255, 230 * appear);
    rect(tx, y, tw, 24, 12);
    fill(red(bg), green(bg), blue(bg), 255 * appear);
    text(t, tx + 10, y + 5);
    tx += tw + 8;
  }
  if (tags.length) y += 36;

  // question
  textSize(qSize);
  textStyle(BOLD);
  const lines = wrapLines(q.text, L.cw);
  fill(red(ink()), green(ink()), blue(ink()), 255 * appear);
  noStroke();
  textLeading(qSize * 1.25);
  for (const line of lines) {
    text(line, L.cx, y);
    y += qSize * 1.25;
  }
  pop();

  // options
  const start = y + qSize * 0.8;
  const rowH = min(qSize * 2.6, (L.bottom - start) / 4);
  const r = constrain(rowH * 0.34, 16, 30);
  const optMax = min(qSize * 0.85, 30);
  const shake = max(0, 1 - (millis() - shakeAt) / 450);

  for (let i = 0; i < 4; i++) {
    const cy = start + rowH * (i + 0.5);
    const ccx = L.cx + r;
    let dx = 0;
    if (phase === "reveal" && i === sel && !lastRight) dx = sin(millis() * 2.2) * 9 * shake;
    const isAnswer = i === q.ans;
    const faded = phase === "reveal" && !isAnswer && i !== sel;
    const a = (faded ? 110 : 255) * appear;

    hits.options.push({ x: L.cx - 8, y: cy - rowH / 2, w: L.cw + 16, h: rowH });

    push();
    translate(dx, 0);
    // letter in a circle (the show version's circle, always there now, faint)
    if (phase === "reveal" && isAnswer && lastRight) {
      noStroke();
      fill(255);
      circle(ccx, cy, r * 2);
      fill(bg);
    } else {
      noFill();
      stroke(red(ink()), green(ink()), blue(ink()), 70 * appear);
      strokeWeight(2);
      circle(ccx, cy, r * 2);
      noStroke();
      fill(red(ink()), green(ink()), blue(ink()), a);
    }
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    textSize(r * 0.95);
    text(LETTERS[i], ccx, cy + 1);

    // option text
    fill(red(ink()), green(ink()), blue(ink()), a);
    textAlign(LEFT, CENTER);
    textStyle(i === sel ? BOLD : NORMAL);
    const label = q.options[i];
    const maxW = L.cw - r * 2 - 20;
    fitTextSize(label, maxW, optMax);
    text(label, ccx + r + 18, cy + 1);

    // the right answer gets the orange circle when it was missed
    if (phase === "reveal" && isAnswer && !lastRight) {
      noFill();
      stroke(ORANGE);
      strokeWeight(5);
      circle(ccx, cy, r * 2 + 14 + sin(millis() * 0.6) * 2);
    }
    pop();
  }

  // the white answer circle slides between letters
  if (sel !== null) {
    const ty = start + rowH * (sel + 0.5);
    circleY = circleY === null ? ty : lerp(circleY, ty, 0.35);
    const dx = phase === "reveal" && !lastRight ? sin(millis() * 2.2) * 9 * shake : 0;
    push();
    noFill();
    stroke(255, circleAlpha);
    strokeWeight(5);
    circle(L.cx + r + dx, circleY, r * 2 + 14);
    pop();
  } else {
    circleY = null;
  }

  // the ball, and the smiley on reveal
  drawBall(L.bx, L.by, L.ballR, { ticks: 4, offset: 0, active: sel, streakGlow: true });
  if (phase === "reveal") {
    const size = L.ballR * 1.3 * (1 + 0.09 * min(streak, 8));
    drawSmiley(L.bx, L.by, size, lastRight, smileyPop, lastRight ? multiplier() : 1);
  }

  if (phase === "reveal") {
    drawHints([["space", "next"], ["S", "subjects", "hold"]], "Tap to continue");
  } else if (sel === null) {
    drawHints([["↑↓", "turn to choose", "turn"], ["space", "show answer", "press"], ["S", "subjects", "hold"]], "Tap an answer, tap again to submit");
  } else {
    drawHints([["↑↓", "turn", "turn"], ["space", "submit", "press"], ["S", "subjects", "hold"]], "Tap again to submit · tap the subject name to switch");
  }
}

function drawHUD() {
  const y = L.land ? L.hudH / 2 + 4 : 34;
  const s = SUBJECTS.find((x) => x.id === roundState.subject);

  // subject (the show version's box in the corner, as a pill)
  push();
  textStyle(BOLD);
  textSize(15);
  const tw = textWidth(s.name);
  noStroke();
  fill(255);
  rect(L.pad, y - 18, tw + 32, 36, 18);
  hits.pill = { x: L.pad, y: y - 18, w: tw + 32, h: 36 };
  fill(bg);
  textAlign(LEFT, CENTER);
  text(s.name, L.pad + 16, y + 1);
  pop();

  // progress dots
  const n = roundState.queue.length;
  const gap = min(22, (L.land ? width * 0.36 : width - L.pad * 2) / n);
  const dy = L.land ? y : y + 40;
  const x0 = width / 2 - (gap * (n - 1)) / 2;
  push();
  for (let i = 0; i < n; i++) {
    const it = roundState.queue[i];
    const x = x0 + i * gap;
    const c = ink();
    if (i === roundState.pos && screen === "play") {
      noFill();
      stroke(c);
      strokeWeight(2.5);
      circle(x, dy, 15 + sin(millis() * 0.4) * 2);
      noStroke();
      fill(c);
      circle(x, dy, 6);
    } else if (it.result === "right") {
      noStroke();
      fill(c);
      circle(x, dy, 11);
    } else if (it.result) {
      noStroke();
      fill(red(c), green(c), blue(c), 70);
      circle(x, dy, 11);
    } else {
      if (it.retry) {
        noFill();
        stroke(red(c), green(c), blue(c), 140);
        strokeWeight(1.5);
        circle(x, dy, 9);
      } else {
        noStroke();
        fill(red(c), green(c), blue(c), 90);
        circle(x, dy, 7);
      }
    }
  }
  pop();

  drawStatus(y);
}

// Streak and level, top right
function drawStatus(y) {
  push();
  const info = levelInfo(store.xp);
  let x = width - L.pad;
  const c = ink();

  // level
  textStyle(BOLD);
  textSize(13);
  const barW = L.land ? 90 : 64;
  textAlign(RIGHT, CENTER);
  noStroke();
  fill(red(c), green(c), blue(c), 60);
  rect(x - barW, y + 6, barW, 6, 3);
  fill(c);
  rect(x - barW, y + 6, barW * (info.into / info.need), 6, 3);
  text("Lv " + info.level, x, y - 8);
  fill(red(c), green(c), blue(c), L.land ? 170 : 0);
  textStyle(NORMAL);
  textSize(12);
  text(info.into + "/" + info.need, x - textWidth("Lv " + info.level) - 22, y - 8);
  x -= barW + 22;

  // streak: a small smiley with the count
  if (screen !== "subjects") {
    const mult = multiplier();
    if (mult > 1) {
      textStyle(BOLD);
      textSize(13);
      const t = "×" + mult;
      const tw = textWidth(t) + 16;
      fill(255);
      rect(x - tw, y - 12, tw, 24, 12);
      fill(bg);
      textAlign(CENTER, CENTER);
      text(t, x - tw / 2, y + 1);
      x -= tw + 8;
    }
    textStyle(BOLD);
    textSize(18);
    textAlign(RIGHT, CENTER);
    fill(c);
    text(streak, x, y + 1);
    x -= textWidth(String(streak)) + 18;
    miniSmiley(x, y, 26 + min(streak, 8) * 1.5);
  }
  pop();
}

// ---------------------------------------------------------------------------
// Subject select
// ---------------------------------------------------------------------------
function subjectsGeom() {
  const cx = width / 2;
  if (L.land) {
    const R = min(width, height) * 0.1;
    return { cx, cy: height * 0.54, R, ring: R * 2.6 };
  }
  const R = min(width * 0.15, height * 0.075);
  return { cx, cy: height * 0.5, R, ring: min(width * 0.33, R * 2.9) };
}

function drawSubjects() {
  const g = subjectsGeom();
  const sub = SUBJECTS[subjectIdx];
  const c = ink();

  // title
  push();
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  noStroke();
  fill(c);
  textSize(L.land ? 34 : 26);
  text("Study Ball", width / 2, L.land ? 26 : 22);
  fill(red(c), green(c), blue(c), 190);
  textStyle(NORMAL);
  textSize(L.land ? 16 : 14);
  text(
    source === "ball"
      ? "Turn the ball to pick a subject"
      : matchMedia("(pointer: coarse)").matches
      ? "No ball? Tap to play"
      : "No ball? The keyboard is the ball. Turn with ↑↓, press with Space",
    L.pad,
    L.land ? 70 : 58,
    width - L.pad * 2
  );
  pop();
  drawStatus(L.land ? 44 : 36);

  // subjects around the ball
  push();
  for (let i = 0; i < 7; i++) {
    const a = (i * 360) / 7;
    const lx = g.cx + sin(a) * g.ring;
    const ly = g.cy - cos(a) * g.ring;
    const s = SUBJECTS[i];
    const active = i === subjectIdx;
    const sc = labelScale[i];
    textStyle(BOLD);
    textSize((L.land ? 17 : 13) * sc);
    const tw = textWidth(s.name) + 26 * sc;
    const th = (L.land ? 36 : 30) * sc;
    hits.labels.push({ x: lx - tw / 2, y: ly - th / 2, w: tw, h: th + 14 });

    noStroke();
    if (active) {
      fill(255);
      rect(lx - tw / 2, ly - th / 2, tw, th, th / 2);
      fill(bg);
    } else {
      fill(255, 255, 255, 34);
      rect(lx - tw / 2, ly - th / 2, tw, th, th / 2);
      fill(c);
    }
    textAlign(CENTER, CENTER);
    text(s.name, lx, ly + 1);

    // mastery bar
    const m = mastery(s.id);
    const bw = min(tw - 16, 70);
    fill(255, 255, 255, 60);
    rect(lx - bw / 2, ly + th / 2 + 6, bw, 4, 2);
    fill(m > 0 ? ORANGE : color(255, 0));
    rect(lx - bw / 2, ly + th / 2 + 6, max(m > 0 ? 4 : 0, bw * m), 4, 2);
  }
  pop();

  drawBall(g.cx, g.cy, g.R, { ticks: 7, offset: 0, active: subjectIdx });

  // the chosen subject
  push();
  const s = subjectStore(sub.id);
  const m = mastery(sub.id);
  const rev = toReview(sub.id);
  const infoY = height - (L.land ? 96 : 150);
  textAlign(CENTER, CENTER);
  noStroke();
  fill(c);
  textStyle(BOLD);
  textSize(L.land ? 22 : 18);
  text(sub.name, width / 2, infoY);
  textStyle(NORMAL);
  textSize(14);
  fill(red(c), green(c), blue(c), 200);
  const bits = [questions[sub.id].length + " questions", Math.round(m * 100) + "% mastered"];
  if (rev) bits.push(rev + " to review");
  text(bits.join("  ·  "), width / 2, infoY + 26);
  drawStars(width / 2, infoY + 52, 9, s.bestStars, 255);
  pop();

  const resume = returnTo === "play" && roundState && !roundState.done && roundState.subject === sub.id;
  const subjectHints = [["↑↓", "turn", "turn"], ["1–7", "pick"], ["space", resume ? "resume" : "start", "press"]];
  if (returnTo && roundState) subjectHints.push(["esc", "back"]);
  drawHints(subjectHints, resume ? "Tap the subject again to resume" : "Tap a subject, tap again to start");
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------
function drawResults() {
  drawHUD();
  const t = (millis() - resultsAt) / 1000;
  const c = ink();
  const titles = ["Keep practising", "Good effort", "Great round!", "Perfect round!"];
  const cx = L.land ? L.cx + L.cw / 2 : width / 2;
  let y = L.top + (L.land ? 20 : 10);

  push();
  textAlign(CENTER, TOP);
  noStroke();
  fill(c);
  textStyle(BOLD);
  textSize(L.land ? 44 : 30);
  text(titles[roundState.stars], cx, y);
  y += L.land ? 78 : 52;

  // stars, one after another
  const starR = L.land ? 34 : 24;
  for (let i = 0; i < 3; i++) {
    const p = constrain((t - 0.3 - i * 0.28) / 0.35, 0, 1);
    const x = cx + (i - 1) * starR * 2.6;
    push();
    translate(x, y + starR);
    scale(i < roundState.stars ? easeOutBack(p) : 1);
    noStroke();
    if (i < roundState.stars) {
      fill(ORANGE);
      star(0, 0, starR * 0.45, starR, 5);
    } else {
      fill(red(c), green(c), blue(c), 50);
      star(0, 0, starR * 0.45, starR, 5);
    }
    pop();
    if (i < roundState.stars && p > 0 && p < 0.1 && !roundState["starSound" + i]) {
      roundState["starSound" + i] = true;
      Sound.tick();
    }
  }
  y += starR * 2 + (L.land ? 40 : 28);

  // numbers
  const stats = [
    [roundState.firstRight + "/" + roundState.firstTotal, "right first time"],
    [String(roundState.bestStreak), "best streak"],
    ["+" + roundState.xp, "XP"],
  ];
  const colW = min(170, (L.land ? L.cw : width - L.pad * 2) / 3);
  stats.forEach(([big, small], i) => {
    const x = cx + (i - 1) * colW;
    fill(c);
    textStyle(BOLD);
    textSize(L.land ? 38 : 26);
    text(big, x, y);
    fill(red(c), green(c), blue(c), 190);
    textStyle(NORMAL);
    textSize(13);
    text(small, x, y + (L.land ? 46 : 32));
  });
  y += L.land ? 96 : 70;

  // mastery, growing from before to after
  const barW = min(L.land ? L.cw * 0.8 : width - L.pad * 2, 460);
  const p = easeOutCubic(constrain((t - 1.1) / 1.2, 0, 1));
  const m = lerp(roundState.masteryBefore, roundState.masteryAfter, p);
  const sub = SUBJECTS.find((x) => x.id === roundState.subject);
  textAlign(LEFT, BOTTOM);
  textStyle(BOLD);
  textSize(14);
  fill(c);
  text(sub.name + " mastery", cx - barW / 2, y);
  textAlign(RIGHT, BOTTOM);
  text(Math.round(m * 100) + "%", cx + barW / 2, y);
  fill(255, 255, 255, 60);
  rect(cx - barW / 2, y + 8, barW, 12, 6);
  fill(ORANGE);
  rect(cx - barW / 2, y + 8, max(6, barW * m), 12, 6);
  y += 44;

  textAlign(CENTER, TOP);
  textStyle(NORMAL);
  textSize(15);
  fill(red(c), green(c), blue(c), 210);
  const note =
    roundState.missed > 0
      ? roundState.missed === 1
        ? "1 question comes back next round, so it sticks."
        : roundState.missed + " questions come back next round, so they stick."
      : "Nothing to review. On to new questions next round.";
  const noteW = L.land ? L.cw : width - L.pad * 2;
  text(note, cx - noteW / 2, y, noteW);
  pop();

  drawBall(L.bx, L.by, L.ballR, { ticks: 4, offset: 0, active: null, streakGlow: true });
  drawSmiley(L.bx, L.by, L.ballR * 1.35, roundState.stars >= 2, smileyPop, 1);

  drawHints([["space", "play again", "press"], ["S", "change subject", "hold"]], "Tap to play again · tap the subject name to switch");
}

// ---------------------------------------------------------------------------
// The ball, seen from above: black ribbed top cap, dark rotation ring, white base
// ---------------------------------------------------------------------------
function drawBall(x, y, R, opts) {
  const press = ball.press;
  const hp = interpreter.holdProgress();
  hits.ball = { x, y, r: R };
  const ctx = drawingContext;

  push();
  translate(x, y);

  // streak glow
  if (opts.streakGlow && streak >= 3) {
    noStroke();
    const g = streak >= 6 ? 3 : 2;
    for (let i = g; i > 0; i--) {
      fill(255, 255, 255, 18);
      circle(0, 0, R * (2.2 + i * 0.22) + sin(frameCount * 4 + i * 60) * 5);
    }
  }

  // hold ring: fills while the press is heading for subject select
  noFill();
  stroke(255, 255, 255, 50);
  strokeWeight(R * 0.06);
  if (hp > 0) {
    circle(0, 0, R * 2.34);
    stroke(255);
    arc(0, 0, R * 2.34, R * 2.34, -90, -90 + 360 * hp);
  }

  // base with its shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = R * 0.55 * (1 - press * 0.3);
  ctx.shadowOffsetY = R * 0.2 * (1 - press * 0.4);
  noStroke();
  fill(235);
  circle(0, 0, R * 2);
  ctx.restore();
  fill(235);
  gradientFill(ctx.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R), [
    [0, "#ffffff"],
    [0.7, "#ececec"],
    [1, "#c4c4c4"],
  ]);
  circle(0, 0, R * 2);

  // detents
  for (let i = 0; i < opts.ticks; i++) {
    push();
    rotate(opts.offset + (i * 360) / opts.ticks);
    noStroke();
    fill(i === opts.active ? bg : color(150));
    rect(-R * 0.025, -R * 0.985, R * 0.05, R * 0.085, R * 0.02);
    pop();
  }

  // rotation ring
  fill(22);
  circle(0, 0, R * 1.78);

  // top cap: sinks a little when pressed
  scale(1 - press * 0.055);
  fill(20);
  gradientFill(ctx.createRadialGradient(-R * 0.3, -R * 0.38, R * 0.05, 0, 0, R * 0.85), [
    [0, "#4a4a4a"],
    [0.5, "#181818"],
    [1, "#060606"],
  ]);
  circle(0, 0, R * 1.66);

  // ribs and pointer turn with the cap
  push();
  rotate(ball.angle);
  for (let k = 0; k < 16; k++) {
    push();
    rotate((k * 360) / 16);
    stroke(255, 255, 255, 16);
    strokeWeight(R * 0.05);
    line(0, -R * 0.4, 0, -R * 0.8);
    stroke(0, 0, 0, 110);
    strokeWeight(R * 0.018);
    line(R * 0.035, -R * 0.4, R * 0.035, -R * 0.8);
    pop();
  }
  noStroke();
  fill(red(bg), green(bg), blue(bg), 120);
  circle(0, -R * 0.66, R * 0.22);
  fill(255);
  circle(0, -R * 0.66, R * 0.12);
  pop();

  // light stays still while the cap turns under it
  noStroke();
  fill(255, 0);
  gradientFill(ctx.createRadialGradient(-R * 0.32, -R * 0.42, 0, -R * 0.32, -R * 0.42, R * 0.7), [
    [0, "rgba(255,255,255,0.28)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  circle(0, 0, R * 1.66);

  // eyes: look toward the pointer, blink now and then
  const look = ball.angle;
  const ex = sin(look) * R * 0.07;
  const ey = -cos(look) * R * 0.05;
  const blink = frameCount % 240 < 6 ? 0.15 : 1;
  fill(255);
  ellipse(-R * 0.15 + ex, -R * 0.03 + ey, R * 0.1, R * 0.15 * blink);
  ellipse(R * 0.15 + ex, -R * 0.03 + ey, R * 0.1, R * 0.15 * blink);
  pop();
}

function gradientFill(grad, stops) {
  for (const [o, c] of stops) grad.addColorStop(o, c);
  drawingContext.fillStyle = grad;
}

// The show version's smiley: orange head, black eyes, a smile if right,
// a flat line if wrong. It grows with the streak.
function drawSmiley(x, y, size, happy, popAmt, mult) {
  const s = size * easeOutBack(popAmt);
  if (s <= 1) return;
  push();
  noFill();
  for (let k = 0; k < mult - 1; k++) {
    stroke(255, 255, 255, 170 - k * 50);
    strokeWeight(4);
    circle(x, y, s * (1.16 + 0.14 * k) + sin(frameCount * 6 + k * 90) * 4);
  }
  noStroke();
  drawingContext.save();
  drawingContext.shadowColor = "rgba(0,0,0,0.25)";
  drawingContext.shadowBlur = s * 0.15;
  drawingContext.shadowOffsetY = s * 0.05;
  fill(ORANGE);
  circle(x, y, s);
  drawingContext.restore();
  fill(0);
  circle(x - s * 0.18, y - s * 0.1, s * 0.11);
  circle(x + s * 0.18, y - s * 0.1, s * 0.11);
  noFill();
  stroke(0);
  strokeWeight(max(2, s * 0.035));
  if (happy) arc(x, y + s * 0.05, s * 0.48, s * 0.48, 20, 160);
  else line(x + s * 0.2, y + s * 0.16, x - s * 0.12, y + s * 0.24);
  pop();
}

function miniSmiley(x, y, d) {
  push();
  noStroke();
  fill(ORANGE);
  circle(x, y, d);
  fill(0);
  circle(x - d * 0.18, y - d * 0.1, d * 0.12);
  circle(x + d * 0.18, y - d * 0.1, d * 0.12);
  noFill();
  stroke(0);
  strokeWeight(max(1.2, d * 0.06));
  if (streak > 0) arc(x, y + d * 0.05, d * 0.48, d * 0.48, 20, 160);
  else line(x + d * 0.18, y + d * 0.18, x - d * 0.12, y + d * 0.22);
  pop();
}

// ---------------------------------------------------------------------------
// Bits
// ---------------------------------------------------------------------------
function drawHints(items, touchText) {
  if (width < 640) {
    // small screens: one line about tapping, clear of the buttons
    push();
    const c = ink();
    noStroke();
    fill(red(c), green(c), blue(c), 210);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(13);
    text(touchText || "", width / 2, height - 82);
    pop();
    return;
  }
  push();
  let x = L.pad;
  const y = height - 34;
  const c = ink();
  textSize(13);
  for (const [key, label, chip] of items) {
    const lit = chip ? chips[chip] : 0;
    const k = source === "ball" && key !== "space" ? ({ "↑↓": "turn", S: "hold" }[key] || key) : key;
    const keyText = source === "ball" ? (k === "space" ? "press" : k) : k;
    textStyle(BOLD);
    const kw = textWidth(keyText) + 18;
    noStroke();
    fill(255, 255, 255, 40 + lit * 200);
    rect(x, y - 13, kw, 26, 8);
    fill(lit > 0.5 ? bg : c);
    textAlign(CENTER, CENTER);
    text(keyText, x + kw / 2, y + 1);
    x += kw + 7;
    if (source === "ball" && keyText === label) continue;
    textStyle(NORMAL);
    fill(red(c), green(c), blue(c), 200);
    textAlign(LEFT, CENTER);
    text(label, x, y + 1);
    x += textWidth(label) + 18;
  }
  pop();
}

function drawStars(cx, cy, r, n, a) {
  push();
  noStroke();
  for (let i = 0; i < 3; i++) {
    fill(i < n ? color(ORANGE) : color(255, 255, 255, 60));
    star(cx + (i - 1) * r * 2.6, cy, r * 0.45, r, 5);
  }
  pop();
}

function star(x, y, r1, r2, n) {
  beginShape();
  for (let a = -90; a < 270; a += 360 / n) {
    vertex(x + cos(a) * r2, y + sin(a) * r2);
    vertex(x + cos(a + 180 / n) * r1, y + sin(a + 180 / n) * r1);
  }
  endShape(CLOSE);
}

function confetti(x, y, count) {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cols = COLORS.concat(["#ffffff", ORANGE, "#ffffff"]);
  for (let i = 0; i < count; i++) {
    const a = random(360);
    const sp = random(4, 13);
    particles.push({
      x,
      y,
      vx: cos(a) * sp,
      vy: sin(a) * sp - 5,
      rot: random(360),
      vr: random(-12, 12),
      size: random(6, 12),
      col: random(cols),
      life: 1,
    });
  }
}

function drawParticles() {
  push();
  noStroke();
  for (const p of particles) {
    p.vy += 0.35;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= 0.012;
    push();
    translate(p.x, p.y);
    rotate(p.rot);
    const c = color(p.col);
    c.setAlpha(255 * min(1, p.life * 2));
    fill(c);
    rect(-p.size / 2, -p.size / 4, p.size, p.size / 2, 2);
    pop();
  }
  particles = particles.filter((p) => p.life > 0 && p.y < height + 40);
  pop();
}

function floatText(t, x, y, col, delay = 0) {
  floaters.push({ t, x, y, col, at: millis() + delay });
}

function drawFloaters() {
  push();
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  for (const f of floaters) {
    const age = (millis() - f.at) / 1100;
    if (age < 0) continue;
    const c = color(f.col);
    c.setAlpha(255 * (1 - age));
    fill(c);
    noStroke();
    textSize(22);
    drawingContext.shadowColor = "rgba(0,0,0," + 0.35 * (1 - age) + ")";
    drawingContext.shadowBlur = 8;
    drawingContext.shadowOffsetY = 2;
    text(f.t, f.x, f.y - easeOutCubic(min(age, 1)) * 46);
  }
  floaters = floaters.filter((f) => millis() - f.at < 1100);
  pop();
}

function drawToast() {
  if (!toast) return;
  const age = (millis() - toast.at) / 1000;
  if (age > 2.4) {
    toast = null;
    return;
  }
  const inP = easeOutBack(constrain(age / 0.35, 0, 1));
  const outP = constrain((age - 2) / 0.4, 0, 1);
  push();
  textStyle(BOLD);
  textSize(22);
  const tw = textWidth(toast.text) + 48;
  const y = lerp(-40, L.hudH + 24, inP) - outP * 80;
  noStroke();
  fill(255);
  rect(width / 2 - tw / 2, y - 24, tw, 48, 24);
  fill(bg);
  textAlign(CENTER, CENTER);
  text(toast.text, width / 2, y + 1);
  pop();
}

// When the page is embedded in an iframe, keys only arrive once it has been clicked
function drawFocusHint() {
  if (document.hasFocus()) return;
  push();
  noStroke();
  fill(0, 0, 0, 120);
  rect(0, 0, width, height);
  fill(255);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(24);
  text("Click to play", width / 2, height / 2);
  pop();
}

function wrapLines(str, maxW) {
  const words = str.split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (textWidth(t) > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function fitTextSize(str, maxW, size) {
  textSize(size);
  while (size > 13 && textWidth(str) > maxW) {
    size -= 1;
    textSize(size);
  }
  return size;
}

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * pow(t - 1, 3) + c1 * pow(t - 1, 2);
}
