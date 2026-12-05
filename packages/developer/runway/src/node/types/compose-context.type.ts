/**
 * Stackra file contract:
 * Purpose: `ComposeContext`, what every Compose command reads before it acts (loop 1 step 10, STA-3273): the
 *          repository, the project and environment, the Runway folder and the build folder, the published port and
 *          base address, the Postgres and queue images, the build facts and the members' declared secret names.
 * Boundary: type only; names, paths, references and numbers, never a secret value (ADR 0173).
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0296.
 */
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";

/** One Compose command's context. */
export type ComposeContext = {
  /** The absolute repository root. */
  readonly root: string;
  /** The root runway's `project`. */
  readonly project: string;
  /** The environment the command targets. */
  readonly environment: string;
  /** Runway's absolute folder for this environment (`<root>/.stackra/deploy/compose/<env>`). */
  readonly deployDir: string;
  /** The absolute build folder of the group (`<root>/.stackra/build/app`). */
  readonly buildDir: string;
  /** The host port the app is published on (127.0.0.1 only). */
  readonly hostPort: number;
  /** How many app containers run (`infra.app.replicas`, else one). */
  readonly replicas: number;
  /** The app's published base address (`http://127.0.0.1:<hostPort>`), built into the runtime config. */
  readonly baseUrl: string;
  /** The Postgres image (the runway's override, else Runway's default). */
  readonly postgresImage: string;
  /** The queue image (the runway's override, else Runway's default). */
  readonly nsqImage: string;
  /** The group's build facts. */
  readonly facts: ComposeBuildFacts;
  /** Every secret name the group's member runways declare. */
  readonly memberSecrets: readonly string[];
};
