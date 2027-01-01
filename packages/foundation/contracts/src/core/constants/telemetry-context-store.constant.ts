/**
 * Stackra file contract:
 * Purpose: `TELEMETRY_CONTEXT_STORE`, the one async context the `TelemetryContext` of the running work lives in: an
 *          `AsyncLocalStorage`, so the ids follow `await` from the adapter that set them to the log line written deep in
 *          a service; `undefined` where the runtime has none (a browser).
 * Boundary: internal to this package (`withTelemetryContext` writes it, `currentTelemetryContext` reads it). Taken with
 *           `process.getBuiltinModule`, so no `node:` import reaches a bundle (Node, and Workers with node
 *           compatibility), and kept on `globalThis` under a registered symbol, so two copies of this package in one
 *           bundle share it instead of each seeing half of the ids.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: request-scope context is added automatically; amendment of 2026-12-09);
 *                     ADR 0542 (no Node API beyond `nodejs_compat`); STA-3949.
 */
import type { TelemetryContext } from "#core/types/telemetry-context.type";

/** The part of `AsyncLocalStorage` the store uses. */
interface ContextStore {
  run: <R>(store: TelemetryContext, work: () => R) => R;
  getStore: () => TelemetryContext | undefined;
}

/** The registered symbol the store is kept under. */
const KEY = Symbol.for("stackra.telemetry-context");

/** A fresh `AsyncLocalStorage`, or `undefined` where the runtime has none. */
function create(): ContextStore | undefined {
  const runtime = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } })
    .process;
  const hooks = runtime?.getBuiltinModule?.("node:async_hooks") as
    | { AsyncLocalStorage?: new () => ContextStore }
    | undefined;
  return hooks?.AsyncLocalStorage === undefined ? undefined : new hooks.AsyncLocalStorage();
}

/** What is kept on `globalThis`: the store, made once per realm. */
interface Holder {
  readonly store: ContextStore | undefined;
}

/** The realm's holder, made by the first copy of this package that loads. */
const realm = globalThis as unknown as Record<symbol, Holder | undefined>;
const holder: Holder = realm[KEY] ?? { store: create() };
realm[KEY] = holder;

/** The telemetry context store of this realm; `undefined` without async context. */
export const TELEMETRY_CONTEXT_STORE: ContextStore | undefined = holder.store;
