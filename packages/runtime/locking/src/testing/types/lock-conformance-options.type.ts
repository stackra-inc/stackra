/**
 * Stackra file contract:
 * Purpose: `LockConformanceOptions`, how a driver package runs `runLockConformance`: the case ids its driver documents
 *          it cannot meet, the short lease the lapse cases use, and how the suite lets time pass.
 * Boundary: a type only, in the `./testing` entry. `elapse` defaults to a real wait, which suits a driver whose clock
 *           is a server's (Valkey) or the runtime's; a driver on an injected `Clock` passes a step of that clock.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { Duration } from "@stackra/contracts";

/** How the lock suite runs. */
export interface LockConformanceOptions {
  /** Case ids to leave out, each with its reason in the driver's own file contract. */
  readonly skip?: readonly string[];

  /** The lease the lapse cases take and wait out; 300 ms unless given. */
  readonly lapse?: Duration;

  /** Lets `milliseconds` pass for the driver; a real wait unless given. */
  readonly elapse?: (milliseconds: number) => Promise<void>;
}
