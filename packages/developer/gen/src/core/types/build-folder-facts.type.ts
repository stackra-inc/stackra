/**
 * Stackra file contract:
 * Purpose: `BuildFolderFacts`, the facts file of one build folder (`stackra-build.json`): what Runway needs to deploy the
 *          image built from it without reading its code. The group's services, each database with its migrations
 *          folder, each topic with its subscriptions, each cron, each secret name the code reads, the command that
 *          runs the migrations, the package manager of the frozen install, and whether the code starts the
 *          in-process scheduler.
 * Boundary: type only; names and relative paths, never a value. Runway checks the file against its own schema
 *           (`BUILD_FACTS_SCHEMA` in `@stackra/runway`), so the two packages share the shape, not the code.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0173 (names only); loop 1 plan, step 10.
 */
import type { BuildCron } from "#core/types/build-cron.type";
import type { BuildDatabase } from "#core/types/build-database.type";
import type { BuildTopic } from "#core/types/build-topic.type";

/** The facts of one build folder. */
export interface BuildFolderFacts {
  /** The file's version; Runway refuses one it does not know. */
  readonly version: 1;
  /** The topology group the folder builds (`app`). */
  readonly group: string;
  /** The exact engine version the folder pins. */
  readonly engine: string;
  /** The package manager the image's frozen install runs (`pnpm@12.16.1`, the root package.json's). */
  readonly packageManager: string;
  /** Every service the image hosts, sorted. */
  readonly services: readonly string[];
  /**
   * Each service member: its member key (its folder, what the wiring, the queue namespace and the hosted list name)
   * beside the engine service name it declares, which differ when the member adopts an engine name (`shop` →
   * `orders`), by member key.
   */
  readonly members: readonly { readonly member: string; readonly service: string }[];
  /** Every database, sorted by name. */
  readonly databases: readonly BuildDatabase[];
  /** Every topic, sorted by name. */
  readonly topics: readonly BuildTopic[];
  /** Every cron job, sorted by name. */
  readonly crons: readonly BuildCron[];
  /** Every secret name the code reads, sorted. */
  readonly secrets: readonly string[];
  /** The command, run in the image's app folder, that applies the migrations; absent with no database. */
  readonly migrate?: readonly string[];
  /** `in-process` when the engine files start the in-process scheduler (`startInProcessScheduler`); absent otherwise. */
  readonly scheduler?: "in-process";
  /** The service that serves the probe routes (`GET /readyz`), when one does; a host app has one such member. */
  readonly probes?: string;
  /**
   * `true` when every member's server entry hands `createApp` its `bundle` (the member keys the image bundles), so each
   * process checks its hosted list against them; absent for entries an older gen wrote (round 7, STA-3273).
   */
  readonly bundled?: true;
}
