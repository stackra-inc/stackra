/**
 * Stackra file contract:
 * Purpose: `applyIdentity(plan, options)`, the identity stage of a Runway run (STA-3856, gap G2): bootstraps the
 *          ZITADEL instance `identityApplyPlan` names, idempotently, and writes every value it issues into the vault by
 *          name. A dry run (the default) prints what it would make and calls nothing. An applied run, only in a proved
 *          CI job: finds or creates the organisation and the project and writes the project id under the audience names
 *          (`STACKRA_BEARER_AUDIENCE`); finds each app, creating a missing one (a BFF's client secret written under its
 *          names) or bringing an existing one's URIs in line, and writes its client id under the names the plan gives;
 *          finds or creates the admin machine user, sets its instance roles, and issues a token when it is new, has
 *          none, has one running out (`IDENTITY_BOOTSTRAP_SETTINGS.renewWithinDays`, at most half the token life) or
 *          `rotate` is set; finds or creates the auth-events target (its signing key written), brings its endpoint in
 *          line, and subscribes it to the event types; finds or creates the claims target (STA-4010: a call ZITADEL
 *          makes before it answers userinfo and issues an access token; its signing key, `ZITADEL_CLAIMS_SIGNING_KEY`,
 *          written), points it at the endpoint, and sets the `preuserinfo` and `preaccesstoken` function executions to
 *          it. Each value goes to every vault location of the environments the instance serves that takes its name, so
 *          the consumer products (a billing product) get their copies in the same run. `stackra runway up` (G7) calls
 *          it with `{ apply: true }`.
 * Boundary: names and ids in every line, never a value: a secret goes from the port's answer straight into
 *           `VaultWriter.write` and is dropped. An existing app, token or target keeps its secret unless `rotate` is
 *           set, so a re-run issues nothing; since the IdP answers a secret only when it makes one, a secret issued
 *           whose write failed is refused naming `--rotate` (the IdP then holds a secret the vault does not). Ids
 *           (project, client ids) are written on every applied run, so a lost write mends itself. An applied run
 *           outside a proved CI job is refused before any call (G6 widens the proof to the build box in one place,
 *           `proveGithubJob`). The default ports read the bootstrap token and the vault's machine identity by NAME
 *           from the job's environment.
 * Runtime: node
 * Governing contract: ADR 0206 (ZITADEL); ADR 0173; ADR 0482 (decision 7: issued secrets written blind); ADR 0544
 *                     (decision 7: the vault); ADR 0212 (decision 3); ADR 0206 (amendment of 2026-12-09: the claims
 *                     target); STA-2100 (proved CI jobs); STA-3856; STA-4010.
 */
import { IDENTITY_BOOTSTRAP_SETTINGS } from "#core/constants/identity-bootstrap-settings.constant";
import { IdentityTargetKind } from "#core/enums/identity-target-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { IdentityApplyPlan } from "#core/types/identity-apply-plan.type";
import { InfisicalVaultWriterDriver } from "#node/drivers/infisical-vault-writer.driver";
import { ZitadelIdentityProviderAdminDriver } from "#node/drivers/zitadel-identity-provider-admin.driver";
import { proveGithubJob } from "#node/functions/prove-github-job.function";
import type { ApplyIdentityOptions } from "#node/types/apply-identity-options.type";
import type { IdentityApplyOutcome } from "#node/types/identity-apply-outcome.type";

/** A day, in milliseconds. */
const DAY = 86_400_000;

/** Two lists hold the same strings, in any order. */
function same(left: readonly string[], right: readonly string[]): boolean {
  const held = new Set(left);
  return held.size === new Set(right).size && right.every((item) => held.has(item));
}

/**
 * Bootstraps the plan's instance, or prints what it would do.
 *
 * @param plan - `identityApplyPlan`'s answer for the environment.
 * @param options - see `ApplyIdentityOptions`; every field is optional.
 * @throws RunwayUnresolvedError outside a proved CI job when applying, with a token life out of range, when a port
 *         call fails, or when an issued secret's write fails (naming `--rotate`); names only.
 * @example
 * const plan = identityApplyPlan(readRunway("runway.yaml", "root"), "staging");
 * const { projectId, written } = await applyIdentity(plan, { apply: true, log: console.log });
 */
export async function applyIdentity(
  plan: IdentityApplyPlan,
  options: ApplyIdentityOptions = {},
): Promise<IdentityApplyOutcome> {
  const log = options.log ?? (() => undefined);
  const clientIds: Record<string, string> = {};
  const written: string[] = [];

  log(
    `${plan.environment}: ZITADEL instance ${plan.instance} (${plan.issuer}), serving ${plan.environments.join(", ")}`,
  );
  log(
    `organisation ${plan.org}, project ${plan.project}: its id goes under ${plan.audience.join(", ")}`,
  );
  for (const app of plan.apps)
    log(
      `app ${app.key} (${app.kind}${app.devMode ? ", dev mode" : ""}): ${app.redirectUris.length} callback(s)` +
        (app.secret.length > 0 ? `, client secret under ${app.secret.join(", ")}` : "") +
        (app.clientId.length > 0 ? `, client id under ${app.clientId.join(", ")}` : ""),
    );
  if (plan.admin !== null)
    log(
      `admin ${plan.admin.userName} (${plan.admin.roles.join(", ")}): token under ${plan.admin.secret.join(", ")}`,
    );
  if (plan.events !== null)
    log(
      `target ${plan.events.target} → ${plan.events.endpoint} (${plan.events.types.length} event types): signing key under ${plan.events.secret.join(", ")}`,
    );
  if (plan.claims !== null)
    log(
      `target ${plan.claims.target} → ${plan.claims.endpoint} (a call on ${plan.claims.functions.join(", ")}): signing key under ${plan.claims.secret.join(", ")}`,
    );
  for (const location of plan.vault)
    log(
      `vault ${location.path}: ${location.names === null ? "every name" : location.names.join(", ")}`,
    );
  if (options.apply !== true) return { applied: false, clientIds, written };

  if (options.ci === false)
    throw new RunwayUnresolvedError(
      `runway identity apply runs only in a CI job of the repository (proved by its GitHub OIDC token); run runway identity plan ${plan.environment} here to see the plan`,
    );
  if (options.ci === undefined) await proveGithubJob({ github: options.github });
  const tokenDays =
    options.tokenDays ?? plan.admin?.tokenDays ?? IDENTITY_BOOTSTRAP_SETTINGS.tokenDays;
  if (!Number.isInteger(tokenDays) || tokenDays < 1 || tokenDays > 3650)
    throw new RunwayUnresolvedError(`--token-days must be a whole number from 1 to 3650`);

  const env = options.env ?? process.env;
  const idp =
    options.idp ??
    Object.assign(new ZitadelIdentityProviderAdminDriver(), {
      env,
      issuer: plan.issuer,
      tokenVariable: plan.tokenVariable,
    });
  const vault = options.vault ?? Object.assign(new InfisicalVaultWriterDriver(), { env });
  const now = options.now ?? (() => new Date());
  const rotate = options.rotate === true;

  /**
   * Writes `value` under each of `names` at every location that takes it. `issued` marks a secret the IdP answered
   * this once: a failed write then names the way out.
   */
  const store = async (
    names: readonly string[],
    value: string,
    issued: string | undefined,
  ): Promise<void> => {
    for (const location of plan.vault)
      for (const name of names) {
        if (location.names !== null && !location.names.includes(name)) continue;
        try {
          // oxlint-disable-next-line no-await-in-loop -- reason: one write at a time, so a failure names its location
          await vault.write(location.path, name, value);
        } catch (error) {
          if (issued === undefined) throw error;
          // Only runway's own errors (names only) are quoted; any other text could echo the value.
          const reason = error instanceof RunwayUnresolvedError ? `: ${error.message}` : "";
          throw new RunwayUnresolvedError(
            `issued ${issued} but did not write it into ${location.path} as ${name}${reason}. Fix that, then run runway identity apply ${plan.environment} --rotate`,
          );
        }
        written.push(`${location.path}/${name}`);
        log(`wrote ${name} into ${location.path}`);
      }
  };

  let organizationId = await idp.findOrganization(plan.org);
  if (organizationId === null) {
    organizationId = await idp.createOrganization(plan.org);
    log(`created organisation ${plan.org} (${organizationId})`);
  }
  let projectId = await idp.findProject(organizationId, plan.project);
  if (projectId === null) {
    projectId = await idp.createProject(organizationId, plan.project);
    log(`created project ${plan.project} (${projectId})`);
  }
  log(`app.bearer.audience: ${projectId}`);
  await store(plan.audience, projectId, undefined);

  for (const spec of plan.apps) {
    // oxlint-disable-next-line no-await-in-loop -- reason: one app at a time, in plan order, so a failure stops the rest
    const live = await idp.findApp(organizationId, projectId, spec.key);
    let clientId: string;
    if (live === null) {
      // oxlint-disable-next-line no-await-in-loop -- reason: as above
      const made = await idp.createApp(organizationId, projectId, spec);
      clientId = made.app.clientId;
      log(`created app ${spec.key} (client id ${clientId})`);
      if (made.secret !== undefined)
        // oxlint-disable-next-line no-await-in-loop -- reason: as above
        await store(spec.secret, made.secret, `the client secret of ${spec.key}`);
    } else {
      clientId = live.clientId;
      if (
        !same(live.redirectUris, spec.redirectUris) ||
        !same(live.postLogoutRedirectUris, spec.postLogoutRedirectUris)
      ) {
        // oxlint-disable-next-line no-await-in-loop -- reason: as above
        await idp.updateApp(organizationId, projectId, live.id, spec);
        log(`brought app ${spec.key}'s callbacks in line`);
      } else log(`app ${spec.key} exists (client id ${clientId})`);
      if (rotate && spec.kind === "bff") {
        // oxlint-disable-next-line no-await-in-loop -- reason: as above
        const secret = await idp.rotateAppSecret(organizationId, projectId, live.id);
        // oxlint-disable-next-line no-await-in-loop -- reason: as above
        await store(spec.secret, secret, `a new client secret of ${spec.key}`);
      }
    }
    clientIds[spec.key] = clientId;
    // oxlint-disable-next-line no-await-in-loop -- reason: as above
    await store(spec.clientId, clientId, undefined);
  }

  let adminUserId: string | undefined;
  if (plan.admin !== null) {
    const admin = plan.admin;
    let userId = await idp.findMachineUser(organizationId, admin.userName);
    let fresh = false;
    if (userId === null) {
      userId = await idp.createMachineUser(
        organizationId,
        admin.userName,
        "The identity service's IdP admin (runway identity apply)",
      );
      fresh = true;
      log(`created machine user ${admin.userName} (${userId})`);
    }
    adminUserId = userId;
    await idp.grantInstanceRoles(userId, admin.roles);
    // Renew within the window, at most half the token life, so a short-lived token is not reissued on every run.
    const renewDays = Math.min(
      IDENTITY_BOOTSTRAP_SETTINGS.renewWithinDays,
      Math.floor(tokenDays / 2),
    );
    let issue = fresh || rotate;
    if (!issue) {
      const current = await idp.tokenExpiry(organizationId, userId);
      issue = current === null || current.getTime() <= now().getTime() + renewDays * DAY;
      log(
        current === null
          ? `${admin.userName} has no token: issuing one`
          : issue
            ? `${admin.userName}'s token ends ${current.toISOString().slice(0, 10)}, within ${renewDays} days: issuing a new one`
            : `${admin.userName} keeps its token, valid until ${current.toISOString().slice(0, 10)}; --rotate issues a new one`,
      );
    }
    if (issue) {
      const expiresAt = new Date(now().getTime() + tokenDays * DAY);
      const token = await idp.issueToken(organizationId, userId, expiresAt);
      await store(admin.secret, token.token, `token ${token.id} of ${admin.userName}`);
      log(
        `issued token ${token.id} of ${admin.userName}, valid until ${expiresAt.toISOString().slice(0, 10)}`,
      );
    }
  }

  /**
   * Finds or creates one target and keeps its signing key in the vault: a new target's key is written; an existing
   * one is brought in line (endpoint, timeout, kind) when its endpoint moved or `rotate` asks for a new key, which is
   * then written. Answers the target id. Names only in every line.
   */
  const ensureTarget = async (
    spec: { readonly target: string; readonly endpoint: string; readonly timeoutSeconds: number },
    kind: IdentityTargetKind,
    secret: readonly string[],
  ): Promise<string> => {
    const target = {
      target: spec.target,
      endpoint: spec.endpoint,
      timeoutSeconds: spec.timeoutSeconds,
      kind,
    };
    const live = await idp.findTarget(target.target);
    if (live === null) {
      const made = await idp.createTarget(target);
      log(`created target ${target.target} (${made.id})`);
      await store(secret, made.signingKey, `the signing key of target ${target.target}`);
      return made.id;
    }
    if (live.endpoint !== target.endpoint || rotate) {
      const key = await idp.updateTarget(live.id, target, rotate);
      log(`updated target ${target.target}${rotate ? " with a new signing key" : ""}`);
      if (key !== undefined)
        await store(secret, key, `a new signing key of target ${target.target}`);
    } else log(`target ${target.target} exists (${live.id})`);
    return live.id;
  };

  let targetId: string | undefined;
  if (plan.events !== null) {
    targetId = await ensureTarget(plan.events, IdentityTargetKind.Webhook, plan.events.secret);
    await idp.setEventExecutions(targetId, plan.events.types);
  }

  // The claims target is a call: ZITADEL fails the token when it fails. An existing one (made earlier, perhaps by
  // `@stackra/identity`'s `installClaimsAction`) keeps its key, which the vault may not hold: `--rotate` issues one.
  let claimsTargetId: string | undefined;
  if (plan.claims !== null) {
    claimsTargetId = await ensureTarget(plan.claims, IdentityTargetKind.Call, plan.claims.secret);
    await idp.setFunctionExecutions(claimsTargetId, plan.claims.functions);
  }

  return {
    applied: true,
    organizationId,
    projectId,
    clientIds,
    ...(adminUserId === undefined ? {} : { adminUserId }),
    ...(targetId === undefined ? {} : { targetId }),
    ...(claimsTargetId === undefined ? {} : { claimsTargetId }),
    written,
  };
}
