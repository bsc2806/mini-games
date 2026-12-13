import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { judge, worse, type GriddleSpec, type Quality, type Slot } from '../../engine/station.ts';
import { fillingColor } from '../../game/text.ts';
import { C, NATIVE_DRIVER, bakeColor, tint } from '../theme.ts';
import { FISH_PATH, FishBody, FishDetails, useSvgId } from './Fish.tsx';

const VB_W = 140;
const VB_H = 104;
const FISH_X = 10; // 틀 안에서 물고기 홈 위치
const FISH_Y = 14;

// 붕어빵 틀 한 칸. 층 구조:
//  1) 무쇠 틀 + 빈 홈 (항상)   2) 굽는 붕어빵 (반죽 붓기·뒤집기 애니메이션)
//  3) 김/연기               4) 꺼낼 때 위로 튀어 오르는 붕어빵
export function Mold({
  slot,
  griddle,
  width,
  selected,
  onPress,
}: {
  slot: Slot;
  griddle: GriddleSpec;
  width: number;
  selected: string;
  onPress: () => void;
}) {
  const cooking = slot.kind === 'cooking';
  const p = cooking ? slot.progress[slot.side] : 0;
  const q = cooking ? judge(p, griddle) : null;
  const color = cooking ? bakeColor(p, griddle.burnAt) : '';
  const height = (width * VB_H) / VB_W;
  const ironId = useSvgId('iron');

  // 반죽 부을 때 퐁 하고 차오름
  const appear = useRef(new Animated.Value(cooking ? 1 : 0)).current;
  // 뒤집을 때 납작해졌다 펴짐
  const flip = useRef(new Animated.Value(1)).current;
  // 꺼낸 붕어빵이 판매대 쪽(위)으로 튀어 오름
  const [flying, setFlying] = useState<{ color: string; side: 0 | 1; item: string; quality: Quality } | null>(null);
  const fly = useRef(new Animated.Value(0)).current;

  const prev = useRef<Slot>(slot);
  useEffect(() => {
    const before = prev.current;
    prev.current = slot;
    if (before.kind === 'empty' && slot.kind === 'cooking') {
      appear.setValue(0);
      Animated.spring(appear, { toValue: 1, friction: 5, tension: 120, useNativeDriver: NATIVE_DRIVER }).start();
    } else if (before.kind === 'cooking' && slot.kind === 'cooking' && before.side === 0 && slot.side === 1) {
      flip.setValue(-1);
      Animated.timing(flip, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(1.6)), useNativeDriver: NATIVE_DRIVER }).start();
    } else if (before.kind === 'cooking' && slot.kind === 'empty') {
      const bp = before.progress[before.side];
      const quality = worse(judge(before.progress[0], griddle), judge(before.progress[1], griddle));
      setFlying({ color: bakeColor(bp, griddle.burnAt), side: before.side, item: before.item, quality });
      fly.setValue(0);
      Animated.timing(fly, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(() => setFlying(null));
    }
  }, [slot, appear, flip, fly, griddle]);

  // 완벽 구간이면 테두리가 깜빡임
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (q !== 'perfect') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 280, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 280, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [q, pulse]);
  const borderColor = q === 'perfect' ? pulse.interpolate({ inputRange: [0, 1], outputRange: ['#5fd35a', '#e6ffe0'] }) : 'transparent';

  const fishLayer = { position: 'absolute' as const, left: 0, top: 0, width: width - 6, height };

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width }, pressed && { transform: [{ scale: 0.95 }] }]}>
      <Animated.View style={[s.frame, { borderColor }]}>
        {/* 뒤집기: 붕어빵만이 아니라 틀 전체가 위아래로 휙 넘어간다 */}
        <Animated.View style={{ width: width - 6, height, transform: [{ scaleY: flip }] }}>
          {/* 1) 무쇠 틀 */}
          <Svg width={width - 6} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            <Defs>
              <LinearGradient id={ironId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={tint(C.iron, 0.22)} />
                <Stop offset="1" stopColor={C.ironDark} />
              </LinearGradient>
            </Defs>
            <Rect x={4} y={4} width={132} height={86} rx={16} fill={`url(#${ironId})`} stroke="#151517" strokeWidth={3} />
            <Rect x={12} y={8} width={116} height={5} rx={2.5} fill="#fff" opacity={0.12} />
            {/* 경첩과 나무 손잡이 */}
            <Rect x={62} y={88} width={16} height={6} fill="#151517" />
            <Rect x={56} y={92} width={28} height={12} rx={5} fill={C.wood} stroke={C.woodDark} strokeWidth={2} />
            <Rect x={60} y={94} width={20} height={3} rx={1.5} fill="#fff" opacity={0.25} />
            <G transform={`translate(${FISH_X},${FISH_Y})`}>
              <Path d={FISH_PATH} fill="#1a1a1c" stroke="#5a5a60" strokeWidth={2.5} />
              <FishDetails line="#3e3e44" eye="#3e3e44" highlight={false} />
            </G>
          </Svg>

          {/* 2) 굽는 붕어빵 */}
          {cooking && (
            <Animated.View
              pointerEvents="none"
              style={[fishLayer, { opacity: appear, transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}
            >
              <Svg width={width - 6} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                <G transform={`translate(${FISH_X},${FISH_Y})`}>
                  <FishBody color={color} burnt={q === 'burnt'} />
                </G>
              </Svg>
            </Animated.View>
          )}

          {/* 3) 김 / 탄 연기 */}
          {cooking && p > 0.35 && <Steam width={width - 6} height={height} smoke={q === 'burnt'} />}

          {/* 빈 틀: 지금 고른 속재료로 반죽한다는 표시 */}
          {!cooking && !flying && (
            <View style={s.center} pointerEvents="none">
              <View style={[s.plus, { borderColor: fillingColor(selected), backgroundColor: fillingColor(selected) + '33' }]}>
                <Text style={s.plusText}>＋</Text>
              </View>
            </View>
          )}

          {/* 4) 꺼낸 붕어빵이 튀어 오름 */}
          {flying && (
            <Animated.View
              pointerEvents="none"
              style={[
                fishLayer,
                {
                  opacity: fly.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
                  transform: [
                    { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.9] }) },
                    { scale: fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.15, 0.6] }) },
                    { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-20deg'] }) },
                  ],
                },
              ]}
            >
              <Svg width={width - 6} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                <G transform={`translate(${FISH_X},${FISH_Y})`}>
                  <FishBody color={flying.color} burnt={flying.quality === 'burnt'} />
                </G>
              </Svg>
              {flying.quality === 'burnt' && <Text style={s.flyTag}>🔥 탔어요</Text>}
            </Animated.View>
          )}

          {/* 몇 번째 면을 굽는 중인지 + 다음 행동 배지 */}
          {cooking && (
            <>
              <View style={s.sideTag} pointerEvents="none">
                <Text style={s.sideText}>{slot.side === 0 ? '1면' : '2면'}</Text>
              </View>
              <View style={s.badgeWrap} pointerEvents="none">
                <View style={[s.badge, { backgroundColor: fillingColor(slot.item) }]} />
                {q !== 'raw' && <Text style={s.action}>{slot.side === 0 ? '🔄' : '✋'}</Text>}
              </View>
            </>
          )}
        </Animated.View>

        {/* 익힘 게이지: 초록 구간 = 완벽 */}
        <View style={s.gauge}>
          {cooking && (
            <>
              <View
                style={[
                  s.zone,
                  { left: `${((1 - griddle.perfectWindow) / griddle.burnAt) * 100}%`, width: `${((2 * griddle.perfectWindow) / griddle.burnAt) * 100}%` },
                ]}
              />
              <View style={[s.fill, { width: `${Math.min(p / griddle.burnAt, 1) * 100}%`, backgroundColor: color }]} />
            </>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** 모락모락 김 (타면 회색 연기) */
function Steam({ width, height, smoke }: { width: number; height: number; smoke: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      {[0.32, 0.5, 0.68].map((x, i) => (
        <Wisp key={i} x={x * width} bottom={height * 0.45} delay={i * 380} smoke={smoke} />
      ))}
    </View>
  );
}

function Wisp({ x, bottom, delay, smoke }: { x: number; bottom: number; delay: number; smoke: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: smoke ? 800 : 1300, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }));
    const t = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [v, delay, smoke]);
  const size = smoke ? 16 : 10;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: bottom,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: smoke ? '#6b6b6b' : '#ffffff',
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, smoke ? 0.8 : 0.55, 0] }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -bottom - 6] }) },
          { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 5, -3] }) },
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, smoke ? 2.2 : 1.6] }) },
        ],
      }}
    />
  );
}

const s = StyleSheet.create({
  frame: { borderWidth: 3, borderRadius: 18, gap: 4, alignItems: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 14 },
  plus: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  plusText: { color: '#eee', fontSize: 16, fontWeight: '900', lineHeight: 18 },
  sideTag: { position: 'absolute', top: 6, left: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  sideText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  badgeWrap: { position: 'absolute', top: 6, right: 8, flexDirection: 'row', alignItems: 'center', gap: 2 },
  badge: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  action: { fontSize: 18 },
  flyTag: { position: 'absolute', top: 0, alignSelf: 'center', color: '#ff8a65', fontWeight: '900', fontSize: 12 },
  gauge: { width: '92%', height: 7, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 4, marginBottom: 4, overflow: 'hidden' },
  zone: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(95,211,90,0.55)' },
  fill: { height: 7, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.3)' },
});
