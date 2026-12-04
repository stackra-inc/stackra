/**
 * Stackra file contract:
 * Purpose: `REFUSED_TASK_PROGRAMS`, the programs an app's `stackra.tasks.<name>` override may never name, even when the
 *          app has a copy in its `node_modules/.bin`: shells, `env`, and the JavaScript runners that take a script on
 *          the command line (`node -e`). A task names the tool that does the work (`biome`), never a program that
 *          runs whatever it is given.
 * Boundary: data only; names are compared in lower case, so `SH` and `Bash` are refused too. This narrows the override;
 *           it cannot close it: an installed tool that runs other programs (`cross-env`, `tsx`) still can, which is
 *           why an agent's rules treat edits to `stackra.tasks` as "ask" (README, "The front door").
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rule 2 and open problem b); front-door review of 2026-12-04 (H1).
 */

// cspell:ignore tcsh -- the C shell's successor, refused like every other shell.
/** Lower-case program names an override is refused for. */
export const REFUSED_TASK_PROGRAMS: ReadonlySet<string> = new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "ksh",
  "fish",
  "csh",
  "tcsh",
  "env",
  "node",
  "nodejs",
  "npx",
  "pnpx",
  "cmd",
  "powershell",
  "pwsh",
]);
