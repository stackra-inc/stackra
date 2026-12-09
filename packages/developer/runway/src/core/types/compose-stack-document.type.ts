/**
 * Stackra file contract:
 * Purpose: `ComposeStackDocument`, the Compose file of one stack in one environment as a plain object (STA-3856 gap
 *          G1): its project name, services, networks and volumes, ready for a YAML writer.
 * Boundary: type only; every secret in it is a `${NAME:?…}` reference the host's shell fills, never a value.
 * Runtime: isomorphic
 * Governing contract: the Compose specification (top-level `name`, `services`, `networks`, `volumes`); ADR 0173;
 *                     STA-3856.
 */

/** One stack's Compose file. */
export type ComposeStackDocument = {
  /** The Compose project name (`stackra-zitadel-staging`). */
  readonly name: string;
  /** The services by name, in the runway's order. */
  readonly services: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** The networks the services join: the stack's own internal one and the host's external ones. */
  readonly networks: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** The named volumes the services mount. */
  readonly volumes: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
};
