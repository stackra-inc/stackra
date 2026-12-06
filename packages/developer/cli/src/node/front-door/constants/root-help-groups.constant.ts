/**
 * Stackra file contract:
 * Purpose: `ROOT_HELP_GROUPS`, the headings of `stackra --help` and the commands under each, in order: Tasks (what a
 *          developer runs every day, the task wrappers and the gate), Tools (`x`, the escape hatch) and Project
 *          (creating, upgrading, generating and running the app; `upgrade` sits beside `create`, ADR 0199 decision 2).
 *          Every other visible command follows under "More commands".
 * Boundary: data only; a name no command has is skipped, so a test with its own commands still renders.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (one front door: tasks, then `x`, then the project commands).
 */

/** One heading of the root help. */
type RootHelpGroup = {
  /** The heading. */
  readonly title: string;

  /** The command names under it, in order (the console's names: `db:migrate`, not `db migrate`). */
  readonly names: readonly string[];
};

/** The headings of `stackra --help`, in order. */
export const ROOT_HELP_GROUPS: readonly RootHelpGroup[] = [
  {
    title: "Tasks",
    names: [
      "install",
      "dev",
      "build",
      "start",
      "typecheck",
      "test",
      "test:int",
      "test:coverage",
      "test:e2e",
      "lint",
      "lint:root",
      "format",
      "format:check",
      "spell",
      "secrets-scan",
      "clean",
      "check",
      "verify",
      "code:check",
      "code:fix",
    ],
  },
  { title: "Tools", names: ["x"] },
  {
    title: "Project",
    names: [
      "create",
      "upgrade",
      "new",
      "gen",
      "validate",
      "doctor",
      "structure",
      "ls",
      "add",
      "db:migrate",
      "db:rollback",
      "db:seed",
      "db:diff",
      "seed-pack",
      "runway",
      "deploy",
      "promote",
    ],
  },
];
