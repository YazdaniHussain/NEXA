import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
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
import { supabase } from "../../utils/supabase";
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

export default function NexaBackupScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [busy, setBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const collectData = async () => {
    const data: Record<string, unknown> = {};

    for (const key of STORAGE_KEYS) {
      try {
        const value = await AsyncStorage.getItem(key);

        if (value === null) {
          data[key] = null;
          continue;
        }

        try {
          data[key] = JSON.parse(value);
        } catch {
          data[key] = value;
        }
      } catch {
        data[key] = null;
      }
    }

    return data;
  };

  const createBackup = async () => {
    if (busy) return;

    setBusy(true);

    try {
      const data = await collectData();

      const backupPayload = {
        app: "NEXA",
        backupVersion: 1,
        createdAt: new Date().toISOString(),
        data,
      };

      const json = JSON.stringify(backupPayload, null, 2);

      const fileName = `NEXA-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;

      const file = new File(Paths.cache, fileName);

      if (file.exists) {
        file.delete();
      }

      file.create();
      file.write(json);

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert(
          "Backup created",
          `Your NEXA backup was created successfully.\n\n${fileName}\n${json.length.toLocaleString()} characters`,
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Save your NEXA backup",
        UTI: "public.json",
      });
    } catch (error) {
      console.log("NEXA backup error:", error);

      Alert.alert(
        "Backup unavailable",
        "Something went wrong while creating your NEXA backup.",
      );
    } finally {
      setBusy(false);
    }
  };

  const syncToCloud = async () => {
    if (busy || cloudBusy) return;

    setCloudBusy(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        Alert.alert(
          "Sign in required",
          "Please sign in to your NEXA account before syncing your data.",
        );
        return;
      }

      const data = await collectData();
      const updatedAt = new Date().toISOString();

      const { error: syncError } = await supabase.from("nexa_user_data").upsert(
        {
          user_id: user.id,
          data: {
            app: "NEXA",
            cloudDataVersion: 1,
            data,
          },
          updated_at: updatedAt,
        },
        { onConflict: "user_id" },
      );

      if (syncError) throw syncError;

      setLastSyncedAt(new Date().toLocaleString());
      Alert.alert(
        "Cloud sync complete",
        "Your current NEXA data has been securely saved to your account.",
      );
    } catch (error) {
      console.log("Cloud sync error:", error);
      Alert.alert(
        "Cloud sync unavailable",
        "Your local NEXA data is still safe on this device. Nothing was deleted or replaced.",
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const restoreFromCloud = async () => {
    if (busy || cloudBusy) return;

    setCloudBusy(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        Alert.alert(
          "Sign in required",
          "Please sign in to your NEXA account before restoring cloud data.",
        );
        return;
      }

      const { data: cloudRow, error: cloudError } = await supabase
        .from("nexa_user_data")
        .select("data, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cloudError) throw cloudError;

      if (!cloudRow?.data) {
        Alert.alert(
          "No cloud backup found",
          "There is no NEXA cloud copy available for this account yet.",
        );
        return;
      }

      const cloudPayload = cloudRow.data as {
        app?: unknown;
        cloudDataVersion?: unknown;
        data?: unknown;
      };

      if (
        cloudPayload.app !== "NEXA" ||
        cloudPayload.cloudDataVersion !== 1 ||
        !cloudPayload.data ||
        typeof cloudPayload.data !== "object" ||
        Array.isArray(cloudPayload.data)
      ) {
        Alert.alert(
          "Cloud data unavailable",
          "The cloud copy is not a valid NEXA data backup.",
        );
        return;
      }

      const cloudData = cloudPayload.data as Record<string, unknown>;

      for (const key of STORAGE_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(cloudData, key)) {
          Alert.alert(
            "Cloud data unavailable",
            "The cloud copy is incomplete and was not restored.",
          );
          return;
        }
      }

      const cloudUpdatedAt = cloudRow.updated_at
        ? new Date(cloudRow.updated_at).toLocaleString()
        : "unknown";

      setCloudBusy(false);

      Alert.alert(
        "Restore from cloud?",
        `Your current local NEXA data will be replaced by the cloud copy last updated ${cloudUpdatedAt}.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore",
            style: "destructive",
            onPress: async () => {
              const localSnapshot: Record<string, string | null> = {};

              try {
                for (const key of STORAGE_KEYS) {
                  localSnapshot[key] = await AsyncStorage.getItem(key);
                }

                const valuesToSet: [string, string][] = [];
                const keysToRemove: string[] = [];

                for (const key of STORAGE_KEYS) {
                  const value = cloudData[key];
                  if (value === null || value === undefined) {
                    keysToRemove.push(key);
                  } else {
                    valuesToSet.push([key, JSON.stringify(value)]);
                  }
                }

                if (valuesToSet.length > 0)
                  await AsyncStorage.multiSet(valuesToSet);
                if (keysToRemove.length > 0)
                  await AsyncStorage.multiRemove(keysToRemove);

                Alert.alert(
                  "Cloud restore complete",
                  "Your NEXA data has been restored from your cloud copy.",
                );
              } catch (error) {
                console.log("Cloud restore error:", error);

                try {
                  const rollbackSet: [string, string][] = [];
                  const rollbackRemove: string[] = [];

                  for (const key of STORAGE_KEYS) {
                    const value = localSnapshot[key];
                    if (value === null) rollbackRemove.push(key);
                    else if (value !== undefined)
                      rollbackSet.push([key, value]);
                  }

                  if (rollbackSet.length > 0)
                    await AsyncStorage.multiSet(rollbackSet);
                  if (rollbackRemove.length > 0)
                    await AsyncStorage.multiRemove(rollbackRemove);
                } catch (rollbackError) {
                  console.log("Cloud restore rollback error:", rollbackError);
                }

                Alert.alert(
                  "Cloud restore unavailable",
                  "The cloud data could not be restored. Your local NEXA data was kept safe.",
                );
              }
            },
          },
        ],
      );
    } catch (error) {
      console.log("Cloud restore error:", error);
      Alert.alert(
        "Cloud restore unavailable",
        "Your local NEXA data is still safe on this device. Nothing was deleted or replaced.",
      );
    } finally {
      setCloudBusy(false);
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
            <Text style={styles.title}>Backup</Text>
            <Text style={styles.subtitle}>
              Keep a complete copy of your personal growth data under your
              control.
            </Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Text style={styles.heroIconText}>☁️</Text>
          </View>

          <Text style={styles.heroTitle}>Protect your NEXA journey</Text>

          <Text style={styles.heroText}>
            Create a portable backup containing the NEXA data already stored on
            this device.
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
          onPress={createBackup}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.background} />
          ) : (
            <>
              <Text style={styles.primaryButtonIcon}>↓</Text>
              <Text style={styles.primaryButtonText}>Create Backup</Text>
            </>
          )}
        </Pressable>

        <View style={styles.infoCard}>
          <Text style={styles.infoIcon}>🔒</Text>

          <View style={styles.infoBody}>
            <Text style={styles.infoTitle}>Local backup</Text>
            <Text style={styles.infoText}>
              Your backup file is created from the data stored locally on this
              device. You stay in control of where the backup is saved.
            </Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>CLOUD BACKUP</Text>

        <View style={styles.cloudCard}>
          <Pressable
            style={styles.cloudAction}
            onPress={syncToCloud}
            disabled={busy || cloudBusy}
          >
            <View style={styles.cloudActionIcon}>
              <Text style={styles.cloudActionIconText}>☁️</Text>
            </View>
            <View style={styles.cloudActionBody}>
              <Text style={styles.cloudActionTitle}>
                {cloudBusy ? "Working..." : "Sync to cloud"}
              </Text>
              <Text style={styles.cloudActionText}>
                Save your current NEXA data securely to your account.
                {lastSyncedAt ? `\nLast synced: ${lastSyncedAt}` : ""}
              </Text>
            </View>
            <Text style={styles.cloudArrow}>›</Text>
          </Pressable>

          <View style={styles.cloudDivider} />

          <Pressable
            style={styles.cloudAction}
            onPress={restoreFromCloud}
            disabled={busy || cloudBusy}
          >
            <View style={styles.restoreActionIcon}>
              <Text style={styles.cloudActionIconText}>↻</Text>
            </View>
            <View style={styles.cloudActionBody}>
              <Text style={styles.cloudActionTitle}>Restore from cloud</Text>
              <Text style={styles.cloudActionText}>
                Bring your saved cloud copy back to this device after
                confirmation.
              </Text>
            </View>
            <Text style={styles.cloudArrow}>›</Text>
          </Pressable>

          <View style={styles.cloudDivider} />

          <Pressable
            style={styles.cloudAction}
            onPress={() => router.push("/nexa-restore")}
            disabled={busy || cloudBusy}
          >
            <View style={styles.restoreActionIcon}>
              <Text style={styles.cloudActionIconText}>📄</Text>
            </View>
            <View style={styles.cloudActionBody}>
              <Text style={styles.cloudActionTitle}>Restore backup file</Text>
              <Text style={styles.cloudActionText}>
                Restore a NEXA JSON backup saved on your device.
              </Text>
            </View>
            <Text style={styles.cloudArrow}>›</Text>
          </Pressable>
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

    sectionLabel: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.4,
      marginTop: 4,
      marginBottom: 9,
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

    cloudCard: {
      borderRadius: 21,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginBottom: 8,
    },

    cloudAction: {
      minHeight: 86,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    cloudActionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    restoreActionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: isDark ? colors.surfaceSecondary : "#E8F4FF",
      alignItems: "center",
      justifyContent: "center",
    },

    cloudActionIconText: {
      fontSize: 20,
    },

    cloudActionBody: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 8,
    },

    cloudActionTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
    },

    cloudActionText: {
      color: colors.textMuted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 4,
    },

    cloudArrow: {
      fontSize: 25,
      color: colors.textMuted,
    },

    cloudDivider: {
      height: 1,
      marginLeft: 71,
      backgroundColor: colors.border,
    },

    footer: {
      color: colors.textMuted,
      textAlign: "center",
      fontSize: 10,
      lineHeight: 16,
      marginTop: 24,
    },
  });
