// 게임 속 달력. 영업 하루 = 게임 속 하루. 윤년 없이 1년 365일로 계산한다.

export type MonthDay = { month: number; day: number };
export type CalendarStart = MonthDay & { weekday: number }; // weekday: 0=일 ~ 6=토
export type GameDate = { year: number; month: number; day: number; weekday: number };
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function dayOfYear({ month, day }: MonthDay): number {
  let n = day - 1;
  for (let m = 0; m < month - 1; m++) n += MONTH_DAYS[m];
  return n;
}

/** 시작일로부터 dayIndex일째(0부터)의 날짜. year는 1년차부터 */
export function dateOf(dayIndex: number, start: CalendarStart): GameDate {
  const abs = dayOfYear(start) + dayIndex;
  let rest = abs % 365;
  let month = 1;
  while (rest >= MONTH_DAYS[month - 1]) {
    rest -= MONTH_DAYS[month - 1];
    month++;
  }
  return {
    year: 1 + Math.floor(abs / 365),
    month,
    day: rest + 1,
    weekday: (start.weekday + dayIndex) % 7,
  };
}

export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function isWeekend(date: GameDate): boolean {
  return date.weekday === 0 || date.weekday === 6;
}

/** from~to 기간 안인지 (양 끝 포함). 12/20~1/5처럼 해를 넘기는 기간도 처리 */
export function inPeriod(date: MonthDay, from: MonthDay, to: MonthDay): boolean {
  const d = dayOfYear(date);
  const a = dayOfYear(from);
  const b = dayOfYear(to);
  return a <= b ? d >= a && d <= b : d >= a || d <= b;
}

/** date에서 target(월/일)까지 남은 일수. 오늘이면 0 */
export function daysUntil(date: MonthDay, target: MonthDay): number {
  return (dayOfYear(target) - dayOfYear(date) + 365) % 365;
}
