import { decodeSave, type Migrations } from '../engine/save.ts';
import { START_MONEY, START_REP } from './data.ts';

export const SAVE_VERSION = 4;

export type RegularProgress = { visits: number; points: number; storySeen: number }; // storySeen: 받은 사연 개수

export type SaveData = {
  version: 4;
  dayIndex: number; // 0 = 첫 영업일
  money: number;
  rep: number;
  chapter: number; // 0부터 (화면에는 1장부터)
  stage: number; // 장 안의 스테이지, 0부터
  stars: Record<string, number>; // "1-2" → 최고 별 수
  regulars: Record<string, RegularProgress>;
  owned: string[]; // 구매한 업그레이드 id
  seed: number;
  stats: { sold: number; bestDay: number; bestCombo: number };
};

export function newSave(seed: number): SaveData {
  return {
    version: 4,
    dayIndex: 0,
    money: START_MONEY,
    rep: START_REP,
    chapter: 0,
    stage: 0,
    stars: {},
    regulars: {},
    owned: [],
    seed,
    stats: { sold: 0, bestDay: 0, bestCombo: 0 },
  };
}

// 저장 구조가 바뀌면 여기에 "이전 버전 → 다음 버전" 변환을 추가한다
const MIGRATIONS: Migrations = {
  1: (v1) => ({ ...v1, version: 2, popularity: 1 }), // 인기 단계 도입
  // 인기 단계 → 장/스테이지로 교체. 속재료는 이제 사지 않으므로 구매 기록에서 뺀다
  2: ({ popularity: _p, ...v2 }) => ({
    ...v2,
    version: 3,
    chapter: 0,
    stage: 0,
    owned: (v2.owned as string[]).filter((id) => !id.startsWith('filling:')),
  }),
  // 별 평가·단골·최고 콤보 추가
  3: (v3) => ({ ...v3, version: 4, stars: {}, regulars: {}, stats: { ...v3.stats, bestCombo: 0 } }),
};

function isSave(d: unknown): d is SaveData {
  const s = d as SaveData;
  return (
    !!s &&
    s.version === 4 &&
    typeof s.dayIndex === 'number' &&
    typeof s.money === 'number' &&
    typeof s.rep === 'number' &&
    typeof s.chapter === 'number' &&
    typeof s.stage === 'number' &&
    typeof s.stars === 'object' &&
    typeof s.regulars === 'object' &&
    Array.isArray(s.owned) &&
    typeof s.seed === 'number' &&
    typeof s.stats?.sold === 'number'
  );
}

export function parseSave(json: string | null): SaveData | null {
  return decodeSave(json, SAVE_VERSION, MIGRATIONS, isSave);
}
