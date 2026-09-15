import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";

export type NexaThemeMode = "system" | "light" | "dark";

export type NexaAccentName =
  | "NEXA Purple"
  | "Ocean"
  | "Sunset"
  | "Forest"
  | "Rose";

export type NexaColors = {
  background: string;
  surface: string;
  surfaceSecondary: string;

  text: string;
  textSecondary: string;
  textMuted: string;

  border: string;

  accent: string;
  accentSoft: string;
  accentText: string;

  success: string;
  danger: string;

  shadow: string;
};

export const THEME_STORAGE_KEY = "nexa_theme_v1";
export const ACCENT_STORAGE_KEY = "nexa_accent_v1";

export const ACCENT_OPTIONS: {
  name: NexaAccentName;
  color: string;
}[] = [
  {
    name: "NEXA Purple",
    color: "#635BFF",
  },
  {
    name: "Ocean",
    color: "#168AAD",
  },
  {
    name: "Sunset",
    color: "#F06A4D",
  },
  {
    name: "Forest",
    color: "#2E8B57",
  },
  {
    name: "Rose",
    color: "#D9577A",
  },
];

const LIGHT_BASE: Omit<NexaColors, "accent" | "accentSoft" | "accentText"> = {
  background: "#F7F7FB",
  surface: "#FFFFFF",
  surfaceSecondary: "#F1F1F7",

  text: "#17171C",
  textSecondary: "#777780",
  textMuted: "#9999A3",

  border: "#E8E8EF",

  success: "#2E8B57",
  danger: "#D9534F",

  shadow: "#000000",
};

const DARK_BASE: Omit<NexaColors, "accent" | "accentSoft" | "accentText"> = {
  background: "#0F1015",
  surface: "#191A21",
  surfaceSecondary: "#22232C",

  text: "#F5F5F7",
  textSecondary: "#B4B5BF",
  textMuted: "#858692",

  border: "#30313B",

  success: "#5CBF7A",
  danger: "#FF6B6B",

  shadow: "#000000",
};

function getAccentColor(name: NexaAccentName): string {
  const option = ACCENT_OPTIONS.find((item) => item.name === name);

  return option?.color ?? "#635BFF";
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");

  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildColors(isDark: boolean, accentName: NexaAccentName): NexaColors {
  const base = isDark ? DARK_BASE : LIGHT_BASE;
  const accent = getAccentColor(accentName);

  return {
    ...base,

    accent,

    accentSoft: hexToRgba(accent, isDark ? 0.22 : 0.12),

    accentText: isDark ? "#FFFFFF" : accent,
  };
}

type NexaThemeContextValue = {
  themeMode: NexaThemeMode;
  accentName: NexaAccentName;

  isDark: boolean;

  colors: NexaColors;

  setThemeMode: (mode: NexaThemeMode) => Promise<void>;
  setAccentName: (name: NexaAccentName) => Promise<void>;
};

const NexaThemeContext = createContext<NexaThemeContextValue | undefined>(
  undefined,
);

export function NexaThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();

  const [themeMode, setThemeModeState] = useState<NexaThemeMode>("system");

  const [accentName, setAccentNameState] =
    useState<NexaAccentName>("NEXA Purple");

  const [loaded, setLoaded] = useState(false);

  const isDark =
    themeMode === "dark" || (themeMode === "system" && systemScheme === "dark");

  const colors = useMemo(
    () => buildColors(isDark, accentName),
    [isDark, accentName],
  );

  useEffect(() => {
    let mounted = true;

    async function loadThemeSettings() {
      try {
        const [savedTheme, savedAccent] = await Promise.all([
          AsyncStorage.getItem(THEME_STORAGE_KEY),
          AsyncStorage.getItem(ACCENT_STORAGE_KEY),
        ]);

        if (!mounted) {
          return;
        }

        if (
          savedTheme === "system" ||
          savedTheme === "light" ||
          savedTheme === "dark"
        ) {
          setThemeModeState(savedTheme);
        }

        if (
          savedAccent === "NEXA Purple" ||
          savedAccent === "Ocean" ||
          savedAccent === "Sunset" ||
          savedAccent === "Forest" ||
          savedAccent === "Rose"
        ) {
          setAccentNameState(savedAccent);
        }
      } catch (error) {
        console.log("Could not load NEXA theme settings:", error);
      } finally {
        if (mounted) {
          setLoaded(true);
        }
      }
    }

    loadThemeSettings();

    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: NexaThemeMode) => {
    setThemeModeState(mode);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (error) {
      console.log("Could not save NEXA theme:", error);
    }
  }, []);

  const setAccentName = useCallback(async (name: NexaAccentName) => {
    setAccentNameState(name);

    try {
      await AsyncStorage.setItem(ACCENT_STORAGE_KEY, name);
    } catch (error) {
      console.log("Could not save NEXA accent:", error);
    }
  }, []);

  const value = useMemo(
    () => ({
      themeMode,
      accentName,
      isDark,
      colors,
      setThemeMode,
      setAccentName,
    }),
    [themeMode, accentName, isDark, colors, setThemeMode, setAccentName],
  );

  if (!loaded) {
    return null;
  }

  return (
    <NexaThemeContext.Provider value={value}>
      {children}
    </NexaThemeContext.Provider>
  );
}

export function useNexaTheme(): NexaThemeContextValue {
  const context = useContext(NexaThemeContext);

  if (!context) {
    throw new Error("useNexaTheme must be used inside NexaThemeProvider");
  }

  return context;
}
