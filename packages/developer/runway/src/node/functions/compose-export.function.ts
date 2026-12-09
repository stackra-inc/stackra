/**
 * Stackra file contract:
 * Purpose: `composeExport(from, environment, exporter)`, the first step of the Compose target (STA-3273, plan A16):
 *          `stackra runway compose export` and the compose provider's apply. From the repository root above `from`,
 *          it checks that the environment ships its services to `compose` (`composeEnvironmentOf`), takes the
 *          `services/` members (`composeMemberRootsOf`) and has the exporter write the clean build folder
 *          (`.stackra/build/app/`) that `compose build` builds the image from.
 * Boundary: writes nothing itself: the exporter (gen's `experimentalExportBuildFolder`, passed in, since Runway never
 *           imports gen) replaces the build folder, or writes nothing when it refuses. Throws
 *           `RunwayUnresolvedError` for a wrong environment, no member, or any refusal, naming each code.
 * Runtime: node
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0091 (amendments of 2026-12-05); the 2026-12-04 loop 1
 *                     plan, step 10; STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeEnvironmentOf } from "#node/functions/compose-environment-of.function";
import { composeMemberRootsOf } from "#node/functions/compose-member-roots-of.function";
import { readRunways } from "#node/functions/read-runways.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import type { ComposeExporter } from "#node/types/compose-exporter.type";

/**
 * Exports the build folder of the environment's group.
 *
 * @param from - a folder inside the repository (the command's working directory).
 * @param environment - the environment to deploy; it must ship its services to compose.
 * @param exporter - writes the folder (gen's `experimentalExportBuildFolder`).
 * @returns the repository root, the folder written (relative to it) and the members it holds.
 * @throws RunwayUnresolvedError when the environment does not ship to compose, there is no member, or the exporter
 *         refuses.
 * @example
 * composeExport(process.cwd(), "production", experimentalExportBuildFolder);
 * // { root: "/work/acme", folder: ".stackra/build/app", members: ["services/catalogue", "services/channels"] }
 */
export function composeExport(
  from: string,
  environment: string,
  exporter: ComposeExporter,
): { readonly root: string; readonly folder: string; readonly members: readonly string[] } {
  const root = repositoryRoot(from);
  composeEnvironmentOf(readRunways(root), environment);
  const members = composeMemberRootsOf(root);
  if (members.length === 0)
    throw new RunwayUnresolvedError(
      "services/ holds no service member (a folder with a package.json), so there is no image to build",
    );
  const result = exporter(root, members);
  if (result.errors.length > 0)
    throw new RunwayUnresolvedError(
      `the build folder export refused and wrote nothing: ${result.errors.map(({ code, message }) => `${code}: ${message}`).join("; ")}`,
    );
  return { root, folder: result.folder, members };
}
