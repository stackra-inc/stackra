/**
 * Stackra file contract:
 * Purpose: `ZITADEL_RECIPE`, the values the `zitadel` Compose recipe (STA-3273) fills a stack with when the runway
 *          leaves them out: the digest-pinned image, the command that sets up and starts ZITADEL on a database
 *          Runway already created (`start-from-setup`, TLS ended at the tunnel), the port and HTTP/2 origin the
 *          tunnel reaches, the health check (`zitadel ready`), the health wait for a first setup, the memory limit,
 *          the connection pool, the first-instance machine user and the file its token is written to, and the vault
 *          names of the master key and of that token.
 * Boundary: constants only; every value is overridable in the stack's `zitadel` block or, after expansion, in the
 *           stack itself (a value the runway sets always wins). Names only: no secret value appears here. The image
 *           is a ZITADEL release at least two weeks old, pinned by the digest of its multi-arch index.
 * Runtime: isomorphic
 * Governing contract: owner ruling of 2026-12-09 (ZITADEL on our Hetzner servers, deployed by Runway; Figentra Data
 *                     is its Postgres); owner direction of 2026-12-04 ("configuration, not code"); ADR 0173 (secrets
 *                     are names); ADR 0544 (Figentra Data); STA-3273; STA-3856.
 */

/** Defaults of the `zitadel` recipe. */
export const ZITADEL_RECIPE = Object.freeze({
  /** ZITADEL v4.20.5 (released 2026-11-18), pinned by its index digest. */
  image:
    "ghcr.io/zitadel/zitadel:v4.20.5@sha256:cb21fe73badfe44972bb24a66cf0ebce6a8dc63ab8ed24567af6b731bd8bbf45",
  /**
   * Sets up the schema on a database Runway already created, then starts. `init` (which creates the database and
   * user with an admin login) is never run: Figentra Data owns the database and its roles.
   */
  command: Object.freeze(["start-from-setup", "--masterkeyFromEnv", "--tlsMode", "external"]),
  /** The service's key in the stack. */
  service: "zitadel",
  /** The port ZITADEL serves HTTP and gRPC on; the tunnel reaches it there. */
  port: 8080,
  /** gRPC and HTTP share the port, so the tunnel asks for an HTTP/2 origin. */
  protocol: "http2",
  /** The public port users reach ZITADEL on, through the tunnel. */
  externalPort: 443,
  /** ZITADEL's own readiness command; the image has no shell. */
  healthcheck: Object.freeze({
    test: Object.freeze(["CMD", "/app/zitadel", "ready"]),
    intervalSeconds: 10,
    timeoutSeconds: 5,
    retries: 30,
    startPeriodSeconds: 120,
  }),
  /** A first `start-from-setup` builds every projection; it gets longer than a stack's default wait. */
  healthTimeoutSeconds: 600,
  /** The container's memory limit. */
  memory: "1g",
  /** ZITADEL's pool size; the database's migrator logins must allow at least this many connections. */
  maxOpenConnections: 10,
  /** The named volume the first-instance token is written to, and where it is mounted. */
  machinekeyVolume: "machinekey",
  machinekeyFolder: "/machinekey",
  /** The first-instance machine user whose token `runway identity apply` starts from. */
  machineUser: "runway-bootstrap",
  machineName: "Runway bootstrap",
  /** The vault name the token is copied to; `runway identity` reads it under this name. */
  bootstrapOutput: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN",
  /** The vault name of the 32-character master key `--masterkeyFromEnv` reads. */
  masterKey: "ZITADEL_MASTERKEY",
  /**
   * Whether new instances require the separate Login V2 app. The recipe runs ZITADEL alone, so it keeps the login
   * built into ZITADEL until a login service joins the stack.
   */
  loginV2: false,
  /**
   * The ZITADEL container runs as root: its image is `scratch` with no folder its own user may write, and a new named
   * volume belongs to root, so only root can write the first-instance token (ZITADEL's own Compose guide does the same).
   */
  user: "0",
});
