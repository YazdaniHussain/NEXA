import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

type Mood = {
  id: number;
  emoji: string;
  name: string;
  score: number;
};

const MOODS: Mood[] = [
  { id: 1, emoji: "😍", name: "Very Happy", score: 5 },
  { id: 2, emoji: "😊", name: "Great", score: 4 },
  { id: 3, emoji: "😌", name: "Calm", score: 3 },
  { id: 4, emoji: "😐", name: "Okay", score: 2 },
  { id: 5, emoji: "😔", name: "Low", score: 1 },
];

const STORAGE_KEY = "nexa_mood_history_v1";

type MoodHistory = Record<string, number[]>;

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getAverage(entries: number[]) {
  if (entries.length === 0) return 0;

  return entries.reduce((sum, score) => sum + score, 0) / entries.length;
}

function getLastSevenDays() {
  const days: string[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    days.push(getDateKey(date));
  }

  return days;
}

function formatDay(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    weekday: "short",
  });
}

function formatFullDate(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getMoodLabel(score: number) {
  if (score >= 4.5) return "Very Happy";
  if (score >= 3.5) return "Great";
  if (score >= 2.5) return "Calm";
  if (score >= 1.5) return "Okay";
  return "Low";
}

export default function MoodScreen() {
  const { width } = useWindowDimensions();
  const { colors, isDark } = useNexaTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [history, setHistory] = useState<MoodHistory>({});
  const [loading, setLoading] = useState(true);

  const todayKey = getDateKey(new Date());
  const todayEntries = history[todayKey] ?? [];

  const todayAverage = getAverage(todayEntries);
  const roundedTodayAverage = Math.round(todayAverage * 10) / 10;

  const lastSevenDays = useMemo(() => getLastSevenDays(), [todayKey]);

  const graphWidth = Math.max(width - 48, 280);
  const graphHeight = 220;

  useEffect(() => {
    loadMoodHistory();
  }, []);

  async function loadMoodHistory() {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed: MoodHistory = JSON.parse(saved);
        setHistory(parsed);
      }
    } catch (error) {
      console.log("Could not load mood history:", error);
    } finally {
      setLoading(false);
    }
  }

  async function addMood(mood: Mood) {
    const currentEntries = history[todayKey] ?? [];

    const updatedEntries = [...currentEntries, mood.score];

    const updatedHistory = {
      ...history,
      [todayKey]: updatedEntries,
    };

    setHistory(updatedHistory);

    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
    } catch (error) {
      console.log("Could not save mood:", error);
    }
  }

  const graphPoints = lastSevenDays.map((dateKey, index) => {
    const entries = history[dateKey] ?? [];
    const average = getAverage(entries);

    const x = 38 + index * ((graphWidth - 70) / (lastSevenDays.length - 1));

    const y = 20 + ((5 - average) / 4) * (graphHeight - 55);

    return {
      dateKey,
      average,
      x,
      y,
      hasData: entries.length > 0,
    };
  });

  const recordedDays = Object.keys(history).filter(
    (date) => history[date]?.length > 0,
  );

  const overallAverage =
    recordedDays.length === 0
      ? 0
      : recordedDays.reduce((sum, date) => sum + getAverage(history[date]), 0) /
        recordedDays.length;

  const roundedOverallAverage = Math.round(overallAverage * 10) / 10;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading your mood history...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Mood</Text>

      <Text style={styles.subtitle}>Understand your emotional journey.</Text>

      {/* TODAY */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>How are you feeling?</Text>

        <Text style={styles.sectionSubtitle}>
          Add a mood whenever you feel something.
        </Text>

        <View style={styles.moodGrid}>
          {MOODS.map((mood) => (
            <Pressable
              key={mood.id}
              style={({ pressed }) => [
                styles.moodButton,
                pressed && styles.pressed,
              ]}
              onPress={() => addMood(mood)}
            >
              <Text style={styles.moodEmoji}>{mood.emoji}</Text>

              <Text style={styles.moodName}>{mood.name}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* DAILY AVERAGE */}
      <View style={styles.averageCard}>
        <Text style={styles.averageLabel}>TODAY'S AVERAGE</Text>

        {todayEntries.length > 0 ? (
          <>
            <Text style={styles.averageScore}>{roundedTodayAverage}/5</Text>

            <Text style={styles.averageMood}>{getMoodLabel(todayAverage)}</Text>

            <Text style={styles.entryCount}>
              {todayEntries.length} mood{" "}
              {todayEntries.length === 1 ? "entry" : "entries"} today
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.emptyAverage}>—</Text>

            <Text style={styles.emptyText}>Add your first mood today.</Text>
          </>
        )}
      </View>

      {/* TODAY'S ENTRIES */}
      {todayEntries.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Today's Mood Entries</Text>

          <View style={styles.entriesRow}>
            {todayEntries.map((score, index) => {
              const mood = MOODS.find((item) => item.score === score);

              return (
                <View key={`${score}-${index}`} style={styles.entryBubble}>
                  <Text style={styles.entryEmoji}>{mood?.emoji}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.averageExplanation}>
            NEXA automatically averages all your mood entries for this calendar
            day.
          </Text>
        </View>
      )}

      {/* MOOD DASHBOARD */}
      <View style={styles.card}>
        <View style={styles.dashboardHeader}>
          <View>
            <Text style={styles.sectionTitle}>Mood Dashboard</Text>

            <Text style={styles.sectionSubtitle}>Your daily mood trend</Text>
          </View>

          <Text style={styles.dashboardAverage}>
            {roundedOverallAverage || "—"}
          </Text>
        </View>

        <View style={styles.graphContainer}>
          <Svg width={graphWidth} height={graphHeight}>
            {/* Horizontal guide lines */}
            {[5, 4, 3, 2, 1].map((score) => {
              const y = 20 + ((5 - score) / 4) * (graphHeight - 55);

              return (
                <Line
                  key={score}
                  x1="38"
                  y1={y}
                  x2={graphWidth - 20}
                  y2={y}
                  stroke={colors.border}
                  strokeWidth="1"
                />
              );
            })}

            {/* Y-axis labels */}
            {[5, 4, 3, 2, 1].map((score) => {
              const y = 20 + ((5 - score) / 4) * (graphHeight - 55);

              return (
                <SvgText
                  key={`label-${score}`}
                  x="8"
                  y={y + 4}
                  fontSize="11"
                  fill={colors.textMuted}
                >
                  {score}
                </SvgText>
              );
            })}

            {/* Trend lines */}
            {graphPoints.map((point, index) => {
              if (index === 0) return null;

              const previous = graphPoints[index - 1];

              if (!previous.hasData || !point.hasData) {
                return null;
              }

              return (
                <Line
                  key={`line-${point.dateKey}`}
                  x1={previous.x}
                  y1={previous.y}
                  x2={point.x}
                  y2={point.y}
                  stroke={colors.accent}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Data points */}
            {graphPoints.map((point) => {
              if (!point.hasData) return null;

              return (
                <Circle
                  key={`point-${point.dateKey}`}
                  cx={point.x}
                  cy={point.y}
                  r="6"
                  fill={colors.accent}
                />
              );
            })}

            {/* Day labels */}
            {graphPoints.map((point) => (
              <SvgText
                key={`day-${point.dateKey}`}
                x={point.x}
                y={graphHeight - 10}
                fontSize="10"
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {formatDay(point.dateKey)}
              </SvgText>
            ))}
          </Svg>
        </View>

        <View style={styles.graphLegend}>
          <Text style={styles.legendText}>5 = Very Happy</Text>

          <Text style={styles.legendText}>1 = Low</Text>
        </View>
      </View>

      {/* DAY-BY-DAY HISTORY */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Day-by-Day History</Text>

        <Text style={styles.sectionSubtitle}>
          Daily averages calculated by NEXA
        </Text>

        {lastSevenDays
          .slice()
          .reverse()
          .map((dateKey) => {
            const entries = history[dateKey] ?? [];
            const average = getAverage(entries);

            return (
              <View key={dateKey} style={styles.historyRow}>
                <View>
                  <Text style={styles.historyDate}>
                    {formatFullDate(dateKey)}
                  </Text>

                  <Text style={styles.historyEntries}>
                    {entries.length > 0
                      ? `${entries.length} mood ${
                          entries.length === 1 ? "entry" : "entries"
                        }`
                      : "No mood recorded"}
                  </Text>
                </View>

                <Text style={styles.historyScore}>
                  {average ? `${Math.round(average * 10) / 10}/5` : "—"}
                </Text>
              </View>
            );
          })}
      </View>

      {/* INFO */}
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>🧠 How NEXA reads your mood</Text>

        <Text style={styles.infoText}>
          You can record your mood as many times as you want during a day. NEXA
          combines those entries into one daily average. That daily average
          becomes a point on your mood trend.
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: NexaColors, isDark: boolean) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    container: {
      padding: 24,
      paddingTop: 56,
      paddingBottom: 50,
    },

    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
    },

    loadingText: {
      marginTop: 12,
      fontSize: 15,
      color: colors.textSecondary,
    },

    title: {
      fontSize: 34,
      fontWeight: "800",
      color: colors.text,
    },

    subtitle: {
      fontSize: 16,
      color: colors.textSecondary,
      marginTop: 6,
      marginBottom: 24,
    },

    card: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 16,
      shadowColor: colors.shadow,
      shadowOpacity: 0.05,
      shadowRadius: 12,
      shadowOffset: {
        width: 0,
        height: 5,
      },
      elevation: 2,
    },

    sectionTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },

    sectionSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 5,
    },

    moodGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginTop: 20,
    },

    moodButton: {
      width: "31%",
      minHeight: 100,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 18,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
      padding: 8,
    },

    pressed: {
      transform: [{ scale: 0.96 }],
      opacity: 0.75,
    },

    moodEmoji: {
      fontSize: 36,
    },

    moodName: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      marginTop: 7,
      textAlign: "center",
    },

    averageCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 26,
      padding: 24,
      marginBottom: 16,
      alignItems: "center",
    },

    averageLabel: {
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1.4,
      color: colors.textMuted,
    },

    averageScore: {
      fontSize: 48,
      fontWeight: "900",
      color: isDark ? "#FFFFFF" : colors.accent,
      marginTop: 8,
    },

    averageMood: {
      fontSize: 18,
      fontWeight: "700",
      color: isDark ? "#FFFFFF" : colors.text,
    },

    entryCount: {
      fontSize: 13,
      color: colors.textMuted,
      marginTop: 6,
    },

    emptyAverage: {
      fontSize: 48,
      fontWeight: "900",
      color: isDark ? "#FFFFFF" : colors.accent,
      marginTop: 8,
    },

    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
      marginTop: 2,
    },

    entriesRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      marginTop: 18,
    },

    entryBubble: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 8,
      marginBottom: 8,
    },

    entryEmoji: {
      fontSize: 25,
    },

    averageExplanation: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textSecondary,
      marginTop: 10,
    },

    dashboardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    dashboardAverage: {
      fontSize: 24,
      fontWeight: "900",
      color: colors.accent,
    },

    graphContainer: {
      marginTop: 20,
      marginLeft: -8,
    },

    graphLegend: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 8,
      marginTop: -2,
    },

    legendText: {
      fontSize: 11,
      color: colors.textMuted,
    },

    historyRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    historyDate: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },

    historyEntries: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 4,
    },

    historyScore: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.accent,
    },

    infoCard: {
      backgroundColor: colors.accentSoft,
      borderRadius: 22,
      padding: 20,
      marginTop: 2,
    },

    infoTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.accentText,
    },

    infoText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textSecondary,
      marginTop: 8,
    },
  });
