/**
 * Stackra file contract:
 * Purpose: `ComposeDeployService`, one service of the Compose file the deploy target renders: image, pull policy,
 *          command, user, variables (each a plain value or a `${NAME}` the secrets file fills), mounts, ports,
 *          start order, health check, restart policy, read-only root, tmpfs and dropped capabilities.
 * Boundary: type only; the keys are Compose's own spelling, so the document serialises to YAML as it is. It is wider
 *           than the dev file's `ComposeService`, which stays as it is.
 * Runtime: isomorphic
 * Governing contract: the Compose specification (compose-spec.io); the 2026-12-04 loop 1 plan, step 10.
 */

/** One deploy Compose service. */
export type ComposeDeployService = {
  /** The image, pinned (`<repository>@sha256:<digest>` or a local image id). */
  readonly image: string;
  /** `never` for the locally built app image, so Compose never looks for it in a registry. */
  readonly pull_policy?: "never" | "missing";
  /** The arguments after the image's entrypoint, or the whole command for a one-off. */
  readonly command?: readonly string[];
  /** The entrypoint, when the one-off replaces the image's own. */
  readonly entrypoint?: readonly string[];
  /** The user the process runs as, when not the image's own. */
  readonly user?: string;
  /** The working folder, when not the image's own. */
  readonly working_dir?: string;
  /** The variables: plain values, or `${NAME}` that `docker compose --env-file` fills from the secrets file. */
  readonly environment?: Readonly<Record<string, string>>;
  /** Mounts: `<host or volume>:<container>[:ro]`. */
  readonly volumes?: readonly string[];
  /** Published ports, each `127.0.0.1:<host>:<container>`. */
  readonly ports?: readonly string[];
  /** Start order: each service this one waits for, and on what. */
  readonly depends_on?: Readonly<
    Record<
      string,
      {
        readonly condition:
          | "service_healthy"
          | "service_completed_successfully"
          | "service_started";
      }
    >
  >;
  /** What `docker compose up --wait` waits on. */
  readonly healthcheck?: {
    readonly test: readonly string[];
    readonly interval: string;
    readonly timeout: string;
    readonly retries: number;
    readonly start_period: string;
  };
  /** `unless-stopped` for long-running services; absent for one-offs, which Compose then never restarts. */
  readonly restart?: "unless-stopped";
  /** A read-only root file system. */
  readonly read_only?: boolean;
  /** Writable in-memory folders a read-only service needs. */
  readonly tmpfs?: readonly string[];
  /** Linux capabilities dropped (`ALL`). */
  readonly cap_drop?: readonly string[];
  /** Security options (`no-new-privileges:true`). */
  readonly security_opt?: readonly string[];
  /** The most processes the container may start. */
  readonly pids_limit?: number;
  /** How many containers of the service run, when more than one. */
  readonly deploy?: { readonly replicas: number };
};
