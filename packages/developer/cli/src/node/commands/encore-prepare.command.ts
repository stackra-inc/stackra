/**
 * Stackra file contract:
 * Purpose: `EncorePrepareCommand`, `stackra encore:prepare`: in a service, pins `encore.dev` to the default catalog's
 *          version and writes tsconfig `paths` from package.json `imports` (removing a `baseUrl`, which TypeScript 7
 *          refuses), the two things Encore needs to build the app at the member root, laid out as the repository's
 *          formatter leaves them. The `--json` data is the files changed. The command is hidden (no listing, completion
 *          or suggestion shows it) and its help text never names the engine (amendment 2026-12-04, A1 and A45: the
 *          engine leaves the surface); the name stays as it is because scripts call it, and only the owner renames it.
 * Boundary: writes the service's package.json and tsconfig.json only, and only when they change; run `pnpm install`
 *           after a pin change so the lockfile follows. It runs only in a service: a folder whose `stackra.config.ts`
 *           calls `defineService` (read as text by `readMember`, never run). Anywhere else, the workspace root
 *           included, it refuses and writes nothing, since the root's package.json would take a runtime dependency
 *           and its tsconfig a service's paths (STA-3462, R10).
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09); front-door review of 2026-12-04 (L8).
 */
import { Command, CommandError, type CommandIo } from "@stackra/console";

import { prepareEncoreService } from "#node/encore/functions/prepare-encore-service.function";
import { readMember } from "#node/functions/read-member.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Prepares a service for Encore. */
export class EncorePrepareCommand extends Command({
  name: "encore:prepare",
  description:
    "Pin this service's runtime package and write tsconfig paths from its imports, so the service builds",
  hidden: true,
  bin: true,
}) {
  /**
   * Rewrites what is out of step; returns the files it changed.
   *
   * @throws CommandError when the folder is not a service (no `stackra.config.ts` calling `defineService`).
   */
  handle(io: CommandIo): { readonly changed: readonly string[] } {
    // A service only: at the workspace root (or in an app, package or worker) the pin and the paths have no place.
    if (readMember(io.cwd).layout !== "service")
      throw new CommandError("this command runs in a service, and this folder is not one", {
        why: "its stackra.config.ts does not call defineService, so it has no service runtime to prepare",
        // The fix names the folder, never the command: it is hidden (A45), and an abbreviation such as `encore:prep`
        // reaches this refusal too, so the text must not suggest the engine's command name.
        fix: "run it again from a service's folder (services/<name>)",
      });
    const changed = prepareEncoreService(io.cwd, workspaceRoot(io.cwd));
    if (changed.length > 0) io.output.success(`wrote ${changed.join(", ")}`);
    else io.output.info("already prepared");
    return { changed };
  }
}
