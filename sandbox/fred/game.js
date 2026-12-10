// ===== CAT FISHING GAME =====

// ----- Game settings (try changing these numbers!) -----
const POINTS_PER_CAT = 5;      // points for catching one normal cat
const POINTS_PER_LEVEL = 75;   // cats get faster every this many points
const FINAL_LEVEL = 10;        // reach this level and you win!
const START_SPEED = 90;        // how fast cats walk at level 1 (pixels per second)
const SPEED_UP = 0.3;          // each level, cats get 30% faster
const START_CATS = 4;          // how many cats at level 1
const MAX_CATS = 10;           // never more cats than this
const CAT_SIZE = 90;           // must match the .cat size in style.css
const CAT_FACES = ["🐱", "😺", "😸", "😻", "😹", "🐈", "🐈‍⬛"];

// ----- Black cats are special! -----
const BLACK_CAT = "🐈‍⬛";
const BLACK_CAT_POINTS = 20;       // points for catching a black cat
const BLACK_CAT_SPEED_TIMES = 3;   // black cats run 3 times as fast
const BLACK_CAT_SECONDS = 30;      // black cats run away after this many seconds

// ----- Bonus black cats burst out at the end of every level! -----
const BONUS_CATS_MIN = 3;          // at least this many bonus cats
const BONUS_CATS_MAX = 6;          // never more than this many bonus cats
const BONUS_CAT_POINTS = 10;       // points for catching a bonus cat
const BONUS_CAT_SECONDS = 10;      // bonus cats run away after this many seconds

const RAINBOW = ["#FF0000", "#FF8C00", "#FFD60A", "#00C853", "#1E90FF", "#5B2A86", "#C51DFF"];

// ----- Things on the page -----
const field = document.getElementById("field");
const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const banner = document.getElementById("banner");
const startScreen = document.getElementById("start-screen");
const startBtn = document.getElementById("start-btn");
const endScreen = document.getElementById("end-screen");
const againBtn = document.getElementById("again-btn");
const yourTimeEl = document.getElementById("your-time");
const bestTimeEl = document.getElementById("best-time");
const newBestEl = document.getElementById("new-best");

// ----- Game state -----
let score = 0;
let level = 1;
let bestTime = loadBestTime(); // seconds, or 0 if never finished
let cats = [];
let running = false;
let lastTime = 0;
let startTime = 0;
let loopId = 0;
let sound = null;

// ----- Helpers -----
function random(min, max) {
  return min + Math.random() * (max - min);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function catSpeed() {
  return START_SPEED * (1 + SPEED_UP * (level - 1));
}

function catsWanted() {
  return Math.min(START_CATS + level - 1, MAX_CATS);
}

function fieldWidth() {
  return Math.max(0, field.clientWidth - CAT_SIZE);
}

function fieldHeight() {
  return Math.max(0, field.clientHeight - CAT_SIZE);
}

// ----- Best time is saved in the browser (smaller is better!) -----
function loadBestTime() {
  try {
    return Number(localStorage.getItem("catFishingBestTime")) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBestTime() {
  try {
    localStorage.setItem("catFishingBestTime", String(bestTime));
  } catch (e) {
    // Some browsers don't allow saving. That's OK.
  }
}

// Turns 83.4 seconds into "1:23.4"
function formatTime(seconds) {
  const tenths = Math.floor(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const secs = Math.floor((tenths % 600) / 10);
  return minutes + ":" + (secs < 10 ? "0" : "") + secs + "." + (tenths % 10);
}

function secondsPlayed() {
  return (performance.now() - startTime) / 1000;
}

// ----- Sounds (made by the computer, no files needed) -----
function beep(startFreq, endFreq, seconds, delay = 0, type = "triangle") {
  if (!sound) return;
  const now = sound.currentTime + delay;
  const osc = sound.createOscillator();
  const volume = sound.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + seconds);
  volume.gain.setValueAtTime(0.2, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(volume);
  volume.connect(sound.destination);
  osc.start(now);
  osc.stop(now + seconds);
}

function catchSound() {
  beep(500, 1100, 0.15);
  beep(900, 600, 0.2, 0.12);
}

function rainbowSound() {
  const notes = [523, 659, 784, 1047, 1319, 1568];
  for (let i = 0; i < notes.length; i++) {
    beep(notes[i], notes[i] * 1.5, 0.12, i * 0.05, "sine");
  }
}

function escapeSound() {
  beep(800, 200, 0.4, 0, "sawtooth");
}

function levelUpSound() {
  beep(523, 523, 0.15, 0, "square");
  beep(659, 659, 0.15, 0.15, "square");
  beep(784, 784, 0.15, 0.3, "square");
  beep(1047, 1047, 0.35, 0.45, "square");
}

// ----- Making a cat -----
// options can be { bonus: true, x: ..., y: ..., angle: ... } for bonus cats
function makeCat(options = {}) {
  const isBonus = options.bonus === true;
  const el = document.createElement("button");
  el.type = "button";
  el.className = "cat";
  el.setAttribute("aria-label", "cat");

  // .flip turns the cat to face the way it walks, .face does the bouncy walk
  const flip = document.createElement("span");
  flip.className = "flip";
  const face = document.createElement("span");
  face.className = "face";
  const emoji = isBonus ? BLACK_CAT : pick(CAT_FACES);
  const isBlack = emoji === BLACK_CAT;
  const seconds = isBonus ? BONUS_CAT_SECONDS : BLACK_CAT_SECONDS;
  face.textContent = emoji;
  flip.appendChild(face);
  el.appendChild(flip);

  // Black cats get a countdown timer bubble
  let timer = null;
  if (isBlack) {
    timer = document.createElement("span");
    timer.className = "timer";
    timer.textContent = seconds;
    el.appendChild(timer);
  }

  const cat = {
    el: el,
    flip: flip,
    x: options.x !== undefined ? options.x : random(0, fieldWidth()),
    y: options.y !== undefined ? options.y : random(0, fieldHeight()),
    angle: options.angle !== undefined ? options.angle : random(0, Math.PI * 2),
    caught: false,
    black: isBlack,
    bonus: isBonus,
    points: isBonus ? BONUS_CAT_POINTS : isBlack ? BLACK_CAT_POINTS : POINTS_PER_CAT,
    speedTimes: isBlack ? BLACK_CAT_SPEED_TIMES : 1,
    timer: timer,
    timeLeft: seconds,
  };

  el.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    catchCat(cat);
  });

  field.appendChild(el);
  cats.push(cat);
  drawCat(cat);
}

function drawCat(cat) {
  cat.el.style.transform = "translate(" + cat.x + "px, " + cat.y + "px)";
  // Cat emojis look left, so flip them when walking right
  cat.flip.style.transform = Math.cos(cat.angle) > 0 ? "scaleX(-1)" : "none";
}

function addMoreCats() {
  if (!running) return;
  // Bonus cats are extra, so don't count them
  let normalCats = cats.filter(function (c) { return !c.bonus; }).length;
  while (normalCats < catsWanted()) {
    makeCat();
    normalCats++;
  }
}

// BOOM! A burst of bonus black cats from the middle of the screen
function bonusCatExplosion() {
  const count = BONUS_CATS_MIN + Math.floor(Math.random() * (BONUS_CATS_MAX - BONUS_CATS_MIN + 1));
  const middleX = fieldWidth() / 2;
  const middleY = fieldHeight() / 2;
  rainbowExplosion(middleX + CAT_SIZE / 2, middleY + CAT_SIZE / 2);
  for (let i = 0; i < count; i++) {
    makeCat({
      bonus: true,
      x: middleX,
      y: middleY,
      angle: (i / count) * Math.PI * 2, // spread out in a circle
    });
  }
}

// ----- Catching a cat -----
function catchCat(cat) {
  if (cat.caught || !running) return;
  cat.caught = true;
  cat.el.classList.add("caught");
  if (cat.black) {
    rainbowSound();
    rainbowExplosion(cat.x + CAT_SIZE / 2, cat.y + CAT_SIZE / 2);
  } else {
    catchSound();
  }
  showPop(cat.x + CAT_SIZE / 2, cat.y, cat.points, cat.black);
  addPoints(cat.points);

  removeCatSoon(cat);
}

// After its animation, take the cat away and bring a new one
function removeCatSoon(cat) {
  setTimeout(function () {
    cat.el.remove();
    cats = cats.filter(function (c) { return c !== cat; });
    addMoreCats();
  }, 500);
}

// Count down a black cat's timer. When it hits 0 the cat runs away!
function tickTimer(cat, seconds) {
  cat.timeLeft -= seconds;
  const shown = Math.max(0, Math.ceil(cat.timeLeft));
  if (cat.timer.textContent !== String(shown)) {
    cat.timer.textContent = shown;
  }
  if (cat.timeLeft <= 5) {
    cat.timer.classList.add("hurry");
  }
  if (cat.timeLeft <= 0) {
    cat.caught = true; // stop it moving and being clicked
    cat.el.classList.add("ran-away");
    escapeSound();
    removeCatSoon(cat);
  }
}

// A big rainbow explosion for black cats
function rainbowExplosion(x, y) {
  // A rainbow that pops up in the middle
  const bow = document.createElement("div");
  bow.className = "big-rainbow";
  bow.textContent = "🌈";
  bow.style.left = x + "px";
  bow.style.top = y + "px";
  bow.addEventListener("animationend", function () { bow.remove(); });
  field.appendChild(bow);

  // Lots of rainbow sparkles flying out in a circle
  const sparkCount = 28;
  for (let i = 0; i < sparkCount; i++) {
    const spark = document.createElement("div");
    spark.className = "spark";
    const angle = (i / sparkCount) * Math.PI * 2;
    const distance = random(90, 200);
    spark.style.left = x + "px";
    spark.style.top = y + "px";
    spark.style.background = RAINBOW[i % RAINBOW.length];
    spark.style.setProperty("--dx", Math.cos(angle) * distance + "px");
    spark.style.setProperty("--dy", Math.sin(angle) * distance + "px");
    spark.addEventListener("animationend", function () { spark.remove(); });
    field.appendChild(spark);
  }
}

function showPop(x, y, points, rainbow) {
  const pop = document.createElement("div");
  pop.className = rainbow ? "pop rainbow-text" : "pop";
  pop.textContent = "+" + points;
  pop.style.left = x + "px";
  pop.style.top = y + "px";
  pop.addEventListener("animationend", function () { pop.remove(); });
  field.appendChild(pop);
}

function addPoints(points) {
  score += points;
  scoreEl.textContent = score;

  const newLevel = Math.floor(score / POINTS_PER_LEVEL) + 1;
  if (newLevel > level) {
    level = newLevel;
    levelEl.textContent = level;
    if (level >= FINAL_LEVEL) {
      endGame();
      return;
    }
    showBanner("LEVEL " + level + "!", "Bonus black cats! 🐈‍⬛💥");
    levelUpSound();
    addMoreCats();
    bonusCatExplosion();
  }
}

function showBanner(big, small) {
  banner.innerHTML = "";
  banner.append(big);
  const line = document.createElement("small");
  line.textContent = small;
  banner.appendChild(line);
  // Restart the animation even if it is already showing
  banner.classList.remove("show");
  void banner.offsetWidth;
  banner.classList.add("show");
}

// ----- Moving the cats -----
function moveCat(cat, seconds, speed, maxX, maxY) {
  // Sometimes a cat changes its mind about where to go
  if (Math.random() < 0.8 * seconds) {
    cat.angle += random(-1, 1);
  }

  const catSpeedNow = speed * cat.speedTimes;
  cat.x += Math.cos(cat.angle) * catSpeedNow * seconds;
  cat.y += Math.sin(cat.angle) * catSpeedNow * seconds;

  // Bounce off the walls
  if (cat.x < 0) {
    cat.x = 0;
    cat.angle = Math.PI - cat.angle;
  } else if (cat.x > maxX) {
    cat.x = maxX;
    cat.angle = Math.PI - cat.angle;
  }
  if (cat.y < 0) {
    cat.y = 0;
    cat.angle = -cat.angle;
  } else if (cat.y > maxY) {
    cat.y = maxY;
    cat.angle = -cat.angle;
  }

  drawCat(cat);
}

function gameLoop(time) {
  if (!running) return;

  // Never jump too far, e.g. if the tab was hidden for a while
  const seconds = Math.max(0, Math.min((time - lastTime) / 1000, 0.05));
  lastTime = time;

  const speed = catSpeed();
  const maxX = fieldWidth();
  const maxY = fieldHeight();

  for (const cat of cats) {
    if (!cat.caught) {
      moveCat(cat, seconds, speed, maxX, maxY);
      if (cat.black) {
        tickTimer(cat, seconds);
      }
    }
  }

  loopId = requestAnimationFrame(gameLoop);
}

// ----- The end! You got to level 10 -----
function endGame() {
  const myTime = secondsPlayed();
  running = false;
  cancelAnimationFrame(loopId);

  // Is it a new best time? (Smaller time is better)
  const isNewBest = bestTime === 0 || myTime < bestTime;
  if (isNewBest) {
    bestTime = myTime;
    saveBestTime();
  }

  yourTimeEl.textContent = formatTime(myTime);
  bestTimeEl.textContent = formatTime(bestTime);
  newBestEl.classList.toggle("hidden", !isNewBest);
  endScreen.classList.remove("hidden");
  levelUpSound();
  if (isNewBest) {
    rainbowSound();
  }
}

// ----- Start a new game -----
function startGame() {
  // Take away any cats from the last game
  for (const cat of cats) {
    cat.el.remove();
  }
  cats = [];
  score = 0;
  level = 1;
  scoreEl.textContent = score;
  levelEl.textContent = level;

  startScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  running = true;
  addMoreCats();
  startTime = performance.now();
  lastTime = startTime;
  cancelAnimationFrame(loopId);
  loopId = requestAnimationFrame(gameLoop);
}

// ----- Right-click catches cats too, so stop the right-click menu popping up -----
document.addEventListener("contextmenu", function (event) {
  event.preventDefault();
});

// ----- Start! -----
startBtn.addEventListener("click", function () {
  try {
    sound = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    sound = null; // no sound, but the game still works
  }

  startGame();
});

againBtn.addEventListener("click", startGame);
