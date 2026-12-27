import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import { SCORE_RANGE } from '@creditcompass/domain';
import type { CreditAccountDto, CreditScoreEntryDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  ErrorState,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchRadius, stitchShadows } from '../src/theme/stitch';
import { useStitchTheme } from '../src/theme/ThemeProvider';

interface SimulationAction {
  id: string;
  title: string;
  detail: string;
  points: number;
  icon: string;
}

const ACTIONS: SimulationAction[] = [
  {
    id: 'utilisation',
    title: 'Bring revolving utilisation under 30%',
    detail: 'Paying down card balances before your statement date lowers the ratio lenders see first.',
    points: 12,
    icon: 'donut_large',
  },
  {
    id: 'on-time',
    title: 'Keep a 3-month on-time payment streak',
    detail: 'A consistent payment record is the strongest habit for long-term credit health.',
    points: 8,
    icon: 'event_available',
  },
  {
    id: 'enquiries',
    title: 'Avoid new credit enquiries for 90 days',
    detail: 'Letting recent applications age gives newer enquiries less weight in scoring models.',
    points: 6,
    icon: 'hourglass_empty',
  },
  {
    id: 'age',
    title: 'Keep your oldest credit account open',
    detail: 'Account age rewards a longer, well-managed credit history — as long as it stays in good standing.',
    points: 4,
    icon: 'history',
  },
];

const ILLUSTRATIVE_SCORE = 742;
const ILLUSTRATIVE_UTILISATION = 24.5;
const SCORE_PRESETS = [450, 600, 700, 750, 820] as const;

function clampScore(value: number): number {
  return Math.max(SCORE_RANGE.min, Math.min(SCORE_RANGE.max, Math.round(value)));
}

function scoreFromTrackX(x: number, trackWidth: number): number {
  if (trackWidth <= 0) return ILLUSTRATIVE_SCORE;
  const ratio = Math.max(0, Math.min(1, x / trackWidth));
  const raw = SCORE_RANGE.min + ratio * (SCORE_RANGE.max - SCORE_RANGE.min);
  return clampScore(Math.round(raw / 5) * 5);
}

export default function ScoreSimulatorScreen() {
  const router = useRouter();
  const { colors } = useStitchTheme();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [scores, setScores] = useState<CreditScoreEntryDto[]>([]);
  const [accounts, setAccounts] = useState<CreditAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(['utilisation']));
  const [customStartScore, setCustomStartScore] = useState<number | null>(null);
  const trackWidthRef = useRef(280);
  const sliderResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          setCustomStartScore(scoreFromTrackX(evt.nativeEvent.locationX, trackWidthRef.current));
        },
        onPanResponderMove: (evt) => {
          setCustomStartScore(scoreFromTrackX(evt.nativeEvent.locationX, trackWidthRef.current));
        },
      }),
    [],
  );

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [scoreList, accountList] = await Promise.all([
        client.listCreditScores(),
        client.listCreditAccounts(false),
      ]);
      setScores(scoreList);
      setAccounts(accountList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load your tracked scores and accounts.'));
    } finally {
      setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  const baseline = useMemo(() => {
    const sorted = [...scores].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    );
    const latest = sorted[0];
    if (customStartScore !== null) {
      return {
        score: clampScore(customStartScore),
        utilisation: ILLUSTRATIVE_UTILISATION,
        sourceLabel: 'Custom slider baseline · illustrative',
        illustrative: true,
        hasLoggedScore: Boolean(latest),
      };
    }
    if (latest) {
      return {
        score: clampScore(latest.score),
        utilisation: ILLUSTRATIVE_UTILISATION,
        sourceLabel: latest.isOfficialBureauScore
          ? 'Tracked score entry'
          : latest.source === 'illustrative'
            ? 'Illustrative baseline'
            : latest.source === 'app_calculated'
              ? 'App estimate baseline'
              : 'Self-reported baseline',
        illustrative: latest.source === 'illustrative',
        hasLoggedScore: true,
      };
    }
    return {
      score: ILLUSTRATIVE_SCORE,
      utilisation: ILLUSTRATIVE_UTILISATION,
      sourceLabel: 'Illustrative sample baseline',
      illustrative: true,
      hasLoggedScore: false,
    };
  }, [scores, customStartScore]);

  const utilisation = useMemo(() => {
    const withLimits = accounts.filter(
      (account) =>
        account.accountStatus !== 'closed' &&
        account.creditLimitPaise !== null &&
        Number(account.creditLimitPaise) > 0,
    );
    if (withLimits.length === 0) {
      return { value: baseline.utilisation, tracked: false };
    }
    const totalLimit = withLimits.reduce((sum, account) => sum + Number(account.creditLimitPaise), 0);
    const totalOutstanding = withLimits.reduce(
      (sum, account) => sum + Number(account.outstandingBalancePaise),
      0,
    );
    if (totalLimit <= 0) return { value: baseline.utilisation, tracked: false };
    return { value: Math.round((totalOutstanding / totalLimit) * 1000) / 10, tracked: true };
  }, [accounts, baseline.utilisation]);

  const projected = useMemo(() => {
    const delta = ACTIONS.reduce((sum, action) => (selected.has(action.id) ? sum + action.points : sum), 0);
    // Diminishing headroom near the top of the 300–900 scale keeps the preview honest.
    const headroom = Math.max(0, SCORE_RANGE.max - baseline.score);
    const applied = delta === 0 ? 0 : Math.min(delta, Math.max(0, Math.ceil(headroom * 0.25)));
    const projectedScore = clampScore(baseline.score + applied);
    const projectedUtilisation = selected.has('utilisation')
      ? Math.min(utilisation.value, 29)
      : utilisation.value;
    return {
      delta: projectedScore - baseline.score,
      score: projectedScore,
      utilisation: projectedUtilisation,
    };
  }, [baseline.score, selected, utilisation.value]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const utilisationDeltaLabel =
    selected.has('utilisation') && utilisation.value > 29
      ? `down from ${utilisation.value.toFixed(1)}%`
      : utilisation.tracked
        ? 'based on your tracked accounts'
        : 'illustrative target range';

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header title="Score Simulator" subtitle="Illustrative what-if projection" />
      <View style={styles.body}>
        {loading ? (
          <LoadingState label="Loading your tracked scores and accounts…" rows={3} />
        ) : error ? (
          <ErrorState
            kind="generic"
            title="Unable to load your simulator"
            message={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : (
          <>
            <Card variant="primary" style={styles.heroCard}>
              <View style={styles.heroTop}>
                <StitchText variant="labelMd" color={colors.primary90}>
                  PROJECTED SCORE
                </StitchText>
                <Pill label="Illustrative only" tone="accent" />
              </View>
              <View style={styles.scoreRow}>
                <StitchText variant="displayLgMobile" color={colors.lightOnPrimary} tabular>
                  {projected.score}
                </StitchText>
                <StitchText variant="headlineSm" color={colors.primary90} tabular>
                  {projected.delta > 0 ? `+${projected.delta} pts` : 'No change yet'}
                </StitchText>
              </View>
              <StitchText variant="bodySm" color={colors.primary90}>
                Baseline {baseline.score} · {baseline.sourceLabel}. Select habits below to preview a
                direction, not a promised increase.
              </StitchText>
            </Card>

            <View style={styles.metricRow}>
              <Card style={styles.metricCard}>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Baseline score
                </StitchText>
                <StitchText variant="headlineMd" tabular>
                  {baseline.score}
                </StitchText>
                <Pill label={baseline.sourceLabel} tone="neutral" />
              </Card>
              <Card style={styles.metricCard}>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Projected utilisation
                </StitchText>
                <StitchText variant="headlineMd" tabular>
                  {projected.utilisation.toFixed(1)}%
                </StitchText>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  {utilisationDeltaLabel}
                </StitchText>
              </Card>
            </View>

            <Card style={styles.sliderCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitle}>
                  <StitchText variant="titleMd">Starting score (300–900)</StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Drag or pick a preset to explore how habits affect headroom.
                  </StitchText>
                </View>
                {customStartScore !== null && baseline.hasLoggedScore ? (
                  <Pressable
                    onPress={() => setCustomStartScore(null)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Reset to logged score"
                  >
                    <StitchText variant="labelSm" color={colors.tealText}>
                      Use logged
                    </StitchText>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.sliderValueRow}>
                <Pressable
                  onPress={() => setCustomStartScore(clampScore(baseline.score - 10))}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease starting score by 10"
                >
                  <StitchText variant="labelMd" color={colors.lightOnSurface}>−10</StitchText>
                </Pressable>
                <StitchText variant="headlineLg" color={colors.lightPrimaryDeep} tabular>
                  {baseline.score}
                </StitchText>
                <Pressable
                  onPress={() => setCustomStartScore(clampScore(baseline.score + 10))}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Increase starting score by 10"
                >
                  <StitchText variant="labelMd" color={colors.lightOnSurface}>+10</StitchText>
                </Pressable>
              </View>

              <View
                style={styles.sliderTrackWrap}
                onLayout={(e) => {
                  trackWidthRef.current = Math.max(1, e.nativeEvent.layout.width);
                }}
                {...sliderResponder.panHandlers}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="Starting credit score slider"
                accessibilityValue={{ min: SCORE_RANGE.min, max: SCORE_RANGE.max, now: baseline.score }}
              >
                <View style={styles.sliderTrack}>
                  <View
                    style={[
                      styles.sliderFill,
                      {
                        width: `${((baseline.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100}%`,
                      },
                    ]}
                  />
                </View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.sliderThumb,
                    {
                      left: `${((baseline.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100}%`,
                    },
                  ]}
                />
              </View>

              <View style={styles.sliderScaleRow}>
                <StitchText variant="labelSm" color={colors.lightOnSurfaceVariant} tabular>
                  {SCORE_RANGE.min}
                </StitchText>
                <StitchText variant="labelSm" color={colors.lightOnSurfaceVariant} tabular>
                  {SCORE_RANGE.max}
                </StitchText>
              </View>

              <View style={styles.presetRow}>
                {SCORE_PRESETS.map((preset) => {
                  const active = baseline.score === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setCustomStartScore(preset)}
                      style={[styles.presetPill, active && styles.presetPillActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Set starting score to ${preset}`}
                    >
                      <StitchText
                        variant="labelSm"
                        color={active ? '#FFFFFF' : colors.lightOnSurface}
                        tabular
                      >
                        {preset}
                      </StitchText>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitle}>
                <StitchText variant="headlineSm">Try a habit</StitchText>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Toggle the actions you could realistically take this month.
                </StitchText>
              </View>
              <Pressable
                onPress={() => setSelected(new Set())}
                accessibilityRole="button"
                accessibilityLabel="Reset selected actions"
                hitSlop={8}
              >
                <StitchText variant="labelMd" color={colors.tealText}>
                  Reset
                </StitchText>
              </Pressable>
            </View>

            {ACTIONS.map((action) => {
              const active = selected.has(action.id);
              return (
                <Pressable
                  key={action.id}
                  onPress={() => toggle(action.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`${action.title}, plus up to ${action.points} illustrative points`}
                  style={({ pressed }) => [
                    styles.actionCard,
                    active && styles.actionCardActive,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={[styles.actionIcon, active && styles.actionIconActive]}>
                    <StitchText variant="labelMd" color={active ? colors.lightOnPrimary : colors.tealText}>
                      {action.icon === 'donut_large'
                        ? '%'
                        : action.icon === 'event_available'
                          ? '✓'
                          : action.icon === 'hourglass_empty'
                            ? '⏳'
                            : '◷'}
                    </StitchText>
                  </View>
                  <View style={styles.actionCopy}>
                    <View style={styles.actionTitleRow}>
                      <StitchText variant="titleMd" style={styles.actionTitle}>
                        {action.title}
                      </StitchText>
                      <Pill label={`+${action.points} pts*`} tone={active ? 'success' : 'neutral'} />
                    </View>
                    <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                      {action.detail}
                    </StitchText>
                  </View>
                  <View style={[styles.checkbox, active && styles.checkboxOn]}>
                    {active ? (
                      <StitchText variant="labelSm" color={colors.lightOnPrimary}>
                        ✓
                      </StitchText>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}

            <InlineAlert
              tone="info"
              message={`*Illustrative points only, constrained by diminishing headroom on the ${SCORE_RANGE.min}–${SCORE_RANGE.max} scale. CreditCompass does not access official credit scores or guarantee any score change.`}
            />

            <Button
              label="Open Action Tracker"
              iconRight="arrow_forward"
              variant="secondary"
              onPress={() => router.push('/actions' as Href)}
            />
            <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant} align="center">
              This simulator is educational. Your actual score depends on the scoring model used by your
              lender or scoring model.
            </StitchText>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 16, paddingHorizontal: 18, gap: 12 },
  heroCard: { gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  metricRow: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, gap: 6 },
  sliderCard: { gap: 10 },
  sliderValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  stepBtn: {
    minWidth: 48,
    minHeight: 36,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurfaceStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  sliderTrackWrap: {
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.lightPrimaryContainer,
    overflow: 'hidden',
  },
  sliderFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.lightPrimaryDeep,
  },
  sliderThumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    marginLeft: -12,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: colors.lightPrimaryDeep,
  },
  sliderScaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -6,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurfaceStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetPillActive: {
    backgroundColor: colors.lightPrimaryDeep,
    borderColor: colors.lightPrimaryDeep,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  sectionTitle: { flex: 1, gap: 2 },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: stitchRadius.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
  },
  actionCardActive: { borderColor: colors.secondary, backgroundColor: colors.glassSurfaceStrong },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lightPrimaryContainer,
  },
  actionIconActive: { backgroundColor: colors.lightPrimary },
  actionCopy: { flex: 1, gap: 4, minWidth: 0 },
  actionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  actionTitle: { flexShrink: 1 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.lightOutline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.lightPrimary, borderColor: colors.lightPrimary },
}));
