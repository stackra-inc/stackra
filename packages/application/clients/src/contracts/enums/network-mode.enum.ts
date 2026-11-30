/**
 * Stackra file contract:
 * Purpose: `NetworkMode`, when a read may fetch: only online, always (a call the device answers itself), or once
 *          offline first and then paused until the network is back.
 * Boundary: an `Enum.of` value plus the type of the same name; a read hook's `networkMode` option. Unset, a read
 *           follows the server-state cache's default (online).
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * When a read may fetch.
 *
 * @example
 * useQuery(GetConfigQuery, {}, { networkMode: NetworkMode.OfflineFirst });
 */
export const NetworkMode = Enum.of({
  /** Fetches only while the device is online; offline, the read pauses until it is back. */
  Online: "online",
  /** Fetches whatever the network says: a transport that answers on the device, or a read that must try anyway. */
  Always: "always",
  /** Tries once even offline (a cache or service worker may answer), then pauses like `online`. */
  OfflineFirst: "offline_first",
});

/** One of the modes above. */
export type NetworkMode = Enum.Value<typeof NetworkMode>;
