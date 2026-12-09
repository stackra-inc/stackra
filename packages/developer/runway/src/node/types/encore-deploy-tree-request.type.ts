/**
 * Stackra file contract:
 * Purpose: `EncoreDeployTreeRequest`, one Encore deploy tree to build: the repository whose service the push ships,
 *          the commit the tree starts from, the command runner, and where each service's engine tree is.
 * Boundary: type only; `encoreDeployTree` takes it.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2: the generated Encore app), ADR 0289 (decision 5: Encore Cloud), STA-136;
 *                     ADR 0091 (amendment of 2026-12-09: the engine tree outside the member), STA-3916.
 */
import type { CommandRunner } from "#node/types/command-runner.type";

/** One Encore deploy tree. */
export type EncoreDeployTreeRequest = {
  /**
   * The repository root (the folder with the root runway), with the product built and `stackra gen --engine` run, so
   * each service's engine tree is written.
   */
  readonly repository: string;
  /** The commit the deploy commit sits on. */
  readonly sha: string;
  /**
   * The engine-cloud app id written into the deploy commit's `encore.app`: `RunwayConfig.encoreApp`, from the
   * environment, never from the runway file (its engine block is removed in 0.34.0).
   */
  readonly app: string;
  /** The command runner that runs `git`. */
  readonly run: CommandRunner;
  /**
   * The engine root of a service member, from its absolute folder: where `stackra gen --engine` wrote its engine tree.
   * Default `engineRootOf`, the per-user engine cache.
   */
  readonly engineRoot?: (member: string) => string;
};
