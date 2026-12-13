// 버전이 붙은 세이브 데이터. 업데이트로 구조가 바뀌면 migrations에 변환 함수를 추가한다.
// 예: { 1: (v1) => ({ ...v1, version: 2, newField: 0 }) }

export type Migrations = Record<number, (old: any) => any>;

export function decodeSave<T>(
  json: string | null,
  current: number,
  migrations: Migrations,
  isValid: (data: unknown) => data is T,
): T | null {
  if (!json) return null;
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof data?.version !== 'number' || data.version > current) return null;
  while (data.version < current) {
    const migrate = migrations[data.version];
    if (!migrate) return null;
    data = migrate(data);
  }
  return isValid(data) ? data : null;
}

/** 구매 가능 여부 판단 (업그레이드 종류와 무관한 공통 규칙) */
export type Purchasable = { id: string; cost: number; requires?: string[] };
export type BuyCheck = 'ok' | 'owned' | 'locked' | 'money';

export function checkBuy(owned: readonly string[], money: number, item: Purchasable): BuyCheck {
  if (owned.includes(item.id)) return 'owned';
  if (item.requires?.some((r) => !owned.includes(r))) return 'locked';
  if (money < item.cost) return 'money';
  return 'ok';
}
