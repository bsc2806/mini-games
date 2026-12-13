import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CHAPTERS, FILLINGS, MAX_HEARTS, MOLDS, POINTS_PER_HEART, REGULARS, UPGRADES, type UpgradeKind } from '../game/data.ts';
import {
  currentMold,
  currentShop,
  heartsOf,
  openedStages,
  progressOf,
  seasonalNow,
  seasonalSoon,
  stageOf,
  todayOf,
  upgradeName,
  upgradeStatus,
  upgradeTarget,
  type DayReport,
  type StageRef,
} from '../game/rules.ts';
import type { SaveData } from '../game/saveData.ts';
import { formatDate, formatMonthDay, seasonLabel, won } from '../game/text.ts';
import { Person } from './art/Person.tsx';
import { Button, Panel } from './parts.tsx';
import { C } from './theme.ts';

const starText = (n: number, max = 3) => '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));

// ── 타이틀 ───────────────────────────────────────────────

export function TitleView({
  save,
  onContinue,
  onNew,
  onMap,
  onBook,
}: {
  save: SaveData | null;
  onContinue: () => void;
  onNew: () => void;
  onMap: () => void;
  onBook: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <ScrollView contentContainerStyle={s.center}>
      <Text style={s.logo}>🐟</Text>
      <Text style={s.title}>붕어빵 노점</Text>
      <Text style={s.subtitle}>(가제)</Text>
      <View style={{ height: 28 }} />
      {save && (
        <Button
          label={`이어하기 · 스테이지 ${stageOf(save).label} · ${todayOf(save).month}/${todayOf(save).day}`}
          onPress={onContinue}
          style={{ alignSelf: 'stretch' }}
        />
      )}
      {save && (
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 10 }}>
          <Button label="🗺 스테이지 지도" kind="plain" onPress={onMap} style={{ flex: 1 }} />
          <Button label="📒 단골 수첩" kind="plain" onPress={onBook} style={{ flex: 1 }} />
        </View>
      )}
      <Button
        label={confirm ? '정말 처음부터? (저장 삭제)' : '새로 시작'}
        kind={save ? 'plain' : 'primary'}
        onPress={() => (save && !confirm ? setConfirm(true) : onNew())}
        style={{ alignSelf: 'stretch', marginTop: 10 }}
      />
      <Text style={s.help}>
        빈 틀 탭 → 반죽 · 익으면 탭 → 뒤집기 · 다시 탭 → 꺼내기{'\n'}손님 탭 → 건네기{'\n\n'}
        초록 구간에서 꺼내면 "완벽"! 완벽한 것만 연달아 건네면 콤보로 팁이 불어나요.{'\n'}
        덜 익거나 탄 건 판매대에서 탭해서 버려요 (손님에게 가면 돈을 물어줘요).{'\n\n'}
        하루 목표를 채우면 다음 스테이지! ★3개에 도전해 보세요.
      </Text>
    </ScrollView>
  );
}

// ── 정산 ─────────────────────────────────────────────────

export function ResultView({
  report,
  save,
  onShop,
  onMap,
  onNext,
}: {
  report: DayReport;
  save: SaveData;
  onShop: () => void;
  onMap: () => void;
  onNext: () => void;
}) {
  const tomorrow = todayOf(save);
  const soon = seasonalSoon(tomorrow);
  const now = seasonalNow(tomorrow);
  const rows: [string, string][] = [
    ['판매 수익', won(report.revenue)],
    ['팁 (완벽 + 콤보)', won(report.tips)],
    ['재료비', won(-report.ingredient)],
    ...(report.penalty > 0 ? [['불량품 보상', won(-report.penalty)] as [string, string]] : []),
    ['자릿세', won(-report.rent)],
  ];
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h1}>영업 끝!</Text>
      <Text style={s.h2}>{formatDate(report.date)}</Text>

      {/* 스테이지 결과 + 별 */}
      <Panel style={[s.stagePanel, { borderColor: report.cleared ? C.good : C.bad }]}>
        <Text style={s.stageBig}>
          {report.cleared ? `🎉 스테이지 ${report.stageLabel} 클리어!` : `😢 스테이지 ${report.stageLabel} 실패`}
          {report.replay ? ' (다시하기)' : ''}
        </Text>
        <Text style={s.starsBig}>{starText(report.stars)}</Text>
        <View style={{ gap: 2 }}>
          <Text style={[s.starRow, report.stars >= 1 && s.starOn]}>★ 만족한 손님 {report.satisfied}/{report.goal}명</Text>
          <Text style={[s.starRow, report.stars >= 2 && s.starOn]}>★ 놓친 손님·불평 0명 (놓침 {report.left} · 불평 {report.complaints})</Text>
          <Text style={[s.starRow, report.stars >= 3 && s.starOn]}>
            ★ 완벽 비율 70% 이상 ({report.sold ? Math.round((report.perfect / report.sold) * 100) : 0}%)
          </Text>
        </View>
        {report.bestStars > report.stars && <Text style={s.itemNote}>최고 기록 {starText(report.bestStars)}</Text>}
        {report.maxCombo >= 2 && <Text style={[s.stat, { fontWeight: '800' }]}>🔥 최고 콤보 {report.maxCombo}</Text>}
        <Text style={[s.stat, { color: C.sub }]}>
          {report.replay ? `진행 중인 스테이지: ${report.nextLabel}` : report.cleared ? `다음: 스테이지 ${report.nextLabel}` : '내일 같은 스테이지에 다시 도전해요'}
        </Text>
      </Panel>

      {report.chapterUp && (
        <Panel style={[s.stagePanel, { borderColor: C.gold, backgroundColor: '#fff3cf' }]}>
          <Text style={s.stageBig}>🏆 새로운 장: {report.chapterUp.title}</Text>
          {report.chapterUp.newFillings.length > 0 && (
            <Text style={[s.stat, { fontWeight: '800' }]}>🆕 새 메뉴 추가: {report.chapterUp.newFillings.join(', ')}</Text>
          )}
          <Text style={[s.stat, { color: C.sub }]}>손님이 더 많아지고 주문도 까다로워져요</Text>
        </Panel>
      )}

      {/* 단골 소식 */}
      {report.regularNews.length > 0 && (
        <Panel style={{ gap: 6 }}>
          <Text style={s.k}>오늘 온 단골</Text>
          {report.regularNews.map((n, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Text style={[s.stat, { fontWeight: '800' }]}>
                ⭐ {n.name} {'❤'.repeat(n.hearts)}
                <Text style={{ color: n.delta >= 0 ? C.good : C.bad, fontWeight: '700' }}> ({n.delta >= 0 ? '+' : ''}{n.delta})</Text>
              </Text>
              {n.text && (
                <View style={s.story}>
                  <Text style={s.storyText}>💌 {n.text}</Text>
                  {!!n.gift && <Text style={s.gift}>🎁 감사 선물 {won(n.gift)}</Text>}
                </View>
              )}
            </View>
          ))}
        </Panel>
      )}

      <Panel style={{ gap: 8 }}>
        {rows.map(([k, v]) => (
          <View key={k} style={s.row}>
            <Text style={s.k}>{k}</Text>
            <Text style={s.v}>{v}</Text>
          </View>
        ))}
        <View style={[s.row, s.total]}>
          <Text style={[s.k, { fontWeight: '800', color: C.ink }]}>오늘 순이익</Text>
          <Text style={[s.v, { fontSize: 20, color: report.net >= 0 ? C.good : C.bad }]}>{won(report.net)}</Text>
        </View>
        {report.gifts > 0 && (
          <View style={s.row}>
            <Text style={s.k}>단골 선물</Text>
            <Text style={[s.v, { color: C.good }]}>+{won(report.gifts)}</Text>
          </View>
        )}
      </Panel>
      <Panel style={{ gap: 6 }}>
        <Text style={s.stat}>
          🧾 손님 {report.served}명 · 붕어빵 {report.sold}개 (완벽 {report.perfect}개)
        </Text>
        {report.left > 0 && <Text style={s.stat}>😤 기다리다 떠난 손님 {report.left}명</Text>}
        {report.burnt > 0 && <Text style={s.stat}>🔥 태운 붕어빵 {report.burnt}개</Text>}
        {report.wasted > 0 && <Text style={s.stat}>🗑 직접 버린 붕어빵 {report.wasted}개</Text>}
        {report.complaints > 0 && <Text style={s.stat}>😠 불평한 손님 {report.complaints}명</Text>}
        <Text style={s.stat}>
          ⭐ 평판 {report.repBefore} → {report.repAfter}
        </Text>
        <Text style={s.stat}>💰 보유 금액 {won(save.money)}</Text>
      </Panel>
      <Panel style={{ gap: 4 }}>
        <Text style={s.k}>내일</Text>
        <Text style={s.stat}>
          {formatDate(tomorrow)} {seasonLabel(tomorrow)}
        </Text>
        {now.map((f) => (
          <Text key={f.id} style={[s.stat, { color: C.bad }]}>
            🎉 {f.season!.label}: {f.name} 판매 중 (~{formatMonthDay(f.season!.to)})
          </Text>
        ))}
        {soon.map(({ filling, inDays }) => (
          <Text key={filling.id} style={[s.stat, { color: C.accentDark }]}>
            📅 {inDays}일 뒤 {filling.season!.label} {filling.name} 시작
          </Text>
        ))}
      </Panel>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="🛍 업그레이드" kind="plain" onPress={onShop} style={{ flex: 1 }} />
        <Button label="🗺 지도" kind="plain" onPress={onMap} style={{ flex: 1 }} />
      </View>
      <Button label={`다음 날 영업 · 스테이지 ${stageOf(save).label}`} onPress={onNext} />
    </ScrollView>
  );
}

// ── 스테이지 지도 ────────────────────────────────────────

export function StageMapView({ save, onPlay, onBack }: { save: SaveData; onPlay: (ref: StageRef) => void; onBack: () => void }) {
  const chapters = openedStages(save);
  const current = stageOf(save);
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const locked = CHAPTERS.slice(chapters.length);
  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.row}>
        <Text style={s.h1}>스테이지 지도</Text>
        <Text style={[s.v, { color: C.gold, fontSize: 18 }]}>★ {totalStars}</Text>
      </View>
      <Text style={s.h2}>지나간 스테이지는 다시 해서 별을 채울 수 있어요. 다시 해도 날짜는 하루 지나고 번 돈은 그대로 들어와요.</Text>
      {chapters.map((stages, ci) => (
        <Panel key={ci} style={{ gap: 8 }}>
          <Text style={s.itemName}>
            {ci + 1}장 · {CHAPTERS[ci].title}
          </Text>
          <View style={s.stageGrid}>
            {stages.map((st) => {
              const isCurrent = st.chapter === current.chapter && st.stage === current.stage;
              const stars = save.stars[st.label] ?? 0;
              return (
                <Pressable
                  key={st.label}
                  onPress={() => onPlay({ chapter: st.chapter, stage: st.stage })}
                  style={({ pressed }) => [s.stageCell, isCurrent && s.stageCurrent, pressed && { opacity: 0.7 }]}
                >
                  <Text style={[s.stageLabel, isCurrent && { color: '#fff' }]}>{st.label}</Text>
                  <Text style={[s.stageStars, isCurrent && { color: '#fff' }]}>{isCurrent ? '도전 중' : starText(stars)}</Text>
                  <Text style={[s.stageGoal, isCurrent && { color: '#ffe9c7' }]}>목표 {st.goal}명</Text>
                </Pressable>
              );
            })}
          </View>
        </Panel>
      ))}
      {locked.map((ch, i) => (
        <Panel key={`l${i}`} style={{ opacity: 0.45 }}>
          <Text style={s.itemName}>
            🔒 {chapters.length + i + 1}장 · {ch.title}
          </Text>
        </Panel>
      ))}
      <Button label="돌아가기" kind="plain" onPress={onBack} />
    </ScrollView>
  );
}

// ── 단골 수첩 ────────────────────────────────────────────

export function RegularsView({ save, onBack }: { save: SaveData; onBack: () => void }) {
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h1}>📒 단골 수첩</Text>
      <Text style={s.h2}>단골에게 완벽한 붕어빵을 건네면 친해져요. 하트가 늘면 사연과 선물을 받아요.</Text>
      {REGULARS.map((r) => {
        const p = progressOf(save, r.id);
        const met = p.visits > 0;
        const hearts = heartsOf(p);
        const toNext = hearts >= MAX_HEARTS ? 0 : POINTS_PER_HEART - (p.points % POINTS_PER_HEART);
        return (
          <Panel key={r.id} style={[s.regular, !met && { opacity: 0.5 }]}>
            <View style={s.portrait}>{met ? <Person look={r.look} seed={7} mood="happy" width={56} /> : <Text style={s.unknown}>?</Text>}</View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.itemName}>{met ? r.name : '아직 만나지 않은 손님'}</Text>
              {met ? (
                <>
                  <Text style={s.hearts}>
                    {'❤'.repeat(hearts)}
                    <Text style={{ opacity: 0.25 }}>{'❤'.repeat(MAX_HEARTS - hearts)}</Text>
                    <Text style={s.itemNote}>
                      {'  '}방문 {p.visits}번{toNext ? ` · 다음 하트까지 ${toNext}` : ''}
                    </Text>
                  </Text>
                  {r.story.map((st, i) =>
                    i < p.storySeen ? (
                      <Text key={i} style={s.storyLine}>
                        💌 {st.text}
                      </Text>
                    ) : (
                      <Text key={i} style={[s.storyLine, { color: C.sub }]}>
                        🔒 하트 {st.hearts}개에 열리는 이야기
                      </Text>
                    ),
                  )}
                </>
              ) : (
                <Text style={s.itemNote}>{r.minChapter + 1}장부터 찾아와요</Text>
              )}
            </View>
          </Panel>
        );
      })}
      <Button label="돌아가기" kind="plain" onPress={onBack} />
    </ScrollView>
  );
}

// ── 상점 ─────────────────────────────────────────────────

const KIND_TITLE: Record<UpgradeKind, string> = { mold: '🍳 틀', shop: '🏪 가게' };

export function ShopView({ save, onBuy, onBack }: { save: SaveData; onBuy: (id: string) => void; onBack: () => void }) {
  const kinds: UpgradeKind[] = ['shop', 'mold'];
  const stage = stageOf(save);
  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.row}>
        <Text style={s.h1}>업그레이드</Text>
        <Text style={[s.v, { color: C.gold, fontSize: 18 }]}>💰 {won(save.money)}</Text>
      </View>
      <Text style={s.h2}>
        지금: {currentShop(save).emoji} {currentShop(save).name} · {currentMold(save).name} (
        {Math.min(currentMold(save).slots, currentShop(save).maxSlots)}칸)
      </Text>
      <Text style={s.h2}>
        📍 스테이지 {stage.label} ({stage.chapterData.title}) · 손님 최대 {stage.chapterData.maxCustomers}명 · 메뉴는 스테이지를 깨면 자동으로 늘어나요
      </Text>
      {kinds.map((kind) => (
        <View key={kind} style={{ gap: 8 }}>
          <Text style={s.section}>{KIND_TITLE[kind]}</Text>
          {UPGRADES.filter((u) => u.kind === kind).map((u) => {
            const status = upgradeStatus(save, u);
            const target = upgradeTarget(u);
            const capped = u.kind === 'mold' && status !== 'owned' && (MOLD_SLOTS[u.ref] ?? 0) > currentShop(save).maxSlots;
            return (
              <Panel key={u.id} style={[s.item, status === 'owned' && { opacity: 0.6 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.itemName}>{target.name}</Text>
                  {target.note && <Text style={s.itemNote}>{target.note}</Text>}
                  {status === 'locked' && (
                    <Text style={[s.itemNote, { color: C.bad }]}>
                      🔒 필요: {u.requires!.filter((r) => !save.owned.includes(r)).map(upgradeName).join(', ')}
                    </Text>
                  )}
                  {capped && <Text style={[s.itemNote, { color: C.accentDark }]}>지금 가게엔 일부 칸만 놓을 수 있어요</Text>}
                </View>
                {status === 'owned' ? (
                  <Text style={s.owned}>보유</Text>
                ) : (
                  <Pressable disabled={status !== 'ok'} onPress={() => onBuy(u.id)} style={[s.buy, status !== 'ok' && { opacity: 0.35 }]}>
                    <Text style={s.buyText}>{won(u.cost)}</Text>
                  </Pressable>
                )}
              </Panel>
            );
          })}
        </View>
      ))}
      <Text style={s.section}>🎉 기간 한정 메뉴 (해당 기간에 자동 판매)</Text>
      {FILLINGS.filter((f) => f.season).map((f) => (
        <Panel key={f.id} style={s.item}>
          <Text style={[s.itemName, { flex: 1 }]}>{f.name}</Text>
          <Text style={s.itemNote}>
            {f.season!.label} · {formatMonthDay(f.season!.from)}~{formatMonthDay(f.season!.to)}
          </Text>
        </Panel>
      ))}
      <Button label="돌아가기" kind="plain" onPress={onBack} />
    </ScrollView>
  );
}

const MOLD_SLOTS: Record<string, number> = Object.fromEntries(MOLDS.map((m) => [m.id, m.slots]));

const s = StyleSheet.create({
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { fontSize: 72 },
  title: { fontSize: 34, fontWeight: '900', color: C.gold },
  subtitle: { fontSize: 14, color: '#c8b39d' },
  help: { color: '#c8b39d', marginTop: 24, lineHeight: 21, textAlign: 'center', fontSize: 13 },
  page: { padding: 16, gap: 12, paddingBottom: 40 },
  h1: { fontSize: 26, fontWeight: '900', color: C.gold, flex: 1 },
  h2: { fontSize: 14, color: '#e8d6bf' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, marginTop: 4 },
  k: { color: C.sub, fontSize: 14 },
  v: { color: C.ink, fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] },
  stat: { color: C.ink, fontSize: 14 },
  stagePanel: { gap: 6, borderWidth: 3, alignItems: 'center' },
  stageBig: { fontSize: 20, fontWeight: '900', color: C.ink, textAlign: 'center' },
  starsBig: { fontSize: 34, color: C.gold, letterSpacing: 4, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 2 },
  starRow: { fontSize: 13, color: '#bbb' },
  starOn: { color: C.ink, fontWeight: '700' },
  story: { backgroundColor: '#fff3cf', borderRadius: 10, padding: 8, gap: 2 },
  storyText: { color: C.ink, fontSize: 13, lineHeight: 19 },
  gift: { color: C.good, fontWeight: '800', fontSize: 13 },
  stageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stageCell: { width: 92, backgroundColor: C.panelDim, borderRadius: 12, padding: 8, alignItems: 'center', gap: 2 },
  stageCurrent: { backgroundColor: C.accent },
  stageLabel: { fontWeight: '900', fontSize: 17, color: C.ink },
  stageStars: { color: C.gold, fontSize: 14, fontWeight: '900' },
  stageGoal: { color: C.sub, fontSize: 11 },
  regular: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  portrait: { width: 60, height: 72, borderRadius: 12, backgroundColor: C.panelDim, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  unknown: { fontSize: 30, color: C.sub, alignSelf: 'center', marginBottom: 18 },
  hearts: { color: '#e0475b', fontSize: 15 },
  storyLine: { fontSize: 13, color: C.ink, lineHeight: 19 },
  section: { color: C.gold, fontWeight: '800', fontSize: 16, marginTop: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemName: { fontWeight: '800', fontSize: 15, color: C.ink },
  itemNote: { fontSize: 12, color: C.sub },
  owned: { color: C.good, fontWeight: '800' },
  buy: { backgroundColor: C.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  buyText: { color: '#fff', fontWeight: '800' },
});
