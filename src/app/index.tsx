import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { discard, serve, startDay, tapSlot, tick, type DayConfig, type DayState } from '../engine/day.ts';
import {
  buy,
  currentRef,
  currentShop,
  dayConfig,
  sameStage,
  satisfiedOf,
  seasonalNow,
  settle,
  stageAt,
  todayOf,
  type DayReport,
  type StageRef,
} from '../game/rules.ts';
import { newSave, type SaveData } from '../game/saveData.ts';
import { fillingName } from '../game/text.ts';
import { loadSave, writeSave } from '../state/storage.ts';
import { useLoop } from '../state/useLoop.ts';
import type { ServedInfo } from '../ui/CustomerLane.tsx';
import { DayView } from '../ui/DayView.tsx';
import { RegularsView, ResultView, ShopView, StageMapView, TitleView } from '../ui/MenuViews.tsx';
import { Button } from '../ui/parts.tsx';
import { C } from '../ui/theme.ts';

type Phase = 'loading' | 'title' | 'day' | 'result' | 'shop' | 'map' | 'book';

export default function Game() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [save, setSave] = useState<SaveData | null>(null);
  const [day, setDay] = useState<DayState | null>(null);
  const [cfg, setCfg] = useState<DayConfig | null>(null);
  const [selected, setSelected] = useState('red_bean');
  const [report, setReport] = useState<DayReport | null>(null);
  const [paused, setPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const served = useRef(new Map<number, ServedInfo>());
  const [ref, setRef] = useState<StageRef | null>(null); // 오늘 플레이하는 스테이지 (다시하기면 지나간 스테이지)
  const [backTo, setBackTo] = useState<Phase>('title'); // 지도·수첩·상점에서 돌아갈 화면
  const openFrom = (to: Phase) => {
    setBackTo(phase === 'result' ? 'result' : 'title');
    setPhase(to);
  };

  useEffect(() => {
    loadSave().then((s) => {
      setSave(s);
      setPhase('title');
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1300);
  }, []);

  const foreground = useLoop(phase === 'day' && !paused && !!cfg, (dt) => {
    setDay((d) => (d && cfg ? tick(d, dt, cfg) : d));
  });

  // 앱이 백그라운드로 가면 일시정지 화면을 띄워 둔다
  useEffect(() => {
    if (!foreground && phase === 'day') setPaused(true);
  }, [foreground, phase]);

  // 영업 중 목표를 채우는 순간 한 번 알려준다 (영업은 마감까지 계속)
  const satisfied = day ? satisfiedOf(day.log) : 0;
  const playing = save ? stageAt(ref ?? currentRef(save)) : null;
  const goal = playing?.goal ?? 0;
  useEffect(() => {
    if (phase === 'day' && goal > 0 && satisfied === goal) showToast('🎉 스테이지 목표 달성! 마감까지 더 벌어 봐요');
  }, [satisfied, goal, phase, showToast]);

  // 마감 후 손님이 모두 떠나면 정산
  useEffect(() => {
    if (phase !== 'day' || !day?.over || !save) return;
    const result = settle(save, day.log, ref ?? currentRef(save));
    setSave(result.save);
    setReport(result.report);
    writeSave(result.save);
    setPhase('result');
  }, [phase, day?.over]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (s: SaveData, r: StageRef = currentRef(s)) => {
    const c = dayConfig(s, r);
    setRef(r);
    served.current.clear();
    setCfg(c);
    setDay(startDay(c));
    if (!c.menu.some((m) => m.id === selected)) setSelected(c.menu[0].id);
    setPaused(false);
    setPhase('day');
  };

  const onNew = () => {
    const s = newSave(Date.now() & 0x7fffffff);
    setSave(s);
    writeSave(s);
    begin(s);
  };

  const onServe = (id: number) => {
    if (!day || !cfg) return;
    const r = serve(day, id, cfg);
    setDay(r.state);
    if (r.ok) {
      served.current.set(id, { earned: r.earned + r.tip, complaint: r.complaint }); // 퇴장 연출에 사용
      if (r.combo >= 2 && r.combo % 5 === 0) showToast(`🔥 ${r.combo}콤보! 대단해요`);
    }
    else if (r.missing.length) showToast(`${r.missing.map((m) => `${fillingName(m.item)} ${m.qty}개`).join(', ')} 부족해요`);
  };

  const onBuy = (id: string) => {
    if (!save) return;
    const next = buy(save, id);
    setSave(next);
    writeSave(next);
  };

  return (
    <SafeAreaView style={s.root}>
      {phase === 'loading' && <ActivityIndicator color={C.gold} style={{ flex: 1 }} />}

      {phase === 'title' && (
        <TitleView save={save} onContinue={() => save && begin(save)} onNew={onNew} onMap={() => openFrom('map')} onBook={() => openFrom('book')} />
      )}

      {phase === 'map' && save && <StageMapView save={save} onPlay={(r) => begin(save, r)} onBack={() => setPhase(backTo)} />}

      {phase === 'book' && save && <RegularsView save={save} onBack={() => setPhase(backTo)} />}

      {phase === 'day' && save && day && cfg && (
        <DayView
          date={todayOf(save)}
          money={save.money}
          rep={save.rep}
          stageLabel={`${playing!.label}${ref && !sameStage(ref, currentRef(save)) ? ' 다시' : ''}`}
          goal={goal}
          shopId={currentShop(save).id}
          served={served.current}
          day={day}
          cfg={cfg}
          seasonal={seasonalNow(todayOf(save))}
          selected={selected}
          toast={toast}
          onSelect={setSelected}
          onDiscard={(i) => setDay((d) => (d ? discard(d, i) : d))}
          onTapSlot={(i) => setDay((d) => (d ? tapSlot(d, i, selected, cfg) : d))}
          onServe={onServe}
          onPause={() => setPaused(true)}
        />
      )}

      {phase === 'result' && report && save && (
        <ResultView report={report} save={save} onShop={() => openFrom('shop')} onMap={() => openFrom('map')} onNext={() => begin(save)} />
      )}

      {phase === 'shop' && save && <ShopView save={save} onBuy={onBuy} onBack={() => setPhase(backTo)} />}

      {phase === 'day' && paused && (
        <View style={s.overlay}>
          <Text style={s.pausedTitle}>일시정지</Text>
          <Button label="계속하기" onPress={() => setPaused(false)} style={{ alignSelf: 'stretch' }} />
          <Button
            label="타이틀로 (오늘 영업은 저장 안 됨)"
            kind="plain"
            onPress={() => {
              setPaused(false);
              setPhase('title');
            }}
            style={{ alignSelf: 'stretch' }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,12,8,0.88)', justifyContent: 'center', padding: 32, gap: 12 },
  pausedTitle: { color: C.gold, fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 12 },
});
