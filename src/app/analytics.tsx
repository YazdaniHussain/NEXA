import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const HABITS_STORAGE_KEY = "nexa_habits_v1";
const COMPLETIONS_STORAGE_KEY = "nexa_habit_completions_v1";
const PLANNER_START_DATE_KEY = "nexa_planner_start_date_v1";
const MOOD_STORAGE_KEY = "nexa_mood_history_v1";
const GROWTH_AREAS_STORAGE_KEY = "nexa_growth_areas_v1";

type Period = "7D" | "30D" | "90D" | "All";

type Habit = {
  id: number;
  name: string;
  emoji: string;
  category?: string;
  startDay?: number;
  endDay?: number;
  startDate?: string;
  endDate?: string;
  frequency?: string;
  repeatEvery?: number;
  weekdays?: (number | string)[];
};

type CompletionHistory = Record<string, number[]>;
type MoodHistory = Record<string, number[]>;

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function normalizeDate(value?: string) {
  if (!value) return null;
  const trimmed = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getDateKey(parsed);
}

function getPoints(values: number[], graphWidth: number, graphHeight: number) {
  if (values.length === 0) return "";

  return values
    .map((value, index) => {
      const x =
        values.length === 1
          ? graphWidth / 2
          : (index / (values.length - 1)) * graphWidth;
      const y = graphHeight - (value / 100) * (graphHeight - 16) - 8;
      return `${x},${y}`;
    })
    .join(" ");
}

function calculateHabitScheduledOnDate(
  habit: Habit,
  date: Date,
  plannerStartDate: Date,
) {
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  const plannerStartOnly = new Date(plannerStartDate);
  plannerStartOnly.setHours(0, 0, 0, 0);

  const difference = Math.floor(
    (dateOnly.getTime() - plannerStartOnly.getTime()) / millisecondsPerDay,
  );
  const plannerDayNumber = difference + 1;

  const startDay =
    typeof habit.startDay === "number" && Number.isFinite(habit.startDay)
      ? habit.startDay
      : 1;
  const endDay =
    typeof habit.endDay === "number" && Number.isFinite(habit.endDay)
      ? habit.endDay
      : 999999;

  if (
    plannerDayNumber < 1 ||
    plannerDayNumber < startDay ||
    plannerDayNumber > endDay
  ) {
    return false;
  }

  const startDate = normalizeDate(habit.startDate);
  const endDate = normalizeDate(habit.endDate);
  const dateKey = getDateKey(dateOnly);

  if (startDate && dateKey < startDate) return false;
  if (endDate && dateKey > endDate) return false;

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency.includes("weekly") ||
    frequency.includes("weekday") ||
    frequency.includes("selected")
  ) {
    if (!habit.weekdays || habit.weekdays.length === 0) return true;

    const dayIndex = dateOnly.getDay();
    const names = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    return habit.weekdays.some((day) => {
      if (typeof day === "number") return day === dayIndex;
      const value = String(day).toLowerCase();
      return (
        value === names[dayIndex] ||
        value.slice(0, 3) === names[dayIndex].slice(0, 3)
      );
    });
  }

  let interval = 1;
  if (habit.repeatEvery && habit.repeatEvery > 0) {
    interval = habit.repeatEvery;
  } else if (
    frequency.includes("every2") ||
    frequency.includes("every 2") ||
    frequency.includes("2 days")
  ) {
    interval = 2;
  } else if (
    frequency.includes("every3") ||
    frequency.includes("every 3") ||
    frequency.includes("3 days")
  ) {
    interval = 3;
  }

  if (interval > 1) {
    const habitDayDifference = plannerDayNumber - startDay;
    return habitDayDifference >= 0 && habitDayDifference % interval === 0;
  }

  return true;
}

function getPeriodDates(
  period: Period,
  history: CompletionHistory,
  moodHistory: MoodHistory,
  habits: Habit[],
  plannerStartDate: Date,
) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (period === "All") {
    const candidates: Date[] = [new Date(plannerStartDate)];

    habits.forEach((habit) => {
      const startDate = normalizeDate(habit.startDate);
      if (startDate) candidates.push(parseDateKey(startDate));
    });

    Object.keys(history).forEach((key) => candidates.push(parseDateKey(key)));
    Object.keys(moodHistory).forEach((key) =>
      candidates.push(parseDateKey(key)),
    );

    const validCandidates = candidates.filter(
      (date) => date.getTime() <= today.getTime(),
    );

    const earliest =
      validCandidates.length > 0
        ? new Date(Math.min(...validCandidates.map((date) => date.getTime())))
        : today;

    const days =
      Math.floor(
        (today.getTime() - earliest.getTime()) / (24 * 60 * 60 * 1000),
      ) + 1;

    return Array.from({ length: Math.max(1, days) }, (_, index) =>
      addDays(earliest, index),
    );
  }

  const days = period === "7D" ? 7 : period === "30D" ? 30 : 90;

  return Array.from({ length: days }, (_, index) =>
    addDays(today, index - days + 1),
  );
}

function getHistoricalStartDate(
  history: CompletionHistory,
  moodHistory: MoodHistory,
  habits: Habit[],
  plannerStartDate: Date,
) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const candidates: Date[] = [new Date(plannerStartDate)];

  habits.forEach((habit) => {
    const startDate = normalizeDate(habit.startDate);
    if (startDate) candidates.push(parseDateKey(startDate));
  });

  Object.keys(history).forEach((key) => candidates.push(parseDateKey(key)));
  Object.keys(moodHistory).forEach((key) => candidates.push(parseDateKey(key)));

  const validCandidates = candidates.filter(
    (date) => date.getTime() <= today.getTime(),
  );

  return validCandidates.length > 0
    ? new Date(Math.min(...validCandidates.map((date) => date.getTime())))
    : today;
}

function calculateConsistency(
  dates: Date[],
  habits: Habit[],
  history: CompletionHistory,
  plannerStartDate: Date,
) {
  return dates.map((date) => {
    const scheduled = habits.filter((habit) =>
      calculateHabitScheduledOnDate(habit, date, plannerStartDate),
    );
    if (scheduled.length === 0) return 0;

    const completed = new Set(history[getDateKey(date)] || []);
    const completedCount = scheduled.filter((habit) =>
      completed.has(habit.id),
    ).length;

    return Math.round((completedCount / scheduled.length) * 100);
  });
}

function getMoodAverage(entries: number[]) {
  if (entries.length === 0) return 0;
  return entries.reduce((sum, score) => sum + score, 0) / entries.length;
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return Math.round(
    values.reduce((sum, value) => sum + value, 0) / values.length,
  );
}

function getBestStreak(
  habit: Habit,
  dates: Date[],
  history: CompletionHistory,
  plannerStartDate: Date,
) {
  let current = 0;
  let best = 0;

  for (const date of dates) {
    const scheduled = calculateHabitScheduledOnDate(
      habit,
      date,
      plannerStartDate,
    );

    if (!scheduled) continue;

    const completed = (history[getDateKey(date)] || []).includes(habit.id);
    if (completed) {
      current += 1;
      best = Math.max(best, current);
    } else {
      current = 0;
    }
  }

  return best;
}

export default function AnalyticsScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [period, setPeriod] = useState<Period>("7D");
  const [historicalScrollReady, setHistoricalScrollReady] = useState(false);
  const chartScrollRef = useRef<ScrollView>(null);
  const moodScrollRef = useRef<ScrollView>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [history, setHistory] = useState<CompletionHistory>({});
  const [moodHistory, setMoodHistory] = useState<MoodHistory>({});
  const [growthAreas, setGrowthAreas] = useState<string[]>([]);
  const [plannerStartDate, setPlannerStartDate] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);

      const [
        savedHabits,
        savedHistory,
        savedPlannerStart,
        savedMoodHistory,
        savedGrowthAreas,
      ] = await Promise.all([
        AsyncStorage.getItem(HABITS_STORAGE_KEY),
        AsyncStorage.getItem(COMPLETIONS_STORAGE_KEY),
        AsyncStorage.getItem(PLANNER_START_DATE_KEY),
        AsyncStorage.getItem(MOOD_STORAGE_KEY),
        AsyncStorage.getItem(GROWTH_AREAS_STORAGE_KEY),
      ]);

      const parsedHabits = savedHabits ? JSON.parse(savedHabits) : [];
      const parsedHistory = savedHistory ? JSON.parse(savedHistory) : {};
      const parsedMoodHistory = savedMoodHistory
        ? JSON.parse(savedMoodHistory)
        : {};
      const parsedGrowthAreas = savedGrowthAreas
        ? JSON.parse(savedGrowthAreas)
        : [];

      setHabits(Array.isArray(parsedHabits) ? parsedHabits : []);
      setHistory(
        parsedHistory && typeof parsedHistory === "object" ? parsedHistory : {},
      );
      setMoodHistory(
        parsedMoodHistory && typeof parsedMoodHistory === "object"
          ? parsedMoodHistory
          : {},
      );
      setGrowthAreas(
        Array.isArray(parsedGrowthAreas)
          ? parsedGrowthAreas
              .map((area: unknown) =>
                typeof area === "string"
                  ? area
                  : area && typeof area === "object" && "name" in area
                    ? String((area as { name?: unknown }).name ?? "")
                    : "",
              )
              .filter(Boolean)
          : [],
      );

      if (savedPlannerStart) {
        setPlannerStartDate(parseDateKey(savedPlannerStart));
      } else {
        setPlannerStartDate(new Date());
      }
    } catch (error) {
      console.log("Could not load analytics:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics]),
  );

  const periodDates = useMemo(
    () =>
      getPeriodDates(period, history, moodHistory, habits, plannerStartDate),
    [period, history, moodHistory, habits, plannerStartDate],
  );

  const historicalDates = useMemo(() => {
    const startDate = getHistoricalStartDate(
      history,
      moodHistory,
      habits,
      plannerStartDate,
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days =
      Math.floor(
        (today.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000),
      ) + 1;

    return Array.from({ length: Math.max(1, days) }, (_, index) =>
      addDays(startDate, index),
    );
  }, [history, moodHistory, habits, plannerStartDate]);

  const consistencyData = useMemo(
    () => calculateConsistency(periodDates, habits, history, plannerStartDate),
    [periodDates, habits, history, plannerStartDate],
  );

  const historicalConsistencyData = useMemo(
    () =>
      calculateConsistency(historicalDates, habits, history, plannerStartDate),
    [historicalDates, habits, history, plannerStartDate],
  );

  const graphWidth = Math.max(260, SCREEN_WIDTH - 72);
  const graphHeight = 170;
  const chartPointSpacing = period === "7D" ? 44 : 56;
  const selectedChartData = consistencyData;
  const selectedChartDates = periodDates;
  const chartContentWidth =
    period === "7D"
      ? graphWidth
      : Math.max(graphWidth, selectedChartDates.length * chartPointSpacing);

  const consistencyPoints = useMemo(() => {
    if (selectedChartData.length === 0) return "";

    return selectedChartData
      .map((value, index) => {
        if (value <= 0) return null;
        const x =
          selectedChartData.length === 1
            ? chartContentWidth / 2
            : (index / (selectedChartData.length - 1)) * chartContentWidth;
        const y = graphHeight - (value / 100) * (graphHeight - 16) - 8;
        return `${x},${y}`;
      })
      .filter(Boolean)
      .join(" ");
  }, [selectedChartData, chartContentWidth, graphHeight]);

  const score = average(consistencyData);
  const firstHalf = average(
    consistencyData.slice(
      0,
      Math.max(1, Math.floor(consistencyData.length / 2)),
    ),
  );
  const secondHalf = average(
    consistencyData.slice(Math.max(0, Math.floor(consistencyData.length / 2))),
  );
  const change = secondHalf - firstHalf;

  const trend =
    change > 5 ? "↗ Improving" : change < -5 ? "↘ Declining" : "→ Steady";

  const trendColor =
    change > 5 ? colors.success : change < -5 ? colors.danger : colors.accent;

  const bestDay = consistencyData.length ? Math.max(...consistencyData) : 0;

  const bestStreak = useMemo(() => {
    return habits.reduce(
      (best, habit) =>
        Math.max(
          best,
          getBestStreak(habit, periodDates, history, plannerStartDate),
        ),
      0,
    );
  }, [habits, periodDates, history, plannerStartDate]);

  const consistentDays = consistencyData.filter((value) => value >= 80).length;

  const habitPerformance = useMemo(() => {
    return habits.map((habit) => {
      let scheduled = 0;
      let completed = 0;

      periodDates.forEach((date) => {
        if (!calculateHabitScheduledOnDate(habit, date, plannerStartDate)) {
          return;
        }

        scheduled += 1;
        if ((history[getDateKey(date)] || []).includes(habit.id)) {
          completed += 1;
        }
      });

      const consistency =
        scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);

      return {
        ...habit,
        scheduled,
        completed,
        consistency,
        streak: getBestStreak(habit, periodDates, history, plannerStartDate),
      };
    });
  }, [habits, periodDates, history, plannerStartDate]);

  const strongHabits = habitPerformance.filter(
    (habit) => habit.consistency >= 80,
  ).length;

  const growthAreaPerformance = useMemo(() => {
    const names = Array.from(
      new Set([
        ...growthAreas,
        ...habits
          .map((habit) => habit.category?.trim())
          .filter((name): name is string => Boolean(name)),
      ]),
    );

    return names.map((name) => {
      const areaHabits = habits.filter(
        (habit) => habit.category?.trim() === name,
      );

      let scheduled = 0;
      let completed = 0;

      periodDates.forEach((date) => {
        const scheduledHabits = areaHabits.filter((habit) =>
          calculateHabitScheduledOnDate(habit, date, plannerStartDate),
        );

        scheduled += scheduledHabits.length;

        const completedIds = new Set(history[getDateKey(date)] || []);
        completed += scheduledHabits.filter((habit) =>
          completedIds.has(habit.id),
        ).length;
      });

      const consistency =
        scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);

      return { name, scheduled, completed, consistency };
    });
  }, [growthAreas, habits, periodDates, history, plannerStartDate]);

  const selectedMoodData = useMemo(
    () =>
      periodDates.map((date) =>
        getMoodAverage(moodHistory[getDateKey(date)] || []),
      ),
    [periodDates, moodHistory],
  );

  const moodChartData = useMemo(
    () =>
      historicalDates.map((date) =>
        getMoodAverage(moodHistory[getDateKey(date)] || []),
      ),
    [historicalDates, moodHistory],
  );

  const historicalMoodPoints = useMemo(() => {
    if (moodChartData.length === 0) return "";

    return moodChartData
      .map((value, index) => {
        if (value <= 0) return null;
        const x =
          moodChartData.length === 1
            ? chartContentWidth / 2
            : (index / (moodChartData.length - 1)) * chartContentWidth;
        const y = 140 - ((value - 1) / 4) * 124 - 8;
        return `${x},${y}`;
      })
      .filter(Boolean)
      .join(" ");
  }, [moodChartData, chartContentWidth]);

  const moodScore = useMemo(() => {
    const values = selectedMoodData.filter((value) => value > 0);
    if (values.length === 0) return 0;
    return (
      Math.round(
        (values.reduce((sum, value) => sum + value, 0) / values.length) * 10,
      ) / 10
    );
  }, [selectedMoodData]);

  const labels = useMemo(() => {
    const step =
      period === "7D" ? 1 : period === "30D" ? 3 : period === "90D" ? 7 : 7;

    return selectedChartDates.map((date, index) =>
      index % step === 0
        ? date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })
        : "",
    );
  }, [selectedChartDates, period]);

  const moodLabels = useMemo(() => {
    const step =
      period === "7D" ? 1 : period === "30D" ? 3 : period === "90D" ? 7 : 7;

    return historicalDates.map((date, index) =>
      index % step === 0
        ? date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })
        : "",
    );
  }, [historicalDates, period]);

  useEffect(() => {
    setHistoricalScrollReady(false);
  }, [period, historicalDates.length]);

  const handleChartContentSizeChange = useCallback(() => {
    if (historicalScrollReady) return;
    setHistoricalScrollReady(true);
    requestAnimationFrame(() => {
      chartScrollRef.current?.scrollToEnd({ animated: false });
      moodScrollRef.current?.scrollToEnd({ animated: false });
    });
  }, [historicalScrollReady]);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>NEXA • INSIGHTS</Text>
            <Text style={styles.title}>Analytics</Text>
            <Text style={styles.subtitle}>
              See how consistently you are becoming your next self.
            </Text>
          </View>

          <Pressable style={styles.closeButton} onPress={() => router.back()}>
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>

        <View style={styles.periodSwitch}>
          {(["7D", "30D", "90D", "All"] as Period[]).map((item) => (
            <Pressable
              key={item}
              style={[
                styles.periodButton,
                period === item && styles.periodButtonActive,
              ]}
              onPress={() => setPeriod(item)}
            >
              <Text
                style={[
                  styles.periodText,
                  period === item && styles.periodTextActive,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.scoreCard}>
          <View style={styles.scoreTextArea}>
            <Text style={styles.cardLabel}>CONSISTENCY SCORE</Text>
            <Text style={styles.scoreNumber}>{loading ? "—" : score}</Text>
            <Text style={styles.scoreDescription}>
              {habits.length === 0
                ? "Create habits and NEXA will start recording your pattern."
                : "Calculated from your scheduled and completed habits."}
            </Text>

            <View style={styles.trendBadge}>
              <Text style={[styles.trendBadgeText, { color: trendColor }]}>
                {trend}
              </Text>
            </View>
          </View>

          <View style={styles.progressRing}>
            <Svg width={104} height={104}>
              <Circle
                cx="52"
                cy="52"
                r="43"
                stroke={colors.border}
                strokeWidth="9"
                fill="none"
              />
              <Circle
                cx="52"
                cy="52"
                r="43"
                stroke={colors.accent}
                strokeWidth="9"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 43}`}
                strokeDashoffset={`${2 * Math.PI * 43 * (1 - score / 100)}`}
                rotation="-90"
                origin="52, 52"
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={styles.ringNumber}>
                {loading ? "—" : `${score}%`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>BEST DAY</Text>
            <Text style={styles.summaryValue}>{bestDay}%</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>80%+ DAYS</Text>
            <Text style={styles.summaryValue}>{consistentDays}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>BEST STREAK</Text>
            <Text style={styles.summaryValue}>{bestStreak}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionTitle}>Consistency trend</Text>
              <Text style={styles.sectionSubtitle}>
                {period === "7D"
                  ? "Daily consistency • last 7 days"
                  : period === "30D"
                    ? "Daily consistency • last 30 days"
                    : period === "90D"
                      ? "Daily consistency • last 90 days"
                      : "Daily consistency • complete history"}
              </Text>
            </View>
            <Text style={[styles.metricText, { color: trendColor }]}>
              {change >= 0
                ? `↑ ${Math.abs(change)}%`
                : `↓ ${Math.abs(change)}%`}
            </Text>
          </View>

          <View style={styles.chart}>
            <View style={styles.gridLines}>
              {[0, 1, 2, 3].map((line) => (
                <View key={line} style={styles.gridLine} />
              ))}
            </View>

            <ScrollView
              ref={chartScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ width: chartContentWidth }}
              onContentSizeChange={handleChartContentSizeChange}
            >
              <View style={{ width: chartContentWidth }}>
                <Svg
                  width={chartContentWidth}
                  height={graphHeight}
                  style={styles.chartSvg}
                >
                  <Polyline
                    points={consistencyPoints}
                    fill="none"
                    stroke={colors.accent}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {selectedChartData.map((value, index) => {
                    if (value <= 0) return null;

                    const x =
                      selectedChartData.length === 1
                        ? chartContentWidth / 2
                        : (index / (selectedChartData.length - 1)) *
                          chartContentWidth;
                    const y =
                      graphHeight - (value / 100) * (graphHeight - 16) - 8;

                    return (
                      <Circle
                        key={`${value}-${index}`}
                        cx={x}
                        cy={y}
                        r="5"
                        fill={colors.surface}
                        stroke={colors.accent}
                        strokeWidth="3"
                      />
                    );
                  })}
                </Svg>

                <View style={styles.chartLabels}>
                  {labels.map((label, index) => (
                    <Text
                      key={`${label}-${index}`}
                      style={[
                        styles.chartLabel,
                        { width: chartPointSpacing, textAlign: "center" },
                      ]}
                    >
                      {label}
                    </Text>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionTitle}>Habit performance</Text>
              <Text style={styles.sectionSubtitle}>
                Real consistency from your scheduled days
              </Text>
            </View>
          </View>

          {habitPerformance.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🌱</Text>
              <Text style={styles.emptyTitle}>
                Your analytics start with you.
              </Text>
              <Text style={styles.emptyText}>
                Add a habit in Habit Planner and complete it on its scheduled
                days. NEXA will build this section automatically.
              </Text>
            </View>
          ) : (
            habitPerformance.map((habit, index) => (
              <View
                key={habit.id}
                style={[
                  styles.habitRow,
                  index === habitPerformance.length - 1 && styles.lastHabitRow,
                ]}
              >
                <View style={styles.habitIcon}>
                  <Text style={styles.habitEmoji}>{habit.emoji || "✓"}</Text>
                </View>

                <View style={styles.habitInfo}>
                  <Text style={styles.habitName}>{habit.name}</Text>
                  <Text style={styles.habitCategory}>
                    {habit.category || "Personal"} • {habit.completed}/
                    {habit.scheduled} completed
                  </Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${habit.consistency}%` },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.habitStats}>
                  <Text style={styles.habitPercentage}>
                    {habit.consistency}%
                  </Text>
                  <Text style={styles.habitStreak}>🔥 {habit.streak}</Text>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionTitle}>Growth Area progress</Text>
              <Text style={styles.sectionSubtitle}>
                See how consistently you are showing up in each area
              </Text>
            </View>
          </View>

          {growthAreaPerformance.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🧭</Text>
              <Text style={styles.emptyTitle}>
                Your growth areas will appear here.
              </Text>
              <Text style={styles.emptyText}>
                Assign a Growth Area to your habits in Habit Planner and NEXA
                will track each area automatically.
              </Text>
            </View>
          ) : (
            growthAreaPerformance.map((area, index) => (
              <View
                key={area.name}
                style={[
                  styles.growthAreaRow,
                  index === growthAreaPerformance.length - 1 &&
                    styles.lastGrowthAreaRow,
                ]}
              >
                <View style={styles.growthAreaIcon}>
                  <Text style={styles.growthAreaEmoji}>
                    {{
                      Academics: "🎓",
                      "Career & Skills": "💼",
                      Knowledge: "🧠",
                      "Health & Fitness": "💪",
                      Creativity: "🎨",
                      Reading: "📚",
                      Finance: "💰",
                      "Social & Life": "👥",
                      "Mind & Well-being": "🧘",
                      "Personal Goals": "🎯",
                    }[area.name] || "🌱"}
                  </Text>
                </View>

                <View style={styles.growthAreaInfo}>
                  <View style={styles.growthAreaTitleRow}>
                    <Text style={styles.growthAreaName}>{area.name}</Text>
                    <Text style={styles.growthAreaPercentage}>
                      {area.consistency}%
                    </Text>
                  </View>

                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${area.consistency}%` },
                      ]}
                    />
                  </View>

                  <Text style={styles.growthAreaMeta}>
                    {area.completed}/{area.scheduled} scheduled completions
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionTitle}>Mood trend</Text>
              <Text style={styles.sectionSubtitle}>
                {period === "7D"
                  ? "Daily average mood • last 7 days"
                  : period === "30D"
                    ? "Daily average mood • last 30 days"
                    : period === "90D"
                      ? "Daily average mood • last 90 days"
                      : "Daily average mood • complete history"}
              </Text>
            </View>
            <Text style={styles.moodValue}>
              {moodScore ? `${moodScore}/5` : "—"}
            </Text>
          </View>

          <View style={styles.moodChart}>
            <View style={styles.moodGridLines}>
              {[5, 4, 3, 2, 1].map((score) => (
                <View key={score} style={styles.moodGridLine} />
              ))}
            </View>

            <ScrollView
              ref={moodScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ width: chartContentWidth }}
              onContentSizeChange={handleChartContentSizeChange}
            >
              <View style={{ width: chartContentWidth }}>
                <Svg width={chartContentWidth} height={140}>
                  {historicalMoodPoints ? (
                    <Polyline
                      points={historicalMoodPoints}
                      fill="none"
                      stroke={colors.accent}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}

                  {moodChartData.map((value, index) => {
                    if (value <= 0) return null;
                    const x =
                      moodChartData.length === 1
                        ? chartContentWidth / 2
                        : (index / (moodChartData.length - 1)) *
                          chartContentWidth;
                    const y = 140 - ((value - 1) / 4) * 124 - 8;

                    return (
                      <Circle
                        key={`${value}-${index}`}
                        cx={x}
                        cy={y}
                        r="5"
                        fill={colors.surface}
                        stroke={colors.accent}
                        strokeWidth="3"
                      />
                    );
                  })}
                </Svg>

                <View style={styles.moodLabels}>
                  {moodLabels.map((label, index) => (
                    <Text
                      key={`${label}-${index}`}
                      style={[
                        styles.chartLabel,
                        { width: chartPointSpacing, textAlign: "center" },
                      ]}
                    >
                      {label}
                    </Text>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>

          {!moodScore && (
            <Text style={styles.moodEmptyText}>
              Record moods in the Mood page and NEXA will build this trend
              automatically.
            </Text>
          )}
        </View>

        <View style={styles.streakGrid}>
          <View style={styles.smallCard}>
            <Text style={styles.smallCardEmoji}>🔥</Text>
            <Text style={styles.smallCardNumber}>{bestStreak}</Text>
            <Text style={styles.smallCardLabel}>Best streak</Text>
          </View>

          <View style={styles.smallCard}>
            <Text style={styles.smallCardEmoji}>📅</Text>
            <Text style={styles.smallCardNumber}>{consistentDays}</Text>
            <Text style={styles.smallCardLabel}>80%+ days</Text>
          </View>

          <View style={styles.smallCard}>
            <Text style={styles.smallCardEmoji}>✨</Text>
            <Text style={styles.smallCardNumber}>{strongHabits}</Text>
            <Text style={styles.smallCardLabel}>Strong habits</Text>
          </View>
        </View>

        <View style={styles.insightCard}>
          <Text style={styles.insightLabel}>NEXA INSIGHT</Text>
          <Text style={styles.insightTitle}>
            {habits.length === 0
              ? "Your pattern is waiting to be created."
              : trend === "↗ Improving"
                ? "Your consistency is gaining momentum."
                : trend === "↘ Declining"
                  ? "Your pattern needs a little attention."
                  : "Your consistency is holding steady."}
          </Text>
          <Text style={styles.insightText}>
            {habits.length === 0
              ? "You decide what matters. Add your first habit and NEXA will start turning your actions into useful patterns."
              : "Keep showing up on your scheduled days. NEXA measures the pattern of your actions, not the hours you spend."}
          </Text>
        </View>

        <Text style={styles.footer}>
          Your data. Your patterns. Your journey.
        </Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: NexaColors, isDark: boolean) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingTop: 58, paddingHorizontal: 18, paddingBottom: 50 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 22,
    },
    eyebrow: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1.5,
      color: colors.accent,
      marginBottom: 6,
    },
    title: { fontSize: 34, fontWeight: "900", color: colors.text },
    subtitle: {
      marginTop: 6,
      maxWidth: 310,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    closeButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      elevation: 2,
    },
    closeText: { fontSize: 28, lineHeight: 30, color: colors.textSecondary },
    periodSwitch: {
      flexDirection: "row",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      padding: 4,
      marginBottom: 16,
    },
    periodButton: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 11,
      alignItems: "center",
    },
    periodButtonActive: { backgroundColor: colors.surface, elevation: 2 },
    periodText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    periodTextActive: { color: colors.text },
    scoreCard: {
      minHeight: 185,
      borderRadius: 25,
      padding: 22,
      marginBottom: 12,
      backgroundColor: colors.surface,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      elevation: 3,
    },
    scoreTextArea: { flex: 1 },
    cardLabel: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.2,
      color: colors.textMuted,
    },
    scoreNumber: {
      marginTop: 5,
      fontSize: 48,
      lineHeight: 55,
      fontWeight: "900",
      color: colors.text,
    },
    scoreDescription: {
      maxWidth: 185,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    trendBadge: {
      alignSelf: "flex-start",
      marginTop: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: colors.accentSoft,
    },
    trendBadgeText: { fontSize: 12, fontWeight: "800" },
    progressRing: {
      width: 104,
      height: 104,
      alignItems: "center",
      justifyContent: "center",
    },
    ringCenter: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
    },
    ringNumber: { fontSize: 18, fontWeight: "900", color: colors.text },
    summaryRow: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      minHeight: 82,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
      elevation: 2,
    },
    summaryItem: { flex: 1, alignItems: "center" },
    summaryLabel: {
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.8,
      color: colors.textMuted,
    },
    summaryValue: {
      marginTop: 5,
      fontSize: 18,
      fontWeight: "900",
      color: colors.text,
    },
    summaryDivider: { width: 1, height: 34, backgroundColor: colors.border },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 18,
      marginBottom: 16,
      elevation: 2,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    sectionTitle: { fontSize: 18, fontWeight: "900", color: colors.text },
    sectionSubtitle: { marginTop: 3, fontSize: 12, color: colors.textMuted },
    metricText: { fontSize: 13, fontWeight: "900" },
    chart: { height: 215, overflow: "hidden" },
    gridLines: {
      position: "absolute",
      top: 8,
      left: 0,
      right: 0,
      height: 170,
      justifyContent: "space-between",
    },
    gridLine: { height: 1, backgroundColor: colors.border },
    chartSvg: { marginTop: 8 },
    chartLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 12,
    },
    chartLabel: { fontSize: 10, fontWeight: "700", color: colors.textMuted },
    habitRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 82,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    lastHabitRow: { borderBottomWidth: 0 },
    habitIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 11,
    },
    habitEmoji: { fontSize: 19 },
    habitInfo: { flex: 1, paddingRight: 8 },
    habitName: { fontSize: 14, fontWeight: "800", color: colors.text },
    habitCategory: { marginTop: 3, fontSize: 10, color: colors.textMuted },
    habitStats: { width: 55, alignItems: "flex-end" },
    habitPercentage: { fontSize: 14, fontWeight: "900", color: colors.accent },
    habitStreak: { marginTop: 3, fontSize: 10, color: colors.textSecondary },
    progressBar: {
      height: 6,
      marginTop: 8,
      borderRadius: 4,
      overflow: "hidden",
      backgroundColor: colors.surfaceSecondary,
    },
    progressFill: {
      height: "100%",
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    emptyState: {
      alignItems: "center",
      paddingVertical: 20,
      paddingHorizontal: 12,
    },
    emptyEmoji: { fontSize: 28, marginBottom: 8 },
    emptyTitle: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
      textAlign: "center",
    },
    emptyText: {
      marginTop: 6,
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: "center",
    },
    growthAreaRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 72,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    lastGrowthAreaRow: { borderBottomWidth: 0 },
    growthAreaIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 11,
    },
    growthAreaEmoji: { fontSize: 19 },
    growthAreaInfo: { flex: 1 },
    growthAreaTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    growthAreaName: {
      flex: 1,
      paddingRight: 8,
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },
    growthAreaPercentage: {
      fontSize: 14,
      fontWeight: "900",
      color: colors.accent,
    },
    growthAreaMeta: {
      marginTop: 4,
      fontSize: 10,
      color: colors.textMuted,
    },

    moodValue: {
      fontSize: 14,
      fontWeight: "900",
      color: colors.accent,
    },
    moodChart: {
      height: 170,
      position: "relative",
      marginTop: 4,
    },
    moodGridLines: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 8,
      height: 124,
      justifyContent: "space-between",
    },
    moodGridLine: {
      height: 1,
      backgroundColor: colors.border,
    },
    moodLabels: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    moodEmptyText: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
      marginTop: 2,
    },

    streakGrid: { flexDirection: "row", gap: 10, marginBottom: 16 },
    smallCard: {
      flex: 1,
      minHeight: 125,
      padding: 14,
      borderRadius: 20,
      backgroundColor: colors.surface,
      elevation: 2,
    },
    smallCardEmoji: { fontSize: 21, marginBottom: 7 },
    smallCardNumber: { fontSize: 25, fontWeight: "900", color: colors.text },
    smallCardLabel: {
      marginTop: 3,
      fontSize: 10,
      lineHeight: 14,
      color: colors.textMuted,
    },
    insightCard: {
      padding: 22,
      borderRadius: 24,
      marginBottom: 20,
      backgroundColor: isDark ? colors.surfaceSecondary : "#171722",
    },
    insightLabel: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.4,
      color: colors.accent,
    },
    insightTitle: {
      marginTop: 8,
      fontSize: 21,
      lineHeight: 27,
      fontWeight: "900",
      color: "#FFFFFF",
    },
    insightText: {
      marginTop: 9,
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    footer: {
      textAlign: "center",
      fontSize: 11,
      fontWeight: "700",
      color: colors.textMuted,
    },
  });
