/**
 * Stackra file contract:
 * Purpose: `loadMiniflare(from)`, the Miniflare module the `worker` tier starts workerd with: the one the member can
 *          import itself, else the one its `wrangler` (a `catalog:deploy` dev dependency of every Workers member) ships
 *          with, so the workerd binary is exactly the one wrangler locks and no second copy is installed.
 * Boundary: loads a module, starts nothing. Refuses, naming the fix, when neither resolves. The module is typed by the
 *           structural subset the harness calls, so this package needs no Miniflare or Workers types package.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 10: Miniflare 5 for the worker tier, not the Vitest 4 pool); ADR 0019 (one
 *                     locked version).
 */
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { MiniflareModule } from "../types/miniflare-module.type.ts";

/** The package name, held in a variable so no bundler or type checker resolves it at build time. */
const MINIFLARE = "miniflare";

/**
 * The Miniflare module, from the member or through its wrangler.
 *
 * @param from - the folder to resolve from (the member root).
 * @throws Error when neither the member nor its wrangler provides Miniflare.
 * @example
 * const { Miniflare } = await loadMiniflare(process.cwd());
 */
export async function loadMiniflare(from: string): Promise<MiniflareModule> {
  // Resolved from the member's folder, not this package's: a bare `import("miniflare")` here would find whatever
  // copy sits next to @stackra/vitest-config, which need not be the one the member's wrangler locks.
  const member = createRequire(join(from, "package.json"));
  try {
    return (await import(pathToFileURL(member.resolve(MINIFLARE)).href)) as MiniflareModule;
  } catch {
    // Not a dependency of the member: take the one its wrangler depends on.
  }
  try {
    const wrangler = member.resolve("wrangler");
    const path = createRequire(wrangler).resolve(MINIFLARE);
    return (await import(pathToFileURL(path).href)) as MiniflareModule;
  } catch (error) {
    throw new Error(
      `the worker tier needs Miniflare: add wrangler (catalog:deploy) to ${from}'s devDependencies (${error instanceof Error ? error.message : String(error)})`,
      { cause: error },
    );
  }
}
