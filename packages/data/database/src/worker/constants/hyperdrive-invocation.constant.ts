/**
 * Stackra file contract:
 * Purpose: `HYPERDRIVE_INVOCATION`, the running invocation's Hyperdrive connections: the async context every query of
 *          an invocation reads its driver and gate from, so concurrent invocations in one isolate never share a
 *          connection.
 * Boundary: internal to the `./worker` entry; only `HyperdriveDatabaseDriver.invocation` enters it. `AsyncLocalStorage`
 *           comes from `node:async_hooks`, which workerd provides under the `nodejs_compat` flag every Stackra Worker
 *           sets (ADR 0542).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */
import { AsyncLocalStorage } from "node:async_hooks";

import type { HyperdriveInvocationState } from "#worker/types/hyperdrive-invocation-state.type";

/** The running invocation's connections; empty outside an invocation. */
export const HYPERDRIVE_INVOCATION = new AsyncLocalStorage<HyperdriveInvocationState>();
