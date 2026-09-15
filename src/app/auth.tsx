// import { useMemo, useState } from "react";
// import {
//     ActivityIndicator,
//     KeyboardAvoidingView,
//     Platform,
//     Pressable,
//     ScrollView,
//     StyleSheet,
//     Text,
//     TextInput,
//     View,
// } from "react-native";

// import { supabase } from "../../utils/supabase";
// import { useNexaTheme } from "../constants/NexaTheme";

// type AuthMode = "signin" | "signup";

// export default function AuthScreen() {
//   const router = useRouter();
//   const { colors, isDark } = useNexaTheme();

//   const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

//   const [mode, setMode] = useState<AuthMode>("signin");
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [loading, setLoading] = useState(false);
//   const [message, setMessage] = useState("");
//   const [error, setError] = useState("");

//   const isSignUp = mode === "signup";

//   const handleAuth = async () => {
//     if (loading) return;

//     const cleanEmail = email.trim().toLowerCase();

//     setError("");
//     setMessage("");

//     if (!cleanEmail) {
//       setError("Please enter your email address.");
//       return;
//     }

//     if (!cleanEmail.includes("@")) {
//       setError("Please enter a valid email address.");
//       return;
//     }

//     if (!password) {
//       setError("Please enter your password.");
//       return;
//     }

//     if (password.length < 6) {
//       setError("Password must contain at least 6 characters.");
//       return;
//     }

//     setLoading(true);

//     try {
//       if (isSignUp) {
//         const { data, error: signUpError } = await supabase.auth.signUp({
//           email: cleanEmail,
//           password,
//         });

//         if (signUpError) {
//           setError(signUpError.message);
//           return;
//         }

//         if (data.session) {
//           router.replace("/");
//           return;
//         }

//         setMessage(
//           "Account created. Please check your email and confirm your account before signing in.",
//         );
//         setMode("signin");
//         setPassword("");
//       } else {
//         const { data, error: signInError } =
//           await supabase.auth.signInWithPassword({
//             email: cleanEmail,
//             password,
//           });

//         if (signInError) {
//           setError(signInError.message);
//           return;
//         }

//         if (data.session) {
//           router.replace("/");
//           return;
//         }

//         setError("Sign in could not be completed. Please try again.");
//       }
//     } catch (authError) {
//       console.log("NEXA authentication error:", authError);
//       setError("Something went wrong. Please try again.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const switchMode = () => {
//     if (loading) return;

//     setError("");
//     setMessage("");
//     setPassword("");

//     setMode((current) => (current === "signin" ? "signup" : "signin"));
//   };

//   return (
//     <KeyboardAvoidingView
//       style={styles.screen}
//       behavior={Platform.OS === "ios" ? "padding" : undefined}
//     >
//       <ScrollView
//         contentContainerStyle={styles.content}
//         keyboardShouldPersistTaps="handled"
//         showsVerticalScrollIndicator={false}
//       >
//         <View style={styles.brandArea}>
//           <View style={styles.logo}>
//             <Text style={styles.logoText}>N</Text>
//           </View>

//           <Text style={styles.brand}>NEXA</Text>
//           <Text style={styles.tagline}>Become your next self.</Text>
//         </View>

//         <View style={styles.card}>
//           <Text style={styles.eyebrow}>
//             {isSignUp ? "CREATE YOUR ACCOUNT" : "WELCOME BACK"}
//           </Text>

//           <Text style={styles.title}>
//             {isSignUp ? "Start your journey." : "Your growth continues."}
//           </Text>

//           <Text style={styles.subtitle}>
//             {isSignUp
//               ? "Create your NEXA account and keep your journey connected."
//               : "Sign in to continue your personal growth journey."}
//           </Text>

//           <View style={styles.fieldGroup}>
//             <Text style={styles.label}>EMAIL</Text>

//             <TextInput
//               value={email}
//               onChangeText={(value) => {
//                 setEmail(value);
//                 setError("");
//                 setMessage("");
//               }}
//               placeholder="you@example.com"
//               placeholderTextColor={colors.textMuted}
//               keyboardType="email-address"
//               autoCapitalize="none"
//               autoCorrect={false}
//               autoComplete="email"
//               textContentType="emailAddress"
//               style={styles.input}
//               editable={!loading}
//             />
//           </View>

//           <View style={styles.fieldGroup}>
//             <Text style={styles.label}>PASSWORD</Text>

//             <TextInput
//               value={password}
//               onChangeText={(value) => {
//                 setPassword(value);
//                 setError("");
//                 setMessage("");
//               }}
//               placeholder="Enter your password"
//               placeholderTextColor={colors.textMuted}
//               secureTextEntry
//               autoCapitalize="none"
//               autoCorrect={false}
//               autoComplete="password"
//               textContentType="password"
//               style={styles.input}
//               editable={!loading}
//               onSubmitEditing={handleAuth}
//               returnKeyType="done"
//             />
//           </View>

//           {error ? (
//             <View style={styles.messageBoxError}>
//               <Text style={styles.messageError}>{error}</Text>
//             </View>
//           ) : null}

//           {message ? (
//             <View style={styles.messageBoxSuccess}>
//               <Text style={styles.messageSuccess}>{message}</Text>
//             </View>
//           ) : null}

//           <Pressable
//             style={({ pressed }) => [
//               styles.primaryButton,
//               pressed && !loading ? styles.buttonPressed : null,
//               loading ? styles.buttonDisabled : null,
//             ]}
//             onPress={handleAuth}
//             disabled={loading}
//           >
//             {loading ? (
//               <ActivityIndicator size="small" color="#FFFFFF" />
//             ) : (
//               <Text style={styles.primaryButtonText}>
//                 {isSignUp ? "Create Account" : "Sign In"}
//               </Text>
//             )}
//           </Pressable>

//           <View style={styles.switchRow}>
//             <Text style={styles.switchText}>
//               {isSignUp ? "Already have an account?" : "Don't have an account?"}
//             </Text>

//             <Pressable onPress={switchMode} disabled={loading} hitSlop={8}>
//               <Text style={styles.switchAction}>
//                 {isSignUp ? " Sign In" : " Create Account"}
//               </Text>
//             </Pressable>
//           </View>
//         </View>

//         <View style={styles.securityCard}>
//           <View style={styles.securityIcon}>
//             <Text style={styles.securityIconText}>✓</Text>
//           </View>

//           <View style={styles.securityContent}>
//             <Text style={styles.securityTitle}>Your NEXA account</Text>

//             <Text style={styles.securityText}>
//               Your account is protected by Supabase authentication. Your NEXA
//               data remains protected by your account's access controls.
//             </Text>
//           </View>
//         </View>

//         <Text style={styles.footer}>
//           NEXA • Your data. Your growth. Your journey.
//         </Text>
//       </ScrollView>
//     </KeyboardAvoidingView>
//   );
// }

// const createStyles = (
//   colors: {
//     background: string;
//     surface: string;
//     surfaceSecondary: string;
//     text: string;
//     textSecondary: string;
//     textMuted: string;
//     border: string;
//     accent: string;
//     accentSoft: string;
//     success: string;
//   },
//   isDark: boolean,
// ) =>
//   StyleSheet.create({
//     screen: {
//       flex: 1,
//       backgroundColor: colors.background,
//     },

//     content: {
//       flexGrow: 1,
//       paddingHorizontal: 20,
//       paddingTop: 58,
//       paddingBottom: 35,
//       justifyContent: "center",
//     },

//     brandArea: {
//       alignItems: "center",
//       marginBottom: 30,
//     },

//     logo: {
//       width: 66,
//       height: 66,
//       borderRadius: 21,
//       backgroundColor: colors.accent,
//       alignItems: "center",
//       justifyContent: "center",
//       marginBottom: 13,
//     },

//     logoText: {
//       color: "#FFFFFF",
//       fontSize: 34,
//       fontWeight: "900",
//     },

//     brand: {
//       color: colors.text,
//       fontSize: 25,
//       fontWeight: "900",
//       letterSpacing: 3,
//     },

//     tagline: {
//       color: colors.textSecondary,
//       fontSize: 11,
//       marginTop: 5,
//       letterSpacing: 0.3,
//     },

//     card: {
//       backgroundColor: colors.surface,
//       borderRadius: 26,
//       padding: 21,
//       borderWidth: 1,
//       borderColor: colors.border,
//       elevation: 2,
//     },

//     eyebrow: {
//       color: colors.accent,
//       fontSize: 9,
//       fontWeight: "900",
//       letterSpacing: 1.5,
//       marginBottom: 8,
//     },

//     title: {
//       color: colors.text,
//       fontSize: 27,
//       lineHeight: 33,
//       fontWeight: "900",
//     },

//     subtitle: {
//       color: colors.textSecondary,
//       fontSize: 12,
//       lineHeight: 18,
//       marginTop: 7,
//       marginBottom: 23,
//     },

//     fieldGroup: {
//       marginBottom: 16,
//     },

//     label: {
//       color: colors.textMuted,
//       fontSize: 9,
//       fontWeight: "900",
//       letterSpacing: 1.2,
//       marginBottom: 7,
//       marginLeft: 2,
//     },

//     input: {
//       minHeight: 52,
//       borderRadius: 15,
//       borderWidth: 1,
//       borderColor: colors.border,
//       backgroundColor: colors.background,
//       color: colors.text,
//       paddingHorizontal: 15,
//       fontSize: 14,
//     },

//     messageBoxError: {
//       backgroundColor: isDark ? "#3A2024" : "#FFF0F1",
//       borderRadius: 13,
//       paddingHorizontal: 13,
//       paddingVertical: 10,
//       marginBottom: 15,
//     },

//     messageError: {
//       color: isDark ? "#FFB8C0" : "#B42332",
//       fontSize: 11,
//       lineHeight: 16,
//     },

//     messageBoxSuccess: {
//       backgroundColor: isDark ? "#18352A" : "#EEF8F3",
//       borderRadius: 13,
//       paddingHorizontal: 13,
//       paddingVertical: 10,
//       marginBottom: 15,
//     },

//     messageSuccess: {
//       color: isDark ? "#9CE0BD" : "#287A53",
//       fontSize: 11,
//       lineHeight: 16,
//     },

//     primaryButton: {
//       minHeight: 53,
//       borderRadius: 16,
//       backgroundColor: colors.accent,
//       alignItems: "center",
//       justifyContent: "center",
//       marginTop: 2,
//     },

//     buttonPressed: {
//       opacity: 0.82,
//     },

//     buttonDisabled: {
//       opacity: 0.65,
//     },

//     primaryButtonText: {
//       color: "#FFFFFF",
//       fontSize: 13,
//       fontWeight: "900",
//       letterSpacing: 0.2,
//     },

//     switchRow: {
//       flexDirection: "row",
//       justifyContent: "center",
//       alignItems: "center",
//       flexWrap: "wrap",
//       marginTop: 19,
//     },

//     switchText: {
//       color: colors.textSecondary,
//       fontSize: 11,
//     },

//     switchAction: {
//       color: colors.accent,
//       fontSize: 11,
//       fontWeight: "900",
//     },

//     securityCard: {
//       flexDirection: "row",
//       alignItems: "center",
//       marginTop: 18,
//       padding: 14,
//       borderRadius: 18,
//       backgroundColor: colors.accentSoft,
//     },

//     securityIcon: {
//       width: 38,
//       height: 38,
//       borderRadius: 12,
//       backgroundColor: colors.surface,
//       alignItems: "center",
//       justifyContent: "center",
//     },

//     securityIconText: {
//       color: colors.success,
//       fontSize: 18,
//       fontWeight: "900",
//     },

//     securityContent: {
//       flex: 1,
//       marginLeft: 11,
//     },

//     securityTitle: {
//       color: colors.text,
//       fontSize: 11,
//       fontWeight: "900",
//     },

//     securityText: {
//       color: colors.textSecondary,
//       fontSize: 9,
//       lineHeight: 14,
//       marginTop: 3,
//     },

//     footer: {
//       color: colors.textMuted,
//       fontSize: 9,
//       textAlign: "center",
//       marginTop: 25,
//     },
//   });

import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { supabase } from "../../utils/supabase";
import { useNexaTheme } from "../constants/NexaTheme";

type AuthMode = "signin" | "signup";

export default function AuthScreen() {
  const router = useRouter();
  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isSignUp = mode === "signup";

  const handleAuth = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();

    setError("");
    setMessage("");

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (!cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.replace("/");
          return;
        }

        setMessage(
          "Account created. Please check your email and confirm your account before signing in.",
        );
        setMode("signin");
        setPassword("");
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        if (data.session) {
          router.replace("/");
          return;
        }

        setError("Sign in could not be completed. Please try again.");
      }
    } catch (authError) {
      console.log("NEXA authentication error:", authError);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    if (loading) return;

    setError("");
    setMessage("");
    setPassword("");

    setMode((current) => (current === "signin" ? "signup" : "signin"));
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandArea}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>N</Text>
          </View>

          <Text style={styles.brand}>NEXA</Text>
          <Text style={styles.tagline}>Become your next self.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>
            {isSignUp ? "CREATE YOUR ACCOUNT" : "WELCOME BACK"}
          </Text>

          <Text style={styles.title}>
            {isSignUp ? "Start your journey." : "Your growth continues."}
          </Text>

          <Text style={styles.subtitle}>
            {isSignUp
              ? "Create your NEXA account and keep your journey connected."
              : "Sign in to continue your personal growth journey."}
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>EMAIL</Text>

            <TextInput
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setError("");
                setMessage("");
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              style={styles.input}
              editable={!loading}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>PASSWORD</Text>

            <TextInput
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setError("");
                setMessage("");
              }}
              placeholder="Enter your password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              style={styles.input}
              editable={!loading}
              onSubmitEditing={handleAuth}
              returnKeyType="done"
            />
          </View>

          {error ? (
            <View style={styles.messageBoxError}>
              <Text style={styles.messageError}>{error}</Text>
            </View>
          ) : null}

          {message ? (
            <View style={styles.messageBoxSuccess}>
              <Text style={styles.messageSuccess}>{message}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !loading ? styles.buttonPressed : null,
              loading ? styles.buttonDisabled : null,
            ]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isSignUp ? "Create Account" : "Sign In"}
              </Text>
            )}
          </Pressable>

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>
              {isSignUp ? "Already have an account?" : "Don't have an account?"}
            </Text>

            <Pressable onPress={switchMode} disabled={loading} hitSlop={8}>
              <Text style={styles.switchAction}>
                {isSignUp ? " Sign In" : " Create Account"}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.securityCard}>
          <View style={styles.securityIcon}>
            <Text style={styles.securityIconText}>✓</Text>
          </View>

          <View style={styles.securityContent}>
            <Text style={styles.securityTitle}>Your NEXA account</Text>

            <Text style={styles.securityText}>
              Your account is protected by Supabase authentication. Your NEXA
              data remains protected by your account's access controls.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          NEXA • Your data. Your growth. Your journey.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (
  colors: {
    background: string;
    surface: string;
    surfaceSecondary: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    border: string;
    accent: string;
    accentSoft: string;
    success: string;
  },
  isDark: boolean,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 58,
      paddingBottom: 35,
      justifyContent: "center",
    },

    brandArea: {
      alignItems: "center",
      marginBottom: 30,
    },

    logo: {
      width: 66,
      height: 66,
      borderRadius: 21,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 13,
    },

    logoText: {
      color: "#FFFFFF",
      fontSize: 34,
      fontWeight: "900",
    },

    brand: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "900",
      letterSpacing: 3,
    },

    tagline: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 5,
      letterSpacing: 0.3,
    },

    card: {
      backgroundColor: colors.surface,
      borderRadius: 26,
      padding: 21,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 2,
    },

    eyebrow: {
      color: colors.accent,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.5,
      marginBottom: 8,
    },

    title: {
      color: colors.text,
      fontSize: 27,
      lineHeight: 33,
      fontWeight: "900",
    },

    subtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 7,
      marginBottom: 23,
    },

    fieldGroup: {
      marginBottom: 16,
    },

    label: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.2,
      marginBottom: 7,
      marginLeft: 2,
    },

    input: {
      minHeight: 52,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      color: colors.text,
      paddingHorizontal: 15,
      fontSize: 14,
    },

    messageBoxError: {
      backgroundColor: isDark ? "#3A2024" : "#FFF0F1",
      borderRadius: 13,
      paddingHorizontal: 13,
      paddingVertical: 10,
      marginBottom: 15,
    },

    messageError: {
      color: isDark ? "#FFB8C0" : "#B42332",
      fontSize: 11,
      lineHeight: 16,
    },

    messageBoxSuccess: {
      backgroundColor: isDark ? "#18352A" : "#EEF8F3",
      borderRadius: 13,
      paddingHorizontal: 13,
      paddingVertical: 10,
      marginBottom: 15,
    },

    messageSuccess: {
      color: isDark ? "#9CE0BD" : "#287A53",
      fontSize: 11,
      lineHeight: 16,
    },

    primaryButton: {
      minHeight: 53,
      borderRadius: 16,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },

    buttonPressed: {
      opacity: 0.82,
    },

    buttonDisabled: {
      opacity: 0.65,
    },

    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 13,
      fontWeight: "900",
      letterSpacing: 0.2,
    },

    switchRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
      marginTop: 19,
    },

    switchText: {
      color: colors.textSecondary,
      fontSize: 11,
    },

    switchAction: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: "900",
    },

    securityCard: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 18,
      padding: 14,
      borderRadius: 18,
      backgroundColor: colors.accentSoft,
    },

    securityIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    securityIconText: {
      color: colors.success,
      fontSize: 18,
      fontWeight: "900",
    },

    securityContent: {
      flex: 1,
      marginLeft: 11,
    },

    securityTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "900",
    },

    securityText: {
      color: colors.textSecondary,
      fontSize: 9,
      lineHeight: 14,
      marginTop: 3,
    },

    footer: {
      color: colors.textMuted,
      fontSize: 9,
      textAlign: "center",
      marginTop: 25,
    },
  });
