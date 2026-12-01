/**
 * Stackra file contract:
 * Purpose: `encoreOutputIgnored(root, paths)`, the warning that git ignores some of the generated files a member of an
 *          existing Encore app commits (`encore_output_ignored`): Encore Cloud builds that app from git and runs no gen,
 *          so an ignored `stackra-encore/` or `.stackra/` file breaks the cloud build while every local run passes.
 * Boundary: reads only, through `git check-ignore` run in the member; returns no warning when git is missing, the
 *           member is no git checkout, or the member folder itself is ignored (a scratch copy, not part of the repo).
 *           A warning, never a refusal: `stackra gen --check` in a clean clone fails on the missing files anyway.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */
import { execFileSync } from "node:child_process";

import { ENCORE_HOST_COMMITTED } from "#core/constants/encore-host-committed.constant";
import type { GenError } from "#core/types/gen-error.type";

/** The paths among `paths` that git ignores in the checkout holding `root`, or undefined when git cannot say. */
function ignored(root: string, paths: readonly string[]): string[] | undefined {
  try {
    return execFileSync("git", ["-C", root, "check-ignore", "--", ".", ...paths], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\n")
      .filter((line) => line !== "");
  } catch (error) {
    // Exit 1: nothing is ignored. Anything else (no git, no checkout) leaves the question open.
    return (error as { readonly status?: unknown }).status === 1 ? [] : undefined;
  }
}

/**
 * The `encore_output_ignored` warning for the committed output among `paths` of the member at `root`, or none.
 *
 * @param root - the member root.
 * @param paths - the paths this run generates, relative to `root`.
 * @example
 * encoreOutputIgnored("/repo/services/sales", ["stackra-encore/sales/api.ts"]); // [] when git tracks it
 */
export function encoreOutputIgnored(root: string, paths: readonly string[]): GenError[] {
  const committed = paths.filter((path) =>
    ENCORE_HOST_COMMITTED.some((prefix) => path.startsWith(prefix)),
  );
  if (committed.length === 0) return [];
  const found = ignored(root, committed);
  if (found === undefined || found.includes(".") || found.length === 0) return [];
  const [first = ""] = found;
  return [
    {
      code: "encore_output_ignored",
      file: first,
      line: 0,
      column: 0,
      subject: first,
      message: `git ignores ${found.length} generated file(s) of this Encore app member, so Encore Cloud, which builds from git and runs no gen, cannot build it`,
      fix: `stop ignoring ${ENCORE_HOST_COMMITTED.join(", ")} of this member (for example \`!/<member>/.stackra/\`, then \`/<member>/.stackra/*\`, \`!/<member>/.stackra/entry/\` and \`!/<member>/.stackra/gen/\`) and commit them`,
      severity: "warning",
    },
  ];
}
