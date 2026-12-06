// Word Echo — every tuning number in one place.
// A round is 90 seconds; the chain is complete at 10 words (start word + 9 links).
export const ROUND_SECONDS = 90;
export const TARGET_CHAIN = 10;
export const MAX_STRIKES = 3;
export const HINTS_PER_ROUND = 2;
export const HINT_COST = 20;

// A wrong word costs 5 seconds as well as a strike.
export const STRIKE_TIME_PENALTY = 5;

// Rare letters pay extra; the Echo Letter must come from this safe set so a
// next word almost always exists in the list.
export const RARE_LETTERS = ['j', 'q', 'x', 'z'];
export const RARE_LETTER_BONUS = 15;
export const SAFE_ECHO_LETTERS = ['a', 'e', 'i', 'o', 'u', 's', 't', 'r', 'n', 'l'];

// Words in the list are 3 to 8 letters long; shorter or longer guesses are refused.
export const MIN_WORD_LENGTH = 3;
export const MAX_WORD_LENGTH = 8;

// Scoring: 10 points per letter, times a combo that grows 0.1 per link to 2.0.
export const BASE_POINTS_PER_LETTER = 10;
export const COMBO_STEP = 0.1;
export const MAX_COMBO = 2;
