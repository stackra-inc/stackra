/**
 * Stackra file contract:
 * Purpose: `SandboxSpec`, what `SandboxHost.create` makes a tenant container sandbox from: whose task it is (tenant,
 *          task, the agent principal and the human it acts for), the pinned image, the size class, the region, the
 *          environment, and the egress gateway every outbound call must leave through.
 * Boundary: a type only, plain data. The size class names a settings row (vCPU, memory, disk, idle stop, longest life;
 *           ADR 0543 decision 6), never a number here. `egressProxy` is required: a tenant sandbox has no direct
 *           network (ADR 0543 decision 4), so a driver that cannot force its traffic through it must refuse to create.
 *           No secret goes in `env`: credentials are added by the gateway, outside the sandbox (decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 to 7); ADR 0100 (decision 4: an agent principal acts for a human).
 */

/**
 * A sandbox to create.
 *
 * @example
 * const spec: SandboxSpec = {
 *   scopeId: "ten_42", taskId: "task_7", actor: "agent_build", onBehalfOf: "usr_9",
 *   image: "ghcr.io/acme/agent-node@sha256:…", sizeClass: "standard", region: "eu",
 *   egressProxy: "http://egress.internal:3128", env: { CI: "1" },
 * };
 */
export interface SandboxSpec {
  /** The tenant the work belongs to; a sandbox is never shared between tenants. */
  readonly scopeId: string;

  /** The agent task the sandbox serves; one sandbox per task (ADR 0287 decision 4). */
  readonly taskId: string;

  /** The agent principal that acts. */
  readonly actor: string;

  /** The human the agent acts for, when there is one. */
  readonly onBehalfOf?: string;

  /** The pinned image, by digest in production. */
  readonly image: string;

  /** The size class, a key of the size-class settings rows. */
  readonly sizeClass: string;

  /** The tenant's region; a driver that cannot place the sandbox there refuses. */
  readonly region: string;

  /** Environment variables, never a secret. */
  readonly env?: Readonly<Record<string, string>>;

  /**
   * The egress gateway's proxy URL for this sandbox (`http://host:port`), which carries the sandbox's own token when
   * the gateway needs one. Every outbound call of the sandbox leaves through it.
   */
  readonly egressProxy: string;
}
