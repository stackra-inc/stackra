/**
 * Stackra file contract:
 * Purpose: `provisionServicePrincipals(input)`, the work of `runway principals <env>` (STA-3586) over a
 *          `ServicePrincipalPlan`: a dry run (the default) prints each principal's service account, its caller's Worker
 *          and key secret, and the principals each member accepts, and calls nothing. An applied run, only in a GitHub
 *          Actions job its OIDC token proves, finds each principal's service account through the `ServiceAccounts`
 *          port; for a principal a member of this repository calls with, creates a missing account and, when it was
 *          just created or `rotate` is set, issues a key valid for `keyDays` and writes its file blind into the
 *          caller's Worker secret through the `VaultWriter` port; then answers every account's subject and the
 *          `identity.service_principals` rows of each receiving member (`servicePrincipalRowsOf`).
 * Boundary: names, ids and subjects only in every line; a key file goes from the port's answer straight to
 *           `VaultWriter.write` and is dropped. An existing account keeps its key unless `rotate` is set, so a re-run
 *           changes nothing. A principal owned by another repository is only looked up; one whose account does not
 *           exist yet fails the rows naming it (`RunwayUnresolvedError`). An applied run outside a proved CI job is
 *           refused before any call.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); ADR 0482 (decision 7: generated keys written blind); ADR 0542 (decision
 *                     8); ADR 0173; STA-2100 (proved CI jobs); STA-3586.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { servicePrincipalRowsOf } from "#core/functions/service-principal-rows-of.function";
import type { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { RootRunway } from "#core/types/root-runway.type";
import type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";
import { proveGithubJob } from "#node/functions/prove-github-job.function";
import type { ServicePrincipalsOutcome } from "#node/types/service-principals-outcome.type";

/** A day, in milliseconds. */
const DAY = 86_400_000;

/**
 * Provisions the plan's service principals, or prints what it would do.
 *
 * @param input.plan - `servicePrincipalPlan`'s answer for the environment.
 * @param input.github - the root runway's `providers.github`, which the CI proof checks the job against.
 * @param input.accounts - the identity provider's service accounts.
 * @param input.secrets - where a key file goes: the Worker's secrets (`WranglerWorkerSecretsDriver`).
 * @param input.apply - false prints the plan and calls nothing.
 * @param input.rotate - issue and write a new key for every caller, not only for a new account.
 * @param input.keyDays - how long an issued key lives, in days.
 * @param input.log - receives each line, names only.
 * @param input.ci - a test's answer to "is this a proved CI job"; by default the GitHub OIDC token answers it.
 * @param input.now - the clock a key's expiry is counted from; a test replaces it.
 * @throws RunwayUnresolvedError outside a proved CI job when applying, when a port call fails, or when a member
 *         accepts a principal whose account does not exist; names only.
 * @example
 * const { rows } = await provisionServicePrincipals({ plan, github, accounts, secrets, apply: true, rotate: false,
 *   keyDays: 365, log: console.log });
 */
export async function provisionServicePrincipals(input: {
  readonly plan: ServicePrincipalPlan;
  readonly github: NonNullable<RootRunway["providers"]>["github"] | undefined;
  readonly accounts: ServiceAccounts;
  readonly secrets: VaultWriter;
  readonly apply: boolean;
  readonly rotate: boolean;
  readonly keyDays: number;
  readonly log: (line: string) => void;
  readonly ci?: boolean | undefined;
  readonly now?: (() => Date) | undefined;
}): Promise<ServicePrincipalsOutcome> {
  const { plan, log } = input;
  if (plan.principals.length === 0) log(`no service_principal resource in runway.yaml`);
  for (const principal of plan.principals)
    log(
      principal.caller === undefined
        ? `${principal.key} (${principal.id}): account ${principal.account}, owned by another repository, accepted only`
        : `${principal.key} (${principal.id}): account ${principal.account}, key in Worker ${principal.caller.worker} as ${principal.caller.secret}`,
    );
  for (const [member, accepted] of Object.entries(plan.receivers))
    log(`${member} accepts ${accepted.join(", ")}`);
  if (!input.apply) return { subjects: new Map(), rows: {} };

  if (input.ci === false)
    throw new RunwayUnresolvedError(
      `runway principals --apply runs only in a CI job of the repository (proved by its GitHub OIDC token); run it without --apply here to see the plan`,
    );
  if (input.ci === undefined) await proveGithubJob({ github: input.github });
  if (!Number.isInteger(input.keyDays) || input.keyDays < 1 || input.keyDays > 3650)
    throw new RunwayUnresolvedError(`--key-days must be a whole number from 1 to 3650`);

  const now = input.now ?? (() => new Date());
  const subjects = new Map<string, string>();
  for (const principal of plan.principals) {
    // oxlint-disable-next-line no-await-in-loop -- reason: one account at a time, in plan order, so a failure stops the rest
    let subject = await input.accounts.find(principal.account);
    const caller = principal.caller;
    if (caller === undefined) {
      if (subject === null) log(`${principal.account} does not exist yet: its owner provisions it`);
      else subjects.set(principal.resource, subject);
      continue;
    }
    let fresh = false;
    if (subject === null) {
      // oxlint-disable-next-line no-await-in-loop -- reason: as above
      subject = await input.accounts.create(principal.account, principal.key);
      fresh = true;
      log(`created ${principal.account} (${subject})`);
    }
    subjects.set(principal.resource, subject);
    if (!fresh && !input.rotate) {
      log(
        `${principal.account} exists (${subject}): ${caller.worker} keeps its key; --rotate issues a new one`,
      );
      continue;
    }
    const expiresAt = new Date(now().getTime() + input.keyDays * DAY);
    // oxlint-disable-next-line no-await-in-loop -- reason: as above
    const key = await input.accounts.issueKey(subject, expiresAt);
    // oxlint-disable-next-line no-await-in-loop -- reason: as above
    await input.secrets.write(caller.worker, caller.secret, key.file);
    log(
      `wrote key ${key.id} of ${principal.account} into ${caller.worker} as ${caller.secret}, valid until ${expiresAt.toISOString().slice(0, 10)}`,
    );
  }
  return { subjects, rows: servicePrincipalRowsOf(plan, subjects) };
}
