import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { seasonOf, type GameDate } from '../engine/calendar.ts';
import { COMBO_MAX_BONUS, COMBO_STEP, type DayConfig, type DayState } from '../engine/day.ts';
import { QUALITY_RANK } from '../engine/station.ts';
import type { Filling } from '../game/data.ts';
import { clockOf, fillingColor, fillingName, formatMonthDay, seasonLabel, won } from '../game/text.ts';
import { Fish } from './art/Fish.tsx';
import { Mold } from './art/Mold.tsx';
import { Awning, Street } from './art/Scene.tsx';
import { CustomerLane, type ServedInfo } from './CustomerLane.tsx';
import { BATTER, C, GOLDEN, NATIVE_DRIVER, mix } from './theme.ts';

type Props = {
  date: GameDate;
  money: number;
  rep: number;
  stageLabel: string;
  goal: number;
  shopId: string;
  day: DayState;
  cfg: DayConfig;
  seasonal: Filling[];
  selected: string;
  toast: string | null;
  served: Map<number, ServedInfo>;
  onSelect: (id: string) => void;
  onDiscard: (trayIndex: number) => void;
  onTapSlot: (i: number) => void;
  onServe: (customerId: number) => void;
  onPause: () => void;
};

const WEEKDAYS = '일월화수목금토';
const LANE_H = 210;

export function DayView(p: Props) {
  const { day, cfg } = p;
  const [width, setWidth] = useState(0);
  const liveMoney = p.money + day.log.revenue + day.log.tips - day.log.ingredient - day.log.penalty;
  const satisfied = day.log.served - day.log.complaints;
  const done = satisfied >= p.goal;
  const cols = cfg.slots <= 3 ? 3 : 4;
  const gridW = width - 20;
  const moldW = Math.min((gridW - 8 * (cols - 1)) / cols, 140);

  return (
    <View style={s.root} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* 상단 정보: 날짜 · 시계 · 돈 · 평판 */}
      <View style={s.hud}>
        <View style={s.pill}>
          <Text style={s.pillSmall}>{p.date.year}년차</Text>
          <Text style={s.pillText}>
            {p.date.month}/{p.date.day}({WEEKDAYS[p.date.weekday]})
          </Text>
          <Text style={s.pillSmall}>{seasonLabel(p.date)}</Text>
        </View>
        <View style={[s.pill, { flex: 1 }]}>
          <Text style={s.pillText}>{day.closed ? '🌙' : '🕔'} {clockOf(day.t)}</Text>
          <View style={s.timeTrack}>
            <View style={[s.timeFill, { width: `${Math.min(day.t / cfg.lengthMs, 1) * 100}%` }]} />
          </View>
        </View>
        <Pressable onPress={p.onPause} hitSlop={10} style={s.pauseBtn}>
          <Text style={s.pauseText}>II</Text>
        </Pressable>
      </View>
      <View style={s.hud}>
        <View style={[s.pill, { flex: 1 }]}>
          <Text style={[s.pillText, { color: C.gold }]}>💰 {won(liveMoney)}</Text>
        </View>
        <View style={[s.pill, done && { backgroundColor: 'rgba(95,211,90,0.3)' }]}>
          <Text style={s.pillSmall}>스테이지 {p.stageLabel}</Text>
          <Text style={s.pillText}>
            {done ? '🎉' : '😊'} {Math.min(satisfied, p.goal)}/{p.goal}
          </Text>
        </View>
        <View style={s.pill}>
          <Text style={s.pillText}>⭐ {p.rep}</Text>
        </View>
      </View>
      {p.seasonal.length > 0 && (
        <Text style={s.notice}>
          🎉 기간 한정 {p.seasonal.map((f) => `${f.name} ~${formatMonthDay(f.season!.to)}`).join(' · ')}
        </Text>
      )}

      {/* 가게 앞: 밤거리 + 손님, 그 아래 차양막 (손님 말풍선을 가리지 않게) */}
      {width > 0 && (
        <View style={{ height: LANE_H }}>
          <Street width={width} height={LANE_H} snow={seasonOf(p.date.month) === 'winter'} />
          <CustomerLane customers={day.customers} spots={cfg.maxCustomers} width={width} height={LANE_H} served={p.served} onServe={p.onServe} />
          <ComboBadge combo={day.combo} />
          {day.closed && day.customers.length > 0 && (
            <View style={s.closedTag} pointerEvents="none">
              <Text style={s.closedText}>영업 마감 · 남은 손님만</Text>
            </View>
          )}
        </View>
      )}
      {width > 0 && <Awning shopId={p.shopId} sign="붕어빵" width={width} />}

      {/* 판매대: 구운 붕어빵이 쌓이는 곳 */}
      <Counter day={day} onDiscard={p.onDiscard} />

      {/* 철판 위 틀들 */}
      <View style={s.grill}>
        <View style={s.slots}>
          {width > 0 &&
            day.slots.map((slot, i) => (
              <Mold key={i} slot={slot} griddle={cfg.griddle} width={moldW} selected={p.selected} onPress={() => p.onTapSlot(i)} />
            ))}
        </View>
      </View>

      {/* 속재료 고르기 */}
      {cfg.menu.length > 1 && (
        <View style={s.picker}>
          {cfg.menu.map((m) => {
            const on = p.selected === m.id;
            return (
              <Pressable key={m.id} onPress={() => p.onSelect(m.id)} style={[s.chip, on && s.chipOn]}>
                <Fish width={30} filling={fillingColor(m.id)} />
                <Text style={[s.chipText, on && { color: '#fff' }]}>{fillingName(m.id)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {p.toast && (
        <View style={s.toast} pointerEvents="none">
          <Text style={s.toastText}>{p.toast}</Text>
        </View>
      )}
    </View>
  );
}

/** 완벽 연속 콤보: 오를 때마다 톡 튀어 오르고, 끊기면 사라진다 */
function ComboBadge({ combo }: { combo: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (combo < 2) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIVE_DRIVER }).start();
  }, [combo, pop]);
  if (combo < 2) return null;
  const bonus = Math.round(Math.min(combo - 1, COMBO_MAX_BONUS) * COMBO_STEP * 100);
  const hot = combo >= 5;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.combo,
        hot && { backgroundColor: '#e8452c' },
        { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] },
      ]}
    >
      <Text style={s.comboBig}>
        {hot ? '🔥' : '✨'} {combo}콤보
      </Text>
      <Text style={s.comboSmall}>팁 +{bonus}%</Text>
    </Animated.View>
  );
}

const MAX_SHOWN = 14;

function Counter({ day, onDiscard }: { day: DayState; onDiscard: (trayIndex: number) => void }) {
  // 원래 보관대 위치(index)를 기억한 채로 종류·품질 순으로 정렬
  const items = day.tray
    .map((t, index) => ({ ...t, index }))
    .sort((a, b) => a.item.localeCompare(b.item) || QUALITY_RANK[a.quality] - QUALITY_RANK[b.quality]);
  const shown = items.slice(0, MAX_SHOWN);
  const badCount = items.filter((t) => t.quality === 'raw' || t.quality === 'burnt').length;
  return (
    <View style={s.counter}>
      <View style={s.counterTop} />
      <View style={s.trayRow}>
        {shown.length === 0 ? (
          <Text style={s.trayEmpty}>다 구운 붕어빵이 여기 놓여요 · 손님을 탭해서 건네기</Text>
        ) : (
          shown.map((t, i) => {
            const bad = t.quality === 'raw' || t.quality === 'burnt';
            const color =
              t.quality === 'raw'
                ? mix(BATTER, GOLDEN, 0.4)
                : t.quality === 'burnt'
                  ? '#3a2416'
                  : t.quality === 'good'
                    ? mix(GOLDEN, '#8a4f1c', 0.3)
                    : GOLDEN;
            return (
              <Pressable
                key={`${t.index}-${t.item}-${t.quality}`}
                disabled={!bad}
                onPress={() => onDiscard(t.index)}
                style={{ marginLeft: i === 0 ? 0 : -10 }}
              >
                <Fish width={40} color={color} filling={fillingColor(t.item)} burnt={t.quality === 'burnt'} />
                {t.quality === 'perfect' && <Text style={s.sparkle}>✨</Text>}
                {bad && <Text style={s.trash}>🗑</Text>}
              </Pressable>
            );
          })
        )}
        {items.length > MAX_SHOWN && <Text style={s.more}>+{items.length - MAX_SHOWN}</Text>}
      </View>
      {badCount > 0 && <Text style={s.rawHint}>덜 익거나 탄 붕어빵 {badCount}개 · 탭하면 버려요 (손님에게 가면 돈을 물어줘요)</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, paddingTop: 6, gap: 6 },
  hud: { flexDirection: 'row', gap: 6, paddingHorizontal: 10, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  pillText: { color: '#fff', fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] },
  pillSmall: { color: '#cbbfe0', fontSize: 12, fontWeight: '700' },
  timeTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  timeFill: { height: 6, backgroundColor: C.gold },
  pauseBtn: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  pauseText: { fontWeight: '900', color: '#fff' },
  notice: { color: '#ff9fb2', fontWeight: '800', fontSize: 13, textAlign: 'center' },

  combo: { position: 'absolute', top: 6, left: 8, backgroundColor: '#f2a531', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, alignItems: 'center', borderWidth: 2, borderColor: '#fff3cf' },
  comboBig: { color: '#fff', fontWeight: '900', fontSize: 16, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 2 },
  comboSmall: { color: '#fff7df', fontWeight: '800', fontSize: 10 },
  closedTag: { position: 'absolute', bottom: 22, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  closedText: { color: '#ffd66b', fontWeight: '800', fontSize: 12 },

  counter: { marginTop: -6 },
  counterTop: { height: 10, backgroundColor: C.wood, borderTopWidth: 2, borderTopColor: '#c98a55' },
  trayRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', minHeight: 50, backgroundColor: C.woodDark, paddingHorizontal: 10, paddingVertical: 4 },
  trayEmpty: { color: '#e9c9a6', fontSize: 12 },
  sparkle: { position: 'absolute', top: -6, right: 0, fontSize: 12 },
  more: { color: '#fff', fontWeight: '900', marginLeft: 6 },
  trash: { position: 'absolute', top: -6, right: -2, fontSize: 12 },
  rawHint: { backgroundColor: C.woodDark, color: '#ffcf9e', fontSize: 11, fontWeight: '700', paddingHorizontal: 10, paddingBottom: 4 },

  grill: { flex: 1, backgroundColor: '#2c2c30', paddingHorizontal: 10, paddingVertical: 10, borderTopWidth: 4, borderTopColor: '#555' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },

  picker: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', paddingHorizontal: 10, paddingBottom: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.panel, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  chipOn: { backgroundColor: C.accent },
  chipText: { fontWeight: '800', color: C.ink },

  toast: { position: 'absolute', top: '40%', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  toastText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
