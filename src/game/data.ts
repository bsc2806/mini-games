// 붕어빵 게임의 콘텐츠 정의. 새 메뉴·틀·가게는 여기에 데이터만 추가하면 된다.

import type { CalendarStart, MonthDay } from '../engine/calendar.ts';
import type { GriddleSpec } from '../engine/station.ts';

export const CALENDAR_START: CalendarStart = { month: 11, day: 1, weekday: 1 }; // 1년차 11월 1일 월요일
export const DAY_LENGTH_MS = 180_000; // 실제 3분 = 게임 속 17:00~22:00
export const OPEN_HOUR = 17;
export const CLOSE_HOUR = 22;
export const START_MONEY = 10_000;
export const START_REP = 10;
export const MAX_REP = 100;

export type Filling = {
  id: string;
  name: string;
  color: string; // 화면에서 속재료 표시 색
  price: number;
  cost: number;
  weight: number;
  speed: number;
  note?: string;
  /** 있으면 기간 한정 메뉴: 이 기간에만 자동으로 판매 */
  season?: { from: MonthDay; to: MonthDay; label: string };
};

export const FILLINGS: Filling[] = [
  { id: 'red_bean', name: '팥', color: '#7a2e2e', price: 500, cost: 150, weight: 5, speed: 1 },
  { id: 'custard', name: '슈크림', color: '#e8c35a', price: 700, cost: 250, weight: 4, speed: 1 },
  { id: 'sweet_potato', name: '고구마', color: '#c27a2c', price: 800, cost: 300, weight: 3, speed: 0.8, note: '천천히 익음' },
  { id: 'cheese', name: '치즈', color: '#f2b705', price: 900, cost: 350, weight: 3, speed: 1.35, note: '빨리 익고 빨리 탐' },
  {
    id: 'strawberry',
    name: '딸기크림',
    color: '#e8637f',
    price: 1200,
    cost: 400,
    weight: 6,
    speed: 1,
    season: { from: { month: 12, day: 20 }, to: { month: 12, day: 31 }, label: '크리스마스 한정' },
  },
  {
    id: 'injeolmi',
    name: '인절미',
    color: '#c9a86a',
    price: 1000,
    cost: 350,
    weight: 6,
    speed: 0.9,
    season: { from: { month: 1, day: 20 }, to: { month: 2, day: 10 }, label: '설맞이 한정' },
  },
];

export type Mold = { id: string; name: string; slots: number; griddle: GriddleSpec; note: string };

export const MOLDS: Mold[] = [
  { id: 'iron', name: '무쇠 틀', slots: 3, griddle: { cookMs: 5000, perfectWindow: 0.08, burnAt: 1.4 }, note: '느리고 금방 탐' },
  { id: 'coated', name: '코팅 틀', slots: 3, griddle: { cookMs: 4500, perfectWindow: 0.15, burnAt: 1.6 }, note: '"완벽" 구간이 넓어짐' },
  { id: 'coated5', name: '5구 코팅 틀', slots: 5, griddle: { cookMs: 4500, perfectWindow: 0.15, burnAt: 1.6 }, note: '한 번에 5개' },
  { id: 'big8', name: '8구 대형 틀', slots: 8, griddle: { cookMs: 4000, perfectWindow: 0.17, burnAt: 1.7 }, note: '한 번에 8개' },
];

export type Shop = {
  id: string;
  name: string;
  emoji: string;
  maxSlots: number; // 가게 크기 때문에 놓을 수 있는 최대 칸 수
  rent: number; // 하루 자릿세/임대료
  priceMul: number; // 목이 좋을수록 비싸게 팔림
  faces: string[]; // 찾아오는 손님 종류
  note: string;
};

// 가게 업그레이드는 "좋아지기만" 한다: 칸 수 상한, 판매가, 손님 종류.
// 손님이 얼마나 많이·까다롭게 오는지는 아래 스테이지(장)가 정한다.
export const SHOPS: Shop[] = [
  {
    id: 'cart',
    name: '리어카 포장마차',
    emoji: '🛒',
    maxSlots: 3,
    rent: 3000,
    priceMul: 1,
    faces: ['grandma', 'grandpa', 'woman', 'man', 'kid'],
    note: '동네 손님, 저녁 장사',
  },
  {
    id: 'tent',
    name: '천막 노점',
    emoji: '⛺',
    maxSlots: 5,
    rent: 8000,
    priceMul: 1.1,
    faces: ['grandma', 'grandpa', 'woman', 'man', 'kid', 'student', 'office'],
    note: '판매가 +10%, 칸 5개까지, 학생·직장인 손님',
  },
  {
    id: 'store',
    name: '작은 가게',
    emoji: '🏠',
    maxSlots: 8,
    rent: 20000,
    priceMul: 1.25,
    faces: ['grandma', 'grandpa', 'woman', 'man', 'kid', 'student', 'office', 'mom', 'chef'],
    note: '판매가 +25%, 칸 8개까지',
  },
];

/**
 * 장(메이저 스테이지). 장 안의 작은 스테이지를 모두 깨면 다음 장으로 넘어가고,
 * 새 장에서는 속재료가 자동으로 추가되며 손님이 더 많이·까다롭게 온다.
 * 작은 스테이지 = 영업 하루. 목표(만족한 손님 수)를 채우면 다음 스테이지, 못 채우면 다음 날 같은 스테이지 재도전.
 */
export type Chapter = {
  title: string;
  menu: string[]; // 이 장에서 파는 속재료 (기간 한정 메뉴는 별도로 자동 추가)
  goals: number[]; // 스테이지별 목표: 만족한 손님 수. 길이 = 스테이지 수
  maxCustomers: number; // 동시에 줄 서는 손님 (화면 자리 수)
  spawnMs: [number, number];
  patienceMs: number;
  maxKinds: number; // 한 손님이 섞어 주문하는 최대 종류
  qty: [number, number];
};

export const CHAPTERS: Chapter[] = [
  { title: '동네 첫 장사', menu: ['red_bean'], goals: [6, 8, 10], maxCustomers: 3, spawnMs: [7500, 11000], patienceMs: 17000, maxKinds: 1, qty: [1, 2] },
  { title: '슈크림 등장', menu: ['red_bean', 'custard'], goals: [9, 11, 13], maxCustomers: 3, spawnMs: [6500, 9500], patienceMs: 16000, maxKinds: 1, qty: [1, 3] },
  { title: '섞어 주세요', menu: ['red_bean', 'custard'], goals: [11, 13, 15], maxCustomers: 4, spawnMs: [5600, 8500], patienceMs: 16000, maxKinds: 2, qty: [1, 3] },
  { title: '고구마 철', menu: ['red_bean', 'custard', 'sweet_potato'], goals: [13, 15, 17], maxCustomers: 4, spawnMs: [4900, 7600], patienceMs: 15000, maxKinds: 2, qty: [1, 3] },
  { title: '치즈 열풍', menu: ['red_bean', 'custard', 'sweet_potato', 'cheese'], goals: [15, 18, 21], maxCustomers: 5, spawnMs: [4200, 6600], patienceMs: 14500, maxKinds: 2, qty: [1, 3] },
  { title: '대목 장사', menu: ['red_bean', 'custard', 'sweet_potato', 'cheese'], goals: [19, 22, 25], maxCustomers: 5, spawnMs: [3500, 5700], patienceMs: 14000, maxKinds: 2, qty: [2, 4] },
  { title: '붕어빵 명인', menu: ['red_bean', 'custard', 'sweet_potato', 'cheese'], goals: [23, 26, 29], maxCustomers: 5, spawnMs: [3000, 4900], patienceMs: 13000, maxKinds: 3, qty: [2, 4] },
];

/** 같은 장 안에서 스테이지가 오를 때마다 손님 간격이 이만큼 줄어든다 */
export const STAGE_SPEEDUP = 0.06;
/** 마지막 장을 다 깬 뒤에는 스테이지마다 목표가 이만큼 늘어난다 (무한 모드) */
export const ENDLESS_GOAL_STEP = 2;

export type UpgradeKind = 'mold' | 'shop';
export type Upgrade = { id: string; kind: UpgradeKind; ref: string; cost: number; requires?: string[] };

// id 규칙: "종류:대상". 속재료는 사지 않고 스테이지 진행으로 자동 추가된다
export const UPGRADES: Upgrade[] = [
  { id: 'mold:coated', kind: 'mold', ref: 'coated', cost: 15_000 },
  { id: 'shop:tent', kind: 'shop', ref: 'tent', cost: 50_000 },
  { id: 'mold:coated5', kind: 'mold', ref: 'coated5', cost: 30_000, requires: ['shop:tent', 'mold:coated'] },
  { id: 'shop:store', kind: 'shop', ref: 'store', cost: 200_000, requires: ['shop:tent'] },
  { id: 'mold:big8', kind: 'mold', ref: 'big8', cost: 80_000, requires: ['shop:store', 'mold:coated5'] },
];

// ── 특별 손님 ──────────────────────────────────────────

export type Special = {
  tag: string;
  name: string;
  badge: string; // 머리 위 표시
  hint: string; // 말풍선 아래 짧은 설명
  minChapter: number; // 이 장(0부터)부터 등장
  weight: number;
  faces: string[];
  qty: [number, number];
  maxKinds: number;
  patienceMul: number;
  traits: { onlyPerfect?: boolean; payMul?: number; repBonus?: number };
};

export const SPECIAL_CHANCE = 0.15; // 새 손님 중 특별 손님 비율

export const SPECIALS: Special[] = [
  {
    tag: 'tiny',
    name: '용돈 꼬마',
    badge: '🪙',
    hint: '반값만 있어요 · 평판↑',
    minChapter: 0,
    weight: 3,
    faces: ['kid'],
    qty: [1, 1],
    maxKinds: 1,
    patienceMul: 1.2,
    traits: { payMul: 0.5, repBonus: 2 },
  },
  {
    tag: 'group',
    name: '단체 주문',
    badge: '📦',
    hint: '많이 사요 · 오래 기다려요',
    minChapter: 1,
    weight: 3,
    faces: ['office', 'student'],
    qty: [3, 5],
    maxKinds: 2,
    patienceMul: 2.2,
    traits: { payMul: 1.1 },
  },
  {
    tag: 'critic',
    name: '음식 평론가',
    badge: '🎩',
    hint: '완벽한 것만! 보상 3배',
    minChapter: 2,
    weight: 2,
    faces: ['critic'],
    qty: [1, 2],
    maxKinds: 1,
    patienceMul: 1.3,
    traits: { onlyPerfect: true, payMul: 3, repBonus: 3 },
  },
];

// ── 단골손님 ──────────────────────────────────────────

export type Regular = {
  id: string;
  name: string;
  look: string;
  minChapter: number;
  chance: number; // 하루에 찾아올 확률
  favorite: { item: string; qty: number }[]; // 오늘 메뉴에 있는 것만 주문 (없으면 팥)
  patienceMul: number;
  lines: string[]; // 하트 단계별로 떠날 때 하는 말
  story: { hearts: number; text: string; gift: number }[];
};

/** 친밀도 점수: 완벽 +2, 만족 +1, 불평·놓침 -1. 하트 1개 = 4점, 최대 5개 */
export const AFFECTION = { perfect: 2, happy: 1, complaint: -1, left: -1 } as const;
export const POINTS_PER_HEART = 4;
export const MAX_HEARTS = 5;
export const MAX_REGULARS_PER_DAY = 2;

export const REGULARS: Regular[] = [
  {
    id: 'grandma_park',
    name: '박 할머니',
    look: 'grandma',
    minChapter: 0,
    chance: 0.6,
    favorite: [{ item: 'red_bean', qty: 3 }],
    patienceMul: 1.5,
    lines: ['아이고 따끈하네~', '오늘도 맛있겠다', '우리 손주 주려고!', '역시 여기가 최고야', '자네 손맛이 늘었어', '이 동네 보물이야'],
    story: [
      { hearts: 1, text: '손주가 붕어빵을 좋아한대요. 매주 사 가신다고 하시네요.', gift: 1000 },
      { hearts: 3, text: "젊었을 때 이 골목에서 국화빵 장사를 하셨대요. '반죽은 손목으로 붓는 거야.'", gift: 3000 },
      { hearts: 5, text: "'이제 이 동네 붕어빵은 여기가 최고야.' 할머니가 동네방네 소문을 내 주셨어요!", gift: 10000 },
    ],
  },
  {
    id: 'guard_choi',
    name: '최 경비 아저씨',
    look: 'grandpa',
    minChapter: 0,
    chance: 0.45,
    favorite: [{ item: 'red_bean', qty: 2 }],
    patienceMul: 1.2,
    lines: ['야간 근무 전에 하나!', '따끈한 게 최고지', '오늘도 수고해요', '덕분에 밤이 든든해', '동료들도 좋아해', '우리 경비실 단골집!'],
    story: [
      { hearts: 1, text: '밤새 아파트를 지키신대요. 붕어빵이 야식이래요.', gift: 1000 },
      { hearts: 3, text: "'겨울밤엔 붕어빵 냄새가 제일 반가워.'", gift: 3000 },
      { hearts: 5, text: '경비실 동료들 몫까지 사 가시기 시작했어요.', gift: 10000 },
    ],
  },
  {
    id: 'kid_jiu',
    name: '꼬마 지우',
    look: 'kid',
    minChapter: 0,
    chance: 0.4,
    favorite: [{ item: 'custard', qty: 1 }],
    patienceMul: 1,
    lines: ['와 맛있겠다!', '용돈 모아서 왔어요!', '사장님 최고!', '친구들한테 자랑할래요', '내일 또 올게요!', '사장님 좋아요!'],
    story: [
      { hearts: 1, text: '학원 끝나고 엄마 몰래 사 먹는대요. 비밀이래요.', gift: 500 },
      { hearts: 3, text: '받아쓰기 100점 받은 날이라 자랑하러 왔대요.', gift: 2000 },
      { hearts: 5, text: "'커서 붕어빵 사장님 될래요!' 지우에게 꿈이 생겼어요.", gift: 8000 },
    ],
  },
  {
    id: 'office_kim',
    name: '퇴근길 김 대리',
    look: 'office',
    minChapter: 1,
    chance: 0.5,
    favorite: [
      { item: 'custard', qty: 2 },
      { item: 'red_bean', qty: 1 },
    ],
    patienceMul: 0.8,
    lines: ['살았다… 버스 와요!', '오늘 야근이에요…', '덕분에 버텨요', '팀원들 거예요', '내일도 힘낼게요', '여기가 제 힐링이에요'],
    story: [
      { hearts: 1, text: '매일 막차 직전에 들르는 김 대리님. 붕어빵이 유일한 낙이래요.', gift: 2000 },
      { hearts: 3, text: '팀 회식 대신 팀원들 붕어빵을 사 가셨어요.', gift: 5000 },
      { hearts: 5, text: "'승진했어요! 첫 턱은 여기서 낼게요.'", gift: 15000 },
    ],
  },
  {
    id: 'student_minji',
    name: '대학생 민지',
    look: 'student',
    minChapter: 3,
    chance: 0.45,
    favorite: [
      { item: 'sweet_potato', qty: 2 },
      { item: 'cheese', qty: 1 },
    ],
    patienceMul: 1,
    lines: ['시험기간엔 당 충전!', '고구마 최고예요', '과제 끝났어요!', '사진 찍어도 돼요?', '친구들 데려올게요', '여기 제 최애 가게!'],
    story: [
      { hearts: 1, text: '시험 기간이라 밤새 도서관에 있대요.', gift: 2000 },
      { hearts: 3, text: '가게 사진을 SNS에 올렸더니 반응이 좋대요!', gift: 6000 },
      { hearts: 5, text: "'졸업 작품 주제를 이 가게로 정했어요!'", gift: 15000 },
    ],
  },
];

// ── 스테이지 별 평가 ──────────────────────────────────
/** ★ 목표 달성 / ★★ 놓친 손님·불평 0 / ★★★ 판매한 것 중 완벽 비율 70% 이상 */
export const STAR_PERFECT_RATE = 0.7;

/** 계절별 손님 수 배율: 붕어빵은 겨울 장사 */
export const SEASON_DEMAND = { winter: 1.3, autumn: 1.0, spring: 0.8, summer: 0.5 } as const;
export const WEEKEND_DEMAND = 1.2;
