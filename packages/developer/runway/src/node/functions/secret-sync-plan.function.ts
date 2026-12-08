/**
 * Stackra file contract:
 * Purpose: `secretSyncPlan(environment, runways)`, each member's secret names in a sync of `environment`, with the
 *          sops scope that holds them and the writer that puts them into the member's runtime: a service's go to
 *          Encore (`encore secret set`) only when the service ships to `encore-cloud`, go to the Workers provider
 *          (`cloudflare-workers`: Worker secrets uploaded with each version, ADR 0542) when it ships to
 *          `cloudflare-workers`, and are `self-hosted` (synced once the Compose target lands) on any other
 *          destination. Where a service ships is its own `environments.<env>.destinations.services` when it writes
 *          one (ADR 0542 decision 2: some services of a repository on Workers), else the root's. A Worker's are set
 *          by the Workers provider at deploy, a mobile app's wait for STA-2009, and any other app takes none. The root
 *          runway's `secrets.gateway` names belong to the generated API gateway (ADR 0237), which is part of the
 *          Encore app, so they are one more entry, `gateway`, whenever a service member off Workers makes an Encore
 *          app, with the writer of the services in that app (`self-hosted` too off the engine's cloud). On Workers
 *          there is no generated gateway (the Worker serves its own routes), so when every service is there that
 *          entry is left out. A secret a
 *          member moves to the Secrets Store is still listed: its value lives in the store, which the owner fills
 *          (agents never write it), and the provider only binds it.
 * Boundary: pure; names only, never a value. The names and the scope are `deployPlan`'s `sync` and `secretScope`
 *           (ADR 0525); a member that declares no secret is left out.
 * Runtime: node
 * Governing contract: ADR 0525; ADR 0284 (Workers members); STA-606; STA-2009 (EAS); ADR 0542 (decision 2: the
 *                     destination per service and environment; decision 8: Worker secrets or the Secrets Store);
 *                     STA-3559.
 */
import { deployPlan } from "#node/functions/deploy-plan.function";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { SecretSyncEntry } from "#node/types/secret-sync-entry.type";

/** The plan entry of the generated API gateway's secrets; it belongs to no member (ADR 0237). */
const GATEWAY_SECRETS_MEMBER = "gateway";

/** A member runway as `DeployRunways` holds it. */
type MemberRunway = DeployRunways["members"][number]["runway"];

/**
 * The writer of a service's secrets in `environment`: the engine's only where it ships to the engine's cloud, the
 * Workers provider where it ships to Cloudflare Workers, and self-hosted anywhere else. It ships where its own runway
 * says in that environment (ADR 0542 decision 2), else where the root sends the environment's services; with no
 * member runway, the root's alone decides.
 */
function serviceWriterOf(
  environment: string,
  runways: DeployRunways,
  own?: MemberRunway,
): SecretSyncEntry["writer"] {
  const destination =
    own?.environments?.[environment]?.destinations?.services ??
    runways.root.environments?.[environment]?.destinations?.["services"];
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
  own: MemberRunway,
): SecretSyncEntry["writer"] {
  if (folder === "services") return serviceWriterOf(environment, runways, own);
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
  const entries: SecretSyncEntry[] = runways.members.flatMap(({ member, folder, runway }) => {
    const own = sync.filter((entry) => entry.member === member && entry.kind === "secret");
    if (own.length === 0) return [];
    return [
      {
        member,
        folder: folder === undefined ? member : `${folder}/${member}`,
        names: own.map((entry) => entry.name).toSorted(),
        scope: secretScope,
        writer: writerOf(folder, member, environment, runways, runway),
      },
    ];
  });
  const gateway = runways.root.secrets?.gateway ?? [];
  // Workers serve their own routes: no generated gateway exists there to take these. The gateway is part of the
  // Encore app the services off Workers make, so it takes their writer (each its own, or the root's).
  const engineWriter = runways.members
    .filter(({ folder }) => folder === "services")
    .map(({ runway }) => serviceWriterOf(environment, runways, runway))
    .find((writer) => writer !== "cloudflare-workers");
  if (gateway.length === 0 || engineWriter === undefined) return entries;
  return [
    ...entries,
    {
      member: GATEWAY_SECRETS_MEMBER,
      folder: "stackra-encore (generated API gateway)",
      names: [...gateway].toSorted(),
      scope: secretScope,
      writer: engineWriter,
    },
  ];
}
