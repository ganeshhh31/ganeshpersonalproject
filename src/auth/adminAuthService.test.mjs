import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createAdminAuthService } from "./adminAuthService.ts";

const createMemoryStore = (initialValue = null) => {
  let value = initialValue;
  return {
    get: async () => value,
    set: async (nextValue) => {
      value = nextValue;
    },
    remove: async () => {
      value = null;
    },
    value: () => value,
  };
};

describe("admin authentication service", () => {
  it("accepts only the configured admin credentials", async () => {
    const store = createMemoryStore();
    const auth = createAdminAuthService(store);

    assert.deepEqual(await auth.login("", ""), {
      success: false,
      reason: "username-required",
    });
    assert.deepEqual(await auth.login("   ", "demo@123"), {
      success: false,
      reason: "username-required",
    });
    assert.deepEqual(await auth.login("admin", ""), {
      success: false,
      reason: "password-required",
    });
    assert.deepEqual(await auth.login("worker", "demo@123"), {
      success: false,
      reason: "invalid-username",
    });
    assert.deepEqual(await auth.login("admin", "wrong"), {
      success: false,
      reason: "invalid-password",
    });
    assert.deepEqual(await auth.login("admin", " demo@123 "), {
      success: false,
      reason: "invalid-password",
    });
    assert.equal(store.value(), null);

    assert.deepEqual(await auth.login("  admin  ", "demo@123"), {
      success: true,
    });
    assert.equal(store.value(), "authenticated");
  });

  it("handles corrupted or failing session storage without leaking access", async () => {
    const corruptedStore = createMemoryStore("unexpected-value");
    const corruptedAuth = createAdminAuthService(corruptedStore);
    assert.equal(await corruptedAuth.restoreSession(), false);

    const failingStore = {
      get: async () => {
        throw new Error("SecureStore read failed");
      },
      set: async () => {
        throw new Error("SecureStore write failed");
      },
      remove: async () => {
        throw new Error("SecureStore delete failed");
      },
    };
    const failingAuth = createAdminAuthService(failingStore);
    await assert.rejects(() => failingAuth.restoreSession(), /read failed/);
    await assert.rejects(
      () => failingAuth.login("admin", "demo@123"),
      /write failed/,
    );
    await assert.rejects(() => failingAuth.logout(), /delete failed/);
  });

  it("restores a saved session, logs out, and signs back in without touching salon data", async () => {
    const storedData = new Map([
      ["workers", '[{"name":"Existing worker"}]'],
      ["services", '[{"name":"Custom service"}]'],
      ["transactions", '[{"service":"Custom service","amount":275}]'],
      ["reports", '[{"date":"2026-01-01"}]'],
      ["dayClosed", "true"],
      ["settlements", '[{"worker":"Existing worker","amount":137.5}]'],
      ["expenses", '[{"category":"Rent","amount":5000}]'],
      ["appLanguage", "mr"],
      ["appTheme", "dark"],
    ]);
    const originalSalonData = new Map(storedData);
    const sessionKey = "pankajOS.adminSession.v1";
    const sessionStore = {
      get: async () => storedData.get(sessionKey) ?? null,
      set: async (value) => {
        storedData.set(sessionKey, value);
      },
      remove: async () => {
        storedData.delete(sessionKey);
      },
    };
    const auth = createAdminAuthService(sessionStore);

    await auth.login("admin", "demo@123");
    const restartedAuth = createAdminAuthService(sessionStore);
    assert.equal(await restartedAuth.restoreSession(), true);
    assert.equal(storedData.get(sessionKey), "authenticated");

    await restartedAuth.logout();
    assert.equal(await auth.restoreSession(), false);
    for (const [key, value] of originalSalonData) {
      assert.equal(storedData.get(key), value);
    }
    assert.equal(storedData.has(sessionKey), false);

    assert.deepEqual(await restartedAuth.login("admin", "demo@123"), {
      success: true,
    });
    assert.equal(await restartedAuth.restoreSession(), true);
    for (const [key, value] of originalSalonData) {
      assert.equal(storedData.get(key), value);
    }
  });
});
