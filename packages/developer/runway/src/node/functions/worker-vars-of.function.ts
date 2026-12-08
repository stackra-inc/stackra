/**
 * Stackra file contract:
 * Purpose: `workerVarsOf(input)`, the non-secret config a Worker member's version is uploaded with, from everything
 *          the app declares (STA-3696):
 *          1. the member runway's `environments.<env>.vars` (`workers/<name>/runway.yaml`): a literal as written; a
 *             `ref:` or `${…}` value from the deploy job's environment under the var's own name, where runway put the
 *             resolved value; a dev origin (the bare string `from-port`, or a `from-port` / `from-member`
 *             reference) has no value outside dev and is refused, as `resolveVar` refuses it for a build;
 *          2. the target entry's `vars` (`targets.cloudflare-workers.members.<key>.vars`), each read from the job's
 *             environment, unset or empty refused, naming the variable;
 *          3. the target entry's `optionalVars`, read the same way, where empty is a real value and is passed as such
 *             (`REGISTRY_READ_ONLY`: empty is writable).
 *          It then compares the keys the code reads with the keys this deploy passes: each required `config` row of
 *          the member's committed manifest (gen's `env` rows) for the environment that no var, secret or Secrets Store
 *          binding passes is a warning naming it.
 * Boundary: names in every refusal and warning; a var is non-secret, so its value is returned for the upload and is
 *           never treated as a secret. A target var wins over a runway var of the same name. The warning is not a
 *           refusal: a generated service may take the value from a runway `config` block that gen bakes into the
 *           build, which this function cannot see.
 * Runtime: node
 * Governing contract: STA-3696; ADR 0173 (vars are public, names in git); ADR 0296 (decision 1: runway vars);
 *                     ADR 0284 (Workers members).
 */
import { basename } from "node:path";

import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { WorkerVars } from "#node/types/worker-vars.type";

/** Where the settings live in runway.yaml. */
const SETTINGS_PATH = "targets.cloudflare-workers";

/**
 * The vars one Worker member's upload passes, with what is wrong with them.
 *
 * @param input.key - the target member key (`registry`).
 * @param input.path - the member's folder (`workers/registry`); its runway and manifest are found by it.
 * @param input.vars - the target entry's required vars.
 * @param input.optionalVars - the target entry's vars where empty is a real value.
 * @param input.passedElsewhere - the names this deploy passes as secrets or Secrets Store bindings.
 * @param input.environment - the runway environment (`production`).
 * @param input.runways - the root and member runways; unset, only the target entry's vars are read.
 * @param input.env - the deploy job's environment.
 * @example
 * workerVarsOf({ key: "registry", path: "workers/registry", vars: ["REGISTRY_HOST"], optionalVars: [],
 *   passedElsewhere: [], environment: "production", env: {} });
 * // { values: [], issues: [{ path: "targets.cloudflare-workers.members.registry.vars", message: "Set REGISTRY_HOST …" }], warnings: [] }
 */
export function workerVarsOf(input: {
  readonly key: string;
  readonly path: string;
  readonly vars: readonly string[];
  readonly optionalVars: readonly string[];
  readonly passedElsewhere: readonly string[];
  readonly environment: string;
  readonly runways?: DeployRunways | undefined;
  readonly env: Readonly<Record<string, string | undefined>>;
}): WorkerVars {
  const { key, path, environment, env } = input;
  const values = new Map<string, string>();
  const issues: RunwayIssue[] = [];
  // The member runway: the one under the member's folder, else the one with the folder's name.
  const member =
    input.runways?.members.find((entry) => `${entry.folder ?? ""}/${entry.member}` === path) ??
    input.runways?.members.find((entry) => entry.member === basename(path));

  // 1. The app's own declared vars, from its runway.
  const declared = member?.runway.environments?.[environment]?.vars ?? {};
  for (const [name, value] of Object.entries(declared)) {
    const at = `${path}/runway.yaml environments.${environment}.vars.${name}`;
    // The bare string `from-port` is this member's own dev origin, not a literal (VAR_VALUE_SCHEMA, `resolveVar`).
    const devOrigin = value === "from-port" || (typeof value === "object" && value !== null);
    if (typeof value === "number" || typeof value === "boolean") values.set(name, String(value));
    else if (devOrigin)
      issues.push({
        path: at,
        message: `${name} names a dev origin, which has no value in ${environment}: give it a literal or a ref: value`,
      });
    else if (typeof value === "string" && !value.startsWith("ref:") && !value.includes("${"))
      values.set(name, value);
    else if (typeof value === "string") {
      const resolved = env[name] ?? "";
      if (resolved === "")
        issues.push({
          path: at,
          message: `${name} is resolved at deploy (ref: or \${…}): set ${name} in the deploy job's environment`,
        });
      else values.set(name, resolved);
    } else
      // Anything else (an empty value in YAML, a list) is no value at all: refused, never dropped silently.
      issues.push({
        path: at,
        message: `${name} has no usable value in ${environment}: give it a literal or a ref: value`,
      });
  }

  // 2. The target's required vars: unset or empty would leave the Worker reading "not set", so the deploy stops.
  for (const name of input.vars) {
    const value = env[name] ?? "";
    if (value === "")
      issues.push({
        path: `${SETTINGS_PATH}.members.${key}.vars`,
        message: `Set ${name} in the deploy job's environment: the Worker reads it, and a deploy without it leaves it unset (list it under optionalVars when empty is a real value)`,
      });
    else values.set(name, value);
  }

  // 3. The target's optional vars: empty is a real value, passed as it is.
  for (const name of input.optionalVars) values.set(name, env[name] ?? "");

  // The keys the code reads against the keys this deploy passes: a required config name passed nowhere is named.
  const passed = new Set([...values.keys(), ...input.passedElsewhere]);
  const warnings = (member?.env ?? [])
    .filter((row) => row.kind === "config" && row.required === true)
    .filter((row) => row.environments === undefined || row.environments.includes(environment))
    .filter((row) => !passed.has(row.name))
    .map(
      (row) =>
        `the code reads ${row.name} (required config in ${path}/stackra.manifest.json) and this deploy passes it as no var, secret or store binding: add it to ${SETTINGS_PATH}.members.${key}.vars unless a runway config block sets it`,
    );

  return {
    values: [...values.entries()].toSorted(([a], [b]) => a.localeCompare(b)),
    issues,
    warnings,
  };
}
