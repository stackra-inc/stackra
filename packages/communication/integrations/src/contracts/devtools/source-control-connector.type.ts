/**
 * Stackra file contract:
 * Purpose: `SourceControlConnector`, what a source-control host's Connection implements (GitHub, GitLab, Bitbucket):
 *          list repositories, branches, commits and pull requests; write a commit through the API; open, comment on
 *          and read pull requests; and verify and normalise a webhook call.
 * Boundary: an interface a Connection implements when its Integration declares `ConnectorKind.SourceControl` under
 *           `IntegrationCategory.DeveloperTools`. The host's own permissions apply to the Connection's account (a
 *           GitHub App installation, a token); this contract widens nothing. Writes never force: `commit` with an
 *           expected head is refused when the branch moved. `comment` is idempotent on its key. `parseWebhook`
 *           checks the signature with the Connection's webhook secret first and answers `null` for a call it does
 *           not recognise; it throws on a bad signature, so a forged call is never treated as an unknown one.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolWebhook } from "#contracts/devtools/dev-tool-webhook.type";
import type { PullRequestDraft } from "#contracts/devtools/pull-request-draft.type";
import type { PullRequestPage } from "#contracts/devtools/pull-request-page.type";
import type { PullRequestState } from "#contracts/devtools/pull-request-state.enum";
import type { PullRequest } from "#contracts/devtools/pull-request.type";
import type { SourceBranch } from "#contracts/devtools/source-branch.type";
import type { SourceCommitPage } from "#contracts/devtools/source-commit-page.type";
import type { SourceCommitRequest } from "#contracts/devtools/source-commit-request.type";
import type { SourceCommit } from "#contracts/devtools/source-commit.type";
import type { SourceControlEvent } from "#contracts/devtools/source-control-event.type";
import type { SourceRepositoryPage } from "#contracts/devtools/source-repository-page.type";
import type { SourceRepository } from "#contracts/devtools/source-repository.type";

/**
 * A source-control account.
 *
 * @example
 * const head = await scm.commit("acme/site", {
 *   branch: "stackra/restore-12",
 *   createFrom: "main",
 *   message: "chore: restore point 12",
 *   files: [{ path: "src/app.ts", content: source }],
 * });
 */
export interface SourceControlConnector {
  /** The repositories the account can see, a page at a time. */
  listRepositories: (cursor?: string) => Promise<SourceRepositoryPage>;

  /**
   * The repository named `fullName`.
   *
   * @returns null when it does not exist or the account may not see it.
   */
  getRepository: (fullName: string) => Promise<SourceRepository | null>;

  /**
   * Branch `name` of `repository`.
   *
   * @returns null when the branch does not exist.
   */
  getBranch: (repository: string, name: string) => Promise<SourceBranch | null>;

  /** The history of `ref` (a branch, tag or sha), newest first, a page at a time; `since` keeps the newer ones. */
  listCommits: (
    repository: string,
    query: { readonly ref: string; readonly since?: Date; readonly cursor?: string },
  ) => Promise<SourceCommitPage>;

  /**
   * Writes one commit on a branch through the host's API.
   *
   * @returns the new commit.
   * @throws ProviderRefusedError (status 409) when `expectedHeadSha` is set and the branch has moved.
   */
  commit: (repository: string, request: SourceCommitRequest) => Promise<SourceCommit>;

  /** The pull requests of `repository` in `state` (every state when absent), a page at a time. */
  listPullRequests: (
    repository: string,
    query?: { readonly state?: PullRequestState; readonly cursor?: string },
  ) => Promise<PullRequestPage>;

  /**
   * Pull request `number` of `repository`.
   *
   * @returns null when it does not exist.
   */
  getPullRequest: (repository: string, number: number) => Promise<PullRequest | null>;

  /** Opens a pull request; a repeated `idempotencyKey` returns the first answer and opens nothing. */
  openPullRequest: (
    repository: string,
    draft: PullRequestDraft,
    idempotencyKey: string,
  ) => Promise<PullRequest>;

  /** Adds a comment to pull request `number`; a repeated `idempotencyKey` adds nothing. */
  comment: (
    repository: string,
    number: number,
    body: string,
    idempotencyKey: string,
  ) => Promise<void>;

  /**
   * Verifies and normalises one webhook call.
   *
   * @returns the event, or null for a kind this contract does not cover.
   * @throws InvalidSignatureError when the signature does not match the Connection's webhook secret.
   */
  parseWebhook: (call: DevToolWebhook) => Promise<SourceControlEvent | null>;
}
