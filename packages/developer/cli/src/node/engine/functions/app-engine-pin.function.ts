/**
 * Stackra file contract:
 * Purpose: `appEnginePin(rootPackageJson)`, the engine version an app's root package.json names: the neutral key
 *          `stackra.engine` first, else the older `stackra.encore`, which still works for one release (0.34.0) and is
 *          deprecated (amendment items A49 class 2 and A56). Undefined when neither key holds a string.
 * Boundary: pure; parses the text it is given. An unreadable file names no pin (the caller's other checks report it).
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, items A49 and A56; ADR 0091 (decision 2, the reference version).
 */
import type { AppEnginePin } from "#node/engine/types/app-engine-pin.type";

/**
 * The app's engine pin.
 *
 * @param rootPackageJson - the root package.json's text; undefined when the file is missing.
 * @example
 * appEnginePin('{ "stackra": { "engine": "1.58.10", "encore": "1.58.8" } }'); // { version: "1.58.10", key: "engine" }
 * appEnginePin('{ "stackra": { "encore": "1.58.10" } }'); // { version: "1.58.10", key: "encore" }
 */
export function appEnginePin(rootPackageJson: string | undefined): AppEnginePin | undefined {
  let root: { stackra?: { engine?: unknown; encore?: unknown } };
  try {
    root = JSON.parse(rootPackageJson ?? "{}") as typeof root;
  } catch {
    return undefined;
  }
  const { engine, encore } = root.stackra ?? {};
  if (typeof engine === "string") return { version: engine, key: "engine" };
  if (typeof encore === "string") return { version: encore, key: "encore" };
  return undefined;
}
