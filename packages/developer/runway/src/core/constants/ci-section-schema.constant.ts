/**
 * Stackra file contract:
 * Purpose: `CI_SECTION_SCHEMA`, the root runway's `ci` block: how Runway renders the app's CI workflow (the Quality Gate)
 *          that `stackra gen` writes and `stackra gen --check` and `stackra validate` hold to the runway. Every key is
 *          optional, so a root without the block gets the generated gate with its defaults (`ciPlanOf`):
 *          - `eject: true` stops the generation: the workflow file becomes the app's own, never written or checked
 *            again (the escape for an app that customises its CI; it keeps `stackra check` as its entry);
 *          - `provider` picks the renderer (`CiProvider`, default `github`);
 *          - `branch` is the default branch the gate guards (default `main`);
 *          - `allowSkip` names the `stackra check` phases CI may skip when their tool is missing (`--allow-skip`;
 *            by default CI fails closed on every phase);
 *          - `setup` adds steps that run after the toolchain and before the install, such as a registry login: each a
 *            local action (`./.github/actions/<name>`) or a third-party action pinned by its full commit SHA, with
 *            `idToken: true` when it needs the job's OIDC token (the gate job then gets `id-token: write`).
 * Boundary: internal; validation only, with no defaults (`ciPlanOf` applies them). Closed objects, so a misspelt key
 *           fails `parseRunway`. A step's `name` is plain words (no colon or quote), so the renderer can write it as a
 *           YAML scalar unquoted and no runway text can inject YAML or a shell line.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05: Runway renders an app's CI); ADR 0019 (actions pinned by SHA,
 *                     least privilege); the CI/CD ownership design of 2026-12-04 (STA-3278, answers 1, 3, 5, 7 and 10).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { CiProvider } from "#core/enums/ci-provider.enum";

/** A step `uses`: a local action of the repository, or `<owner>/<repo>[/<path>]@<40-character commit SHA>`. */
const ACTION_REF =
  /^(?:\.\/[A-Za-z0-9._/-]+|[A-Za-z0-9-]+\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._/-]+)?@[0-9a-f]{40})$/;

/** One setup step of the gate job. */
const SETUP_STEP_SCHEMA = z.strictObject({
  name: z
    .string()
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9 ()._/-]{0,79}$/,
      "Expected a short step name of letters, digits, spaces and ( ) . _ / -",
    ),
  uses: z
    .string()
    .regex(ACTION_REF, "Expected ./<local action> or <owner>/<repo>@<full commit SHA>"),
  idToken: z.boolean().optional(),
});

/** The `ci` block. */
export const CI_SECTION_SCHEMA = z.strictObject({
  eject: z.boolean().optional(),
  provider: z.enum(Enum.values(CiProvider) as [CiProvider, ...CiProvider[]]).optional(),
  branch: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Expected a branch name")
    .optional(),
  allowSkip: z
    .array(z.string().regex(/^[a-z][a-z-]*$/, "Expected a `stackra check` phase name"))
    .refine((phases) => new Set(phases).size === phases.length, "List each phase once")
    .optional(),
  setup: z.array(SETUP_STEP_SCHEMA).optional(),
});
