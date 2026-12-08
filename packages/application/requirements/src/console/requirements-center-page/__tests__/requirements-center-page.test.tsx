/**
 * Stackra file contract:
 * Purpose: unit tests of `RequirementsCenterPage`: it loads the checklists into `RequirementsCenter`, shows the error
 *          state when the list fails and retries, and reloads after an action, passing the action's result (the support
 *          conversation id) back to the part.
 * Boundary: unit tier, jsdom. `@stackra/ui/react`'s `RequirementsCenter` is replaced by a stand-in that records its
 *           props, so the test reads the wiring, not the drawing (the part's own tests cover that).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { vi } from "vitest";

import { RequirementsCenterPage } from "#console/requirements-center-page/requirements-center-page";
import type { RequirementsApi } from "#console/types/requirements-api.type";

/** The props the stand-in received last. */
const seen: { props: Record<string, unknown> | undefined } = { props: undefined };

/** The stand-in's prop `name`, which must be a function. */
function handler<F>(name: string): F {
  const value = seen.props?.[name];
  if (typeof value !== "function") throw new Error(`no ${name}`);
  return value as F;
}

vi.mock("@stackra/ui/react", () => ({
  RequirementsCenter: (props: Record<string, unknown>) => {
    seen.props = props;
    return null;
  },
}));

/** A client whose list answers `checklists` (or fails), with every write recorded. */
function apiOf(
  list: () => Promise<{ catalogueVersion: string; checklists: never[] }>,
): RequirementsApi {
  return {
    list: vi.fn(list),
    start: vi.fn(async () => ({})),
    attest: vi.fn(async () => ({})),
    wait: vi.fn(async () => ({})),
    complete: vi.fn(async () => ({})),
    check: vi.fn(async () => ({})),
    support: vi.fn(async () => "conv_1"),
  };
}

afterEach(() => {
  cleanup();
  seen.props = undefined;
});

describe("RequirementsCenterPage", () => {
  it("loads the checklists into the center", async () => {
    const api = apiOf(async () => ({ catalogueVersion: "v", checklists: [] }));
    render(<RequirementsCenterPage api={api} locale="ar" />);
    await waitFor(() => expect(seen.props?.["isLoading"]).toBe(false));
    expect(seen.props).toMatchObject({ checklists: [], isError: false, locale: "ar" });
  });

  it("shows the error state and retries", async () => {
    let fail = true;
    const api = apiOf(async () => {
      if (fail) throw new Error("requirements_http_500");
      return { catalogueVersion: "v", checklists: [] };
    });
    render(<RequirementsCenterPage api={api} />);
    await waitFor(() => expect(seen.props?.["isError"]).toBe(true));
    fail = false;
    await act(async () => handler<() => void>("onRetry")());
    await waitFor(() => expect(seen.props?.["isError"]).toBe(false));
  });

  it("reloads after an action and hands its result back", async () => {
    const api = apiOf(async () => ({ catalogueVersion: "v", checklists: [] }));
    render(<RequirementsCenterPage api={api} />);
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(1));
    let result: unknown;
    await act(async () => {
      result = await handler<(id: string, message: string) => Promise<unknown>>("onContactSupport")(
        "duns_number",
        "Help",
      );
    });
    expect(result).toBe("conv_1");
    expect(api.support).toHaveBeenCalledWith("duns_number", "Help");
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });
});
