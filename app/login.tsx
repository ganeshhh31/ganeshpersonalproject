import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";
import React, { useRef, useState } from "react";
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
import { useAuth } from "@/src/auth/authContext";
import type { AdminLoginFailure } from "@/src/auth/adminAuthService";
import { useLocalization } from "@/src/localization/languageContext";
import type { TranslationKey } from "@/src/localization";
import { useAppTheme } from "@/src/theme/themeContext";

const loginFailureKeys: Record<AdminLoginFailure, TranslationKey> = {
  "username-required": "loginUsernameRequired",
  "password-required": "loginPasswordRequired",
  "invalid-username": "loginInvalidUsername",
  "invalid-password": "loginInvalidPassword",
};

export default function LoginScreen() {
  const { status, login, retryRestore } = useAuth();
  const { t, language, languageOptions, setLanguage } = useLocalization();
  const { colors, resolvedTheme, setTheme } = useAppTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const passwordInput = useRef<TextInput>(null);

  const handleLogin = async () => {
    if (isSubmitting) return;

    Keyboard.dismiss();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await login(username, password);
      if (!result.success) {
        setErrorMessage(t(loginFailureKeys[result.reason]));
      }
    } catch (error) {
      console.error("Could not save the admin session", error);
      setErrorMessage(t("loginSessionSaveFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === "loading" || status === "error") {
    return (
      <SafeAreaView
        style={[styles.statusContainer, { backgroundColor: colors.background }]}
      >
        {status === "loading" ? (
          <>
            <ActivityIndicator color={colors.tint} />
            <ThemedText>{t("loading")}</ThemedText>
          </>
        ) : (
          <>
            <MaterialIcons
              name="error-outline"
              size={32}
              color={colors.tint}
            />
            <ThemedText style={styles.restoreError}>
              {t("loginRestoreFailed")}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => void retryRestore()}
              style={[styles.primaryButton, { backgroundColor: colors.tint }]}
            >
              <ThemedText style={styles.primaryButtonText}>
                {t("tryAgain")}
              </ThemedText>
            </Pressable>
          </>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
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

            <View style={[styles.brandMark, { backgroundColor: colors.tint }]}>
              <MaterialIcons name="content-cut" size={30} color="#fff" />
            </View>
            <ThemedText type="title" style={styles.title}>
              {t("salonTitle")}
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.icon }]}>
              {t("loginSubtitle")}
            </ThemedText>

            <View style={styles.form}>
              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("loginUsername")}
                </ThemedText>
                <TextInput
                  accessibilityLabel={t("loginUsername")}
                  autoCapitalize="none"
                  autoComplete="username"
                  autoCorrect={false}
                  onChangeText={(value) => {
                    setUsername(value);
                    setErrorMessage("");
                  }}
                  onSubmitEditing={() => passwordInput.current?.focus()}
                  placeholder={t("loginUsernamePlaceholder")}
                  placeholderTextColor={colors.icon}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  testID="admin-username-input"
                  value={username}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="defaultSemiBold" style={styles.label}>
                  {t("loginPassword")}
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
                    accessibilityLabel={t("loginPassword")}
                    autoCapitalize="none"
                    autoComplete="current-password"
                    autoCorrect={false}
                    onChangeText={(value) => {
                      setPassword(value);
                      setErrorMessage("");
                    }}
                    onSubmitEditing={handleLogin}
                    placeholder={t("loginPasswordPlaceholder")}
                    placeholderTextColor={colors.icon}
                    ref={passwordInput}
                    returnKeyType="done"
                    secureTextEntry={!showPassword}
                    style={[styles.passwordInput, { color: colors.text }]}
                    testID="admin-password-input"
                    value={password}
                  />
                  <Pressable
                    accessibilityLabel={
                      showPassword
                        ? t("hidePassword")
                        : t("showPassword")
                    }
                    accessibilityRole="button"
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

              {errorMessage ? (
                <ThemedText
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.errorMessage,
                    { color: resolvedTheme === "dark" ? "#ff8a80" : "#b42318" },
                  ]}
                  testID="admin-login-error"
                >
                  {errorMessage}
                </ThemedText>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: isSubmitting, disabled: isSubmitting }}
                disabled={isSubmitting}
                onPress={handleLogin}
                style={({ pressed }) => [
                  styles.primaryButton,
                  resolvedTheme === "dark"
                    ? { backgroundColor: "#2563eb" }
                    : { backgroundColor: colors.tint },
                  pressed && styles.pressedButton,
                  isSubmitting && styles.disabledButton,
                ]}
                testID="admin-login-submit"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <ThemedText style={styles.primaryButtonText}>
                    {t("loginSubmit")}
                  </ThemedText>
                )}
              </Pressable>
            </View>

            <View
              style={[
                styles.demoNotice,
                { backgroundColor: `${colors.tint}14` },
              ]}
            >
              <MaterialIcons
                name="info-outline"
                size={18}
                color={colors.tint}
              />
              <ThemedText style={[styles.demoNoticeText, { color: colors.icon }]}>
                {t("demoAuthNotice")}
              </ThemedText>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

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
    paddingHorizontal: 20,
    paddingVertical: 28,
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
    width: 132,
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
  demoNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
  },
  demoNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  statusContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  restoreError: {
    maxWidth: 360,
    textAlign: "center",
  },
});
