import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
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
import { useNexaTheme } from "../constants/NexaTheme";

type GrowthArea = {
  id: string;
  name: string;
  emoji: string;
};

const STORAGE_KEY = "nexa_growth_areas_v1";

const DEFAULT_AREAS: GrowthArea[] = [
  { id: "academics", name: "Academics", emoji: "🎓" },
  { id: "career", name: "Career & Skills", emoji: "💼" },
  { id: "knowledge", name: "Knowledge", emoji: "🧠" },
  { id: "health", name: "Health & Fitness", emoji: "💪" },
  { id: "creativity", name: "Creativity", emoji: "🎨" },
  { id: "reading", name: "Reading", emoji: "📚" },
  { id: "finance", name: "Finance", emoji: "💰" },
  { id: "social", name: "Social & Life", emoji: "🌱" },
  { id: "wellbeing", name: "Mind & Well-being", emoji: "🫶" },
  { id: "personal", name: "Personal Goals", emoji: "🎯" },
];

const EMOJIS = [
  "🎯",
  "🎓",
  "💼",
  "🧠",
  "💪",
  "🎨",
  "📚",
  "💰",
  "🌱",
  "🫶",
  "✨",
  "🚀",
];

export default function GrowthAreasScreen() {
  const router = useRouter();
  const { colors } = useNexaTheme();

  const [areas, setAreas] = useState<GrowthArea[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎯");

  const styles = useMemo(() => createStyles(colors), [colors]);

  const loadAreas = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);

      if (!stored) {
        setAreas(DEFAULT_AREAS);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_AREAS));
        return;
      }

      const parsed: unknown = JSON.parse(stored);

      if (!Array.isArray(parsed)) {
        setAreas([]);
        return;
      }

      const normalizedAreas = parsed
        .map((item, index): GrowthArea | null => {
          if (!item || typeof item !== "object") {
            return null;
          }

          const candidate = item as Partial<GrowthArea>;
          const areaName =
            typeof candidate.name === "string" ? candidate.name.trim() : "";
          const areaEmoji =
            typeof candidate.emoji === "string" && candidate.emoji.trim()
              ? candidate.emoji
              : "🎯";

          if (!areaName) {
            return null;
          }

          return {
            id:
              typeof candidate.id === "string" && candidate.id.trim()
                ? candidate.id
                : `legacy-${index}-${Date.now()}`,
            name: areaName,
            emoji: areaEmoji,
          };
        })
        .filter((item): item is GrowthArea => item !== null);

      setAreas(normalizedAreas);
    } catch {
      setAreas(DEFAULT_AREAS);
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAreas();
    }, [loadAreas]),
  );

  const persistAreas = async (nextAreas: GrowthArea[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextAreas));
      setAreas(nextAreas);
      return true;
    } catch {
      Alert.alert(
        "Could not save",
        "NEXA could not save this growth area. Please try again.",
      );
      return false;
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setEmoji("🎯");
    setShowEditor(true);
  };

  const openEdit = (area: GrowthArea) => {
    setEditingId(area.id);
    setName(area.name);
    setEmoji(area.emoji);
    setShowEditor(true);
  };

  const saveArea = async () => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      Alert.alert("Name required", "Give this growth area a name first.");
      return;
    }

    if (editingId) {
      const nextAreas = areas.map((area) =>
        area.id === editingId ? { ...area, name: trimmedName, emoji } : area,
      );

      const saved = await persistAreas(nextAreas);
      if (!saved) {
        return;
      }
    } else {
      const newArea: GrowthArea = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: trimmedName,
        emoji,
      };

      const saved = await persistAreas([...areas, newArea]);
      if (!saved) {
        return;
      }
    }

    setShowEditor(false);
  };

  const deleteArea = (area: GrowthArea) => {
    Alert.alert(
      "Remove growth area?",
      `"${area.name}" will be removed from your personal growth areas.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await persistAreas(areas.filter((item) => item.id !== area.id));
          },
        },
      ],
    );
  };

  if (!loaded) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]} />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              NEXA • PERSONAL
            </Text>

            <Text style={[styles.title, { color: colors.text }]}>
              Growth areas
            </Text>

            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Choose the parts of life you want NEXA to help you organize.
            </Text>
          </View>

          <Pressable
            style={[
              styles.backButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => router.back()}
          >
            <Text style={[styles.backText, { color: colors.text }]}>‹</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.introCard,
            {
              backgroundColor: colors.accentSoft,
              borderColor: colors.accent,
            },
          ]}
        >
          <Text style={[styles.introEmoji, { color: colors.accent }]}>✦</Text>

          <View style={styles.introText}>
            <Text style={[styles.introTitle, { color: colors.text }]}>
              Your system, your rules.
            </Text>

            <Text style={[styles.introBody, { color: colors.textSecondary }]}>
              These areas are labels for your personal growth. You can keep the
              defaults, rename them, remove them, or create your own.
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              YOUR GROWTH AREAS
            </Text>

            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              {areas.length} {areas.length === 1 ? "area" : "areas"}
            </Text>
          </View>

          <Pressable
            style={[styles.addButton, { backgroundColor: colors.accent }]}
            onPress={openAdd}
          >
            <Text style={styles.addButtonText}>＋ Add</Text>
          </Pressable>
        </View>

        <View style={styles.areaList}>
          {areas.map((area, index) => (
            <View
              key={area.id}
              style={[
                styles.areaCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.areaEmojiBox,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <Text style={styles.areaEmoji}>{area.emoji}</Text>
              </View>

              <View style={styles.areaInfo}>
                <Text style={[styles.areaName, { color: colors.text }]}>
                  {area.name}
                </Text>

                <Text
                  style={[styles.areaMeta, { color: colors.textSecondary }]}
                >
                  Growth area {index + 1}
                </Text>
              </View>

              <View style={styles.areaActions}>
                <Pressable
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => openEdit(area)}
                >
                  <Text style={[styles.actionText, { color: colors.text }]}>
                    Edit
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => deleteArea(area)}
                >
                  <Text style={[styles.actionText, { color: colors.danger }]}>
                    Remove
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {areas.length === 0 && (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.emptyEmoji}>🌱</Text>

            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Start with what matters to you.
            </Text>

            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              Add a growth area whenever you want. NEXA does not decide what
              your life should look like.
            </Text>

            <Pressable
              style={[styles.emptyButton, { backgroundColor: colors.accent }]}
              onPress={openAdd}
            >
              <Text style={styles.emptyButtonText}>Add your first area</Text>
            </Pressable>
          </View>
        )}

        <View
          style={[
            styles.footerCard,
            { backgroundColor: colors.surfaceSecondary },
          ]}
        >
          <Text style={[styles.footerTitle, { color: colors.text }]}>
            Keep it meaningful.
          </Text>

          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Growth areas are not another list to maintain. They simply help NEXA
            organize the things you already care about.
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={showEditor}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEditor(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              contentContainerStyle={styles.modalScrollContent}
            >
              <View
                style={[styles.modalHandle, { backgroundColor: colors.border }]}
              />

              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingId ? "Edit growth area" : "New growth area"}
              </Text>

              <Text
                style={[styles.modalSubtitle, { color: colors.textSecondary }]}
              >
                Give this part of your life a name and an emoji.
              </Text>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
                NAME
              </Text>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Music, Family, Business"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                  },
                ]}
                autoFocus
                maxLength={40}
                returnKeyType="done"
                onSubmitEditing={saveArea}
              />

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
                ICON
              </Text>

              <View style={styles.emojiGrid}>
                {EMOJIS.map((item) => {
                  const selected = item === emoji;

                  return (
                    <Pressable
                      key={item}
                      style={[
                        styles.emojiOption,
                        {
                          backgroundColor: selected
                            ? colors.accentSoft
                            : colors.surfaceSecondary,
                          borderColor: selected ? colors.accent : colors.border,
                        },
                      ]}
                      onPress={() => setEmoji(item)}
                    >
                      <Text style={styles.emojiOptionText}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.modalActions}>
                <Pressable
                  style={[
                    styles.cancelButton,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setShowEditor(false)}
                >
                  <Text style={[styles.cancelText, { color: colors.text }]}>
                    Cancel
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.saveButton,
                    { backgroundColor: colors.accent },
                  ]}
                  onPress={saveArea}
                >
                  <Text style={styles.saveText}>
                    {editingId ? "Save changes" : "Add area"}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useNexaTheme>["colors"]) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },

    content: {
      paddingTop: 58,
      paddingHorizontal: 18,
      paddingBottom: 50,
    },

    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      marginBottom: 22,
    },

    headerText: {
      flex: 1,
      paddingRight: 15,
    },

    eyebrow: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 6,
    },

    title: {
      fontSize: 32,
      fontWeight: "900",
    },

    subtitle: {
      marginTop: 6,
      maxWidth: 330,
      fontSize: 14,
      lineHeight: 20,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      elevation: 2,
    },

    backText: {
      fontSize: 34,
      lineHeight: 35,
      marginTop: -3,
    },

    introCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      marginBottom: 26,
    },

    introEmoji: {
      fontSize: 22,
      fontWeight: "900",
      marginTop: 1,
    },

    introText: {
      flex: 1,
      marginLeft: 11,
    },

    introTitle: {
      fontSize: 15,
      fontWeight: "900",
    },

    introBody: {
      marginTop: 5,
      fontSize: 12,
      lineHeight: 18,
    },

    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
      paddingHorizontal: 5,
    },

    sectionLabel: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.3,
    },

    countText: {
      marginTop: 3,
      fontSize: 11,
    },

    addButton: {
      minWidth: 82,
      height: 40,
      paddingHorizontal: 14,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    addButtonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "900",
    },

    areaList: {
      gap: 10,
    },

    areaCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 13,
      minHeight: 76,
      borderRadius: 20,
      borderWidth: 1,
      elevation: 1,
    },

    areaEmojiBox: {
      width: 45,
      height: 45,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },

    areaEmoji: {
      fontSize: 21,
    },

    areaInfo: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 8,
    },

    areaName: {
      fontSize: 14,
      fontWeight: "900",
    },

    areaMeta: {
      marginTop: 3,
      fontSize: 10,
    },

    areaActions: {
      flexDirection: "row",
      gap: 6,
    },

    actionButton: {
      minHeight: 34,
      paddingHorizontal: 8,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },

    actionText: {
      fontSize: 9,
      fontWeight: "800",
    },

    emptyCard: {
      alignItems: "center",
      padding: 28,
      borderRadius: 22,
      borderWidth: 1,
    },

    emptyEmoji: {
      fontSize: 32,
      marginBottom: 10,
    },

    emptyTitle: {
      fontSize: 17,
      fontWeight: "900",
      textAlign: "center",
    },

    emptyText: {
      marginTop: 7,
      maxWidth: 290,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 18,
    },

    emptyButton: {
      marginTop: 17,
      minHeight: 44,
      paddingHorizontal: 17,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    emptyButtonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "900",
    },

    footerCard: {
      marginTop: 22,
      padding: 17,
      borderRadius: 20,
    },

    footerTitle: {
      fontSize: 13,
      fontWeight: "900",
    },

    footerText: {
      marginTop: 5,
      fontSize: 11,
      lineHeight: 17,
    },

    modalOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.38)",
    },

    modalCard: {
      maxHeight: "92%",
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
    },

    modalScrollContent: {
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 28,
    },

    modalHandle: {
      alignSelf: "center",
      width: 42,
      height: 5,
      marginBottom: 20,
      borderRadius: 3,
    },

    modalTitle: {
      fontSize: 23,
      fontWeight: "900",
    },

    modalSubtitle: {
      marginTop: 5,
      marginBottom: 18,
      fontSize: 12,
      lineHeight: 18,
    },

    inputLabel: {
      marginBottom: 7,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.2,
    },

    input: {
      height: 50,
      paddingHorizontal: 14,
      borderRadius: 15,
      borderWidth: 1,
      fontSize: 14,
      marginBottom: 17,
    },

    emojiGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 20,
    },

    emojiOption: {
      width: 43,
      height: 43,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },

    emojiOptionText: {
      fontSize: 20,
    },

    modalActions: {
      flexDirection: "row",
      gap: 9,
    },

    cancelButton: {
      flex: 1,
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },

    cancelText: {
      fontSize: 13,
      fontWeight: "900",
    },

    saveButton: {
      flex: 1.35,
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },

    saveText: {
      color: "#FFFFFF",
      fontSize: 13,
      fontWeight: "900",
    },
  });
