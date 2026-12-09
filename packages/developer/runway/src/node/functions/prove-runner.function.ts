/**
 * Stackra file contract:
 * Purpose: `proveRunner({ providers, environment?, touches? })`, the one proof Runway's guarded commands ask for before
 *          they read secret values, write service principal keys or ship behind an approval: either this process runs
 *          in a GitHub Actions job of the repository (`proveGithubJob`, its signed OIDC token; unchanged), or it runs
 *          on a runner the root runway accepts under `providers.runners` (ADR 0523 amendment of 2026-12-09,
 *          STA-3856, G6): `STACKRA_RUNNER` names the runner, its vault (pinned https origin) accepts the machine
 *          identity's credential from the root-owned file on that machine, the identity the vault vouches for is the
 *          runner's pinned `identityId`, and every environment the run approves (`environment`) or touches
 *          (`touches`) is one the runner is accepted for.
 * Boundary: `STACKRA_RUNNER` is a claim, never a proof: it only selects which runner to prove, and a runner that does
 *           not prove itself is refused before anything is read. With no claim the GitHub proof runs exactly as
 *           before (its refusal gains one line naming the runner route). An environment a runner is not listed for
 *           (production, until the owner lists it) is refused on that runner, so its approval keeps going through
 *           GitHub. No token, credential or value reaches a message or the answer.
 * Runtime: node
 * Governing contract: ADR 0523 (no self-asserted trust; amendment of 2026-12-09); ADR 0468; ADR 0173; STA-2100;
 *                     STA-3856.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { runnersOf } from "#core/functions/runners-of.function";
import type { RunnerIdentities } from "#core/ports/runner-identities.port";
import type { RootRunway } from "#core/types/root-runway.type";
import { RUNWAY_RUNNER_PROOF } from "#node/constants/runway-runner-proof.constant";
import { InfisicalRunnerIdentitiesDriver } from "#node/drivers/infisical-runner-identities.driver";
import { proveGithubJob } from "#node/functions/prove-github-job.function";
import type { RunnerProof } from "#node/types/runner-proof.type";

/**
 * The part of a root runway's `providers` the proof reads: `github` for a job, the open `runners` block for a runner.
 * Loose on purpose, so the whole parsed block (`RootRunway["providers"]`) and the narrower one `readRunways` types
 * (`DeployRunways`) both pass without a cast.
 */
type ProofProviders = {
  readonly github?: NonNullable<RootRunway["providers"]>["github"] | undefined;
  readonly [provider: string]: unknown;
};

/** The amendment a refusal points at. */
const RULE = "ADR 0523, amendment of 2026-12-09";

/**
 * Proves the machine this command runs on.
 *
 * @param input.providers - the root runway's `providers`: `github` for a job's proof, `runners` for a runner's.
 * @param input.environment - the runway environment whose approval the run must sit behind (a deploy, a promote).
 * @param input.touches - the runway environment whose values or resources the run reads or writes (a secret sync,
 *                        `runway principals --apply`); a GitHub job is not narrowed by it, a runner is.
 * @param input.env - the process environment (`process.env` by default): the runner claim and GitHub's token pair.
 * @param input.identities - the vault check of a runner; the Infisical Universal Auth driver by default.
 * @param input.fetch - the GitHub proof's JSON fetch; a test's fake.
 * @param input.now - the GitHub proof's clock, in seconds; a test's.
 * @throws RunwayUnresolvedError when neither proof holds; the message says what is missing, never a secret.
 * @example
 * await proveRunner({ providers: root.providers, touches: "staging" }); // a GitHub job, or STACKRA_RUNNER=build-box
 */
export async function proveRunner(input: {
  readonly providers: ProofProviders | undefined;
  readonly environment?: string | undefined;
  readonly touches?: string | undefined;
  readonly env?: Readonly<Record<string, string | undefined>> | undefined;
  readonly identities?: RunnerIdentities | undefined;
  readonly fetch?: Parameters<typeof proveGithubJob>[0]["fetch"];
  readonly now?: number | undefined;
}): Promise<RunnerProof> {
  const env = input.env ?? process.env;
  const claim = env[RUNWAY_RUNNER_PROOF.variable] ?? "";

  // No runner claimed: the GitHub job proof, unchanged, with one more line saying where else this may run.
  if (claim === "") {
    try {
      const claims = await proveGithubJob({
        github: input.providers?.github,
        environment: input.environment,
        env,
        fetch: input.fetch,
        now: input.now,
      });
      return { via: "github-oidc", runner: "github-actions", ...claims };
    } catch (error) {
      if (!(error instanceof RunwayUnresolvedError)) throw error;
      throw new RunwayUnresolvedError(
        `${error.message}; or on a runner runway.yaml accepts under providers.runners, named by ${RUNWAY_RUNNER_PROOF.variable} (${RULE})`,
      );
    }
  }

  // A runner claimed: it must be listed, accepted for every environment the run approves or touches, and vouched
  // for by its vault as its pinned identity. Parsing first refuses a malformed block before any call.
  const runners = runnersOf(input.providers);
  const runner = runners.find((candidate) => candidate.key === claim);
  if (runner === undefined)
    throw new RunwayUnresolvedError(
      `${RUNWAY_RUNNER_PROOF.variable}=${claim} names no runner runway.yaml accepts (providers.runners lists ${runners.map((known) => known.key).join(", ") || "none"}) (${RULE})`,
    );
  const wanted = [input.environment, input.touches].filter(
    (name): name is string => name !== undefined && name !== "",
  );
  const outside = [...new Set(wanted)].filter((name) => !runner.environments.includes(name));
  if (outside.length > 0)
    throw new RunwayUnresolvedError(
      `runner ${runner.key} is accepted for ${runner.environments.join(", ")}, not ${outside.join(", ")}: run this in the GitHub job behind that environment's approval (${RULE})`,
    );
  const identities = input.identities ?? new InfisicalRunnerIdentitiesDriver();
  const { identityId } = await identities.vouch(runner);
  if (identityId !== runner.identityId)
    throw new RunwayUnresolvedError(
      `runner ${runner.key}: the vault vouched for identity ${identityId}, not ${runner.identityName ?? runner.identityId} (${runner.identityId}) as runway.yaml pins (${RULE})`,
    );
  return {
    via: "vault-identity",
    runner: runner.key,
    identityId,
    environments: runner.environments,
  };
}
