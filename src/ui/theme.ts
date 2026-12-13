import { Platform } from 'react-native';

export const C = {
  bg: '#1f1a2e', // 밤거리
  sky: '#2a2540',
  panel: '#fff7ea',
  panelDim: '#f3e6cf',
  ink: '#3a2619',
  sub: '#8a6f5a',
  accent: '#e0752d',
  accentDark: '#b9571a',
  good: '#4f9d4a',
  warn: '#e3a42b',
  bad: '#d0473a',
  line: '#e3d3b8',
  gold: '#f2c14e',
  wood: '#a8683a',
  woodDark: '#7a4824',
  iron: '#3b3b3f',
  ironDark: '#232326',
};

export const NATIVE_DRIVER = Platform.OS !== 'web';

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

export const shade = (hex: string, amount: number) => mix(hex, '#000000', amount);
export const tint = (hex: string, amount: number) => mix(hex, '#ffffff', amount);

export const BATTER = '#f3e3bd';
export const GOLDEN = '#d8963a';

/** 익은 정도에 따른 붕어빵 색: 반죽 → 황금색 → 탄 색 */
export function bakeColor(p: number, burnAt: number): string {
  if (p <= 1) return mix(BATTER, GOLDEN, p);
  return mix(GOLDEN, '#2e1a0e', (p - 1) / (burnAt - 1));
}
