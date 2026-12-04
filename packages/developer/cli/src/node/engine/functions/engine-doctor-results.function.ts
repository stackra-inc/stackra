/**
 * Stackra file contract:
 * Purpose: `engineDoctorResults(root, options?, deps?)`, the engine rows of `stackra doctor` for a workspace with
 *          services: (1) the pinned engine in the per-user cache (delivered and verified, not downloaded yet, a partial
 *          download that will resume, or a platform or version that cannot be delivered), (2) the app's engine pin in
 *          its root package.json (a different version fails, the deprecated key warns), (3) other engines on the
 *          machine, named as information, never as a failure (questionnaire V6), and (4) which program holds the
 *          engine daemon's port when that is not Stackra's engine. Doctor no longer asks for the engine on `PATH` or in
 *          `mise.toml` (amendment step 8).
 * Boundary: reads the cache, the root package.json and the folders `otherEngines` looks in; runs `lsof` and `ps`
 *           through `engineDaemonHolder`; never downloads and never runs an engine. User-facing text says "the
 *           engine", never its product name.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6, R16) and step 8.
 */
import { existsSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { DoctorResult } from "#node/doctor/types/doctor-result.type";
import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { checkAppEnginePin } from "#node/engine/functions/check-app-engine-pin.function";
import { engineDaemonHolder } from "#node/engine/functions/engine-daemon-holder.function";
import { engineOverride } from "#node/engine/functions/engine-override.function";
import { engineOverrideNotice } from "#node/engine/functions/engine-override-notice.function";
import { enginePlace } from "#node/engine/functions/engine-place.function";
import { otherEngines } from "#node/engine/functions/other-engines.function";
import { readDeliveredEngine } from "#node/engine/functions/read-delivered-engine.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

/** Whether two paths name the same file once links are resolved (a Homebrew link and its target count once). */
function same(a: string, b: string | undefined): boolean {
  if (b === undefined) return false;
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return a === b;
  }
}

/**
 * The engine rows.
 *
 * @param root - the workspace root.
 * @param options - the machine's inputs; each defaults to the real one.
 * @param deps - `others` and `holder` replace the machine scans, in tests.
 * @example
 * for (const row of engineDoctorResults(root)) add(row);
 */
export function engineDoctorResults(
  root: string,
  options: EngineOptions = {},
  deps: {
    readonly others?: (delivered: string | undefined) => readonly string[];
    readonly holder?: () => string | undefined;
  } = {},
): DoctorResult[] {
  const env = options.env ?? process.env;
  const version = options.version ?? ENGINE_VERSION;
  const rows: DoctorResult[] = [];
  const name = `the engine (pinned ${version})`;
  let delivered: string | undefined;

  const override = (() => {
    try {
      return engineOverride(env);
    } catch (error) {
      rows.push({ name, status: "fail", detail: (error as Error).message });
      return undefined;
    }
  })();
  if (override !== undefined) {
    delivered = override;
    rows.push({
      name,
      status: "warn",
      detail: engineOverrideNotice(override).replace(/^stackra: /, ""),
    });
  } else if (rows.length === 0) {
    try {
      const place = enginePlace(options);
      delivered = readDeliveredEngine(place);
      const partial = join(place.dir, ENGINE_CACHE_FILES.partial);
      rows.push(
        delivered !== undefined
          ? { name, status: "ok", detail: `delivered and checksum-verified in ${place.dir}` }
          : {
              name,
              // Not a failure: `stackra dev` downloads it on first use. Fetching now is for offline work.
              status: "warn",
              detail: existsSync(partial)
                ? `not ready: a download stopped after ${statSync(partial).size} bytes and resumes on the next fetch`
                : `not downloaded yet (${place.dir}); stackra dev downloads it on first use`,
              fix: "stackra engine fetch (before working offline)",
            },
      );
    } catch (error) {
      rows.push({ name, status: "fail", detail: (error as Error).message });
    }
  }

  try {
    const deprecation = checkAppEnginePin(root, version);
    rows.push({
      name: "engine pin in package.json",
      status: deprecation === undefined ? "ok" : "warn",
      detail: deprecation?.replace(/^stackra: /, ""),
      fix: deprecation === undefined ? undefined : 'rename "stackra.encore" to "stackra.engine"',
    });
  } catch (error) {
    rows.push({
      name: "engine pin in package.json",
      status: "fail",
      detail: (error as Error).message,
      fix: `set "stackra.engine" in the root package.json to ${version}`,
    });
  }

  const others = (deps.others ?? ((own) => otherEngines(env, options.home ?? homedir(), own)))(
    delivered,
  );
  rows.push({
    name: "other engines on this machine",
    // Information only (V6): Stackra never runs them, but they share the one daemon an engine starts.
    status: others.length > 0 ? "warn" : "ok",
    detail:
      others.length > 0
        ? `Stackra never runs these, but every engine on a machine shares one daemon: ${others.join(", ")}`
        : "none",
    fix:
      others.length > 0
        ? "nothing to do unless the daemon row below names one of them; then stop it before stackra dev"
        : undefined,
  });

  const holder = (deps.holder ?? engineDaemonHolder)();
  if (holder !== undefined && !same(holder, delivered))
    rows.push({
      name: "engine daemon port 9500",
      status: "warn",
      detail: `held by ${holder}, not by Stackra's engine, so that engine's daemon would build this app`,
      fix: "stop that program (lsof -nP -iTCP:9500 -sTCP:LISTEN), then run stackra dev again",
    });
  return rows;
}
