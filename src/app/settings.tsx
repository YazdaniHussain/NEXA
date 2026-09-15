import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNexaTheme } from "../constants/NexaTheme";

type ThemeMode = "system" | "light" | "dark";

type AccentOption = {
  id: string;
  name: string;
  color: string;
  soft: string;
};

const ACCENTS: AccentOption[] = [
  {
    id: "purple",
    name: "NEXA Purple",
    color: "#635BFF",
    soft: "#E9E7FF",
  },
  {
    id: "ocean",
    name: "Ocean",
    color: "#168AAD",
    soft: "#DDF4FA",
  },
  {
    id: "sunset",
    name: "Sunset",
    color: "#F06A4D",
    soft: "#FFE6DF",
  },
  {
    id: "forest",
    name: "Forest",
    color: "#2E8B57",
    soft: "#E0F2E8",
  },
  {
    id: "rose",
    name: "Rose",
    color: "#D9577A",
    soft: "#FBE3EB",
  },
];

export default function SettingsScreen() {
  const router = useRouter();

  const { themeMode, accentName, colors, isDark, setThemeMode, setAccentName } =
    useNexaTheme();

  const theme = themeMode;

  const accentIdByName: Record<string, string> = {
    "NEXA Purple": "purple",
    Ocean: "ocean",
    Sunset: "sunset",
    Forest: "forest",
    Rose: "rose",
  };

  const accent = accentIdByName[accentName] ?? "purple";

  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showAccentModal, setShowAccentModal] = useState(false);

  const selectedAccent =
    ACCENTS.find((item) => item.id === accent) ?? ACCENTS[0];

  const themeLabel =
    theme === "system" ? "System" : theme === "light" ? "Light" : "Dark";

  const saveTheme = async (value: ThemeMode) => {
    await setThemeMode(value);
    setShowThemeModal(false);
  };

  const saveAccent = async (value: string) => {
    const option = ACCENTS.find((item) => item.id === value);

    if (!option) {
      return;
    }

    const providerName = option.name as
      | "NEXA Purple"
      | "Ocean"
      | "Sunset"
      | "Forest"
      | "Rose";

    await setAccentName(providerName);
    setShowAccentModal(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER */}

        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: selectedAccent.color }]}>
              NEXA • PERSONAL
            </Text>

            <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Make NEXA feel like your own space.
            </Text>
          </View>

          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        {/* PROFILE */}

        <Pressable
          style={[styles.profileCard, { backgroundColor: colors.surface }]}
          onPress={() => router.push("/my-account")}
        >
          <View
            style={[styles.avatar, { backgroundColor: selectedAccent.soft }]}
          >
            <Text style={[styles.avatarText, { color: selectedAccent.color }]}>
              Y
            </Text>
          </View>

          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]}>
              Your NEXA
            </Text>

            <Text
              style={[styles.profileSubtitle, { color: colors.textSecondary }]}
            >
              Your personal growth space
            </Text>
          </View>

          <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
        </Pressable>

        {/* YOUR NEXA */}

        {/* APPEARANCE */}

        <Text style={styles.sectionLabel}>APPEARANCE</Text>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable style={styles.row} onPress={() => setShowThemeModal(true)}>
            <View style={styles.iconBox}>
              <Text>🎨</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Theme
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Light, dark or follow your device
              </Text>
            </View>

            <Text style={[styles.value, { color: selectedAccent.color }]}>
              {themeLabel}
            </Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Pressable
            style={styles.row}
            onPress={() => setShowAccentModal(true)}
          >
            <View
              style={[styles.iconBox, { backgroundColor: selectedAccent.soft }]}
            >
              <Text>✨</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Accent style
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Personalize your NEXA colors
              </Text>
            </View>

            <View style={styles.accentValue}>
              <View
                style={[
                  styles.accentDot,
                  { backgroundColor: selectedAccent.color },
                ]}
              />

              <Text style={[styles.value, { color: selectedAccent.color }]}>
                {selectedAccent.name}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* YOUR SYSTEM */}

        <Text style={styles.sectionLabel}>YOUR SYSTEM</Text>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable
            style={styles.row}
            onPress={() => router.push("/growth-areas")}
          >
            <View style={styles.iconBox}>
              <Text>🎯</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Growth areas
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Manage your personal categories
              </Text>
            </View>

            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Pressable
            style={styles.row}
            onPress={() => router.push("/icon-manager")}
          >
            <View style={styles.iconBox}>
              <Text>📱</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                App icon
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Choose and manage your NEXA icons
              </Text>
            </View>

            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Pressable
            style={styles.row}
            onPress={() => router.push("/security")}
          >
            <View style={styles.iconBox}>
              <Text>🔐</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Privacy & security
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Protect your personal data
              </Text>
            </View>

            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Pressable>
        </View>

        {/* DATA */}

        <Text style={styles.sectionLabel}>DATA</Text>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable style={styles.row} onPress={() => router.push("/data")}>
            <View style={styles.iconBox}>
              <Text>📦</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Export my data
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Take your personal data with you
              </Text>
            </View>

            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Pressable
            style={styles.row}
            onPress={() => router.push("/nexa-backup")}
          >
            <View style={styles.iconBox}>
              <Text>🛡️</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Backup & restore
              </Text>

              <Text
                style={[styles.rowSubtitle, { color: colors.textSecondary }]}
              >
                Create and manage your NEXA backup
              </Text>
            </View>

            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Pressable>
        </View>

        {/* PHILOSOPHY */}

        <View style={styles.philosophy}>
          <Text
            style={[
              styles.philosophyMark,
              { backgroundColor: selectedAccent.color },
            ]}
          >
            N
          </Text>

          <Text style={styles.philosophyTitle}>Become your next self.</Text>

          <Text style={styles.philosophyText}>
            You decide what matters. NEXA records your journey.
          </Text>
        </View>

        <Text style={styles.version}>NEXA • Version 1.0</Text>
      </ScrollView>

      {/* THEME MODAL */}

      <Modal
        visible={showThemeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowThemeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHandle} />

            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Choose your theme
            </Text>

            <Text
              style={[styles.modalSubtitle, { color: colors.textSecondary }]}
            >
              NEXA can follow your device or use your preferred appearance.
            </Text>

            {[
              {
                id: "system" as ThemeMode,
                title: "System",
                subtitle: "Follow your phone settings",
                emoji: "📱",
              },
              {
                id: "light" as ThemeMode,
                title: "Light",
                subtitle: "Bright and colorful",
                emoji: "☀️",
              },
              {
                id: "dark" as ThemeMode,
                title: "Dark",
                subtitle: "Calm and easier on the eyes",
                emoji: "🌙",
              },
            ].map((option) => {
              const selected = theme === option.id;

              return (
                <Pressable
                  key={option.id}
                  style={[
                    styles.modalOption,
                    selected && {
                      borderColor: selectedAccent.color,
                      backgroundColor: selectedAccent.soft,
                    },
                  ]}
                  onPress={() => saveTheme(option.id)}
                >
                  <View style={styles.modalEmojiBox}>
                    <Text style={styles.modalEmoji}>{option.emoji}</Text>
                  </View>

                  <View style={styles.modalOptionText}>
                    <Text
                      style={[styles.modalOptionTitle, { color: colors.text }]}
                    >
                      {option.title}
                    </Text>

                    <Text
                      style={[
                        styles.modalOptionSubtitle,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {option.subtitle}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.radio,
                      selected && {
                        borderColor: selectedAccent.color,
                      },
                    ]}
                  >
                    {selected && (
                      <View
                        style={[
                          styles.radioInner,
                          {
                            backgroundColor: selectedAccent.color,
                          },
                        ]}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}

            <Pressable
              style={[
                styles.modalClose,
                { backgroundColor: isDark ? "#FFFFFF" : "#171722" },
              ]}
              onPress={() => setShowThemeModal(false)}
            >
              <Text
                style={[
                  styles.modalCloseText,
                  { color: isDark ? "#171722" : "#FFFFFF" },
                ]}
              >
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ACCENT MODAL */}

      <Modal
        visible={showAccentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAccentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHandle} />

            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Choose your accent
            </Text>

            <Text
              style={[styles.modalSubtitle, { color: colors.textSecondary }]}
            >
              Pick the personality you want NEXA to carry.
            </Text>

            <View style={styles.accentGrid}>
              {ACCENTS.map((option) => {
                const selected = accent === option.id;

                return (
                  <Pressable
                    key={option.id}
                    style={[
                      styles.accentOption,
                      selected && {
                        borderColor: option.color,
                        backgroundColor: option.soft,
                      },
                    ]}
                    onPress={() => saveAccent(option.id)}
                  >
                    <View
                      style={[
                        styles.largeAccentDot,
                        { backgroundColor: option.color },
                      ]}
                    />

                    <Text
                      style={[
                        styles.accentOptionTitle,
                        selected && {
                          color: option.color,
                        },
                      ]}
                    >
                      {option.name}
                    </Text>

                    {selected && (
                      <Text
                        style={[styles.selectedText, { color: option.color }]}
                      >
                        ✓ Selected
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[
                styles.modalClose,
                { backgroundColor: isDark ? "#FFFFFF" : "#171722" },
              ]}
              onPress={() => setShowAccentModal(false)}
            >
              <Text
                style={[
                  styles.modalCloseText,
                  { color: isDark ? "#171722" : "#FFFFFF" },
                ]}
              >
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F7FB",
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
    marginBottom: 22,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 6,
  },

  title: {
    fontSize: 34,
    fontWeight: "900",
    color: "#171722",
  },

  subtitle: {
    marginTop: 6,
    maxWidth: 290,
    fontSize: 14,
    lineHeight: 20,
    color: "#777887",
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },

  backText: {
    fontSize: 34,
    lineHeight: 35,
    color: "#555665",
    marginTop: -3,
  },

  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    marginBottom: 26,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    elevation: 2,
  },

  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontSize: 21,
    fontWeight: "900",
  },

  profileInfo: {
    flex: 1,
    marginLeft: 13,
  },

  profileName: {
    fontSize: 17,
    fontWeight: "900",
    color: "#20202B",
  },

  profileSubtitle: {
    marginTop: 3,
    fontSize: 12,
    color: "#8A8B99",
  },

  sectionLabel: {
    marginBottom: 9,
    marginLeft: 5,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: "#92939F",
  },

  card: {
    marginBottom: 23,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    elevation: 2,
    overflow: "hidden",
  },

  row: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 12,
  },

  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2F2F8",
  },

  rowText: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 8,
  },

  rowTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#20202B",
  },

  rowSubtitle: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 16,
    color: "#8A8B99",
  },

  value: {
    fontSize: 11,
    fontWeight: "800",
  },

  accentValue: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: 110,
  },

  accentDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 5,
  },

  arrow: {
    fontSize: 25,
    color: "#A1A2AD",
  },

  divider: {
    height: 1,
    marginLeft: 67,
    backgroundColor: "#F0F0F4",
  },

  philosophy: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: 23,
    marginBottom: 20,
    backgroundColor: "#171722",
  },

  philosophyMark: {
    width: 42,
    height: 42,
    marginBottom: 10,
    borderRadius: 14,
    textAlign: "center",
    textAlignVertical: "center",
    fontSize: 20,
    fontWeight: "900",
    color: "#FFFFFF",
    overflow: "hidden",
  },

  philosophyTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  philosophyText: {
    marginTop: 7,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: "#C4C4D0",
  },

  version: {
    textAlign: "center",
    fontSize: 10,
    fontWeight: "700",
    color: "#A0A1AD",
  },

  /* MODAL */

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.38)",
  },

  modalCard: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 30,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: "#FFFFFF",
  },

  modalHandle: {
    alignSelf: "center",
    width: 42,
    height: 5,
    marginBottom: 20,
    borderRadius: 3,
    backgroundColor: "#D5D5DD",
  },

  modalTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#171722",
  },

  modalSubtitle: {
    marginTop: 5,
    marginBottom: 18,
    fontSize: 12,
    lineHeight: 18,
    color: "#858694",
  },

  modalOption: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    marginBottom: 9,
    borderWidth: 1.5,
    borderColor: "#ECECF2",
    borderRadius: 18,
    backgroundColor: "#FAFAFC",
  },

  modalEmojiBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  modalEmoji: {
    fontSize: 20,
  },

  modalOptionText: {
    flex: 1,
    marginLeft: 12,
  },

  modalOptionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#20202B",
  },

  modalOptionSubtitle: {
    marginTop: 3,
    fontSize: 11,
    color: "#898A97",
  },

  radio: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#C9CAD3",
    alignItems: "center",
    justifyContent: "center",
  },

  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },

  accentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  accentOption: {
    width: "48%",
    minHeight: 110,
    marginBottom: 10,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#ECECF2",
    borderRadius: 18,
    backgroundColor: "#FAFAFC",
  },

  largeAccentDot: {
    width: 30,
    height: 30,
    marginBottom: 12,
    borderRadius: 15,
  },

  accentOptionTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: "#20202B",
  },

  selectedText: {
    marginTop: 5,
    fontSize: 10,
    fontWeight: "800",
  },

  modalClose: {
    height: 50,
    marginTop: 10,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#171722",
  },

  modalCloseText: {
    fontSize: 14,
    fontWeight: "900",
    color: "#FFFFFF",
  },
});
