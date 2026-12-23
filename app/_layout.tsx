import { Stack, type Href, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { AuthProvider, useAuth } from "@/src/auth/authContext";
import { getAuthRouteGuards } from "@/src/auth/routeAccess";
import {
  LocalizationProvider,
  useLocalization,
} from "@/src/localization/languageContext";
import { AppThemeProvider, useAppTheme } from "@/src/theme/themeContext";

export const unstable_settings = {
  anchor: "(tabs)",
};

function AppShell() {
  const { colors, resolvedTheme } = useAppTheme();
  const { t } = useLocalization();
  const { status, user, isFirebaseReady, initializationError } = useAuth();
  const routeGuards = getAuthRouteGuards(status);
  const pathname = usePathname();
  const router = useRouter();
  const [requestedProtectedPath] = useState(() =>
    status === "loading" && pathname !== "/" && pathname !== "/login" && pathname !== "/(auth)/register" && pathname !== "/(auth)/verify-email"
      ? pathname
      : null,
  );
  const restoredRequestedPath = useRef(false);

  useEffect(() => {
    if (status !== "loading") {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated" || restoredRequestedPath.current) {
      return;
    }

    restoredRequestedPath.current = true;
    if (requestedProtectedPath) {
      router.replace(requestedProtectedPath as Href);
    }
  }, [requestedProtectedPath, router, status]);

  // Show Firebase configuration error if not configured
  if (initializationError) {
    return (
      <View style={styles.root}>
        <View style={styles.errorContainer}>
          <ThemedText type="title" style={styles.errorTitle}>
            {t("firebaseConfigError")}
          </ThemedText>
          <ThemedText style={styles.errorMessage}>
            {initializationError.message}
          </ThemedText>
          <ThemedText style={styles.errorHint}>
            {t("firebaseConfigHint")}
          </ThemedText>
        </View>
        <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View
        accessibilityElementsHidden={status === "loading"}
        importantForAccessibility={
          status === "loading" ? "no-hide-descendants" : "auto"
        }
        style={styles.navigator}
      >
        <Stack>
          <Stack.Protected
            guard={routeGuards.protectedRoutes}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={routeGuards.modal}>
            <Stack.Screen
              name="modal"
              options={{ presentation: "modal", title: t("modalTitle") }}
            />
          </Stack.Protected>
          <Stack.Protected
            guard={routeGuards.login}
          >
            <Stack.Screen name="login" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected
            guard={routeGuards.login}
          >
            <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected
            guard={routeGuards.login}
          >
            <Stack.Screen name="(auth)/verify-email" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
      </View>
      {status === "loading" ? (
        <View
          accessibilityViewIsModal
          style={[
            styles.authLoadingOverlay,
            { backgroundColor: colors.background },
          ]}
        >
          <ActivityIndicator color={colors.tint} />
          <ThemedText>{t("loading")}</ThemedText>
        </View>
      ) : null}
      <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  navigator: {
    flex: 1,
  },
  authLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    zIndex: 1,
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  errorTitle: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
  },
  errorMessage: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
  },
  errorHint: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    opacity: 0.7,
  },
});

export default function RootLayout() {
  return (
    <LocalizationProvider>
      <AppThemeProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </AppThemeProvider>
    </LocalizationProvider>
  );
}