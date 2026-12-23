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
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { useLocalization } from "@/src/localization/languageContext";
import type { TranslationKey } from "@/src/localization";
import { useAppTheme } from "@/src/theme/themeContext";
import {
  resendVerificationEmail,
  checkEmailVerification,
  getCurrentUser,
  type VerificationResult
} from "@/src/auth/firebaseAuthService";
import { createSalonProfile, type SalonCreationResult } from "@/src/auth/firebaseAuthService";
import { initializationService } from "@/src/services/firestoreService";
import { useRouter } from "expo-router";

export default function VerifyEmailScreen() {
  const { t, language, languageOptions, setLanguage } = useLocalization();
  const { colors, resolvedTheme, setTheme } = useAppTheme();
  const router = useRouter();

  const [isResending, setIsResending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isCreatingSalon, setIsCreatingSalon] = useState(false);
  const [resendError, setResendError] = useState("");
  const [checkError, setCheckError] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<"unverified" | "verified" | "checking">("unverified");
  const resendingRef = useRef(false);
  const checkingRef = useRef(false);
  const creatingRef = useRef(false);
  const isMountedRef = useRef(true);
  const accentColor = resolvedTheme === "dark" ? "#2563eb" : colors.tint;
  const accentIconColor = resolvedTheme === "dark" ? "#60a5fa" : colors.tint;

  const user = getCurrentUser();
  const userEmail = user?.email ?? "";

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    // Check verification status on mount
    checkVerificationStatus();
  }, []);

  const checkVerificationStatus = async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    setVerificationStatus("checking");
    setCheckError("");

    try {
      const result: VerificationResult = await checkEmailVerification();
      if (!isMountedRef.current) return;

      if (result.success) {
        setVerificationStatus("verified");
        // Auto-create salon and navigate
        await createSalonAndNavigate();
      } else {
        setVerificationStatus("unverified");
        if (result.error?.code === "auth/email-not-verified") {
          // Expected state, no error needed
        } else {
          setCheckError(result.error?.message ?? t("verificationCheckFailed"));
        }
      }
    } catch (error) {
      console.error("Verification check error:", error);
      if (isMountedRef.current) {
        setVerificationStatus("unverified");
        setCheckError(t("verificationCheckFailed"));
      }
    } finally {
      checkingRef.current = false;
    }
  };

  const handleResend = async () => {
    if (resendingRef.current || isResending) return;
    resendingRef.current = true;
    setIsResending(true);
    setResendError("");

    try {
      const result: VerificationResult = await resendVerificationEmail();
      if (!isMountedRef.current) return;

      if (result.success) {
        setEmailSent(true);
        setTimeout(() => setEmailSent(false), 3000);
      } else {
        setResendError(result.error?.message ?? t("resendFailed"));
      }
    } catch (error) {
      console.error("Resend verification error:", error);
      if (isMountedRef.current) {
        setResendError(t("resendFailed"));
      }
    } finally {
      resendingRef.current = false;
      if (isMountedRef.current) {
        setIsResending(false);
      }
    }
  };

  const handleCheckNow = async () => {
    setVerificationStatus("checking");
    await checkVerificationStatus();
  };

  const createSalonAndNavigate = async () => {
    if (creatingRef.current || isCreatingSalon) return;
    creatingRef.current = true;
    setIsCreatingSalon(true);

    try {
      const ownerName = user?.displayName ?? "";
      // First create the salon profile (salon document)
      const result: SalonCreationResult = await createSalonProfile(ownerName, language);

      if (!isMountedRef.current) return;

      if (result.success && user) {
        // Initialize default workers and services
        await initializationService.initializeSalon(user.uid, ownerName, language);
        // Navigate to main app
        router.replace("/(tabs)");
      } else {
        setCheckError(t("salonCreationFailed"));
      }
    } catch (error) {
      console.error("Salon creation error:", error);
      if (isMountedRef.current) {
        setCheckError(t("salonCreationFailed"));
      }
    } finally {
      creatingRef.current = false;
      if (isMountedRef.current) {
        setIsCreatingSalon(false);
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

            {verificationStatus === "verified" ? (
              <>
                <ThemedText style={[styles.subtitle, { color: accentIconColor }]}>
                  {t("emailVerifiedSuccess")}
                </ThemedText>
                <View style={styles.statusIcon}>
                  <MaterialIcons name="check-circle" size={64} color={accentIconColor} />
                </View>
                <ThemedText style={styles.successMessage}>
                  {t("salonCreating")}
                </ThemedText>
                <ActivityIndicator color={accentColor} size="large" />
              </>
            ) : (
              <>
                <ThemedText style={[styles.subtitle, { color: colors.icon }]}>
                  {t("verifyEmailSubtitle")}
                </ThemedText>

                <View
                  style={[
                    styles.emailDisplay,
                    { backgroundColor: `${colors.tint}14`, borderColor: accentColor },
                  ]}
                >
                  <MaterialIcons name="email" size={20} color={accentIconColor} />
                  <ThemedText style={styles.emailDisplayText}>{userEmail}</ThemedText>
                </View>

                <ThemedText style={[styles.instruction, { color: colors.icon }]}>
                  {t("verifyEmailInstruction")}
                </ThemedText>

                {resendError ? (
                  <ThemedText
                    accessibilityLiveRegion="polite"
                    accessibilityRole="alert"
                    style={[
                      styles.errorMessage,
                      { color: resolvedTheme === "dark" ? "#ff8a80" : "#b42318" },
                    ]}
                    testID="verify-resend-error"
                  >
                    {resendError}
                  </ThemedText>
                ) : emailSent ? (
                  <ThemedText
                    style={[
                      styles.successMessage,
                      { color: accentIconColor },
                    ]}
                  >
                    {t("verificationEmailSent")}
                  </ThemedText>
                ) : null}

                <View style={styles.buttonGroup}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ busy: isResending, disabled: isResending }}
                    disabled={isResending}
                    onPress={handleResend}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      { borderColor: accentColor },
                      pressed && styles.pressedButton,
                      isResending && styles.disabledButton,
                    ]}
                    testID="verify-resend-button"
                  >
                    {isResending ? (
                      <ActivityIndicator color={accentColor} size="small" />
                    ) : (
                      <ThemedText style={styles.secondaryButtonText}>
                        {t("resendVerificationEmail")}
                      </ThemedText>
                    )}
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ busy: isChecking, disabled: isChecking }}
                    disabled={isChecking}
                    onPress={handleCheckNow}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: accentColor },
                      pressed && styles.pressedButton,
                      isChecking && styles.disabledButton,
                    ]}
                    testID="verify-check-button"
                  >
                    {isChecking ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <ThemedText style={styles.primaryButtonText}>
                        {t("checkVerificationStatus")}
                      </ThemedText>
                    )}
                  </Pressable>
                </View>

                {checkError ? (
                  <ThemedText
                    accessibilityLiveRegion="polite"
                    accessibilityRole="alert"
                    style={[
                      styles.errorMessage,
                      { color: resolvedTheme === "dark" ? "#ff8a80" : "#b42318" },
                    ]}
                    testID="verify-check-error"
                  >
                    {checkError}
                  </ThemedText>
                ) : null}
              </>
            )}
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
  emailDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  emailDisplayText: {
    fontSize: 14,
    fontFamily: "monospace",
  },
  instruction: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  statusIcon: {
    alignItems: "center",
    marginVertical: 16,
  },
  successMessage: {
    textAlign: "center",
    fontSize: 14,
    marginTop: 8,
  },
  buttonGroup: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  primaryButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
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
  errorMessage: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
  },
});