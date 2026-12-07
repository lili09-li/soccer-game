// A tiny seeded generator (mulberry32). One stream feeds every random choice in the
// game — the crowd, the kickoff, the AI's decisions — always in the same order, so the
// same seed always gives the same match and the same screenshot scenes.
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;

  // One draw from the stream: stir the state, then read out a number in [0, 1).
  // Written as separate steps on purpose — each stir is one line, easy to check.
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    const first = t ^ (t >>> 15);
    const second = t | 1;
    t = Math.imul(first, second);
    const third = t ^ (t >>> 7);
    const fourth = t | 61;
    t = t ^ (t + Math.imul(third, fourth));
    const mixed = (t ^ (t >>> 14)) >>> 0;
    return mixed / 4294967296;
  };

  const range = (min, max) => min + (max - min) * next();
  const pick = (list) => list[Math.floor(next() * list.length)];

  return { next, range, pick };
}
