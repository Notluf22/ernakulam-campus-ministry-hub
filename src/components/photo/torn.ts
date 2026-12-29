// Deterministic torn-paper clip-paths. Same seed, same edge, so server and browser render identically.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Piece whose bottom edge is torn; lo/hi are % of its height. */
export function tornBottom(seed: number, lo = 82, hi = 100, n = 36): string {
  const r = rng(seed);
  const pts = ["0% 0%", "100% 0%"];
  for (let i = 0; i <= n; i++) pts.push(`${r1(100 - (100 * i) / n)}% ${r1(lo + r() * (hi - lo))}%`);
  return `polygon(${pts.join(", ")})`;
}

/** Piece whose top edge is torn. */
export function tornTop(seed: number, lo = 0, hi = 20, n = 36): string {
  const r = rng(seed);
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(`${r1((100 * i) / n)}% ${r1(lo + r() * (hi - lo))}%`);
  pts.push("100% 100%", "0% 100%");
  return `polygon(${pts.join(", ")})`;
}

/** Small tears on all four edges, for a torn-out photo. */
export function tornAll(seed: number, jag = 2.2, n = 14): string {
  const r = rng(seed);
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(`${r1((100 * i) / n)}% ${r1(r() * jag)}%`);
  for (let i = 1; i < n; i++) pts.push(`${r1(100 - r() * jag * 0.7)}% ${r1((100 * i) / n)}%`);
  for (let i = 0; i <= n; i++) pts.push(`${r1(100 - (100 * i) / n)}% ${r1(100 - r() * jag)}%`);
  for (let i = 1; i < n; i++) pts.push(`${r1(r() * jag * 0.7)}% ${r1(100 - (100 * i) / n)}%`);
  return `polygon(${pts.join(", ")})`;
}
