/**
 * Stackra file contract:
 * Purpose: `HOSTING_PRESETS`, what each hosting preset gives a deployed environment (preview, staging, production)
 *          that names no `destinations` block of its own (plan item A42, layer 2): the destination its services ship
 *          to. `compose` sends them to the self-hosted Compose target; `cloudflare` sends services and web apps to
 *          `cloudflare-workers` (ADR 0542), each a member of `targets.cloudflare-workers`.
 * Boundary: data only; `resolveRootRunway` applies it. An environment that writes a `destinations` block has taken its
 *           destinations over and gets nothing from the preset, so a full-form root keeps exactly what it says. Dev
 *           never gets one: it runs on the developer's machine (`stackra dev`). `compose` is driven by
 *           `ComposeProviderDriver` (STA-3273), so `stackra deploy --env <env>` on the Docker host ships it.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0352 (decision 1); plan A42 (recommendation 2), loop 1 step 10; ADR 0542;
 *                     STA-3273.
 */
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { HostingPreset } from "#core/enums/hosting-preset.enum";

/** The `destinations` block each preset gives an environment without one. */
export const HOSTING_PRESETS: Readonly<
  Record<HostingPreset, Readonly<Partial<Record<DeployKind, string>>>>
> = Object.freeze({
  [HostingPreset.Compose]: Object.freeze({ [DeployKind.Services]: "compose" }),
  [HostingPreset.Cloudflare]: Object.freeze({
    [DeployKind.Services]: "cloudflare-workers",
    [DeployKind.Web]: "cloudflare-workers",
  }),
});
