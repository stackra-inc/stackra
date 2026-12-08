/**
 * Stackra file contract:
 * Purpose: `readCutoverSources(root, environment)`, what a repository declares that a host move must update outside
 *          it (`CutoverSources`, STA-3688): the root runway's `providers.oauth` (each external sign-in provider and its
 *          callback path on the app's host), the identity seed `.stackra/zitadel/seed.yaml` (each app's redirect and
 *          post-logout URIs for `environment`, and Sign in with Apple's services id) and every member manifest's
 *          `integrations` under `apps/`, `services/` and `workers/` that receive webhooks (`webhookPath`, the
 *          connection segment dropped: the platform account's endpoint).
 * Boundary: reads files only; a file that is missing declares nothing, and a value of the wrong shape is skipped, not
 *           guessed at (`runway validate` and the identity step check those files). Names, paths and URLs only.
 * Runtime: node
 * Governing contract: STA-3688; ADR 0308 (rules 16 and 19); ADR 0206; ADR 0296 (member roots).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import type { CutoverSources } from "#core/types/cutover-sources.type";

/** The member roots whose manifests may declare an Integration. */
const MEMBER_ROOTS = ["apps", "services", "workers"];

/** The identity seed, relative to the repository root. */
const SEED = ".stackra/zitadel/seed.yaml";

/** Whether `value` is a plain object. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The YAML or JSON document at `path`, or `undefined` when there is none. */
function read(path: string, json = false): unknown {
  if (!existsSync(path)) return undefined;
  const text = readFileSync(path, "utf8");
  return json ? JSON.parse(text) : parse(text);
}

/** The strings in `value` when it is a list, else none. */
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

/**
 * The declared cutover sources of the repository at `root` for `environment`.
 *
 * @example
 * readCutoverSources("/work/tanel", "production");
 * // { oauth: [{ provider: "google", callbackPath: "/auth/callback/google" }], redirectUris: [], webhooks: [...] }
 */
export function readCutoverSources(root: string, environment: string): CutoverSources {
  // providers.oauth: { google: { callbackPath: /auth/callback/google }, … }; the providers block is open by design.
  const runway = read(join(root, "runway.yaml"));
  const providers = isRecord(runway) && isRecord(runway["providers"]) ? runway["providers"] : {};
  const oauthBlock = isRecord(providers["oauth"]) ? providers["oauth"] : {};
  const oauth = Object.entries(oauthBlock)
    .flatMap(([provider, value]) =>
      isRecord(value) && typeof value["callbackPath"] === "string"
        ? [{ provider, callbackPath: value["callbackPath"] }]
        : [],
    )
    .toSorted((a, b) => a.provider.localeCompare(b.provider));

  const seed = read(join(root, SEED));
  const apps = isRecord(seed) && isRecord(seed["apps"]) ? seed["apps"] : {};
  const redirectUris = Object.entries(apps)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .flatMap(([app, value]) => {
      if (!isRecord(value)) return [];
      const of = (field: string) =>
        isRecord(value[field])
          ? strings((value[field] as Record<string, unknown>)[environment])
          : [];
      return [
        ...of("redirectUris").map((uri) => ({ app, kind: "redirect" as const, uri })),
        ...of("postLogoutRedirectUris").map((uri) => ({ app, kind: "post-logout" as const, uri })),
      ];
    });
  const apple = isRecord(seed) && isRecord(seed["appleSignIn"]) ? seed["appleSignIn"] : undefined;
  const appleServiceId = typeof apple?.["serviceId"] === "string" ? apple["serviceId"] : undefined;

  const webhooks = MEMBER_ROOTS.flatMap((dir) =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir)).flatMap((name) => {
          const manifest = read(join(root, dir, name, "stackra.manifest.json"), true);
          const rows =
            isRecord(manifest) && Array.isArray(manifest["integrations"])
              ? manifest["integrations"]
              : [];
          return rows.flatMap((row: unknown) =>
            isRecord(row) &&
            typeof row["key"] === "string" &&
            typeof row["webhookPath"] === "string"
              ? [{ key: row["key"], path: row["webhookPath"].replace(/\/:connectionId$/, "") }]
              : [],
          );
        })
      : [],
  ).toSorted((a, b) => a.key.localeCompare(b.key));

  return {
    oauth,
    redirectUris,
    ...(appleServiceId === undefined ? {} : { appleServiceId }),
    webhooks,
  };
}
