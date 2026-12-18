import { Picker } from "@react-native-picker/picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  DeviceEventEmitter,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Colors } from "@/constants/theme";
import { useLocalization } from "@/src/localization/languageContext";
import { useAppTheme } from "@/src/theme/themeContext";
import { useAuth } from "@/src/auth/authContext";
import {
  SALON_BACKUP_KEYS,
  validateSalonBackup,
  type SalonBackup,
} from "@/src/utils/salonBackup";

const ARRAY_BACKUP_KEYS = new Set([
  "workers",
  "services",
  "transactions",
  "expenses",
  "reports",
  "settlements",
]);

const InfoRow = ({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) => (
  <View style={styles.infoRow}>
    <View style={styles.rowIconContainer}>
      <ThemedText style={styles.rowIcon}>{icon}</ThemedText>
    </View>
    <View style={styles.rowText}>
      <ThemedText type="defaultSemiBold" style={styles.rowLabel}>
        {label}
      </ThemedText>
      <ThemedText style={styles.rowValue}>{value}</ThemedText>
    </View>
  </View>
);

const FeatureItem = ({ item }: { item: string }) => (
  <View style={styles.featureItem}>
    <ThemedText style={styles.featureBullet}>•</ThemedText>
    <ThemedText style={styles.featureText}>{item}</ThemedText>
  </View>
);

const SectionCard = ({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) => <ThemedView style={[styles.card, style]}>{children}</ThemedView>;

export default function SettingsScreen() {
  const { t, languageOptions, language, setLanguage } = useLocalization();
  const { themeName, setTheme, resolvedTheme } = useAppTheme();
  const { logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [isBackingUp, setIsBackingUp] = useState(false);
  const loggingOutRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const toneBackground =
    resolvedTheme === "light"
      ? Colors.light.background
      : Colors.dark.background;
  const tintBackground = `${Colors[resolvedTheme].tint}22`;

  const handleLogout = async () => {
    if (loggingOutRef.current || isLoggingOut) return;

    loggingOutRef.current = true;
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
    } catch (error) {
      console.error("Could not end the admin session", error);
      if (isMountedRef.current) {
        setLogoutError(t("logoutFailed"));
        setIsLoggingOut(false);
      }
    } finally {
      loggingOutRef.current = false;
    }
  };

  const exportSalonData = async () => {
    if (isBackingUp) return;
    setIsBackingUp(true);
    try {
      const data: SalonBackup["data"] = {};
      for (const key of SALON_BACKUP_KEYS) {
        const stored = await AsyncStorage.getItem(key);
        if (ARRAY_BACKUP_KEYS.has(key)) {
          if (stored !== null) {
            const parsed = JSON.parse(stored);
            if (!Array.isArray(parsed)) {
              throw new Error(`Invalid stored array: ${key}`);
            }
            data[key] = parsed;
          } else {
            data[key] = [];
          }
        } else if (stored !== null) {
          data[key] = stored;
        } else if (key === "dayClosed") {
          data[key] = "false";
        } else {
          continue;
        }
      }

      const backup: SalonBackup = {
        format: "pankaj-os-salon-backup",
        version: 1,
        createdAt: new Date().toISOString(),
        data,
      };
      const json = JSON.stringify(backup, null, 2);

      if (Platform.OS === "web") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `pankaj-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        const directory = FileSystem.cacheDirectory;
        if (!directory) throw new Error("Cache directory unavailable");
        const uri = `${directory}pankaj-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
        await FileSystem.writeAsStringAsync(uri, json);
        await Sharing.shareAsync(uri, {
          mimeType: "application/json",
          dialogTitle: t("exportSalonData"),
        });
      }
    } catch (error) {
      console.error("Could not export salon backup", error);
      Alert.alert(t("error"), t("backupExportFailed"));
    } finally {
      setIsBackingUp(false);
    }
  };

  const restoreSalonData = async () => {
    if (isBackingUp) return;
    setIsBackingUp(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const json =
        Platform.OS === "web" && asset.file
          ? await asset.file.text()
          : await FileSystem.readAsStringAsync(asset.uri);
      const parsed: unknown = JSON.parse(json);
      if (!validateSalonBackup(parsed)) {
        Alert.alert(t("error"), t("backupInvalid"));
        return;
      }

      Alert.alert(t("restoreSalonData"), t("backupRestoreConfirm"), [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("restoreSalonData"),
          style: "destructive",
          onPress: async () => {
            try {
              for (const [key, value] of Object.entries(parsed.data)) {
                await AsyncStorage.setItem(
                  key,
                  ARRAY_BACKUP_KEYS.has(key)
                    ? JSON.stringify(value)
                    : String(value),
                );
              }
              DeviceEventEmitter.emit("pankaj:salon-data-restored");
              Alert.alert(t("success"), t("backupRestoreSuccess"));
            } catch (error) {
              console.error("Could not restore salon backup", error);
              Alert.alert(t("error"), t("backupRestoreFailed"));
            }
          },
        },
      ]);
    } catch (error) {
      console.error("Could not read salon backup", error);
      Alert.alert(t("error"), t("backupRestoreFailed"));
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pageHeader}>
          <ThemedText type="title">{t("settingsTitle")}</ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {t("languageLabel")}
          </ThemedText>
          <View
            style={[
              styles.pickerWrapper,
              {
                backgroundColor: toneBackground,
                borderColor: Colors[resolvedTheme].border,
              },
            ]}
          >
            <Picker
              testID="settings-language-picker"
              selectedValue={language}
              style={{
                color: Colors[resolvedTheme].text,
                backgroundColor: toneBackground,
                height: 48,
              }}
              dropdownIconColor={Colors[resolvedTheme].icon}
              onValueChange={(value) => setLanguage(value)}
            >
              {languageOptions.map((option) => (
                <Picker.Item
                  key={option.key}
                  label={option.label}
                  value={option.key}
                  color={Colors[resolvedTheme].text}
                  style={{ backgroundColor: toneBackground }}
                />
              ))}
            </Picker>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {t("themeLabel")}
          </ThemedText>
          <View
            style={[
              styles.pickerWrapper,
              {
                backgroundColor: toneBackground,
                borderColor: Colors[resolvedTheme].border,
              },
            ]}
          >
            <Picker
              testID="settings-theme-picker"
              selectedValue={themeName}
              style={{
                color: Colors[resolvedTheme].text,
                backgroundColor: toneBackground,
                height: 48,
              }}
              dropdownIconColor={Colors[resolvedTheme].icon}
              onValueChange={(value) => setTheme(value)}
            >
              <Picker.Item
                label={t("themeSystem")}
                value="system"
                color={Colors[resolvedTheme].text}
                style={{ backgroundColor: toneBackground }}
              />
              <Picker.Item
                label={t("themeLight")}
                value="light"
                color={Colors[resolvedTheme].text}
                style={{ backgroundColor: toneBackground }}
              />
              <Picker.Item
                label={t("themeDark")}
                value="dark"
                color={Colors[resolvedTheme].text}
                style={{ backgroundColor: toneBackground }}
              />
            </Picker>
          </View>
        </View>

        <View
          style={[
            styles.accountSection,
            {
              backgroundColor: Colors[resolvedTheme].card,
              borderColor: Colors[resolvedTheme].border,
            },
          ]}
        >
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {t("adminAccount")}
          </ThemedText>
          <ThemedText style={styles.demoAuthNotice}>
            {t("demoAuthNotice")}
          </ThemedText>
          {logoutError ? (
            <ThemedText
              style={[
                styles.logoutError,
                { color: resolvedTheme === "dark" ? "#ff8a80" : "#b42318" },
              ]}
            >
              {logoutError}
            </ThemedText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isLoggingOut, disabled: isLoggingOut }}
            disabled={isLoggingOut}
            onPress={handleLogout}
            style={[
              styles.logoutButton,
              {
                backgroundColor:
                  resolvedTheme === "dark" ? "#2563eb" : Colors.light.tint,
              },
              isLoggingOut && styles.logoutButtonDisabled,
            ]}
            testID="admin-logout-button"
          >
            <ThemedText style={styles.logoutButtonText}>
              {isLoggingOut ? t("loggingOut") : t("logout")}
            </ThemedText>
          </Pressable>
        </View>

        <View
          style={[
            styles.accountSection,
            {
              backgroundColor: Colors[resolvedTheme].card,
              borderColor: Colors[resolvedTheme].border,
            },
          ]}
        >
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {t("salonDataBackup")}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            disabled={isBackingUp}
            onPress={exportSalonData}
            style={[
              styles.backupButton,
              {
                borderColor:
                  resolvedTheme === "dark" ? "#60a5fa" : Colors.light.tint,
              },
            ]}
          >
            <ThemedText style={styles.backupButtonText}>
              {t("exportSalonData")}
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isBackingUp}
            onPress={restoreSalonData}
            style={[
              styles.backupButton,
              {
                borderColor:
                  resolvedTheme === "dark" ? "#60a5fa" : Colors.light.tint,
              },
            ]}
          >
            <ThemedText style={styles.backupButtonText}>
              {t("restoreSalonData")}
            </ThemedText>
          </Pressable>
        </View>

        <SectionCard style={{ borderColor: tintBackground }}>
          <View style={styles.cardHeader}>
            <View
              style={[styles.cardIcon, { backgroundColor: tintBackground }]}
            >
              <ThemedText style={styles.cardIconText}>📱</ThemedText>
            </View>
            <View style={styles.cardHeaderText}>
              <ThemedText type="defaultSemiBold" style={styles.cardTitle}>
                {t("projectTitle")}
              </ThemedText>
              <ThemedText style={styles.cardSubtitle}>
                {t("projectSubtitle")}
              </ThemedText>
            </View>
          </View>

          <ThemedText style={styles.cardDescription}>
            {t("aboutProjectDescription")}
          </ThemedText>
          <ThemedText style={styles.cardDescription}>
            {t("projectFeatureTitle")}
          </ThemedText>
          <View style={styles.featureList}>
            {[
              t("featureWorkers"),
              t("featureServices"),
              t("featureTransactions"),
              t("featureExpenses"),
              t("featureAttendance"),
              t("featureSettlements"),
              t("featureReports"),
              t("featureAnalytics"),
            ].map((item) => (
              <FeatureItem key={item} item={item} />
            ))}
          </View>

          <View style={styles.divider} />
          <InfoRow
            icon="🏷"
            label={t("versionLabel")}
            value={t("versionValue")}
          />
          <InfoRow
            icon="⚙️"
            label={t("platformLabel")}
            value={t("platformValue")}
          />
          <InfoRow
            icon="🛡"
            label={t("architectureLabel")}
            value={t("architectureValue")}
          />
          <InfoRow
            icon="✅"
            label={t("statusLabel")}
            value={t("statusValue")}
          />
        </SectionCard>

        <SectionCard style={{ borderColor: tintBackground }}>
          <View style={styles.cardHeader}>
            <View
              style={[styles.cardIcon, { backgroundColor: tintBackground }]}
            >
              <ThemedText style={styles.cardIconText}>👨‍💻</ThemedText>
            </View>
            <View style={styles.cardHeaderText}>
              <ThemedText type="defaultSemiBold" style={styles.cardTitle}>
                {t("developerInfo")}
              </ThemedText>
              <ThemedText style={styles.cardSubtitle}>
                {t("developerCardSubtitle")}
              </ThemedText>
            </View>
          </View>

          <InfoRow
            icon="👤"
            label={t("developerNameLabel")}
            value={t("developerName")}
          />
          <InfoRow
            icon="🏷"
            label={t("developerRoleLabel")}
            value={t("developerRole")}
          />
          <InfoRow
            icon="📧"
            label={t("developerEmailLabel")}
            value={t("developerEmail")}
          />
          <InfoRow
            icon="📞"
            label={t("developerMobileLabel")}
            value={t("developerMobile")}
          />
        </SectionCard>

        <View style={styles.footerContainer}>
          <ThemedText
            type="default"
            style={[
              styles.footerDivider,
              { color: Colors[resolvedTheme].icon },
            ]}
          >
            {t("footerDivider")}
          </ThemedText>
          <ThemedText
            type="defaultSemiBold"
            style={[styles.footerTitle, { color: Colors[resolvedTheme].text }]}
          >
            {t("footerAppName")}
          </ThemedText>
          <ThemedText
            type="default"
            style={[styles.footerText, { color: Colors[resolvedTheme].icon }]}
          >
            {t("footerMadeWith")}
          </ThemedText>
          <ThemedText
            type="default"
            style={[styles.footerText, { color: Colors[resolvedTheme].icon }]}
          >
            {t("footerCraftedFor")}
          </ThemedText>
          <ThemedText
            type="default"
            style={[styles.footerText, { color: Colors[resolvedTheme].icon }]}
          >
            {t("footerCopyright")}
          </ThemedText>
          <ThemedText
            type="default"
            style={[styles.footerText, { color: Colors[resolvedTheme].icon }]}
          >
            {t("footerAllRights")}
          </ThemedText>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 24,
    gap: 24,
  },
  pageHeader: {
    marginBottom: 4,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
  },
  accountSection: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  demoAuthNotice: {
    fontSize: 13,
    lineHeight: 20,
  },
  logoutError: {
    fontSize: 13,
    lineHeight: 19,
  },
  logoutButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  logoutButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  logoutButtonDisabled: {
    opacity: 0.7,
  },
  backupButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  backupButtonText: {
    fontSize: 15,
    fontWeight: "700",
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.12)",
    borderRadius: 14,
    minHeight: 48,
    overflow: "hidden",
  },
  card: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    gap: 18,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  cardIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIconText: {
    fontSize: 20,
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    opacity: 0.8,
  },
  cardDescription: {
    fontSize: 14,
    lineHeight: 22,
  },
  featureList: {
    gap: 10,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  featureBullet: {
    fontSize: 14,
    lineHeight: 22,
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(0,0,0,0.06)",
    marginVertical: 4,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
  },
  footerContainer: {
    marginTop: 52,
    paddingBottom: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  footerDivider: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
    opacity: 0.65,
  },
  footerTitle: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 4,
    textAlign: "center",
  },
  footerText: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    opacity: 0.72,
  },
  rowIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,126,164,0.12)",
  },
  rowIcon: {
    fontSize: 16,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 14,
  },
  rowValue: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 2,
  },
});
