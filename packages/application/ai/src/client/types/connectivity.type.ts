/**
 * Stackra file contract:
 * Purpose: `Connectivity`, the host's report of whether the device is online: a browser's `online` and `offline`
 *          events, or React Native's NetInfo, behind one subscribe.
 * Boundary: a type only (a port the host fills); the transports never read `window` or a native module themselves.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 14).
 */

/** The device's online state. */
export interface Connectivity {
  /** Hears each change (true when online); returns the unsubscribe. */
  readonly subscribe: (listener: (isOnline: boolean) => void) => () => void;
}
