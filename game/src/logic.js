// Word Echo — the rules, with no drawing and no browser in it.
// A game is a plain state object; every function below takes a state and
// returns either a verdict or a new state, so the UI and the screenshot
// scenes both play by exactly the same rules.
import {
  BASE_POINTS_PER_LETTER,
  COMBO_STEP,
  MAX_COMBO,
  MAX_STRIKES,
  MAX_WORD_LENGTH,
  MIN_WORD_LENGTH,
  RARE_LETTERS,
  RARE_LETTER_BONUS,
  ROUND_SECONDS,
  SAFE_ECHO_LETTERS,
  STRIKE_TIME_PENALTY,
  TARGET_CHAIN,
} from './config.js';
import { createRandom } from './random.js';
import { START_WORDS, WORDS } from './words.js';

const WORD_SET = new Set(WORDS);
const SAFE_SET = new Set(SAFE_ECHO_LETTERS);

// The safe letters inside a word, in priority order: the first one is the
// Echo Letter for the next word. A word with no safe letter has no echo,
// which the hint path can re-draw around.
export function echoCandidatesFor(word) {
  const letters = String(word).toLowerCase();
  return SAFE_ECHO_LETTERS.filter((letter) => letters.includes(letter));
}

export function echoLetterFor(word, offset = 0) {
  const candidates = echoCandidatesFor(word);
  if (candidates.length === 0) return null;
  const index = ((offset % candidates.length) + candidates.length) % candidates.length;
  return candidates[index];
}

export function chainLetterFor(word) {
  return String(word).slice(-1).toLowerCase();
}

export function createGame(seed = 1) {
  const random = createRandom(seed);
  const startWord = START_WORDS[Math.floor(random() * START_WORDS.length)];
  return {
    seed,
    startWord,
    chain: [startWord],
    history: [{ word: startWord, kind: 'start', points: 0 }],
    score: 0,
    timeLeft: ROUND_SECONDS,
    strikes: 0,
    hintsUsed: 0,
    wordsPlayed: 0,
    echoOffset: 0,
    echoLetter: echoLetterFor(startWord, 0),
    complete: false,
    status: 'ready',
    endReason: null,
    feedback: null,
  };
}

// Points for one accepted word: length times 10, plus rare-letter bonuses,
// times a combo that grows with the chain and caps at 2.0.
export function scoreBreakdown(word, chainLength) {
  const letters = [...String(word).toLowerCase()];
  const rareCount = letters.filter((letter) => RARE_LETTERS.includes(letter)).length;
  const base = letters.length * BASE_POINTS_PER_LETTER;
  const rareBonus = rareCount * RARE_LETTER_BONUS;
  const combo = Math.min(MAX_COMBO, 1 + COMBO_STEP * Math.max(0, chainLength - 1));
  return {
    points: Math.round((base + rareBonus) * combo),
    base,
    rareCount,
    rareBonus,
    combo,
  };
}

export function scoreWord(word, chainLength) {
  return scoreBreakdown(word, chainLength).points;
}

// A word is accepted only when every rule holds; the reason names the first
// rule it breaks, so the player always knows what to fix.
export function validateWord(state, rawWord) {
  const word = String(rawWord ?? '').trim().toLowerCase();
  if (state.complete) return { ok: false, reason: 'This chain is already complete.' };
  if (!/^[a-z]+$/.test(word)) return { ok: false, reason: 'Use letters only.' };
  if (word.length < MIN_WORD_LENGTH) {
    return { ok: false, reason: `Too short — use at least ${MIN_WORD_LENGTH} letters.` };
  }
  if (word.length > MAX_WORD_LENGTH) {
    return { ok: false, reason: `Too long — use ${MAX_WORD_LENGTH} letters or fewer.` };
  }
  if (!WORD_SET.has(word)) {
    return { ok: false, reason: `${word.toUpperCase()} is not in the word list.` };
  }
  if (state.chain.some((used) => used.toLowerCase() === word)) {
    return { ok: false, reason: `${word.toUpperCase()} was already used in this chain.` };
  }
  const previous = state.chain[state.chain.length - 1];
  const chainLetter = chainLetterFor(previous);
  if (word[0] !== chainLetter) {
    return {
      ok: false,
      reason: `${word.toUpperCase()} must start with the Chain Letter ${chainLetter.toUpperCase()}.`,
    };
  }
  if (!state.echoLetter) {
    return { ok: false, reason: 'No Echo Letter is available — use a hint to re-draw it.' };
  }
  if (!word.includes(state.echoLetter)) {
    return {
      ok: false,
      reason: `${word.toUpperCase()} must contain the Echo Letter ${state.echoLetter.toUpperCase()}.`,
    };
  }
  return { ok: true, reason: null };
}

export function applyWord(state, rawWord) {
  const word = String(rawWord ?? '').trim().toLowerCase();
  const check = validateWord(state, word);
  if (!check.ok) return { ok: false, reason: check.reason, state };
  const chain = [...state.chain, word];
  const breakdown = scoreBreakdown(word, chain.length);
  const nextEchoLetter = echoLetterFor(word, 0);
  const complete = chain.length >= TARGET_CHAIN;
  const history = [
    ...state.history,
    {
      word,
      kind: 'player',
      points: breakdown.points,
      combo: breakdown.combo,
      rareCount: breakdown.rareCount,
      chainLength: chain.length,
    },
  ];
  return {
    ok: true,
    reason: null,
    points: breakdown.points,
    breakdown,
    chainLength: chain.length,
    echoLetter: nextEchoLetter,
    state: {
      ...state,
      chain,
      history,
      score: state.score + breakdown.points,
      wordsPlayed: state.wordsPlayed + 1,
      echoOffset: 0,
      echoLetter: nextEchoLetter,
      complete,
      status: complete ? 'ended' : state.status,
      endReason: complete ? 'complete' : state.endReason,
    },
  };
}

// The first word in the list that satisfies every rule right now, or null
// when none does. The list is sorted, so the hint is deterministic.
export function findHint(state) {
  if (state.complete) return null;
  for (const word of WORDS) {
    if (validateWord(state, word).ok) return word;
  }
  return null;
}

// Move the Echo Letter to the next safe letter of the previous word, for
// when no word in the list fits the current echo.
export function redrawEchoLetter(state) {
  const previous = state.chain[state.chain.length - 1];
  const candidates = echoCandidatesFor(previous);
  const nextOffset = state.echoOffset + 1;
  if (nextOffset >= candidates.length) {
    return {
      ok: false,
      state,
      reason: 'No further safe Echo Letter remains in the previous word.',
    };
  }
  const echoLetter = candidates[nextOffset];
  return {
    ok: true,
    from: state.echoLetter,
    to: echoLetter,
    state: { ...state, echoOffset: nextOffset, echoLetter },
  };
}

// A wrong word costs a strike and five seconds; three strikes end the round.
export function registerStrike(state, reason) {
  if (state.status === 'ended') return state;
  const strikes = state.strikes + 1;
  const timeLeft = Math.max(0, state.timeLeft - STRIKE_TIME_PENALTY);
  const outOfStrikes = strikes >= MAX_STRIKES;
  const outOfTime = timeLeft <= 0;
  const ended = outOfStrikes || outOfTime;
  return {
    ...state,
    strikes,
    timeLeft,
    status: ended ? 'ended' : state.status,
    endReason: outOfStrikes ? 'strikes' : outOfTime ? 'time' : state.endReason,
    feedback: {
      type: 'error',
      text: `${reason} −${STRIKE_TIME_PENALTY}s · Strike ${strikes}/${MAX_STRIKES}.`,
    },
  };
}

// The clock only runs while the round is playing; reaching zero ends it.
export function tick(state, dt) {
  if (state.status !== 'playing') return state;
  const timeLeft = Math.max(0, state.timeLeft - Math.max(0, dt));
  if (timeLeft <= 0) {
    return { ...state, timeLeft: 0, status: 'ended', endReason: 'time' };
  }
  return { ...state, timeLeft };
}
