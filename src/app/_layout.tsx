// import {
//   DarkTheme,
//   DefaultTheme,
//   Redirect,
//   Stack,
//   ThemeProvider,
//   usePathname,
// } from "expo-router";
// import * as SecureStore from "expo-secure-store";
// import { useEffect, useState } from "react";

// import { supabase } from "../../utils/supabase";
// import NexaLockScreen from "../components/NexaLockScreen";
// import { NexaThemeProvider, useNexaTheme } from "../constants/NexaTheme";

// const APP_LOCK_KEY = "nexa_app_lock_v1";

// function NEXANavigation() {
//   const { isDark, colors } = useNexaTheme();

//   const baseTheme = isDark ? DarkTheme : DefaultTheme;

//   const navigationTheme = {
//     ...baseTheme,
//     colors: {
//       ...baseTheme.colors,
//       primary: colors.accent,
//       background: colors.background,
//       card: colors.surface,
//       text: colors.text,
//       border: colors.border,
//       notification: colors.accent,
//     },
//   };

//   return (
//     <ThemeProvider value={navigationTheme}>
//       <Stack
//         screenOptions={{
//           headerShown: false,
//         }}
//       />
//     </ThemeProvider>
//   );
// }

// function AppGate() {
//   const pathname = usePathname();

//   const [checkingAuth, setCheckingAuth] = useState(true);
//   const [authenticated, setAuthenticated] = useState(false);
//   const [checkingLock, setCheckingLock] = useState(false);
//   const [appLocked, setAppLocked] = useState(false);

//   useEffect(() => {
//     let mounted = true;

//     const checkAuth = async () => {
//       try {
//         const {
//           data: { session },
//         } = await supabase.auth.getSession();

//         if (mounted) {
//           setAuthenticated(!!session);
//         }
//       } catch (error) {
//         console.log("Failed to check Supabase session:", error);

//         if (mounted) {
//           setAuthenticated(false);
//         }
//       } finally {
//         if (mounted) {
//           setCheckingAuth(false);
//         }
//       }
//     };

//     checkAuth();

//     const {
//       data: { subscription },
//     } = supabase.auth.onAuthStateChange((_event, session) => {
//       if (!mounted) {
//         return;
//       }

//       setAuthenticated(!!session);
//     });

//     return () => {
//       mounted = false;
//       subscription.unsubscribe();
//     };
//   }, []);

//   useEffect(() => {
//     if (!authenticated) {
//       setCheckingLock(false);
//       setAppLocked(false);
//       return;
//     }

//     let mounted = true;

//     const checkAppLock = async () => {
//       setCheckingLock(true);

//       try {
//         const savedLock = await SecureStore.getItemAsync(APP_LOCK_KEY);

//         if (mounted) {
//           setAppLocked(savedLock === "true");
//         }
//       } catch (error) {
//         console.log("Failed to check app lock:", error);

//         if (mounted) {
//           setAppLocked(false);
//         }
//       } finally {
//         if (mounted) {
//           setCheckingLock(false);
//         }
//       }
//     };

//     checkAppLock();

//     return () => {
//       mounted = false;
//     };
//   }, [authenticated]);

//   if (checkingAuth || (authenticated && checkingLock)) {
//     return null;
//   }

//   /*
//    * Keep /auth as a normal Expo Router screen.
//    * This avoids directly rendering auth.tsx from the root layout.
//    */
//   if (!authenticated && pathname !== "/auth") {
//     return <Redirect href="/auth" />;
//   }

//   /*
//    * If the user is already authenticated but somehow visits /auth,
//    * send them back to the main NEXA screen.
//    */
//   if (authenticated && pathname === "/auth") {
//     return <Redirect href="/" />;
//   }

//   if (!authenticated) {
//     return <NEXANavigation />;
//   }

//   if (appLocked) {
//     return (
//       <NexaLockScreen
//         onUnlocked={() => {
//           setAppLocked(false);
//         }}
//       />
//     );
//   }

//   return <NEXANavigation />;
// }

// export default function RootLayout() {
//   return (
//     <NexaThemeProvider>
//       <AppGate />
//     </NexaThemeProvider>
//   );
// }

import {
  DarkTheme,
  DefaultTheme,
  Redirect,
  Stack,
  ThemeProvider,
  usePathname,
} from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { supabase } from "../../utils/supabase";
import NexaLockScreen from "../components/NexaLockScreen";
import { NexaThemeProvider, useNexaTheme } from "../constants/NexaTheme";

const APP_LOCK_KEY = "nexa_app_lock_v1";

function NEXANavigation() {
  const { isDark, colors } = useNexaTheme();

  const baseTheme = isDark ? DarkTheme : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      />
    </ThemeProvider>
  );
}

function AppGate() {
  const pathname = usePathname();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingLock, setCheckingLock] = useState(false);
  const [appLocked, setAppLocked] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (mounted) {
          setAuthenticated(!!session);
        }
      } catch (error) {
        console.log("Failed to check Supabase session:", error);

        if (mounted) {
          setAuthenticated(false);
        }
      } finally {
        if (mounted) {
          setCheckingAuth(false);
        }
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) {
        return;
      }

      setAuthenticated(!!session);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authenticated) {
      setCheckingLock(false);
      setAppLocked(false);
      return;
    }

    if (Platform.OS === "web") {
      setCheckingLock(false);
      setAppLocked(false);
      return;
    }

    let mounted = true;

    const checkAppLock = async () => {
      setCheckingLock(true);

      try {
        const savedLock = await SecureStore.getItemAsync(APP_LOCK_KEY);

        if (mounted) {
          setAppLocked(savedLock === "true");
        }
      } catch (error) {
        console.log("Failed to check app lock:", error);

        if (mounted) {
          setAppLocked(false);
        }
      } finally {
        if (mounted) {
          setCheckingLock(false);
        }
      }
    };

    checkAppLock();

    return () => {
      mounted = false;
    };
  }, [authenticated]);

  if (checkingAuth || (authenticated && checkingLock)) {
    return null;
  }

  /*
   * Keep /auth as a normal Expo Router screen.
   * This avoids directly rendering auth.tsx from the root layout.
   */
  if (!authenticated && pathname !== "/auth") {
    return <Redirect href="/auth" />;
  }

  /*
   * If the user is already authenticated but somehow visits /auth,
   * send them back to the main NEXA screen.
   */
  if (authenticated && pathname === "/auth") {
    return <Redirect href="/" />;
  }

  if (!authenticated) {
    return <NEXANavigation />;
  }

  if (appLocked) {
    return (
      <NexaLockScreen
        onUnlocked={() => {
          setAppLocked(false);
        }}
      />
    );
  }

  return <NEXANavigation />;
}

export default function RootLayout() {
  return (
    <NexaThemeProvider>
      <AppGate />
    </NexaThemeProvider>
  );
}
