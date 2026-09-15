import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

const BIOMETRIC_KEY = "nexa_biometric_v1";
const PIN_KEY = "nexa_app_pin_v1";
const LOCK_IMAGES_KEY = "nexa_lock_images_v1";
const LAST_LOCK_IMAGE_KEY = "nexa_lock_last_image_v1";

type LockImage = {
  id: string;
  uri: string;
  label?: string;
  custom?: boolean;
};

type Props = {
  onUnlocked: () => void;
};

export default function NexaLockScreen({ onUnlocked }: Props) {
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [pin, setPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);

  const [message, setMessage] = useState("Enter your PIN");

  const [selectedWallpaper, setSelectedWallpaper] = useState<LockImage | null>(
    null,
  );

  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadLockData = async () => {
      try {
        const [savedPin, biometric, savedImages, lastImageId] =
          await Promise.all([
            SecureStore.getItemAsync(PIN_KEY),
            SecureStore.getItemAsync(BIOMETRIC_KEY),
            AsyncStorage.getItem(LOCK_IMAGES_KEY),
            AsyncStorage.getItem(LAST_LOCK_IMAGE_KEY),
          ]);

        let wallpapers: LockImage[] = [];

        if (savedImages) {
          try {
            const parsed = JSON.parse(savedImages);

            if (Array.isArray(parsed)) {
              wallpapers = parsed.filter(
                (item): item is LockImage =>
                  item &&
                  typeof item === "object" &&
                  typeof item.uri === "string",
              );
            }
          } catch {
            wallpapers = [];
          }
        }

        let chosenWallpaper: LockImage | null = null;

        if (wallpapers.length > 0) {
          /*
           * Choose a random wallpaper.
           *
           * When there is more than one wallpaper, avoid showing
           * the exact same wallpaper that was used last time.
           */
          let candidates = wallpapers;

          if (wallpapers.length > 1 && lastImageId) {
            const filtered = wallpapers.filter(
              (item) => item.id !== lastImageId,
            );

            if (filtered.length > 0) {
              candidates = filtered;
            }
          }

          const randomIndex = Math.floor(Math.random() * candidates.length);

          chosenWallpaper = candidates[randomIndex];

          await AsyncStorage.setItem(LAST_LOCK_IMAGE_KEY, chosenWallpaper.id);
        }

        if (!mounted) return;

        setStoredPin(savedPin);
        setBiometricEnabled(biometric === "true");
        setSelectedWallpaper(chosenWallpaper);
        setReady(true);
      } catch (error) {
        console.log("Failed to load NEXA lock data:", error);

        if (!mounted) return;

        setStoredPin(null);
        setBiometricEnabled(false);
        setSelectedWallpaper(null);
        setReady(true);
      }
    };

    void loadLockData();

    return () => {
      mounted = false;
    };
  }, []);

  const unlock = async (pinToCheck = pin) => {
    if (!storedPin) {
      setMessage("PIN is not configured yet");
      return;
    }

    if (pinToCheck === storedPin) {
      setMessage("Unlocked");

      setTimeout(() => {
        onUnlocked();
      }, 180);

      return;
    }

    setPin("");
    setMessage("Incorrect PIN");
  };

  const pressKey = (key: string) => {
    if (key === "clear") {
      setPin("");
      setMessage("Enter your PIN");
      return;
    }

    if (key === "delete") {
      setPin((value) => value.slice(0, -1));
      setMessage("Enter your PIN");
      return;
    }

    if (key === "enter") {
      void unlock(pin);
      return;
    }

    if (!/^\d$/.test(key)) {
      return;
    }

    if (pin.length >= 6) {
      return;
    }

    const nextPin = pin + key;

    setPin(nextPin);
    setMessage("Enter your PIN");

    if (nextPin.length === 6) {
      setTimeout(() => {
        void unlock(nextPin);
      }, 120);
    }
  };

  const useBiometric = async () => {
    if (!biometricEnabled) {
      return;
    }

    try {
      const hardwareAvailable = await LocalAuthentication.hasHardwareAsync();

      if (!hardwareAvailable) {
        setMessage("Biometric unlock is unavailable");
        return;
      }

      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!enrolled) {
        setMessage("No biometric is enrolled");
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock NEXA",
        cancelLabel: "Use PIN",
        disableDeviceFallback: true,
      });

      if (result.success) {
        setMessage("Unlocked");

        setTimeout(() => {
          onUnlocked();
        }, 180);
      } else {
        setMessage("Use your PIN");
      }
    } catch (error) {
      console.log("Biometric unlock failed:", error);
      setMessage("Use your PIN");
    }
  };

  if (!ready) {
    return null;
  }

  const keypadKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <View style={styles.root}>
      {selectedWallpaper ? (
        <>
          <ImageBackground
            source={{ uri: selectedWallpaper.uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />

          <View style={styles.wallpaperOverlay} />
          <LinearGradient
            colors={
              isDark
                ? ["rgba(0,0,0,0.46)", "rgba(0,0,0,0.08)", "rgba(0,0,0,0.50)"]
                : [
                    "rgba(255,255,255,0.52)",
                    "rgba(255,255,255,0.10)",
                    "rgba(255,255,255,0.58)",
                  ]
            }
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : (
        <View style={styles.defaultBackground} />
      )}

      <View pointerEvents="none" style={styles.contrastPanel} />

      <View style={styles.content}>
        <View style={styles.brandBlock}>
          <Text style={styles.brand}>N E X A</Text>

          <Text style={styles.tagline}>
            DISCIPLINE TODAY. A BRIGHTER TOMORROW.
          </Text>
        </View>

        <View style={styles.promptBlock}>
          {biometricEnabled && (
            <Pressable
              onPress={() => void useBiometric()}
              style={({ pressed }) => [
                styles.bioButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.bioIcon}>♢</Text>
            </Pressable>
          )}

          <Text style={styles.title}>{message}</Text>

          <View style={styles.dots}>
            {Array.from({ length: 6 }).map((_, index) => (
              <View
                key={index}
                style={[styles.dot, index < pin.length && styles.dotFilled]}
              />
            ))}
          </View>
        </View>

        <View style={styles.keypad}>
          {keypadKeys.map((key) => (
            <Pressable
              key={key}
              onPress={() => pressKey(key)}
              style={({ pressed }) => [
                styles.key,
                pressed && styles.keyPressed,
              ]}
            >
              <Text style={styles.keyText}>{key}</Text>
            </Pressable>
          ))}

          <Pressable
            onPress={() => pressKey("clear")}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
          >
            <Text style={styles.smallKeyText}>Clear</Text>
          </Pressable>

          <Pressable
            onPress={() => pressKey("0")}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
          >
            <Text style={styles.keyText}>0</Text>
          </Pressable>

          <Pressable
            onPress={() => pressKey("delete")}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
          >
            <Text style={styles.deleteText}>←</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => pressKey("enter")}
          style={({ pressed }) => [
            styles.enterButton,
            pressed && styles.enterPressed,
          ]}
        >
          <Text style={styles.enterText}>Enter</Text>
        </Pressable>

        <Pressable
          onPress={() => setMessage("Use your saved PIN or biometric unlock")}
        >
          <Text style={styles.forgot}>Forgot PIN?</Text>
        </Pressable>

        <Text style={styles.bottomLine}>YOUR VISION. YOUR LOCK SCREEN.</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: NexaColors, isDark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: "#08090C",
    },

    defaultBackground: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: "#08090C",
    },

    wallpaperOverlay: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: isDark ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.12)",
    },

    contrastPanel: {
      position: "absolute",
      top: 72,
      bottom: 70,
      left: 12,
      right: 12,
      borderRadius: 34,
      backgroundColor: isDark ? "rgba(8,10,14,0.18)" : "rgba(255,255,255,0.18)",
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(17,17,17,0.10)",
    },

    content: {
      flex: 1,
      paddingHorizontal: 26,
      paddingTop: 54,
      paddingBottom: 28,
      alignItems: "center",
      justifyContent: "space-between",
    },

    brandBlock: {
      width: "100%",
      alignItems: "flex-start",
    },

    brand: {
      fontSize: 34,
      letterSpacing: 8,
      fontWeight: "300",
      color: isDark ? "#FFFFFF" : "#111111",
    },

    tagline: {
      marginTop: 7,
      fontSize: 8,
      letterSpacing: 2,
      fontWeight: "700",
      color: isDark ? "rgba(255,255,255,0.78)" : "rgba(17,17,17,0.72)",
    },

    promptBlock: {
      alignItems: "center",
      marginTop: 8,
    },

    bioButton: {
      width: 62,
      height: 62,
      borderRadius: 31,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark
        ? "rgba(25,25,25,0.72)"
        : "rgba(255,255,255,0.72)",
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.28)" : "rgba(17,17,17,0.18)",
      marginBottom: 15,
    },

    bioIcon: {
      color: isDark ? "#FFFFFF" : "#111111",
      fontSize: 31,
    },

    pressed: {
      opacity: 0.7,
    },

    title: {
      fontSize: 25,
      fontWeight: "500",
      letterSpacing: 1.2,
      color: isDark ? "#FFFFFF" : "#111111",
      textAlign: "center",
    },

    dots: {
      flexDirection: "row",
      gap: 14,
      marginTop: 23,
    },

    dot: {
      width: 38,
      height: 2,
      backgroundColor: isDark
        ? "rgba(255,255,255,0.42)"
        : "rgba(17,17,17,0.30)",
    },

    dotFilled: {
      backgroundColor: isDark ? "#FFFFFF" : "#111111",
    },

    keypad: {
      width: "100%",
      maxWidth: 360,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 12,
      marginTop: 10,
    },

    key: {
      width: "30.5%",
      aspectRatio: 1,
      maxHeight: 74,
      borderRadius: 38,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark
        ? "rgba(35,39,43,0.82)"
        : "rgba(255,255,255,0.72)",
      borderWidth: 1,
      borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(17,17,17,0.12)",
    },

    keyPressed: {
      transform: [{ scale: 0.94 }],
      opacity: 0.8,
    },

    keyText: {
      fontSize: 30,
      fontWeight: "400",
      color: isDark ? "#FFFFFF" : "#111111",
    },

    smallKeyText: {
      fontSize: 14,
      fontWeight: "600",
      color: isDark ? "#FFFFFF" : "#111111",
    },

    deleteText: {
      fontSize: 31,
      fontWeight: "400",
      color: isDark ? "#FFFFFF" : "#111111",
    },

    enterButton: {
      width: "100%",
      maxWidth: 360,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
    },

    enterPressed: {
      opacity: 0.82,
      transform: [{ scale: 0.98 }],
    },

    enterText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "800",
      letterSpacing: 0.5,
    },

    forgot: {
      color: isDark ? "rgba(255,255,255,0.88)" : "rgba(17,17,17,0.80)",
      textDecorationLine: "underline",
      fontSize: 13,
      marginTop: 6,
    },

    bottomLine: {
      color: isDark ? "rgba(255,255,255,0.72)" : "rgba(17,17,17,0.65)",
      fontSize: 9,
      letterSpacing: 1.2,
      fontWeight: "700",
      marginTop: 4,
    },
  });
