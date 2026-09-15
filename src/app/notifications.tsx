import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";
const NOTIFICATION_SETTINGS_KEY = "nexa_notification_settings_v1";
const ANDROID_NOTIFICATION_CHANNEL_ID = "nexa-reminders";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type NotificationSetting = {
  id: string;
  icon: string;
  title: string;
  description: string;
  enabled: boolean;
};

const DEFAULT_SETTINGS: NotificationSetting[] = [
  {
    id: "habits",
    icon: "🎯",
    title: "Habit reminders",
    description: "Remind me when it is time for a scheduled habit.",
    enabled: true,
  },
  {
    id: "goals",
    icon: "🏆",
    title: "Goal reminders",
    description: "Keep important goals visible and actionable.",
    enabled: true,
  },
  {
    id: "journal",
    icon: "📖",
    title: "Journal prompts",
    description: "Gentle prompts to help capture your day.",
    enabled: false,
  },
  {
    id: "mindset",
    icon: "✨",
    title: "Mindset reminders",
    description: "Occasional positive reminders for your journey.",
    enabled: true,
  },
  {
    id: "weekly",
    icon: "📊",
    title: "Weekly review",
    description: "A weekly summary of your consistency and growth.",
    enabled: true,
  },
];

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [settings, setSettings] =
    useState<NotificationSetting[]>(DEFAULT_SETTINGS);

  useEffect(() => {
    let mounted = true;

    const loadNotifications = async () => {
      try {
        const savedSettings = await AsyncStorage.getItem(
          NOTIFICATION_SETTINGS_KEY,
        );

        if (!mounted) return;

        if (savedSettings) {
          try {
            const parsed = JSON.parse(savedSettings) as NotificationSetting[];
            if (Array.isArray(parsed)) {
              setSettings(
                DEFAULT_SETTINGS.map((item) => {
                  const saved = parsed.find((entry) => entry.id === item.id);
                  return saved
                    ? { ...item, enabled: Boolean(saved.enabled) }
                    : item;
                }),
              );
            }
          } catch {
            setSettings(DEFAULT_SETTINGS);
          }
        }
      } catch (error) {
        console.log("Failed to load notification settings:", error);
      }
    };

    void loadNotifications();

    return () => {
      mounted = false;
    };
  }, []);

  const saveSettings = async (nextSettings: NotificationSetting[]) => {
    setSettings(nextSettings);

    try {
      await AsyncStorage.setItem(
        NOTIFICATION_SETTINGS_KEY,
        JSON.stringify(nextSettings),
      );
    } catch (error) {
      console.log("Failed to save notification settings:", error);
    }
  };

  const toggleSetting = async (id: string) => {
    const nextSettings = settings.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item,
    );

    await saveSettings(nextSettings);
  };

  const enabledCount = settings.filter((item) => item.enabled).length;

  const sendTestNotification = async () => {
    try {
      const currentPermissions = await Notifications.getPermissionsAsync();
      let status = currentPermissions.status;

      if (status !== "granted") {
        const requested = await Notifications.requestPermissionsAsync();
        status = requested.status;
      }

      if (status !== "granted") {
        console.log("Notification permission was not granted.");
        return;
      }

      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(
          ANDROID_NOTIFICATION_CHANNEL_ID,
          {
            name: "NEXA Reminders",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            sound: "default",
          },
        );
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "NEXA is working 🔔",
          body: "Your phone notifications are connected successfully.",
          sound: "default",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 5,
          repeats: false,
          ...(Platform.OS === "android"
            ? { channelId: ANDROID_NOTIFICATION_CHANNEL_ID }
            : {}),
        },
      });
    } catch (error) {
      console.log("Failed to schedule test notification:", error);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER */}

        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>NEXA • REMINDERS</Text>

            <Text style={styles.title}>Notifications</Text>

            <Text style={styles.subtitle}>
              Let NEXA remind you about the things that matter.
            </Text>
          </View>

          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        {/* STATUS */}

        <View style={styles.statusCard}>
          <View style={styles.statusIcon}>
            <Text style={styles.statusEmoji}>🔔</Text>
          </View>

          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>Your reminders</Text>

            <Text style={styles.statusSubtitle}>
              {enabledCount} of {settings.length} reminder types enabled
              {" • Preferences saved"}
            </Text>
          </View>

          <View style={styles.statusDot} />
        </View>

        {/* SETTINGS */}

        <Text style={styles.sectionLabel}>REMINDER TYPES</Text>

        <View style={styles.card}>
          {settings.map((item, index) => (
            <View key={item.id}>
              <View style={styles.settingRow}>
                <View style={styles.iconBox}>
                  <Text style={styles.icon}>{item.icon}</Text>
                </View>

                <View style={styles.settingText}>
                  <Text style={styles.settingTitle}>{item.title}</Text>

                  <Text style={styles.settingDescription}>
                    {item.description}
                  </Text>
                </View>

                <Switch
                  value={item.enabled}
                  onValueChange={() => toggleSetting(item.id)}
                  trackColor={{
                    false: colors.border,
                    true: colors.accentSoft,
                  }}
                  thumbColor={item.enabled ? colors.accent : colors.surface}
                />
              </View>

              {index < settings.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </View>

        {/* NOTIFICATION STATUS */}

        <Text style={styles.sectionLabel}>NOTIFICATION STATUS</Text>

        <View style={styles.testCard}>
          <View style={styles.testText}>
            <Text style={styles.testTitle}>
              Notification preferences are ready.
            </Text>

            <Text style={styles.testDescription}>
              NEXA is saving your reminder choices on this device. Tap the test
              button to send a real notification to this phone.
            </Text>
          </View>

          <Pressable style={styles.testButton} onPress={sendTestNotification}>
            <Text style={styles.testButtonText}>TEST</Text>
          </Pressable>
        </View>

        {/* SMART NOTIFICATIONS */}

        <Text style={styles.sectionLabel}>SMART NOTIFICATIONS</Text>

        <View style={styles.smartCard}>
          <View style={styles.smartIcon}>
            <Text>🧠</Text>
          </View>

          <Text style={styles.smartTitle}>
            NEXA can eventually learn your patterns.
          </Text>

          <Text style={styles.smartText}>
            Future versions can use your habits, goals, mood and consistency
            patterns to suggest useful reminders at the right moments.
          </Text>

          <View style={styles.comingSoon}>
            <Text style={styles.comingSoonText}>COMING SOON</Text>
          </View>
        </View>

        {/* PRIVACY NOTE */}

        <View style={styles.privacyCard}>
          <Text style={styles.privacyIcon}>🔒</Text>

          <View style={styles.privacyText}>
            <Text style={styles.privacyTitle}>
              Your reminders, your control.
            </Text>

            <Text style={styles.privacyDescription}>
              You choose what NEXA is allowed to remind you about. These
              settings can be changed anytime.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          Build consistency. Protect your attention.
        </Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: NexaColors, isDark: boolean) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingTop: 58,
      paddingHorizontal: 18,
      paddingBottom: 50,
    },

    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 23,
    },

    headerText: {
      flex: 1,
      paddingRight: 10,
    },

    eyebrow: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1.5,
      color: colors.accent,
      marginBottom: 6,
    },

    title: {
      fontSize: 34,
      fontWeight: "900",
      color: colors.text,
    },

    subtitle: {
      marginTop: 6,
      maxWidth: 310,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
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
      lineHeight: 35,
      color: colors.textSecondary,
      marginTop: -3,
    },

    statusCard: {
      minHeight: 82,
      paddingHorizontal: 15,
      paddingVertical: 13,
      marginBottom: 25,
      borderRadius: 21,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      elevation: 2,
    },

    statusIcon: {
      width: 50,
      height: 50,
      borderRadius: 16,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    statusEmoji: {
      fontSize: 23,
    },

    statusText: {
      flex: 1,
      marginLeft: 12,
    },

    statusTitle: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
    },

    statusSubtitle: {
      marginTop: 3,
      fontSize: 11,
      color: colors.textMuted,
    },

    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.success,
    },

    sectionLabel: {
      marginBottom: 9,
      marginLeft: 5,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.3,
      color: colors.textMuted,
    },

    card: {
      marginBottom: 25,
      borderRadius: 22,
      backgroundColor: colors.surface,
      overflow: "hidden",
      elevation: 2,
    },

    settingRow: {
      minHeight: 88,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    iconBox: {
      width: 43,
      height: 43,
      borderRadius: 14,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },

    icon: {
      fontSize: 20,
    },

    settingText: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 10,
    },

    settingTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },

    settingDescription: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
    },

    divider: {
      height: 1,
      marginLeft: 70,
      backgroundColor: colors.border,
    },

    testCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      marginBottom: 25,
      borderRadius: 22,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },

    testText: {
      flex: 1,
      paddingRight: 12,
    },

    testTitle: {
      fontSize: 14,
      fontWeight: "900",
      color: colors.text,
    },

    testDescription: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
    },

    testButton: {
      minWidth: 68,
      height: 40,
      paddingHorizontal: 14,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
    },

    testButtonDisabled: {
      opacity: 0.45,
    },

    readyBadge: {
      minWidth: 62,
      height: 34,
      paddingHorizontal: 10,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentSoft,
    },

    readyBadgeText: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.8,
      color: colors.accent,
    },

    testButtonText: {
      fontSize: 12,
      fontWeight: "900",
      color: colors.accentText,
    },

    smartCard: {
      padding: 20,
      marginBottom: 17,
      borderRadius: 23,
      backgroundColor: isDark ? colors.surfaceSecondary : "#19191F",
    },

    smartIcon: {
      width: 43,
      height: 43,
      borderRadius: 14,
      backgroundColor: isDark ? colors.border : "#2C2B38",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 13,
    },

    smartTitle: {
      fontSize: 19,
      lineHeight: 25,
      fontWeight: "900",
      color: "#FFFFFF",
    },

    smartText: {
      marginTop: 8,
      fontSize: 12,
      lineHeight: 18,
      color: isDark ? colors.textSecondary : "#C3C3CF",
    },

    comingSoon: {
      alignSelf: "flex-start",
      marginTop: 15,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: isDark ? colors.accentSoft : "#302E48",
    },

    comingSoonText: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
      color: isDark ? colors.accent : "#BDB8FF",
    },

    privacyCard: {
      flexDirection: "row",
      padding: 16,
      marginBottom: 25,
      borderRadius: 20,
      backgroundColor: isDark ? colors.surfaceSecondary : "#EEF8F3",
      borderWidth: 1,
      borderColor: isDark ? colors.border : "#D9EFE4",
    },

    privacyIcon: {
      fontSize: 21,
      marginRight: 11,
    },

    privacyText: {
      flex: 1,
    },

    privacyTitle: {
      fontSize: 13,
      fontWeight: "900",
      color: isDark ? colors.success : "#255C45",
    },

    privacyDescription: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 16,
      color: isDark ? colors.textSecondary : "#547766",
    },

    footer: {
      textAlign: "center",
      fontSize: 10,
      fontWeight: "700",
      color: colors.textMuted,
    },
  });
