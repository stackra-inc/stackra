/**
 * Stackra file contract:
 * Purpose: `ciPlanOf(root)`, the provider-neutral `CiPlan` of a root runway's `ci` block with its defaults applied
 *          (provider `github`, branch `main`, no allowed skip, no setup step), or `undefined` when the app ejected
 *          (`ci.eject: true`). A root without the block gets the defaults: every app has the generated gate unless it
 *          ejects.
 * Boundary: pure; checks the `ci` block alone against `CI_SECTION_SCHEMA`, so a misspelt key or an unpinned action
 *           throws instead of rendering a workflow the author did not mean. The rest of the root is not validated
 *           here (`parseRunway` does that).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278, answers 1
 *                     and 7).
 */
import { CI_SECTION_SCHEMA } from "#core/constants/ci-section-schema.constant";
import { CiProvider } from "#core/enums/ci-provider.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { issuesOf } from "#core/functions/issues-of.function";
import type { CiPlan } from "#core/types/ci-plan.type";

/**
 * The CI plan of `root`.
 *
 * @param root - the root runway, parsed (its `ci` key is read).
 * @param source - where the document came from, for the error.
 * @throws RunwayInvalidError when the `ci` block does not match its schema.
 * @example
 * ciPlanOf({ version: 3, project: "shop" })?.branch; // "main"
 * ciPlanOf({ ci: { eject: true } }); // undefined
 */
export function ciPlanOf(root: unknown, source = "runway.yaml"): CiPlan | undefined {
  const block =
    typeof root === "object" && root !== null ? (root as { ci?: unknown }).ci : undefined;
  const parsed = CI_SECTION_SCHEMA.safeParse(block ?? {});
  if (!parsed.success)
    throw new RunwayInvalidError(
      source,
      issuesOf(parsed.error).map(({ path, message }) => ({
        path: path === "" ? "ci" : `ci.${path}`,
        message,
      })),
    );
  const ci = parsed.data;
  if (ci.eject === true) return undefined;
  return {
    provider: ci.provider ?? CiProvider.Github,
    branch: ci.branch ?? "main",
    allowSkip: ci.allowSkip ?? [],
    setup: (ci.setup ?? []).map((step) => ({
      name: step.name,
      uses: step.uses,
      idToken: step.idToken === true,
    })),
  };
}
