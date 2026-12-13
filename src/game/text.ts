import { seasonOf, type GameDate, type MonthDay } from '../engine/calendar.ts';
import { CLOSE_HOUR, DAY_LENGTH_MS, FILLINGS, OPEN_HOUR } from './data.ts';

const WEEKDAYS = '일월화수목금토';
const SEASONS = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' } as const;
const SEASON_ICON = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' } as const;

export const formatDate = (d: GameDate) => `${d.year}년차 ${d.month}월 ${d.day}일 (${WEEKDAYS[d.weekday]})`;
export const formatMonthDay = (d: MonthDay) => `${d.month}/${d.day}`;
export const seasonLabel = (d: GameDate) => `${SEASON_ICON[seasonOf(d.month)]} ${SEASONS[seasonOf(d.month)]}`;

export const won = (n: number) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString('ko-KR')}원`;

export const fillingName = (id: string) => FILLINGS.find((f) => f.id === id)?.name ?? id;
export const fillingColor = (id: string) => FILLINGS.find((f) => f.id === id)?.color ?? '#999';

/** 경과 시간 → 게임 속 시계 (17:00 ~ 22:00) */
export function clockOf(t: number): string {
  const minutes = OPEN_HOUR * 60 + Math.floor((Math.min(t, DAY_LENGTH_MS) / DAY_LENGTH_MS) * (CLOSE_HOUR - OPEN_HOUR) * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
