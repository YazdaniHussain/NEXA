import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

const APP_LOCK_KEY = "nexa_app_lock_v1";
const BIOMETRIC_KEY = "nexa_biometric_v1";
const PIN_KEY = "nexa_app_pin_v1";
const LOCK_IMAGES_KEY = "nexa_lock_images_v1";

type PinMode = "create" | "change" | "new" | "confirm" | "confirm-new" | null;

type LockImage = {
  id: string;
  uri: string;
  label?: string;
  custom?: boolean;
};

export default function SecurityScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [appLock, setAppLock] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const [lockImages, setLockImages] = useState<LockImage[]>([]);
  const [wallpaperModalVisible, setWallpaperModalVisible] = useState(false);

  const [pinMode, setPinMode] = useState<PinMode>(null);
  const [pinVisible, setPinVisible] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [confirmValue, setConfirmValue] = useState("");
  const [temporaryPin, setTemporaryPin] = useState("");

  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [deviceModalVisible, setDeviceModalVisible] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadSecuritySettings = async () => {
      try {
        if (Platform.OS === "web") {
          if (!mounted) return;
          setAppLock(false);
          setBiometric(false);
          return;
        }

        const [savedAppLock, savedBiometric] = await Promise.all([
          SecureStore.getItemAsync(APP_LOCK_KEY),
          SecureStore.getItemAsync(BIOMETRIC_KEY),
        ]);

        if (!mounted) return;

        const lockEnabled = savedAppLock === "true";
        const biometricEnabled = savedBiometric === "true" && lockEnabled;

        setAppLock(lockEnabled);
        setBiometric(biometricEnabled);

        const savedImages = await AsyncStorage.getItem(LOCK_IMAGES_KEY);
        if (savedImages) {
          try {
            const parsed = JSON.parse(savedImages);
            if (Array.isArray(parsed)) {
              const validImages = parsed.filter(
                (item): item is LockImage =>
                  item &&
                  typeof item === "object" &&
                  typeof item.id === "string" &&
                  typeof item.uri === "string",
              );
              setLockImages(validImages);
            }
          } catch {
            setLockImages([]);
          }
        }
      } catch (error) {
        console.log("Failed to load security settings:", error);
      }
    };

    void loadSecuritySettings();

    return () => {
      mounted = false;
    };
  }, []);

  const openPinModal = (mode: Exclude<PinMode, null>) => {
    setPinMode(mode);
    setPinValue("");
    setConfirmValue("");
    setTemporaryPin("");
    setPinVisible(true);
  };

  const closePinModal = () => {
    setPinVisible(false);
    setPinMode(null);
    setPinValue("");
    setConfirmValue("");
    setTemporaryPin("");
  };

  const validatePin = (value: string) => {
    if (!/^\d{4,6}$/.test(value)) {
      Alert.alert("Invalid PIN", "Your NEXA PIN must contain 4 to 6 digits.");
      return false;
    }

    return true;
  };

  const saveNewPin = async (value: string) => {
    await SecureStore.setItemAsync(PIN_KEY, value);
    await SecureStore.setItemAsync(APP_LOCK_KEY, "true");
    setAppLock(true);
  };

  const handlePinContinue = async () => {
    if (pinMode === "create") {
      if (!validatePin(pinValue)) return;

      setTemporaryPin(pinValue);
      setPinValue("");
      setConfirmValue("");
      setPinMode("confirm");
      return;
    }

    if (pinMode === "confirm") {
      if (confirmValue !== temporaryPin) {
        Alert.alert("PINs don't match", "Please enter the same PIN again.");
        setConfirmValue("");
        return;
      }

      await saveNewPin(confirmValue);
      closePinModal();

      Alert.alert("App Lock enabled", "Your NEXA PIN has been saved securely.");
      return;
    }

    if (pinMode === "change") {
      const savedPin = await SecureStore.getItemAsync(PIN_KEY);

      if (!savedPin) {
        closePinModal();
        openPinModal("create");
        return;
      }

      if (pinValue !== savedPin) {
        Alert.alert(
          "Incorrect PIN",
          "The current PIN you entered is incorrect.",
        );
        setPinValue("");
        return;
      }

      setPinValue("");
      setConfirmValue("");
      setTemporaryPin("");
      setPinMode("new");
      return;
    }

    if (pinMode === "new") {
      if (!validatePin(pinValue)) return;

      setTemporaryPin(pinValue);
      setPinValue("");
      setConfirmValue("");
      setPinMode("confirm-new");
      return;
    }

    if (pinMode === "confirm-new") {
      await handleNewPinConfirmation();
    }
  };

  const handleNewPinConfirmation = async () => {
    if (temporaryPin.length === 0) {
      return;
    }

    if (!validatePin(confirmValue)) return;

    if (confirmValue !== temporaryPin) {
      Alert.alert("PINs don't match", "Please enter the same new PIN again.");
      setConfirmValue("");
      return;
    }

    await SecureStore.setItemAsync(PIN_KEY, confirmValue);

    closePinModal();

    Alert.alert("PIN changed", "Your NEXA app-lock PIN has been updated.");
  };

  const toggleAppLock = async (value: boolean) => {
    if (value) {
      const existingPin = await SecureStore.getItemAsync(PIN_KEY);

      if (!existingPin) {
        openPinModal("create");
        return;
      }

      await SecureStore.setItemAsync(APP_LOCK_KEY, "true");

      setAppLock(true);

      Alert.alert(
        "App Lock enabled",
        "NEXA will ask for your saved PIN when you open the app.",
      );

      return;
    }

    await SecureStore.setItemAsync(APP_LOCK_KEY, "false");

    await SecureStore.setItemAsync(BIOMETRIC_KEY, "false");

    setAppLock(false);
    setBiometric(false);
  };

  const toggleBiometric = async (value: boolean) => {
    if (!appLock) {
      Alert.alert(
        "Enable App Lock first",
        "Biometric unlock works together with your NEXA app PIN.",
      );
      return;
    }

    if (!value) {
      await SecureStore.setItemAsync(BIOMETRIC_KEY, "false");

      setBiometric(false);
      return;
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();

      if (!hasHardware) {
        Alert.alert(
          "Biometric unlock unavailable",
          "This device does not appear to have biometric hardware.",
        );
        return;
      }

      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!enrolled) {
        Alert.alert(
          "Biometric setup required",
          "Set up fingerprint or face unlock on your device first.",
        );
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Enable biometric unlock for NEXA",
        cancelLabel: "Cancel",
        disableDeviceFallback: true,
      });

      if (!result.success) {
        return;
      }

      await SecureStore.setItemAsync(BIOMETRIC_KEY, "true");

      setBiometric(true);

      Alert.alert(
        "Biometric unlock enabled",
        "You can now use your device biometric to unlock NEXA.",
      );
    } catch {
      Alert.alert(
        "Biometric error",
        "NEXA could not activate biometric unlock on this device.",
      );
    }
  };

  const saveLockImages = async (images: LockImage[]) => {
    setLockImages(images);
    await AsyncStorage.setItem(LOCK_IMAGES_KEY, JSON.stringify(images));
  };

  const addLockWallpapers = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Photo access needed",
          "Allow NEXA to access your photos so you can choose lock-screen wallpapers.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: 0,
        quality: 1,
      });

      if (result.canceled || result.assets.length === 0) {
        return;
      }

      const newImages: LockImage[] = result.assets
        .filter((asset) => typeof asset.uri === "string")
        .map((asset, index) => ({
          id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
          uri: asset.uri,
          label: "Lock wallpaper",
          custom: true,
        }));

      const existingUris = new Set(lockImages.map((image) => image.uri));
      const uniqueNewImages = newImages.filter(
        (image) => !existingUris.has(image.uri),
      );

      if (uniqueNewImages.length === 0) {
        Alert.alert(
          "Already added",
          "Those wallpapers are already in your NEXA collection.",
        );
        return;
      }

      await saveLockImages([...lockImages, ...uniqueNewImages]);
      setWallpaperModalVisible(true);
    } catch (error) {
      console.log("Failed to add lock wallpapers:", error);
      Alert.alert(
        "Could not add wallpapers",
        "NEXA could not access those images.",
      );
    }
  };

  const removeLockWallpaper = (id: string) => {
    Alert.alert(
      "Remove wallpaper?",
      "This image will no longer appear on your NEXA lock screen.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            void saveLockImages(lockImages.filter((image) => image.id !== id));
          },
        },
      ],
    );
  };

  const clearAllLockWallpapers = () => {
    if (lockImages.length === 0) return;

    Alert.alert(
      "Remove all wallpapers?",
      "NEXA will return to its default lock-screen background until you add new images.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove all",
          style: "destructive",
          onPress: () => {
            void saveLockImages([]);
          },
        },
      ],
    );
  };

  const changePin = async () => {
    const savedPin = await SecureStore.getItemAsync(PIN_KEY);

    if (!savedPin) {
      openPinModal("create");
      return;
    }

    setPinMode("change");
    setPinValue("");
    setConfirmValue("");
    setTemporaryPin("");
    setPinVisible(true);
  };

  const showAccountSecurity = () => {
    setAccountModalVisible(true);
  };

  const showActiveDevices = () => {
    setDeviceModalVisible(true);
  };

  const pinTitle =
    pinMode === "create"
      ? "Create your PIN"
      : pinMode === "confirm"
        ? "Confirm your PIN"
        : pinMode === "change"
          ? "Enter current PIN"
          : pinMode === "new"
            ? "Create a new PIN"
            : pinMode === "confirm-new"
              ? "Confirm new PIN"
              : "Set your PIN";

  const pinDescription =
    pinMode === "create"
      ? "Choose a 4–6 digit PIN for your NEXA app lock."
      : pinMode === "confirm"
        ? "Enter the same PIN again to confirm it."
        : pinMode === "change"
          ? "Enter your current NEXA PIN first."
          : pinMode === "new"
            ? "Choose a new 4–6 digit PIN."
            : pinMode === "confirm-new"
              ? "Enter the new PIN again to confirm it."
              : "Protect your personal space.";

  const pinInputValue =
    pinMode === "confirm" || pinMode === "confirm-new"
      ? confirmValue
      : pinValue;

  const handlePinChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);

    if (pinMode === "confirm" || pinMode === "confirm-new") {
      setConfirmValue(digits);
    } else {
      setPinValue(digits);
    }
  };

  const handlePinAction = () => {
    void handlePinContinue();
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
            <Text style={styles.eyebrow}>NEXA • PROTECTION</Text>

            <Text style={styles.title}>Privacy & Security</Text>

            <Text style={styles.subtitle}>
              Keep your personal growth journey private and protected.
            </Text>
          </View>

          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        {/* SECURITY STATUS */}

        <View style={styles.securityCard}>
          <View style={styles.securityIcon}>
            <Text style={styles.securityEmoji}>🔐</Text>
          </View>

          <View style={styles.securityInfo}>
            <Text style={styles.securityTitle}>Your space is yours.</Text>

            <Text style={styles.securitySubtitle}>
              Security controls are managed by you.
            </Text>
          </View>

          <View style={styles.secureBadge}>
            <Text style={styles.secureBadgeText}>
              {appLock ? "PROTECTED" : "PRIVATE"}
            </Text>
          </View>
        </View>

        {/* APP PROTECTION */}

        <Text style={styles.sectionLabel}>APP PROTECTION</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>🔒</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>App lock</Text>

              <Text style={styles.rowSubtitle}>
                Require a PIN when opening NEXA.
              </Text>
            </View>

            <Switch
              value={appLock}
              onValueChange={toggleAppLock}
              trackColor={{
                false: colors.border,
                true: colors.accentSoft,
              }}
              thumbColor={appLock ? colors.accent : colors.surface}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>👆</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Biometric unlock</Text>

              <Text style={styles.rowSubtitle}>
                Use your device fingerprint or face unlock.
              </Text>
            </View>

            <Switch
              value={biometric}
              onValueChange={toggleBiometric}
              disabled={!appLock}
              trackColor={{
                false: colors.border,
                true: colors.accentSoft,
              }}
              thumbColor={biometric && appLock ? colors.accent : colors.surface}
            />
          </View>

          {appLock && (
            <>
              <View style={styles.divider} />

              <Pressable
                style={({ pressed }) => [
                  styles.actionRow,
                  pressed && styles.rowPressed,
                ]}
                onPress={changePin}
              >
                <View style={styles.iconBox}>
                  <Text style={styles.icon}>🔢</Text>
                </View>

                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Change PIN</Text>

                  <Text style={styles.rowSubtitle}>
                    Update your NEXA app-lock PIN.
                  </Text>
                </View>

                <Text style={styles.arrow}>›</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* LOCK SCREEN WALLPAPERS */}

        <Text style={styles.sectionLabel}>LOCK SCREEN WALLPAPERS</Text>

        <View style={styles.wallpaperCard}>
          <View style={styles.wallpaperHeader}>
            <View style={styles.wallpaperIconBox}>
              <Text style={styles.wallpaperIcon}>🖼️</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Your lock-screen collection</Text>
              <Text style={styles.rowSubtitle}>
                {lockImages.length === 0
                  ? "Add personal images and NEXA will rotate them on the lock screen."
                  : `${lockImages.length} wallpaper${lockImages.length === 1 ? "" : "s"} ready for rotation.`}
              </Text>
            </View>

            <Pressable
              onPress={addLockWallpapers}
              style={({ pressed }) => [
                styles.addWallpaperButton,
                pressed && styles.rowPressed,
              ]}
            >
              <Text style={styles.addWallpaperText}>＋</Text>
            </Pressable>
          </View>

          <View style={styles.divider} />

          <Pressable
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.rowPressed,
            ]}
            onPress={() => setWallpaperModalVisible(true)}
          >
            <View style={styles.iconBox}>
              <Text style={styles.icon}>✨</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Manage wallpapers</Text>
              <Text style={styles.rowSubtitle}>
                Add, preview or remove images from your collection.
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </Pressable>

          {lockImages.length > 0 && (
            <View style={styles.wallpaperPreviewRow}>
              {lockImages.slice(0, 4).map((image) => (
                <Image
                  key={image.id}
                  source={{ uri: image.uri }}
                  style={styles.wallpaperPreview}
                />
              ))}

              {lockImages.length > 4 && (
                <View style={styles.moreWallpaperBadge}>
                  <Text style={styles.moreWallpaperText}>
                    +{lockImages.length - 4}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* ACCOUNT SECURITY */}

        <Text style={styles.sectionLabel}>ACCOUNT SECURITY</Text>

        <View style={styles.card}>
          <Pressable
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.rowPressed,
            ]}
            onPress={showAccountSecurity}
          >
            <View style={styles.iconBox}>
              <Text style={styles.icon}>👤</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Account security</Text>

              <Text style={styles.rowSubtitle}>
                Review how this NEXA installation is protected.
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.rowPressed,
            ]}
            onPress={showActiveDevices}
          >
            <View style={styles.iconBox}>
              <Text style={styles.icon}>📱</Text>
            </View>

            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Active devices</Text>

              <Text style={styles.rowSubtitle}>
                See where your NEXA account is signed in.
              </Text>
            </View>

            <Text style={styles.statusText}>Soon</Text>
          </Pressable>
        </View>

        {/* PRIVACY MESSAGE */}

        <View style={styles.privacyCard}>
          <Text style={styles.privacyIcon}>🛡️</Text>

          <View style={styles.privacyContent}>
            <Text style={styles.privacyTitle}>Built around your privacy.</Text>

            <Text style={styles.privacyText}>
              Your journal, habits, goals, mood and personal reflections are
              yours. NEXA should always give you control over your own data.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>Your life. Your data. Your control.</Text>
      </ScrollView>

      {/* LOCK SCREEN WALLPAPER MODAL */}

      <Modal
        visible={wallpaperModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWallpaperModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.wallpaperModal}>
            <View style={styles.modalTopRow}>
              <View>
                <Text style={styles.infoEyebrow}>NEXA • LOCK SCREEN</Text>
                <Text style={styles.infoTitle}>Wallpaper collection</Text>
              </View>

              <Pressable
                onPress={() => setWallpaperModalVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <Text style={styles.wallpaperModalDescription}>
              Add as many personal images as you like. NEXA keeps their original
              proportions and chooses a wallpaper for the lock screen each time
              it opens.
            </Text>

            <Pressable
              onPress={addLockWallpapers}
              style={({ pressed }) => [
                styles.wallpaperAddFullButton,
                pressed && styles.rowPressed,
              ]}
            >
              <Text style={styles.wallpaperAddFullText}>＋ Add wallpapers</Text>
            </Pressable>

            {lockImages.length === 0 ? (
              <View style={styles.wallpaperEmpty}>
                <Text style={styles.wallpaperEmptyIcon}>🖼️</Text>
                <Text style={styles.wallpaperEmptyTitle}>
                  Your collection is empty
                </Text>
                <Text style={styles.wallpaperEmptyText}>
                  Add your vision, goals, places or anything that makes you want
                  to unlock NEXA and keep moving.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.wallpaperList}
                contentContainerStyle={styles.wallpaperGrid}
                showsVerticalScrollIndicator={false}
              >
                {lockImages.map((image) => (
                  <View key={image.id} style={styles.wallpaperItem}>
                    <Image
                      source={{ uri: image.uri }}
                      style={styles.wallpaperImage}
                      resizeMode="cover"
                    />
                    <Pressable
                      onPress={() => removeLockWallpaper(image.id)}
                      style={({ pressed }) => [
                        styles.wallpaperDeleteButton,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <Text style={styles.wallpaperDeleteText}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            {lockImages.length > 0 && (
              <Pressable
                onPress={clearAllLockWallpapers}
                style={({ pressed }) => [
                  styles.removeAllButton,
                  pressed && styles.rowPressed,
                ]}
              >
                <Text style={styles.removeAllText}>Remove all wallpapers</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>

      {/* PIN MODAL */}

      <Modal
        visible={pinVisible}
        transparent
        animationType="fade"
        onRequestClose={closePinModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.pinModal}>
            <View style={styles.modalTopRow}>
              <View style={styles.modalIcon}>
                <Text style={styles.modalIconText}>🔐</Text>
              </View>

              <Pressable onPress={closePinModal} style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <Text style={styles.modalTitle}>{pinTitle}</Text>

            <Text style={styles.modalDescription}>{pinDescription}</Text>

            <View style={styles.pinDots}>
              {Array.from({ length: 6 }).map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.pinDot,
                    index < pinInputValue.length && styles.pinDotFilled,
                  ]}
                />
              ))}
            </View>

            <TextInput
              value={pinInputValue}
              onChangeText={handlePinChange}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              autoFocus
              style={styles.hiddenPinInput}
            />

            <View style={styles.pinHint}>
              <Text style={styles.pinHintText}>
                {pinInputValue.length}/6 digits
              </Text>
            </View>

            <Pressable
              onPress={handlePinAction}
              disabled={pinInputValue.length < 4}
              style={({ pressed }) => [
                styles.modalPrimaryButton,
                pinInputValue.length < 4 && styles.modalButtonDisabled,
                pressed && pinInputValue.length >= 4 && styles.rowPressed,
              ]}
            >
              <Text style={styles.modalPrimaryText}>Continue</Text>
            </Pressable>

            <Pressable onPress={closePinModal} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ACCOUNT SECURITY MODAL */}

      <Modal
        visible={accountModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAccountModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.infoModal}>
            <Text style={styles.infoEyebrow}>NEXA • ACCOUNT SECURITY</Text>

            <Text style={styles.infoTitle}>Your protection</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoRowIcon}>🔒</Text>

              <View style={styles.infoRowText}>
                <Text style={styles.infoRowTitle}>App Lock</Text>

                <Text style={styles.infoRowSubtitle}>
                  {appLock ? "Enabled" : "Not enabled"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoRowIcon}>🔢</Text>

              <View style={styles.infoRowText}>
                <Text style={styles.infoRowTitle}>PIN</Text>

                <Text style={styles.infoRowSubtitle}>
                  {appLock
                    ? "Stored securely on this device"
                    : "Not configured"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoRowIcon}>👆</Text>

              <View style={styles.infoRowText}>
                <Text style={styles.infoRowTitle}>Biometric</Text>

                <Text style={styles.infoRowSubtitle}>
                  {biometric ? "Enabled" : "Disabled"}
                </Text>
              </View>
            </View>

            <Text style={styles.infoNote}>
              App Lock and biometric settings protect access to this NEXA
              installation. Account access is managed from Your NEXA in
              Settings.
            </Text>

            <Pressable
              onPress={() => setAccountModalVisible(false)}
              style={styles.modalPrimaryButton}
            >
              <Text style={styles.modalPrimaryText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ACTIVE DEVICES MODAL */}

      <Modal
        visible={deviceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeviceModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.infoModal}>
            <Text style={styles.infoEyebrow}>NEXA • DEVICES</Text>

            <Text style={styles.infoTitle}>Active devices</Text>

            <View style={styles.devicePlaceholder}>
              <Text style={styles.deviceIcon}>📱</Text>

              <Text style={styles.deviceTitle}>This device is signed in</Text>

              <Text style={styles.deviceText}>
                This is the device currently running your NEXA installation.
                Full multi-device management can be added when NEXA begins
                tracking individual device sessions.
              </Text>
            </View>

            <Pressable
              onPress={() => setDeviceModalVisible(false)}
              style={styles.modalPrimaryButton}
            >
              <Text style={styles.modalPrimaryText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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

    securityCard: {
      minHeight: 92,
      padding: 15,
      marginBottom: 25,
      borderRadius: 22,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      elevation: 2,
    },

    securityIcon: {
      width: 55,
      height: 55,
      borderRadius: 17,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    securityEmoji: {
      fontSize: 25,
    },

    securityInfo: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 8,
    },

    securityTitle: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
    },

    securitySubtitle: {
      marginTop: 4,
      fontSize: 10,
      lineHeight: 15,
      color: colors.textMuted,
    },

    secureBadge: {
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: isDark ? colors.surfaceSecondary : "#EAF7F0",
    },

    secureBadgeText: {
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

    row: {
      minHeight: 82,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    actionRow: {
      minHeight: 82,
      paddingHorizontal: 15,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
    },

    rowPressed: {
      opacity: 0.72,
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
      fontSize: 19,
    },

    rowText: {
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
      color: colors.textSecondary,
    },

    divider: {
      height: 1,
      marginLeft: 70,
      backgroundColor: colors.border,
    },

    arrow: {
      fontSize: 25,
      color: colors.textMuted,
    },

    statusText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.textMuted,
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
      fontWeight: "700",
      color: colors.textMuted,
    },

    modalBackdrop: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 22,
      backgroundColor: "rgba(0,0,0,0.62)",
    },

    wallpaperCard: {
      marginBottom: 25,
      borderRadius: 22,
      backgroundColor: colors.surface,
      overflow: "hidden",
      elevation: 2,
    },

    wallpaperHeader: {
      minHeight: 88,
      paddingHorizontal: 15,
      paddingVertical: 13,
      flexDirection: "row",
      alignItems: "center",
    },

    wallpaperIconBox: {
      width: 43,
      height: 43,
      borderRadius: 14,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    wallpaperIcon: {
      fontSize: 19,
    },

    addWallpaperButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },

    addWallpaperText: {
      color: colors.accentText,
      fontSize: 25,
      lineHeight: 28,
      fontWeight: "700",
      marginTop: -2,
    },

    wallpaperPreviewRow: {
      flexDirection: "row",
      paddingHorizontal: 15,
      paddingTop: 2,
      paddingBottom: 15,
      gap: 8,
    },

    wallpaperPreview: {
      width: 58,
      height: 58,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },

    moreWallpaperBadge: {
      width: 58,
      height: 58,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },

    moreWallpaperText: {
      fontSize: 13,
      fontWeight: "900",
      color: colors.textSecondary,
    },

    wallpaperModal: {
      width: "100%",
      maxHeight: "88%",
      borderRadius: 27,
      padding: 22,
      backgroundColor: colors.surface,
    },

    wallpaperModalDescription: {
      marginTop: -9,
      fontSize: 11,
      lineHeight: 17,
      color: colors.textSecondary,
    },

    wallpaperAddFullButton: {
      height: 48,
      marginTop: 16,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.border,
    },

    wallpaperAddFullText: {
      fontSize: 13,
      fontWeight: "900",
      color: colors.accent,
    },

    wallpaperEmpty: {
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 30,
    },

    wallpaperEmptyIcon: {
      fontSize: 40,
      marginBottom: 10,
    },

    wallpaperEmptyTitle: {
      fontSize: 16,
      fontWeight: "900",
      color: colors.text,
    },

    wallpaperEmptyText: {
      marginTop: 7,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center",
      color: colors.textSecondary,
    },

    wallpaperList: {
      marginTop: 16,
      maxHeight: 330,
    },

    wallpaperGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      paddingBottom: 4,
    },

    wallpaperItem: {
      width: "31.8%",
      aspectRatio: 0.78,
      borderRadius: 15,
      overflow: "hidden",
      backgroundColor: colors.surfaceSecondary,
    },

    wallpaperImage: {
      width: "100%",
      height: "100%",
    },

    wallpaperDeleteButton: {
      position: "absolute",
      top: 7,
      right: 7,
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.62)",
    },

    wallpaperDeleteText: {
      color: "#FFFFFF",
      fontSize: 20,
      lineHeight: 21,
      fontWeight: "500",
    },

    removeAllButton: {
      height: 44,
      marginTop: 14,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark ? colors.surfaceSecondary : "#FFF0F0",
      borderWidth: 1,
      borderColor: isDark ? colors.border : "#F3D7D7",
    },

    removeAllText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.danger,
    },

    pinModal: {
      width: "100%",
      borderRadius: 27,
      padding: 22,
      backgroundColor: colors.surface,
    },

    modalTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    modalIcon: {
      width: 50,
      height: 50,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentSoft,
    },

    modalIconText: {
      fontSize: 23,
    },

    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },

    closeText: {
      fontSize: 25,
      lineHeight: 28,
      color: colors.textSecondary,
    },

    modalTitle: {
      marginTop: 19,
      fontSize: 25,
      fontWeight: "900",
      color: colors.text,
    },

    modalDescription: {
      marginTop: 7,
      fontSize: 12,
      lineHeight: 18,
      color: colors.textSecondary,
    },

    pinDots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 13,
      marginTop: 28,
      marginBottom: 8,
    },

    pinDot: {
      width: 31,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.border,
    },

    pinDotFilled: {
      backgroundColor: colors.accent,
    },

    hiddenPinInput: {
      width: "100%",
      height: 52,
      marginTop: 18,
      borderRadius: 15,
      paddingHorizontal: 16,
      textAlign: "center",
      fontSize: 20,
      letterSpacing: 8,
      color: colors.text,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },

    pinHint: {
      alignItems: "center",
      marginTop: 8,
    },

    pinHintText: {
      fontSize: 10,
      color: colors.textMuted,
    },

    modalPrimaryButton: {
      height: 50,
      borderRadius: 25,
      marginTop: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
    },

    modalButtonDisabled: {
      opacity: 0.4,
    },

    modalPrimaryText: {
      fontSize: 14,
      fontWeight: "900",
      color: "#FFFFFF",
    },

    modalCancel: {
      alignItems: "center",
      paddingTop: 17,
      paddingBottom: 3,
    },

    modalCancelText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    deviceAccount: {
      marginTop: 2,
      fontSize: 12,
      fontWeight: "700",
      textAlign: "center",
      color: colors.accent,
    },

    infoModal: {
      width: "100%",
      borderRadius: 27,
      padding: 22,
      backgroundColor: colors.surface,
    },

    infoEyebrow: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.3,
      color: colors.accent,
    },

    infoTitle: {
      marginTop: 6,
      fontSize: 28,
      fontWeight: "900",
      color: colors.text,
      marginBottom: 18,
    },

    infoRow: {
      minHeight: 65,
      paddingHorizontal: 12,
      marginBottom: 8,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
    },

    infoRowIcon: {
      fontSize: 21,
      width: 36,
    },

    infoRowText: {
      flex: 1,
    },

    infoRowTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },

    infoRowSubtitle: {
      marginTop: 3,
      fontSize: 10,
      color: colors.textSecondary,
    },

    infoNote: {
      marginTop: 10,
      fontSize: 10,
      lineHeight: 16,
      color: colors.textMuted,
    },

    devicePlaceholder: {
      padding: 22,
      borderRadius: 20,
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
    },

    deviceIcon: {
      fontSize: 38,
      marginBottom: 12,
    },

    deviceTitle: {
      fontSize: 15,
      fontWeight: "900",
      textAlign: "center",
      color: colors.text,
    },

    deviceText: {
      marginTop: 7,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center",
      color: colors.textSecondary,
    },
  });
