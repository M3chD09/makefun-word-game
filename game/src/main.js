// Word Echo — the browser wiring: screens, input, the clock, and feedback.
// All rules live in logic.js; this file only reads the DOM, calls the rules,
// and paints what the state says.
import {
  HINT_COST,
  HINTS_PER_ROUND,
  MAX_STRIKES,
  TARGET_CHAIN,
} from './config.js';
import {
  applyWord,
  chainLetterFor,
  createGame,
  findHint,
  redrawEchoLetter,
  registerStrike,
  tick,
} from './logic.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'word-echo.best';

const el = {
  hud: document.querySelector('#hud'),
  hudScore: document.querySelector('#hud-score'),
  hudChain: document.querySelector('#hud-chain'),
  hudTime: document.querySelector('#hud-time'),
  hudStrikes: document.querySelector('#hud-strikes'),
  hudBest: document.querySelector('#hud-best'),
  bestTop: document.querySelector('#best-top'),
  screens: {
    start: document.querySelector('#screen-start'),
    play: document.querySelector('#screen-play'),
    paused: document.querySelector('#screen-paused'),
    end: document.querySelector('#screen-end'),
  },
  startBtn: document.querySelector('#start-btn'),
  resumeBtn: document.querySelector('#resume-btn'),
  pauseNewGameBtn: document.querySelector('#pause-new-game-btn'),
  restartBtn: document.querySelector('#restart-btn'),
  pauseBtn: document.querySelector('#pause-btn'),
  form: document.querySelector('#word-form'),
  input: document.querySelector('#word-input'),
  submitBtn: document.querySelector('#submit-btn'),
  hintBtn: document.querySelector('#hint-btn'),
  feedback: document.querySelector('#feedback'),
  chainLetter: document.querySelector('#chain-letter'),
  echoLetter: document.querySelector('#echo-letter'),
  promptRule: document.querySelector('#prompt-rule'),
  previousWord: document.querySelector('#previous-word'),
  history: document.querySelector('#chain-history'),
  endKicker: document.querySelector('#end-kicker'),
  endTitle: document.querySelector('#end-title'),
  endReason: document.querySelector('#end-reason'),
  endScore: document.querySelector('#end-score'),
  endChain: document.querySelector('#end-chain'),
  endBest: document.querySelector('#end-best'),
  endDetail: document.querySelector('#end-detail'),
  status: document.querySelector('#status'),
};

let state = createGame(1);
let currentScreen = 'start';
let best = loadBest();
let lastFrameTime = null;
let lastDisplayedSecond = null;
let finished = false;

const shotName = new URLSearchParams(window.location.search).get('shot');

function loadBest() {
  try {
    const saved = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  if (state.score <= best) return;
  best = state.score;
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // The game stays fully playable when storage is unavailable.
  }
}

function announce(message) {
  el.status.textContent = '';
  window.setTimeout(() => {
    el.status.textContent = message;
  }, 20);
}

function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function screenMessage(name) {
  if (name === 'start') return 'Start screen. Read How to Play, then start a round.';
  if (name === 'play') return 'Game screen. Round in progress.';
  if (name === 'paused') return 'Paused screen. The round is frozen.';
  return state.complete
    ? `End screen. Chain complete. Final score ${state.score}.`
    : `End screen. Round over. Final score ${state.score}.`;
}

function showScreen(name) {
  currentScreen = name;
  for (const [screenName, screen] of Object.entries(el.screens)) {
    screen.hidden = screenName !== name;
  }
  el.hud.hidden = name === 'start';
  announce(screenMessage(name));
}

function currentWord() {
  return state.chain[state.chain.length - 1];
}

function defaultFeedback() {
  if (state.complete) {
    return { type: 'success', text: 'Chain complete! Every link carried the echo.' };
  }
  const chainLetter = chainLetterFor(currentWord()).toUpperCase();
  const echo = state.echoLetter ? state.echoLetter.toUpperCase() : '—';
  return {
    type: 'info',
    text: `Next word: start with ${chainLetter} and include ${echo}. Press Enter to submit.`,
  };
}

function renderHud() {
  const secondsLeft = Math.max(0, Math.ceil(state.timeLeft));
  el.hudScore.textContent = String(state.score);
  el.hudChain.textContent = `${state.chain.length}/${TARGET_CHAIN}`;
  el.hudTime.textContent = formatTime(state.timeLeft);
  el.hudStrikes.textContent = `${state.strikes}/${MAX_STRIKES}`;
  el.hudBest.textContent = String(best);
  el.bestTop.textContent = String(best);
  el.hudChain.classList.toggle('is-amber', state.chain.length >= TARGET_CHAIN);
  el.hudTime.classList.toggle('is-danger', secondsLeft <= 15);
  el.hudStrikes.classList.toggle('is-danger', state.strikes >= MAX_STRIKES - 1);
}

function renderPrompt() {
  const chainLetter = chainLetterFor(currentWord());
  const echo = state.echoLetter;
  el.chainLetter.textContent = chainLetter.toUpperCase();
  el.echoLetter.textContent = echo ? echo.toUpperCase() : '—';
  el.previousWord.textContent = `Previous word: ${currentWord().toUpperCase()}`;
  el.promptRule.textContent = echo
    ? `Start with ${chainLetter.toUpperCase()} and include ${echo.toUpperCase()}.`
    : 'No Echo Letter is available. Use Hint to re-draw it.';
}

function renderHistory() {
  el.history.replaceChildren();
  state.history.forEach((entry, index) => {
    const item = document.createElement('li');
    if (index === state.history.length - 1) item.classList.add('is-latest');
    const order = document.createElement('span');
    order.className = 'order';
    order.textContent = String(index + 1).padStart(2, '0');
    const word = document.createElement('span');
    word.className = 'word';
    word.textContent = entry.word.toUpperCase();
    const meta = document.createElement('span');
    if (entry.kind === 'start') {
      meta.className = 'start-tag';
      meta.textContent = 'start';
    } else {
      meta.className = 'points';
      meta.textContent = `+${entry.points}`;
    }
    item.append(order, word, meta);
    item.title = entry.kind === 'start' ? 'Starting word' : `${entry.points} points`;
    el.history.append(item);
  });
}

function renderFeedback() {
  const feedback = state.feedback ?? defaultFeedback();
  el.feedback.textContent = feedback.text;
  el.feedback.className = `feedback is-${feedback.type ?? 'info'}`;
}

function renderControls() {
  const canPlay = currentScreen === 'play' && state.status === 'playing';
  el.input.disabled = !canPlay;
  el.submitBtn.disabled = !canPlay;
  el.pauseBtn.disabled = !canPlay;
  const hintsLeft = HINTS_PER_ROUND - state.hintsUsed;
  el.hintBtn.disabled = !canPlay || hintsLeft <= 0;
  if (hintsLeft <= 0) el.hintBtn.textContent = 'Hints used';
  else if (state.noHint) el.hintBtn.textContent = 'No valid hint';
  else el.hintBtn.textContent = `Hint (−${HINT_COST})`;
}

function endReasonText() {
  if (state.complete || state.endReason === 'complete') return 'Ten words. One unbroken echo.';
  if (state.endReason === 'strikes') return 'Three strikes stopped the echo.';
  return 'The clock ran out before the chain was complete.';
}

function renderEnd() {
  const complete = state.complete || state.endReason === 'complete';
  el.endKicker.textContent = complete ? 'Ten links · unbroken' : 'Round over';
  el.endTitle.textContent = complete ? 'Chain complete!' : 'Round over';
  el.endReason.textContent = endReasonText();
  el.endScore.textContent = String(state.score);
  el.endChain.textContent = `${state.chain.length}/${TARGET_CHAIN}`;
  el.endBest.textContent = String(best);
  el.endDetail.textContent = `Final chain: ${state.chain.map((word) => word.toUpperCase()).join(' → ')}`;
}

function render() {
  renderHud();
  renderPrompt();
  renderHistory();
  renderFeedback();
  renderControls();
  if (currentScreen === 'end') renderEnd();
}

function focusInput() {
  window.setTimeout(() => {
    if (currentScreen === 'play' && state.status === 'playing') {
      el.input.focus();
      el.input.select();
    }
  }, 0);
}

function newSeed() {
  return (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
}

function startRound() {
  finished = false;
  lastFrameTime = null;
  lastDisplayedSecond = null;
  state = { ...createGame(newSeed()), status: 'playing' };
  el.input.value = '';
  showScreen('play');
  render();
  focusInput();
}

function pauseRound() {
  if (state.status !== 'playing' || currentScreen !== 'play') return;
  state = { ...state, status: 'paused' };
  showScreen('paused');
  render();
}

function resumeRound() {
  if (currentScreen !== 'paused') return;
  state = { ...state, status: 'playing' };
  lastFrameTime = null;
  showScreen('play');
  render();
  focusInput();
}

function finishRound() {
  if (finished || currentScreen === 'end') return;
  finished = true;
  saveBest();
  showScreen('end');
  render();
}

function successFeedback(result, word) {
  const rareText = result.breakdown.rareCount
    ? ` · ${result.breakdown.rareCount} rare +${result.breakdown.rareBonus}`
    : '';
  const comboText = result.breakdown.combo > 1
    ? ` · ×${result.breakdown.combo.toFixed(1)} combo`
    : '';
  const echo = result.echoLetter ? result.echoLetter.toUpperCase() : '—';
  return {
    type: 'success',
    text: `+${result.points} points — ${word.toUpperCase()} accepted${rareText}${comboText}. Link ${result.chainLength}/${TARGET_CHAIN}. Echo Letter: ${echo}.`,
  };
}

function submitCurrentWord() {
  if (currentScreen !== 'play' || state.status !== 'playing') return;
  const raw = el.input.value.trim().toLowerCase();
  if (!raw) {
    state = {
      ...state,
      feedback: { type: 'info', text: 'Type a word first, then press Enter.' },
    };
    render();
    return;
  }
  const result = applyWord(state, raw);
  if (result.ok) {
    state = { ...result.state, noHint: false, feedback: successFeedback(result, raw) };
    el.input.value = '';
    render();
    announce(state.feedback.text);
    if (state.status === 'ended') finishRound();
    else focusInput();
    return;
  }
  state = registerStrike(state, result.reason);
  render();
  announce(state.feedback.text);
  if (state.status === 'ended') finishRound();
  else el.input.focus();
}

function useHint() {
  if (currentScreen !== 'play' || state.status !== 'playing') return;
  if (state.hintsUsed >= HINTS_PER_ROUND) {
    state = {
      ...state,
      feedback: { type: 'info', text: 'Both hints are already spent this round.' },
    };
    render();
    return;
  }
  let working = state;
  let word = findHint(working);
  let redrawText = '';
  if (!word) {
    const oldEcho = working.echoLetter ? working.echoLetter.toUpperCase() : '—';
    const redraw = redrawEchoLetter(working);
    if (redraw.ok) {
      working = redraw.state;
      redrawText = `No word fit Echo ${oldEcho}; it re-drew to ${redraw.to.toUpperCase()}. `;
      word = findHint(working);
    } else {
      state = {
        ...working,
        noHint: true,
        feedback: {
          type: 'error',
          text: `No valid next word for Echo ${oldEcho} in the word list. No further safe letter remains to re-draw.`,
        },
      };
      render();
      announce(state.feedback.text);
      return;
    }
  }
  if (!word) {
    state = {
      ...working,
      noHint: true,
      feedback: {
        type: 'error',
        text: `No valid next word for Echo ${working.echoLetter.toUpperCase()} in the word list, even after re-drawing.`,
      },
    };
    render();
    announce(state.feedback.text);
    return;
  }
  state = {
    ...working,
    score: Math.max(0, working.score - HINT_COST),
    hintsUsed: working.hintsUsed + 1,
    noHint: false,
    feedback: {
      type: 'info',
      text: `${redrawText}Hint: try ${word.toUpperCase()}. −${HINT_COST} points.`,
    },
  };
  render();
  announce(state.feedback.text);
  focusInput();
}

function updateClock() {
  const secondsLeft = Math.max(0, Math.ceil(state.timeLeft));
  if (lastDisplayedSecond === secondsLeft) return;
  lastDisplayedSecond = secondsLeft;
  el.hudTime.textContent = formatTime(state.timeLeft);
  el.hudTime.classList.toggle('is-danger', secondsLeft <= 15);
}

function frame(timestamp) {
  if (lastFrameTime === null) lastFrameTime = timestamp;
  const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.25);
  lastFrameTime = timestamp;
  if (!shotName && currentScreen === 'play' && state.status === 'playing') {
    const before = state.status;
    state = tick(state, dt);
    updateClock();
    if (before === 'playing' && state.status === 'ended') finishRound();
  }
  window.requestAnimationFrame(frame);
}

function handleGlobalKeydown(event) {
  const typing = document.activeElement === el.input;
  const key = event.key;
  if (typing && key === ' ') {
    event.preventDefault();
    return;
  }
  if (key === 'Escape') {
    if (currentScreen === 'play' && state.status === 'playing') {
      event.preventDefault();
      pauseRound();
    } else if (currentScreen === 'paused') {
      event.preventDefault();
      resumeRound();
    }
    return;
  }
  if ((key === 'p' || key === 'P') && !typing) {
    if (currentScreen === 'play' && state.status === 'playing') {
      event.preventDefault();
      pauseRound();
    } else if (currentScreen === 'paused') {
      event.preventDefault();
      resumeRound();
    }
    return;
  }
  if (key === ' ' && !typing && event.target?.tagName !== 'BUTTON') {
    if (currentScreen === 'start' || currentScreen === 'end') {
      event.preventDefault();
      startRound();
    }
  }
}

el.startBtn.addEventListener('click', startRound);
el.restartBtn.addEventListener('click', startRound);
el.pauseNewGameBtn.addEventListener('click', startRound);
el.resumeBtn.addEventListener('click', resumeRound);
el.pauseBtn.addEventListener('click', pauseRound);
el.hintBtn.addEventListener('click', useHint);
el.form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitCurrentWord();
});
el.input.addEventListener('input', () => {
  const cleaned = el.input.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, 8);
  if (el.input.value !== cleaned) el.input.value = cleaned;
});
document.addEventListener('keydown', handleGlobalKeydown);

const gameApi = {
  setState(nextState) {
    state = nextState;
  },
  showScreen,
  render,
};

if (shotName === 'start' || shotName === 'play' || shotName === 'end') {
  stageShot(shotName, gameApi);
} else {
  showScreen('start');
  render();
}

window.requestAnimationFrame(frame);
