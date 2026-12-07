/**
 * Stackra file contract:
 * Purpose: `commitCheckout(into, message, step)`, makes a checkout folder a git repository with one commit, as EAS
 *          builds from a commit: `git init`, an exclude file that keeps installs, native projects and the store
 *          workflow's key files (`.stackra/`) out of the commit (a packed tarball carries no `.gitignore`), then add,
 *          commit with Runway's identity, and the commit's sha.
 * Boundary: runs `git` through the caller's step (which records it, and runs nothing in a dry run); writes only the
 *           exclude file, and only when `git init` made the `.git` folder. Never pushes.
 * Runtime: node
 * Governing contract: ADR 0481; ADR 0480 (key files under `.stackra/`).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { LINE_CHECKOUT_SETTINGS } from "#node/constants/line-checkout-settings.constant";

/** One recorded command: answers its output, or "" when it was only planned. */
type Step = (command: string, args: readonly string[], cwd?: string) => Promise<string>;

/**
 * Commits the checkout at `into`.
 *
 * @returns the commit's sha, or `undefined` when the step only planned it.
 * @example
 * const sha = await commitCheckout(".stackra/mobile/field", "@acme/field@1.2.0", step);
 */
export async function commitCheckout(
  into: string,
  message: string,
  step: Step,
): Promise<string | undefined> {
  await step("git", ["init", "--quiet"], into);
  if (existsSync(join(into, ".git"))) {
    mkdirSync(join(into, ".git", "info"), { recursive: true });
    writeFileSync(
      join(into, ".git", "info", "exclude"),
      `${LINE_CHECKOUT_SETTINGS.localIgnore.map((folder) => `/${folder}/`).join("\n")}\n`,
    );
  }
  await step("git", ["add", "--all"], into);
  await step(
    "git",
    [
      ...LINE_CHECKOUT_SETTINGS.gitIdentity,
      "commit",
      "--quiet",
      "--no-verify",
      "--message",
      message,
    ],
    into,
  );
  return (await step("git", ["rev-parse", "HEAD"], into)).trim() || undefined;
}
