import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import { supabase } from "../../utils/supabase";
import { useNexaTheme } from "../constants/NexaTheme";

const PROFILE_STORAGE_KEY = "nexa_account_profile_v1";
const HABITS_STORAGE_KEY = "nexa_habits_v1";
const COMPLETIONS_STORAGE_KEY = "nexa_habit_completions_v1";
const PLANNER_START_DATE_KEY = "nexa_planner_start_date_v1";

const AVATARS = [
  { id: "m1", group: "Men", emoji: "🧑🏻‍💻", label: "Creator" },
  { id: "m2", group: "Men", emoji: "👨🏽‍🎨", label: "Artist" },
  { id: "m3", group: "Men", emoji: "👨🏻‍💼", label: "Professional" },
  { id: "m4", group: "Men", emoji: "👨🏿‍🎧", label: "Listener" },
  { id: "m5", group: "Men", emoji: "👨🏼‍🚀", label: "Explorer" },
  { id: "m6", group: "Men", emoji: "👨🏻‍🦱", label: "Classic" },
  { id: "f1", group: "Women", emoji: "👩🏻‍💻", label: "Creator" },
  { id: "f2", group: "Women", emoji: "👩🏽‍🎨", label: "Artist" },
  { id: "f3", group: "Women", emoji: "👩🏻‍💼", label: "Professional" },
  { id: "f4", group: "Women", emoji: "👩🏿‍🎧", label: "Listener" },
  { id: "f5", group: "Women", emoji: "👩🏼‍🚀", label: "Explorer" },
  { id: "f6", group: "Women", emoji: "👩🏻‍🦱", label: "Classic" },
] as const;

type AvatarId = (typeof AVATARS)[number]["id"];

type Profile = {
  displayName: string;
  bio: string;
  photoUri: string | null;
  avatarId: AvatarId;
};

type Habit = {
  id: number;
  startDay?: number;
  endDay?: number;
  startDate?: string;
  endDate?: string;
  frequency?: string;
  weekdays?: number[];
  repeatEvery?: number;
};

type CompletionData = Record<string, number[]>;

const DEFAULT_PROFILE: Profile = {
  displayName: "NEXA Member",
  bio: "Building consistency, one day at a time.",
  photoUri: null,
  avatarId: "m1",
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const parseDateKey = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const getDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isHabitScheduledOnDate = (
  habit: Habit,
  date: Date,
  plannerStartDate: Date,
) => {
  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  const permanentStart = habit.startDate
    ? parseDateKey(habit.startDate)
    : addDays(plannerStartDate, Math.max(0, (habit.startDay ?? 1) - 1));
  const permanentEnd = habit.endDate
    ? parseDateKey(habit.endDate)
    : addDays(plannerStartDate, Math.max(0, (habit.endDay ?? 30) - 1));

  permanentStart.setHours(0, 0, 0, 0);
  permanentEnd.setHours(0, 0, 0, 0);

  if (dateOnly < permanentStart || dateOnly > permanentEnd) return false;

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency === "weekly" ||
    frequency.includes("weekly") ||
    frequency.includes("selected") ||
    frequency.includes("weekday")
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
      (dateOnly.getTime() - permanentStart.getTime()) / 86400000,
    );
    return difference >= 0 && difference % interval === 0;
  }

  return true;
};

const hexToRgb = (hex: string) => {
  const clean = hex.replace("#", "");
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((part) => part + part)
          .join("")
      : clean;
  const value = Number.parseInt(normalized, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
};

const mixHex = (first: string, second: string, amount: number) => {
  const a = hexToRgb(first);
  const b = hexToRgb(second);
  const t = Math.max(0, Math.min(1, amount));
  const channel = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${channel(a.r, b.r).toString(16).padStart(2, "0")}${channel(a.g, b.g)
    .toString(16)
    .padStart(2, "0")}${channel(a.b, b.b).toString(16).padStart(2, "0")}`;
};

export default function MyAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accentName, isDark } = useNexaTheme();

  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profileDraft, setProfileDraft] = useState<Profile>(DEFAULT_PROFILE);
  const [stats, setStats] = useState({
    streak: 0,
    consistency: 0,
    completions: 0,
  });

  const edgeBackground = useMemo(
    () => mixHex(colors.accent, "#000000", 0.48),
    [colors.accent, isDark],
  );

  const centerBackground = useMemo(
    () =>
      isDark
        ? mixHex(colors.accent, "#000000", 0.92)
        : mixHex(colors.accent, "#FFFFFF", 0.96),
    [colors.accent, isDark],
  );

  const profileShadow = isDark ? "#000000" : colors.accent;
  const selectedAvatar =
    AVATARS.find((item) => item.id === profile.avatarId) ?? AVATARS[0];
  const isAuthenticated = Boolean(email);

  const loadProfileAndStats = async () => {
    try {
      const [savedProfile, savedHabits, savedCompletions, savedPlannerStart] =
        await Promise.all([
          AsyncStorage.getItem(PROFILE_STORAGE_KEY),
          AsyncStorage.getItem(HABITS_STORAGE_KEY),
          AsyncStorage.getItem(COMPLETIONS_STORAGE_KEY),
          AsyncStorage.getItem(PLANNER_START_DATE_KEY),
        ]);

      if (savedProfile) {
        try {
          const parsed = JSON.parse(savedProfile) as Partial<Profile>;
          const validAvatar = AVATARS.some(
            (item) => item.id === parsed.avatarId,
          );
          setProfile({
            ...DEFAULT_PROFILE,
            ...parsed,
            avatarId: validAvatar
              ? (parsed.avatarId as AvatarId)
              : DEFAULT_PROFILE.avatarId,
          });
        } catch {
          setProfile(DEFAULT_PROFILE);
        }
      }

      let habits: Habit[] = [];
      let completionData: CompletionData = {};

      if (savedHabits) {
        try {
          const parsed = JSON.parse(savedHabits);
          if (Array.isArray(parsed)) habits = parsed;
        } catch {
          habits = [];
        }
      }

      if (savedCompletions) {
        try {
          const parsed = JSON.parse(savedCompletions);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            completionData = parsed as CompletionData;
          }
        } catch {
          completionData = {};
        }
      }

      const plannerStart =
        savedPlannerStart && /^\d{4}-\d{2}-\d{2}$/.test(savedPlannerStart)
          ? parseDateKey(savedPlannerStart)
          : new Date();
      plannerStart.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const earliestCandidates = habits
        .map((habit) => habit.startDate)
        .filter((value): value is string =>
          Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value)),
        )
        .concat(
          Object.keys(completionData).filter((key) =>
            /^\d{4}-\d{2}-\d{2}$/.test(key),
          ),
        )
        .sort();

      const earliest = earliestCandidates[0]
        ? parseDateKey(earliestCandidates[0])
        : plannerStart;
      earliest.setHours(0, 0, 0, 0);

      let consistencyTotal = 0;
      let consistencyDays = 0;
      let completionsTotal = 0;
      const activeDates = new Set<string>();

      for (
        let cursor = new Date(earliest);
        cursor <= today;
        cursor = addDays(cursor, 1)
      ) {
        const dateKey = getDateKey(cursor);
        const scheduled = habits.filter((habit) =>
          isHabitScheduledOnDate(habit, cursor, plannerStart),
        );

        if (scheduled.length > 0) {
          const completed = scheduled.filter((habit) =>
            completionData[dateKey]?.includes(habit.id),
          ).length;
          consistencyTotal += (completed / scheduled.length) * 100;
          consistencyDays += 1;
          completionsTotal += completed;
          if (completed > 0) activeDates.add(dateKey);
        }
      }

      let streak = 0;
      for (let cursor = new Date(today); ; cursor = addDays(cursor, -1)) {
        const dateKey = getDateKey(cursor);
        if (!activeDates.has(dateKey)) break;
        streak += 1;
      }

      setStats({
        streak,
        consistency: consistencyDays
          ? Math.round(consistencyTotal / consistencyDays)
          : 0,
        completions: completionsTotal,
      });
    } catch (error) {
      console.log("Failed to load NEXA profile data:", error);
    }
  };

  useEffect(() => {
    let mounted = true;

    const loadAccount = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;
        if (error) {
          console.log("Failed to load NEXA account:", error);
          setEmail(null);
        } else {
          setEmail(data.user?.email ?? null);
        }
      } catch (error) {
        console.log("Failed to load NEXA account:", error);
        if (mounted) setEmail(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadAccount();
    void loadProfileAndStats();

    return () => {
      mounted = false;
    };
  }, []);

  const saveProfile = async () => {
    try {
      const nextProfile = {
        ...profileDraft,
        displayName:
          profileDraft.displayName.trim() || DEFAULT_PROFILE.displayName,
        bio: profileDraft.bio.trim() || DEFAULT_PROFILE.bio,
      };
      await AsyncStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify(nextProfile),
      );
      setProfile(nextProfile);
      setProfileModalVisible(false);
    } catch (error) {
      console.log("Failed to save NEXA profile:", error);
      Alert.alert(
        "Could not save profile",
        "Your profile changes could not be saved. Please try again.",
      );
    }
  };

  const choosePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo permission needed",
        "Please allow NEXA to access your photos.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
      allowsMultipleSelection: false,
    });

    if (result.canceled || !result.assets?.length) return;

    setProfileDraft((current) => ({
      ...current,
      photoUri: result.assets[0].uri,
      avatarId: current.avatarId,
    }));
  };

  const selectAvatar = (avatarId: AvatarId) => {
    setProfileDraft((current) => ({ ...current, avatarId, photoUri: null }));
  };

  const openProfileEditor = () => {
    setProfileDraft(profile);
    setProfileModalVisible(true);
  };

  const resetPasswordForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const openPasswordModal = () => {
    resetPasswordForm();
    setPasswordModalVisible(true);
  };

  const closePasswordModal = () => {
    if (changingPassword) return;
    setPasswordModalVisible(false);
    resetPasswordForm();
  };

  const changePassword = async () => {
    if (!email) {
      Alert.alert("No account", "Please sign in to your NEXA account first.");
      return;
    }
    if (!currentPassword) {
      Alert.alert(
        "Current password required",
        "Enter your current password to continue.",
      );
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert(
        "Password too short",
        "Your new password must contain at least 6 characters.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Passwords don't match",
        "Your new password and confirmation must match.",
      );
      return;
    }
    if (currentPassword === newPassword) {
      Alert.alert(
        "Choose a new password",
        "Your new password should be different from your current password.",
      );
      return;
    }

    setChangingPassword(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (signInError) {
        Alert.alert(
          "Incorrect current password",
          "The current password you entered is incorrect.",
        );
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) {
        Alert.alert("Could not change password", updateError.message);
        return;
      }

      setChangingPassword(false);
      setPasswordModalVisible(false);
      resetPasswordForm();
      Alert.alert(
        "Password changed",
        "Your NEXA account password has been updated successfully.",
      );
    } catch (error) {
      console.log("Failed to change NEXA password:", error);
      Alert.alert(
        "Could not change password",
        "NEXA could not update your password. Please try again.",
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const signOut = () => {
    if (!email) {
      router.replace("/auth");
      return;
    }

    Alert.alert(
      "Sign out of NEXA?",
      "Your local NEXA data will remain on this device. You can sign in again whenever you want.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase.auth.signOut();
              if (error) {
                Alert.alert("Could not sign out", error.message);
                return;
              }
              router.replace("/auth");
            } catch (error) {
              console.log("Failed to sign out of NEXA:", error);
              Alert.alert(
                "Could not sign out",
                "NEXA could not sign you out. Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const switchAccount = () => {
    if (!email) {
      router.replace("/auth");
      return;
    }

    Alert.alert(
      "Use another account?",
      "NEXA will sign out of the current account and open the sign-in screen for another account.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          onPress: async () => {
            try {
              const { error } = await supabase.auth.signOut();
              if (error) {
                Alert.alert("Could not switch account", error.message);
                return;
              }
              router.replace("/auth");
            } catch (error) {
              console.log("Failed to switch NEXA account:", error);
              Alert.alert(
                "Could not switch account",
                "NEXA could not switch accounts. Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: edgeBackground }]}>
      <View style={[styles.centerField, { backgroundColor: centerBackground }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: Math.max(insets.top + 10, 18),
              paddingBottom: Math.max(insets.bottom + 34, 46),
            },
          ]}
        >
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(255,255,255,0.72)",
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={25} color={colors.text} />
            </Pressable>
            <View style={styles.headerCopy}>
              <Text style={[styles.brand, { color: colors.accent }]}>
                YOUR NEXA
              </Text>
              <Text style={[styles.pageTitle, { color: colors.text }]}>
                My account
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.profileCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: profileShadow,
              },
            ]}
          >
            <View
              style={[styles.cover, { backgroundColor: colors.accentSoft }]}
            >
              <View
                style={[styles.coverOrb, { backgroundColor: colors.accent }]}
              />
              <View
                style={[styles.coverOrbTwo, { backgroundColor: colors.accent }]}
              />
              <View style={styles.coverTopRow}>
                <View
                  style={[
                    styles.coverTag,
                    {
                      backgroundColor: isDark
                        ? "rgba(0,0,0,0.20)"
                        : "rgba(255,255,255,0.78)",
                    },
                  ]}
                >
                  <Text style={[styles.coverTagText, { color: colors.accent }]}>
                    {accentName.toUpperCase()}
                  </Text>
                </View>
                <Pressable
                  onPress={openProfileEditor}
                  style={({ pressed }) => [
                    styles.editButton,
                    { opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Ionicons
                    name="pencil-outline"
                    size={16}
                    color={colors.text}
                  />
                  <Text style={[styles.editButtonText, { color: colors.text }]}>
                    Edit
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.profileBody}>
              <View
                style={[
                  styles.profileAvatarWrap,
                  { borderColor: colors.surface, shadowColor: profileShadow },
                ]}
              >
                {profile.photoUri ? (
                  <Image
                    source={{ uri: profile.photoUri }}
                    style={styles.profileAvatarImage}
                  />
                ) : (
                  <View
                    style={[
                      styles.profileAvatarFallback,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <NexaAvatar id={selectedAvatar.id} size={92} />
                  </View>
                )}
              </View>

              <Text
                style={[styles.profileName, { color: colors.text }]}
                numberOfLines={1}
              >
                {profile.displayName}
              </Text>
              <View style={styles.profileStatusRow}>
                <Text
                  style={[styles.profileBio, { color: colors.textSecondary }]}
                  numberOfLines={2}
                >
                  {profile.bio}
                </Text>
                <View
                  style={[
                    styles.verifiedDot,
                    {
                      backgroundColor: isAuthenticated
                        ? colors.accent
                        : colors.textSecondary,
                    },
                  ]}
                >
                  <Ionicons
                    name={isAuthenticated ? "checkmark" : "person-outline"}
                    size={12}
                    color="#FFFFFF"
                  />
                </View>
              </View>

              <View
                style={[
                  styles.statsRow,
                  {
                    borderTopColor: colors.border,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <StatItem
                  value={`${stats.streak}`}
                  label="DAY STREAK"
                  colors={colors}
                />
                <View
                  style={[
                    styles.statDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
                <StatItem
                  value={`${stats.consistency}%`}
                  label="CONSISTENCY"
                  colors={colors}
                />
                <View
                  style={[
                    styles.statDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
                <StatItem
                  value={`${stats.completions}`}
                  label="COMPLETED"
                  colors={colors}
                />
              </View>

              <View style={styles.profileActions}>
                <Pressable
                  onPress={openProfileEditor}
                  style={({ pressed }) => [
                    styles.primaryProfileAction,
                    {
                      backgroundColor: colors.accent,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Ionicons name="person-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryProfileActionText}>
                    Customize profile
                  </Text>
                </Pressable>
                <View
                  style={[
                    styles.accountState,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <View
                    style={[
                      styles.stateDot,
                      {
                        backgroundColor: isAuthenticated
                          ? colors.accent
                          : colors.textSecondary,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.stateText,
                      {
                        color: isAuthenticated
                          ? colors.accent
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {isAuthenticated ? "ACTIVE" : "SIGNED OUT"}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            ACCOUNT
          </Text>
          <View
            style={[
              styles.accountCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AccountRow
              icon="mail-outline"
              title="Email address"
              value={
                loading ? "Loading account…" : (email ?? "No account signed in")
              }
              colors={colors}
              accent={colors.accent}
            />
            <View
              style={[styles.rowDivider, { backgroundColor: colors.border }]}
            />
            <AccountRow
              icon="shield-checkmark-outline"
              title="Account status"
              value={isAuthenticated ? "Authenticated" : "Not signed in"}
              colors={colors}
              accent={colors.accent}
              trailing={
                <View
                  style={[
                    styles.miniStatus,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <View
                    style={[
                      styles.stateDot,
                      {
                        backgroundColor: isAuthenticated
                          ? colors.accent
                          : colors.textSecondary,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.miniStatusText,
                      {
                        color: isAuthenticated
                          ? colors.accent
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {isAuthenticated ? "ACTIVE" : "OFFLINE"}
                  </Text>
                </View>
              }
            />
          </View>

          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            SECURITY & ACCESS
          </Text>
          <View
            style={[
              styles.actionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {isAuthenticated && (
              <>
                <ActionRow
                  icon="key-outline"
                  title="Change password"
                  subtitle="Update the password protecting your NEXA account."
                  onPress={openPasswordModal}
                  colors={colors}
                />
                <View
                  style={[
                    styles.rowDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
                <ActionRow
                  icon="people-outline"
                  title="Add another account"
                  subtitle="Switch to a different NEXA account on this device."
                  onPress={switchAccount}
                  colors={colors}
                />
                <View
                  style={[
                    styles.rowDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
                <ActionRow
                  icon="log-out-outline"
                  title="Sign out"
                  subtitle="Sign out of this account and return to NEXA sign in."
                  onPress={signOut}
                  colors={colors}
                  destructive
                />
              </>
            )}
            {!isAuthenticated && (
              <ActionRow
                icon="log-in-outline"
                title="Sign in to NEXA"
                subtitle="Connect your account to use cloud backup and account security."
                onPress={() => router.replace("/auth")}
                colors={colors}
              />
            )}
          </View>

          <View
            style={[styles.privacyNote, { backgroundColor: colors.accentSoft }]}
          >
            <View
              style={[styles.privacyIcon, { backgroundColor: colors.surface }]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={colors.accent}
              />
            </View>
            <View style={styles.privacyCopy}>
              <Text style={[styles.privacyTitle, { color: colors.text }]}>
                Your account, your growth space
              </Text>
              <Text
                style={[styles.privacyText, { color: colors.textSecondary }]}
              >
                Your password is handled securely by your authenticated NEXA
                account and is never displayed here.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>

      <Modal
        visible={profileModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProfileModalVisible(false)}
      >
        <View style={styles.overlayRoot}>
          <Pressable
            style={styles.overlayBackdrop}
            onPress={() => setProfileModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.profileModalWrap}
          >
            <View
              style={[
                styles.profileModal,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[styles.modalHandle, { backgroundColor: colors.border }]}
              />
              <View style={styles.profileModalHeader}>
                <View>
                  <Text
                    style={[
                      styles.profileModalEyebrow,
                      { color: colors.accent },
                    ]}
                  >
                    YOUR PROFILE
                  </Text>
                  <Text
                    style={[styles.profileModalTitle, { color: colors.text }]}
                  >
                    Make it yours
                  </Text>
                </View>
                <Pressable
                  onPress={() => setProfileModalVisible(false)}
                  style={[
                    styles.modalClose,
                    { backgroundColor: colors.surfaceSecondary },
                  ]}
                >
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.profileModalContent}
              >
                <View style={styles.previewArea}>
                  <View
                    style={[
                      styles.previewAvatar,
                      {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.surface,
                      },
                    ]}
                  >
                    {profileDraft.photoUri ? (
                      <Image
                        source={{ uri: profileDraft.photoUri }}
                        style={styles.previewImage}
                      />
                    ) : (
                      <NexaAvatar id={profileDraft.avatarId} size={82} />
                    )}
                  </View>
                  <Text
                    style={[styles.previewName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {profileDraft.displayName || "NEXA Member"}
                  </Text>
                  <Text
                    style={[styles.previewBio, { color: colors.textSecondary }]}
                    numberOfLines={2}
                  >
                    {profileDraft.bio ||
                      "Building consistency, one day at a time."}
                  </Text>
                </View>

                <Pressable
                  onPress={choosePhoto}
                  style={({ pressed }) => [
                    styles.photoButton,
                    {
                      backgroundColor: colors.accent,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Ionicons name="image-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.photoButtonText}>
                    Choose profile photo
                  </Text>
                </Pressable>

                {profileDraft.photoUri && (
                  <Pressable
                    onPress={() =>
                      setProfileDraft((current) => ({
                        ...current,
                        photoUri: null,
                      }))
                    }
                    style={styles.removePhotoButton}
                  >
                    <Text
                      style={[
                        styles.removePhotoText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Use a NEXA avatar instead
                    </Text>
                  </Pressable>
                )}

                <Text
                  style={[styles.avatarSectionLabel, { color: colors.text }]}
                >
                  PREDEFINED NEXA AVATARS
                </Text>
                <Text
                  style={[
                    styles.avatarSectionText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Choose one of the 12 modern preset avatars. They are fixed and
                  cannot be edited.
                </Text>

                <Text
                  style={[
                    styles.avatarGroupLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  MEN
                </Text>
                <View style={styles.avatarGrid}>
                  {AVATARS.filter((item) => item.group === "Men").map(
                    (avatar) => (
                      <AvatarChoice
                        key={avatar.id}
                        avatar={avatar}
                        selected={
                          profileDraft.avatarId === avatar.id &&
                          !profileDraft.photoUri
                        }
                        onPress={() => selectAvatar(avatar.id)}
                        colors={colors}
                      />
                    ),
                  )}
                </View>

                <Text
                  style={[
                    styles.avatarGroupLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  WOMEN
                </Text>
                <View style={styles.avatarGrid}>
                  {AVATARS.filter((item) => item.group === "Women").map(
                    (avatar) => (
                      <AvatarChoice
                        key={avatar.id}
                        avatar={avatar}
                        selected={
                          profileDraft.avatarId === avatar.id &&
                          !profileDraft.photoUri
                        }
                        onPress={() => selectAvatar(avatar.id)}
                        colors={colors}
                      />
                    ),
                  )}
                </View>

                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  DISPLAY NAME
                </Text>
                <TextInput
                  value={profileDraft.displayName}
                  onChangeText={(value) =>
                    setProfileDraft((current) => ({
                      ...current,
                      displayName: value,
                    }))
                  }
                  placeholder="Your name"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.profileInput,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  maxLength={40}
                />

                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  BIO
                </Text>
                <TextInput
                  value={profileDraft.bio}
                  onChangeText={(value) =>
                    setProfileDraft((current) => ({ ...current, bio: value }))
                  }
                  placeholder="A short line about your journey"
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  maxLength={100}
                  style={[
                    styles.profileInput,
                    styles.bioInput,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </ScrollView>

              <View
                style={[
                  styles.profileModalFooter,
                  { borderTopColor: colors.border },
                ]}
              >
                <Pressable
                  onPress={saveProfile}
                  style={({ pressed }) => [
                    styles.saveProfileButton,
                    {
                      backgroundColor: colors.accent,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text style={styles.saveProfileButtonText}>Save profile</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closePasswordModal}
      >
        <View style={styles.overlayRoot}>
          <Pressable
            style={styles.overlayBackdrop}
            onPress={closePasswordModal}
            disabled={changingPassword}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.passwordModalWrap}
          >
            <View
              style={[
                styles.passwordModal,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[styles.modalHandle, { backgroundColor: colors.border }]}
              />
              <View style={styles.passwordHeader}>
                <View
                  style={[
                    styles.passwordHeaderIcon,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Ionicons
                    name="key-outline"
                    size={23}
                    color={colors.accent}
                  />
                </View>
                <View style={styles.passwordHeaderCopy}>
                  <Text style={[styles.passwordTitle, { color: colors.text }]}>
                    Change password
                  </Text>
                  <Text
                    style={[
                      styles.passwordSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Secure your NEXA account
                  </Text>
                </View>
                <Pressable
                  onPress={closePasswordModal}
                  disabled={changingPassword}
                  style={[
                    styles.modalClose,
                    { backgroundColor: colors.surfaceSecondary },
                  ]}
                >
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.passwordContent}
              >
                <View
                  style={[
                    styles.passwordAccount,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Ionicons
                    name="person-circle-outline"
                    size={20}
                    color={colors.accent}
                  />
                  <Text
                    style={[styles.passwordAccountText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {email}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.passwordIntro,
                    { color: colors.textSecondary },
                  ]}
                >
                  Enter your current password, then choose and confirm your new
                  password.
                </Text>
                <PasswordField
                  label="CURRENT PASSWORD"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  visible={showCurrentPassword}
                  onToggle={() => setShowCurrentPassword((value) => !value)}
                  disabled={changingPassword}
                  icon="lock-closed-outline"
                  colors={colors}
                />
                <PasswordField
                  label="NEW PASSWORD"
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  visible={showNewPassword}
                  onToggle={() => setShowNewPassword((value) => !value)}
                  disabled={changingPassword}
                  icon="key-outline"
                  colors={colors}
                />
                <PasswordField
                  label="CONFIRM NEW PASSWORD"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  visible={showConfirmPassword}
                  onToggle={() => setShowConfirmPassword((value) => !value)}
                  disabled={changingPassword}
                  icon="checkmark-circle-outline"
                  colors={colors}
                />
                <View
                  style={[
                    styles.passwordHint,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={colors.accent}
                  />
                  <Text
                    style={[
                      styles.passwordHintText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Use at least 6 characters and choose a password different
                    from your current one.
                  </Text>
                </View>
              </ScrollView>

              <View
                style={[
                  styles.passwordFooter,
                  {
                    borderTopColor: colors.border,
                    paddingBottom: Math.max(insets.bottom + 8, 14),
                  },
                ]}
              >
                <Pressable
                  onPress={changePassword}
                  disabled={changingPassword}
                  style={({ pressed }) => [
                    styles.updateButton,
                    {
                      backgroundColor: colors.accent,
                      opacity: pressed || changingPassword ? 0.72 : 1,
                    },
                  ]}
                >
                  {changingPassword ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons
                        name="shield-checkmark-outline"
                        size={20}
                        color="#FFFFFF"
                      />
                      <Text style={styles.updateButtonText}>
                        Update password
                      </Text>
                    </>
                  )}
                </Pressable>
                <Pressable
                  onPress={closePasswordModal}
                  disabled={changingPassword}
                  style={styles.cancelButton}
                >
                  <Text
                    style={[
                      styles.cancelButtonText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Cancel
                  </Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

function StatItem({
  value,
  label,
  colors,
}: {
  value: string;
  label: string;
  colors: ReturnType<typeof useNexaTheme>["colors"];
}) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

function AccountRow({
  icon,
  title,
  value,
  colors,
  accent,
  trailing,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value: string;
  colors: ReturnType<typeof useNexaTheme>["colors"];
  accent: string;
  trailing?: React.ReactNode;
}) {
  return (
    <View style={styles.accountRow}>
      <View
        style={[styles.rowIcon, { backgroundColor: colors.surfaceSecondary }]}
      >
        <Ionicons name={icon} size={20} color={accent} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
          {title}
        </Text>
        <Text
          style={[styles.rowValue, { color: colors.text }]}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
      {trailing}
    </View>
  );
}

function ActionRow({
  icon,
  title,
  subtitle,
  onPress,
  colors,
  destructive = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  colors: ReturnType<typeof useNexaTheme>["colors"];
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionRow,
        { opacity: pressed ? 0.68 : 1 },
      ]}
    >
      <View
        style={[
          styles.rowIcon,
          {
            backgroundColor: destructive
              ? "rgba(220,60,70,0.10)"
              : colors.surfaceSecondary,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={20}
          color={destructive ? "#C63E48" : colors.accent}
        />
      </View>
      <View style={styles.rowCopy}>
        <Text
          style={[
            styles.actionTitle,
            { color: destructive ? "#C63E48" : colors.text },
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

function AvatarChoice({
  avatar,
  selected,
  onPress,
  colors,
}: {
  avatar: (typeof AVATARS)[number];
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useNexaTheme>["colors"];
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.avatarChoice,
        {
          backgroundColor: colors.surfaceSecondary,
          borderColor: selected ? colors.accent : colors.border,
          borderWidth: selected ? 2 : 1,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <NexaAvatar id={avatar.id} size={50} />
      {selected && (
        <View
          style={[styles.avatarSelected, { backgroundColor: colors.accent }]}
        >
          <Ionicons name="checkmark" size={11} color="#FFFFFF" />
        </View>
      )}
    </Pressable>
  );
}

function NexaAvatar({ id, size }: { id: AvatarId; size: number }) {
  const male = id.startsWith("m");
  const variant = Number(id.slice(1)) || 1;
  const skins = [
    "#F2C6A0",
    "#D99A72",
    "#B97850",
    "#F0B58B",
    "#9E6547",
    "#C9855E",
  ];
  const hair = [
    "#1E1B18",
    "#3B2418",
    "#161616",
    "#5A3822",
    "#2A211E",
    "#8B5A3C",
  ];
  const shirts = [
    "#168AAD",
    "#635BFF",
    "#2E8B57",
    "#D9577A",
    "#F06A4D",
    "#343A40",
  ];
  const skin = skins[(variant - 1) % skins.length];
  const hairColor = hair[(variant - 1) % hair.length];
  const shirt = shirts[(variant + (male ? 0 : 2)) % shirts.length];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect
        x="0"
        y="0"
        width="100"
        height="100"
        rx="30"
        fill="rgba(255,255,255,0.18)"
      />
      <Ellipse cx="50" cy="91" rx="31" ry="22" fill={shirt} />
      <Path d="M22 95 C25 73 36 65 50 65 C64 65 75 73 78 95 Z" fill={shirt} />
      <Rect x="43" y="57" width="14" height="14" rx="6" fill={skin} />
      <Circle cx="50" cy="42" r="25" fill={skin} />
      {male ? (
        <>
          <Path
            d={`M25 43 C22 21 ${31 + variant} 12 50 12 C71 12 79 24 75 45 C70 34 66 29 57 28 C47 27 39 30 31 40 C29 43 27 45 25 43 Z`}
            fill={hairColor}
          />
          {variant === 2 && (
            <Path
              d="M28 26 C37 9 61 8 73 24 C65 19 58 19 50 23 C43 27 35 28 28 26 Z"
              fill={hairColor}
            />
          )}
          {variant === 4 && (
            <Path
              d="M24 31 C27 12 46 6 63 13 C72 17 77 27 74 38 C68 29 63 23 55 20 C45 18 34 23 24 31 Z"
              fill={hairColor}
            />
          )}
        </>
      ) : (
        <>
          <Path
            d={`M23 48 C19 23 31 9 50 9 C70 9 82 24 76 52 C73 61 69 67 62 72 L65 53 C69 42 66 29 56 24 C46 20 36 26 31 36 L30 56 C27 54 25 51 23 48 Z`}
            fill={hairColor}
          />
          {variant === 2 && (
            <Path
              d="M23 31 C31 10 64 7 77 27 C67 20 59 17 49 19 C38 21 31 27 23 31 Z"
              fill={hairColor}
            />
          )}
          {variant === 4 && (
            <Path
              d="M25 42 C19 27 26 12 42 9 C60 5 77 15 78 31 C66 24 56 22 45 25 C36 28 31 35 25 42 Z"
              fill={hairColor}
            />
          )}
        </>
      )}
      <Circle cx="41" cy="44" r="2.2" fill="#202020" />
      <Circle cx="59" cy="44" r="2.2" fill="#202020" />
      <Path
        d="M44 54 Q50 58 56 54"
        stroke="#8A4D3C"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      {variant === 3 && (
        <Rect
          x="33"
          y="39"
          width="14"
          height="10"
          rx="4"
          fill="none"
          stroke="#262626"
          strokeWidth="2"
        />
      )}
      {variant === 3 && (
        <Rect
          x="53"
          y="39"
          width="14"
          height="10"
          rx="4"
          fill="none"
          stroke="#262626"
          strokeWidth="2"
        />
      )}
      {variant === 3 && (
        <Path d="M47 43 H53" stroke="#262626" strokeWidth="2" />
      )}
      {variant === 5 && <Circle cx="69" cy="31" r="4" fill="#F6C64A" />}
    </Svg>
  );
}

function PasswordField({
  label,
  placeholder,
  value,
  onChangeText,
  visible,
  onToggle,
  disabled,
  icon,
  colors,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  disabled: boolean;
  icon: "lock-closed-outline" | "key-outline" | "checkmark-circle-outline";
  colors: ReturnType<typeof useNexaTheme>["colors"];
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          styles.inputShell,
          {
            backgroundColor: colors.surfaceSecondary,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons name={icon} size={19} color={colors.textSecondary} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
          style={[styles.input, { color: colors.text }]}
        />
        <Pressable onPress={onToggle} disabled={disabled} hitSlop={8}>
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={21}
            color={colors.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centerField: {
    flex: 1,
    marginHorizontal: 10,
    borderRadius: 34,
    overflow: "hidden",
  },
  content: { paddingHorizontal: 18 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  headerCopy: { flex: 1 },
  brand: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    letterSpacing: 3.1,
    marginBottom: 2,
  },
  pageTitle: {
    fontSize: 31,
    lineHeight: 36,
    fontWeight: "900",
    letterSpacing: -1,
  },

  profileCard: {
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 28,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
  },
  cover: { height: 132, overflow: "hidden", padding: 15, position: "relative" },
  coverOrb: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -55,
    top: -95,
    opacity: 0.16,
  },
  coverOrbTwo: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -45,
    bottom: -80,
    opacity: 0.14,
  },
  coverTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  coverTag: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12 },
  coverTagText: { fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.76)",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 13,
  },
  editButtonText: { fontSize: 12, fontWeight: "800" },
  profileBody: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: "center",
  },
  profileAvatarWrap: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 5,
    marginTop: -46,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 5,
    overflow: "hidden",
  },
  profileAvatarImage: { width: "100%", height: "100%" },
  profileAvatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarEmoji: { fontSize: 48 },
  profileName: {
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "900",
    marginTop: 11,
    letterSpacing: -0.5,
  },
  profileStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
    paddingHorizontal: 10,
  },
  profileBio: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    maxWidth: 275,
  },
  verifiedDot: {
    width: 21,
    height: 21,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },
  statsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    marginTop: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 13,
  },
  statItem: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 20, lineHeight: 24, fontWeight: "900" },
  statLabel: {
    fontSize: 8.5,
    lineHeight: 12,
    fontWeight: "900",
    letterSpacing: 0.9,
    marginTop: 3,
  },
  statDivider: { width: StyleSheet.hairlineWidth, marginVertical: 1 },
  profileActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 15,
  },
  primaryProfileAction: {
    flex: 1,
    minHeight: 45,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  primaryProfileActionText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "900",
  },
  accountState: {
    minHeight: 45,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stateDot: { width: 7, height: 7, borderRadius: 4 },
  stateText: { fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },

  sectionLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "900",
    letterSpacing: 1.8,
    marginBottom: 9,
    marginLeft: 3,
  },
  accountCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 15,
    marginBottom: 25,
    overflow: "hidden",
  },
  accountRow: { minHeight: 77, flexDirection: "row", alignItems: "center" },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rowCopy: { flex: 1, paddingRight: 8 },
  rowLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "600",
    marginBottom: 3,
  },
  rowValue: { fontSize: 14.5, lineHeight: 20, fontWeight: "900" },
  rowDivider: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
  miniStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
  },
  miniStatusText: { fontSize: 8.5, fontWeight: "900", letterSpacing: 0.8 },
  actionCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 17,
  },
  actionRow: {
    minHeight: 85,
    paddingHorizontal: 15,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  actionTitle: { fontSize: 15.5, lineHeight: 20, fontWeight: "900" },
  actionSubtitle: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "500",
    marginTop: 3,
  },
  privacyNote: {
    borderRadius: 20,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  privacyIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  privacyCopy: { flex: 1 },
  privacyTitle: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: "900",
    marginBottom: 3,
  },
  privacyText: { fontSize: 11.5, lineHeight: 17, fontWeight: "500" },

  overlayRoot: { flex: 1, justifyContent: "center" },
  overlayBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  profileModalWrap: {
    width: "100%",
    maxHeight: "88%",
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  profileModal: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "100%",
    alignSelf: "center",
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
  },
  modalHandle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 2,
    marginTop: 10,
    marginBottom: 8,
  },
  profileModalHeader: {
    minHeight: 64,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  profileModalEyebrow: {
    fontSize: 9.5,
    lineHeight: 13,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  profileModalTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    letterSpacing: -0.4,
    marginTop: 2,
  },
  modalClose: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  profileModalContent: {
    paddingHorizontal: 18,
    paddingTop: 7,
    paddingBottom: 18,
  },
  previewArea: { alignItems: "center", paddingBottom: 14 },
  previewAvatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  previewImage: { width: "100%", height: "100%" },
  previewEmoji: { fontSize: 42 },
  previewName: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "900",
    marginTop: 8,
  },
  previewBio: {
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: "center",
    maxWidth: 280,
    marginTop: 2,
  },
  photoButton: {
    minHeight: 46,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  photoButtonText: { color: "#FFFFFF", fontSize: 12.5, fontWeight: "900" },
  removePhotoButton: { alignItems: "center", paddingVertical: 10 },
  removePhotoText: { fontSize: 11.5, fontWeight: "700" },
  avatarSectionLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "900",
    letterSpacing: 1.4,
    marginTop: 7,
  },
  avatarSectionText: { fontSize: 11.5, lineHeight: 17, marginTop: 3 },
  avatarGroupLabel: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.3,
    marginTop: 15,
    marginBottom: 7,
  },
  avatarGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  avatarChoice: {
    width: "15.6%",
    aspectRatio: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatarChoiceEmoji: { fontSize: 27 },
  avatarSelected: {
    position: "absolute",
    right: 3,
    top: 3,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldLabel: {
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 1.3,
    marginTop: 16,
    marginBottom: 7,
  },
  profileInput: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    fontSize: 13.5,
    fontWeight: "600",
  },
  bioInput: { minHeight: 75, paddingTop: 13, textAlignVertical: "top" },
  profileModalFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  saveProfileButton: {
    minHeight: 50,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveProfileButtonText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "900",
  },

  passwordModalWrap: {
    width: "100%",
    maxHeight: "82%",
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  passwordModal: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "100%",
    alignSelf: "center",
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
  },
  passwordHeader: {
    minHeight: 68,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
  },
  passwordHeaderIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  passwordHeaderCopy: { flex: 1 },
  passwordTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  passwordSubtitle: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  passwordContent: { paddingHorizontal: 18, paddingTop: 7, paddingBottom: 12 },
  passwordAccount: {
    minHeight: 46,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  passwordAccountText: { flex: 1, fontSize: 12.5, fontWeight: "700" },
  passwordIntro: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    marginBottom: 14,
  },
  inputGroup: { marginBottom: 13 },
  inputLabel: {
    fontSize: 9.5,
    lineHeight: 13,
    fontWeight: "900",
    letterSpacing: 1.35,
    marginBottom: 7,
    marginLeft: 2,
  },
  inputShell: {
    minHeight: 53,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 51,
    fontSize: 14,
    fontWeight: "600",
    paddingVertical: 0,
  },
  passwordHint: {
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  passwordHintText: { flex: 1, fontSize: 11, lineHeight: 16.5 },
  passwordFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  updateButton: {
    minHeight: 51,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  updateButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  cancelButton: {
    minHeight: 37,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: { fontSize: 12.5, fontWeight: "800" },
});
