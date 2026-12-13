import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C, NATIVE_DRIVER, shade } from '../theme.ts';

const AWNING: Record<string, [string, string]> = {
  cart: ['#d64541', '#fff4e0'],
  tent: ['#3a6fb0', '#fff4e0'],
  store: ['#3f8f5a', '#fff4e0'],
};

/** 가게 차양막 + 간판 + 전구 줄. 가게 단계마다 색이 바뀐다 */
export function Awning({ shopId, sign, width }: { shopId: string; sign: string; width: number }) {
  const [a, b] = AWNING[shopId] ?? AWNING.cart;
  const n = 10;
  const w = width / n;
  return (
    <View style={{ height: 62 }}>
      <Svg width={width} height={62}>
        {Array.from({ length: n }, (_, i) => (
          <G key={i}>
            <Rect x={i * w} y={0} width={w + 0.5} height={34} fill={i % 2 ? b : a} />
            <Circle cx={i * w + w / 2} cy={34} r={w / 2} fill={i % 2 ? b : a} />
          </G>
        ))}
        <Rect x={0} y={0} width={width} height={5} fill={shade(a, 0.35)} />
        {/* 전구 줄 */}
        <Path d={`M0,44 Q${width / 2},62 ${width},44`} stroke="#222" strokeWidth={1.5} fill="none" />
        {Array.from({ length: 9 }, (_, i) => {
          const t = (i + 0.5) / 9;
          const x = t * width;
          const y = 44 + 18 * 2 * t * (1 - t) * 1.0;
          return <Circle key={i} cx={x} cy={y + 3} r={3.5} fill="#ffd66b" opacity={0.95} />;
        })}
      </Svg>
      <View style={s.signWrap} pointerEvents="none">
        <View style={s.sign}>
          <Text style={s.signText}>{sign}</Text>
        </View>
      </View>
    </View>
  );
}

/** 손님 뒤 밤거리 배경 (건물 실루엣) */
export function Street({ width, height, snow }: { width: number; height: number; snow: boolean }) {
  const buildings = useMemo(() => {
    const list: { x: number; w: number; h: number }[] = [];
    let x = -10;
    let i = 0;
    while (x < width) {
      const w = 40 + ((i * 37) % 30);
      const h = 50 + ((i * 53) % 60);
      list.push({ x, w, h });
      x += w + 6;
      i++;
    }
    return list;
  }, [width]);
  const stars = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({ x: ((i * 61) % 97) / 97, y: ((i * 37) % 89) / 89, r: 0.8 + (i % 3) * 0.5, o: 0.35 + (i % 4) * 0.15 })),
    [],
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#151229" />
            <Stop offset="1" stopColor={C.sky} />
          </LinearGradient>
          <RadialGradient id="lampGlow" cx="50%" cy="100%" r="70%">
            <Stop offset="0" stopColor="#ffb347" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#ffb347" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#skyGrad)" />
        {stars.map((st, i) => (
          <Circle key={i} cx={st.x * width} cy={st.y * height * 0.5} r={st.r} fill="#fff" opacity={st.o} />
        ))}
        <Circle cx={width * 0.86} cy={26} r={14} fill="#fff4c7" opacity={0.95} />
        <Circle cx={width * 0.86 + 6} cy={22} r={13} fill="#151229" />
        {buildings.map((b, i) => (
          <G key={i}>
            <Rect x={b.x} y={height - b.h - 20} width={b.w} height={b.h + 20} fill="#1b1729" />
            {[0, 1, 2].map((r) =>
              [0, 1].map((c) =>
                (i + r + c) % 3 === 0 ? (
                  <Rect key={`${r}${c}`} x={b.x + 8 + c * 16} y={height - b.h - 10 + r * 16} width={8} height={8} fill="#f5d27a" opacity={0.55} />
                ) : null,
              ),
            )}
          </G>
        ))}
        <Rect x={0} y={height - 16} width={width} height={16} fill="#3a3347" />
        {/* 가게 불빛이 손님을 비춤 */}
        <Rect x={0} y={0} width={width} height={height} fill="url(#lampGlow)" />
      </Svg>
      {snow && <Snow width={width} height={height} />}
    </View>
  );
}

function Snow({ width, height }: { width: number; height: number }) {
  const flakes = useMemo(
    () => Array.from({ length: 16 }, (_, i) => ({ x: ((i * 97) % 100) / 100, size: 2 + (i % 3), dur: 4000 + ((i * 731) % 3000), delay: (i * 389) % 3000 })),
    [],
  );
  return (
    <>
      {flakes.map((f, i) => (
        <Flake key={i} {...f} width={width} height={height} />
      ))}
    </>
  );
}

function Flake({ x, size, dur, delay, width, height }: { x: number; size: number; dur: number; delay: number; width: number; height: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    const t = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [v, dur, delay]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x * width,
        top: 0,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: '#fff',
        opacity: 0.8,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-10, height] }) },
          { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 8, 0] }) },
        ],
      }}
    />
  );
}

const s = StyleSheet.create({
  signWrap: { position: 'absolute', top: 6, left: 0, right: 0, alignItems: 'center' },
  sign: { backgroundColor: C.woodDark, borderColor: '#f2c14e', borderWidth: 2, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 3 },
  signText: { color: '#ffe9b0', fontWeight: '900', fontSize: 15, letterSpacing: 2 },
});
