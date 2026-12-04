/**
 * Stackra file contract:
 * Purpose: `engineOverride(env)`, the engine binary a developer named in `STACKRA_ENGINE_BINARY` (for work on the
 *          engine integration itself), or undefined. It is the only way to run an engine that is not the delivered
 *          copy, and every user of it prints `engineOverrideNotice` loudly.
 * Boundary: pure; reads one variable. A relative path is refused so the binary cannot change with the working folder.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6: one engine path) and step 8.
 */
import { isAbsolute } from "node:path";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/**
 * The overriding binary, if one is set.
 *
 * @param env - the environment to read.
 * @throws EngineUnavailableError when the variable holds a relative path.
 * @example
 * engineOverride({ STACKRA_ENGINE_BINARY: "/opt/engine/bin/encore" }); // "/opt/engine/bin/encore"
 */
export function engineOverride(
  env: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const binary = env["STACKRA_ENGINE_BINARY"];
  if (binary === undefined || binary === "") return undefined;
  if (!isAbsolute(binary))
    throw new EngineUnavailableError(
      `STACKRA_ENGINE_BINARY must be an absolute path to the engine binary, not ${binary}`,
    );
  return binary;
}
