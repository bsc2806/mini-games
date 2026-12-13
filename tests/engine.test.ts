import test from 'node:test';
import assert from 'node:assert/strict';
import { dateOf, daysUntil, inPeriod, seasonOf } from '../src/engine/calendar.ts';
import { advance, cook, judge, pour, type GriddleSpec } from '../src/engine/station.ts';
import { discard, serve, startDay, tapSlot, tick, type DayConfig } from '../src/engine/day.ts';
import { decodeSave } from '../src/engine/save.ts';
import { buy, currentMold, currentShop, dayConfig, menuOf, settle, seasonalSoon, stageOf, todayOf } from '../src/game/rules.ts';
import { newSave, parseSave } from '../src/game/saveData.ts';
import { CALENDAR_START, CHAPTERS, ENDLESS_GOAL_STEP } from '../src/game/data.ts';

const spec: GriddleSpec = { cookMs: 1000, perfectWindow: 0.1, burnAt: 1.5 };

const cfg: DayConfig = {
  lengthMs: 10_000,
  slots: 2,
  griddle: spec,
  menu: [{ id: 'a', price: 500, cost: 100, weight: 1, speed: 1 }],
  spawnMs: [1000, 1000],
  maxCustomers: 2,
  patienceMs: 3000,
  qty: [1, 1],
  maxKinds: 1,
  faces: ['🙂'],
  seed: 42,
};

test('달력: 시작일, 월 넘김, 해 넘김, 요일', () => {
  assert.deepEqual(dateOf(0, CALENDAR_START), { year: 1, month: 11, day: 1, weekday: 1 });
  assert.deepEqual(dateOf(30, CALENDAR_START), { year: 1, month: 12, day: 1, weekday: 3 });
  assert.deepEqual(dateOf(61, CALENDAR_START), { year: 2, month: 1, day: 1, weekday: 6 });
  assert.equal(seasonOf(12), 'winter');
  assert.equal(seasonOf(7), 'summer');
});

test('달력: 해를 넘기는 기간과 남은 일수', () => {
  const from = { month: 12, day: 20 };
  const to = { month: 1, day: 5 };
  assert.equal(inPeriod({ month: 12, day: 25 }, from, to), true);
  assert.equal(inPeriod({ month: 1, day: 3 }, from, to), true);
  assert.equal(inPeriod({ month: 1, day: 6 }, from, to), false);
  assert.equal(daysUntil({ month: 12, day: 15 }, from), 5);
  assert.equal(daysUntil({ month: 12, day: 21 }, from), 364);
});

test('조리 칸: 굽기 → 뒤집기 → 꺼내기, 품질 판정', () => {
  assert.equal(judge(0.5, spec), 'raw');
  assert.equal(judge(1.05, spec), 'perfect');
  assert.equal(judge(1.3, spec), 'good');
  assert.equal(judge(1.6, spec), 'burnt');

  let slot = cook(pour('a', 1), 1000, spec);
  slot = advance(slot, spec).slot; // 뒤집기
  slot = cook(slot, 1000, spec);
  const out = advance(slot, spec);
  assert.deepEqual(out.done, { item: 'a', quality: 'perfect' });
  assert.equal(out.slot.kind, 'empty');

  // 한 면이라도 덜 익으면 전체가 덜 익음
  let raw = advance(cook(pour('a', 1), 300, spec), spec).slot;
  raw = cook(raw, 1000, spec);
  assert.equal(advance(raw, spec).done?.quality, 'raw');
});

test('조리 칸: 속도 배율이 빠르면 같은 시간에 더 익는다', () => {
  const fast = cook(pour('a', 2), 500, spec);
  const slow = cook(pour('a', 1), 500, spec);
  assert.ok(fast.kind === 'cooking' && slow.kind === 'cooking');
  assert.equal(fast.progress[0], 1);
  assert.equal(slow.progress[0], 0.5);
});

test('하루: 손님 등장, 굽고 팔기, 정산 조건', () => {
  let s = startDay(cfg);
  s = tick(s, 1600, cfg);
  assert.equal(s.customers.length, 1);
  const id = s.customers[0].id;

  // 보관대가 비어 있으면 못 판다
  const fail = serve(s, id, cfg);
  assert.equal(fail.ok, false);

  s = tapSlot(s, 0, 'a', cfg); // 반죽
  assert.equal(s.log.ingredient, 100);
  s = { ...s, slots: s.slots.map((sl) => cook(sl, 1000, spec)) };
  s = tapSlot(s, 0, 'a', cfg); // 뒤집기
  s = { ...s, slots: s.slots.map((sl) => cook(sl, 1000, spec)) };
  s = tapSlot(s, 0, 'a', cfg); // 꺼내기
  assert.equal(s.tray.length, 1);

  const ok = serve(s, id, cfg);
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.earned, 500);
  assert.equal(ok.tip, 100); // 전부 완벽이면 20% 팁
  assert.equal(ok.state.log.rep, 2);
  assert.equal(ok.state.tray.length, 0);
});

test('하루: 덜 익거나 탄 걸 주면 돈을 물어주고 불평, 버리기도 가능', () => {
  let s = startDay(cfg);
  s = tick(s, 1600, cfg);
  const id = s.customers[0].id;

  const raw = serve({ ...s, tray: [{ item: 'a', quality: 'raw' }] }, id, cfg);
  assert.ok(raw.ok);
  if (!raw.ok) return;
  assert.equal(raw.earned, -250); // 돈을 못 받고 값의 절반을 물어줌
  assert.equal(raw.tip, 0);
  assert.equal(raw.complaint, true);
  assert.equal(raw.state.log.revenue, 0);
  assert.equal(raw.state.log.penalty, 250);
  assert.equal(raw.state.log.rep, -1);
  assert.equal(raw.state.log.complaints, 1);

  const burnt = serve({ ...s, tray: [{ item: 'a', quality: 'burnt' }] }, id, cfg);
  assert.ok(burnt.ok && burnt.state.log.rep === -2);

  const thrown = discard({ ...s, tray: [{ item: 'a', quality: 'burnt' }, { item: 'a', quality: 'raw' }] }, 0);
  assert.equal(thrown.tray.length, 1);
  assert.equal(thrown.log.wasted, 1);
});

test('하루: 탄 것도 판매대에 놓인다', () => {
  let s = startDay(cfg);
  s = tapSlot(s, 0, 'a', cfg);
  s = { ...s, slots: s.slots.map((sl) => cook(sl, 2000, spec)) }; // 앞면 탐
  s = tapSlot(s, 0, 'a', cfg);
  s = { ...s, slots: s.slots.map((sl) => cook(sl, 1000, spec)) };
  s = tapSlot(s, 0, 'a', cfg);
  assert.deepEqual(s.tray, [{ item: 'a', quality: 'burnt' }]);
  assert.equal(s.log.burnt, 1);
});

test('하루: 인내심이 다 하면 손님이 떠나고, 마감 후 손님이 없으면 끝', () => {
  let s = startDay(cfg);
  s = tick(s, 1600, cfg);
  s = tick(s, 3100, cfg);
  assert.ok(s.log.left >= 1);
  assert.ok(s.log.rep < 0);
  for (let i = 0; i < 40 && !s.over; i++) s = tick(s, 1000, cfg);
  assert.equal(s.closed, true);
  assert.equal(s.over, true);
});

test('하루: 같은 시드면 같은 손님이 온다', () => {
  const run = () => {
    let s = startDay(cfg);
    for (let i = 0; i < 5; i++) s = tick(s, 1000, cfg);
    return s.customers.map((c) => c.order);
  };
  assert.deepEqual(run(), run());
});

test('세이브: 손상된 데이터와 미래 버전은 거부, 마이그레이션 적용', () => {
  assert.equal(parseSave('not json'), null);
  assert.equal(parseSave(JSON.stringify({ version: 99 })), null);
  const save = newSave(1);
  assert.deepEqual(parseSave(JSON.stringify(save)), save);

  const migrated = decodeSave(
    JSON.stringify({ version: 1, a: 1 }),
    2,
    { 1: (d) => ({ ...d, version: 2, b: 2 }) },
    (d): d is { version: 2; a: number; b: number } => true,
  );
  assert.deepEqual(migrated, { version: 2, a: 1, b: 2 });
});

test('게임 규칙: 업그레이드 구매와 선행 조건', () => {
  let save = { ...newSave(1), money: 100_000 };
  assert.equal(currentMold(save).id, 'iron');
  assert.equal(dayConfig(save).slots, 3);

  // 천막 없이 5구 틀은 못 산다
  assert.deepEqual(buy(save, 'mold:coated5'), save);
  save = buy(save, 'mold:coated');
  save = buy(save, 'shop:tent');
  save = buy(save, 'mold:coated5');
  assert.equal(currentShop(save).id, 'tent');
  assert.equal(currentMold(save).id, 'coated5');
  assert.equal(dayConfig(save).slots, 5);
  assert.equal(save.money, 100_000 - 15_000 - 50_000 - 30_000);
});

test('게임 규칙: 기간 한정 메뉴와 예고', () => {
  const save = newSave(1);
  assert.deepEqual(menuOf(save, todayOf(save)).map((f) => f.id), ['red_bean']);

  const dec15 = { ...save, dayIndex: 44 }; // 11/1 + 44일 = 12/15
  assert.equal(todayOf(dec15).day, 15);
  assert.deepEqual(seasonalSoon(todayOf(dec15)).map((s) => [s.filling.id, s.inDays]), [['strawberry', 5]]);

  const dec24 = { ...save, dayIndex: 53 };
  assert.deepEqual(menuOf(dec24, todayOf(dec24)).map((f) => f.id), ['red_bean', 'strawberry']);
});

test('세이브: 옛 버전 → v4 마이그레이션 (스테이지·별·단골, 속재료 구매 기록 제거)', () => {
  const v1 = { version: 1, dayIndex: 3, money: 5000, rep: 12, owned: ['filling:custard', 'mold:coated'], seed: 1, stats: { sold: 10, bestDay: 100 } };
  const a = parseSave(JSON.stringify(v1));
  assert.equal(a?.version, 4);
  assert.deepEqual(a?.stars, {});
  assert.deepEqual(a?.regulars, {});
  assert.equal(a?.stats.bestCombo, 0);
  assert.equal(a?.chapter, 0);
  assert.equal(a?.stage, 0);
  assert.deepEqual(a?.owned, ['mold:coated']);
  assert.equal('popularity' in (a ?? {}), false);

  const v2 = { ...v1, version: 2, popularity: 4 };
  assert.equal(parseSave(JSON.stringify(v2))?.version, 4);
});

test('콤보: 완벽한 것만 연달아 건네면 팁이 늘고, 아니면 끊긴다', () => {
  let s = startDay({ ...cfg, maxCustomers: 3 });
  const c3 = { ...cfg, maxCustomers: 3, spawnMs: [100, 100] as [number, number] };
  s = tick(s, 1600, c3);
  s = tick(s, 200, c3);
  s = tick(s, 200, c3);
  assert.equal(s.customers.length, 3);
  const perfect = { item: 'a', quality: 'perfect' as const };
  const [a, b, c] = s.customers.map((x) => x.id);

  let r = serve({ ...s, tray: [perfect] }, a, c3);
  assert.ok(r.ok && r.combo === 1 && r.tip === 100); // 20%
  r = serve({ ...r.state, tray: [perfect] }, b, c3);
  assert.ok(r.ok && r.combo === 2 && r.tip === 150); // 20% + 10%
  r = serve({ ...r.state, tray: [{ item: 'a', quality: 'good' }] }, c, c3);
  assert.ok(r.ok && r.combo === 0 && r.tip === 0);
  assert.equal(r.state.log.maxCombo, 2);
});

test('특별 손님: 평론가는 완벽해야 3배, 아니면 한 푼도 안 내고 평판 크게 깎임', () => {
  let s = startDay(cfg);
  s = tick(s, 1600, cfg);
  const critic = { ...s.customers[0], tag: 'critic', traits: { onlyPerfect: true, payMul: 3, repBonus: 3 } };
  s = { ...s, customers: [critic] };

  const good = serve({ ...s, tray: [{ item: 'a', quality: 'perfect' }] }, critic.id, cfg);
  assert.ok(good.ok && good.earned === 1500 && good.state.log.rep === 1 + 1 + 3);
  assert.deepEqual(good.ok && good.state.log.tagged, [{ tag: 'critic', outcome: 'perfect' }]);

  const meh = serve({ ...s, tray: [{ item: 'a', quality: 'good' }] }, critic.id, cfg);
  assert.ok(meh.ok && meh.earned === 0 && meh.complaint && meh.state.log.rep === -3);
});

test('단골: 정해진 시각에 오고, 친해지면 사연과 선물', () => {
  const guest = { at: 500, tag: 'reg:grandma_park', name: '박 할머니', face: 'grandma', order: [{ item: 'a', qty: 1 }], line: '고마워요' };
  let s = startDay({ ...cfg, guests: [guest] });
  s = tick(s, 600, { ...cfg, guests: [guest] });
  assert.equal(s.customers[0].tag, 'reg:grandma_park');
  assert.equal(s.customers[0].line, '고마워요');

  // 정산: 완벽 2번 = 4점 = 하트 1개 → 첫 사연 + 선물
  const save = newSave(1);
  const log = { ...log0, served: 2, sold: 2, perfect: 2, tagged: [{ tag: 'reg:grandma_park', outcome: 'perfect' as const }, { tag: 'reg:grandma_park', outcome: 'perfect' as const }] };
  const r = settle(save, log);
  assert.equal(r.save.regulars.grandma_park.points, 4);
  assert.equal(r.save.regulars.grandma_park.storySeen, 1);
  assert.equal(r.report.gifts, 1000);
  assert.ok(r.report.regularNews[0].text?.includes('손주'));
  assert.equal(r.save.money, save.money + r.report.net + 1000);

  // 하루 설정에 단골이 들어간다 (시드 고정이라 항상 같음)
  const today = dayConfig(save);
  assert.deepEqual(dayConfig(save).guests, today.guests);
  assert.ok((today.guests ?? []).every((g) => g.tag.startsWith('reg:') && g.at < today.lengthMs));
});

test('별 평가와 다시하기: 지나간 스테이지는 별만 갱신되고 진행은 그대로', () => {
  let save = newSave(1);
  // 1-1: 목표만 → ★1
  let r = settle(save, { ...log0, served: 6, sold: 6, perfect: 0, left: 1 });
  assert.equal(r.report.stars, 1);
  save = r.save;
  assert.equal(stageOf(save).label, '1-2');

  // 1-1 다시하기: 놓침 0 + 완벽 100% → ★3, 진행은 1-2 그대로
  r = settle(save, { ...log0, served: 6, sold: 6, perfect: 6 }, { chapter: 0, stage: 0 });
  assert.equal(r.report.stars, 3);
  assert.equal(r.report.replay, true);
  assert.equal(r.save.stars['1-1'], 3);
  assert.equal(stageOf(r.save).label, '1-2');

  // 다시 해서 더 못해도 최고 기록은 유지
  r = settle(r.save, { ...log0, served: 6, sold: 6, perfect: 0, left: 2 }, { chapter: 0, stage: 0 });
  assert.equal(r.save.stars['1-1'], 3);
});

const log0 = { revenue: 0, tips: 0, ingredient: 0, served: 0, left: 0, sold: 0, perfect: 0, burnt: 0, wasted: 0, complaints: 0, penalty: 0, rep: 0, maxCombo: 0, tagged: [] };

test('스테이지: 목표를 채우면 다음 스테이지, 못 채우면 재도전, 장을 넘기면 메뉴 추가', () => {
  let save = newSave(1);
  assert.equal(stageOf(save).label, '1-1');
  assert.equal(stageOf(save).goal, 6);
  assert.equal(dayConfig(save).maxCustomers, 3);

  // 불평 손님은 만족한 손님에서 빠진다: 7명 응대 - 2명 불평 = 5명 < 6
  let r = settle(save, { ...log0, served: 7, complaints: 2 });
  assert.equal(r.report.cleared, false);
  assert.equal(stageOf(r.save).label, '1-1');

  save = settle(save, { ...log0, served: 6 }).save;
  assert.equal(stageOf(save).label, '1-2');
  save = settle(save, { ...log0, served: 8 }).save;
  assert.equal(stageOf(save).label, '1-3');

  r = settle(save, { ...log0, served: 10 });
  assert.equal(stageOf(r.save).label, '2-1');
  assert.deepEqual(r.report.chapterUp, { title: '슈크림 등장', newFillings: ['슈크림'] });
  assert.deepEqual(menuOf(r.save, todayOf(r.save)).map((f) => f.id), ['red_bean', 'custard']);

  // 같은 장 안에서는 스테이지가 오를수록 손님이 빨리 온다
  const s1 = dayConfig({ ...r.save, dayIndex: 0 });
  const s3 = dayConfig({ ...r.save, dayIndex: 0, stage: 2 });
  assert.ok(s3.spawnMs[0] < s1.spawnMs[0]);
});

test('스테이지: 마지막 장 이후에는 목표가 계속 늘어난다', () => {
  const last = CHAPTERS.length - 1;
  let save = { ...newSave(1), chapter: last, stage: CHAPTERS[last].goals.length - 1 };
  const finalGoal = stageOf(save).goal;
  save = settle(save, { ...log0, served: 100 }).save;
  assert.equal(save.chapter, last);
  assert.equal(stageOf(save).endless, true);
  assert.equal(stageOf(save).goal, finalGoal + ENDLESS_GOAL_STEP);
});

test('가게 업그레이드는 판매가를 올린다', () => {
  const save = newSave(1);
  const tent = { ...save, owned: ['shop:tent'] };
  assert.equal(dayConfig(save).menu[0].price, 500);
  assert.equal(dayConfig(tent).menu[0].price, 550);
});

test('게임 규칙: 정산', () => {
  const save = newSave(1);
  const { save: next, report } = settle(save, {
    revenue: 10_000, tips: 500, ingredient: 3000, served: 5, left: 1, sold: 12, perfect: 6, burnt: 1, wasted: 0, complaints: 0, penalty: 500, rep: 4, maxCombo: 0, tagged: [],
  });
  assert.equal(report.rent, 3000);
  assert.equal(report.net, 4000); // 10000 + 500 - 3000 - 500(보상) - 3000
  assert.equal(next.money, save.money + 4000);
  assert.equal(next.dayIndex, 1);
  assert.equal(next.rep, save.rep + 4);
});
