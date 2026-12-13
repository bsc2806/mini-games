// 세이브 데이터 + 콘텐츠 데이터 → 오늘의 영업 설정, 그리고 하루 정산·스테이지·단골 규칙

import { dateOf, daysUntil, inPeriod, isWeekend, seasonOf, type GameDate } from '../engine/calendar.ts';
import type { DayConfig, DayLog, Guest, SpecialSpec } from '../engine/day.ts';
import { rand, randInt } from '../engine/rng.ts';
import { checkBuy, type BuyCheck } from '../engine/save.ts';
import {
  AFFECTION,
  CALENDAR_START,
  CHAPTERS,
  DAY_LENGTH_MS,
  ENDLESS_GOAL_STEP,
  FILLINGS,
  MAX_HEARTS,
  MAX_REGULARS_PER_DAY,
  MAX_REP,
  MOLDS,
  POINTS_PER_HEART,
  REGULARS,
  SEASON_DEMAND,
  SHOPS,
  SPECIALS,
  SPECIAL_CHANCE,
  STAGE_SPEEDUP,
  STAR_PERFECT_RATE,
  UPGRADES,
  WEEKEND_DEMAND,
  type Chapter,
  type Filling,
  type Mold,
  type Regular,
  type Shop,
  type Upgrade,
} from './data.ts';
import type { RegularProgress, SaveData } from './saveData.ts';

export function todayOf(save: SaveData): GameDate {
  return dateOf(save.dayIndex, CALENDAR_START);
}

/** 각 목록에서 가진 것 중 가장 뒤(=가장 좋은) 것. 기본값은 첫 번째 */
function bestOwned<T extends { id: string }>(list: T[], prefix: string, owned: string[]): T {
  let best = list[0];
  for (const item of list) if (owned.includes(`${prefix}:${item.id}`)) best = item;
  return best;
}

export const currentShop = (save: SaveData): Shop => bestOwned(SHOPS, 'shop', save.owned);
export const currentMold = (save: SaveData): Mold => bestOwned(MOLDS, 'mold', save.owned);
export const slotsOf = (save: SaveData) => Math.min(currentMold(save).slots, currentShop(save).maxSlots);

// ── 스테이지 ──────────────────────────────────────────────

export type StageRef = { chapter: number; stage: number };

export type StageInfo = StageRef & {
  chapterIndex: number;
  chapterData: Chapter;
  stageCount: number;
  label: string; // "1-2"
  goal: number; // 만족한 손님 목표
  endless: boolean; // 마지막 장을 다 깬 뒤
};

export function stageAt(ref: StageRef): StageInfo {
  const last = CHAPTERS.length - 1;
  const chapterIndex = Math.min(ref.chapter, last);
  const chapterData = CHAPTERS[chapterIndex];
  const n = chapterData.goals.length;
  const endless = chapterIndex === last && ref.stage >= n;
  const goal = endless ? chapterData.goals[n - 1] + (ref.stage - n + 1) * ENDLESS_GOAL_STEP : chapterData.goals[Math.min(ref.stage, n - 1)];
  return { chapter: chapterIndex, stage: ref.stage, chapterIndex, chapterData, stageCount: n, label: `${chapterIndex + 1}-${ref.stage + 1}`, goal, endless };
}

export const currentRef = (save: SaveData): StageRef => ({ chapter: save.chapter, stage: save.stage });
export const stageOf = (save: SaveData) => stageAt(currentRef(save));
export const sameStage = (a: StageRef, b: StageRef) => a.chapter === b.chapter && a.stage === b.stage;

/** 지금까지 열린 스테이지 목록 (지도에 표시, 지나간 스테이지는 다시 할 수 있다) */
export function openedStages(save: SaveData): StageInfo[][] {
  const cur = stageOf(save);
  return CHAPTERS.slice(0, cur.chapterIndex + 1).map((ch, ci) => {
    const count = ci < cur.chapterIndex ? ch.goals.length : cur.stage + 1;
    return Array.from({ length: count }, (_, si) => stageAt({ chapter: ci, stage: si }));
  });
}

/** 만족한 손님 = 건네준 손님 중 불평하지 않은 손님 */
export const satisfiedOf = (log: DayLog) => log.served - log.complaints;

/** ★ 목표 달성 / ★★ 놓친 손님·불평 0 / ★★★ 완벽 비율 70% 이상 */
export function starsOf(log: DayLog, goal: number): number {
  if (satisfiedOf(log) < goal) return 0;
  let stars = 1;
  if (log.left === 0 && log.complaints === 0) stars++;
  if (log.sold > 0 && log.perfect / log.sold >= STAR_PERFECT_RATE) stars++;
  return stars;
}

/** 목표를 채웠으면 다음 스테이지로. 장의 마지막 스테이지면 다음 장으로 */
export function nextStage(ref: StageRef, cleared: boolean): StageRef & { chapterUp: boolean } {
  if (!cleared) return { ...ref, chapterUp: false };
  const info = stageAt(ref);
  const isLastChapter = info.chapterIndex === CHAPTERS.length - 1;
  if (ref.stage + 1 < info.stageCount || isLastChapter) return { chapter: info.chapterIndex, stage: ref.stage + 1, chapterUp: false };
  return { chapter: info.chapterIndex + 1, stage: 0, chapterUp: true };
}

// ── 메뉴 ─────────────────────────────────────────────────

export function seasonalNow(date: GameDate): Filling[] {
  return FILLINGS.filter((f) => f.season && inPeriod(date, f.season.from, f.season.to));
}

/** 7일 안에 시작하는 기간 한정 메뉴 (예고용) */
export function seasonalSoon(date: GameDate): { filling: Filling; inDays: number }[] {
  return FILLINGS.flatMap((f) => {
    if (!f.season || inPeriod(date, f.season.from, f.season.to)) return [];
    const inDays = daysUntil(date, f.season.from);
    return inDays <= 7 ? [{ filling: f, inDays }] : [];
  });
}

/** 팔 수 있는 메뉴: 그 장의 메뉴 + 기간 한정 */
export function menuOf(save: SaveData, date: GameDate, ref: StageRef = currentRef(save)): Filling[] {
  const chapterMenu = stageAt(ref).chapterData.menu;
  return FILLINGS.filter((f) => (f.season ? inPeriod(date, f.season.from, f.season.to) : chapterMenu.includes(f.id)));
}

// ── 단골 ─────────────────────────────────────────────────

export const progressOf = (save: SaveData, id: string): RegularProgress => save.regulars[id] ?? { visits: 0, points: 0, storySeen: 0 };
export const heartsOf = (p: RegularProgress) => Math.min(MAX_HEARTS, Math.floor(p.points / POINTS_PER_HEART));
export const regularTag = (id: string) => `reg:${id}`;

/** 오늘 찾아올 단골 (시드로 정해지므로 같은 날은 항상 같다) */
export function regularsToday(save: SaveData, ref: StageRef, menuIds: string[], seed: number): Guest[] {
  const guests: Guest[] = [];
  let s = seed ^ 0x5bd1e995;
  for (const r of REGULARS) {
    if (r.minChapter > ref.chapter || guests.length >= MAX_REGULARS_PER_DAY) continue;
    const roll = rand(s);
    s = roll.seed;
    if (roll.value >= r.chance) continue;
    const at = randInt(s, Math.round(DAY_LENGTH_MS * 0.08), Math.round(DAY_LENGTH_MS * 0.7));
    s = at.seed;
    guests.push(guestOf(save, r, menuIds, at.value));
  }
  return guests;
}

function guestOf(save: SaveData, r: Regular, menuIds: string[], at: number): Guest {
  const order = r.favorite.filter((f) => menuIds.includes(f.item));
  const hearts = heartsOf(progressOf(save, r.id));
  return {
    at,
    tag: regularTag(r.id),
    name: `${r.name}${hearts ? ' ' + '❤'.repeat(hearts) : ''}`,
    face: r.look,
    order: order.length ? order : [{ item: 'red_bean', qty: r.favorite[0].qty }],
    patienceMul: r.patienceMul,
    traits: { repBonus: 1 },
    line: r.lines[Math.min(hearts, r.lines.length - 1)],
  };
}

// ── 하루 설정 ────────────────────────────────────────────

export function demandOf(save: SaveData, date: GameDate): number {
  const season = SEASON_DEMAND[seasonOf(date.month)];
  const weekend = isWeekend(date) ? WEEKEND_DEMAND : 1;
  const rep = 1 + save.rep / 200;
  return season * weekend * rep;
}

export function specialsFor(chapter: number): SpecialSpec[] {
  return SPECIALS.filter((sp) => sp.minChapter <= chapter).map(({ tag, name, weight, faces, qty, maxKinds, patienceMul, traits }) => ({
    tag,
    name,
    weight,
    faces,
    qty,
    maxKinds,
    patienceMul,
    traits,
  }));
}

export function dayConfig(save: SaveData, ref: StageRef = currentRef(save)): DayConfig {
  const date = todayOf(save);
  const shop = currentShop(save);
  const mold = currentMold(save);
  const { chapterData: chapter, stage, chapterIndex } = stageAt(ref);
  // 같은 장 안에서도 스테이지가 오를수록 손님이 조금씩 빨리 온다 (최대 30%)
  const speed = demandOf(save, date) / (1 - Math.min(stage * STAGE_SPEEDUP, 0.3));
  const menu = menuOf(save, date, ref);
  const seed = (save.seed + save.dayIndex * 7919) | 0;
  return {
    lengthMs: DAY_LENGTH_MS,
    slots: slotsOf(save),
    griddle: mold.griddle,
    menu: menu.map(({ id, price, cost, weight, speed: s }) => ({
      id,
      price: Math.round((price * shop.priceMul) / 10) * 10,
      cost,
      weight,
      speed: s,
    })),
    spawnMs: [Math.round(chapter.spawnMs[0] / speed), Math.round(chapter.spawnMs[1] / speed)],
    maxCustomers: chapter.maxCustomers,
    patienceMs: chapter.patienceMs,
    qty: chapter.qty,
    maxKinds: chapter.maxKinds,
    faces: shop.faces,
    seed,
    specials: specialsFor(chapterIndex),
    specialChance: SPECIAL_CHANCE,
    guests: regularsToday(
      save,
      ref,
      menu.map((f) => f.id),
      seed,
    ),
  };
}

// ── 정산 ─────────────────────────────────────────────────

export type RegularNews = { name: string; hearts: number; text?: string; gift?: number; delta: number };

export type DayReport = DayLog & {
  rent: number;
  net: number;
  repBefore: number;
  repAfter: number;
  date: GameDate;
  stageLabel: string;
  goal: number;
  satisfied: number;
  cleared: boolean;
  stars: number;
  bestStars: number; // 이 스테이지 최고 기록 (이번 포함)
  replay: boolean; // 지나간 스테이지를 다시 한 날
  nextLabel: string;
  chapterUp?: { title: string; newFillings: string[] };
  regularNews: RegularNews[];
  gifts: number;
};

export function settle(save: SaveData, log: DayLog, ref: StageRef = currentRef(save)): { save: SaveData; report: DayReport } {
  const rent = currentShop(save).rent;
  const repAfter = Math.max(0, Math.min(MAX_REP, save.rep + log.rep));

  const played = stageAt(ref);
  const replay = !sameStage(ref, currentRef(save));
  const satisfied = satisfiedOf(log);
  const cleared = satisfied >= played.goal;
  const stars = starsOf(log, played.goal);
  const bestStars = Math.max(save.stars[played.label] ?? 0, stars);
  // 진행은 "지금 스테이지"를 깼을 때만
  const next = replay ? { ...currentRef(save), chapterUp: false } : nextStage(ref, cleared);

  // 단골 친밀도와 사연
  const regulars = { ...save.regulars };
  const regularNews: RegularNews[] = [];
  let gifts = 0;
  for (const r of REGULARS) {
    const visits = log.tagged.filter((x) => x.tag === regularTag(r.id));
    if (!visits.length) continue;
    const before = progressOf(save, r.id);
    const delta = visits.reduce((sum, v) => sum + AFFECTION[v.outcome], 0);
    const after: RegularProgress = { visits: before.visits + visits.length, points: Math.max(0, before.points + delta), storySeen: before.storySeen };
    const hearts = heartsOf(after);
    const unlocked = r.story.filter((st, i) => i >= before.storySeen && st.hearts <= hearts);
    after.storySeen = before.storySeen + unlocked.length;
    regulars[r.id] = after;
    if (unlocked.length) {
      for (const st of unlocked) {
        gifts += st.gift;
        regularNews.push({ name: r.name, hearts, text: st.text, gift: st.gift, delta });
      }
    } else {
      regularNews.push({ name: r.name, hearts, delta });
    }
  }

  const net = log.revenue + log.tips - log.ingredient - log.penalty - rent;
  const nextSave: SaveData = {
    ...save,
    dayIndex: save.dayIndex + 1,
    money: save.money + net + gifts,
    rep: repAfter,
    chapter: next.chapter,
    stage: next.stage,
    stars: { ...save.stars, [played.label]: bestStars },
    regulars,
    stats: {
      sold: save.stats.sold + log.sold,
      bestDay: Math.max(save.stats.bestDay, net),
      bestCombo: Math.max(save.stats.bestCombo, log.maxCombo),
    },
  };

  let chapterUp: DayReport['chapterUp'];
  if (next.chapterUp) {
    const after = stageOf(nextSave).chapterData;
    const added = after.menu.filter((id) => !played.chapterData.menu.includes(id));
    chapterUp = { title: after.title, newFillings: added.map((id) => FILLINGS.find((f) => f.id === id)?.name ?? id) };
  }

  return {
    save: nextSave,
    report: {
      ...log,
      rent,
      net,
      repBefore: save.rep,
      repAfter,
      date: todayOf(save),
      stageLabel: played.label,
      goal: played.goal,
      satisfied,
      cleared,
      stars,
      bestStars,
      replay,
      nextLabel: stageOf(nextSave).label,
      chapterUp,
      regularNews,
      gifts,
    },
  };
}

// ── 업그레이드 ──────────────────────────────────────────

export function upgradeStatus(save: SaveData, u: Upgrade): BuyCheck {
  return checkBuy(save.owned, save.money, u);
}

export function buy(save: SaveData, id: string): SaveData {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || upgradeStatus(save, u) !== 'ok') return save;
  return { ...save, money: save.money - u.cost, owned: [...save.owned, u.id] };
}

export function upgradeTarget(u: Upgrade): { name: string; note?: string } {
  const list: { id: string; name: string; note?: string }[] = u.kind === 'mold' ? MOLDS : SHOPS;
  const t = list.find((x) => x.id === u.ref);
  return { name: t?.name ?? u.ref, note: t?.note };
}

export function upgradeName(id: string): string {
  const u = UPGRADES.find((x) => x.id === id);
  return u ? upgradeTarget(u).name : id;
}
