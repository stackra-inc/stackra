/**
 * Stackra file contract:
 * Purpose: `COMPOSE_STACK_DEFAULTS`, the values a Compose stack (STA-3856 gap G1) takes when its runway leaves them
 *          out: the host folder stacks live under, the health wait, how many good revisions stay for a rollback, the
 *          names of the stack's own network and of the host network ingress goes through, the Compose project prefix,
 *          the vault folder prefix and the label keys every service carries.
 * Boundary: constants only; a runway overrides `dir`, `health.timeoutSeconds`, `keep`, `vault.path` and
 *           `ingress.network` per host or stack.
 * Runtime: isomorphic
 * Governing contract: owner direction of 2026-12-04 ("configuration, not code": every default is overridable); STA-3856.
 */

/** Defaults of a Compose stack. */
export const COMPOSE_STACK_DEFAULTS = Object.freeze({
  /** The host folder every stack's revisions live under (`<dir>/<project>/revisions/<revision>`). */
  dir: "/opt/stackra",
  /** How long `docker compose up --wait` may take before the revision counts as unhealthy. */
  healthTimeoutSeconds: 300,
  /** How many good revisions stay on the host for a rollback. */
  keep: 5,
  /** The stack's own network: internal, so it has no route out. */
  internalNetwork: "internal",
  /** The host network key the ingress service joins when the runway names none. */
  ingressNetwork: "tunnel",
  /** The Compose project prefix: `stackra-<stack>-<environment>`. */
  projectPrefix: "stackra",
  /** The vault folder prefix when a stack names none: `/runtime/<stack>`. */
  vaultFolder: "/runtime",
  /** The label keys every service carries, so `docker ps --filter label=…` finds a stack's containers. */
  labels: Object.freeze({ stack: "dev.stackra.stack", environment: "dev.stackra.environment" }),
});
