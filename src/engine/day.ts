// 하루 영업 시뮬레이션. React와 무관한 순수 함수라서 테스트·재사용이 쉽다.
// 무엇을 파는지(메뉴, 가격, 손님 수, 특별 손님, 단골)는 전부 DayConfig로 바깥에서 주입한다.

import { pickWeighted, rand, randInt } from './rng.ts';
import { EMPTY, QUALITY_RANK, advance, cook, pour, type GriddleSpec, type Quality, type Slot } from './station.ts';

export type MenuEntry = {
  id: string;
  price: number; // 개당 판매가
  cost: number; // 개당 재료비
  weight: number; // 주문 빈도 가중치
  speed: number; // 익는 속도 배율
};

/** 손님 성격: 특별 손님·단골이 일반 손님과 다르게 계산되는 부분 */
export type Traits = {
  onlyPerfect?: boolean; // 완벽한 것만 받음 (평론가)
  payMul?: number; // 내는 돈 배율
  repBonus?: number; // 만족하면 추가 평판
};

/** 가끔 섞여 오는 특별 손님 종류 */
export type SpecialSpec = {
  tag: string;
  name: string;
  weight: number;
  faces?: string[];
  qty?: [number, number];
  maxKinds?: number;
  patienceMul?: number;
  traits: Traits;
};

/** 정해진 시각에 오는 손님 (단골). 주문도 미리 정해져 있다 */
export type Guest = {
  at: number;
  tag: string;
  name: string;
  face: string;
  order: OrderLine[];
  patienceMul?: number;
  traits?: Traits;
  line?: string; // 만족하고 떠날 때 하는 말
};

export type DayConfig = {
  lengthMs: number; // 영업 시간 (실제 시간)
  slots: number;
  griddle: GriddleSpec;
  menu: MenuEntry[];
  spawnMs: [number, number]; // 손님 등장 간격
  maxCustomers: number; // 동시에 기다리는 최대 손님
  patienceMs: number; // 1개 주문 손님 기준 인내심
  qty: [number, number]; // 메뉴 한 종류당 주문 개수
  maxKinds: number; // 한 손님이 섞어 주문하는 최대 종류 수
  faces: string[];
  seed: number;
  specials?: SpecialSpec[];
  specialChance?: number; // 새 손님이 특별 손님일 확률
  guests?: Guest[];
};

export type OrderLine = { item: string; qty: number };
export type Customer = {
  id: number;
  face: string;
  order: OrderLine[];
  patience: number;
  maxPatience: number;
  tag?: string; // 특별 손님·단골 구분용
  name?: string;
  traits?: Traits;
  line?: string;
};
export type TrayItem = { item: string; quality: Quality };

export type Outcome = 'perfect' | 'happy' | 'complaint' | 'left';

export type DayLog = {
  revenue: number;
  tips: number;
  ingredient: number;
  served: number;
  left: number; // 기다리다 떠난 손님
  sold: number;
  perfect: number;
  burnt: number;
  wasted: number; // 직접 버린 것
  complaints: number; // 덜 익거나 탄 걸 받고 불평한 손님
  penalty: number; // 불평 손님에게 물어준 돈
  rep: number; // 평판 변화량
  maxCombo: number;
  tagged: { tag: string; outcome: Outcome }[]; // 특별 손님·단골 결과
};

export type DayState = {
  t: number;
  seed: number;
  slots: Slot[];
  tray: TrayItem[];
  customers: Customer[];
  pendingGuests: Guest[];
  nextSpawn: number;
  nextId: number;
  combo: number; // 완벽한 붕어빵만 받은 손님 연속 수
  log: DayLog;
  closed: boolean; // 영업 종료 시각 지남 (새 손님 없음)
  over: boolean; // 종료 + 남은 손님 없음 → 정산
};

export const PATIENCE_PER_EXTRA = 2500; // 주문 1개 늘 때마다 더 기다려 주는 시간
export const PERFECT_TIP_RATE = 0.2;
export const BAD_PENALTY_RATE = 0.5; // 덜 익거나 탄 걸 주면 값의 절반을 물어준다
export const COMBO_STEP = 0.1; // 콤보 1 늘 때마다 판매액의 10%를 추가 팁으로
export const COMBO_MAX_BONUS = 10; // 추가 팁은 최대 +100%
export const CRITIC_REP_LOSS = 3; // 까다로운 손님을 실망시키면 잃는 평판

export function emptyLog(): DayLog {
  return {
    revenue: 0,
    tips: 0,
    ingredient: 0,
    served: 0,
    left: 0,
    sold: 0,
    perfect: 0,
    burnt: 0,
    wasted: 0,
    complaints: 0,
    penalty: 0,
    rep: 0,
    maxCombo: 0,
    tagged: [],
  };
}

export function startDay(cfg: DayConfig): DayState {
  return {
    t: 0,
    seed: cfg.seed,
    slots: Array.from({ length: cfg.slots }, () => EMPTY),
    tray: [],
    customers: [],
    pendingGuests: [...(cfg.guests ?? [])].sort((a, b) => a.at - b.at),
    nextSpawn: 1500,
    nextId: 1,
    combo: 0,
    log: emptyLog(),
    closed: false,
    over: false,
  };
}

function randomOrder(seed: number, cfg: DayConfig, qty: [number, number], maxKinds: number): { seed: number; order: OrderLine[] } {
  const kinds = randInt(seed, 1, Math.max(1, Math.min(maxKinds, cfg.menu.length)));
  seed = kinds.seed;
  const pool = [...cfg.menu];
  const order: OrderLine[] = [];
  for (let k = 0; k < kinds.value; k++) {
    const picked = pickWeighted(seed, pool);
    seed = picked.seed;
    pool.splice(picked.value.index, 1);
    const q = randInt(seed, qty[0], qty[1]);
    seed = q.seed;
    order.push({ item: picked.value.item.id, qty: q.value });
  }
  return { seed, order };
}

function patienceFor(order: OrderLine[], cfg: DayConfig, mul = 1): number {
  const total = order.reduce((sum, l) => sum + l.qty, 0);
  return Math.round((cfg.patienceMs + PATIENCE_PER_EXTRA * (total - 1)) * mul);
}

function makeCustomer(seed: number, id: number, cfg: DayConfig): { seed: number; customer: Customer } {
  // 일정 확률로 특별 손님
  let special: SpecialSpec | undefined;
  if (cfg.specials?.length && cfg.specialChance) {
    const roll = rand(seed);
    seed = roll.seed;
    if (roll.value < cfg.specialChance) {
      const picked = pickWeighted(seed, cfg.specials);
      seed = picked.seed;
      special = picked.value.item;
    }
  }
  const made = randomOrder(seed, cfg, special?.qty ?? cfg.qty, special?.maxKinds ?? cfg.maxKinds);
  seed = made.seed;
  const faces = special?.faces ?? cfg.faces;
  const face = randInt(seed, 0, faces.length - 1);
  seed = face.seed;
  const patience = patienceFor(made.order, cfg, special?.patienceMul);
  return {
    seed,
    customer: {
      id,
      face: faces[face.value],
      order: made.order,
      patience,
      maxPatience: patience,
      ...(special && { tag: special.tag, name: special.name, traits: special.traits }),
    },
  };
}

export function tick(s: DayState, dt: number, cfg: DayConfig): DayState {
  if (s.over) return s;
  const t = s.t + dt;
  const slots = s.slots.map((slot) => cook(slot, dt, cfg.griddle));

  const customers: Customer[] = [];
  const gone: Customer[] = [];
  for (const c of s.customers) {
    const patience = c.patience - dt;
    if (patience <= 0) gone.push(c);
    else customers.push({ ...c, patience });
  }

  let { seed, nextSpawn, nextId, pendingGuests } = s;
  const closed = t >= cfg.lengthMs;

  // 약속된 손님(단골)이 먼저. 자리가 없으면 자리가 날 때까지 기다린다
  if (!closed && pendingGuests.length && pendingGuests[0].at <= t && customers.length < cfg.maxCustomers) {
    const g = pendingGuests[0];
    const patience = patienceFor(g.order, cfg, g.patienceMul);
    customers.push({ id: nextId++, face: g.face, order: g.order, patience, maxPatience: patience, tag: g.tag, name: g.name, traits: g.traits, line: g.line });
    pendingGuests = pendingGuests.slice(1);
  } else if (!closed && t >= nextSpawn) {
    if (customers.length < cfg.maxCustomers) {
      const made = makeCustomer(seed, nextId, cfg);
      customers.push(made.customer);
      nextId++;
      const gap = randInt(made.seed, cfg.spawnMs[0], cfg.spawnMs[1]);
      seed = gap.seed;
      nextSpawn = t + gap.value;
    } else {
      nextSpawn = t + 1000; // 자리가 없으면 잠시 뒤 다시 시도
    }
  }

  let log = s.log;
  let combo = s.combo;
  if (gone.length) {
    combo = 0; // 손님을 놓치면 콤보가 끊긴다
    log = {
      ...log,
      left: log.left + gone.length,
      rep: log.rep - gone.length,
      tagged: [...log.tagged, ...gone.filter((c) => c.tag).map((c) => ({ tag: c.tag!, outcome: 'left' as const }))],
    };
  }
  // 마감 시각에 아직 안 온 단골은 오늘은 오지 않는다
  if (closed && pendingGuests.length) pendingGuests = [];
  return { ...s, t, slots, customers, pendingGuests, seed, nextSpawn, nextId, combo, log, closed, over: closed && customers.length === 0 };
}

/** 틀 한 칸을 탭: 비어 있으면 selected 재료로 반죽, 굽는 중이면 뒤집기/꺼내기 */
export function tapSlot(s: DayState, index: number, selected: string, cfg: DayConfig): DayState {
  const slot = s.slots[index];
  if (!slot || s.over) return s;
  const slots = [...s.slots];

  if (slot.kind === 'empty') {
    const menu = cfg.menu.find((m) => m.id === selected);
    if (!menu) return s;
    slots[index] = pour(menu.id, menu.speed);
    return { ...s, slots, log: { ...s.log, ingredient: s.log.ingredient + menu.cost } };
  }

  const result = advance(slot, cfg.griddle);
  slots[index] = result.slot;
  if (!result.done) return { ...s, slots };
  // 탄 것도 판매대에 놓인다. 버릴지 말지는 플레이어가 정한다
  const log = result.done.quality === 'burnt' ? { ...s.log, burnt: s.log.burnt + 1 } : s.log;
  return { ...s, slots, tray: [...s.tray, result.done], log };
}

/** 보관대의 붕어빵을 버린다 (덜 익거나 탄 걸 손님에게 주기 싫을 때) */
export function discard(s: DayState, index: number): DayState {
  if (!s.tray[index]) return s;
  return { ...s, tray: s.tray.filter((_, i) => i !== index), log: { ...s.log, wasted: s.log.wasted + 1 } };
}

export type ServeResult =
  | { ok: true; state: DayState; earned: number; tip: number; complaint: boolean; combo: number; outcome: Outcome }
  | { ok: false; state: DayState; missing: OrderLine[] };

/** 손님에게 건네기. 보관대에서 잘 익은 것부터 꺼내 쓴다. 모자라면 아무것도 바뀌지 않는다 */
export function serve(s: DayState, customerId: number, cfg: DayConfig): ServeResult {
  const customer = s.customers.find((c) => c.id === customerId);
  if (!customer) return { ok: false, state: s, missing: [] };

  const pool = [...s.tray].sort((a, b) => QUALITY_RANK[a.quality] - QUALITY_RANK[b.quality]);
  const used: TrayItem[] = [];
  const missing: OrderLine[] = [];
  for (const line of customer.order) {
    let need = line.qty;
    for (let j = 0; j < pool.length && need > 0; ) {
      if (pool[j].item === line.item) {
        used.push(pool.splice(j, 1)[0]);
        need--;
      } else j++;
    }
    if (need > 0) missing.push({ item: line.item, qty: need });
  }
  if (missing.length) return { ok: false, state: s, missing };

  const traits = customer.traits ?? {};
  const priceOf = (id: string) => cfg.menu.find((m) => m.id === id)?.price ?? 0;
  const isBad = (u: TrayItem) => u.quality === 'raw' || u.quality === 'burnt';
  const perfectCount = used.filter((u) => u.quality === 'perfect').length;
  const allPerfect = perfectCount === used.length;
  const anyRaw = used.some((u) => u.quality === 'raw');
  const anyBurnt = used.some((u) => u.quality === 'burnt');
  // 까다로운 손님은 완벽하지 않으면 그 자체로 불평
  const complaint = anyRaw || anyBurnt || (!!traits.onlyPerfect && !allPerfect);

  // 잘 구운 것만 돈을 받고, 덜 익거나 탄 건 돈을 못 받는 데다 사과로 값의 일부를 물어준다
  const payMul = complaint && traits.onlyPerfect ? 0 : (traits.payMul ?? 1);
  const paid = Math.round((used.filter((u) => !isBad(u)).reduce((sum, u) => sum + priceOf(u.item), 0) * payMul) / 10) * 10;
  const penalty = used.filter(isBad).reduce((sum, u) => sum + Math.round((priceOf(u.item) * BAD_PENALTY_RATE) / 10) * 10, 0);

  // 콤보: 완벽한 것만 받은 손님이 이어지면 쌓이고, 아니면 끊긴다
  const combo = allPerfect ? s.combo + 1 : 0;
  const tipRate = allPerfect ? PERFECT_TIP_RATE + COMBO_STEP * Math.min(combo - 1, COMBO_MAX_BONUS) : 0;
  const tip = Math.round((paid * tipRate) / 10) * 10;

  const rep = complaint
    ? -(traits.onlyPerfect ? CRITIC_REP_LOSS : anyBurnt ? 2 : 1)
    : 1 + (allPerfect ? 1 : 0) + (traits.repBonus ?? 0);
  const outcome: Outcome = complaint ? 'complaint' : allPerfect ? 'perfect' : 'happy';

  const log: DayLog = {
    ...s.log,
    revenue: s.log.revenue + paid,
    penalty: s.log.penalty + penalty,
    tips: s.log.tips + tip,
    served: s.log.served + 1,
    sold: s.log.sold + used.length,
    perfect: s.log.perfect + perfectCount,
    complaints: s.log.complaints + (complaint ? 1 : 0),
    rep: s.log.rep + rep,
    maxCombo: Math.max(s.log.maxCombo, combo),
    tagged: customer.tag ? [...s.log.tagged, { tag: customer.tag, outcome }] : s.log.tagged,
  };
  return {
    ok: true,
    earned: paid - penalty, // 음수일 수 있다
    tip,
    complaint,
    combo,
    outcome,
    state: { ...s, tray: pool, combo, customers: s.customers.filter((c) => c.id !== customerId), log },
  };
}
