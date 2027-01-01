/**
 * Stackra file contract:
 * Purpose: `DeployPlan`, what a deploy of one environment does (`runway plan`): each build-order target with its caller
 *          workflows, the CI secret names and the member secret and var names a deploy syncs, and, when the root runway
 *          declares tunnel hostnames, the DNS record and ingress rule each one gets (STA-3856; the live diff of each is
 *          `runway dns plan`'s).
 * Boundary: type only; names only, never a value.
 * Runtime: node
 * Governing contract: ADR 0170; STA-268; STA-3856.
 */

/** A deploy plan of one environment. */
export interface DeployPlan {
  /** The environment the plan is for. */
  readonly environment: string;
  /**
   * The figentra/secrets scope that holds its runtime secrets (`products/<project>/<dev|staging|production>`, ADR
   * 0525), or null when the root runway names no `project`.
   */
  readonly secretScope: string | null;
  /** Each build-order target with its caller workflows; `destination` when the environment deploys to it. */
  readonly steps: readonly {
    readonly target: string;
    readonly destination: boolean;
    readonly workflows: Readonly<Record<string, string>>;
  }[];
  /** The CI secret names the deploy jobs read. */
  readonly ci: readonly string[];
  /** The member secret and var names a deploy syncs into the runtimes (names only). */
  readonly sync: readonly (
    | { readonly member: string; readonly kind: "secret"; readonly name: string }
    | { readonly member: string; readonly kind: "var"; readonly name: string }
  )[];
  /**
   * The DNS record and ingress rule of each tunnel hostname of the environment (STA-3856), present only when the root
   * runway declares `providers.cloudflare.tunnels`: what `runway dns apply` makes, before any live diff.
   */
  readonly dns?: readonly {
    readonly record: string;
    readonly ingress: string;
    readonly mark: string;
  }[];
}
