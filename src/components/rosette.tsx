/** Banknote-style pattern. Each seed gives a different, stable shape. */
const SHAPES = [
  { petals: 9, depth: 0.42, turns: 4 },
  { petals: 13, depth: 0.3, turns: 5 },
  { petals: 7, depth: 0.55, turns: 3 },
  { petals: 11, depth: 0.36, turns: 4 },
  { petals: 8, depth: 0.48, turns: 3 },
  { petals: 15, depth: 0.26, turns: 4 },
];

const cache = new Map<number, string[]>();

function paths(index: number): string[] {
  const cached = cache.get(index);
  if (cached) return cached;
  const { petals, depth, turns } = SHAPES[index];
  const result = Array.from({ length: turns * 2 }, (_, ring) => {
    const phase = (ring * Math.PI) / turns;
    const steps = 240;
    let d = "";
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const radius = 96 * (1 - depth / 2 + (depth / 2) * Math.sin(petals * angle + phase));
      const inner = radius * (1 - (ring % 2) * 0.35);
      d += `${i ? "L" : "M"}${(100 + inner * Math.cos(angle)).toFixed(1)} ${(100 + inner * Math.sin(angle)).toFixed(1)}`;
    }
    return `${d}Z`;
  });
  cache.set(index, result);
  return result;
}

export function Rosette({ seed, className }: { seed: number; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className} fill="none" stroke="currentColor">
      {paths(seed % SHAPES.length).map((d, i) => (
        <path key={i} d={d} strokeWidth="0.7" />
      ))}
    </svg>
  );
}
