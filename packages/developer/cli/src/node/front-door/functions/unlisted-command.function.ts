/**
 * Stackra file contract:
 * Purpose: `unlistedCommand(cwd)`, which commands the root help page leaves out in the workspace around `cwd`: outside
 *          the Stackra core repository its own checks (`REPOSITORY_COMMANDS`); anywhere, what scripts and agent clients
 *          run (`SCRIPT_COMMANDS`) and a command of `COMMAND_FITS` whose fit the workspace lacks (the search commands
 *          without `@stackra/search`). In the core repository only the script commands are left out. The workspace is
 *          read once, on the first question, so a page that asks nothing reads nothing.
 * Boundary: reads the workspace's manifests and root `runway.yaml`; an unreadable workspace counts as an app with none
 *           of the fits, so the page stays short rather than failing. It never hides a command: each still runs by
 *           name, `stackra <command> --help` and `stackra --help --json` still show it, and `stackra help --all`
 *           lists it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the front door); STA-2872 (the command list fits the workspace).
 */
import { readDoctorWorkspace } from "#node/doctor/functions/read-doctor-workspace.function";
import { COMMAND_FITS } from "#node/front-door/constants/command-fits.constant";
import { REPOSITORY_COMMANDS } from "#node/front-door/constants/repository-commands.constant";
import { SCRIPT_COMMANDS } from "#node/front-door/constants/script-commands.constant";
import { isCoreRepository } from "#node/front-door/functions/is-core-repository.function";
import { workspaceFits } from "#node/front-door/functions/workspace-fits.function";
import type { CommandFit } from "#node/front-door/types/command-fit.type";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** What the page needs to know of the workspace. */
type Listing = { readonly core: boolean; readonly fits: (fit: CommandFit) => boolean };

/** The workspace around `cwd` as the page sees it; an unreadable one is an app with no fits. */
function readListing(cwd: string): Listing {
  const root = workspaceRoot(cwd);
  try {
    const workspace = readDoctorWorkspace(root);
    return { core: isCoreRepository(workspace), fits: workspaceFits(root, workspace) };
  } catch {
    // A half-written manifest must not break `stackra --help`: list as a plain app instead.
    return { core: false, fits: () => false };
  }
}

/**
 * The test `renderRootHelp` asks of each command name in `cwd`: true leaves it off the page.
 *
 * @param cwd - where `stackra` was typed.
 * @example
 * renderRootHelp(commands, cliVersion(), { unlisted: unlistedCommand(process.cwd()) });
 */
export function unlistedCommand(cwd: string): (name: string) => boolean {
  let listing: Listing | undefined;
  return (name) => {
    if (SCRIPT_COMMANDS.has(name)) return true;
    listing ??= readListing(cwd);
    if (listing.core) return false;
    if (REPOSITORY_COMMANDS.has(name)) return true;
    const fit = COMMAND_FITS[name];
    return fit !== undefined && !listing.fits(fit);
  };
}
