/**
 * Stackra file contract:
 * Purpose: `workerSettingsOf(settings, memberKey)`, the settings one Worker member deploys with: the built-in base,
 *          the member's preset, the target's `defaults`, then the member's own keys, then the member's `environments` entry for the deploy's environment, later layers winning
 *          key by key.
 *          The target's `compatibilityDate` (the root's) is the fallback under every layer.
 * Boundary: pure; reads parsed `targets.cloudflare-workers` settings.
 * Runtime: isomorphic
 * Governing contract: ADR 0519 (decisions 1 and 2); STA-1988, STA-1989.
 */
import { WORKER_BASE } from "#core/constants/worker-base.constant";
import { WORKER_PRESETS } from "#core/constants/worker-presets.constant";
import { WORKER_SETTINGS_SCHEMA } from "#core/constants/worker-settings-schema.constant";
import type { WorkerPreset } from "#core/enums/worker-preset.enum";
import type { WorkerSettings } from "#core/types/worker-settings.type";

/** What this function reads of the target. */
type Target = {
  readonly compatibilityDate?: string | undefined;
  readonly defaults?: WorkerSettings | undefined;
  readonly members: Readonly<
    Record<
      string,
      {
        readonly preset?: WorkerPreset | undefined;
        readonly environments?: Readonly<Record<string, WorkerSettings>> | undefined;
      } & WorkerSettings
    >
  >;
};

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** Settings whose object is one choice, not a set of keys: a later layer replaces it whole (`placement`). */
const WHOLE = new Set(["placement"]);

/** Merges plain objects key by key, `over` winning; arrays, scalars and the `WHOLE` settings replace. */
function merge(
  under: Record<string, unknown>,
  over: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...under };
  for (const [key, value] of Object.entries(over)) {
    const before = out[key];
    out[key] =
      isObject(value) && isObject(before) && !WHOLE.has(key)
        ? merge(before as WorkerSettings, value as WorkerSettings)
        : value === undefined
          ? before
          : value;
  }
  return out;
}

/** The operational keys of one layer (`WORKER_SETTINGS_SCHEMA`'s), every other key left out. */
const operational = (layer: object): WorkerSettings =>
  Object.fromEntries(
    Object.entries(layer).filter(([key]) => key in WORKER_SETTINGS_SCHEMA.shape),
  ) as WorkerSettings;

/**
 * The merged settings of `memberKey`.
 *
 * @param environment - the deploy's environment (`production`); its `environments` entry is the last layer.
 * @example
 * workerSettingsOf({ compatibilityDate: "2026-10-01", members: { api: { preset: "api" } } }, "api")
 *   .compatibilityDate; // "2026-10-01"
 */
export function workerSettingsOf(
  target: Target,
  memberKey: string,
  environment?: string,
): WorkerSettings {
  const own = target.members[memberKey] ?? {};
  // The member also holds path, kind, ids and the like (and the gateway its auth, CORS and request limits, in its
  // environment entries too); only the operational keys are settings.
  const member = operational(own);
  const root = target.compatibilityDate ? { compatibilityDate: target.compatibilityDate } : {};
  return [
    root,
    WORKER_BASE,
    own.preset ? WORKER_PRESETS[own.preset] : {},
    target.defaults ?? {},
    member,
    operational((environment && own.environments?.[environment]) || {}),
  ].reduce<WorkerSettings>((acc, layer) => merge(acc, layer) as WorkerSettings, {});
}
