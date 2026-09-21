import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

type Frequency = "daily" | "every2" | "every3" | "weekly";

type GrowthAreaOption = {
  name: string;
  emoji: string;
};

type Habit = {
  id: number;
  name: string;
  emoji: string;
  category?: string;

  startDay: number;
  endDay: number;

  frequency: Frequency;
  weekdays: number[];
  reminderTime?: string;

  /*
   * Permanent calendar dates.
   *
   * These are stored internally so NEXA can later
   * calculate real historical consistency, streaks,
   * analytics and long-term progress.
   */
  startDate?: string;
  endDate?: string;
  repeatEvery?: number;
};

const INITIAL_HABITS: Habit[] = [
  {
    id: 1,
    name: "Morning Workout",
    emoji: "🏃",
    startDay: 1,
    endDay: 30,
    frequency: "daily",
    weekdays: [],
  },
  {
    id: 2,
    name: "Reading",
    emoji: "📖",
    startDay: 1,
    endDay: 30,
    frequency: "daily",
    weekdays: [],
  },
  {
    id: 3,
    name: "Practice Coding",
    emoji: "💻",
    startDay: 1,
    endDay: 30,
    frequency: "daily",
    weekdays: [],
  },
  {
    id: 4,
    name: "Yoga",
    emoji: "✨",
    startDay: 1,
    endDay: 7,
    frequency: "daily",
    weekdays: [],
  },
];

const HABITS_STORAGE_KEY = "nexa_habits_v1";
const COMPLETIONS_STORAGE_KEY = "nexa_habit_completions_v1";
const PERIOD_STORAGE_KEY = "nexa_planner_period_v1";
const PLANNER_START_DATE_KEY = "nexa_planner_start_date_v1";
const GROWTH_AREAS_STORAGE_KEY = "nexa_growth_areas_v1";
const NOTIFICATION_SETTINGS_KEY = "nexa_notification_settings_v1";
const ANDROID_NOTIFICATION_CHANNEL_ID = "nexa-reminders";

const DEFAULT_GROWTH_AREA_EMOJIS: Record<string, string> = {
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
};

const PERIOD_OPTIONS = [7, 14, 15, 30, 60, 90];

const CELL_WIDTH = 76;
const HABIT_WIDTH = 180;
const ROW_HEIGHT = 58;
const HEADER_HEIGHT = 62;

const MAX_VISIBLE_ROWS = 6;

const WEEKDAYS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
];

/*
 * =========================
 * DATE HELPERS
 * =========================
 */

const getDateKey = (date: Date) => {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const parseDateKey = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);

  result.setDate(result.getDate() + days);

  return result;
};

const isValidDateKey = (value?: string | null) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

const getEarliestExistingDataDate = (
  habits: Habit[],
  completionData: Record<string, number[]>,
) => {
  const candidates: string[] = [];

  for (const habit of habits) {
    if (isValidDateKey(habit.startDate)) {
      candidates.push(habit.startDate!);
    }
  }

  for (const dateKey of Object.keys(completionData)) {
    if (isValidDateKey(dateKey)) {
      candidates.push(dateKey);
    }
  }

  if (candidates.length === 0) return null;

  return candidates.sort()[0];
};

const isValidReminderTime = (value?: string) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const isHabitScheduledOnDate = (
  habit: Habit,
  date: Date,
  plannerStartDate: Date,
) => {
  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  const permanentStart = habit.startDate
    ? parseDateKey(habit.startDate)
    : addDays(plannerStartDate, habit.startDay - 1);
  const permanentEnd = habit.endDate
    ? parseDateKey(habit.endDate)
    : addDays(plannerStartDate, habit.endDay - 1);

  permanentStart.setHours(0, 0, 0, 0);
  permanentEnd.setHours(0, 0, 0, 0);

  if (dateOnly < permanentStart || dateOnly > permanentEnd) return false;

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency === "weekly" ||
    frequency.includes("weekly") ||
    frequency.includes("selected")
  ) {
    if (!habit.weekdays || habit.weekdays.length === 0) return true;
    return habit.weekdays.includes(dateOnly.getDay());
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
    const difference = Math.floor(
      (dateOnly.getTime() - permanentStart.getTime()) / (24 * 60 * 60 * 1000),
    );
    return difference >= 0 && difference % interval === 0;
  }

  return true;
};

// const requestHabitNotificationPermission = async () => {
//   try {
//     if (Platform.OS === "android") {
//       await Notifications.setNotificationChannelAsync(
//         ANDROID_NOTIFICATION_CHANNEL_ID,
//         {
//           name: "NEXA Reminders",
//           importance: Notifications.AndroidImportance.HIGH,
//           vibrationPattern: [0, 250, 150, 250],
//           sound: "default",
//         },
//       );
//     }

//     const current = await Notifications.getPermissionsAsync();
//     if (current.granted) return true;

//     const requested = await Notifications.requestPermissionsAsync();
//     return requested.granted;
//   } catch (error) {
//     console.log("Habit notification permission error:", error);
//     return false;
//   }
// };

const cancelHabitNotifications = async () => {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    await Promise.all(
      scheduled
        .filter((item) => item.content.data?.type === "habit")
        .map((item) =>
          Notifications.cancelScheduledNotificationAsync(item.identifier),
        ),
    );
  } catch (error) {
    console.log("Cancel habit notifications error:", error);
  }
};

const scheduleHabitNotifications = async (
  habits: Habit[],
  plannerStartDateValue: string,
) => {
  try {
    const savedSettings = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_KEY);
    let habitsEnabled = true;

    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        if (Array.isArray(parsed)) {
          const habitSetting = parsed.find((item) => item?.id === "habits");
          if (habitSetting) habitsEnabled = Boolean(habitSetting.enabled);
        }
      } catch {
        habitsEnabled = true;
      }
    }

    await cancelHabitNotifications();

    if (!habitsEnabled || !plannerStartDateValue) return;

    const reminders = habits.filter((habit) =>
      isValidReminderTime(habit.reminderTime),
    );

    if (reminders.length === 0) return;

    //const permissionGranted = await requestHabitNotificationPermission();
    //if (!permissionGranted) return;

    const plannerStart = parseDateKey(plannerStartDateValue);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const habit of reminders) {
      const habitStart = addDays(plannerStart, Math.max(0, habit.startDay - 1));
      const habitEnd = addDays(plannerStart, Math.max(0, habit.endDay - 1));
      const firstDate = habitStart > today ? habitStart : today;

      for (
        let date = new Date(firstDate);
        date <= habitEnd;
        date = addDays(date, 1)
      ) {
        if (!isHabitScheduledOnDate(habit, date, plannerStart)) continue;

        const [hour, minute] = habit.reminderTime!.split(":").map(Number);
        const triggerDate = new Date(date);
        triggerDate.setHours(hour, minute, 0, 0);

        if (triggerDate.getTime() <= Date.now()) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${habit.emoji || "🎯"} ${habit.name}`,
            body: "It's time to stay consistent.",
            sound: "default",
            data: { type: "habit", habitId: String(habit.id) },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            ...(Platform.OS === "android"
              ? { channelId: ANDROID_NOTIFICATION_CHANNEL_ID }
              : {}),
          },
        });
      }
    }
  } catch (error) {
    console.log("Schedule habit notifications error:", error);
  }
};

export default function HabitsScreen() {
  const { colors } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors), [colors]);
  const [period, setPeriod] = useState(30);

  const [customPeriod, setCustomPeriod] = useState("");

  const [habits, setHabits] = useState<Habit[]>(INITIAL_HABITS);

  const [showAddHabit, setShowAddHabit] = useState(false);

  const [newHabit, setNewHabit] = useState("");
  const [growthAreas, setGrowthAreas] = useState<GrowthAreaOption[]>([]);
  const [selectedGrowthArea, setSelectedGrowthArea] = useState("");
  const [customEmoji, setCustomEmoji] = useState("");

  const [newStartDay, setNewStartDay] = useState("1");

  const [newEndDay, setNewEndDay] = useState("30");

  const [frequency, setFrequency] = useState<Frequency>("daily");

  const [reminderTime, setReminderTime] = useState("09:00");

  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([1, 3]);

  const [plannerStartDate, setPlannerStartDate] = useState("");
  const [dataLoaded, setDataLoaded] = useState(false);
  const [completionHistory, setCompletionHistory] = useState<
    Record<string, number[]>
  >({});

  const headerRef = useRef<ScrollView>(null);

  const habitColumnRef = useRef<ScrollView>(null);

  const loadGrowthAreas = useCallback(async () => {
    try {
      const savedGrowthAreas = await AsyncStorage.getItem(
        GROWTH_AREAS_STORAGE_KEY,
      );

      if (!savedGrowthAreas) {
        setGrowthAreas([]);
        setSelectedGrowthArea("");
        return;
      }

      const parsedGrowthAreas = JSON.parse(savedGrowthAreas);

      if (!Array.isArray(parsedGrowthAreas)) {
        setGrowthAreas([]);
        setSelectedGrowthArea("");
        return;
      }

      const options = parsedGrowthAreas
        .map((area): GrowthAreaOption | null => {
          if (typeof area === "string") {
            return {
              name: area,
              emoji: DEFAULT_GROWTH_AREA_EMOJIS[area] || "✨",
            };
          }

          if (typeof area?.name === "string" && area.name.trim()) {
            return {
              name: area.name.trim(),
              emoji:
                typeof area?.emoji === "string" && area.emoji.trim()
                  ? area.emoji
                  : DEFAULT_GROWTH_AREA_EMOJIS[area.name] || "✨",
            };
          }

          return null;
        })
        .filter((area): area is GrowthAreaOption => Boolean(area));

      setGrowthAreas(options);

      setSelectedGrowthArea((current) => {
        if (current && options.some((area) => area.name === current)) {
          return current;
        }

        return options[0]?.name || "";
      });
    } catch (error) {
      console.log("Growth area refresh error:", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadGrowthAreas();
    }, [loadGrowthAreas]),
  );

  /*
   * =========================
   * LOAD SAVED DATA
   * =========================
   */

  useEffect(() => {
    const loadPlannerData = async () => {
      try {
        const savedHabits = await AsyncStorage.getItem(HABITS_STORAGE_KEY);

        const savedPeriod = await AsyncStorage.getItem(PERIOD_STORAGE_KEY);

        const savedPlannerStartDate = await AsyncStorage.getItem(
          PLANNER_START_DATE_KEY,
        );

        const savedCompletions = await AsyncStorage.getItem(
          COMPLETIONS_STORAGE_KEY,
        );

        let loadedHabits: Habit[] = [];
        let loadedCompletions: Record<string, number[]> = {};

        if (savedCompletions) {
          try {
            const parsedCompletions = JSON.parse(savedCompletions);
            loadedCompletions =
              parsedCompletions && typeof parsedCompletions === "object"
                ? parsedCompletions
                : {};
            setCompletionHistory(loadedCompletions);
          } catch (error) {
            console.log("Completion history load error:", error);
            setCompletionHistory({});
          }
        } else {
          setCompletionHistory({});
        }

        await loadGrowthAreas();

        /*
         * HABITS
         */

        if (savedHabits) {
          try {
            const parsedHabits = JSON.parse(savedHabits);

            if (Array.isArray(parsedHabits)) {
              loadedHabits = parsedHabits;
              setHabits(parsedHabits);
            }
          } catch (error) {
            console.log("Habit data parse error:", error);
          }
        }

        /*
         * PERIOD
         */

        if (savedPeriod) {
          const parsedPeriod = Number(savedPeriod);

          if (
            Number.isInteger(parsedPeriod) &&
            parsedPeriod >= 1 &&
            parsedPeriod <= 180
          ) {
            setPeriod(parsedPeriod);

            setNewEndDay(String(parsedPeriod));
          }
        }

        /*
         * PLANNER START DATE
         *
         * A fresh installation with no existing history
         * starts its journey today.
         *
         * Existing NEXA data takes priority when the
         * planner start date is missing or was accidentally
         * initialized to today after historical data already
         * existed. This keeps each installation's real
         * journey start date permanent without using the
         * developer's date as a default.
         */

        const todayKey = getDateKey(new Date());
        const earliestExistingDataDate = getEarliestExistingDataDate(
          loadedHabits,
          loadedCompletions,
        );

        const hasHistoricalDataBeforeToday =
          Boolean(earliestExistingDataDate) &&
          earliestExistingDataDate! < todayKey;

        const validSavedPlannerStartDate = isValidDateKey(savedPlannerStartDate)
          ? savedPlannerStartDate!
          : null;

        const resolvedPlannerStartDate =
          loadedHabits.length === 0
            ? todayKey
            : validSavedPlannerStartDate &&
                !(
                  validSavedPlannerStartDate === todayKey &&
                  hasHistoricalDataBeforeToday
                )
              ? validSavedPlannerStartDate
              : earliestExistingDataDate || todayKey;

        setPlannerStartDate(resolvedPlannerStartDate);

        if (resolvedPlannerStartDate !== savedPlannerStartDate) {
          await AsyncStorage.setItem(
            PLANNER_START_DATE_KEY,
            resolvedPlannerStartDate,
          );
        }
      } catch (error) {
        console.log("Planner load error:", error);
      } finally {
        setDataLoaded(true);
      }
    };

    loadPlannerData();
  }, [loadGrowthAreas]);

  /*
   * =========================
   * SAVE HABITS
   * =========================
   */

  useEffect(() => {
    if (!dataLoaded) return;

    const saveHabits = async () => {
      try {
        await AsyncStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(habits));
      } catch (error) {
        console.log("Habit save error:", error);
      }
    };

    saveHabits();
  }, [habits, dataLoaded]);

  /*
   * =========================
   * SAVE PERIOD
   * =========================
   */

  useEffect(() => {
    if (!dataLoaded) return;

    const savePeriod = async () => {
      try {
        await AsyncStorage.setItem(PERIOD_STORAGE_KEY, String(period));
      } catch (error) {
        console.log("Period save error:", error);
      }
    };

    savePeriod();
  }, [period, dataLoaded]);

  /*
   * =========================
   * SAVE PLANNER START DATE
   * =========================
   */

  useEffect(() => {
    if (!dataLoaded || !plannerStartDate) {
      return;
    }

    const savePlannerStartDate = async () => {
      try {
        await AsyncStorage.setItem(PLANNER_START_DATE_KEY, plannerStartDate);
      } catch (error) {
        console.log("Planner start date save error:", error);
      }
    };

    savePlannerStartDate();
  }, [plannerStartDate, dataLoaded]);

  /*
   * =========================
   * SCHEDULE HABIT REMINDERS
   * =========================
   */

  useEffect(() => {
    if (!dataLoaded || !plannerStartDate) return;

    void scheduleHabitNotifications(habits, plannerStartDate);
  }, [habits, plannerStartDate, dataLoaded]);

  /*
   * =========================
   * PLANNER DATES
   * =========================
   *
   * The visible planner window always begins on Today.
   * Habit start/end dates remain permanent and are used
   * to decide which visible dates are scheduled.
   */

  const dates = useMemo(() => {
    const result: Date[] = [];

    const startDate = plannerStartDate
      ? parseDateKey(plannerStartDate)
      : new Date();

    for (let i = 0; i < period; i++) {
      result.push(addDays(startDate, i));
    }

    return result;
  }, [period, plannerStartDate]);

  /*
   * =========================
   * BOARD HEIGHT
   * =========================
   */

  const boardBodyHeight = Math.min(
    Math.max(habits.length * ROW_HEIGHT, ROW_HEIGHT),
    MAX_VISIBLE_ROWS * ROW_HEIGHT,
  );

  /*
   * =========================
   * DATE FORMATTING
   * =========================
   */

  const formatDay = (date: Date) =>
    date.toLocaleDateString("en-US", {
      weekday: "short",
    });

  const formatDate = (date: Date) =>
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  /*
   * =========================
   * CHANGE PERIOD
   * =========================
   */

  const changePeriod = (value: number) => {
    if (!Number.isInteger(value) || value < 1 || value > 180) {
      Alert.alert(
        "Invalid period",
        "Choose a planning period between 1 and 180 days.",
      );

      return;
    }

    setPeriod(value);

    /*
     * When there are no habits, selecting a planning period
     * starts the next planner window from today.
     *
     * Once habits exist, changing 15/30/60/90 days only changes
     * the visible window and does not silently move existing history.
     */
    if (habits.length === 0) {
      setPlannerStartDate(getDateKey(new Date()));
    }

    if (Number(newEndDay) > value || habits.length === 0) {
      setNewEndDay(String(value));
    }
  };

  const startPlannerFromToday = () => {
    const todayKey = getDateKey(new Date());

    setPlannerStartDate(todayKey);
    setNewStartDay("1");
    setNewEndDay(String(period));

    Alert.alert(
      "Planner started",
      `Day 1 is now ${new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}. Your ${period}-day planner now runs from today.`,
    );
  };

  const getCurrentPlannerDay = () => {
    if (!plannerStartDate) return 1;

    const start = parseDateKey(plannerStartDate);
    start.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const difference = Math.floor(
      (today.getTime() - start.getTime()) / (24 * 60 * 60 * 1000),
    );

    if (difference < 0) return 1;

    return difference + 1;
  };

  const openAddHabitForCurrentPlanner = () => {
    if (!plannerStartDate) {
      startPlannerFromToday();
      setNewStartDay("1");
      setNewEndDay(String(period));
      setShowAddHabit(true);
      return;
    }

    const currentDay = getCurrentPlannerDay();

    if (currentDay > period) {
      Alert.alert(
        "Planner finished",
        "This planner has reached its final day. Start a new planner from today before adding another habit.",
      );
      return;
    }

    setNewStartDay(String(currentDay));
    setNewEndDay(String(period));
    setShowAddHabit(true);
  };

  /*
   * =========================
   * TOGGLE WEEKDAY
   * =========================
   */

  const toggleWeekday = (day: number) => {
    setSelectedWeekdays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day],
    );
  };

  /*
   * =========================
   * HABIT SCHEDULE
   * =========================
   */

  const consistencyData = useMemo(() => {
    const plannerStart = plannerStartDate
      ? parseDateKey(plannerStartDate)
      : new Date();
    plannerStart.setHours(0, 0, 0, 0);

    const todayKey = getDateKey(new Date());
    const rows = dates
      .map((date) => {
        const dateKey = getDateKey(date);
        if (dateKey > todayKey) return null;

        const scheduled = habits.filter((habit) =>
          isHabitScheduledOnDate(habit, date, plannerStart),
        );
        if (scheduled.length === 0) return null;

        const completed = scheduled.filter((habit) =>
          completionHistory[dateKey]?.includes(habit.id),
        ).length;

        return {
          date,
          dateKey,
          percentage: Math.round((completed / scheduled.length) * 100),
        };
      })
      .filter(
        (item): item is { date: Date; dateKey: string; percentage: number } =>
          Boolean(item),
      );

    const average =
      rows.length === 0
        ? 0
        : Math.round(
            rows.reduce((sum, item) => sum + item.percentage, 0) / rows.length,
          );

    return { rows, average };
  }, [dates, habits, completionHistory, plannerStartDate]);

  const isScheduled = (habit: Habit, dayIndex: number, date: Date) => {
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    const habitStartDate = habit.startDate
      ? parseDateKey(habit.startDate)
      : getHabitCalendarDate(habit.startDay);
    const habitEndDate = habit.endDate
      ? parseDateKey(habit.endDate)
      : getHabitCalendarDate(habit.endDay);

    habitStartDate.setHours(0, 0, 0, 0);
    habitEndDate.setHours(0, 0, 0, 0);

    if (dateOnly < habitStartDate || dateOnly > habitEndDate) {
      return false;
    }

    const difference = Math.floor(
      (dateOnly.getTime() - habitStartDate.getTime()) / (24 * 60 * 60 * 1000),
    );

    const frequency = String(habit.frequency ?? "daily").toLowerCase();

    if (
      frequency.includes("weekly") ||
      frequency.includes("weekday") ||
      frequency.includes("selected")
    ) {
      if (!habit.weekdays || habit.weekdays.length === 0) return true;
      return habit.weekdays.includes(dateOnly.getDay());
    }

    if (habit.repeatEvery && habit.repeatEvery > 0) {
      return difference % habit.repeatEvery === 0;
    }

    if (
      frequency.includes("every2") ||
      frequency.includes("every 2") ||
      frequency.includes("2 days")
    ) {
      return difference % 2 === 0;
    }

    if (
      frequency.includes("every3") ||
      frequency.includes("every 3") ||
      frequency.includes("3 days")
    ) {
      return difference % 3 === 0;
    }

    return true;
  };

  /*
   * =========================
   * CREATE PERMANENT HABIT DATES
   * =========================
   *
   * Example:
   *
   * Planner starts:
   * September 6
   *
   * Habit starts:
   * Day 2
   *
   * Permanent startDate:
   * September 7
   */

  const getHabitCalendarDate = (dayNumber: number) => {
    const baseDate = plannerStartDate
      ? parseDateKey(plannerStartDate)
      : new Date();

    return addDays(baseDate, dayNumber - 1);
  };

  /*
   * =========================
   * ADD HABIT
   * =========================
   */

  const addHabit = async () => {
    const name = newHabit.trim();

    const start = Number(newStartDay);

    const end = Number(newEndDay);

    if (!name) {
      Alert.alert("Habit name required", "Enter a habit name.");

      return;
    }

    if (!isValidReminderTime(reminderTime)) {
      Alert.alert(
        "Invalid reminder time",
        "Use 24-hour format such as 07:30 or 18:45.",
      );

      return;
    }

    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end < start ||
      end > period
    ) {
      Alert.alert(
        "Invalid period",
        `Choose a start and end day between 1 and ${period}.`,
      );

      return;
    }

    if (frequency === "weekly" && selectedWeekdays.length === 0) {
      Alert.alert("Choose days", "Select at least one weekday.");

      return;
    }

    /*
     * Calculate permanent calendar dates.
     */

    const permanentStartDate = getHabitCalendarDate(start);

    const permanentEndDate = getHabitCalendarDate(end);

    const habit: Habit = {
      id: Date.now(),

      name,

      emoji:
        customEmoji.trim() ||
        growthAreas.find((area) => area.name === selectedGrowthArea)?.emoji ||
        DEFAULT_GROWTH_AREA_EMOJIS[selectedGrowthArea] ||
        "✨",

      startDay: start,

      endDay: end,

      frequency,

      category: selectedGrowthArea || undefined,

      weekdays: frequency === "weekly" ? selectedWeekdays : [],

      reminderTime,

      startDate: getDateKey(permanentStartDate),

      endDate: getDateKey(permanentEndDate),
    };

    setHabits((current) => [...current, habit]);

    setNewHabit("");

    setNewStartDay("1");

    setNewEndDay(String(period));

    setFrequency("daily");

    setReminderTime("09:00");

    setSelectedWeekdays([1, 3]);

    setCustomEmoji("");

    setShowAddHabit(false);
  };

  /*
   * =========================
   * REMOVE HABIT
   * =========================
   */

  const removeHabit = (id: number) => {
    Alert.alert(
      "Remove habit?",
      "This will remove the habit from the planning board.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },

        {
          text: "Remove",
          style: "destructive",

          onPress: () => {
            setHabits((current) => current.filter((habit) => habit.id !== id));
          },
        },
      ],
    );
  };

  /*
   * =========================
   * SYNC HEADER
   * =========================
   */

  const syncHeader = (x: number) => {
    headerRef.current?.scrollTo({
      x,
      animated: false,
    });
  };

  /*
   * =========================
   * SYNC HABIT COLUMN
   * =========================
   */

  const syncHabitColumn = (y: number) => {
    habitColumnRef.current?.scrollTo({
      y,
      animated: false,
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <View style={styles.topBar}>
          <View style={styles.headerTextArea}>
            <Text style={styles.brand}>NEXA</Text>

            <Text style={styles.title}>Habit Planner</Text>

            <Text style={styles.subtitle}>Plan your consistency your way.</Text>
          </View>

          <Pressable
            style={styles.addCircle}
            onPress={() => {
              if (showAddHabit) {
                setShowAddHabit(false);
              } else {
                openAddHabitForCurrentPlanner();
              }
            }}
          >
            <Text style={styles.addCircleText}>{showAddHabit ? "×" : "+"}</Text>
          </Pressable>
        </View>

        {/* PERIOD CARD */}

        <View style={styles.periodCard}>
          <View style={styles.periodHeader}>
            <View style={styles.periodInfo}>
              <Text style={styles.sectionTitle}>Overall planning period</Text>

              <Text style={styles.periodText}>{period} days</Text>
            </View>

            <View style={styles.customBox}>
              <TextInput
                value={customPeriod}
                onChangeText={setCustomPeriod}
                keyboardType="number-pad"
                placeholder="Custom"
                placeholderTextColor={colors.textMuted}
                style={styles.customInput}
                selectionColor={colors.accent}
                cursorColor={colors.accent}
              />

              <Pressable
                style={styles.applyButton}
                onPress={() => {
                  const value = Number(customPeriod);

                  if (value) {
                    changePeriod(value);

                    setCustomPeriod("");
                  }
                }}
              >
                <Text style={styles.applyText}>Set</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.periodOptions}
          >
            {PERIOD_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => changePeriod(option)}
                style={[
                  styles.periodChip,
                  period === option && styles.periodChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.periodChipText,
                    period === option && styles.periodChipTextActive,
                  ]}
                >
                  {option} days
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.plannerActions}>
            <Pressable
              style={styles.secondaryPlannerButton}
              onPress={startPlannerFromToday}
            >
              <Text style={styles.secondaryPlannerButtonText}>
                Start Habit Planner from Today
              </Text>
            </Pressable>

            <Pressable
              style={styles.primaryPlannerButton}
              onPress={openAddHabitForCurrentPlanner}
            >
              <Text style={styles.primaryPlannerButtonText}>
                + Add New Habit to Current Planner
              </Text>
            </Pressable>
          </View>

          <Text style={styles.plannerRangeText}>
            {plannerStartDate
              ? `${formatDate(parseDateKey(plannerStartDate))} → ${formatDate(
                  addDays(parseDateKey(plannerStartDate), period - 1),
                )}`
              : "Starting today"}
          </Text>
        </View>

        {/* HABIT BOARD */}

        <View
          style={[
            styles.board,
            {
              height: HEADER_HEIGHT + boardBodyHeight,
            },
          ]}
        >
          {/* TABLE HEADER */}

          <View style={styles.tableHeader}>
            <View style={styles.fixedHabitHeader}>
              <Text style={styles.fixedHeaderText}>HABITS</Text>
            </View>

            <ScrollView
              ref={headerRef}
              horizontal
              scrollEnabled={false}
              showsHorizontalScrollIndicator={false}
              style={styles.dateHeaderScroll}
            >
              <View style={styles.dateHeaderRow}>
                {dates.map((date, index) => (
                  <View
                    key={index}
                    style={[
                      styles.dateHeader,
                      getDateKey(date) === getDateKey(new Date()) &&
                        styles.todayHeader,
                    ]}
                  >
                    <Text style={styles.dayText}>{formatDay(date)}</Text>

                    <Text style={styles.dateText}>{formatDate(date)}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* TABLE BODY */}

          <View
            style={[
              styles.tableBody,
              {
                height: boardBodyHeight,
              },
            ]}
          >
            {/* FIXED HABIT COLUMN */}

            <View style={styles.fixedHabitColumn}>
              <ScrollView
                ref={habitColumnRef}
                scrollEnabled={false}
                showsVerticalScrollIndicator={false}
              >
                {habits.map((habit) => (
                  <Pressable
                    key={habit.id}
                    style={styles.habitRow}
                    onLongPress={() => removeHabit(habit.id)}
                  >
                    <Text style={styles.habitEmoji}>{habit.emoji}</Text>

                    <Text numberOfLines={2} style={styles.habitName}>
                      {habit.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* DATE GRID */}

            <View style={styles.gridArea}>
              <ScrollView
                style={styles.verticalGrid}
                showsVerticalScrollIndicator={habits.length > MAX_VISIBLE_ROWS}
                scrollEventThrottle={16}
                nestedScrollEnabled
                onScroll={(event) =>
                  syncHabitColumn(event.nativeEvent.contentOffset.y)
                }
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={true}
                  scrollEventThrottle={16}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  onScroll={(event) =>
                    syncHeader(event.nativeEvent.contentOffset.x)
                  }
                >
                  <View>
                    {habits.map((habit) => (
                      <View key={habit.id} style={styles.gridRow}>
                        {dates.map((date, dayIndex) => {
                          const scheduled = isScheduled(habit, dayIndex, date);
                          const dateKey = getDateKey(date);
                          const completed = Boolean(
                            completionHistory[dateKey]?.includes(habit.id),
                          );
                          const todayKey = getDateKey(new Date());
                          const isPast = dateKey < todayKey;

                          return (
                            <View
                              key={dayIndex}
                              style={[
                                styles.gridCell,
                                !scheduled && styles.blankCell,
                              ]}
                            >
                              {scheduled && completed && (
                                <Text style={styles.completedMark}>✓</Text>
                              )}
                              {scheduled && !completed && isPast && (
                                <Text style={styles.missedMark}>×</Text>
                              )}
                              {scheduled && !completed && !isPast && (
                                <View style={styles.plannedDot} />
                              )}
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </ScrollView>
            </View>
          </View>
        </View>

        {/* CONSISTENCY GRAPH */}
        <View style={styles.graphCard}>
          <View style={styles.graphHeader}>
            <View style={styles.graphHeaderText}>
              <Text style={styles.graphTitle}>Consistency trend</Text>
              <Text style={styles.graphSubtitle}>
                Average of your completed activities each active day.
              </Text>
            </View>
            <View style={styles.averageBadge}>
              <Text style={styles.averageValue}>
                {consistencyData.average}%
              </Text>
              <Text style={styles.averageLabel}>average</Text>
            </View>
          </View>

          {consistencyData.rows.length === 0 ? (
            <View style={styles.emptyGraph}>
              <Text style={styles.emptyGraphText}>
                Complete scheduled habits to build your consistency graph.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.graphCanvas}>
                <Svg
                  width="100%"
                  height={190}
                  viewBox="0 0 1000 190"
                  preserveAspectRatio="none"
                >
                  <Line
                    x1="48"
                    y1="16"
                    x2="48"
                    y2="158"
                    stroke={colors.border}
                    strokeWidth="1"
                  />
                  <Line
                    x1="48"
                    y1="158"
                    x2="980"
                    y2="158"
                    stroke={colors.border}
                    strokeWidth="1"
                  />
                  <Line
                    x1="48"
                    y1="87"
                    x2="980"
                    y2="87"
                    stroke={colors.border}
                    strokeWidth="1"
                    strokeDasharray="5 7"
                  />
                  <Line
                    x1="48"
                    y1="16"
                    x2="980"
                    y2="16"
                    stroke={colors.border}
                    strokeWidth="1"
                    strokeDasharray="5 7"
                  />
                  <Polyline
                    fill="none"
                    stroke={colors.accent}
                    strokeWidth="5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={consistencyData.rows
                      .map((item, index) => {
                        const x =
                          consistencyData.rows.length === 1
                            ? 514
                            : 48 +
                              (932 * index) / (consistencyData.rows.length - 1);
                        const y = 158 - (142 * item.percentage) / 100;
                        return `${x},${y}`;
                      })
                      .join(" ")}
                  />
                  {consistencyData.rows.map((item, index) => {
                    const x =
                      consistencyData.rows.length === 1
                        ? 514
                        : 48 +
                          (932 * index) / (consistencyData.rows.length - 1);
                    const y = 158 - (142 * item.percentage) / 100;
                    return (
                      <Circle
                        key={item.dateKey}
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
                <View style={styles.graphScale}>
                  <Text style={styles.graphScaleText}>100%</Text>
                  <Text style={styles.graphScaleText}>50%</Text>
                  <Text style={styles.graphScaleText}>0%</Text>
                </View>
              </View>
              <View style={styles.graphDates}>
                <Text style={styles.graphDateText}>
                  {consistencyData.rows[0].date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </Text>
                {consistencyData.rows.length > 2 && (
                  <Text style={styles.graphDateText}>
                    {consistencyData.rows[
                      Math.floor(consistencyData.rows.length / 2)
                    ].date.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                )}
                <Text style={styles.graphDateText}>
                  {consistencyData.rows[
                    consistencyData.rows.length - 1
                  ].date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* ADD HABIT PANEL */}

        {showAddHabit && (
          <View style={styles.formPanel}>
            <View style={styles.formHeader}>
              <View>
                <Text style={styles.formTitle}>Add a habit</Text>

                <Text style={styles.formSubtitle}>Decide what matters.</Text>
              </View>

              <Pressable
                style={styles.formCloseButton}
                onPress={() => setShowAddHabit(false)}
              >
                <Text style={styles.formCloseText}>×</Text>
              </Pressable>
            </View>

            {/* HABIT NAME */}

            <TextInput
              value={newHabit}
              onChangeText={setNewHabit}
              placeholder="What do you want to do?"
              placeholderTextColor={colors.textMuted}
              style={styles.habitInput}
              selectionColor={colors.accent}
              cursorColor={colors.accent}
              autoCorrect={false}
              autoCapitalize="sentences"
            />

            {/* GROWTH AREA */}

            <Text style={styles.inputLabel}>GROWTH AREA</Text>

            {growthAreas.length === 0 ? (
              <View style={styles.noGrowthAreaBox}>
                <Text style={styles.noGrowthAreaText}>
                  No growth areas yet. Add one from Settings → Growth Areas.
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.frequencyRow}
              >
                {growthAreas.map((area) => (
                  <Pressable
                    key={area.name}
                    onPress={() => {
                      setSelectedGrowthArea(area.name);
                      setCustomEmoji("");
                    }}
                    style={[
                      styles.frequencyChip,
                      selectedGrowthArea === area.name &&
                        styles.frequencyChipActive,
                    ]}
                  >
                    <Text style={styles.growthAreaEmoji}>{area.emoji}</Text>

                    <Text
                      style={[
                        styles.frequencyText,
                        selectedGrowthArea === area.name &&
                          styles.frequencyTextActive,
                      ]}
                    >
                      {area.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* HABIT EMOJI */}

            <Text style={styles.inputLabel}>HABIT EMOJI</Text>

            <TextInput
              value={customEmoji}
              onChangeText={setCustomEmoji}
              placeholder={
                selectedGrowthArea
                  ? `Default: ${
                      growthAreas.find(
                        (area) => area.name === selectedGrowthArea,
                      )?.emoji ||
                      DEFAULT_GROWTH_AREA_EMOJIS[selectedGrowthArea] ||
                      "✨"
                    } • Type your own if you want`
                  : "Type your own emoji, e.g. 🚀"
              }
              placeholderTextColor={colors.textMuted}
              style={styles.emojiInput}
              selectionColor={colors.accent}
              cursorColor={colors.accent}
              maxLength={8}
              autoCorrect={false}
            />

            {/* START / END */}

            <View style={styles.dateInputs}>
              <View style={styles.dateInputBox}>
                <Text style={styles.inputLabel}>START DAY</Text>

                <TextInput
                  value={newStartDay}
                  onChangeText={setNewStartDay}
                  keyboardType="number-pad"
                  placeholder="1"
                  placeholderTextColor={colors.textMuted}
                  style={styles.dayInput}
                  selectionColor={colors.accent}
                  cursorColor={colors.accent}
                />
              </View>

              <View style={styles.dateInputBox}>
                <Text style={styles.inputLabel}>END DAY</Text>

                <TextInput
                  value={newEndDay}
                  onChangeText={setNewEndDay}
                  keyboardType="number-pad"
                  placeholder={String(period)}
                  placeholderTextColor={colors.textMuted}
                  style={styles.dayInput}
                  selectionColor={colors.accent}
                  cursorColor={colors.accent}
                />
              </View>
            </View>

            {/* FREQUENCY */}

            <Text style={styles.inputLabel}>FREQUENCY</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.frequencyRow}
            >
              {[
                ["daily", "Every day"],
                ["every2", "Every 2 days"],
                ["every3", "Every 3 days"],
                ["weekly", "Selected days"],
              ].map(([value, label]) => (
                <Pressable
                  key={value}
                  onPress={() => setFrequency(value as Frequency)}
                  style={[
                    styles.frequencyChip,
                    frequency === value && styles.frequencyChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.frequencyText,
                      frequency === value && styles.frequencyTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* REMINDER TIME */}

            <Text style={styles.inputLabel}>REMINDER TIME</Text>

            <TextInput
              value={reminderTime}
              onChangeText={setReminderTime}
              placeholder="09:00"
              placeholderTextColor={colors.textMuted}
              style={styles.timeInput}
              selectionColor={colors.accent}
              cursorColor={colors.accent}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              autoCorrect={false}
            />

            <Text style={styles.timeHint}>
              Use 24-hour format, for example 07:30 or 18:45.
            </Text>

            {/* WEEKDAYS */}

            {frequency === "weekly" && (
              <View style={styles.weekdaySection}>
                <Text style={styles.inputLabel}>SELECT DAYS</Text>

                <View style={styles.weekdayRow}>
                  {WEEKDAYS.map((day) => {
                    const selected = selectedWeekdays.includes(day.value);

                    return (
                      <Pressable
                        key={day.value}
                        onPress={() => toggleWeekday(day.value)}
                        style={[
                          styles.weekdayButton,
                          selected && styles.weekdayButtonActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.weekdayText,
                            selected && styles.weekdayTextActive,
                          ]}
                        >
                          {day.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* SAVE */}

            <Pressable
              style={styles.saveButton}
              onPress={() => void addHabit()}
            >
              <Text style={styles.saveButtonText}>Add Habit</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: NexaColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },

    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    screenContent: {
      paddingTop: 54,
      paddingBottom: 30,
    },

    /* HEADER */

    topBar: {
      paddingHorizontal: 20,
      marginBottom: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    headerTextArea: {
      flex: 1,
      paddingRight: 12,
    },

    brand: {
      fontSize: 14,
      fontWeight: "800",
      letterSpacing: 3,
      color: colors.accent,
    },

    title: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
      marginTop: 3,
    },

    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 5,
    },

    addCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      elevation: 4,
      shadowColor: colors.accent,
      shadowOpacity: 0.22,
      shadowRadius: 8,
      shadowOffset: {
        width: 0,
        height: 4,
      },
    },

    addCircleText: {
      color: colors.surface,
      fontSize: 28,
      fontWeight: "400",
      lineHeight: 30,
    },

    /* PERIOD */

    periodCard: {
      marginHorizontal: 16,
      marginBottom: 14,
      padding: 16,
      backgroundColor: colors.surface,
      borderRadius: 22,
    },

    periodHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    periodInfo: {
      flex: 1,
    },

    sectionTitle: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1,
    },

    periodText: {
      fontSize: 21,
      fontWeight: "800",
      color: colors.text,
      marginTop: 3,
    },

    customBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },

    customInput: {
      width: 82,
      height: 40,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 0,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.surface,
      textAlignVertical: "center",
    },

    applyButton: {
      height: 40,
      paddingHorizontal: 13,
      borderRadius: 12,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },

    applyText: {
      color: colors.surface,
      fontWeight: "800",
      fontSize: 13,
    },

    periodOptions: {
      gap: 8,
      marginTop: 14,
      paddingRight: 4,
    },

    periodChip: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 20,
      backgroundColor: colors.surfaceSecondary,
    },

    periodChipActive: {
      backgroundColor: colors.accent,
    },

    periodChipText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    periodChipTextActive: {
      color: colors.surface,
    },

    plannerActions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 14,
    },

    secondaryPlannerButton: {
      flex: 1,
      minHeight: 42,
      paddingHorizontal: 10,
      borderRadius: 13,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },

    secondaryPlannerButtonText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },

    primaryPlannerButton: {
      flex: 1.25,
      minHeight: 42,
      paddingHorizontal: 10,
      borderRadius: 13,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },

    primaryPlannerButtonText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.surface,
      textAlign: "center",
    },

    plannerRangeText: {
      marginTop: 9,
      fontSize: 10,
      fontWeight: "700",
      color: colors.textMuted,
      textAlign: "center",
    },

    /* BOARD */

    board: {
      marginHorizontal: 16,
      backgroundColor: colors.surface,
      borderRadius: 22,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
    },

    tableHeader: {
      height: HEADER_HEIGHT,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      position: "relative",
      overflow: "hidden",
    },

    fixedHabitHeader: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: HABIT_WIDTH,
      zIndex: 20,
      elevation: 20,
      justifyContent: "center",
      paddingHorizontal: 16,
      backgroundColor: colors.surfaceSecondary,
      borderRightWidth: 1,
      borderRightColor: colors.border,
    },

    fixedHeaderText: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1,
      color: colors.textSecondary,
    },

    dateHeaderScroll: {
      marginLeft: HABIT_WIDTH,
    },

    dateHeaderRow: {
      flexDirection: "row",
    },

    dateHeader: {
      width: CELL_WIDTH,
      height: HEADER_HEIGHT,
      justifyContent: "center",
      alignItems: "center",
      borderRightWidth: 1,
      borderRightColor: colors.border,
    },

    todayHeader: {
      backgroundColor: colors.accentSoft,
    },

    dayText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    dateText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.text,
      marginTop: 3,
    },

    tableBody: {
      position: "relative",
    },

    fixedHabitColumn: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: HABIT_WIDTH,
      zIndex: 20,
      elevation: 20,
      backgroundColor: colors.surfaceSecondary,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      overflow: "hidden",
    },

    habitRow: {
      height: ROW_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },

    habitEmoji: {
      width: 27,
      fontSize: 20,
      textAlign: "center",
      marginRight: 8,
    },

    habitName: {
      flex: 1,
      fontSize: 13,
      lineHeight: 17,
      fontWeight: "700",
      color: colors.text,
    },

    gridArea: {
      flex: 1,
      marginLeft: HABIT_WIDTH,
    },

    verticalGrid: {
      flex: 1,
    },

    gridRow: {
      height: ROW_HEIGHT,
      flexDirection: "row",
    },

    gridCell: {
      width: CELL_WIDTH,
      height: ROW_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },

    blankCell: {
      backgroundColor: colors.surfaceSecondary,
    },

    plannedDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.accent,
    },

    completedMark: {
      fontSize: 22,
      fontWeight: "900",
      color: colors.success,
    },

    missedMark: {
      fontSize: 22,
      fontWeight: "900",
      color: colors.danger,
    },

    /* CONSISTENCY GRAPH */

    graphCard: {
      marginHorizontal: 16,
      marginTop: 14,
      marginBottom: 14,
      padding: 16,
      backgroundColor: colors.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
    },

    graphHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },

    graphHeaderText: {
      flex: 1,
      paddingRight: 12,
    },

    graphTitle: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },

    graphSubtitle: {
      fontSize: 11,
      lineHeight: 17,
      color: colors.textSecondary,
      marginTop: 3,
    },

    averageBadge: {
      minWidth: 62,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 13,
      alignItems: "center",
      backgroundColor: colors.accentSoft,
    },

    averageValue: {
      fontSize: 16,
      fontWeight: "900",
      color: colors.accent,
    },

    averageLabel: {
      fontSize: 8,
      fontWeight: "700",
      color: colors.textSecondary,
      marginTop: 1,
    },

    graphCanvas: {
      height: 190,
      position: "relative",
      marginTop: 3,
    },

    graphScale: {
      position: "absolute",
      left: 0,
      top: 7,
      bottom: 20,
      justifyContent: "space-between",
      pointerEvents: "none",
    },

    graphScaleText: {
      fontSize: 9,
      color: colors.textMuted,
    },

    graphDates: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingLeft: 32,
      paddingRight: 2,
      marginTop: -2,
    },

    graphDateText: {
      fontSize: 9,
      fontWeight: "700",
      color: colors.textMuted,
    },

    emptyGraph: {
      minHeight: 120,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 20,
    },

    emptyGraphText: {
      textAlign: "center",
      fontSize: 12,
      lineHeight: 18,
      color: colors.textSecondary,
    },

    /* ADD HABIT */

    formPanel: {
      marginHorizontal: 16,
      marginTop: 12,
      padding: 16,
      backgroundColor: colors.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
    },

    formHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    formTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
    },

    formSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 3,
    },

    formCloseButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },

    formCloseText: {
      fontSize: 22,
      lineHeight: 23,
      color: colors.textSecondary,
    },

    habitInput: {
      width: "100%",
      height: 50,
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingHorizontal: 15,
      paddingVertical: 0,
      fontSize: 15,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      textAlignVertical: "center",
    },

    noGrowthAreaBox: {
      padding: 14,
      borderRadius: 14,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
    },

    noGrowthAreaText: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
    },

    growthAreaEmoji: {
      fontSize: 16,
      marginRight: 5,
    },

    emojiInput: {
      width: "100%",
      height: 44,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 0,
      fontSize: 17,
      color: colors.text,
      textAlignVertical: "center",
      marginBottom: 2,
    },

    timeInput: {
      width: "100%",
      height: 44,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 0,
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
      textAlignVertical: "center",
      marginBottom: 4,
    },

    timeHint: {
      fontSize: 10,
      lineHeight: 15,
      color: colors.textMuted,
      marginBottom: 12,
    },

    dateInputs: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
      marginBottom: 14,
    },

    dateInputBox: {
      flex: 1,
    },

    inputLabel: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.textSecondary,
      letterSpacing: 1,
      marginBottom: 6,
    },

    dayInput: {
      width: "100%",
      height: 44,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 0,
      fontSize: 15,
      color: colors.text,
      textAlignVertical: "center",
    },

    frequencyRow: {
      gap: 8,
      paddingBottom: 10,
    },

    frequencyChip: {
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 18,
      backgroundColor: colors.surfaceSecondary,
    },

    frequencyChipActive: {
      backgroundColor: colors.accent,
    },

    frequencyText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    frequencyTextActive: {
      color: colors.surface,
    },

    weekdaySection: {
      marginTop: 3,
    },

    weekdayRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    weekdayButton: {
      width: 42,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },

    weekdayButtonActive: {
      backgroundColor: colors.accent,
    },

    weekdayText: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    weekdayTextActive: {
      color: colors.surface,
    },

    saveButton: {
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.text,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 4,
    },

    saveButtonText: {
      color: colors.surface,
      fontSize: 14,
      fontWeight: "800",
    },
  });
