/**
 * Stackra file contract:
 * Purpose: `identityApplyPlan(root, environment)`, what `runway identity apply <env>` makes (STA-3856): the ZITADEL
 *          instance serving the environment (from `providers.zitadel.instances`), and from
 *          `providers.zitadel.bootstrap` the organisation, the project and the vault names of its id, each app with the
 *          callbacks of every environment the instance serves, the admin machine user, the auth-events target and the
 *          claims target (STA-4010), each with the instance's endpoint, and the vault locations of every environment
 *          the instance serves: this product's own `/runtime` (the root runway's `vault` section, taking every name)
 *          and each folder `bootstrap.vault` adds, narrowed to the names it takes. Each runway environment's vault
 *          environment is `vaultLayoutOf`'s (`production` is `prod`, `preview` shares `staging`, STA-3858). Every name
 *          left out takes `IDENTITY_BOOTSTRAP_SETTINGS`'s default.
 * Boundary: pure: a parsed root runway in, a plan out; reads no file and calls nothing. Reports every failure at once
 *           (`RunwayInvalidError`, paths prefixed `providers.zitadel`): the block is missing or invalid, no instance or
 *           two serve the environment, no `bootstrap` block, a callback the instance may not hold (a pattern such as
 *           `${pr}`, a relative or fragment URI, a BFF callback that is not `http(s)://`, an `http://` BFF callback on
 *           an instance that serves production, a native `http://` callback off loopback), a native app with a secret
 *           name, one name given to two values, a location narrowed to a name no value has, the events or claims block
 *           without an endpoint for the instance, a folder with no project when the root runway has no `vault` section,
 *           or no vault location for any environment the instance serves. An app with no callback on the instance (and
 *           no device code) is left off it, as `@stackra/infra-identity`'s plan does.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 4, 5 and 8); ADR 0277 (decisions 1 and 2); ADR 0290 (decision 8); ADR 0296
 *                     (decision 2); ADR 0173; ADR 0525 (amendment of 2026-12-09: the `vault` section); ADR 0206
 *                     (amendment of 2026-12-09: the claims target); STA-3856; STA-3858; STA-4010.
 */
import { Enum } from "@stackra/contracts";

import { IDENTITY_BOOTSTRAP_SCHEMA } from "#core/constants/identity-bootstrap-schema.constant";
import { IDENTITY_BOOTSTRAP_SETTINGS } from "#core/constants/identity-bootstrap-settings.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { vaultLayoutOf } from "#core/functions/vault-layout-of.function";
import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityApplyPlan } from "#core/types/identity-apply-plan.type";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** The error's source. */
const SOURCE = "the root runway's providers.zitadel";

/** Loopback hosts a native app may call back on over `http://` (RFC 8252 section 7.3). */
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** One name or several, as a list; `fallback` when absent. */
function namesOf(
  value: string | readonly string[] | undefined,
  fallback: readonly string[],
): string[] {
  if (value === undefined) return [...fallback];
  return typeof value === "string" ? [value] : [...value];
}

/** Throws every issue at once. */
function fail(issues: readonly RunwayIssue[]): never {
  throw new RunwayInvalidError(SOURCE, issues);
}

/**
 * The bootstrap plan of the instance serving `environment`.
 *
 * @param root - the parsed root runway.
 * @param environment - the environment asked for (`staging`).
 * @throws RunwayInvalidError naming every invalid path (see the file contract).
 * @example
 * const plan = identityApplyPlan(readRunway("runway.yaml", "root"), "staging");
 * plan.instance; // "nonprod"
 * plan.vault; // [{ path: "acme-platform/staging:/runtime", names: null }, …]
 */
export function identityApplyPlan(root: RootRunway, environment: string): IdentityApplyPlan {
  if (!Enum.values(RunwayEnvironment).includes(environment as RunwayEnvironment))
    fail([{ path: "environment", message: `${environment} is not a runway environment` }]);
  const block = root.providers?.["zitadel"];
  if (block === undefined)
    fail([{ path: "providers.zitadel", message: "runway identity needs the ZITADEL instances" }]);
  const parsed = IDENTITY_BOOTSTRAP_SCHEMA.safeParse(block);
  if (!parsed.success)
    fail(
      parsed.error.issues.map((issue) => ({
        path: ["providers.zitadel", ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  const serving = Object.entries(parsed.data.instances).filter(([, instance]) =>
    instance.environments.includes(environment as RunwayEnvironment),
  );
  if (serving.length !== 1)
    fail([
      {
        path: "providers.zitadel.instances",
        message:
          serving.length === 0
            ? `No ZITADEL instance serves ${environment}`
            : `${serving.length} ZITADEL instances serve ${environment} (${serving.map(([name]) => name).join(", ")}); keep one`,
      },
    ]);
  const [instance, target] = serving[0] as (typeof serving)[number];
  const bootstrap = parsed.data.bootstrap;
  if (bootstrap === undefined)
    fail([
      {
        path: "providers.zitadel.bootstrap",
        message: "runway identity needs the bootstrap block (org, project, apps, vault)",
      },
    ]);

  // The instance's environments in promotion order: its callbacks and vault locations are all of theirs.
  const environments = Enum.values(RunwayEnvironment).filter((name) =>
    target.environments.includes(name),
  );
  const production = environments.includes(RunwayEnvironment.Production);
  const issues: RunwayIssue[] = [];
  const settings = IDENTITY_BOOTSTRAP_SETTINGS;

  // Every name a value goes under, so one name is never given two values.
  const owners = new Map<string, string>();
  const claim = (names: readonly string[], owner: string, path: string): void => {
    for (const name of names) {
      const held = owners.get(name);
      if (held !== undefined && held !== owner)
        issues.push({ path, message: `${name} already holds ${held}` });
      owners.set(name, owner);
    }
  };

  const audience = namesOf(bootstrap.audience, [settings.names.audience]);
  claim(audience, "the project id", "providers.zitadel.bootstrap.audience");

  const apps: IdentityAppSpec[] = [];
  for (const [key, app] of Object.entries(bootstrap.apps)) {
    const base = `providers.zitadel.bootstrap.apps.${key}`;
    let devMode = false;
    // Why a callback may not be held on this instance, or null.
    const problem = (uri: string): string | null => {
      if (uri.includes("${"))
        return "ZITADEL matches a callback exactly; the preview job registers a pull request's own";
      let url: URL;
      try {
        url = new URL(uri);
      } catch {
        return "Expected an absolute URI";
      }
      if (url.hash !== "") return "A callback has no fragment";
      if (url.protocol === "https:") return null;
      if (app.kind === "native")
        return url.protocol !== "http:" || LOOPBACK.has(url.hostname)
          ? null
          : "A native app calls back on a custom scheme, https:// or a loopback address";
      if (url.protocol !== "http:") return "A BFF calls back on an https:// route";
      if (production) return "An instance that serves production takes https:// callbacks only";
      devMode = true;
      return null;
    };
    const collect = (field: "redirectUris" | "postLogoutRedirectUris"): string[] => {
      const uris = new Set<string>();
      for (const name of environments)
        (app[field][name] ?? []).forEach((uri, index) => {
          const message = problem(uri);
          if (message === null) uris.add(uri);
          else issues.push({ path: `${base}.${field}.${name}.${index}`, message });
        });
      return [...uris];
    };
    if (app.kind === "native" && app.secret !== undefined)
      issues.push({ path: `${base}.secret`, message: "A native app holds no client secret" });
    if (app.kind === "bff" && app.deviceCode)
      issues.push({
        path: `${base}.deviceCode`,
        message: "The device code belongs to a native app",
      });
    const redirectUris = collect("redirectUris");
    const postLogoutRedirectUris = collect("postLogoutRedirectUris");
    if (redirectUris.length === 0 && !app.deviceCode) continue;
    const secret = app.kind === "bff" ? namesOf(app.secret, [settings.names.bffSecret]) : [];
    const clientId = namesOf(app.clientId, []);
    claim(secret, `the client secret of ${key}`, `${base}.secret`);
    claim(clientId, `the client id of ${key}`, `${base}.clientId`);
    apps.push({
      key,
      kind: app.kind,
      redirectUris,
      postLogoutRedirectUris,
      devMode,
      deviceCode: app.deviceCode,
      secret,
      clientId,
    });
  }

  let admin: IdentityApplyPlan["admin"] = null;
  if (bootstrap.admin !== false) {
    const secret = namesOf(bootstrap.admin.secret, [settings.names.adminToken]);
    claim(secret, "the admin token", "providers.zitadel.bootstrap.admin.secret");
    admin = {
      userName: bootstrap.admin.userName ?? settings.adminUserName,
      roles: (bootstrap.admin.roles ?? settings.adminRoles).map(
        (role) => `IAM_${role.toUpperCase()}`,
      ),
      secret,
      tokenDays: bootstrap.admin.tokenDays ?? settings.tokenDays,
    };
  }

  let events: IdentityApplyPlan["events"] = null;
  if (bootstrap.events !== undefined) {
    const endpoint = bootstrap.events.endpoint[instance];
    const secret = namesOf(bootstrap.events.secret, [settings.names.eventsKey]);
    claim(secret, "the events signing key", "providers.zitadel.bootstrap.events.secret");
    if (endpoint === undefined)
      issues.push({
        path: `providers.zitadel.bootstrap.events.endpoint.${instance}`,
        message: `The events target needs the endpoint of the ${instance} instance`,
      });
    else
      events = {
        target: bootstrap.events.target ?? settings.eventsTarget,
        endpoint,
        timeoutSeconds: bootstrap.events.timeoutSeconds ?? settings.eventsTimeoutSeconds,
        types: [...(bootstrap.events.types ?? settings.eventTypes)],
        secret,
      };
  }

  // The claims target: its signing key is claimed like every other value, so the events key and the claims key can
  // never share a name (each is checked against a different HMAC); its functions are the runtime install's.
  let claims: IdentityApplyPlan["claims"] = null;
  if (bootstrap.claims !== undefined) {
    const endpoint = bootstrap.claims.endpoint[instance];
    const secret = namesOf(bootstrap.claims.secret, [settings.names.claimsKey]);
    claim(secret, "the claims signing key", "providers.zitadel.bootstrap.claims.secret");
    if (endpoint === undefined)
      issues.push({
        path: `providers.zitadel.bootstrap.claims.endpoint.${instance}`,
        message: `The claims target needs the endpoint of the ${instance} instance`,
      });
    else
      claims = {
        target: bootstrap.claims.target ?? settings.claimsTarget,
        endpoint,
        timeoutSeconds: bootstrap.claims.timeoutSeconds ?? settings.claimsTimeoutSeconds,
        functions: [...settings.claimsFunctions],
        secret,
      };
  }

  // The locations of every environment the instance serves, merged by path: a location listed twice takes the union
  // of its names, and one listed without names takes every name. The vault environment is the layout's, so production
  // writes to `prod` and preview to `staging`, exactly where `runway vault ensure` made the folders.
  const vault = new Map<string, Set<string> | null>();
  for (const name of environments) {
    const layout = vaultLayoutOf(root, name);
    const at = (project: string, folder: string): string =>
      `${project}/${layout?.vaultEnvironment ?? name}:${folder}`;
    if (layout !== undefined) vault.set(at(layout.project, "/runtime"), null);
    (bootstrap.vault[name] ?? []).forEach((entry, index) => {
      const project = entry.project ?? layout?.project;
      if (project === undefined) {
        issues.push({
          path: `providers.zitadel.bootstrap.vault.${name}.${index}.project`,
          message: "Name the project: the root runway has no vault section to default it from",
        });
        return;
      }
      const path = at(project, entry.path ?? "/runtime");
      const names = entry.names;
      for (const wanted of names ?? [])
        if (!owners.has(wanted))
          issues.push({
            path: `providers.zitadel.bootstrap.vault.${name}.${index}.names`,
            message: `No value goes under ${wanted}`,
          });
      const held = vault.get(path);
      if (names === undefined || held === null) vault.set(path, null);
      else vault.set(path, new Set([...(held ?? []), ...names]));
    });
  }
  if (vault.size === 0)
    issues.push({
      path: "providers.zitadel.bootstrap.vault",
      message: `No vault location for ${environments.join(", ")}: add the root runway's vault section or bootstrap.vault folders`,
    });

  if (issues.length > 0) fail(issues);

  return {
    environment: environment as RunwayEnvironment,
    instance,
    issuer: `https://${target.domain}`,
    environments,
    tokenVariable: settings.tokenVariable,
    org: bootstrap.org,
    project: bootstrap.project,
    audience,
    apps,
    admin,
    events,
    claims,
    vault: [...vault].map(([path, names]) => ({
      path,
      names: names === null ? null : [...names],
    })),
  };
}
