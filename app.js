'use strict';

const { drawFrameCode, drawVisual, sizeCanvas } = window.FrameLabVisuals;

const byId = id => document.getElementById(id);
const titles = {
  stopwatch: '스톱워치', frame: '프레임 체크', patterns: '테스트 패턴',
  clock: '현재 시각', bounce: '바운스 타이머', macbeth: '맥베스 차트 · 24색 sRGB',
};
const patternTitles = { bars: '컬러바', grayscale: '16단계 회색', grid: '격자' };
const pageButtons = [...document.querySelectorAll('[data-page]')];
const patternButtons = [...document.querySelectorAll('[data-pattern]')];
const durationButtons = [...document.querySelectorAll('[data-duration]')];
const canvas = byId('test-visual');
const codeCanvas = byId('frame-code');
const stageToggle = byId('stage-toggle');
const timerButton = byId('toggle-timer');
const resetButton = byId('reset-timer');
const installDialog = byId('install-dialog');

function newTimer() {
  return { accumulated: 0, startedAt: null };
}

const timers = { stopwatch: newTimer(), frame: newTimer(), bounce: newTimer() };
let page = 'stopwatch';
let pattern = 'bars';
let presentation = false;
let sequence = 0;
let duration = 10000;
let repeat = false;
try { repeat = localStorage.getItem('framelab-repeat') === 'true'; } catch { /* Storage is optional. */ }
let bounceDeadline = repeat ? Infinity : duration;
let renderRequest = 0;
let clockTimeout = 0;
let wakeLock = null;
let requestingWakeLock = false;

function elapsed(timer, now = performance.now()) {
  return timer.accumulated + (timer.startedAt === null ? 0 : now - timer.startedAt);
}

function isRunning(timer) {
  return timer?.startedAt != null;
}

function pauseTimer(timer) {
  timer.accumulated = elapsed(timer);
  timer.startedAt = null;
}

function resetTimer() {
  timers[page] = newTimer();
  if (page === 'frame') sequence = 0;
  if (page === 'bounce') bounceDeadline = repeat ? Infinity : duration;
}

function finished() {
  return page === 'bounce' && !isRunning(timers.bounce) && timers.bounce.accumulated >= bounceDeadline;
}

function wantsWakeLock() {
  return !document.hidden && (isRunning(timers[page]) || ['patterns', 'macbeth', 'clock'].includes(page));
}

async function updateWakeLock() {
  if (!wantsWakeLock()) {
    if (wakeLock) {
      const lock = wakeLock;
      wakeLock = null;
      await lock.release();
    }
    return;
  }
  if (!navigator.wakeLock || wakeLock || requestingWakeLock) return;
  requestingWakeLock = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (wantsWakeLock()) {
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
    } else {
      await lock.release();
    }
  } catch {
    // Screen Wake Lock is optional and may be denied by the browser.
  } finally {
    requestingWakeLock = false;
  }
}

function setPresentation(enabled) {
  presentation = enabled;
  document.body.classList.toggle('presentation', enabled);
  refreshControls();
  render();
  if (enabled) stageToggle.focus({ preventScroll: true });
}

function selectPage(target) {
  if (target === page) return;
  if ((page === 'frame' || page === 'bounce') && isRunning(timers[page])) pauseTimer(timers[page]);
  page = target;
  setPresentation(false);
  void updateWakeLock();
}

function refreshControls() {
  const timer = timers[page];
  const isTestPattern = page === 'patterns' || page === 'macbeth';
  const running = isRunning(timer);
  const ready = timer && !running && timer.accumulated === 0 && (page !== 'frame' || sequence === 0);
  const done = finished();
  pageButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.page === page)));
  patternButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pattern === pattern)));
  durationButtons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.duration) === duration)));
  byId('repeat').setAttribute('aria-pressed', String(repeat));
  byId('page-title').textContent = titles[page];
  const status = byId('status');
  status.hidden = !timer;
  status.dataset.running = String(running);
  status.textContent = running ? '측정 중' : done ? '완료' : ready ? '대기' : '일시정지';
  byId('timer-actions').hidden = !timer;
  timerButton.textContent = running ? '일시정지' : done ? '다시 시작' : ready ? '시작' : '계속';
  resetButton.disabled = Boolean(ready);
  byId('visual-actions').hidden = !isTestPattern;
  byId('focus').textContent = page === 'macbeth' ? '차트만 보기' : '패턴만 보기';
  byId('pattern-options').hidden = page !== 'patterns';
  byId('bounce-options').hidden = page !== 'bounce';
  byId('time-display').hidden = page !== 'stopwatch';
  byId('frame-display').hidden = page !== 'frame';
  byId('clock-display').hidden = page !== 'clock';
  byId('bounce-counter').hidden = page !== 'bounce';
  canvas.hidden = !isTestPattern && page !== 'bounce';
  const visualLabel = page === 'patterns' ? patternTitles[pattern] : titles[page];
  stageToggle.setAttribute('aria-label', visualLabel + ' · ' + (presentation ? '전체 화면 닫기' : '전체 화면 열기'));
}

function formatTime(value) {
  const milliseconds = Math.floor(value);
  return [
    String(Math.floor(milliseconds / 60000)).padStart(2, '0'),
    String(Math.floor(milliseconds / 1000) % 60).padStart(2, '0'),
    String(milliseconds % 1000).padStart(3, '0'),
  ];
}

function finishBounce() {
  timers.bounce = { accumulated: bounceDeadline, startedAt: null };
  presentation = false;
  document.body.classList.remove('presentation');
  refreshControls();
  void updateWakeLock();
}

function render(now = performance.now(), fromAnimation = false) {
  cancelAnimationFrame(renderRequest);
  clearTimeout(clockTimeout);
  if (document.hidden) return;

  const timer = timers[page];
  const value = timer ? Math.max(0, elapsed(timer, now)) : 0;

  switch (page) {
    case 'stopwatch': {
      const [minutes, seconds, millis] = formatTime(value);
      byId('minutes').textContent = minutes;
      byId('seconds').textContent = seconds;
      byId('millis').textContent = millis;
      break;
    }
    case 'frame': {
      if (fromAnimation && isRunning(timer)) sequence = (sequence + 1) & 0xffff;
      const [minutes, seconds, millis] = formatTime(value);
      byId('frame-number').textContent = String(sequence).padStart(5, '0');
      byId('frame-time').textContent = minutes + ':' + seconds + '.' + millis;
      if (sizeCanvas(codeCanvas)) drawFrameCode(codeCanvas, sequence);
      break;
    }
    case 'clock': {
      const clock = new Date();
      byId('hours').textContent = String(clock.getHours()).padStart(2, '0');
      byId('clock-minutes').textContent = String(clock.getMinutes()).padStart(2, '0');
      byId('clock-seconds').textContent = String(clock.getSeconds()).padStart(2, '0');
      clockTimeout = setTimeout(render, 1000 - clock.getMilliseconds());
      break;
    }
    case 'bounce': {
      if (isRunning(timer) && value >= bounceDeadline) finishBounce();
      const locationTime = Math.min(value, bounceDeadline);
      const remaining = value >= bounceDeadline ? 0 : duration - Math.floor(value) % duration;
      byId('bounce-counter').textContent = (remaining / 1000).toFixed(3);
      if (sizeCanvas(canvas)) drawVisual(canvas, 'bounce', locationTime);
      break;
    }
    case 'patterns':
    case 'macbeth':
      if (sizeCanvas(canvas)) drawVisual(canvas, page === 'patterns' ? pattern : 'macbeth');
      break;
  }

  if (isRunning(timers[page])) renderRequest = requestAnimationFrame(time => render(time, true));
}

pageButtons.forEach(button => button.addEventListener('click', () => selectPage(button.dataset.page)));
patternButtons.forEach(button => button.addEventListener('click', () => {
  pattern = button.dataset.pattern;
  refreshControls();
  render();
}));
durationButtons.forEach(button => button.addEventListener('click', () => {
  const selectedDuration = Number(button.dataset.duration);
  if (duration === selectedDuration) return;
  duration = selectedDuration;
  resetTimer();
  setPresentation(false);
  void updateWakeLock();
}));
byId('repeat').addEventListener('click', () => {
  const complete = finished();
  repeat = !repeat;
  if (!complete) {
    bounceDeadline = repeat ? Infinity : (Math.floor(elapsed(timers.bounce) / duration) + 1) * duration;
  }
  try { localStorage.setItem('framelab-repeat', String(repeat)); } catch { /* Storage is optional. */ }
  refreshControls();
  render();
});
timerButton.addEventListener('click', () => {
  if (finished()) resetTimer();
  const timer = timers[page];
  if (isRunning(timer)) pauseTimer(timer);
  else timer.startedAt = performance.now();
  setPresentation(page === 'bounce' && isRunning(timer));
  void updateWakeLock();
});
resetButton.addEventListener('click', () => {
  resetTimer();
  setPresentation(false);
  void updateWakeLock();
});
byId('focus').addEventListener('click', () => setPresentation(true));
stageToggle.addEventListener('click', () => setPresentation(!presentation));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && presentation) setPresentation(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && page === 'frame' && isRunning(timers.frame)) {
    pauseTimer(timers.frame);
    refreshControls();
  }
  render();
  void updateWakeLock();
});
new ResizeObserver(() => render()).observe(byId('stage'));

byId('install-help').addEventListener('click', () => installDialog.showModal());
byId('about-app').addEventListener('click', () => byId('about-dialog').showModal());
const offlineStatus = byId('offline-status');
if (location.protocol === 'file:') {
  offlineStatus.textContent = '로컬 파일로 실행 중입니다. 홈 화면 설치는 GitHub Pages에서 할 수 있습니다.';
} else if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(() => navigator.serviceWorker.ready)
    .then(() => { offlineStatus.textContent = '오프라인에서 실행할 수 있습니다.'; })
    .catch(() => { offlineStatus.textContent = '오프라인 준비에 실패했습니다. 온라인에서 새로고침하세요.'; });
} else {
  offlineStatus.textContent = '오프라인 실행에는 HTTPS가 필요합니다.';
}

refreshControls();
render();
