/**
 * Stackra file contract:
 * Purpose: `EngineOptions`, what the engine functions read from the machine, each replaceable: the environment, the
 *          home folder, the platform, the pinned version and checksum table, `fetch`, the version probe and where
 *          notices go. Production passes nothing and gets the real machine; tests pass a temporary cache, a local
 *          fixture server and small fake archives.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: outbound calls are timed).
 */
import type { Duration } from "@stackra/contracts";

import type { EngineTarget } from "#node/engine/types/engine-target.type";

/** Inputs of `enginePlace`, `deliverEngine`, `engineRun` and the doctor rows. */
export type EngineOptions = {
  /** The environment (`process.env`): `STACKRA_ENGINE_BINARY`, `STACKRA_ENGINE_HOST`, `STACKRA_ENGINE_CACHE`. */
  readonly env?: Readonly<Record<string, string | undefined>>;

  /** The home folder (`os.homedir()`). */
  readonly home?: string;

  /** The operating system the engine is chosen for (`process.platform`). */
  readonly platform?: string;

  /** The processor architecture the engine is chosen for (`process.arch`). */
  readonly arch?: string;

  /** The pinned version (`ENGINE_VERSION`). */
  readonly version?: string;

  /** The pinned checksums (`ENGINE_CHECKSUMS`). */
  readonly checksums?: Readonly<Record<string, Readonly<Partial<Record<EngineTarget, string>>>>>;

  /**
   * The time the archive host is given to start answering (`CLI_OUTBOUND_TIMEOUTS.engineDownload`, 60 s); the body is
   * bounded by `download.idleMs` instead. Unused when `fetch` is given.
   */
  readonly timeout?: Duration;

  /** The HTTP client that downloads the engine archive (`outboundFetch` bounded by `timeout`). */
  readonly fetch?: (
    url: string,
    init: { readonly headers: Record<string, string>; readonly signal: AbortSignal },
  ) => Promise<Response>;

  /** The download's limits (`downloadEngineArchive`): stall time and largest size. */
  readonly download?: { readonly idleMs?: number; readonly maxBytes?: number };

  /** Asks a binary its version (`engineBinaryVersion`). */
  readonly probe?: (binary: string) => Promise<string | undefined>;

  /** Where notices go (standard error in the CLI). */
  readonly log?: (line: string) => void;

  /** The cache lock's timings (`withEngineLock`). */
  readonly lock?: {
    readonly waitMs?: number;
    readonly pollMs?: number;
    readonly staleMs?: number;
    readonly heartbeatMs?: number;
  };
};
