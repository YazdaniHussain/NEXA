import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

const STORAGE_KEYS = [
  "nexa_habits_v1",
  "nexa_habit_completions_v1",
  "nexa_planner_start_date_v1",
  "nexa_goals_v1",
  "nexa_mood_history_v1",
  "nexa_journal_entries_v1",
  "nexa_vision_reel_v1",
];

export default function DataScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [busy, setBusy] = useState(false);
  const [lastExportedAt, setLastExportedAt] = useState<string | null>(null);

  const collectData = async () => {
    const data: Record<string, unknown> = {};

    for (const key of STORAGE_KEYS) {
      try {
        const value = await AsyncStorage.getItem(key);

        if (value) {
          try {
            data[key] = JSON.parse(value);
          } catch {
            data[key] = value;
          }
        } else {
          data[key] = null;
        }
      } catch {
        data[key] = null;
      }
    }

    return data;
  };

  const exportData = async () => {
    if (busy) return;

    setBusy(true);

    try {
      const data = await collectData();

      const exportPayload = {
        app: "NEXA",
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        data,
      };

      const json = JSON.stringify(exportPayload, null, 2);
      const fileName = `NEXA-data-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;

      const file = new File(Paths.cache, fileName);

      if (file.exists) {
        file.delete();
      }

      file.create();
      file.write(json);

      setLastExportedAt(new Date().toLocaleString());

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert(
          "Export prepared",
          `Your NEXA data file was prepared successfully.\n\n${fileName}\n${json.length.toLocaleString()} characters`,
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Export your NEXA data",
        UTI: "public.json",
      });
    } catch (error) {
      console.log("Export error:", error);

      Alert.alert(
        "Export unavailable",
        "Something went wrong while preparing or sharing your NEXA data.",
      );
    } finally {
      setBusy(false);
    }
  };

  const clearLocalData = () => {
    Alert.alert(
      "Clear local data?",
      "This will remove locally stored NEXA information from this device. This action cannot be undone.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Clear data",
          style: "destructive",
          onPress: async () => {
            try {
              setBusy(true);

              await AsyncStorage.multiRemove(STORAGE_KEYS);
              setLastExportedAt(null);

              Alert.alert(
                "Data cleared",
                "Your locally stored NEXA data has been removed.",
              );
            } catch (error) {
              console.log("Clear data error:", error);

              Alert.alert(
                "Something went wrong",
                "Some local data could not be removed.",
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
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
            <Text style={styles.eyebrow}>NEXA • YOUR DATA</Text>

            <Text style={styles.title}>Data & Backup</Text>

            <Text style={styles.subtitle}>
              Keep your personal growth data organized, portable and under your
              control.
            </Text>
          </View>

          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        {/* DATA STATUS */}

        <View style={styles.statusCard}>
          <View style={styles.statusIcon}>
            <Text style={styles.statusEmoji}>💾</Text>
          </View>

          <View style={styles.statusContent}>
            <Text style={styles.statusTitle}>Local data is active</Text>

            <Text style={styles.statusText}>
              Your current NEXA information is stored on this device.
            </Text>
          </View>

          <View style={styles.localBadge}>
            <Text style={styles.localBadgeText}>LOCAL</Text>
          </View>
        </View>

        {/* EXPORT */}

        <Text style={styles.sectionLabel}>YOUR DATA</Text>

        <View style={styles.card}>
          <Pressable
            style={styles.actionRow}
            onPress={exportData}
            disabled={busy}
          >
            <View style={[styles.iconBox, styles.exportBox]}>
              <Text style={styles.icon}>📤</Text>
            </View>

            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>
                {busy ? "Preparing data..." : "Export my data"}
              </Text>

              <Text style={styles.rowSubtitle}>
                Prepare a portable copy of your NEXA information.
                {lastExportedAt ? `\\nLast exported: ${lastExportedAt}` : ""}
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={[styles.iconBox, styles.storageBox]}>
              <Text style={styles.icon}>📚</Text>
            </View>

            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>NEXA data categories</Text>

              <Text style={styles.rowSubtitle}>
                Habits • Goals • Mood • Journal • Visions • Preferences
              </Text>
            </View>
          </View>
        </View>

        {/* RESET */}

        <Text style={styles.sectionLabel}>DEVICE DATA</Text>

        <View style={styles.dangerCard}>
          <View style={styles.dangerTop}>
            <View style={styles.dangerIcon}>
              <Text style={styles.icon}>🧹</Text>
            </View>

            <View style={styles.dangerContent}>
              <Text style={styles.dangerTitle}>Clear local data</Text>

              <Text style={styles.dangerText}>
                Remove locally stored NEXA information from this device.
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.clearButton}
            onPress={clearLocalData}
            disabled={busy}
          >
            <Text style={styles.clearButtonText}>Clear local data</Text>
          </Pressable>
        </View>

        {/* PRIVACY */}

        <View style={styles.privacyCard}>
          <Text style={styles.privacyIcon}>🛡️</Text>

          <View style={styles.privacyContent}>
            <Text style={styles.privacyTitle}>Your data belongs to you.</Text>

            <Text style={styles.privacyText}>
              NEXA keeps your personal growth data on this device and keeps you
              in control of your information and backups.
            </Text>
          </View>
        </View>

        {/* FOOTER */}

        <Text style={styles.footer}>
          Organize your data.
          {"\n"}
          Understand your journey.
          {"\n"}
          Become your next self.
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
      fontSize: 32,
      lineHeight: 38,
      fontWeight: "900",
      color: colors.text,
    },

    subtitle: {
      marginTop: 6,
      maxWidth: 315,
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
      minHeight: 92,
      padding: 15,
      marginBottom: 25,
      borderRadius: 22,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      elevation: 2,
    },

    statusIcon: {
      width: 55,
      height: 55,
      borderRadius: 17,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    statusEmoji: {
      fontSize: 25,
    },

    statusContent: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 8,
    },

    statusTitle: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
    },

    statusText: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: colors.textMuted,
    },

    localBadge: {
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: isDark ? colors.surfaceSecondary : "#EEF8F3",
    },

    localBadgeText: {
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.8,
      color: isDark ? colors.success : "#2B9564",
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

    actionRow: {
      minHeight: 84,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    infoRow: {
      minHeight: 82,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    cloudBox: {
      backgroundColor: colors.accentSoft,
    },

    restoreBox: {
      backgroundColor: isDark ? colors.surfaceSecondary : "#E8F4FF",
    },

    exportBox: {
      backgroundColor: isDark ? colors.surfaceSecondary : "#FFF1DC",
    },

    storageBox: {
      backgroundColor: isDark ? colors.surfaceSecondary : "#EAF7F0",
    },

    icon: {
      fontSize: 20,
    },

    rowContent: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 8,
    },

    rowTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },

    rowSubtitle: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: colors.textMuted,
    },

    divider: {
      height: 1,
      marginLeft: 71,
      backgroundColor: colors.border,
    },

    arrow: {
      fontSize: 25,
      color: colors.textMuted,
    },

    soonBadge: {
      paddingHorizontal: 7,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
    },

    soonText: {
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.6,
      color: colors.textMuted,
    },

    dangerCard: {
      marginBottom: 25,
      padding: 16,
      borderRadius: 22,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: "#F0E6E8",
      elevation: 2,
    },

    dangerTop: {
      flexDirection: "row",
      alignItems: "center",
    },

    dangerIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: isDark ? colors.surfaceSecondary : "#FBECEF",
      alignItems: "center",
      justifyContent: "center",
    },

    dangerContent: {
      flex: 1,
      marginLeft: 12,
    },

    dangerTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: isDark ? colors.text : "#302328",
    },

    dangerText: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: isDark ? colors.textSecondary : "#8D7E82",
    },

    clearButton: {
      marginTop: 14,
      height: 43,
      borderRadius: 13,
      backgroundColor: isDark ? colors.surfaceSecondary : "#FBECEF",
      alignItems: "center",
      justifyContent: "center",
    },

    clearButtonText: {
      fontSize: 11,
      fontWeight: "900",
      color: isDark ? colors.danger : "#B34F61",
    },

    privacyCard: {
      flexDirection: "row",
      padding: 17,
      marginBottom: 22,
      borderRadius: 21,
      backgroundColor: isDark ? colors.surfaceSecondary : "#EEF8F3",
      borderWidth: 1,
      borderColor: isDark ? colors.border : "#D9EFE4",
    },

    privacyIcon: {
      fontSize: 22,
      marginRight: 11,
    },

    privacyContent: {
      flex: 1,
    },

    privacyTitle: {
      fontSize: 14,
      fontWeight: "900",
      color: isDark ? colors.success : "#255C45",
    },

    privacyText: {
      marginTop: 5,
      fontSize: 10,
      lineHeight: 16,
      color: isDark ? colors.textSecondary : "#547766",
    },

    footer: {
      textAlign: "center",
      fontSize: 10,
      lineHeight: 17,
      fontWeight: "700",
      color: colors.textMuted,
    },
  });
