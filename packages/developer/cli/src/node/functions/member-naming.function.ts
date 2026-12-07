/**
 * Stackra file contract:
 * Purpose: `memberNaming(root, kind, name, scope?)`, the published name and the `@stackra/*` version form of a member
 *          `stackra new` writes: a package, a service, or an app of `new app:*` (STA-3470), which is named like a
 *          package except in core, where `apps/*` is `@figentra/<name>` (`expectedName`). `--scope @acme` names it
 *          `@acme/<name>` / `@acme/service-<name>`; without `--scope`, the
 *          app's own npm scope (`stackra.scope` in the root `package.json`, which `stackra create` writes) does the
 *          same, so a member of an app made by `create` lands under that app's scope (plan item A15, lessons L24 and
 *          L81); `--scope <product>` or the root runway's `product.key` names it `@figentra/<product>-<name>` /
 *          `@figentra/<product>-service-<name>` (Figentra's own product repositories, which declare no
 *          `stackra.scope`); with none of them it keeps `@stackra/<name>` / `@figentra/service-<name>` /
 *          `@figentra/<name>` (the framework and the OS). `@stackra/*` versions are `catalog:stackra` when
 *          `pnpm-workspace.yaml` declares that catalog (a product repository), else `workspace:*` (this repository).
 * Boundary: reads the root `package.json`, `runway.yaml` and `pnpm-workspace.yaml` only; writes nothing. The caller
 *           checks `--scope`; a root `stackra.scope` that is not `@kebab` is ignored.
 * Runtime: node
 * Governing contract: ADR 0349 (decisions 1 to 3: scopes and product package names); ADR 0335 (decision 2: product
 *                     key); ADR 0294 (decision 20: the folder keeps the short name); STA-2877 plan item A15.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import type { TemplateOptions } from "#node/types/template-options.type";

/** A root file parsed as YAML, or undefined when it is absent. */
function readYaml(root: string, file: string): Record<string, unknown> | undefined {
  const path = join(root, file);
  if (!existsSync(path)) return undefined;
  const value: unknown = parse(readFileSync(path, "utf8"));
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

/** An npm scope, `@kebab`, as `stackra create` writes it into `stackra.scope`. */
const NPM_SCOPE = /^@[a-z0-9][a-z0-9-._~]*$/;

/** The root `package.json`'s `stackra.scope`, when it is an npm scope. */
function appScope(root: string): string | undefined {
  const path = join(root, "package.json");
  if (!existsSync(path)) return undefined;
  try {
    const stackra = (JSON.parse(readFileSync(path, "utf8")) as { stackra?: { scope?: unknown } })
      .stackra;
    return typeof stackra?.scope === "string" && NPM_SCOPE.test(stackra.scope)
      ? stackra.scope
      : undefined;
  } catch {
    // A root package.json that does not parse is `validate`'s finding; naming falls back to the runway.
    return undefined;
  }
}

/**
 * The package name and `@stackra/*` version form of a new member.
 *
 * @param root - the workspace root.
 * @param kind - `package`, `service` or `app` (named like a package, but `@figentra/<name>` in core).
 * @param name - the kebab-case member name.
 * @param scope - the `--scope` value: `@<npm-scope>` or a product key, already checked.
 * @example
 * memberNaming("/repo", "service", "salon"); // { packageName: "@figentra/velora-service-salon", ... } when runway has product.key velora
 * memberNaming("/shop", "service", "billing"); // { packageName: "@shop/service-billing", ... } when package.json has stackra.scope "@shop"
 */
export function memberNaming(
  root: string,
  kind: "package" | "service" | "app",
  name: string,
  scope?: string,
): Pick<TemplateOptions, "packageName" | "stackraVersion"> {
  const catalogs = readYaml(root, "pnpm-workspace.yaml")?.["catalogs"];
  const stackraVersion =
    typeof catalogs === "object" && catalogs !== null && "stackra" in catalogs
      ? "catalog:stackra"
      : "workspace:*";
  const member = kind === "service" ? `service-${name}` : name;
  if (scope?.startsWith("@") === true) return { packageName: `${scope}/${member}`, stackraVersion };
  // The app's own scope comes before the runway's product key: an app `create` made is not a Figentra product, and
  // its runway still has a `product.key` (A15). A product key given as `--scope` still wins over it.
  const own = scope === undefined ? appScope(root) : undefined;
  if (own !== undefined) return { packageName: `${own}/${member}`, stackraVersion };
  const product = readYaml(root, "runway.yaml")?.["product"];
  const key =
    scope ??
    (typeof product === "object" && product !== null && "key" in product
      ? String(product.key)
      : undefined);
  if (key !== undefined) return { packageName: `@figentra/${key}-${member}`, stackraVersion };
  // Core's own members: a package is `@stackra/<name>`; a service and an app are Figentra's (`expectedName`).
  return {
    packageName: kind === "package" ? `@stackra/${member}` : `@figentra/${member}`,
    stackraVersion,
  };
}
