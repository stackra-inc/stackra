/**
 * Stackra file contract:
 * Purpose: `runwayUpStages(deps)`, the twelve stages of `runway up` (STA-3856) in `RUNWAY_UP_STAGE_NAMES` order:
 *          - wired now, over the bodies of the commands on main: `dns` (`dnsUpStage`), `data` (`deployData`),
 *            `principals` (`provisionServicePrincipals`), `secrets-sync` (`syncSecrets`) and `smoke` (the gateway's
 *            probes);
 *          - placeholders that answer "not available in this version" until their lane lands (`unavailableStage`):
 *            `runner` (G6, the build box as a proved runner), `vault` (G4, `runway vault ensure`), `secrets` (G3,
 *            `runway secrets ensure`), `compose` (G1, the compose destination), `identity` (G2, `runway identity
 *            apply`) and `resources` (G5, `runway resources apply`);
 *          - `deploy`: the gateway and the private service Workers ship through `stackra deploy`, which lives in the
 *            CLI (it needs gen), so `stackra runway up` puts it in through `overrides.deploy`; the deprecated `runway`
 *            binary alone answers that the deploy needs `stackra runway up`.
 *          `overrides` replaces any stage by name: a G-lane wires its stage here when it lands, and a test passes fakes.
 * Boundary: builds objects; calls nothing until a stage runs.
 * Runtime: node
 * Governing contract: STA-3856 (the go-live gaps G1 to G7).
 */
import { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";
import { dnsUpStage } from "#core/functions/dns-up-stage.function";
import { unavailableStage } from "#core/functions/unavailable-stage.function";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { dataUpStage } from "#node/functions/data-up-stage.function";
import { principalsUpStage } from "#node/functions/principals-up-stage.function";
import { secretsSyncUpStage } from "#node/functions/secrets-sync-up-stage.function";
import { smokeUpStage } from "#node/functions/smoke-up-stage.function";
import type { RunwayUpStageDeps } from "#node/types/runway-up-stage-deps.type";

/** The deploy stage of the `runway` binary alone, which has no deploy of its own. */
const DEPLOY_NEEDS_CLI: RunwayUpStage = {
  name: "deploy",
  title: "the API gateway and the private service Workers",
  available: false,
  plan: async () => [],
  apply: async () => ({
    status: "unavailable",
    detail: "the deploy runs through `stackra runway up`; the deprecated runway binary has none",
  }),
  verify: async () => ({ status: "unavailable", detail: "" }),
};

/**
 * The stages of `runway up`, in run order.
 *
 * @example
 * runwayUpStages({ accounts, secrets, probe }).map((stage) => stage.name)[0]; // "runner"
 */
export function runwayUpStages(deps: RunwayUpStageDeps): RunwayUpStage[] {
  const built: Record<RunwayUpStageName, RunwayUpStage> = {
    runner: unavailableStage(
      "runner",
      "the runner proves it may apply",
      "G6",
      "the build box as a proved runner",
    ),
    vault: unavailableStage(
      "vault",
      "vault project, environments and folders",
      "G4",
      "runway vault ensure",
    ),
    secrets: unavailableStage(
      "secrets",
      "generated and shared secrets",
      "G3",
      "runway secrets ensure",
    ),
    dns: dnsUpStage(),
    compose: unavailableStage(
      "compose",
      "host services such as ZITADEL",
      "G1",
      "the compose destination",
    ),
    identity: unavailableStage(
      "identity",
      "the identity provider's org, project and apps",
      "G2",
      "runway identity apply",
    ),
    data: dataUpStage(deps.deployData),
    resources: unavailableStage(
      "resources",
      "Cloudflare queues, buckets and KV namespaces",
      "G5",
      "runway resources apply",
    ),
    principals: principalsUpStage(deps),
    "secrets-sync": secretsSyncUpStage(deps),
    deploy: DEPLOY_NEEDS_CLI,
    smoke: smokeUpStage(deps),
  };
  return RUNWAY_UP_STAGE_NAMES.map((name) => deps.overrides?.[name] ?? built[name]);
}
