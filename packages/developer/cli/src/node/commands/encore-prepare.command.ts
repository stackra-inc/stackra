/**
 * Stackra file contract:
 * Purpose: `EncorePrepareCommand`, `stackra encore:prepare`: in a service, pins `encore.dev` to the default catalog's
 *          version and writes tsconfig `paths` from package.json `imports` (removing a `baseUrl`, which TypeScript 7
 *          refuses), the two things Encore needs to build the app at the member root, laid out as the repository's
 *          formatter leaves them. The `--json` data is the files changed. The command is hidden (no listing, completion
 *          or suggestion shows it) and its help text never names the engine (amendment 2026-12-04, A1 and A45: the
 *          engine leaves the surface); the name stays as it is because scripts call it, and only the owner renames it.
 * Boundary: writes the service's package.json and tsconfig.json only, and only when they change; run `pnpm install`
 *           after a pin change so the lockfile follows.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09); front-door review of 2026-12-04 (L8).
 */
import { Command, type CommandIo } from "@stackra/console";

import { prepareEncoreService } from "#node/encore/functions/prepare-encore-service.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Prepares a service for Encore. */
export class EncorePrepareCommand extends Command({
  name: "encore:prepare",
  description:
    "Pin this service's runtime package and write tsconfig paths from its imports, so the service builds",
  hidden: true,
  bin: true,
}) {
  /** Rewrites what is out of step; returns the files it changed. */
  handle(io: CommandIo): { readonly changed: readonly string[] } {
    const changed = prepareEncoreService(io.cwd, workspaceRoot(io.cwd));
    if (changed.length > 0) io.output.success(`wrote ${changed.join(", ")}`);
    else io.output.info("already prepared");
    return { changed };
  }
}
