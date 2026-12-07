/**
 * Stackra file contract:
 * Purpose: `MiniflareInstance`, the structural subset of a Miniflare instance the `worker` tier harness calls: `ready`,
 *          `dispatchFetch`, `getWorker` (whose fetcher runs `scheduled` and `queue`) and `dispose`.
 * Boundary: a type only, so this package needs no Miniflare or Workers types package; Miniflare 5 is loaded at run
 *           time (`loadMiniflare`).
 * Runtime: node
 * Governing contract: ADR 0542 (decision 10).
 */

/** The structural subset of a Miniflare instance the harness uses. */
export interface MiniflareInstance {
  /** Resolves with the local URL once workerd serves. */
  readonly ready: Promise<URL>;

  /** Dispatches a request to the Worker's `fetch` handler. */
  readonly dispatchFetch: (
    input: string,
    init?: Record<string, unknown>,
  ) => Promise<{
    readonly status: number;
    readonly statusText: string;
    readonly headers: Iterable<[string, string]>;
    readonly arrayBuffer: () => Promise<ArrayBuffer>;
  }>;

  /** The named Worker's fetcher (Miniflare 5 names every Worker), whose `scheduled` and `queue` run those handlers. */
  readonly getWorker: (workerName?: string) => Promise<{
    readonly scheduled: (options: {
      cron: string;
      scheduledTime: Date;
    }) => Promise<{ outcome: string; noRetry: boolean }>;
    readonly queue: (
      name: string,
      messages: readonly { id: string; timestamp: Date; attempts: number; body: unknown }[],
    ) => Promise<{
      outcome: string;
      ackAll: boolean;
      retryBatch: { retry: boolean; delaySeconds?: number };
      explicitAcks: string[];
      retryMessages: { msgId: string; delaySeconds?: number }[];
    }>;
  }>;

  /** Stops the workerd process and frees its port and storage. */
  readonly dispose: () => Promise<void>;
}
