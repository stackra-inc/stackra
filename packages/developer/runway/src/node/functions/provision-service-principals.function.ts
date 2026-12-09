/**
 * Stackra file contract:
 * Purpose: `provisionServicePrincipals(input)`, the work of `runway principals <env>` (STA-3586) over a
 *          `ServicePrincipalPlan`: a dry run (the default) prints each principal's service account, its caller's Worker
 *          and key secret, and the principals each member accepts, and calls nothing. An applied run, only in a GitHub
 *          Actions job its OIDC token proves or on a runner the root runway accepts for the plan's environment
 *          (`proveRunner`, ADR 0523 amendment of 2026-12-09), finds each principal's service account through the `ServiceAccounts`
 *          port; for a principal a member of this repository calls with, creates a missing account and, when it was
 *          just created, `rotate` is set, or its longest-lived key is missing or expires within the renewal window
 *          (`SERVICE_PRINCIPAL_SETTINGS.renewWithinDays`, at most half of `keyDays`), issues a key valid for `keyDays`
 *          and writes its file blind into the caller's Worker secret through the `VaultWriter` port; then answers
 *          every account's subject and the `identity.service_principals` rows of each receiving member
 *          (`servicePrincipalRowsOf`).
 * Boundary: names, ids and subjects only in every line; a key file goes from the port's answer straight to
 *           `VaultWriter.write` and is dropped. An existing account with a key that outlives the renewal window keeps
 *           it unless `rotate` is set, so a re-run changes nothing; a run that stopped between creating an account
 *           and issuing its key, or a key that is running out, is mended by the next run. A key issued whose write
 *           failed is refused naming `--rotate`, since the account then holds a key the Worker does not. An issued
 *           key never revokes the older ones: they stay valid until they expire. A principal owned by another
 *           repository is only looked up; one whose account does not
 *           exist yet fails the rows naming it (`RunwayUnresolvedError`). An applied run outside a proved CI job is
 *           refused before any call.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); ADR 0482 (decision 7: generated keys written blind); ADR 0542 (decision
 *                     8); ADR 0173; STA-2100 (proved CI jobs); STA-3586; ADR 0523 (amendment of 2026-12-09: proved
 *                     runners, STA-3856).
 */
import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { servicePrincipalRowsOf } from "#core/functions/service-principal-rows-of.function";
import type { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { RootRunway } from "#core/types/root-runway.type";
import type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";
import { proveRunner } from "#node/functions/prove-runner.function";
import type { ServicePrincipalsOutcome } from "#node/types/service-principals-outcome.type";

/** A day, in milliseconds. */
const DAY = 86_400_000;

/**
 * Provisions the plan's service principals, or prints what it would do.
 *
 * @param input.plan - `servicePrincipalPlan`'s answer for the environment.
 * @param input.github - the root runway's `providers.github`, which the CI proof checks the job against.
 * @param input.providers - the root runway's whole `providers` block, so `providers.runners` can prove a runner too;
 *                          when given, its `github` wins over `input.github`.
 * @param input.accounts - the identity provider's service accounts.
 * @param input.secrets - where a key file goes: the Worker's secrets (`WranglerWorkerSecretsDriver`).
 * @param input.apply - false prints the plan and calls nothing.
 * @param input.rotate - issue and write a new key for every caller, not only for a new account or a key running out.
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
  readonly providers?: Parameters<typeof proveRunner>[0]["providers"];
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
      `runway principals --apply runs only in a CI job of the repository (proved by its GitHub OIDC token) or on a runner runway.yaml accepts (providers.runners); run it without --apply here to see the plan`,
    );
  // A GitHub job of the repository, or a runner accepted for this plan's environment (the build box for staging).
  if (input.ci === undefined)
    await proveRunner({
      providers: input.providers ?? { github: input.github },
      touches: plan.environment,
    });
  if (!Number.isInteger(input.keyDays) || input.keyDays < 1 || input.keyDays > 3650)
    throw new RunwayUnresolvedError(`--key-days must be a whole number from 1 to 3650`);

  const now = input.now ?? (() => new Date());
  // A key is renewed when it expires within this window; half the key life at most, so a short-lived key is not
  // reissued on every run.
  const renewDays = Math.min(
    SERVICE_PRINCIPAL_SETTINGS.renewWithinDays,
    Math.floor(input.keyDays / 2),
  );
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
      // oxlint-disable-next-line no-await-in-loop -- reason: as above
      const current = await input.accounts.keyExpiry(subject);
      if (current !== null && current.getTime() > now().getTime() + renewDays * DAY) {
        log(
          `${principal.account} exists (${subject}): ${caller.worker} keeps its key, valid until ${current.toISOString().slice(0, 10)}; --rotate issues a new one`,
        );
        continue;
      }
      log(
        current === null
          ? `${principal.account} exists (${subject}) with no key: issuing one`
          : `${principal.account} exists (${subject}): its key ends ${current.toISOString().slice(0, 10)}, within ${renewDays} days: issuing a new one`,
      );
    }
    const expiresAt = new Date(now().getTime() + input.keyDays * DAY);
    // oxlint-disable-next-line no-await-in-loop -- reason: as above
    const key = await input.accounts.issueKey(subject, expiresAt);
    try {
      // oxlint-disable-next-line no-await-in-loop -- reason: as above
      await input.secrets.write(caller.worker, caller.secret, key.file);
    } catch (error) {
      // The account now holds a key the Worker does not, so a plain re-run would keep it: name the way out. Only
      // runway's own errors (names only, as the Workers driver throws) are quoted; any other text could echo input.
      const reason = error instanceof RunwayUnresolvedError ? `: ${error.message}` : "";
      throw new RunwayUnresolvedError(
        `issued key ${key.id} of ${principal.account} but did not write it into ${caller.worker} as ${caller.secret}${reason}. Fix that, then run runway principals ${plan.environment} --apply --rotate`,
      );
    }
    log(
      `wrote key ${key.id} of ${principal.account} into ${caller.worker} as ${caller.secret}, valid until ${expiresAt.toISOString().slice(0, 10)}`,
    );
  }
  return { subjects, rows: servicePrincipalRowsOf(plan, subjects) };
}
