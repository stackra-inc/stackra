/**
 * Stackra file contract:
 * Purpose: `RegistryRoute`: one route of the registry.
 * Boundary: pure; no method check and no lookup (the router does both).
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 4, 12 and 14).
 */
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/** One route of the registry. */
export type RegistryRoute =
  | {
      readonly kind: "ping" | "whoami" | "keys" | "login" | "catalogue" | "entitlements";
    }
  | { readonly kind: "package" | "unpublish" | "exchange" | "catalogueItem"; readonly name: string }
  /** The registry browser: the package list (`/`, `/ar/`) and a package page (`/package/@scope/name`). */
  | { readonly kind: "browseList"; readonly locale: BrowseLocale }
  | { readonly kind: "browsePackage"; readonly locale: BrowseLocale; readonly name: string }
  /** The registry browser: one namespace's page (`/@scope`, `/ar/@scope`), STA-3774. */
  | { readonly kind: "browseScope"; readonly locale: BrowseLocale; readonly scope: string }
  | { readonly kind: "version"; readonly name: string; readonly spec: string }
  | { readonly kind: "tarball"; readonly name: string; readonly file: string }
  /** A version's declared card cover or icon (`/-/stackra/v1/cover/@scope/name/<version>`), STA-3826. */
  | { readonly kind: "cover"; readonly name: string; readonly version: string }
  | { readonly kind: "attestations"; readonly name: string; readonly version: string }
  | { readonly kind: "distTags"; readonly name: string; readonly tag: string | null }
  /** The licence API; `rest` is the path after `/-/stackra/v1/licences`, split on `/`. */
  | { readonly kind: "licences"; readonly rest: readonly string[] }
  | { readonly kind: "unknown" };
