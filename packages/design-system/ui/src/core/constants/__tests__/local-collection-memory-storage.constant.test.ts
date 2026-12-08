/**
 * Stackra file contract:
 * Purpose: proves the default memory storage keeps text in the browser's local storage, reads null for nothing, and
 *          never throws when the storage refuses (a private window, a full quota).
 * Boundary: jsdom's local storage, made to refuse with a spy.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the storage injected,
 *          with a guarded default); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { LOCAL_COLLECTION_MEMORY_STORAGE } from "#core/constants/local-collection-memory-storage.constant";

describe("LOCAL_COLLECTION_MEMORY_STORAGE", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("keeps text in local storage and reads null for nothing", () => {
    expect(LOCAL_COLLECTION_MEMORY_STORAGE.getItem("rows")).toBeNull();
    LOCAL_COLLECTION_MEMORY_STORAGE.setItem("rows", "50");
    expect(window.localStorage.getItem("rows")).toBe("50");
    expect(LOCAL_COLLECTION_MEMORY_STORAGE.getItem("rows")).toBe("50");
  });

  it("never throws when the storage refuses", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(() => LOCAL_COLLECTION_MEMORY_STORAGE.setItem("rows", "50")).not.toThrow();
    expect(LOCAL_COLLECTION_MEMORY_STORAGE.getItem("rows")).toBeNull();
  });
});
