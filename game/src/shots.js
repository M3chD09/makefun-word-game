// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game, so the frame is what a short game really
// looks like — and the same seed always gives the same frame.
import { TARGET_CHAIN } from './config.js';
import { applyWord, createGame, validateWord } from './logic.js';
import { WORDS } from './words.js';

export const SHOT_SEED = 7;

// The play scene keeps 42 seconds on the clock: mid-round, not a fresh start.
export const SHOT_PLAY_SECONDS = 42;

// Seeded chains, each step checked against the real rules in advanceChain:
// lantern -> narrow -> water -> raven -> nature -> eagle -> earth -> happy
// -> yacht -> tall. Every link starts with the previous word's last letter
// and carries its Echo Letter.
const PLAY_WORDS = ['narrow', 'water', 'raven', 'nature'];
const END_WORDS = [
  'narrow',
  'water',
  'raven',
  'nature',
  'eagle',
  'earth',
  'happy',
  'yacht',
  'tall',
];

function createLanternStart() {
  for (let seed = 1; seed < 500; seed += 1) {
    const candidate = createGame(seed);
    if (candidate.startWord === 'lantern') return candidate;
  }
  return createGame(SHOT_SEED);
}

function advanceChain(state, preferredWords) {
  let next = state;
  for (const preferred of preferredWords) {
    let word = preferred;
    if (!validateWord(next, word).ok) {
      word = WORDS.find((candidate) => validateWord(next, candidate).ok);
    }
    if (!word) throw new Error('No valid shot word was available.');
    const applied = applyWord(next, word);
    if (!applied.ok) throw new Error(`Shot word failed validation: ${applied.reason}`);
    next = applied.state;
  }
  return next;
}

function successFeedback(state) {
  const last = state.history[state.history.length - 1];
  return {
    type: 'success',
    text: `+${last.points} points — ${last.word.toUpperCase()} accepted. Echo Letter: ${state.echoLetter.toUpperCase()}.`,
  };
}

export function buildShotState(name) {
  if (name === 'start') {
    return createGame(SHOT_SEED);
  }
  if (name === 'play') {
    const state = advanceChain(createLanternStart(), PLAY_WORDS);
    return {
      ...state,
      timeLeft: SHOT_PLAY_SECONDS,
      status: 'playing',
      feedback: successFeedback(state),
    };
  }
  if (name === 'end') {
    const state = advanceChain(createLanternStart(), END_WORDS);
    if (state.chain.length !== TARGET_CHAIN) {
      throw new Error(`End shot reached ${state.chain.length} words, expected ${TARGET_CHAIN}.`);
    }
    return {
      ...state,
      timeLeft: 0,
      status: 'ended',
      complete: true,
      endReason: 'complete',
      feedback: successFeedback(state),
    };
  }
  throw new Error(`Unknown shot: ${name}`);
}

// Stage a scene into the live game object, paint it, then flag it ready.
export function stageShot(name, game) {
  const state = buildShotState(name);
  game.setState(state);
  if (name === 'start') game.showScreen('start');
  else if (name === 'play') game.showScreen('play');
  else game.showScreen('end');
  game.render();
  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  }
}
