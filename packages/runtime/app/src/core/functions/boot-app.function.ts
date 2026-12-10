/**
 * Stackra file contract:
 * Purpose: `bootApp`, the boot every target's `createApp` shares: it builds each configuration class of the wiring
 *          from the target's raw environment and runway's values for its key in the running environment (the one
 *          reader, `readEnvironment` of @stackra/config: `STACKRA_ENVIRONMENT` from the raw environment, `dev` when
 *          unset; secrets by name from the same source), binds the wiring itself as
 *          `AppWiring`, binds the same secrets as the `SecretStore` port unless the caller overrides it, boots the
 *          container with those instances in place of their classes, and picks the error reporter: the bound
 *          `ErrorReporter`, else the console fallback, which writes whole errors only on a developer machine or in a
 *          test and a one-line summary anywhere else (ADR 0232 amendment of 2026-12-09).
 * Boundary: boots; it starts nothing (no server, no window, no render). A configuration that breaks its rule or a
 *           required secret that is missing throws `ConfigInvalidError` naming it, and a port with no driver throws
 *           `UnresolvedPortError`, so a bad environment fails boot instead of a later call. A host override is built
 *           in place of its base and bound under the base, so a package that injects its base gets the host's values.
 *           With runway values, a `STACKRA_ENVIRONMENT` outside the closed list fails boot (`ConfigInvalidError`)
 *           instead of picking no environment's values; a runway value for a runtime-only field (one mapped to
 *           `STACKRA_ENVIRONMENT`) fails boot through `buildConfig` (STA-2844).
 * Runtime: isomorphic
 * Governing contract: ADR 0295 (decisions 7, 8 and 10); ADR 0294 (decisions 17 and 19); ADR 0296 (decision 1:
 *                     runway's values are the last layer; amendment 2026-11-26: the environment comes from the runtime
 *                     only); ADR 0263 (decisions 1, 9 and 11); ADR 0173; STA-2844; STA-2798.
 */
import { buildConfig, isDeployedEnvironment, readEnvironment } from "@stackra/config";
import type { Config } from "@stackra/config";
import { Container } from "@stackra/container";
import type { ContainerOptions, Token, Wiring } from "@stackra/container";
import { SecretStore } from "@stackra/config/contracts";
import { ErrorReporter } from "@stackra/errors/contracts";

import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { envSecrets } from "#core/functions/env-secrets.function";
import { AppWiring } from "#core/values/app-wiring.value";
import type { AppSections } from "#core/types/app-sections.type";
import type { BootedApp } from "#core/types/booted-app.type";
import type { BootOptions } from "#core/types/boot-options.type";

/**
 * Whether the fallback reporter may write whole errors: the running environment is `dev` or `test` and the bundle is
 * no production build (Vite's `PROD`, `NODE_ENV=production`, React Native's `__DEV__` false). Anything unreadable is
 * treated as production, so a raw error never reaches a deployed console (ADR 0232 amendment of 2026-12-09).
 */
function verboseIn(env: Readonly<Record<string, unknown>>): boolean {
  try {
    if (isDeployedEnvironment(readEnvironment(env))) return false;
  } catch {
    return false;
  }
  if (env["PROD"] === true || env["NODE_ENV"] === "production") return false;
  return Reflect.get(globalThis, "__DEV__") !== false;
}

/**
 * Boots the container of `wiring`.
 *
 * @throws ConfigInvalidError when a configuration value breaks its rule or a required secret is missing, or, with
 *         runway values, when `STACKRA_ENVIRONMENT` names no Stackra environment.
 * @throws UnresolvedPortError when a port has no driver and nothing overrides it.
 * @example
 * const { container, reporter } = await bootApp(wiring, { roots: [CommerceModule], env: process.env });
 */
export async function bootApp(
  wiring: Wiring & AppSections,
  options: BootOptions = {},
): Promise<BootedApp> {
  const env = options.env ?? {};
  const secrets = envSecrets(env);
  // Runway's values of the running environment, by config key (ADR 0296: the last layer before the secrets). The one
  // reader names the environment, so a typo fails here instead of silently applying no environment's values.
  const values = options.runway === undefined ? undefined : options.runway[readEnvironment(env)];
  const overrides = new Map<Token, object>(options.overrides);
  for (const entry of wiring.config ?? []) {
    if (overrides.has(entry.provide)) continue;
    const type = (entry.override ?? entry.provide) as new () => Config;
    const own = values?.[entry.key];
    overrides.set(
      entry.provide,
      buildConfig(type, own === undefined ? { env, secrets } : { env, values: own, secrets }),
    );
  }
  // A driver that reads a secret by name (an event signer, a webhook receiver) gets the same source as @Secret fields.
  if (!overrides.has(SecretStore)) overrides.set(SecretStore, secrets);
  overrides.set(AppWiring, new AppWiring(wiring));
  const containerOptions: ContainerOptions =
    options.roots === undefined ? { overrides } : { overrides, roots: options.roots };
  const container = await Container.create([wiring], containerOptions);
  const reporter = container.has(ErrorReporter)
    ? container.get(ErrorReporter)
    : new ConsoleErrorReporterDriver({ verbose: verboseIn(env) });
  return { container, reporter, wiring };
}
