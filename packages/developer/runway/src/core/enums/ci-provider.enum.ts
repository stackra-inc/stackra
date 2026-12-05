/**
 * Stackra file contract:
 * Purpose: `CiProvider`, the CI services Runway renders an app's workflows for (`ci.provider` in the root runway). Each
 *          code has one `CiRenderer` in `CI_RENDERERS`. GitHub Actions is the only one today; GitLab CI or a
 *          self-hosted service joins as a new case and a new renderer, with no change to the
 *          plan (`CiPlan`) or to `stackra check`, because every workflow only calls the CLI.
 * Boundary: an `Enum.of` value plus the type of the same name. A provider is listed only once its renderer exists, so an
 *           editor never offers one Runway cannot render.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05: Runway renders an app's CI); the CI/CD ownership design of
 *                     2026-12-04 (STA-3278, answer 10: a renderer interface now, GitHub first).
 */
import { Enum } from "@stackra/contracts";

/** One case per CI service Runway renders for. */
export const CiProvider = Enum.of({
  /** GitHub Actions: `.github/workflows/*.yml`. The default when a root names no `ci.provider`. */
  Github: "github",
});

/** One of the codes above. */
export type CiProvider = Enum.Value<typeof CiProvider>;
