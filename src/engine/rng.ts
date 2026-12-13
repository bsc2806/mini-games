// 시드 기반 난수 (mulberry32). 다음 시드를 함께 돌려줘서 엔진을 순수 함수로 유지한다.
// 같은 시드면 같은 하루가 재현되므로 테스트와 디버깅이 쉬워진다.

export type Rolled<T> = { value: T; seed: number };

export function rand(seed: number): Rolled<number> {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** min 이상 max 이하 정수 */
export function randInt(seed: number, min: number, max: number): Rolled<number> {
  const r = rand(seed);
  return { value: min + Math.floor(r.value * (max - min + 1)), seed: r.seed };
}

/** weight 비율대로 하나 고른다. index는 원래 배열 위치 */
export function pickWeighted<T extends { weight: number }>(
  seed: number,
  items: readonly T[],
): Rolled<{ item: T; index: number }> {
  const total = items.reduce((sum, it) => sum + it.weight, 0);
  const r = rand(seed);
  let x = r.value * total;
  for (let i = 0; i < items.length; i++) {
    x -= items[i].weight;
    if (x < 0) return { value: { item: items[i], index: i }, seed: r.seed };
  }
  return { value: { item: items[items.length - 1], index: items.length - 1 }, seed: r.seed };
}
