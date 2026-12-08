/**
 * Stackra file contract:
 * Purpose: `parseCheckOptions(values, defaults)`, the `CheckOptions` of one `stackra check` run from its parsed flags and
 *          an alias's defaults: `--only`/`--skip` checked against the phase names, `--format` against text, json and
 *          github (`--json` is `--format json`), `--allow-skip` against the phase names, and the opt-in `test` and
 *          `coverage` kept only when `--with-tests` or `--only` asks for them, and the gate-only phases
 *          (`GATE_ONLY_PHASES`: `design`) only when `--only` or an alias's preset (`stackra gates`) names them. The
 *          retired `spec` phase is still accepted by name in 0.34.0 and selects nothing, so an old `--only …,spec` keeps
 *          working for one release.
 * Boundary: pure; a bad flag value throws `CliUsageError` (exit 2).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the owner's ruling of 2026-12-04 that Flow and the spec gate are retired;
 *                     ADR 0182 (decision 2: the coverage gate runs with the tests).
 */
import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { GATE_ONLY_PHASES } from "#node/constants/gate-only-phases.constant";
import { OPT_IN_PHASES } from "#node/constants/opt-in-phases.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import type { CheckOptions } from "#node/types/check-options.type";

/**
 * Phases that no longer exist but whose name is still accepted for one release (deprecated, drop after 0.34.0):
 * `spec` left with the spec gate on 2026-12-04, and a script that still names it must not fail with a usage error.
 */
const RETIRED_PHASES = new Set(["spec"]);

/** The phases a comma-separated flag names, each checked against the known phases. */
function phaseList(flag: string, value: string): string[] {
  const known = CHECK_PHASES.map((phase) => phase.name);
  const names = value
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    // A retired name is dropped before the check, so it selects or skips nothing instead of being refused.
    .filter((name) => !RETIRED_PHASES.has(name));
  for (const name of names)
    if (!known.includes(name))
      throw new CliUsageError(`--${flag}: unknown phase ${name} (expected ${known.join(", ")})`);
  return names;
}

/**
 * The options of one run.
 *
 * @param values - the parsed flags (`fix`, `affected`, `only`, `skip`, `format`, `base`, `with-tests`, `keep-going`).
 * @param defaults - what an alias presets (`only`, `fix`, `withTests`); a flag on the command line wins.
 * @throws CliUsageError when a phase or format is unknown.
 * @example
 * parseCheckOptions({ only: "format,lint", fix: true }, {}).phases; // ["format", "lint"]
 */
export function parseCheckOptions(
  values: Readonly<Record<string, string | boolean | undefined>>,
  defaults: {
    readonly only?: readonly string[] | undefined;
    readonly fix?: boolean | undefined;
    readonly withTests?: boolean | undefined;
  },
): CheckOptions {
  const only =
    typeof values["only"] === "string" ? phaseList("only", values["only"]) : defaults.only;
  const skip = typeof values["skip"] === "string" ? phaseList("skip", values["skip"]) : [];
  // Checked against the phase names like --only and --skip, so a typo never silently allows nothing.
  const allowSkip =
    typeof values["allow-skip"] === "string" ? phaseList("allow-skip", values["allow-skip"]) : [];
  const withTests = values["with-tests"] === true || defaults.withTests === true;
  if (values["json"] === true && values["format"] !== undefined && values["format"] !== "json")
    throw new CliUsageError(`--json and --format ${String(values["format"])} disagree; pass one`);
  const format = values["json"] === true ? "json" : (values["format"] ?? "text");
  if (format !== "text" && format !== "json" && format !== "github")
    throw new CliUsageError(
      `--format: unknown format ${String(format)} (expected text, json or github)`,
    );
  const base = typeof values["base"] === "string" ? values["base"] : undefined;
  const phases = CHECK_PHASES.map((phase) => phase.name).filter(
    (name) =>
      (only === undefined
        ? // With nothing named, a gate-only phase stays out (`stackra gates` names it), so existing
          // checks run as before.
          (!OPT_IN_PHASES.includes(name) || withTests) && !GATE_ONLY_PHASES.includes(name)
        : only.includes(name) || (OPT_IN_PHASES.includes(name) && withTests)) &&
      !skip.includes(name),
  );
  return {
    fix: values["fix"] === true || defaults.fix === true,
    affected: values["affected"] === true,
    base,
    phases,
    keepGoing: values["keep-going"] === true,
    format,
    withTests,
    allowSkip,
  };
}
