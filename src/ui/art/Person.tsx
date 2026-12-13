import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { shade } from '../theme.ts';

export type Mood = 'happy' | 'normal' | 'angry' | 'love';

type Look = {
  hair: 'short' | 'long' | 'bun' | 'bald';
  hairColor: string;
  hat?: 'beanie' | 'cap' | 'chef' | 'grad';
  extra?: 'tie' | 'bag' | 'glasses';
  scale: number; // 아이는 작게
  outfits: string[];
};

// 손님 종류별 생김새. 같은 종류라도 손님 id에 따라 옷 색이 달라진다
export const LOOKS: Record<string, Look> = {
  grandma: { hair: 'bun', hairColor: '#c9c6c2', extra: 'glasses', scale: 0.95, outfits: ['#8e5a9b', '#6b7fb0', '#b45f5f'] },
  grandpa: { hair: 'bald', hairColor: '#cfccc8', hat: 'cap', scale: 0.97, outfits: ['#5b6b4e', '#6d5a48', '#4e5f7a'] },
  woman: { hair: 'long', hairColor: '#3b2a22', scale: 1, outfits: ['#e2875d', '#d9b44a', '#6aa4c9', '#c9637a'] },
  man: { hair: 'short', hairColor: '#2a211c', hat: 'beanie', scale: 1, outfits: ['#3f6fa8', '#5d8c5a', '#8a4f3c'] },
  kid: { hair: 'short', hairColor: '#4a3426', hat: 'beanie', scale: 0.78, outfits: ['#f2a93b', '#e25d5d', '#59b38a'] },
  student: { hair: 'short', hairColor: '#1e1a18', extra: 'bag', scale: 0.92, outfits: ['#2f3e66', '#3b3b3b'] },
  office: { hair: 'short', hairColor: '#231d1a', extra: 'tie', scale: 1, outfits: ['#40444f', '#2f3a52'] },
  mom: { hair: 'long', hairColor: '#5a3a2a', scale: 1, outfits: ['#b77bb5', '#7bb59b'] },
  chef: { hair: 'short', hairColor: '#2a211c', hat: 'chef', scale: 1, outfits: ['#f4f4f4'] },
  critic: { hair: 'short', hairColor: '#6b6b6b', hat: 'cap', extra: 'glasses', scale: 1, outfits: ['#5a2d48'] },
};

const SKINS = ['#f6d2b0', '#eec39c', '#e0ad84', '#f3cfb3'];

export function Person({
  look: lookId,
  seed,
  mood,
  width,
  blink,
  holding,
}: {
  look: string;
  seed: number;
  mood: Mood;
  width: number;
  blink?: boolean;
  holding?: boolean; // 붕어빵 봉투를 들고 있음
}) {
  const look = LOOKS[lookId] ?? LOOKS.man;
  const skin = SKINS[seed % SKINS.length];
  const outfit = look.outfits[seed % look.outfits.length];
  const scarf = ['#d23c3c', '#2f7d6d', '#e0a526', '#5465b8'][(seed >> 1) % 4];
  const k = look.scale;

  return (
    <Svg width={width} height={width * 1.3} viewBox="0 0 100 130">
      <G transform={`translate(${50 - 50 * k},${130 - 130 * k}) scale(${k})`}>
        {/* 몸 */}
        <Path d="M20,130 L25,90 Q50,74 75,90 L80,130 Z" fill={outfit} stroke={shade(outfit, 0.3)} strokeWidth={2} />
        <Path d="M25,92 Q16,108 20,124" stroke={shade(outfit, 0.15)} strokeWidth={9} strokeLinecap="round" fill="none" />
        <Path d="M75,92 Q84,108 80,124" stroke={shade(outfit, 0.15)} strokeWidth={9} strokeLinecap="round" fill="none" />
        {look.extra === 'tie' && <Path d="M50,82 L45,90 L50,112 L55,90 Z" fill="#b8323a" />}
        {look.extra === 'bag' && <Line x1={30} y1={84} x2={72} y2={126} stroke="#6b4b2a" strokeWidth={5} strokeLinecap="round" />}
        {lookId !== 'chef' && lookId !== 'office' && <Rect x={30} y={76} width={40} height={11} rx={5} fill={scarf} />}

        {/* 머리 뒤쪽 */}
        {look.hair === 'long' && <Path d="M24,52 Q22,22 50,22 Q78,22 76,52 L79,88 L65,88 L66,52 L34,52 L35,88 L21,88 Z" fill={look.hairColor} />}
        {look.hair === 'bun' && <Circle cx={50} cy={22} r={10} fill={look.hairColor} />}

        {/* 얼굴 */}
        <Circle cx={50} cy={52} r={24} fill={skin} stroke={shade(skin, 0.15)} strokeWidth={1.5} />
        <Circle cx={36} cy={60} r={4.5} fill="#f08a8a" opacity={mood === 'angry' ? 0 : 0.45} />
        <Circle cx={64} cy={60} r={4.5} fill="#f08a8a" opacity={mood === 'angry' ? 0 : 0.45} />
        {mood === 'angry' && <Circle cx={50} cy={52} r={24} fill="#e04a3a" opacity={0.22} />}
        <Face mood={mood} blink={blink} />
        {look.extra === 'glasses' && (
          <G stroke="#5a4a3a" strokeWidth={1.8} fill="none">
            <Circle cx={41} cy={51} r={6} />
            <Circle cx={59} cy={51} r={6} />
            <Line x1={47} y1={51} x2={53} y2={51} />
          </G>
        )}

        {/* 머리카락 앞쪽 */}
        {(look.hair === 'short' || look.hair === 'long' || look.hair === 'bun') && (
          <Path d="M26,50 Q25,26 50,26 Q75,26 74,50 Q68,36 54,38 Q40,34 26,50 Z" fill={look.hairColor} />
        )}
        {look.hair === 'bald' && (
          <G fill={look.hairColor}>
            <Path d="M27,56 Q25,44 30,38 L33,52 Z" />
            <Path d="M73,56 Q75,44 70,38 L67,52 Z" />
          </G>
        )}

        {/* 모자 */}
        {look.hat === 'beanie' && (
          <G>
            <Path d="M25,44 Q25,18 50,18 Q75,18 75,44 Z" fill={scarf} />
            <Rect x={23} y={40} width={54} height={8} rx={4} fill={shade(scarf, 0.2)} />
            <Circle cx={50} cy={16} r={5} fill="#fff" />
          </G>
        )}
        {look.hat === 'cap' && (
          <G>
            <Path d="M27,42 Q28,22 50,22 Q72,22 73,42 Z" fill="#4b5563" />
            <Path d="M24,42 L76,42 Q78,47 70,47 L30,47 Q22,47 24,42 Z" fill="#374151" />
          </G>
        )}
        {look.hat === 'chef' && (
          <G fill="#fff" stroke="#ddd" strokeWidth={1.5}>
            <Rect x={32} y={26} width={36} height={14} rx={3} />
            <Circle cx={38} cy={20} r={9} />
            <Circle cx={50} cy={15} r={10} />
            <Circle cx={62} cy={20} r={9} />
          </G>
        )}

        {/* 붕어빵 종이봉투 */}
        {holding && (
          <G>
            <Path d="M70,104 L92,104 L90,128 L72,128 Z" fill="#c9a06a" stroke="#8a6a40" strokeWidth={1.5} />
            <Path d="M74,104 Q81,96 88,104" stroke="#8a6a40" strokeWidth={2} fill="none" />
            <Path d="M75,113 Q78,109 82,112 Q86,115 88,111" stroke="#d8963a" strokeWidth={4} fill="none" strokeLinecap="round" />
          </G>
        )}
      </G>
    </Svg>
  );
}

function Face({ mood, blink }: { mood: Mood; blink?: boolean }) {
  const ink = '#3a2619';
  return (
    <G stroke={ink} strokeWidth={2.5} strokeLinecap="round" fill="none">
      {blink ? (
        <>
          <Path d="M37,51 L45,51" />
          <Path d="M55,51 L63,51" />
        </>
      ) : mood === 'happy' || mood === 'love' ? (
        <>
          <Path d="M37,52 Q41,47 45,52" />
          <Path d="M55,52 Q59,47 63,52" />
        </>
      ) : (
        <>
          <Circle cx={41} cy={51} r={2.2} fill={ink} />
          <Circle cx={59} cy={51} r={2.2} fill={ink} />
        </>
      )}
      {mood === 'angry' && (
        <>
          <Path d="M35,43 L46,47" />
          <Path d="M65,43 L54,47" />
        </>
      )}
      {mood === 'happy' && <Path d="M43,61 Q50,68 57,61" />}
      {mood === 'love' && <Path d="M42,60 Q50,71 58,60 Z" fill="#c0392b" />}
      {mood === 'normal' && <Path d="M44,63 Q50,65 56,63" />}
      {mood === 'angry' && <Path d="M43,66 Q50,60 57,66" />}
    </G>
  );
}
