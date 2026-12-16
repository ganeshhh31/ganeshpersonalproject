import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

import type { AdminSessionStore } from "./adminAuthService";

const SESSION_KEY = "pankajOS.adminSession.v1";

const getWebStorage = () => {
  if (typeof globalThis.localStorage === "undefined") {
    throw new Error("Browser storage is unavailable.");
  }

  return globalThis.localStorage;
};

export const adminSessionStore: AdminSessionStore = {
  async get() {
    if (Platform.OS === "web") {
      return getWebStorage().getItem(SESSION_KEY);
    }

    return SecureStore.getItemAsync(SESSION_KEY);
  },
  async set(value) {
    if (Platform.OS === "web") {
      getWebStorage().setItem(SESSION_KEY, value);
      return;
    }

    await SecureStore.setItemAsync(SESSION_KEY, value);
  },
  async remove() {
    if (Platform.OS === "web") {
      getWebStorage().removeItem(SESSION_KEY);
      return;
    }

    await SecureStore.deleteItemAsync(SESSION_KEY);
  },
};
