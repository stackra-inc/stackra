/**
 * Stackra file contract:
 * Purpose: `ComposeDeployInput`, everything `composeDeployOf` plans one Compose deploy from: the product and the
 *          environment, the app image (pinned), the Postgres and queue images, the host port, the build facts of the
 *          group and the secret names the members declare.
 * Boundary: type only; names, references and numbers, never a secret value (ADR 0173). The node steps
 *           (`readComposeContext`, then `composeRender`) fill it from the root runway, the member runways, the build folder and the
 *           last build's record.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0296 (decision 1: members declare secret names).
 */
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";

/** The input of one Compose plan. */
export type ComposeDeployInput = {
  /** The root runway's `project` (`compose-proof`); the Compose project is `<project>-<environment>`. */
  readonly project: string;
  /** The environment the deploy is for (`production`). */
  readonly environment: string;
  /** The app image: `<repository>@sha256:<digest>` or a local image id `sha256:<id>`. */
  readonly image: string;
  /**
   * One image per service member, by member key: each member then runs as its own app service, `app-<member>`, and
   * `image` is the one the migrate one-off runs. Without it `image` may run only an app of one member
   * (`compose_image_single` otherwise, R4-H2).
   */
  readonly serviceImages?: Readonly<Record<string, string>>;
  /** The Postgres image, pinned by digest. */
  readonly postgresImage: string;
  /** The queue image, pinned by digest. */
  readonly nsqImage: string;
  /** The host port the app is published on, on 127.0.0.1 (the first of a range with several replicas). */
  readonly hostPort: number;
  /** How many app containers run; one when absent. */
  readonly replicas?: number;
  /** The group's build facts. */
  readonly facts: ComposeBuildFacts;
  /** Every secret name the group's member runways declare, each once. */
  readonly memberSecrets: readonly string[];
};
