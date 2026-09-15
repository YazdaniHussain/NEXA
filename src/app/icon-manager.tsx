import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  NativeModules,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNexaTheme } from "../constants/NexaTheme";

type IconItem = {
  id: string;
  uri: string;
};

const ICONS_KEY = "nexa_app_icons_v1";
const SELECTED_ICON_KEY = "nexa_selected_app_icon_v1";

const ACCENTS: Record<string, { name: string; color: string; soft: string }> = {
  "NEXA Purple": {
    name: "NEXA Purple",
    color: "#635BFF",
    soft: "#E9E7FF",
  },
  Ocean: {
    name: "Ocean",
    color: "#168AAD",
    soft: "#DDF4FA",
  },
  Sunset: {
    name: "Sunset",
    color: "#F06A4D",
    soft: "#FFE6DF",
  },
  Forest: {
    name: "Forest",
    color: "#2E8B57",
    soft: "#E0F2E8",
  },
  Rose: {
    name: "Rose",
    color: "#D9577A",
    soft: "#FBE3EB",
  },
};

const mixHex = (hex: string, target: string, amount: number) => {
  const clean = hex.replace("#", "");
  const targetClean = target.replace("#", "");

  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const tr = parseInt(targetClean.slice(0, 2), 16);
  const tg = parseInt(targetClean.slice(2, 4), 16);
  const tb = parseInt(targetClean.slice(4, 6), 16);

  return `#${[r, g, b]
    .map((value, index) => {
      const targetValue = [tr, tg, tb][index];
      return Math.round(value + (targetValue - value) * amount)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
};

export default function IconManager() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accentName, isDark } = useNexaTheme();

  const accent = ACCENTS[accentName] ?? ACCENTS["NEXA Purple"];

  const edgeBackground = useMemo(
    () => mixHex(accent.color, "#000000", isDark ? 0.58 : 0.48),
    [accent.color, isDark],
  );

  const centerBackground = useMemo(
    () =>
      isDark
        ? mixHex(accent.color, "#000000", 0.91)
        : mixHex(accent.color, "#FFFFFF", 0.965),
    [accent.color, isDark],
  );

  const iconPanel = isDark
    ? mixHex(accent.color, "#FFFFFF", 0.06)
    : mixHex(accent.color, "#FFFFFF", 0.92);

  const [icons, setIcons] = useState<IconItem[]>([]);
  const [selectedIconId, setSelectedIconId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const selectedIcon = icons.find((icon) => icon.id === selectedIconId);
  const totalIcons = icons.length + 1;

  useEffect(() => {
    loadIcons();
  }, []);

  const loadIcons = async () => {
    try {
      const [savedIcons, selectedId] = await Promise.all([
        AsyncStorage.getItem(ICONS_KEY),
        AsyncStorage.getItem(SELECTED_ICON_KEY),
      ]);

      if (savedIcons) {
        const parsed = JSON.parse(savedIcons);

        if (Array.isArray(parsed)) {
          setIcons(
            parsed.filter((item): item is IconItem =>
              Boolean(
                item &&
                typeof item.id === "string" &&
                typeof item.uri === "string",
              ),
            ),
          );
        }
      }

      setSelectedIconId(selectedId);
    } catch (error) {
      console.log("Failed to load app icons:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveIcons = async (nextIcons: IconItem[]) => {
    setIcons(nextIcons);
    await AsyncStorage.setItem(ICONS_KEY, JSON.stringify(nextIcons));
  };

  const selectIcon = async (id: string) => {
    try {
      const nativeModules = NativeModules ?? {};
      const nexaShortcut = nativeModules.NexaShortcut;
      const selected = icons.find((icon) => icon.id === id);

      if (!selected) {
        Alert.alert("Icon Not Found", "This icon is no longer available.");
        return;
      }

      if (typeof nexaShortcut?.pinShortcut === "function") {
        const result = await nexaShortcut.pinShortcut(
          `nexa-icon-${selected.id}`,
          "NEXA",
          selected.uri,
        );

        if (result === false) {
          Alert.alert(
            "Shortcut Not Available",
            "Android could not create the NEXA home-screen shortcut on this device.",
          );
          return;
        }

        await AsyncStorage.setItem(SELECTED_ICON_KEY, id);
        setSelectedIconId(id);

        Alert.alert(
          "NEXA Shortcut Ready",
          "Android will add or update your NEXA home-screen shortcut using this image. Follow the Android prompt if one appears.",
        );
        return;
      }

      await AsyncStorage.setItem(SELECTED_ICON_KEY, id);
      setSelectedIconId(id);

      Alert.alert(
        "Icon Selected",
        "This image is now selected in NEXA. The native home-screen shortcut is not available in this build.",
      );
    } catch (error) {
      console.log("Failed to select icon:", error);
      Alert.alert(
        "Couldn't Use Icon",
        "NEXA could not create the home-screen shortcut with this image.",
      );
    }
  };

  const resetToDefault = async () => {
    try {
      await AsyncStorage.removeItem(SELECTED_ICON_KEY);
      setSelectedIconId(null);

      Alert.alert("Default Icon", "NEXA will use its default icon.");
    } catch (error) {
      console.log("Failed to reset icon:", error);
    }
  };

  const addIcon = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Needed",
          "Please allow NEXA to access your photos so you can choose an app icon.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const newIcons: IconItem[] = result.assets.map((asset, index) => ({
        id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        uri: asset.uri,
      }));

      await saveIcons([...icons, ...newIcons]);
    } catch (error) {
      console.log("Failed to add app icons:", error);

      Alert.alert(
        "Couldn't Add Images",
        "Something went wrong while selecting the images.",
      );
    }
  };

  const removeIcon = (id: string) => {
    Alert.alert(
      "Remove Icon?",
      "Do you want to remove this image from your NEXA icon gallery?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            const nextIcons = icons.filter((icon) => icon.id !== id);

            await saveIcons(nextIcons);

            if (selectedIconId === id) {
              await resetToDefault();
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View
        style={[
          styles.loadingScreen,
          {
            backgroundColor: edgeBackground,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <View
          style={[styles.loadingCard, { backgroundColor: centerBackground }]}
        >
          <View style={[styles.loadingIcon, { backgroundColor: accent.soft }]}>
            <Ionicons name="sparkles" size={24} color={accent.color} />
          </View>
          <Text style={[styles.loadingTitle, { color: colors.text }]}>
            NEXA
          </Text>
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading your icon space...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.outerScreen,
        {
          backgroundColor: edgeBackground,
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}
    >
      <View
        style={[
          styles.innerScreen,
          {
            backgroundColor: centerBackground,
            borderColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.82)",
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.backButton,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.09)"
                    : "rgba(255,255,255,0.84)",
                },
              ]}
              hitSlop={10}
            >
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>

            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: accent.color }]}>
                NEXA • PERSONALIZE
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                App Icon
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Give your NEXA shortcut a look that feels like you.
              </Text>
            </View>

            <View
              style={[styles.headerCount, { backgroundColor: accent.soft }]}
            >
              <Text style={[styles.headerCountNumber, { color: accent.color }]}>
                {totalIcons}
              </Text>
              <Text style={[styles.headerCountLabel, { color: accent.color }]}>
                LOOKS
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.hero,
              {
                backgroundColor: isDark
                  ? mixHex(accent.color, "#000000", 0.78)
                  : mixHex(accent.color, "#FFFFFF", 0.12),
                borderColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(255,255,255,0.78)",
              },
            ]}
          >
            <View style={styles.heroTop}>
              <View style={styles.heroCopy}>
                <View style={styles.heroEyebrowRow}>
                  <Text
                    style={[
                      styles.heroEyebrow,
                      { color: isDark ? "#D9D9E0" : "#FFFFFF" },
                    ]}
                  >
                    CURRENT LOOK
                  </Text>

                  <View
                    style={[
                      styles.activePill,
                      {
                        backgroundColor: isDark
                          ? "rgba(255,255,255,0.12)"
                          : "rgba(255,255,255,0.84)",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.activeDot,
                        { backgroundColor: accent.color },
                      ]}
                    />
                    <Text
                      style={[styles.activePillText, { color: accent.color }]}
                    >
                      ACTIVE
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.heroTitle,
                    { color: isDark ? "#FFFFFF" : "#FFFFFF" },
                  ]}
                >
                  {selectedIcon ? "Your custom NEXA icon" : "NEXA Default"}
                </Text>

                <Text
                  style={[
                    styles.heroDescription,
                    {
                      color: isDark
                        ? "rgba(255,255,255,0.72)"
                        : "rgba(255,255,255,0.82)",
                    },
                  ]}
                >
                  {selectedIcon
                    ? "This is the image currently selected for your NEXA shortcut."
                    : "The original NEXA identity is currently selected."}
                </Text>
              </View>

              <View
                style={[
                  styles.heroIconFrame,
                  {
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.12)"
                      : "rgba(255,255,255,0.92)",
                    borderColor: isDark
                      ? "rgba(255,255,255,0.12)"
                      : "rgba(255,255,255,0.7)",
                  },
                ]}
              >
                {selectedIcon ? (
                  <Image
                    source={{ uri: selectedIcon.uri }}
                    style={styles.heroIconImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.defaultHeroIcon,
                      { backgroundColor: accent.color },
                    ]}
                  >
                    <Text style={styles.defaultHeroText}>N</Text>
                  </View>
                )}
              </View>
            </View>

            <View
              style={[
                styles.heroBottom,
                {
                  borderTopColor: isDark
                    ? "rgba(255,255,255,0.10)"
                    : "rgba(255,255,255,0.35)",
                },
              ]}
            >
              <View>
                <Text
                  style={[
                    styles.heroBottomLabel,
                    {
                      color: isDark
                        ? "rgba(255,255,255,0.60)"
                        : "rgba(255,255,255,0.72)",
                    },
                  ]}
                >
                  THEME
                </Text>
                <Text style={styles.heroBottomValue}>
                  {isDark ? "Dark" : "Light"} • {accent.name}
                </Text>
              </View>

              <View style={styles.heroThemeDotRow}>
                <View
                  style={[styles.themeDot, { backgroundColor: accent.color }]}
                />
                <Text style={styles.heroThemeText}>Updates with Settings</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Icon gallery
              </Text>
              <Text
                style={[
                  styles.sectionSubtitle,
                  { color: colors.textSecondary },
                ]}
              >
                Choose a saved image or add a new one.
              </Text>
            </View>

            <View style={[styles.galleryBadge, { backgroundColor: iconPanel }]}>
              <Ionicons name="images-outline" size={15} color={accent.color} />
              <Text style={[styles.galleryBadgeText, { color: accent.color }]}>
                {icons.length}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={addIcon}
            style={({ pressed }) => [
              styles.addButton,
              {
                backgroundColor: accent.color,
                shadowColor: accent.color,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View style={styles.addIconCircle}>
              <Ionicons name="add" size={25} color={accent.color} />
            </View>

            <View style={styles.addCopy}>
              <Text style={styles.addTitle}>Add from gallery</Text>
              <Text style={styles.addSubtitle}>
                Select one or multiple square images
              </Text>
            </View>

            <Ionicons name="arrow-forward" size={21} color="#FFFFFF" />
          </Pressable>

          <View
            style={[
              styles.defaultCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[styles.defaultPreview, { backgroundColor: accent.soft }]}
            >
              <View
                style={[
                  styles.defaultPreviewInner,
                  { backgroundColor: accent.color },
                ]}
              >
                <Text style={styles.defaultPreviewText}>N</Text>
              </View>
            </View>

            <View style={styles.defaultInfo}>
              <View style={styles.defaultTitleRow}>
                <Text style={[styles.defaultTitle, { color: colors.text }]}>
                  NEXA Default
                </Text>
                {selectedIconId === null && (
                  <View
                    style={[
                      styles.selectedMiniPill,
                      { backgroundColor: accent.soft },
                    ]}
                  >
                    <Ionicons name="checkmark" size={12} color={accent.color} />
                    <Text
                      style={[styles.selectedMiniText, { color: accent.color }]}
                    >
                      SELECTED
                    </Text>
                  </View>
                )}
              </View>

              <Text
                style={[
                  styles.defaultSubtitle,
                  { color: colors.textSecondary },
                ]}
              >
                Original NEXA identity
              </Text>

              <Pressable
                onPress={resetToDefault}
                style={[
                  styles.defaultUseButton,
                  {
                    backgroundColor:
                      selectedIconId === null ? accent.color : iconPanel,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.defaultUseText,
                    {
                      color: selectedIconId === null ? "#FFFFFF" : accent.color,
                    },
                  ]}
                >
                  {selectedIconId === null ? "Using default" : "Use default"}
                </Text>
              </Pressable>
            </View>
          </View>

          {icons.length > 0 && (
            <View style={styles.grid}>
              {icons.map((icon, index) => {
                const selected = selectedIconId === icon.id;

                return (
                  <View
                    key={icon.id}
                    style={[
                      styles.iconCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: selected ? accent.color : colors.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => selectIcon(icon.id)}
                      style={({ pressed }) => [
                        styles.imageWrapper,
                        {
                          backgroundColor: iconPanel,
                          opacity: pressed ? 0.86 : 1,
                        },
                      ]}
                    >
                      <Image
                        source={{ uri: icon.uri }}
                        style={styles.iconImage}
                        resizeMode="cover"
                      />

                      <View
                        style={[
                          styles.imageShade,
                          {
                            backgroundColor: selected
                              ? `${accent.color}22`
                              : "transparent",
                          },
                        ]}
                      />

                      <View style={styles.imageIndex}>
                        <Text style={styles.imageIndexText}>
                          {String(index + 1).padStart(2, "0")}
                        </Text>
                      </View>

                      {selected && (
                        <View
                          style={[
                            styles.checkBadge,
                            { backgroundColor: accent.color },
                          ]}
                        >
                          <Ionicons
                            name="checkmark"
                            size={17}
                            color="#FFFFFF"
                          />
                        </View>
                      )}
                    </Pressable>

                    <View style={styles.iconCardBottom}>
                      <View style={styles.iconCardCopy}>
                        <Text
                          style={[styles.iconCardTitle, { color: colors.text }]}
                        >
                          Custom look
                        </Text>
                        <Text
                          style={[
                            styles.iconCardSubtitle,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {selected ? "Currently selected" : "Saved locally"}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => removeIcon(icon.id)}
                        style={[
                          styles.removeButton,
                          { backgroundColor: iconPanel },
                        ]}
                        hitSlop={6}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color="#D9534F"
                        />
                      </Pressable>
                    </View>

                    <Pressable
                      onPress={() => selectIcon(icon.id)}
                      style={[
                        styles.useButton,
                        {
                          backgroundColor: selected ? accent.color : iconPanel,
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          selected
                            ? "checkmark-circle"
                            : "color-palette-outline"
                        }
                        size={16}
                        color={selected ? "#FFFFFF" : accent.color}
                      />
                      <Text
                        style={[
                          styles.useButtonText,
                          {
                            color: selected ? "#FFFFFF" : accent.color,
                          },
                        ]}
                      >
                        {selected ? "Selected" : "Use this icon"}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}

          {icons.length === 0 && (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.emptyIcon, { backgroundColor: iconPanel }]}>
                <Ionicons name="image-outline" size={28} color={accent.color} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Your gallery is empty
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Add a photo from your gallery and it will appear here as a
                reusable NEXA icon.
              </Text>
            </View>
          )}

          <View
            style={[
              styles.noteCard,
              {
                backgroundColor: iconPanel,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.noteIcon, { backgroundColor: accent.soft }]}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={accent.color}
              />
            </View>

            <View style={styles.noteCopy}>
              <Text style={[styles.noteTitle, { color: colors.text }]}>
                Private on this device
              </Text>
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                Your icon gallery is stored locally. Changing the NEXA accent or
                light/dark theme updates this screen automatically.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerScreen: {
    flex: 1,
  },

  innerScreen: {
    flex: 1,
    marginHorizontal: 9,
    borderRadius: 32,
    borderWidth: 1,
    overflow: "hidden",
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 42,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  headerCopy: {
    flex: 1,
    paddingRight: 8,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.7,
    marginBottom: 3,
  },

  title: {
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "900",
    letterSpacing: -0.8,
  },

  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "500",
    marginTop: 3,
  },

  headerCount: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  headerCountNumber: {
    fontSize: 17,
    lineHeight: 19,
    fontWeight: "900",
  },

  headerCountLabel: {
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 1,
    marginTop: 2,
  },

  hero: {
    borderRadius: 27,
    borderWidth: 1,
    padding: 18,
    marginBottom: 27,
  },

  heroTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  heroCopy: {
    flex: 1,
    paddingRight: 14,
  },

  heroEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 7,
  },

  heroEyebrow: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },

  activePill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginLeft: 8,
  },

  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },

  activePillText: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.7,
  },

  heroTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900",
    letterSpacing: -0.35,
  },

  heroDescription: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: "500",
    marginTop: 5,
  },

  heroIconFrame: {
    width: 96,
    height: 96,
    borderRadius: 27,
    borderWidth: 1,
    padding: 5,
    alignItems: "center",
    justifyContent: "center",
  },

  heroIconImage: {
    width: "100%",
    height: "100%",
    borderRadius: 22,
  },

  defaultHeroIcon: {
    width: "100%",
    height: "100%",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  defaultHeroText: {
    color: "#FFFFFF",
    fontSize: 42,
    lineHeight: 47,
    fontWeight: "900",
  },

  heroBottom: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 17,
    paddingTop: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  heroBottomLabel: {
    fontSize: 7.5,
    fontWeight: "900",
    letterSpacing: 1.3,
  },

  heroBottomValue: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 3,
  },

  heroThemeDotRow: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 10,
  },

  themeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },

  heroThemeText: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 9,
    fontWeight: "700",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 11,
  },

  sectionTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900",
    letterSpacing: -0.3,
  },

  sectionSubtitle: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: "500",
    marginTop: 2,
  },

  galleryBadge: {
    minWidth: 42,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  galleryBadgeText: {
    fontSize: 11,
    fontWeight: "900",
  },

  addButton: {
    minHeight: 66,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  addIconCircle: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  addCopy: {
    flex: 1,
  },

  addTitle: {
    color: "#FFFFFF",
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: "900",
  },

  addSubtitle: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: "500",
    marginTop: 2,
  },

  defaultCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    marginBottom: 15,
  },

  defaultPreview: {
    width: 91,
    height: 91,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },

  defaultPreviewInner: {
    width: 65,
    height: 65,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  defaultPreviewText: {
    color: "#FFFFFF",
    fontSize: 31,
    fontWeight: "900",
  },

  defaultInfo: {
    flex: 1,
    marginLeft: 13,
    paddingVertical: 2,
  },

  defaultTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },

  defaultTitle: {
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: "900",
  },

  selectedMiniPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginLeft: 7,
    marginTop: 1,
  },

  selectedMiniText: {
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.7,
    marginLeft: 3,
  },

  defaultSubtitle: {
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: "500",
    marginTop: 4,
  },

  defaultUseButton: {
    alignSelf: "flex-start",
    minHeight: 31,
    borderRadius: 10,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 9,
  },

  defaultUseText: {
    fontSize: 9.5,
    fontWeight: "900",
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  iconCard: {
    width: "48.2%",
    borderRadius: 21,
    borderWidth: 1,
    padding: 9,
    marginBottom: 13,
  },

  imageWrapper: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 16,
    overflow: "hidden",
  },

  iconImage: {
    width: "100%",
    height: "100%",
  },

  imageShade: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },

  imageIndex: {
    position: "absolute",
    left: 7,
    top: 7,
    minWidth: 27,
    height: 23,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.48)",
  },

  imageIndexText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.7,
  },

  checkBadge: {
    position: "absolute",
    right: 7,
    top: 7,
    width: 29,
    height: 29,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  iconCardBottom: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 9,
  },

  iconCardCopy: {
    flex: 1,
    paddingRight: 5,
  },

  iconCardTitle: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: "900",
  },

  iconCardSubtitle: {
    fontSize: 9,
    lineHeight: 13,
    fontWeight: "500",
    marginTop: 1,
  },

  removeButton: {
    width: 31,
    height: 31,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  useButton: {
    minHeight: 34,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    gap: 5,
  },

  useButtonText: {
    fontSize: 9.5,
    fontWeight: "900",
  },

  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 27,
    alignItems: "center",
    marginBottom: 14,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "900",
  },

  emptyText: {
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 5,
    maxWidth: 285,
  },

  noteCard: {
    borderRadius: 19,
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 2,
  },

  noteIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  noteCopy: {
    flex: 1,
    paddingTop: 1,
  },

  noteTitle: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "900",
  },

  noteText: {
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: "500",
    marginTop: 2,
  },

  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingCard: {
    width: "82%",
    maxWidth: 330,
    borderRadius: 28,
    padding: 24,
    alignItems: "center",
  },

  loadingIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },

  loadingTitle: {
    fontSize: 19,
    fontWeight: "900",
  },

  loadingText: {
    fontSize: 11.5,
    marginTop: 3,
  },
});
