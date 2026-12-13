import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Customer } from '../engine/day.ts';
import { SPECIALS } from '../game/data.ts';
import { fillingColor, fillingName, won } from '../game/text.ts';
import { Fish } from './art/Fish.tsx';
import { Person, type Mood } from './art/Person.tsx';
import { C, NATIVE_DRIVER, shade } from './theme.ts';

export type ServedInfo = { earned: number; complaint: boolean };
type Ghost = { c: Customer; spot: number; served?: ServedInfo };

/**
 * 손님 줄. 엔진은 손님을 목록에서 바로 지우지만, 화면에서는
 * 걸어 들어오고(등장) 웃으며/화내며 걸어 나가는(퇴장) 모습을 보여준다.
 */
export function CustomerLane({
  customers,
  spots,
  width,
  height,
  served,
  onServe,
}: {
  customers: Customer[];
  spots: number;
  width: number;
  height: number;
  served: Map<number, ServedInfo>; // 건네준 손님 id → 결과
  onServe: (id: number) => void;
}) {
  const assigned = useRef(new Map<number, number>());
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const spotW = width / spots;

  // 새 손님에게 빈 자리 배정. 엔진이 손님 수를 자리 수(spots) 이하로 지키므로 빈자리는 항상 있다.
  // 떠나는 손님(ghost)은 자리를 막지 않는다: 이미 걸어 나가는 중이라 새 손님과 겹치지 않음.
  // 비어 있는 자리 중에서는 떠난 손님 자리를 가장 나중에 고른다.
  const taken = new Set<number>();
  for (const c of customers) {
    const spot = assigned.current.get(c.id);
    if (spot !== undefined) taken.add(spot);
  }
  const leavingSpots = new Set(ghosts.map((g) => g.spot));
  for (const c of customers) {
    if (assigned.current.has(c.id)) continue;
    const free = Array.from({ length: spots }, (_, i) => i).filter((i) => !taken.has(i));
    const spot = free.find((i) => !leavingSpots.has(i)) ?? free[0] ?? 0;
    assigned.current.set(c.id, spot);
    taken.add(spot);
  }

  // 목록에서 사라진 손님 → 퇴장 애니메이션
  const idKey = customers.map((c) => c.id).join(',');
  const last = useRef<Customer[]>([]);
  useEffect(() => {
    const now = new Set(customers.map((c) => c.id));
    const gone: Ghost[] = [];
    for (const c of last.current) {
      if (now.has(c.id)) continue;
      gone.push({ c, spot: assigned.current.get(c.id) ?? 0, served: served.get(c.id) });
      assigned.current.delete(c.id);
      served.delete(c.id);
    }
    if (gone.length) setGhosts((g) => [...g, ...gone]);
    last.current = customers;
  }, [idKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (width <= 0) return <View style={{ height }} />;

  return (
    <View style={{ width, height }}>
      {customers.map((c) => (
        <Arriving key={c.id} spot={assigned.current.get(c.id) ?? 0} spotW={spotW} spots={spots} height={height}>
          <CustomerFigure c={c} spotW={spotW} height={height} onPress={() => onServe(c.id)} />
        </Arriving>
      ))}
      {ghosts.map((g) => (
        <Leaving
          key={`g${g.c.id}`}
          g={g}
          spotW={spotW}
          height={height}
          onDone={() => setGhosts((list) => list.filter((x) => x.c.id !== g.c.id))}
        />
      ))}
    </View>
  );
}

function moodOf(c: Customer): Mood {
  const r = c.patience / c.maxPatience;
  return r > 0.55 ? 'happy' : r > 0.25 ? 'normal' : 'angry';
}

/** 오른쪽에서 통통 걸어 들어온 뒤, 제자리에서 숨 쉬듯 살짝 들썩임 */
function Arriving({ spot, spotW, spots, height, children }: { spot: number; spotW: number; spots: number; height: number; children: ReactNode }) {
  const enter = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const walk = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 140, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(bob, { toValue: 0, duration: 140, useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    const idle = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 0.35, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(bob, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    walk.start();
    Animated.timing(enter, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(() => {
      walk.stop();
      bob.setValue(0);
      idle.start();
    });
    return () => {
      walk.stop();
      idle.stop();
    };
  }, [enter, bob]);
  const from = (spots - spot) * spotW + 30;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: spot * spotW,
        width: spotW,
        height,
        transform: [
          { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
          { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** 몇 초마다 한 번씩 눈을 깜빡임 */
function useBlink(): boolean {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      t = setTimeout(() => {
        setBlink(true);
        t = setTimeout(() => {
          setBlink(false);
          schedule();
        }, 140);
      }, 1800 + Math.random() * 3000);
    };
    schedule();
    return () => clearTimeout(t);
  }, []);
  return blink;
}

function CustomerFigure({
  c,
  spotW,
  height,
  onPress,
  mood,
  holding,
}: {
  c: Customer;
  spotW: number;
  height: number;
  onPress?: () => void;
  mood?: Mood;
  holding?: boolean;
}) {
  const m = mood ?? moodOf(c);
  const blink = useBlink();
  const ratio = c.patience / c.maxPatience;
  const personW = Math.min(spotW * 0.8, 88);
  const fishW = Math.min(spotW * 0.4, 38);
  const total = c.order.reduce((n, l) => n + l.qty, 0);
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[s.figure, { height }]}>
      {/* 말풍선: 무엇을 몇 개 */}
      {!mood && (
        <View style={[s.bubble, { maxWidth: spotW - 4 }]}>
          {/* 한 줄에 한 종류씩: [붕어빵] 팥 2개 */}
          {c.order.map((line) => (
            <View key={line.item} style={s.orderRow}>
              <Fish width={fishW} filling={fillingColor(line.item)} />
              <View>
                <Text style={[s.orderName, { color: shade(fillingColor(line.item), 0.25) }]} numberOfLines={1}>
                  {fillingName(line.item)}
                </Text>
                <View style={s.qtyBox}>
                  <Text style={s.qty}>{line.qty}</Text>
                  <Text style={s.qtyUnit}>개</Text>
                </View>
              </View>
            </View>
          ))}
          {c.order.length > 1 && <Text style={s.total}>모두 {total}개</Text>}
          <View style={s.patience}>
            <View
              style={{
                width: `${Math.max(0, ratio) * 100}%`,
                height: 5,
                borderRadius: 3,
                backgroundColor: ratio > 0.5 ? C.good : ratio > 0.25 ? C.warn : C.bad,
              }}
            />
          </View>
          <View style={s.tail} />
        </View>
      )}
      <View style={{ marginTop: 'auto', alignItems: 'center' }}>
        <View style={[s.shadow, { width: personW * 0.7 }]} />
        <Person look={c.face} seed={c.id * 7} mood={m} width={personW} blink={blink && m !== 'angry'} holding={holding} />
        {m === 'angry' && <Text style={s.anger}>💢</Text>}
        {/* 특별 손님·단골 이름표 */}
        {c.name && <NameTag c={c} maxWidth={spotW - 2} />}
      </View>
    </Pressable>
  );
}

function NameTag({ c, maxWidth }: { c: Customer; maxWidth: number }) {
  const special = SPECIALS.find((sp) => sp.tag === c.tag);
  const regular = c.tag?.startsWith('reg:');
  return (
    <View style={[s.nameTag, { maxWidth }, regular ? s.regularTag : s.specialTag]} pointerEvents="none">
      <Text style={s.nameText} numberOfLines={1}>
        {special ? `${special.badge} ${special.name}` : `⭐ ${c.name}`}
      </Text>
      {special && (
        <Text style={s.hintText} numberOfLines={1}>
          {special.hint}
        </Text>
      )}
    </View>
  );
}

function Leaving({ g, spotW, height, onDone }: { g: Ghost; spotW: number; height: number; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const happy = !!g.served && !g.served.complaint;
  const complaint = !!g.served?.complaint;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(onDone);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  const critic = g.c.tag === 'critic';
  const line = happy
    ? (g.c.line ?? (critic ? '훌륭하군요!' : '맛있겠다!'))
    : complaint
      ? critic
        ? '실망이군요…'
        : '이건 못 먹어요!'
      : '너무 늦어!';
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: g.spot * spotW,
        width: spotW,
        height,
        opacity: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
        transform: [{ translateX: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, -(g.spot + 1) * spotW - 40] }) }],
      }}
    >
      <CustomerFigure c={g.c} spotW={spotW} height={height} mood={happy ? 'love' : 'angry'} holding={!!g.served} />

      {/* 한마디 */}
      <View style={[s.say, { backgroundColor: happy ? '#fff' : '#ffe1dc' }]}>
        <Text style={[s.sayText, { color: happy ? C.ink : C.bad }]}>{line}</Text>
      </View>

      {/* 돈이 떠오름 */}
      {g.served && (
        <Animated.View
          style={[
            s.float,
            {
              opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) },
                { scale: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.5, 1.25, 1] }) },
              ],
            },
          ]}
        >
          {g.served.earned > 0 && <Text style={s.coins}>{happy ? '🪙🪙🪙' : '🪙'}</Text>}
          <Text style={[s.floatText, { color: g.served.earned >= 0 ? C.gold : '#ff6b5b' }]}>
            {g.served.earned >= 0 ? '+' : ''}
            {won(g.served.earned)}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  figure: { alignItems: 'center', paddingTop: 2 },
  bubble: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingTop: 3,
    paddingBottom: 5,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#f0e2c8',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  qtyBox: { flexDirection: 'row', alignItems: 'baseline' },
  qty: { fontSize: 20, fontWeight: '900', color: C.accentDark, lineHeight: 22 },
  qtyUnit: { fontSize: 11, fontWeight: '800', color: C.sub },
  orderName: { fontSize: 11, color: C.ink, fontWeight: '900', lineHeight: 13 },
  total: { fontSize: 10, color: C.sub, fontWeight: '800', marginTop: 1 },
  patience: { width: '100%', height: 5, backgroundColor: '#eee', borderRadius: 3, marginTop: 3, overflow: 'hidden' },
  tail: {
    position: 'absolute',
    bottom: -7,
    alignSelf: 'center',
    width: 12,
    height: 12,
    backgroundColor: '#fff',
    transform: [{ rotate: '45deg' }],
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#f0e2c8',
  },
  shadow: { position: 'absolute', bottom: -3, height: 8, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.35)', alignSelf: 'center' },
  anger: { position: 'absolute', top: 0, right: -4, fontSize: 18 },
  say: { position: 'absolute', top: 20, alignSelf: 'center', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, maxWidth: 140 },
  nameTag: { position: 'absolute', bottom: -2, alignSelf: 'center', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, alignItems: 'center' },
  regularTag: { backgroundColor: 'rgba(242,193,78,0.95)' },
  specialTag: { backgroundColor: 'rgba(90,45,72,0.95)' },
  nameText: { fontSize: 10, fontWeight: '900', color: '#fff', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 2 },
  hintText: { fontSize: 9, fontWeight: '700', color: '#ffd9ec' },
  sayText: { fontSize: 12, fontWeight: '900' },
  float: { position: 'absolute', top: 44, alignSelf: 'center', alignItems: 'center' },
  coins: { fontSize: 14 },
  floatText: { fontSize: 16, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 3 },
});
