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
  const { status } = useAuth();
  const routeGuards = getAuthRouteGuards(status);
  const pathname = usePathname();
  const router = useRouter();
  const [requestedProtectedPath] = useState(() =>
    status === "loading" && pathname !== "/" && pathname !== "/login"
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
