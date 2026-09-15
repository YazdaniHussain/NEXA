import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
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

const HABITS_KEY = "nexa_habits_v1";
const COMPLETIONS_KEY = "nexa_habit_completions_v1";
const PLANNER_KEY = "nexa_planner_start_date_v1";
const MOOD_KEY = "nexa_mood_history_v1";
const GOALS_KEY = "nexa_goals_v1";
const JOURNAL_KEY = "nexa_journal_v2";
const VISION_KEY = "nexa_vision_reel_v1";

type Habit = {
  id: number | string;
  name?: string;
  emoji?: string;
  category?: string;
  startDay?: number;
  endDay?: number;
  startDate?: string;
  endDate?: string;
  frequency?: string;
  repeatEvery?: number;
  weekdays?: (number | string)[];
};

type CompletionHistory = Record<string, (number | string)[]>;
type MoodHistory = Record<string, number[]>;

type GoalLike = {
  id?: number | string;
  name?: string;
  title?: string;
  category?: string;
  progress?: number;
  percentage?: number;
  completed?: boolean;
  status?: string;
  milestones?: unknown[];
  tasks?: unknown[];
};

type JournalEntry = {
  date?: string;
  pages?: {
    text?: string;
    textHtml?: string;
    photos?: unknown[];
    stickers?: unknown[];
  }[];
};

type Analysis = {
  growthScore: number;
  consistency: number;
  consistencyPrevious: number;
  consistencyDelta: number;
  mood: number;
  moodPrevious: number;
  moodDelta: number;
  scheduledDays: number;
  completedDays: number;
  activeHabits: number;
  strongHabits: number;
  weakHabits: number;
  goalCount: number;
  goalAverage: number;
  journalDays: number;
  visionCount: number;
  bestHabit?: Habit;
  weakestHabit?: Habit;
  bestHabitScore: number;
  weakestHabitScore: number;
  trend: "improving" | "declining" | "steady" | "starting";
  headline: string;
  summary: string;
  strengths: string[];
  attention: string[];
  recommendations: string[];
  patterns: string[];
  dataDays: number;
  recentConsistency: number[];
  consistencyHistory: number[];
};

const clamp = (value: number, min = 0, max = 100) =>
  Math.max(min, Math.min(max, Math.round(value)));

function getDateKey(date = new Date()) {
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
  result.setHours(0, 0, 0, 0);
  return result;
}

function normalizeDate(value?: string) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : getDateKey(parsed);
}

function toNumber(value: unknown, fallback = 0) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function isSameOrBefore(a: string, b: string) {
  return a <= b;
}

function isHabitScheduled(
  habit: Habit,
  date: Date,
  plannerStartDate: Date | null,
) {
  const dateKey = getDateKey(date);
  const explicitStart = normalizeDate(habit.startDate);
  const explicitEnd = normalizeDate(habit.endDate);

  if (explicitStart && dateKey < explicitStart) return false;
  if (explicitEnd && dateKey > explicitEnd) return false;

  if (!plannerStartDate) {
    if (explicitStart && dateKey < explicitStart) return false;
  }

  const planner = plannerStartDate
    ? new Date(plannerStartDate)
    : explicitStart
      ? parseDateKey(explicitStart)
      : null;

  if (!planner) return false;
  planner.setHours(0, 0, 0, 0);

  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  const plannerDayNumber =
    Math.floor(
      (dateOnly.getTime() - planner.getTime()) / (24 * 60 * 60 * 1000),
    ) + 1;

  const startDay = toNumber(habit.startDay, 1);
  const endDay =
    habit.endDay == null ? Number.MAX_SAFE_INTEGER : toNumber(habit.endDay);

  if (plannerDayNumber < startDay || plannerDayNumber > endDay) return false;

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency.includes("weekly") ||
    frequency.includes("weekday") ||
    frequency.includes("selected")
  ) {
    const weekdays = safeArray<number | string>(habit.weekdays);
    if (weekdays.length === 0) return true;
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
    return weekdays.some((day) => {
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
    interval = Math.floor(habit.repeatEvery);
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
  } else {
    const everyMatch = frequency.match(/every\s*(\d+)\s*days?/);
    if (everyMatch) interval = Math.max(1, Number(everyMatch[1]));
  }

  if (interval > 1) {
    const habitDayDifference = plannerDayNumber - startDay;
    return habitDayDifference >= 0 && habitDayDifference % interval === 0;
  }

  return true;
}

function getEarliestDate(
  habits: Habit[],
  history: CompletionHistory,
  mood: MoodHistory,
  journal: Record<string, JournalEntry>,
  plannerStart: Date | null,
) {
  const candidates: string[] = [];

  if (plannerStart) candidates.push(getDateKey(plannerStart));

  Object.keys(history).forEach((key) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) candidates.push(key);
  });

  Object.keys(mood).forEach((key) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) candidates.push(key);
  });

  Object.keys(journal).forEach((key) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) candidates.push(key);
  });

  habits.forEach((habit) => {
    const explicit = normalizeDate(habit.startDate);
    if (explicit) candidates.push(explicit);
    if (plannerStart && habit.startDay) {
      candidates.push(getDateKey(addDays(plannerStart, habit.startDay - 1)));
    }
  });

  if (candidates.length === 0) return addDays(new Date(), -29);
  candidates.sort();
  return parseDateKey(candidates[0]);
}

function getMoodAverage(entries: number[]) {
  const valid = entries
    .map((value) => toNumber(value))
    .filter((value) => value >= 1 && value <= 5);
  if (valid.length === 0) return 0;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function getJournalText(entry?: JournalEntry) {
  if (!entry) return "";
  return safeArray<{
    text?: string;
    textHtml?: string;
  }>(entry.pages)
    .map((page) => String(page.text ?? page.textHtml ?? ""))
    .join(" ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getGoalProgress(goal: GoalLike) {
  if (typeof goal.progress === "number" || goal.progress != null) {
    return clamp(toNumber(goal.progress));
  }
  if (typeof goal.percentage === "number" || goal.percentage != null) {
    return clamp(toNumber(goal.percentage));
  }
  if (goal.completed === true) return 100;

  const status = String(goal.status ?? "").toLowerCase();
  if (status.includes("complete") || status === "done") return 100;

  const items = [...safeArray(goal.milestones), ...safeArray(goal.tasks)];
  if (items.length > 0) {
    const completed = items.filter((item) => {
      if (!item || typeof item !== "object") return false;
      const value = item as Record<string, unknown>;
      return (
        value.completed === true ||
        value.done === true ||
        String(value.status ?? "").toLowerCase() === "completed"
      );
    }).length;
    return clamp((completed / items.length) * 100);
  }

  return 0;
}

function calculateHabitScore(
  habit: Habit,
  dates: Date[],
  history: CompletionHistory,
  plannerStart: Date | null,
) {
  let scheduled = 0;
  let completed = 0;

  dates.forEach((date) => {
    if (!isHabitScheduled(habit, date, plannerStart)) return;
    scheduled += 1;
    const completedIds = history[getDateKey(date)] ?? [];
    if (completedIds.some((id) => String(id) === String(habit.id))) {
      completed += 1;
    }
  });

  return {
    scheduled,
    completed,
    score: scheduled ? Math.round((completed / scheduled) * 100) : 0,
  };
}

function calculateDailyConsistency(
  date: Date,
  habits: Habit[],
  history: CompletionHistory,
  plannerStart: Date | null,
) {
  const scheduled = habits.filter((habit) =>
    isHabitScheduled(habit, date, plannerStart),
  );
  if (scheduled.length === 0) return null;

  const completedIds = history[getDateKey(date)] ?? [];
  const completed = scheduled.filter((habit) =>
    completedIds.some((id) => String(id) === String(habit.id)),
  ).length;

  return Math.round((completed / scheduled.length) * 100);
}

function calculateAnalysis(
  habits: Habit[],
  history: CompletionHistory,
  moodHistory: MoodHistory,
  goals: GoalLike[],
  journal: Record<string, JournalEntry>,
  vision: unknown[],
  plannerStart: Date | null,
): Analysis {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const earliest = getEarliestDate(
    habits,
    history,
    moodHistory,
    journal,
    plannerStart,
  );

  const dataDates: Date[] = [];
  for (
    let date = new Date(earliest);
    isSameOrBefore(getDateKey(date), getDateKey(today));
    date = addDays(date, 1)
  ) {
    dataDates.push(date);
    if (dataDates.length > 3700) break;
  }

  const dailyConsistency = dataDates
    .map((date) =>
      calculateDailyConsistency(date, habits, history, plannerStart),
    )
    .filter((value): value is number => value !== null);

  const consistencyHistory = dataDates.map((date) => {
    const value = calculateDailyConsistency(
      date,
      habits,
      history,
      plannerStart,
    );
    return value ?? -1;
  });

  const recentConsistency = consistencyHistory.slice(-30);

  const validRecent = recentConsistency.filter((value) => value >= 0);
  const midpoint = Math.max(1, Math.floor(validRecent.length / 2));
  const firstHalf = validRecent.slice(0, midpoint);
  const secondHalf = validRecent.slice(midpoint);

  const average = (values: number[]) =>
    values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : 0;

  const consistency = average(validRecent);
  const consistencyPrevious = average(firstHalf);
  const consistencyDelta = Math.round(
    average(secondHalf) - consistencyPrevious,
  );

  const moodDates = Object.keys(moodHistory).sort();
  const moodValues = moodDates
    .map((date) => getMoodAverage(moodHistory[date] ?? []))
    .filter((value) => value > 0);

  const recentMood = moodValues.slice(-30);
  const moodMidpoint = Math.max(1, Math.floor(recentMood.length / 2));
  const mood = average(recentMood);
  const moodPrevious = average(recentMood.slice(0, moodMidpoint));
  const moodDelta = average(recentMood.slice(moodMidpoint)) - moodPrevious;

  const habitScores = habits.map((habit) => ({
    habit,
    ...calculateHabitScore(habit, dataDates, history, plannerStart),
  }));

  habitScores.sort((a, b) => b.score - a.score);

  const best = habitScores[0];
  const weakest = habitScores.length
    ? habitScores[habitScores.length - 1]
    : null;

  const scheduledDays = dailyConsistency.length;
  const completedDays = dailyConsistency.filter((value) => value >= 100).length;
  const strongHabits = habitScores.filter((item) => item.score >= 80).length;
  const weakHabits = habitScores.filter(
    (item) => item.scheduled > 0 && item.score < 60,
  ).length;

  const goalProgress = goals.map(getGoalProgress);
  const goalAverage = average(goalProgress);
  const journalDays = Object.keys(journal).filter(
    (key) => getJournalText(journal[key]).length > 0,
  ).length;

  const consistencyComponent = consistency;
  const moodComponent = mood ? mood * 20 : 50;
  const goalComponent = goals.length ? goalAverage : 50;
  const activityComponent = Math.min(
    100,
    (journalDays / Math.max(1, dataDates.length)) * 100,
  );

  const growthScore = clamp(
    consistencyComponent * 0.5 +
      moodComponent * 0.2 +
      goalComponent * 0.2 +
      activityComponent * 0.1,
  );

  let trend: Analysis["trend"] = "starting";
  if (validRecent.length >= 4) {
    if (consistencyDelta >= 7) trend = "improving";
    else if (consistencyDelta <= -7) trend = "declining";
    else trend = "steady";
  }

  const strengths: string[] = [];
  const attention: string[] = [];
  const recommendations: string[] = [];
  const patterns: string[] = [];

  if (consistency >= 80) {
    strengths.push("Your overall habit consistency is strong.");
  } else if (consistency >= 60) {
    strengths.push("You have a workable consistency foundation.");
  } else if (habits.length > 0) {
    attention.push("Habit consistency is the biggest opportunity right now.");
  }

  if (best && best.score >= 80) {
    strengths.push(
      `${best.habit.name ?? "One habit"} is one of your strongest repeatable behaviors.`,
    );
  }

  if (mood >= 4) {
    strengths.push("Your recent average mood is in a positive range.");
  } else if (mood > 0 && mood < 3) {
    attention.push("Your recent mood average is lower than ideal.");
  }

  if (weakest && weakest.score < 60) {
    attention.push(
      `${weakest.habit.name ?? "A habit"} needs more consistency than your other habits.`,
    );
  }

  if (goals.length === 0) {
    recommendations.push(
      "Create a meaningful goal so NEXA can connect actions with direction.",
    );
  } else if (goalAverage < 50) {
    recommendations.push(
      "Give your most important goal one small concrete action.",
    );
  } else {
    recommendations.push(
      "Keep your strongest goal moving with a small next milestone.",
    );
  }

  if (consistency < 70 && habits.length > 0) {
    recommendations.push(
      "Reduce friction: protect one or two high-value habits first.",
    );
  }

  if (mood > 0 && mood < 3.5) {
    recommendations.push(
      "Pair your routine with something restorative instead of adding more pressure.",
    );
  }

  if (journalDays === 0) {
    recommendations.push(
      "Use your Journal occasionally; reflections give NEXA more context about your growth.",
    );
  } else if (journalDays >= 5) {
    strengths.push(
      "You are giving your journey enough reflection data for useful patterns.",
    );
  }

  if (vision.length > 0) {
    patterns.push(
      `${vision.length} vision image${vision.length === 1 ? "" : "s"} show that you are keeping your direction visible.`,
    );
  }

  if (validRecent.length >= 7) {
    const last7 = average(validRecent.slice(-7));
    const previous7 = average(validRecent.slice(-14, -7));
    if (last7 > previous7 + 5) {
      patterns.push(
        "Your latest 7-day consistency is above the previous 7 days.",
      );
    } else if (last7 < previous7 - 5) {
      patterns.push(
        "Your latest 7-day consistency has softened compared with the previous week.",
      );
    } else {
      patterns.push("Your recent consistency has been relatively stable.");
    }
  }

  if (moodValues.length >= 7) {
    const lastMood = average(moodValues.slice(-7));
    const previousMood = average(moodValues.slice(-14, -7));
    if (lastMood > previousMood + 0.3) {
      patterns.push("Your recent mood average is moving upward.");
    } else if (lastMood < previousMood - 0.3) {
      patterns.push("Your recent mood average is moving downward.");
    }
  }

  if (trend === "improving") {
    recommendations.unshift(
      "Protect the momentum: repeat what worked rather than adding complexity.",
    );
  } else if (trend === "declining") {
    recommendations.unshift(
      "Stabilize first: choose the smallest version of your important habits.",
    );
  }

  let headline = "Your growth pattern is taking shape.";
  if (trend === "improving") headline = "Your consistency is gaining momentum.";
  if (trend === "declining")
    headline = "Your pattern needs a little attention.";
  if (trend === "steady") headline = "Your growth pattern is holding steady.";
  if (habits.length === 0 && goals.length === 0) {
    headline = "Your NEXA intelligence is waiting for your data.";
  }

  const summary =
    habits.length === 0
      ? "Add habits and goals and NEXA will begin turning your actions into useful growth patterns."
      : `Across ${dataDates.length} day${dataDates.length === 1 ? "" : "s"} of available history, NEXA sees ${Math.round(
          consistency,
        )}% average scheduled-habit consistency${mood ? ` and a ${mood.toFixed(1)}/5 mood average` : ""}.`;

  return {
    growthScore,
    consistency: Math.round(consistency),
    consistencyPrevious: Math.round(consistencyPrevious),
    consistencyDelta,
    mood,
    moodPrevious,
    moodDelta,
    scheduledDays,
    completedDays,
    activeHabits: habits.length,
    strongHabits,
    weakHabits,
    goalCount: goals.length,
    goalAverage: Math.round(goalAverage),
    journalDays,
    visionCount: vision.length,
    bestHabit: best?.habit,
    weakestHabit: weakest?.habit,
    bestHabitScore: best?.score ?? 0,
    weakestHabitScore: weakest?.score ?? 0,
    trend,
    headline,
    summary,
    strengths,
    attention,
    recommendations: Array.from(new Set(recommendations)).slice(0, 4),
    patterns: Array.from(new Set(patterns)).slice(0, 4),
    dataDays: dataDates.length,
    recentConsistency,
    consistencyHistory,
  };
}

function buildLinePoints(values: number[], width: number, height: number) {
  const valid = values.map((value) => (value < 0 ? null : value));
  const points: string[] = [];

  valid.forEach((value, index) => {
    if (value == null) return;
    const x =
      valid.length === 1 ? width / 2 : (index / (valid.length - 1)) * width;
    const y = height - (value / 100) * (height - 16) - 8;
    points.push(`${x},${y}`);
  });

  return points.join(" ");
}

export default function NexaAIScreen() {
  const router = useRouter();
  const { colors } = useNexaTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAI = useCallback(async () => {
    try {
      setLoading(true);

      const [
        savedHabits,
        savedCompletions,
        savedPlanner,
        savedMood,
        savedGoals,
        savedJournal,
        savedVision,
      ] = await Promise.all([
        AsyncStorage.getItem(HABITS_KEY),
        AsyncStorage.getItem(COMPLETIONS_KEY),
        AsyncStorage.getItem(PLANNER_KEY),
        AsyncStorage.getItem(MOOD_KEY),
        AsyncStorage.getItem(GOALS_KEY),
        AsyncStorage.getItem(JOURNAL_KEY),
        AsyncStorage.getItem(VISION_KEY),
      ]);

      let habits: Habit[] = [];
      let history: CompletionHistory = {};
      let mood: MoodHistory = {};
      let goals: GoalLike[] = [];
      let journal: Record<string, JournalEntry> = {};
      let vision: unknown[] = [];

      try {
        const parsed = savedHabits ? JSON.parse(savedHabits) : [];
        habits = safeArray<Habit>(parsed);
      } catch {}

      try {
        const parsed = savedCompletions ? JSON.parse(savedCompletions) : {};
        history =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as CompletionHistory)
            : {};
      } catch {}

      try {
        const parsed = savedMood ? JSON.parse(savedMood) : {};
        mood =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as MoodHistory)
            : {};
      } catch {}

      try {
        const parsed = savedGoals ? JSON.parse(savedGoals) : [];
        goals = safeArray<GoalLike>(parsed);
      } catch {}

      try {
        const parsed = savedJournal ? JSON.parse(savedJournal) : {};
        journal =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, JournalEntry>)
            : {};
      } catch {}

      try {
        const parsed = savedVision ? JSON.parse(savedVision) : [];
        vision = safeArray(parsed);
      } catch {}

      const plannerStart =
        savedPlanner && /^\d{4}-\d{2}-\d{2}$/.test(savedPlanner)
          ? parseDateKey(savedPlanner)
          : null;

      setAnalysis(
        calculateAnalysis(
          habits,
          history,
          mood,
          goals,
          journal,
          vision,
          plannerStart,
        ),
      );
    } catch (error) {
      console.log("NEXA AI data analysis error:", error);
      setAnalysis(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAI();
    }, [loadAI]),
  );

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await loadAI();
  };

  if (loading || !analysis) {
    return (
      <View style={styles.loadingScreen}>
        <View style={styles.aiOrb}>
          <Text style={styles.aiOrbText}>✦</Text>
        </View>
        <Text style={styles.loadingTitle}>NEXA is reading your journey…</Text>
        <Text style={styles.loadingText}>
          Your existing local data is being turned into growth intelligence.
        </Text>
        <ActivityIndicator size="small" color={colors.accent} />
      </View>
    );
  }

  const chartWidth = Math.max(
    SCREEN_WIDTH - 72,
    320,
    analysis.consistencyHistory.length * 42,
  );
  const chartHeight = 150;
  const linePoints = buildLinePoints(
    analysis.consistencyHistory,
    chartWidth,
    chartHeight,
  );

  const trendIcon =
    analysis.trend === "improving"
      ? "↗"
      : analysis.trend === "declining"
        ? "↘"
        : analysis.trend === "steady"
          ? "→"
          : "✦";

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>‹</Text>
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>NEXA • INTELLIGENCE</Text>
            <Text style={styles.title}>NEXA AI</Text>
            <Text style={styles.subtitle}>
              Understand your patterns. Protect your momentum. Become your next
              self.
            </Text>
          </View>

          <Pressable
            style={styles.refreshButton}
            onPress={refresh}
            accessibilityLabel="Refresh NEXA AI"
          >
            <Text style={styles.refreshText}>{refreshing ? "…" : "↻"}</Text>
          </Pressable>
        </View>

        <View style={styles.aiHero}>
          <View style={styles.aiHeroTop}>
            <View style={styles.aiBadge}>
              <Text style={styles.aiBadgeText}>✦ NEXA INTELLIGENCE</Text>
            </View>
            <Text style={styles.localText}>LOCAL DATA</Text>
          </View>

          <Text style={styles.heroHeadline}>{analysis.headline}</Text>
          <Text style={styles.heroSummary}>{analysis.summary}</Text>

          <View style={styles.scoreRow}>
            <View>
              <Text style={styles.scoreLabel}>GROWTH SCORE</Text>
              <Text style={styles.scoreNumber}>{analysis.growthScore}</Text>
            </View>
            <View style={styles.scoreRing}>
              <Text style={styles.scoreRingNumber}>{analysis.growthScore}</Text>
              <Text style={styles.scoreRingLabel}>/100</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your direction</Text>
          <View style={styles.trendPill}>
            <Text style={styles.trendPillText}>
              {trendIcon}{" "}
              {analysis.trend.charAt(0).toUpperCase() + analysis.trend.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricEmoji}>📈</Text>
            <Text style={styles.metricNumber}>{analysis.consistency}%</Text>
            <Text style={styles.metricLabel}>Consistency</Text>
            <Text style={styles.metricDelta}>
              {analysis.consistencyDelta >= 0 ? "+" : ""}
              {analysis.consistencyDelta} pts
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricEmoji}>😊</Text>
            <Text style={styles.metricNumber}>
              {analysis.mood ? analysis.mood.toFixed(1) : "—"}
            </Text>
            <Text style={styles.metricLabel}>Mood / 5</Text>
            <Text style={styles.metricDelta}>
              {analysis.mood
                ? `${analysis.moodDelta >= 0 ? "+" : ""}${analysis.moodDelta.toFixed(1)}`
                : "No data"}
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricEmoji}>🎯</Text>
            <Text style={styles.metricNumber}>{analysis.goalAverage}%</Text>
            <Text style={styles.metricLabel}>Goal progress</Text>
            <Text style={styles.metricDelta}>
              {analysis.goalCount} goal{analysis.goalCount === 1 ? "" : "s"}
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricEmoji}>📔</Text>
            <Text style={styles.metricNumber}>{analysis.journalDays}</Text>
            <Text style={styles.metricLabel}>Journal days</Text>
            <Text style={styles.metricDelta}>
              {analysis.visionCount} vision image
              {analysis.visionCount === 1 ? "" : "s"}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Consistency intelligence</Text>
              <Text style={styles.cardSubtitle}>
                Daily scheduled-habit performance • recent history
              </Text>
            </View>
            <Text style={styles.cardAccent}>LIVE</Text>
          </View>

          {analysis.recentConsistency.some((value) => value >= 0) ? (
            <View style={styles.chartWrap}>
              <View style={styles.chartScale}>
                <Text style={styles.scaleText}>100</Text>
                <Text style={styles.scaleText}>50</Text>
                <Text style={styles.scaleText}>0</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={true}
                nestedScrollEnabled
                contentContainerStyle={styles.chartScrollContent}
              >
                <Svg width={chartWidth} height={chartHeight}>
                  <Polyline
                    points={linePoints}
                    fill="none"
                    stroke={colors.accent}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {analysis.consistencyHistory.map((value, index) => {
                    if (value < 0) return null;
                    const x =
                      analysis.consistencyHistory.length === 1
                        ? chartWidth / 2
                        : (index / (analysis.consistencyHistory.length - 1)) *
                          chartWidth;
                    const y =
                      chartHeight - (value / 100) * (chartHeight - 16) - 8;
                    return (
                      <Circle
                        key={`${index}-${value}`}
                        cx={x}
                        cy={y}
                        r="4"
                        fill={colors.surface}
                        stroke={colors.accent}
                        strokeWidth="2.5"
                      />
                    );
                  })}
                </Svg>
              </ScrollView>
            </View>
          ) : (
            <View style={styles.emptyChart}>
              <Text style={styles.emptyEmoji}>🌱</Text>
              <Text style={styles.emptyTitle}>
                Your graph starts with action.
              </Text>
              <Text style={styles.emptyText}>
                Add and complete scheduled habits and NEXA will build this
                pattern automatically.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>What is going well</Text>
              <Text style={styles.cardSubtitle}>
                Signals NEXA sees in your data
              </Text>
            </View>
            <Text style={styles.cardEmoji}>🌱</Text>
          </View>

          {analysis.strengths.length ? (
            analysis.strengths.map((item, index) => (
              <View key={`${item}-${index}`} style={styles.insightRow}>
                <View style={styles.insightIconGood}>
                  <Text>✓</Text>
                </View>
                <Text style={styles.insightRowText}>{item}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.mutedText}>
              Keep recording your real actions. NEXA will identify strengths
              from patterns rather than assumptions.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Where to pay attention</Text>
              <Text style={styles.cardSubtitle}>
                Opportunities, not judgments
              </Text>
            </View>
            <Text style={styles.cardEmoji}>🔎</Text>
          </View>

          {analysis.attention.length ? (
            analysis.attention.map((item, index) => (
              <View key={`${item}-${index}`} style={styles.insightRow}>
                <View style={styles.insightIconAttention}>
                  <Text>!</Text>
                </View>
                <Text style={styles.insightRowText}>{item}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.mutedText}>
              No major attention signal detected from the available data.
            </Text>
          )}
        </View>

        <View style={styles.recommendationCard}>
          <Text style={styles.recommendationEyebrow}>NEXA RECOMMENDS</Text>
          <Text style={styles.recommendationTitle}>
            Your next move should be simple.
          </Text>

          {analysis.recommendations.map((item, index) => (
            <View key={`${item}-${index}`} style={styles.recommendationRow}>
              <View style={styles.numberCircle}>
                <Text style={styles.numberText}>{index + 1}</Text>
              </View>
              <Text style={styles.recommendationText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Patterns detected</Text>
              <Text style={styles.cardSubtitle}>
                Cross-signal observations from your stored data
              </Text>
            </View>
            <Text style={styles.cardEmoji}>🧠</Text>
          </View>

          {analysis.patterns.length ? (
            analysis.patterns.map((item, index) => (
              <View key={`${item}-${index}`} style={styles.patternRow}>
                <Text style={styles.patternBullet}>✦</Text>
                <Text style={styles.patternText}>{item}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.mutedText}>
              More history will give NEXA more signals to compare.
            </Text>
          )}
        </View>

        <View style={styles.performanceCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Habit intelligence</Text>
              <Text style={styles.cardSubtitle}>
                Strong and weak signals across available history
              </Text>
            </View>
            <Text style={styles.cardEmoji}>🔥</Text>
          </View>

          <View style={styles.performanceStats}>
            <View>
              <Text style={styles.performanceNumber}>
                {analysis.strongHabits}
              </Text>
              <Text style={styles.performanceLabel}>Strong habits</Text>
            </View>
            <View>
              <Text style={styles.performanceNumber}>
                {analysis.weakHabits}
              </Text>
              <Text style={styles.performanceLabel}>Need attention</Text>
            </View>
            <View>
              <Text style={styles.performanceNumber}>
                {analysis.activeHabits}
              </Text>
              <Text style={styles.performanceLabel}>Active habits</Text>
            </View>
          </View>

          {analysis.bestHabit ? (
            <View style={styles.featuredHabit}>
              <Text style={styles.featuredHabitLabel}>STRONGEST SIGNAL</Text>
              <Text style={styles.featuredHabitName}>
                {analysis.bestHabit.emoji || "✓"}{" "}
                {analysis.bestHabit.name || "Habit"}
              </Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${analysis.bestHabitScore}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {analysis.bestHabitScore}% consistency
              </Text>
            </View>
          ) : null}

          {analysis.weakestHabit &&
          analysis.weakestHabit.id !== analysis.bestHabit?.id ? (
            <View style={styles.featuredHabit}>
              <Text style={styles.featuredHabitLabel}>ATTENTION SIGNAL</Text>
              <Text style={styles.featuredHabitName}>
                {analysis.weakestHabit.emoji || "•"}{" "}
                {analysis.weakestHabit.name || "Habit"}
              </Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${analysis.weakestHabitScore}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {analysis.weakestHabitScore}% consistency
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.dataNote}>
          <Text style={styles.dataNoteIcon}>🔒</Text>
          <View style={styles.dataNoteBody}>
            <Text style={styles.dataNoteTitle}>Your data stays yours.</Text>
            <Text style={styles.dataNoteText}>
              This NEXA AI screen analyzes the data already stored on this
              device. It does not require a cloud account or send your journal,
              mood, habits or goals to an external AI service.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          Your data. Your patterns. Your journey.
          {"\n"}
          NEXA • Become your next self.
        </Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: NexaColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingTop: 54,
      paddingHorizontal: 18,
      paddingBottom: 50,
    },
    loadingScreen: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 34,
    },
    aiOrb: {
      width: 82,
      height: 82,
      borderRadius: 41,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 22,
    },
    aiOrbText: {
      fontSize: 38,
      color: colors.accent,
      fontWeight: "900",
    },
    loadingTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      textAlign: "center",
      marginBottom: 8,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
      textAlign: "center",
      marginBottom: 20,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 22,
    },
    headerText: {
      flex: 1,
      paddingHorizontal: 12,
    },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      elevation: 2,
    },
    backText: {
      fontSize: 34,
      lineHeight: 36,
      color: colors.textSecondary,
      marginTop: -4,
    },
    refreshButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      elevation: 2,
    },
    refreshText: {
      fontSize: 26,
      color: colors.accent,
      fontWeight: "800",
    },
    eyebrow: {
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 1.5,
      color: colors.accent,
      marginBottom: 5,
    },
    title: {
      fontSize: 34,
      lineHeight: 39,
      fontWeight: "900",
      color: colors.text,
    },
    subtitle: {
      marginTop: 5,
      fontSize: 13,
      lineHeight: 19,
      color: colors.textSecondary,
    },
    aiHero: {
      borderRadius: 28,
      padding: 20,
      marginBottom: 25,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 3,
    },
    aiHeroTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 17,
    },
    aiBadge: {
      alignSelf: "flex-start",
      borderRadius: 14,
      paddingHorizontal: 11,
      paddingVertical: 7,
      backgroundColor: colors.accentSoft,
    },
    aiBadgeText: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 0.8,
    },
    localText: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.1,
    },
    heroHeadline: {
      color: colors.text,
      fontSize: 25,
      lineHeight: 31,
      fontWeight: "900",
    },
    heroSummary: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 9,
    },
    scoreRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 21,
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    scoreLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.1,
    },
    scoreNumber: {
      color: colors.text,
      fontSize: 43,
      lineHeight: 47,
      fontWeight: "900",
      marginTop: 2,
    },
    scoreRing: {
      width: 78,
      height: 78,
      borderRadius: 39,
      borderWidth: 6,
      borderColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    scoreRingNumber: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "900",
    },
    scoreRingLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: "800",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "900",
    },
    trendPill: {
      borderRadius: 15,
      paddingHorizontal: 11,
      paddingVertical: 7,
      backgroundColor: colors.accentSoft,
    },
    trendPillText: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: "900",
    },
    metricsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 18,
    },
    metricCard: {
      width: "48.2%",
      minHeight: 133,
      borderRadius: 20,
      padding: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    metricEmoji: {
      fontSize: 20,
      marginBottom: 7,
    },
    metricNumber: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "900",
    },
    metricLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 2,
      fontWeight: "700",
    },
    metricDelta: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: "800",
      marginTop: 8,
    },
    card: {
      borderRadius: 23,
      padding: 17,
      marginBottom: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 1,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 14,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "900",
    },
    cardSubtitle: {
      color: colors.textMuted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 3,
    },
    cardAccent: {
      color: colors.accent,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
    },
    cardEmoji: {
      fontSize: 20,
    },
    chartWrap: {
      minHeight: 166,
      flexDirection: "row",
      alignItems: "stretch",
      paddingTop: 2,
    },
    chartScale: {
      width: 28,
      justifyContent: "space-between",
      paddingVertical: 2,
    },
    chartScrollContent: {
      minWidth: 320,
    },
    scaleText: {
      color: colors.textMuted,
      fontSize: 8,
      fontWeight: "700",
    },
    emptyChart: {
      alignItems: "center",
      paddingVertical: 20,
      paddingHorizontal: 14,
    },
    emptyEmoji: {
      fontSize: 28,
      marginBottom: 7,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "900",
      textAlign: "center",
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center",
      marginTop: 5,
    },
    insightRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 10,
    },
    insightIconGood: {
      width: 27,
      height: 27,
      borderRadius: 10,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    insightIconAttention: {
      width: 27,
      height: 27,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    insightRowText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      lineHeight: 18,
    },
    mutedText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
    },
    recommendationCard: {
      borderRadius: 25,
      padding: 19,
      marginBottom: 15,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.border,
    },
    recommendationEyebrow: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    recommendationTitle: {
      color: colors.text,
      fontSize: 20,
      lineHeight: 25,
      fontWeight: "900",
      marginTop: 5,
      marginBottom: 15,
    },
    recommendationRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 11,
    },
    numberCircle: {
      width: 27,
      height: 27,
      borderRadius: 14,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    numberText: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: "900",
    },
    recommendationText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: "600",
    },
    patternRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 11,
    },
    patternBullet: {
      color: colors.accent,
      fontSize: 14,
      marginRight: 9,
      marginTop: 1,
    },
    patternText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      lineHeight: 18,
    },
    performanceCard: {
      borderRadius: 23,
      padding: 17,
      marginBottom: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    performanceStats: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 15,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    performanceNumber: {
      color: colors.text,
      fontSize: 24,
      fontWeight: "900",
    },
    performanceLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: "800",
      marginTop: 2,
    },
    featuredHabit: {
      marginTop: 9,
      padding: 13,
      borderRadius: 16,
      backgroundColor: colors.surfaceSecondary,
    },
    featuredHabitLabel: {
      color: colors.accent,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
    },
    featuredHabitName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
      marginTop: 5,
      marginBottom: 9,
    },
    progressTrack: {
      height: 7,
      borderRadius: 5,
      backgroundColor: colors.border,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: 5,
      backgroundColor: colors.accent,
    },
    progressText: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: "700",
      marginTop: 5,
    },
    dataNote: {
      flexDirection: "row",
      borderRadius: 21,
      padding: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 2,
    },
    dataNoteIcon: {
      fontSize: 22,
      marginRight: 11,
    },
    dataNoteBody: {
      flex: 1,
    },
    dataNoteTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
    },
    dataNoteText: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 4,
    },
    footer: {
      color: colors.textMuted,
      textAlign: "center",
      fontSize: 10,
      lineHeight: 16,
      marginTop: 24,
    },
  });
