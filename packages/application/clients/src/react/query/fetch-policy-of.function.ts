/**
 * Stackra file contract:
 * Purpose: `fetchPolicyOf`, a read hook's `ReadPolicy` as TanStack observer options: `networkMode`, `retry` and
 *          `retryDelay`, each only when the caller set it.
 * Boundary: internal to the read hooks; not exported from an entry. An unset option is left out, so the server-state
 *           cache's defaults apply.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { NetworkMode as TanstackNetworkMode } from "@tanstack/query-core";

import { NetworkMode } from "#contracts/enums/network-mode.enum";
import type { QueryRetry } from "#core/types/query-retry.type";
import type { QueryRetryDelay } from "#core/types/query-retry-delay.type";
import type { ReadPolicy } from "#core/types/read-policy.type";

/** The TanStack options a policy sets. */
interface FetchPolicy {
  readonly networkMode?: TanstackNetworkMode;
  readonly retry?: QueryRetry;
  readonly retryDelay?: QueryRetryDelay;
}

const NETWORK_MODES: Readonly<Record<NetworkMode, TanstackNetworkMode>> = {
  [NetworkMode.Online]: "online",
  [NetworkMode.Always]: "always",
  [NetworkMode.OfflineFirst]: "offlineFirst",
};

/**
 * The TanStack options of `policy`.
 *
 * @example
 * fetchPolicyOf({ networkMode: NetworkMode.OfflineFirst, retry: 2 }); // { networkMode: "offlineFirst", retry: 2 }
 */
export function fetchPolicyOf(policy: ReadPolicy): FetchPolicy {
  return {
    ...(policy.networkMode === undefined ? {} : { networkMode: NETWORK_MODES[policy.networkMode] }),
    ...(policy.retry === undefined ? {} : { retry: policy.retry }),
    ...(policy.retryDelay === undefined ? {} : { retryDelay: policy.retryDelay }),
  };
}
