import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { useLocalization } from "@/src/localization/languageContext";
import { useAppTheme } from "@/src/theme/themeContext";
import { registerOwner, type RegistrationResult } from "@/src/auth/firebaseAuthService";
import { useRouter } from "expo-router";

export default function RegisterScreen() {
  const { t, language, languageOptions, setLanguage } = useLocalization();
  const { colors, resolvedTheme, setTheme } = useAppTheme();
  const router = useRouter();

  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const passwordInput = useRef<TextInput>(null);
  const confirmPasswordInput = useRef<TextInput>(null);
  const submittingRef = useRef(false);
  const isMountedRef = useRef(true);
  const accentColor = resolvedTheme === "dark" ? "#2563eb" : colors.tint;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleRegister = async () => {
    if (submittingRef.current || isSubmitting) {
      return;
    }

    submittingRef.current = true;
    Keyboard.dismiss();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result: RegistrationResult = await registerOwner({
        ownerName,
        email,
        password,
        confirmPassword,
      });

      if (!result.success && isMountedRef.current) {
        setErrorMessage(result.error?.message ?? t("registrationFailed"));
      } else if (result.success && isMountedRef.current) {
        // Navigate to email verification screen
        router.replace("/(auth)/verify-email" as any);
      }
    } catch (error) {
      console.error("Registration error:", error);
      if (isMountedRef.current) {
        setErrorMessage(t("registrationFailed"));
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.topControls}>
              <View
                style={[
                  styles.languageControl,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Picker
                  accessibilityLabel={t("languageLabel")}
                  selectedValue={language}
                  onValueChange={(value) => void setLanguage(value)}
                  style={[styles.languagePicker, { color: colors.text }]}
                  dropdownIconColor={colors.icon}
                >
                  {languageOptions.map((option) => (
                    <Picker.Item
                      key={option.key}
                      label={option.label}
                      value={option.key}
                      color={colors.text}
                      style={{ backgroundColor: colors.background }}
                    />
                  ))}
                </Picker>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  resolvedTheme === "dark"
                    ? t("switchToLightTheme")
                    : t("switchToDarkTheme")
                }
                onPress={() =>
                  void setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
                style={[
                  styles.themeButton,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <MaterialIcons
                  name={resolvedTheme === "dark" ? "light-mode" : "dark-mode"}
                  size={20}
                  color={colors.text}
                />
              </Pressable>
            </View>

            <View style={[styles.brandMark, { backgroundColor: accentColor }]}>
              <MaterialIcons name="content-cut" size={30} color="#fff" />
            </View>
            <ThemedText type="title" style={styles.title}>
              {t("salonTitle")}
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.icon }]}>
              {t("registerSubtitle")}
            </ThemedText>

            <View style={styles.form}>
              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("registerOwnerName")}
                </ThemedText>
                <TextInput
                  accessibilityLabel={t("registerOwnerName")}
                  autoCapitalize="words"
                  autoComplete="name"
                  autoCorrect={false}
                  editable={!isSubmitting}
                  onChangeText={(value) => {
                    setOwnerName(value);
                    setErrorMessage("");
                  }}
                  onSubmitEditing={() => emailInput.current?.focus()}
                  placeholder={t("registerOwnerNamePlaceholder")}
                  placeholderTextColor={colors.icon}
                  returnKeyType="next"
                  submitBehavior="submit"
                  ref={ownerNameInput}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  testID="register-owner-name-input"
                  value={ownerName}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("registerEmail")}
                </ThemedText>
                <TextInput
                  accessibilityLabel={t("registerEmail")}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  editable={!isSubmitting}
                  onChangeText={(value) => {
                    setEmail(value);
                    setErrorMessage("");
                  }}
                  onSubmitEditing={() => passwordInput.current?.focus()}
                  placeholder={t("registerEmailPlaceholder")}
                  placeholderTextColor={colors.icon}
                  returnKeyType="next"
                  submitBehavior="submit"
                  ref={emailInput}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  testID="register-email-input"
                  value={email}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("registerPassword")}
                </ThemedText>
                <View
                  style={[
                    styles.passwordContainer,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <TextInput
                    accessibilityLabel={t("registerPassword")}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    onChangeText={(value) => {
                      setPassword(value);
                      setErrorMessage("");
                    }}
                    onSubmitEditing={() => confirmPasswordInput.current?.focus()}
                    placeholder={t("registerPasswordPlaceholder")}
                    placeholderTextColor={colors.icon}
                    ref={passwordInput}
                    returnKeyType="next"
                    secureTextEntry={!showPassword}
                    style={[styles.passwordInput, { color: colors.text }]}
                    testID="register-password-input"
                    value={password}
                  />
                  <Pressable
                    accessibilityLabel={
                      showPassword ? t("hidePassword") : t("showPassword")
                    }
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => setShowPassword((visible) => !visible)}
                    style={styles.passwordToggle}
                    testID="password-visibility-toggle"
                  >
                    <MaterialIcons
                      name={showPassword ? "visibility-off" : "visibility"}
                      size={22}
                      color={colors.icon}
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("registerConfirmPassword")}
                </ThemedText>
                <View
                  style={[
                    styles.passwordContainer,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <TextInput
                    accessibilityLabel={t("registerConfirmPassword")}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    onChangeText={(value) => {
                      setConfirmPassword(value);
                      setErrorMessage("");
                    }}
                    onSubmitEditing={handleRegister}
                    placeholder={t("registerConfirmPasswordPlaceholder")}
                    placeholderTextColor={colors.icon}
                    ref={confirmPasswordInput}
                    returnKeyType="done"
                    secureTextEntry={!showPassword}
                    style={[styles.passwordInput, { color: colors.text }]}
                    testID="register-confirm-password-input"
                    value={confirmPassword}
                  />
                  <Pressable
                    accessibilityLabel={
                      showPassword ? t("hidePassword") : t("showPassword")
                    }
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => setShowPassword((visible) => !visible)}
                    style={styles.passwordToggle}
                    testID="confirm-password-visibility-toggle"
                  >
                    <MaterialIcons
                      name={showPassword ? "visibility-off" : "visibility"}
                      size={22}
                      color={colors.icon}
                    />
                  </Pressable>
                </View>
              </View>

              {errorMessage ? (
                <ThemedText
                  accessibilityLiveRegion="polite"
                  accessibilityRole="alert"
                  style={[
                    styles.errorMessage,
                    { color: resolvedTheme === "dark" ? "#ff8a80" : "#b42318" },
                  ]}
                  testID="register-error"
                >
                  {errorMessage}
                </ThemedText>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: isSubmitting, disabled: isSubmitting }}
                disabled={isSubmitting}
                onPress={handleRegister}
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: accentColor },
                  pressed && styles.pressedButton,
                  isSubmitting && styles.disabledButton,
                ]}
                testID="register-submit"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <ThemedText style={styles.primaryButtonText}>
                    {t("registerSubmit")}
                  </ThemedText>
                )}
              </Pressable>
            </View>

            <View style={styles.loginLink}>
              <ThemedText style={styles.loginLinkText}>
                {t("registerAlreadyHaveAccount")}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace("/login")}
                style={styles.loginLinkButton}
              >
                <ThemedText style={styles.loginLinkButtonText}>
                  {t("registerLogin")}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const ownerNameInput = React.createRef<TextInput>();
const emailInput = React.createRef<TextInput>();

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 36,
  },
  card: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 440,
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    gap: 14,
    ...Platform.select({
      web: { boxShadow: "0px 8px 20px rgba(0, 0, 0, 0.1)" },
      default: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 5,
      },
    }),
  },
  topControls: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  languageControl: {
    minWidth: 132,
    maxWidth: 180,
    flexShrink: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "center",
  },
  languagePicker: {
    height: 48,
  },
  themeButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginTop: 4,
  },
  title: {
    textAlign: "center",
    fontSize: 24,
    marginTop: 4,
  },
  subtitle: {
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  form: {
    gap: 18,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 14,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  passwordContainer: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  passwordInput: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  passwordToggle: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 2,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.55,
  },
  pressedButton: { opacity: 0.82 },
  loginLink: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  loginLinkText: {
    fontSize: 14,
  },
  loginLinkButton: {
    paddingVertical: 2,
  },
  loginLinkButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
});