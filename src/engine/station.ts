// 조리 칸 상태머신: 빈칸 → 앞면 굽기 → (뒤집기) → 뒷면 굽기 → (꺼내기) → 빈칸
// 붕어빵 틀, 호떡 철판, 계란빵 틀처럼 "양면을 굽는" 조리기구에 공통으로 쓴다.

export type GriddleSpec = {
  cookMs: number; // 속도 1인 재료가 한 면이 딱 알맞게 익는 시간
  perfectWindow: number; // 1.0 ± 이 범위면 "완벽"
  burnAt: number; // 이 값 이상이면 "탐"
};

export type Quality = 'perfect' | 'good' | 'raw' | 'burnt';
export const QUALITY_RANK: Record<Quality, number> = { perfect: 0, good: 1, raw: 2, burnt: 3 };

/** 이 값 미만이면 덜 익음 */
export const RAW_BELOW = 0.75;

export type CookingSlot = {
  kind: 'cooking';
  item: string;
  speed: number; // 재료별 익는 속도 배율 (치즈 1.3 = 빨리 익고 빨리 탐)
  side: 0 | 1;
  progress: [number, number]; // 면별 익은 정도. 1.0이 딱 좋음
};
export type Slot = { kind: 'empty' } | CookingSlot;

export const EMPTY: Slot = { kind: 'empty' };

export function pour(item: string, speed: number): Slot {
  return { kind: 'cooking', item, speed, side: 0, progress: [0, 0] };
}

export function cook(slot: Slot, dt: number, spec: GriddleSpec): Slot {
  if (slot.kind !== 'cooking') return slot;
  const progress: [number, number] = [slot.progress[0], slot.progress[1]];
  // 탄 뒤로는 더 계산할 필요가 없으니 상한을 둔다
  progress[slot.side] = Math.min(progress[slot.side] + (dt * slot.speed) / spec.cookMs, spec.burnAt + 1);
  return { ...slot, progress };
}

export function judge(p: number, spec: GriddleSpec): Quality {
  if (p >= spec.burnAt) return 'burnt';
  if (p < RAW_BELOW) return 'raw';
  if (Math.abs(p - 1) <= spec.perfectWindow) return 'perfect';
  return 'good';
}

export function worse(a: Quality, b: Quality): Quality {
  return QUALITY_RANK[a] >= QUALITY_RANK[b] ? a : b;
}

/** 굽는 중인 칸을 탭했을 때: 앞면이면 뒤집고, 뒷면이면 꺼낸다 */
export function advance(
  slot: Slot,
  spec: GriddleSpec,
): { slot: Slot; done?: { item: string; quality: Quality } } {
  if (slot.kind !== 'cooking') return { slot };
  if (slot.side === 0) return { slot: { ...slot, side: 1 } };
  const quality = worse(judge(slot.progress[0], spec), judge(slot.progress[1], spec));
  return { slot: EMPTY, done: { item: slot.item, quality } };
}
