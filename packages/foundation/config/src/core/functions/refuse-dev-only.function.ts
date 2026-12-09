/**
 * Stackra file contract:
 * Purpose: `refuseDevOnly(key, fields)`, the one way a config schema says "this value runs in `dev` and `test` only"
 *          (ADR 0541, amendment of 2026-12-09): a zod `superRefine` callback that, in a deployed environment
 *          (`isDeployedEnvironment`: `preview`, `staging`, `production`), adds one issue per field holding a dev-only
 *          value (`memory` unless the field names others, such as `ephemeral`). `buildConfig`, and with it boot, then
 *          fails with `ConfigInvalidError` naming the field, what the value loses and what to select in runway.
 * Boundary: pure; reads the parsed value's `environment` (the `RUNNING_ENVIRONMENT_SCHEMA` field, set from
 *           `STACKRA_ENVIRONMENT` in the runtime only, STA-2844) and the named fields, never anything else. It has no
 *           override: a deployment that wants memory is not a deployment. A schema keeps every field's default, so
 *           dev and test boot with nothing set. The repo check `dev-only-defaults` (@stackra/repo-checks) fails a
 *           `memory` or `ephemeral` default that no `refuseDevOnly` call names and no allow-list entry explains.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5; amendment of 2026-12-09); ADR 0266 (decision 2: a memory driver
 *                     never reaches a deployment); ADR 0296 (amendment 2026-11-26); STA-2844; STA-3944.
 */
import type { z } from "zod";

import type { StackraEnvironment } from "#core/enums/stackra-environment.enum";
import { isDeployedEnvironment } from "#core/functions/is-deployed-environment.function";
import type { DevOnlyValue } from "#core/types/dev-only-value.type";

/** The values a field refuses when it names none. */
const MEMORY = ["memory"] as const;

/**
 * The refinement that refuses each of `fields`' dev-only values outside `dev` and `test`.
 *
 * @param key - the configuration's runway key (`tenancy.tenant_keys`), named in the message as `config.<key>.<field>`.
 * @param fields - each refused field, by its name in the schema.
 * @example
 * export const CACHE_CONFIG_SCHEMA = z
 *   .object({ driver: z.enum(CACHE_DRIVERS).default("memory"), environment: RUNNING_ENVIRONMENT_SCHEMA })
 *   .superRefine(
 *     refuseDevOnly("cache", {
 *       driver: { why: "keeps entries in one process, apart from every other instance", select: "valkey or postgres" },
 *     }),
 *   );
 */
export function refuseDevOnly(
  key: string,
  fields: Readonly<Record<string, DevOnlyValue>>,
): (value: { readonly environment: StackraEnvironment }, context: z.RefinementCtx) => void {
  return (value, context) => {
    if (!isDeployedEnvironment(value.environment)) return;
    for (const [field, rule] of Object.entries(fields)) {
      const actual = (value as unknown as Readonly<Record<string, unknown>>)[field];
      if (typeof actual !== "string" || !(rule.values ?? MEMORY).includes(actual)) continue;
      context.addIssue({
        code: "custom",
        path: [field],
        message:
          `the ${actual} driver ${rule.why}, so ${value.environment} refuses it: ` +
          `select ${rule.select} (runway config.${key}.${field})`,
      });
    }
  };
}
