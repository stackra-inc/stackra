/**
 * Stackra file contract:
 * Purpose: `githubRepositoryOf(root)`, the GitHub repository a root runway deploys through (`providers.github`), for
 *          the commands that call GitHub on its behalf (`runway status`, a deploy's or a promote's workflow
 *          dispatches). A root runway without `providers` (the starter's minimal profile ships none) is refused with
 *          one line that says what to add, instead of a TypeError on `providers.github`.
 * Boundary: pure; reads the parsed root runway only.
 * Runtime: node
 * Governing contract: ADR 0352; ADR 0468 (the repository behind the approvals); STA-3462 (R8).
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { DeployRunways } from "#node/types/deploy-runways.type";

/** The repository block a root runway names, with the GitHub environments it declares. */
type GithubRepository = NonNullable<NonNullable<DeployRunways["root"]["providers"]>["github"]>;

/**
 * The root runway's `providers.github`, or a refusal naming the missing block.
 *
 * @param root - the parsed root `runway.yaml`.
 * @throws RunwayUnresolvedError when the root runway names no `providers.github` repository.
 * @example
 * githubRepositoryOf({ providers: { github: { org: "acme", repo: "platform" } } }).repo; // "platform"
 */
export function githubRepositoryOf(root: DeployRunways["root"]): GithubRepository {
  const github = root.providers?.github;
  // Every `gh api` path and `--repo` argument is `<org>/<repo>`, so without the block nothing can be asked.
  if (github === undefined)
    throw new RunwayUnresolvedError(
      "runway.yaml names no providers.github repository: add `providers: { github: { org, repo } }` to the root runway.yaml",
    );
  return github;
}
