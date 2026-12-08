/**
 * Stackra file contract:
 * Purpose: `StoreMockApi`, a running store mock API (`startStoreMockApi`): its base URL, the requests no fixture
 *          answered (so a capture can fail on a screen that showed an error state), and how to stop it.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3702.
 */

/** A running mock API. */
export type StoreMockApi = {
  /** The base URL the demo-data build points at (`http://127.0.0.1:4010`). */
  readonly url: string;
  /** Each `METHOD /path` that no fixture answered, in the order asked. */
  readonly misses: readonly string[];
  /** Stops the server. */
  readonly close: () => Promise<void>;
};
