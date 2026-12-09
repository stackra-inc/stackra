/**
 * Stackra file contract:
 * Purpose: `CLI_OUTBOUND_TIMEOUTS`, how long each call the CLI makes to a server it does not run is given to start
 *          answering: the environment API (`ops bootstrap-operator`), the public-IP lookup (`testbed`), the registry
 *          (`add`, `create`) and the engine archive host (`engine fetch`).
 * Boundary: data only, a `Duration` each, handed to `outboundFetch` as its `timeout` (ADR 0260 amendment 2026-12-09).
 *           The CLI is a tool with no configuration class of its own, so these are its settings constants (as
 *           `TESTBED_PROBE_TIMEOUT_MS` is); every function that uses one also takes a `timeout` option or a `fetch`,
 *           so a caller or a test supplies its own. Each value bounds the wait for the response headers only: the
 *           engine archive's body is bounded by its own idle timer (`downloadEngineArchive`).
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, STA-3923); ADR 0282 (decision 3); ADR 0453; STA-3270.
 */
import { Duration } from "@stackra/contracts";
import { OUTBOUND_DEFAULTS } from "@stackra/transport";

/** The time a CLI call is given for its response headers, by what it calls. */
export const CLI_OUTBOUND_TIMEOUTS = Object.freeze({
  /**
   * The environment's own API (`ops bootstrap-operator`): 30 s, the time that command always allowed, because the
   * action it calls checks and writes a grant through IAM and audits it before answering.
   */
  environmentApi: Duration.seconds(30),

  /** The public-IP lookup the testbed opens its firewall for: 5 s; an answer that slow is no answer (the caller skips it). */
  publicIpLookup: Duration.seconds(5),

  /** The package registry (`add`, `create`): the ordinary outbound default, 10 s; a person is waiting at a terminal. */
  registry: OUTBOUND_DEFAULTS.timeout,

  /**
   * The engine archive host: 60 s for the answer to start, as long as the download's own stall limit
   * (`downloadEngineArchive`'s `idleMs`), because a release host redirecting to a CDN can be slow to the first byte
   * while the archive itself (about 60 MB) is bounded by the stall timer, not by this.
   */
  engineDownload: Duration.seconds(60),
});
