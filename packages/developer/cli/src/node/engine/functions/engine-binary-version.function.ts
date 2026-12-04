/**
 * Stackra file contract:
 * Purpose: `engineBinaryVersion(binary)`, the version an engine binary reports (`<binary> version`, which prints
 *          `encore version v1.58.10`), or undefined when it does not start or prints no version.
 * Boundary: runs the binary once, without a shell, with telemetry off (`ENGINE_ENV`) and a 30 s limit. Call it only
 *           on a binary whose archive passed its checksum, or on the one a developer named in
 *           `STACKRA_ENGINE_BINARY`.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (R16: a mismatch is refused).
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { ENGINE_ENV } from "#node/engine/constants/engine-env.constant";

/**
 * The binary's own version.
 *
 * @param binary - the engine binary.
 * @example
 * await engineBinaryVersion("/home/ana/.cache/stackra/engine/1.58.10/engine/bin/encore"); // "1.58.10"
 */
export async function engineBinaryVersion(binary: string): Promise<string | undefined> {
  try {
    const { stdout } = await promisify(execFile)(binary, ["version"], {
      env: { ...process.env, ...ENGINE_ENV },
      timeout: 30_000,
    });
    return /\bv?(\d+\.\d+\.\d+(?:-[\w.]+)?)\b/.exec(stdout)?.[1];
  } catch {
    return undefined;
  }
}
