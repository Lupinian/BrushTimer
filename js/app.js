
"use strict";

// ========================================
// Brush Timer
// ========================================

// 16エリアの設定
const areas = [
  { file: "right-bottom-occlusal.png", name: "右下・噛み合わせ" },
  { file: "left-bottom-occlusal.png", name: "左下・噛み合わせ" },
  { file: "left-top-occlusal.png", name: "左上・噛み合わせ" },
  { file: "right-top-occlusal.png", name: "右上・噛み合わせ" },
  { file: "right-top-out.png", name: "右上奥歯・外側" },
  { file: "front-top-out.png", name: "上前歯・外側" },
  { file: "left-top-out.png", name: "左上奥歯・外側" },
  { file: "left-bottom-out.png", name: "左下奥歯・外側" },
  { file: "front-bottom-out.png", name: "下前歯・外側" },
  { file: "right-bottom-out.png", name: "右下奥歯・外側" },
  { file: "right-bottom-in.png", name: "右下奥歯・内側" },
  { file: "front-bottom-in.png", name: "下前歯・内側" },
  { file: "left-bottom-in.png", name: "左下奥歯・内側" },
  { file: "left-top-in.png", name: "左上奥歯・内側" },
  { file: "front-top-in.png", name: "上前歯・内側" },
  { file: "right-top-in.png", name: "右上奥歯・内側" }
];

// モード設定
const modes = [
  { name: "お急ぎ", seconds: 5 },
  { name: "標準", seconds: 10 },
  { name: "じっくり", seconds: 15 }
];

// ========================================
// HTML要素の取得
// ========================================

const imageElement = document.querySelector(".area-image");
const stepNumberElement = document.querySelector(".step-number");
const areaNameElement = document.querySelector(".current-heading h2");
const zoneTimeElement = document.querySelector(".zone-time span");
const overallTimeElement = document.querySelector(".overall-time strong");
const progressTextElement = document.querySelector(".progress-heading > span:last-child");
const progressItems = document.querySelectorAll(".progress-grid i");

const modeButtons = document.querySelectorAll(".mode");
const soundButton = document.querySelector(".sound-toggle");
const soundText = soundButton.querySelector("span");

const startButton = document.querySelector(".primary-button");
const pauseButton = document.querySelector(".secondary-button");
const resetButton = document.querySelector(".reset-button");

// ========================================
// タイマーの状態
// ========================================

let modeIndex = 1; // 初期設定は標準
let currentIndex = 0;

let state = "idle";
// idle / running / paused / completed

let zoneDuration = modes[modeIndex].seconds * 1000;
let totalDuration = zoneDuration * areas.length;
let remainingMs = totalDuration;
let deadline = 0;

let timerInterval = null;

// 音の設定
let soundEnabled = true;

// カウントダウン音の重複防止
let lastZoneIndex = 0;
let lastZoneSecond = modes[modeIndex].seconds;

// ========================================
// 音の生成
// ========================================

let audioContext = null;

function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return null;

    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function playTone(frequency, duration, startOffset = 0, volume = 0.08) {
  if (!soundEnabled) return;

  const context = getAudioContext();
  if (!context) return;

  const oscillator = context.createOscillator();
  const gain = context.createGain();

  const startTime = context.currentTime + startOffset;

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    startTime + duration
  );

  oscillator.connect(gain);
  gain.connect(context.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
}

// カウントダウン音
function playCountdownSound() {
  playTone(880, 0.11, 0, 0.07);
}

// エリア移動音
function playTransitionSound() {
  playTone(660, 0.10, 0, 0.07);
  playTone(880, 0.12, 0.13, 0.07);
}

// 完了音
function playCompletionSound() {
  playTone(523, 0.22, 0, 0.08);
  playTone(659, 0.22, 0.20, 0.08);
  playTone(784, 0.40, 0.40, 0.08);
}

// ========================================
// 表示更新
// ========================================

function formatTime(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return (
    String(minutes).padStart(2, "0") +
    ":" +
    String(remainder).padStart(2, "0")
  );
}

function getCurrentSecond() {
  const elapsed = totalDuration - remainingMs;
  const elapsedInZone = elapsed % zoneDuration;

  return Math.max(
    0,
    Math.ceil((zoneDuration - elapsedInZone) / 1000)
  );
}

function render() {
  const elapsed = totalDuration - remainingMs;

  if (state === "completed") {
    currentIndex = areas.length - 1;
  } else {
    currentIndex = Math.min(
      areas.length - 1,
      Math.floor(elapsed / zoneDuration)
    );
  }

  const area = areas[currentIndex];

  // エリア名・番号
  stepNumberElement.textContent =
    String(currentIndex + 1).padStart(2, "0") + " / 16";

  areaNameElement.textContent =
    state === "completed" ? "ブラッシング完了！" : area.name;

  // 画像切り替え
  imageElement.src =
    state === "idle"
      ? "images/mouth-open.png"
      : "images/areas/" + area.file;

  imageElement.alt =
    state === "idle"
      ? "上下の歯列のイラスト"
      : area.name;

  // エリア残り時間
  const zoneSecond =
    state === "completed" ? 0 : getCurrentSecond();

  zoneTimeElement.textContent =
    String(zoneSecond).padStart(2, "0");

  // 全体の残り時間
  overallTimeElement.textContent =
    formatTime(remainingMs);

  // 進捗表示
  const completedCount =
    state === "completed" ? 16 : currentIndex;

  progressTextElement.textContent =
    completedCount + " / 16 完了";

  progressItems.forEach((item, index) => {
    item.classList.toggle("active", index <= currentIndex);
  });

  // モードボタン
  modeButtons.forEach((button, index) => {
    const selected = index === modeIndex;

    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));

    button.disabled =
      state === "running" || state === "paused";
  });

  // 音の設定
  soundText.textContent =
    soundEnabled ? "音 ON" : "音 OFF";

  soundButton.setAttribute(
    "aria-pressed",
    String(soundEnabled)
  );

  // 操作ボタン
  startButton.disabled =
    state === "running" || state === "completed";

  pauseButton.disabled =
    state !== "running";

  resetButton.disabled =
    state === "idle";

  if (state === "paused") {
    startButton.textContent = "▶　再開";
  } else {
    startButton.textContent = "▶　スタート";
  }

  pauseButton.textContent = "Ⅱ　一時停止";
}

// ========================================
// タイマー処理
// ========================================

function updateTimer() {
  if (state !== "running") return;

  remainingMs = Math.max(0, deadline - Date.now());

  // 完了判定
  if (remainingMs <= 0) {
    state = "completed";
    remainingMs = 0;

    clearInterval(timerInterval);
    timerInterval = null;

    render();
    playCompletionSound();

    return;
  }

  const elapsed = totalDuration - remainingMs;

  const newIndex = Math.min(
    areas.length - 1,
    Math.floor(elapsed / zoneDuration)
  );

  const newSecond = getCurrentSecond();

  // エリアが切り替わった場合
  if (newIndex !== lastZoneIndex) {
    playTransitionSound();

    lastZoneIndex = newIndex;
    lastZoneSecond = newSecond;
  }

  // カウントダウン音
  if (newSecond !== lastZoneSecond) {
    const countdownStart =
      modeIndex === 0 ? 2 : 3;

    if (
      newSecond <= countdownStart &&
      newSecond >= 1
    ) {
      playCountdownSound();
    }

    lastZoneSecond = newSecond;
  }

  render();
}

function startTimer() {
  if (
    state !== "idle" &&
    state !== "paused"
  ) {
    return;
  }

  getAudioContext();

  deadline = Date.now() + remainingMs;
  state = "running";

  lastZoneIndex = currentIndex;
  lastZoneSecond = getCurrentSecond();

  timerInterval = setInterval(updateTimer, 100);

  render();
}

function pauseTimer() {
  if (state !== "running") return;

  remainingMs = Math.max(0, deadline - Date.now());

  clearInterval(timerInterval);
  timerInterval = null;

  state = "paused";

  render();
}

function resetTimer() {
  clearInterval(timerInterval);
  timerInterval = null;

  state = "idle";
  currentIndex = 0;

  zoneDuration = modes[modeIndex].seconds * 1000;
  totalDuration = zoneDuration * areas.length;
  remainingMs = totalDuration;

  lastZoneIndex = 0;
  lastZoneSecond = modes[modeIndex].seconds;

  render();
}

// ========================================
// モード選択
// ========================================

modeButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    if (
      state === "running" ||
      state === "paused"
    ) {
      return;
    }

    modeIndex = index;
    resetTimer();
  });
});

// ========================================
// ボタン操作
// ========================================

startButton.addEventListener("click", startTimer);

pauseButton.addEventListener("click", pauseTimer);

resetButton.addEventListener("click", resetTimer);

// 音のON / OFF
soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;

  try {
    localStorage.setItem(
      "brushTimerSound",
      String(soundEnabled)
    );
  } catch (error) {
    // 保存できない環境でも音の切り替え自体は動作する
  }

  if (soundEnabled) {
    getAudioContext();
  }

  render();
});

// ========================================
// 設定の読み込み
// ========================================

try {
  const savedSound = localStorage.getItem("brushTimerSound");

  if (savedSound !== null) {
    soundEnabled = savedSound === "true";
  }
} catch (error) {
  // 保存データが読めない場合は初期設定を使用
}

// ========================================
// 初期表示
// ========================================

render();
