/**
 * Stackra file contract:
 * Purpose: `RUNWAY_UP_STAGE_NAMES`, the stages of `runway up <env> --product <key>` (STA-3856) in the order a run takes
 *          them, which is the order a product goes from nothing to live:
 *          1. `runner`: the runner proves it may apply (a proved GitHub job or the build box, G6);
 *          2. `vault`: the product's vault project, environments and folders (G4);
 *          3. `secrets`: generated and platform-shared secret values, created only when missing (G3);
 *          4. `dns`: the records the product needs, planned for the owner, who applies them (DNS is owner-only);
 *          5. `compose`: host services such as ZITADEL on a named host, behind its tunnel (G1);
 *          6. `identity`: the identity provider's org, project, apps and machine users (G2);
 *          7. `data`: Figentra Data databases, roles and Hyperdrive (`runway data`, ADR 0544);
 *          8. `resources`: Cloudflare queues, R2 buckets and KV namespaces (G5);
 *          9. `principals`: service principals and their keys as Worker secrets (`runway principals`);
 *          10. `secrets-sync`: the vault's names into the Workers' Secrets Store (`runway secrets sync`);
 *          11. `deploy`: the API gateway and the private service Workers (`stackra deploy`, STA-3827);
 *          12. `smoke`: the gateway's probes over the API host.
 *          DNS comes before `compose` because a host service is reached through its tunnel hostname, which must
 *          resolve before its health check can pass.
 * Boundary: data only. The stages themselves are `RunwayUpStage` objects; this list fixes their names and order.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-09 ("runway run should handle all e2e"); STA-3856 (the go-live gaps G1 to
 *                     G7).
 */

/** The stage names, in run order. */
export const RUNWAY_UP_STAGE_NAMES = Object.freeze([
  "runner",
  "vault",
  "secrets",
  "dns",
  "compose",
  "identity",
  "data",
  "resources",
  "principals",
  "secrets-sync",
  "deploy",
  "smoke",
] as const);
