/**
 * Stackra file contract:
 * Purpose: `principalsUpStage(deps)`, the `principals` stage of `runway up` (STA-3856): the environment's service
 *          principals through the body of `runway principals --apply` (`provisionServicePrincipals`, STA-3586):
 *          - plan: each principal's account and the Worker and secret its key goes into (`servicePrincipalPlan`);
 *          - apply: creates each missing account a member of this repository calls with and writes a new account's key
 *            as that member's Worker secret, then prints each receiving member's `identity.service_principals` rows;
 *            the step itself refuses outside a proved runner (G6 widens the proof to the build box);
 *          - verify: nothing more to read; the step checks each write.
 * Boundary: names, ids and subjects only; a key file is never printed. The ZITADEL driver reads the provisioner token
 *           by name from the job's environment (the identity stage, G2, puts it in the vault).
 * Runtime: node
 * Governing contract: STA-3856; ADR 0209 (decision 3); STA-3586.
 */
import { join } from "node:path";

import { stringify } from "yaml";

import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { parseRunway } from "#core/functions/parse-runway.function";
import { servicePrincipalPlan } from "#core/functions/service-principal-plan.function";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import type { ServiceRunway } from "#core/types/service-runway.type";
import { WranglerWorkerSecretsDriver } from "#node/drivers/wrangler-worker-secrets.driver";
import { provisionServicePrincipals } from "#node/functions/provision-service-principals.function";
import { readRunways } from "#node/functions/read-runways.function";
import type { RunwayUpStageDeps } from "#node/types/runway-up-stage-deps.type";

/** The plan of the context's environment, from the repository's service members. */
function planOf({ repository, runway, environment }: RunwayUpContext) {
  const services: Record<string, ServiceRunway> = {};
  for (const { member, folder, runway: document } of readRunways(repository).members)
    if (folder === "services")
      services[member] = parseRunway("service", document, join("services", member, "runway.yaml"));
  return servicePrincipalPlan(runway, services, environment);
}

/**
 * The principals stage.
 *
 * @example
 * await principalsUpStage(deps).plan(context); // ["pay.payments: account svc.pay.payments.staging, key in Worker …"]
 */
export function principalsUpStage(
  deps: Pick<RunwayUpStageDeps, "accounts" | "secrets" | "ci" | "provision">,
): RunwayUpStage {
  const provision = deps.provision ?? provisionServicePrincipals;
  return {
    name: "principals",
    title: "service principals and their keys",
    available: true,
    plan: async (context) =>
      planOf(context).principals.map((principal) =>
        principal.caller === undefined
          ? `${principal.key}: account ${principal.account}, accepted only`
          : `${principal.key}: account ${principal.account}, key in Worker ${principal.caller.worker} as ${principal.caller.secret}`,
      ),
    async apply(context) {
      const plan = planOf(context);
      if (plan.principals.length === 0)
        return { status: "skipped", detail: "no service_principal resource in runway.yaml" };
      if (deps.secrets instanceof WranglerWorkerSecretsDriver)
        deps.secrets.cwd = context.repository;
      const { rows } = await provision({
        plan,
        github: context.runway.providers?.github,
        accounts: deps.accounts,
        secrets: deps.secrets,
        apply: true,
        rotate: false,
        keyDays: SERVICE_PRINCIPAL_SETTINGS.keyLifetimeDays,
        log: (line) => context.log(`  ${line}`),
        ci: deps.ci,
      });
      // Each receiver's rows, as `runway principals` prints them, for its `runway.yaml`.
      for (const [member, list] of Object.entries(rows)) {
        context.log(`  ${member}: environments.${context.environment}.config:`);
        const yaml = stringify({ [SERVICE_PRINCIPAL_SETTINGS.rowsConfig]: { principals: list } });
        for (const line of yaml.trimEnd().split("\n")) context.log(`    ${line}`);
      }
      return {
        status: "done",
        detail: `${plan.principals.length} principal(s), ${Object.keys(rows).length} receiving member(s)`,
        names: plan.principals.map(({ account }) => account),
      };
    },
    verify: async () => ({ status: "done", detail: "" }),
  };
}
