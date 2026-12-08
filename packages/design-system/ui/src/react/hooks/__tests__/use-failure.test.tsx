/**
 * Stackra file contract:
 * Purpose: proves `useFailure`, the error list in the reader's language: the failure of the error and its kind's
 *          title, description and next-step label in the catalogue's words (English with no provider), no label for a
 *          kind with nothing to do, and the app's own codes read.
 * Boundary: the hook through `renderHook` in jsdom, with no `I18nProvider`, so the English catalogue answers.
 * Runtime: browser
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0022 (test placement); STA-3746 (one error list).
 */
// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";

import { useFailure } from "#react/hooks/use-failure";

describe("useFailure", () => {
  it("words the failure of the error and its next step", () => {
    const { result } = renderHook(() =>
      useFailure({ code: "unauthenticated", correlationId: "req_1" }),
    );
    expect(result.current).toEqual({
      failure: { kind: "expired", step: "sign-in", code: "unauthenticated", reference: "req_1" },
      title: "Your session has ended",
      description: "Sign in again to carry on.",
      stepLabel: "Sign in again",
    });
  });

  it("gives no step label for a kind with nothing to do, and reads the app's own codes", () => {
    const { result, rerender } = renderHook(
      ({ code }: { code: string }) => useFailure({ code }, { codes: { seat_taken: "conflict" } }),
      { initialProps: { code: "permission_denied" } },
    );
    expect(result.current.title).toBe("You do not have access");
    expect(result.current.stepLabel).toBeUndefined();
    rerender({ code: "seat_taken" });
    expect(result.current.failure.kind).toBe("conflict");
    expect(result.current.stepLabel).toBe("Reload");
  });
});
