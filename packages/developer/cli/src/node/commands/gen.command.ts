/**
 * Stackra file contract:
 * Purpose: `GenCommand`, `stackra gen [--check] [--manifests] [--engine] [--backend tsgo|ts6]
 *          [--adopt-existing-migrations]`:
 *          generates every configured member (one at a member root, each installed one at a workspace root) through
 *          `GEN_COMMAND`, gen's manifest pass then its rounds; `--check` writes nothing and fails on a stale file. `--json`: each member's outcome, every
 *          refusal and warning with its code, file, line, column and fix. `--adopt-existing-migrations` is a 0.33 app's
 *          one-time upgrade step: each service with no migration lock locks the migrations its database already ran.
 *          `--engine` also writes each service's engine tree into its engine root outside the source tree, as a runway
 *          image or compose build needs it (ADR 0091, amendment of 2026-12-09).
 * Boundary: parses nothing itself; the body prints exactly as before and gen writes only under each member.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 10, 22 and 26); ADR 0506; ADR 0500 (decision 7); STA-1232; STA-2883;
 *                     STA-2877 (`--adopt-existing-migrations`); ADR 0091 (amendment of 2026-12-09: `--engine`); STA-3916.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { GEN_COMMAND } from "#node/constants/gen-command.constant";
import { runBody } from "#node/functions/run-body.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** Generates the members. */
export class GenCommand extends Command({
  name: "gen",
  description: GEN_COMMAND.summary,
  bin: true,
  examples: [
    "stackra gen",
    "stackra gen --check",
    "stackra gen --check --json",
    "stackra gen --engine",
  ],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = GEN_COMMAND;

  /** Compare instead of writing. */
  @Option({ description: "Write nothing; fail when a generated file is stale (CI)" })
  check = false;

  /** The manifest pass alone. */
  @Option({ description: "Write the manifests only (gen's first pass)" })
  manifests = false;

  /** The TypeScript host. */
  @Option({
    description: "The TypeScript host gen reads the member with",
    choices: ["tsgo", "ts6"],
  })
  @Str
  backend?: string;

  /** Also the engine tree of each service, into its engine root outside the source tree. */
  @Option({
    description:
      "Also write each service's engine tree into its engine root outside the source tree (before an image or compose build)",
  })
  engine = false;

  /** The one-time 0.33 upgrade step: lock each unlocked service's applied migrations (the body refuses it with --check). */
  @Option({
    description:
      "Upgrading from 0.33: lock each service's existing migrations as applied, once (never with --check or --manifests)",
  })
  adoptExistingMigrations = false;

  /** Runs gen; the exit code is 1 on a refusal or a stale file. */
  handle(io: CommandIo): Promise<number> {
    return runBody(io, GEN_COMMAND, {
      values: {
        check: this.check,
        manifests: this.manifests,
        engine: this.engine,
        backend: this.backend,
        "adopt-existing-migrations": this.adoptExistingMigrations,
      },
    });
  }
}
