/** Random generator whose position in the sequence can be saved and restored (saved games). */
export interface Rng {
  (): number;
  save(): number;
  load(state: number): void;
}

/** Small deterministic PRNG (mulberry32). Returns floats in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    save: () => a,
    load: (state: number) => {
      a = state >>> 0;
    },
  });
}
