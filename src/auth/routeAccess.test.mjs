import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getAuthRouteGuards } from "./routeAccess.ts";

describe("admin route access", () => {
  it("allows protected routes only during session restore or authentication", () => {
    assert.deepEqual(getAuthRouteGuards("loading"), {
      protectedRoutes: true,
      modal: false,
      login: false,
    });
    assert.deepEqual(getAuthRouteGuards("authenticated"), {
      protectedRoutes: true,
      modal: true,
      login: false,
    });
  });

  it("limits unauthenticated and failed-restore navigation to login", () => {
    for (const status of ["unauthenticated", "error"]) {
      assert.deepEqual(getAuthRouteGuards(status), {
        protectedRoutes: false,
        modal: false,
        login: true,
      });
    }
  });
});
