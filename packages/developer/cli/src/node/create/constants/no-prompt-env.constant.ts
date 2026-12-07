/**
 * Stackra file contract:
 * Purpose: `NO_PROMPT_ENV`, the environment `stackra create` adds to every child step (the scope checks, the install,
 *          gen, the format, check and validate scripts, git): each tool's documented switch that stops it asking a
 *          question. A child step never gets standard input (the console's process runner gives it none), so a
 *          question there could never be answered: Corepack's "download pnpm?" would read an empty input and stop the
 *          install, and git would wait on a credential prompt. With these set, the tool takes its default and goes on
 *          (STA-3624).
 * Boundary: data only; no secret, nothing that changes what a step does beyond not asking. A new tool that prompts is a
 *           new entry here.
 * Runtime: node
 * Governing contract: STA-1730 spec FR-023 (no prompt without a terminal); STA-3624 (a fully non-interactive create).
 */

/** The variables, by name. */
export const NO_PROMPT_ENV: Readonly<Record<string, string>> = Object.freeze({
  /** Corepack downloads the package manager the app's `packageManager` names without asking. */
  COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
  /** Git fails a step that would need credentials instead of asking for them on the terminal. */
  GIT_TERMINAL_PROMPT: "0",
});
