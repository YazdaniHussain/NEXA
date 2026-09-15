import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
    ActivityIndicator,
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
] as const;

type StorageKey = (typeof STORAGE_KEYS)[number];

type BackupPayload = {
  app: string;
  backupVersion: number;
  createdAt: string;
  data: Partial<Record<StorageKey, unknown>>;
};

export default function NexaRestoreScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [busy, setBusy] = useState(false);

  const validateBackup = (value: unknown): BackupPayload => {
    if (!value || typeof value !== "object") {
      throw new Error("Invalid backup format.");
    }

    const backup = value as Partial<BackupPayload>;

    if (backup.app !== "NEXA") {
      throw new Error("This is not a NEXA backup file.");
    }

    if (backup.backupVersion !== 1) {
      throw new Error("This backup version is not supported.");
    }

    if (!backup.createdAt || typeof backup.createdAt !== "string") {
      throw new Error("The backup date is missing.");
    }

    if (!backup.data || typeof backup.data !== "object") {
      throw new Error("Backup data is missing.");
    }

    const data = backup.data as Record<string, unknown>;

    for (const key of STORAGE_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) {
        throw new Error(`Backup is missing required data: ${key}`);
      }
    }

    return {
      app: backup.app,
      backupVersion: backup.backupVersion,
      createdAt: backup.createdAt,
      data: backup.data,
    };
  };

  const applyBackup = async (backup: BackupPayload) => {
    const data = backup.data as Record<StorageKey, unknown>;

    const keysToRemove: StorageKey[] = [];
    const entriesToRestore: [string, string][] = [];

    for (const key of STORAGE_KEYS) {
      const value = data[key];

      if (value === null || value === undefined) {
        keysToRemove.push(key);
        continue;
      }

      entriesToRestore.push([key, JSON.stringify(value)]);
    }

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }

    if (entriesToRestore.length > 0) {
      await AsyncStorage.multiSet(entriesToRestore);
    }
  };

  const restoreBackup = async () => {
    if (busy) return;

    setBusy(true);

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const selectedFile = result.assets[0];
      const file = new File(selectedFile.uri);

      let backup: BackupPayload;

      try {
        const text = file.textSync();
        const parsed = JSON.parse(text);
        backup = validateBackup(parsed);
      } catch (error) {
        console.log("NEXA restore validation error:", error);

        Alert.alert(
          "Invalid backup",
          "This file is not a valid NEXA backup created by NEXA.",
        );
        return;
      }

      const backupDate = new Date(backup.createdAt);

      const formattedDate = Number.isNaN(backupDate.getTime())
        ? backup.createdAt
        : backupDate.toLocaleString();

      Alert.alert(
        "Restore NEXA backup?",
        `This will replace the current NEXA data with the selected backup.\n\nBackup created:\n${formattedDate}\n\nYour current local NEXA data will be replaced.`,
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Restore",
            style: "destructive",
            onPress: async () => {
              try {
                await applyBackup(backup);

                Alert.alert(
                  "Restore complete",
                  "Your NEXA backup has been restored successfully.",
                  [
                    {
                      text: "OK",
                      onPress: () => router.back(),
                    },
                  ],
                );
              } catch (error) {
                console.log("NEXA restore error:", error);

                Alert.alert(
                  "Restore failed",
                  "Something went wrong while restoring your NEXA backup. Your current data may not have been fully replaced.",
                );
              }
            },
          },
        ],
      );
    } catch (error) {
      console.log("NEXA restore picker error:", error);

      Alert.alert(
        "Restore unavailable",
        "Something went wrong while selecting your NEXA backup.",
      );
    } finally {
      setBusy(false);
    }
  };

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
            <Text style={styles.eyebrow}>NEXA • YOUR DATA</Text>
            <Text style={styles.title}>Restore</Text>
            <Text style={styles.subtitle}>
              Bring a previously created NEXA backup back onto this device.
            </Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Text style={styles.heroIconText}>↩️</Text>
          </View>

          <Text style={styles.heroTitle}>Restore your NEXA journey</Text>

          <Text style={styles.heroText}>
            Select a NEXA backup file from your device. NEXA will verify the
            backup before restoring it.
          </Text>

          <View style={styles.dataList}>
            <DataRow label="Habits & completion history" styles={styles} />
            <DataRow label="Planner information" styles={styles} />
            <DataRow label="Goals & progress" styles={styles} />
            <DataRow label="Mood history" styles={styles} />
            <DataRow label="Journal entries" styles={styles} />
            <DataRow label="Vision Reel data" styles={styles} />
          </View>
        </View>

        <Pressable
          style={[styles.primaryButton, busy && styles.buttonDisabled]}
          onPress={restoreBackup}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.background} />
          ) : (
            <>
              <Text style={styles.primaryButtonIcon}>↩</Text>
              <Text style={styles.primaryButtonText}>Choose Backup</Text>
            </>
          )}
        </Pressable>

        <View style={styles.warningCard}>
          <Text style={styles.warningIcon}>⚠️</Text>

          <View style={styles.warningBody}>
            <Text style={styles.warningTitle}>Before restoring</Text>
            <Text style={styles.warningText}>
              Restoring replaces the current NEXA data on this device with the
              selected backup. Make a fresh backup first if you want to keep
              your current data.
            </Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoIcon}>🔒</Text>

          <View style={styles.infoBody}>
            <Text style={styles.infoTitle}>Local restore</Text>
            <Text style={styles.infoText}>
              Your backup is read directly from the file you select. NEXA does
              not upload it to a cloud service.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          Your data. Your backup. Your control.
          {"\n"}
          NEXA • Become your next self.
        </Text>
      </ScrollView>
    </View>
  );
}

function DataRow({
  label,
  styles,
}: {
  label: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.dataRow}>
      <View style={styles.checkCircle}>
        <Text style={styles.checkText}>✓</Text>
      </View>

      <Text style={styles.dataRowText}>{label}</Text>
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
      paddingTop: 54,
      paddingHorizontal: 18,
      paddingBottom: 50,
    },

    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 22,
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

    headerText: {
      flex: 1,
      paddingHorizontal: 12,
    },

    eyebrow: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.4,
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

    heroCard: {
      borderRadius: 27,
      padding: 20,
      marginBottom: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 2,
    },

    heroIcon: {
      width: 58,
      height: 58,
      borderRadius: 20,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 15,
    },

    heroIconText: {
      fontSize: 28,
    },

    heroTitle: {
      color: colors.text,
      fontSize: 22,
      lineHeight: 28,
      fontWeight: "900",
    },

    heroText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 7,
      marginBottom: 17,
    },

    dataList: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 13,
    },

    dataRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 10,
    },

    checkCircle: {
      width: 23,
      height: 23,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 9,
    },

    checkText: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: "900",
    },

    dataRowText: {
      flex: 1,
      color: colors.text,
      fontSize: 11,
      fontWeight: "700",
    },

    primaryButton: {
      minHeight: 58,
      borderRadius: 19,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      marginBottom: 15,
      elevation: 2,
    },

    buttonDisabled: {
      opacity: 0.65,
    },

    primaryButtonIcon: {
      color: colors.background,
      fontSize: 22,
      fontWeight: "900",
      marginRight: 9,
    },

    primaryButtonText: {
      color: colors.background,
      fontSize: 14,
      fontWeight: "900",
    },

    warningCard: {
      flexDirection: "row",
      borderRadius: 21,
      padding: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 15,
    },

    warningIcon: {
      fontSize: 21,
      marginRight: 11,
    },

    warningBody: {
      flex: 1,
    },

    warningTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
    },

    warningText: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 4,
    },

    infoCard: {
      flexDirection: "row",
      borderRadius: 21,
      padding: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 15,
    },

    infoIcon: {
      fontSize: 22,
      marginRight: 11,
    },

    infoBody: {
      flex: 1,
    },

    infoTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
    },

    infoText: {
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
