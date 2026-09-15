import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type TodayHabit = {
  id: number;
  name: string;
  emoji: string;
  category: string;
};

const TODAY_HABITS: TodayHabit[] = [
  {
    id: 1,
    name: "Morning Workout",
    emoji: "🏃",
    category: "Health & Fitness",
  },
  {
    id: 2,
    name: "Reading",
    emoji: "📖",
    category: "Knowledge",
  },
  {
    id: 3,
    name: "Practice Coding",
    emoji: "💻",
    category: "Career & Skills",
  },
];

export default function TodayScreen() {
  const [completed, setCompleted] = useState<number[]>([]);

  const completedCount = completed.length;

  const totalCount = TODAY_HABITS.length;

  const progress = useMemo(() => {
    if (totalCount === 0) {
      return 0;
    }

    return Math.round((completedCount / totalCount) * 100);
  }, [completedCount, totalCount]);

  const toggleHabit = (id: number) => {
    setCompleted((current) =>
      current.includes(id)
        ? current.filter((habitId) => habitId !== id)
        : [...current, id],
    );
  };

  const today = new Date();

  const dayName = today.toLocaleDateString("en-US", {
    weekday: "long",
  });

  const fullDate = today.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}

      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>NEXA</Text>

          <Text style={styles.title}>Today</Text>

          <Text style={styles.date}>
            {dayName}, {fullDate}
          </Text>
        </View>

        <View style={styles.dayBadge}>
          <Text style={styles.dayBadgeText}>TODAY</Text>
        </View>
      </View>

      {/* CONSISTENCY CARD */}

      <View style={styles.consistencyCard}>
        <View style={styles.consistencyTop}>
          <View>
            <Text style={styles.consistencyLabel}>TODAY'S CONSISTENCY</Text>

            <Text style={styles.consistencyTitle}>
              {progress === 100
                ? "Everything done."
                : progress >= 50
                  ? "Keep going."
                  : "Start with one."}
            </Text>
          </View>

          <View style={styles.progressCircle}>
            <Text style={styles.progressNumber}>{progress}%</Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress}%`,
              },
            ]}
          />
        </View>

        <Text style={styles.progressCaption}>
          {completedCount} of {totalCount} habits completed
        </Text>
      </View>

      {/* TODAY'S HABITS */}

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Today's habits</Text>

          <Text style={styles.sectionSubtitle}>Planned for today</Text>
        </View>

        <Text style={styles.countText}>
          {completedCount}/{totalCount}
        </Text>
      </View>

      <View style={styles.habitList}>
        {TODAY_HABITS.map((habit) => {
          const isCompleted = completed.includes(habit.id);

          return (
            <Pressable
              key={habit.id}
              onPress={() => toggleHabit(habit.id)}
              style={[
                styles.habitCard,
                isCompleted && styles.habitCardCompleted,
              ]}
            >
              <View
                style={[
                  styles.habitIcon,
                  isCompleted && styles.habitIconCompleted,
                ]}
              >
                <Text style={styles.habitEmoji}>{habit.emoji}</Text>
              </View>

              <View style={styles.habitInfo}>
                <Text
                  style={[
                    styles.habitName,
                    isCompleted && styles.habitNameCompleted,
                  ]}
                >
                  {habit.name}
                </Text>

                <Text style={styles.habitCategory}>{habit.category}</Text>
              </View>

              <View
                style={[
                  styles.checkCircle,
                  isCompleted && styles.checkCircleCompleted,
                ]}
              >
                {isCompleted && <Text style={styles.checkText}>✓</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* MOTIVATION */}

      <View style={styles.motivationCard}>
        <Text style={styles.motivationEmoji}>✨</Text>

        <View style={styles.motivationContent}>
          <Text style={styles.motivationTitle}>Small actions. Bigger you.</Text>

          <Text style={styles.motivationText}>
            NEXA records what you actually do, one day at a time.
          </Text>
        </View>
      </View>

      {/* FOOTER */}

      <Text style={styles.footerText}>
        You decide what matters. NEXA records your journey.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7F7FB",
  },

  content: {
    paddingTop: 54,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },

  header: {
    paddingHorizontal: 4,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  brand: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 3,
    color: "#6C63FF",
  },

  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#17171C",
    marginTop: 3,
  },

  date: {
    fontSize: 13,
    color: "#777780",
    marginTop: 5,
  },

  dayBadge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#ECEAFF",
  },

  dayBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#6C63FF",
  },

  consistencyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    marginBottom: 26,
  },

  consistencyTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  consistencyLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#888891",
  },

  consistencyTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#19191F",
    marginTop: 5,
  },

  progressCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#F0EEFF",
    alignItems: "center",
    justifyContent: "center",
  },

  progressNumber: {
    fontSize: 16,
    fontWeight: "800",
    color: "#6C63FF",
  },

  progressTrack: {
    height: 9,
    borderRadius: 5,
    backgroundColor: "#EEEEF4",
    overflow: "hidden",
    marginTop: 20,
  },

  progressFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: "#6C63FF",
  },

  progressCaption: {
    fontSize: 12,
    color: "#777780",
    marginTop: 9,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 4,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#19191F",
  },

  sectionSubtitle: {
    fontSize: 12,
    color: "#888891",
    marginTop: 3,
  },

  countText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#6C63FF",
    marginBottom: 2,
  },

  habitList: {
    gap: 10,
  },

  habitCard: {
    minHeight: 76,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEEEF3",
  },

  habitCardCompleted: {
    backgroundColor: "#F3F1FF",
    borderColor: "#DCD7FF",
  },

  habitIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#F3F3F7",
    alignItems: "center",
    justifyContent: "center",
  },

  habitIconCompleted: {
    backgroundColor: "#E5E1FF",
  },

  habitEmoji: {
    fontSize: 23,
  },

  habitInfo: {
    flex: 1,
    marginLeft: 12,
  },

  habitName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#25252B",
  },

  habitNameCompleted: {
    color: "#6C63FF",
  },

  habitCategory: {
    fontSize: 11,
    color: "#888891",
    marginTop: 4,
  },

  checkCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "#D7D7E0",
    alignItems: "center",
    justifyContent: "center",
  },

  checkCircleCompleted: {
    backgroundColor: "#6C63FF",
    borderColor: "#6C63FF",
  },

  checkText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
  },

  motivationCard: {
    marginTop: 22,
    padding: 17,
    borderRadius: 20,
    backgroundColor: "#19191F",
    flexDirection: "row",
    alignItems: "center",
  },

  motivationEmoji: {
    fontSize: 25,
    marginRight: 13,
  },

  motivationContent: {
    flex: 1,
  },

  motivationTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  motivationText: {
    fontSize: 11,
    lineHeight: 17,
    color: "#B9B9C4",
    marginTop: 4,
  },

  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: "#9999A3",
    marginTop: 24,
    lineHeight: 17,
  },
});
