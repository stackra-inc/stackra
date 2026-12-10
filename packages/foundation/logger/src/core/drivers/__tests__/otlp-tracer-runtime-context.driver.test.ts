/**
 * Stackra file contract:
 * Purpose: unit tests of how `OtlpTracerDriver` finds its async context on each runtime (STA-3956): it takes
 *          `AsyncLocalStorage` only through `process.getBuiltinModule("node:async_hooks")`, which is all a Worker with
 *          `nodejs_compat` offers (no `require`, no `node:` import in the bundle), so a nested span stays the child of
 *          its parent across `await` and timers there; and where the runtime has no `process` at all (a browser, a
 *          Worker without node compatibility) every span is a root and the work still runs.
 * Boundary: test only. The Worker is simulated by a `process` global that holds nothing but `getBuiltinModule`,
 *           answering `node:async_hooks` with the real module, the shape workerd exposes under `nodejs_compat`; a run
 *           in workerd itself is a follow-up (STA-4005), since the repo has no workerd test pool yet.
 *           `fetch` is stubbed, so nothing leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956); ADR 0542
 *                     (decision 5: the Workers target).
 */
import * as asyncHooks from "node:async_hooks";

import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OtlpConfig } from "#config/otlp.config";
import { OtlpTracerDriver } from "#core/drivers/otlp-tracer.driver";

class NoSecrets extends SecretStore {
  get(): string | undefined {
    return undefined;
  }
}

/** A span as sent, as far as these tests read it. */
interface SentSpan {
  name: string;
  spanId: string;
  parentSpanId?: string;
}

/** Every span sent. */
function sentSpans(fetch: ReturnType<typeof vi.fn>): SentSpan[] {
  return fetch.mock.calls.flatMap((call) =>
    (
      JSON.parse(String((call[1] as RequestInit).body)) as {
        resourceSpans: { scopeSpans: { spans: SentSpan[] }[] }[];
      }
    ).resourceSpans.flatMap((resource) => resource.scopeSpans.flatMap((scope) => scope.spans)),
  );
}

/**
 * A tracer built while the global `process` is `runtime`. The driver reads its context once, when it is built, so the
 * real `process` is put back at once and the test runner never runs without it.
 */
function tracerOn(runtime: unknown): OtlpTracerDriver {
  const config = buildConfig(OtlpConfig, { values: { endpoint: "https://otlp.example.test" } });
  const real = globalThis.process;
  vi.stubGlobal("process", runtime);
  try {
    return new OtlpTracerDriver(config, new NoSecrets());
  } finally {
    vi.stubGlobal("process", real);
  }
}

/** A parent span whose child starts after an `await` and a timer, as real request work does. */
async function nested(driver: OtlpTracerDriver): Promise<void> {
  await driver.span("parent", {}, async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 1);
    });
    await driver.span("child", {}, async () => undefined);
  });
  await driver.flush();
}

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetch = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OtlpTracerDriver's async context per runtime", () => {
  it("nests across await on a Worker, whose process offers only getBuiltinModule", async () => {
    const getBuiltinModule = vi.fn((id: string) =>
      id === "node:async_hooks" ? asyncHooks : undefined,
    );
    const driver = tracerOn({ getBuiltinModule });
    await nested(driver);
    expect(getBuiltinModule).toHaveBeenCalledWith("node:async_hooks");
    const spans = sentSpans(fetch);
    const parent = spans.find((span) => span.name === "parent");
    const child = spans.find((span) => span.name === "child");
    expect(child?.parentSpanId).toBe(parent?.spanId);
  });

  it("makes every span a root, and still runs the work, where the runtime has no process", async () => {
    const driver = tracerOn(undefined);
    await nested(driver);
    const spans = sentSpans(fetch);
    expect(spans.map((span) => span.name).sort()).toEqual(["child", "parent"]);
    expect(spans.every((span) => span.parentSpanId === undefined)).toBe(true);
  });
});
