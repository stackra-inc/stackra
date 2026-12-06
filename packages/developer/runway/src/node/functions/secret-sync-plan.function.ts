/**
 * Stackra file contract:
 * Purpose: `secretSyncPlan(environment, runways)`, each member's secret names in a sync of `environment`, with the
 *          sops scope that holds them and the writer that puts them into the member's runtime: a service's go to
 *          Encore (`encore secret set`) only when the environment's services ship to `encore-cloud`, go to the
 *          Workers provider (`cloudflare-workers`: Worker secrets uploaded with each version, ADR 0542) when they ship
 *          to `cloudflare-workers`, and are `self-hosted` (synced once the Compose target lands) on any other
 *          destination; a Worker's are set by the Workers provider at deploy, a mobile app's wait for
 *          STA-2009, and any other app takes none. The root runway's `secrets.gateway` names belong to the generated
 *          API gateway (ADR 0237), which is part of the Encore app, so they are one more Encore entry, `gateway`,
 *          whenever a service member makes an Encore app (`self-hosted` too off the engine's cloud). On Workers
 *          there is no generated gateway (the Worker serves its own routes), so that entry is left out. A secret a
 *          member moves to the Secrets Store is still listed: its value lives in the store, which the owner fills
 *          (agents never write it), and the provider only binds it.
 * Boundary: pure; names only, never a value. The names and the scope are `deployPlan`'s `sync` and `secretScope`
 *           (ADR 0525); a member that declares no secret is left out.
 * Runtime: node
 * Governing contract: ADR 0525; ADR 0284 (Workers members); STA-606; STA-2009 (EAS); ADR 0542 (decision 8: Worker
 *                     secrets or the Secrets Store).
 */
import { deployPlan } from "#node/functions/deploy-plan.function";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { SecretSyncEntry } from "#node/types/secret-sync-entry.type";

/** The plan entry of the generated API gateway's secrets; it belongs to no member (ADR 0237). */
const GATEWAY_SECRETS_MEMBER = "gateway";

/**
 * The writer of the environment's service secrets: the engine's only where its services ship to the engine's cloud,
 * the Workers provider where they ship to Cloudflare Workers, and self-hosted anywhere else.
 */
function serviceWriterOf(environment: string, runways: DeployRunways): SecretSyncEntry["writer"] {
  const destination = runways.root.environments?.[environment]?.destinations?.["services"];
  if (destination === "encore-cloud") return "encore";
  if (destination === "cloudflare-workers") return "cloudflare-workers";
  return "self-hosted";
}

/** The writer of a member's secrets, from its member root and whether the root runway ships it as a mobile app. */
function writerOf(
  folder: string | undefined,
  member: string,
  environment: string,
  runways: DeployRunways,
): SecretSyncEntry["writer"] {
  if (folder === "services") return serviceWriterOf(environment, runways);
  if (folder === "workers") return "cloudflare-workers";
  if (folder === "apps" && runways.root.mobile?.[member] !== undefined) return "eas";
  return "none";
}

/**
 * The secret sync plan of `environment`.
 *
 * @throws Error when the root runway has no environment `environment`.
 * @example
 * secretSyncPlan("staging", readRunways(root)); // [{ member: "api", folder: "services/api", writer: "encore", … }]
 */
export function secretSyncPlan(environment: string, runways: DeployRunways): SecretSyncEntry[] {
  const { sync, secretScope } = deployPlan(environment, runways);
  const entries: SecretSyncEntry[] = runways.members.flatMap(({ member, folder }) => {
    const own = sync.filter((entry) => entry.member === member && entry.kind === "secret");
    if (own.length === 0) return [];
    return [
      {
        member,
        folder: folder === undefined ? member : `${folder}/${member}`,
        names: own.map((entry) => entry.name).toSorted(),
        scope: secretScope,
        writer: writerOf(folder, member, environment, runways),
      },
    ];
  });
  const gateway = runways.root.secrets?.gateway ?? [];
  // Workers serve their own routes: no generated gateway exists there to take these.
  if (
    gateway.length === 0 ||
    !runways.members.some(({ folder }) => folder === "services") ||
    serviceWriterOf(environment, runways) === "cloudflare-workers"
  )
    return entries;
  return [
    ...entries,
    {
      member: GATEWAY_SECRETS_MEMBER,
      folder: "stackra-encore (generated API gateway)",
      names: [...gateway].toSorted(),
      scope: secretScope,
      writer: serviceWriterOf(environment, runways),
    },
  ];
}
