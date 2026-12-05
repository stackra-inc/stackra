/**
 * Stackra file contract:
 * Purpose: `GITHUB_CI_PINS`, what the GitHub renderer pins in an app's generated workflow: each third-party action by its
 *          full commit SHA with the release it is (ADR 0019), the mise release the toolchain step installs, the runner
 *          image, and the mise tools the gate's `stackra check` phases start (Squawk at `SQUAWK_PIN`). The same SHAs and mise release as core's
 *          own workflows. An app gets newer pins by upgrading `@stackra/cli` and running `stackra gen`; Renovate must
 *          leave the generated file alone, or its update is a drift `stackra gen --check` refuses.
 * Boundary: data only; `GITHUB_CI_RENDERER` reads it. Changing a pin changes every app's generated workflow at its next
 *           `stackra gen`, so a change here is a release note.
 * Runtime: isomorphic
 * Governing contract: ADR 0019 (actions pinned by commit SHA); ADR 0027 (the toolchain through mise, its own version
 *                     pinned); ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */
import { SQUAWK_PIN } from "#core/constants/squawk-pin.constant";

/** The pins of the generated GitHub workflow. */
export const GITHUB_CI_PINS = {
  /** actions/checkout, pinned by SHA, with the release that SHA is. */
  checkout: {
    uses: "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
    release: "v5.1.0",
  },

  /** jdx/mise-action, pinned by SHA, with the release that SHA is. */
  mise: { uses: "jdx/mise-action@9b200bcecbfd6303e69a4a261b2e09e3757440a7", release: "v5.2.0" },

  /** The mise release the action installs (unpinned, it fetched a cached mise whose asset GitHub answered 504 for). */
  miseVersion: "2026.11.4",

  /** The runner image, pinned so an image upgrade is a reviewed change. */
  runner: "ubuntu-24.04",

  /**
   * The mise tools the gate installs: node and pnpm, gitleaks (`secrets`) and OSV-Scanner (`deps`) at the versions
   * the app's mise.toml pins, and Squawk (`migrations`) at `SQUAWK_PIN`, which the CLI runs through `mise exec`
   * whether or not mise.toml pins it. The JavaScript tools (oxfmt, oxlint, cspell, commitlint, turbo) come from the
   * workspace install.
   */
  tools: ["node", "pnpm", "gitleaks", "aqua:google/osv-scanner", SQUAWK_PIN],
} as const;
