import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { GOLDEN, shade, tint } from '../theme.ts';

// 붕어빵 한 마리 (머리가 왼쪽). viewBox 0 0 120 72
export const FISH_PATH =
  'M8,36 C8,16 32,6 58,8 C76,10 87,19 95,28 L111,15 C115,12 119,15 117,19 L110,36 L117,53 C119,57 115,60 111,57 L95,44 C87,53 76,62 58,64 C32,66 8,56 8,36 Z';

const SCALES: [number, number][] = [
  [54, 24], [66, 24], [78, 26],
  [60, 34], [72, 35], [84, 36],
  [54, 44], [66, 46], [78, 46],
];

/** SVG 그라데이션 id는 화면 전체에서 겹치면 안 되므로 컴포넌트마다 고유하게 만든다 */
export function useSvgId(prefix: string): string {
  return prefix + useId().replace(/[^a-zA-Z0-9]/g, '');
}

/** 비늘·눈·아가미 무늬. 틀의 빈 자리에도 같은 무늬를 쓴다 */
export function FishDetails({ line, eye, highlight = true }: { line: string; eye: string; highlight?: boolean }) {
  return (
    <G>
      <Path d="M50,10 Q61,1 74,11" stroke={line} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M40,15 Q52,36 40,57" stroke={line} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {SCALES.map(([x, y]) => (
        <Path key={`${x}-${y}`} d={`M${x - 5},${y} Q${x},${y + 6} ${x + 5},${y}`} stroke={line} strokeWidth={2} fill="none" strokeLinecap="round" />
      ))}
      <Path d="M100,30 L110,22 M101,36 L112,36 M100,42 L110,50" stroke={line} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={25} cy={30} r={5.5} fill={eye} />
      {highlight && <Circle cx={23.5} cy={28.5} r={1.8} fill="#fff" opacity={0.85} />}
      <Path d="M14,42 Q19,46 24,43" stroke={line} strokeWidth={2} fill="none" strokeLinecap="round" />
    </G>
  );
}

/** 입체감 있는 붕어빵 몸통 (가장자리 바삭한 테두리 + 가운데 볼록한 광택) */
export function FishBody({ color, filling, burnt }: { color: string; filling?: string; burnt?: boolean }) {
  const gid = useSvgId('fish');
  return (
    <G>
      <Defs>
        <RadialGradient id={gid} cx="42%" cy="38%" r="65%">
          <Stop offset="0" stopColor={tint(color, burnt ? 0.05 : 0.4)} />
          <Stop offset="0.55" stopColor={color} />
          <Stop offset="1" stopColor={shade(color, 0.3)} />
        </RadialGradient>
      </Defs>
      {/* 틀 밖으로 살짝 삐져나온 바삭한 테두리 */}
      <Path d={FISH_PATH} fill="none" stroke={shade(color, 0.12)} strokeWidth={7} strokeLinejoin="round" opacity={0.8} />
      <Path d={FISH_PATH} fill={`url(#${gid})`} stroke={shade(color, 0.45)} strokeWidth={2} />
      <FishDetails line={shade(color, 0.32)} eye={shade(color, 0.6)} highlight={!burnt} />
      {filling && (
        <G>
          <Ellipse cx={66} cy={57} rx={10} ry={4.5} fill={shade(color, 0.35)} />
          <Ellipse cx={66} cy={56} rx={8} ry={3.5} fill={filling} />
        </G>
      )}
    </G>
  );
}

export function Fish({
  width,
  color = GOLDEN,
  filling,
  flipped,
  burnt,
}: {
  width: number;
  color?: string;
  filling?: string;
  flipped?: boolean;
  burnt?: boolean;
}) {
  return (
    <Svg width={width} height={(width * 72) / 120} viewBox="-4 -4 128 80">
      <G transform={flipped ? 'translate(120,0) scale(-1,1)' : undefined}>
        <FishBody color={color} filling={filling} burnt={burnt} />
      </G>
    </Svg>
  );
}
