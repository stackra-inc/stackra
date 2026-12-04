/**
 * Stackra file contract:
 * Purpose: `checkAppEnginePin(root, version?, service?)`, refuses a workspace whose engine pin is not this CLI's pin,
 *          naming both versions and where the other one is written: the root pin as the shared resolver reads it
 *          (`engineReferencePin`: `stackra.engine`, else the deprecated `stackra.encore`, else the default catalog's
 *          `encore.dev`), and, when `service` is given, that service's own `dependencies.encore.dev`. It returns the
 *          line to print when the app still uses the deprecated key (undefined otherwise). A workspace that names no
 *          version is accepted: the CLI's pin decides.
 * Boundary: reads `<root>/package.json`, `<root>/pnpm-workspace.yaml` and `<service>/package.json` only. Runs before
 *           the engine is started, so the engine's parser never rewrites a package.json to its own version (an
 *           engine newer than the app's runtime package rewrites the pin and reinstalls).
 * Runtime: node
 * Governing contract: STA-3270 (the pin is exact; a mismatch is refused; the neutral key, the old one read for one
 *                     release); ADR 0091 (decision 2).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { engineReferencePin } from "@stackra/repo-checks/node";

import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";

/** A file's text, or undefined when it is missing. */
function maybe(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

/**
 * Checks the workspace's engine pin, and a service's.
 *
 * @param root - the workspace root.
 * @param version - this CLI's pin (`ENGINE_VERSION`).
 * @param service - a service member folder whose `encore.dev` must match too.
 * @throws EngineVersionMismatchError when the workspace or the service names another version.
 * @throws Error when the two root keys are both set and disagree (from `engineReferencePin`).
 * @example
 * const deprecation = checkAppEnginePin("/repo", ENGINE_VERSION, "/repo/services/orders");
 * if (deprecation) io.err(`${deprecation}\n`);
 */
export function checkAppEnginePin(
  root: string,
  version = ENGINE_VERSION,
  service?: string,
): string | undefined {
  const pin = engineReferencePin(
    maybe(join(root, "package.json")),
    maybe(join(root, "pnpm-workspace.yaml")),
  );
  if (pin !== undefined && pin.version !== version)
    throw new EngineVersionMismatchError(
      version,
      pin.version,
      pin.source === "catalog"
        ? "the default catalog's encore.dev in pnpm-workspace.yaml"
        : `the root package.json's ${pin.source}`,
    );
  if (service !== undefined) {
    const own = (
      JSON.parse(maybe(join(service, "package.json")) ?? "{}") as {
        dependencies?: Record<string, unknown>;
      }
    ).dependencies?.["encore.dev"];
    // Only a literal version is compared; another spec (catalog:, a range) is the repository check's finding.
    if (typeof own === "string" && /^\d/.test(own) && own !== version)
      throw new EngineVersionMismatchError(
        version,
        own,
        `${join(service, "package.json")}'s dependencies.encore.dev`,
      );
  }
  return pin?.source === "stackra.encore"
    ? 'stackra: the root package.json key stackra.encore is deprecated and is read for one more release: rename it to "stackra.engine"'
    : undefined;
}
