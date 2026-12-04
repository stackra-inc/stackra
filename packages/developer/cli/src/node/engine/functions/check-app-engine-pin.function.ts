/**
 * Stackra file contract:
 * Purpose: `checkAppEnginePin(root, version?)`, refuses a workspace whose root package.json names an engine version
 *          other than this CLI's pin (questionnaire R16), naming both versions and the key, and returns the line to
 *          print when the app still uses the deprecated `stackra.encore` key (undefined otherwise). An app that names
 *          no version is accepted: the CLI's pin decides.
 * Boundary: reads `<root>/package.json` only. Runs before the engine is started, so the engine's parser never
 *           rewrites the app's package.json to its own version (questionnaire W, "version coupling").
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (R16) and items A49 (class 2) and A56.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { appEnginePin } from "#node/engine/functions/app-engine-pin.function";

/**
 * Checks the workspace's engine pin.
 *
 * @param root - the workspace root.
 * @param version - this CLI's pin (`ENGINE_VERSION`).
 * @throws EngineVersionMismatchError when the app names another version.
 * @example
 * const deprecation = checkAppEnginePin("/repo");
 * if (deprecation) io.err(`${deprecation}\n`);
 */
export function checkAppEnginePin(root: string, version = ENGINE_VERSION): string | undefined {
  const file = join(root, "package.json");
  const pin = appEnginePin(existsSync(file) ? readFileSync(file, "utf8") : undefined);
  if (pin === undefined) return undefined;
  if (pin.version !== version)
    throw new EngineVersionMismatchError(
      version,
      pin.version,
      `the root package.json's stackra.${pin.key}`,
    );
  return pin.key === "encore"
    ? 'stackra: the root package.json key stackra.encore is deprecated and is read for one more release: rename it to "stackra.engine"'
    : undefined;
}
