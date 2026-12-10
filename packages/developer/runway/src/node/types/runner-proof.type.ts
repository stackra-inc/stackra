/**
 * Stackra file contract:
 * Purpose: `RunnerProof`, what `proveRunner` proved about the machine a Runway command runs on: a GitHub Actions job
 *          of the repository (its OIDC token's verified claims), or a runner the root runway accepts under
 *          `providers.runners` (the identity its vault vouched for).
 * Boundary: type only; claims and ids, never a token or a credential.
 * Runtime: node
 * Governing contract: ADR 0523 (and its amendment of 2026-12-09); STA-2100; STA-3856.
 */

/** A proved GitHub Actions job or a proved runner. */
export type RunnerProof =
  | {
      /** Proved by GitHub's signed OIDC token (`proveGithubJob`). */
      readonly via: "github-oidc";
      /** Always `github-actions`, so a log line can name the runner either way. */
      readonly runner: "github-actions";
      /** `<org>/<repo>`, as the root runway names it. */
      readonly repository: string;
      /** The GitHub environment the job runs in, when it runs in one. */
      readonly environment?: string | undefined;
      /** The ref the job runs on. */
      readonly ref?: string | undefined;
      /** The commit the job runs on. */
      readonly sha?: string | undefined;
    }
  | {
      /** Proved by the runner's vault vouching for its machine identity (`RunnerIdentities`). */
      readonly via: "vault-identity";
      /** The runner's key under `providers.runners` (`build-box`). */
      readonly runner: string;
      /** The machine identity the vault vouched for, equal to the runner's pinned `identityId`. */
      readonly identityId: string;
      /** The environments the product accepts this runner for. */
      readonly environments: readonly string[];
    };
