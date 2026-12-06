// A small seeded random generator (mulberry32): the same seed always gives the
// same start word, which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  // Coerce any seed to an unsigned 32-bit integer so a string seed cannot break it.
  let value = (Number(seed) || 0) >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
