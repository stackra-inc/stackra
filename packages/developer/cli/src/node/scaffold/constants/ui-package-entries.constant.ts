/**
 * Stackra file contract:
 * Purpose: `UI_PACKAGE_ENTRIES`, the entries of a product UI package (`stackra new ui-package`), in exports order:
 *          `console` (the console line's routes and links), `landing` (the landing line's sections and links) and
 *          `native` (the mobile line's screens). Each names its template folder, the file its export names, the
 *          runtime it adds and the dependencies it needs; `--entries` picks some, all three by default.
 * Boundary: data only. A shell line that loads a new `./<surface>` entry is one more row here and one more template
 *           folder under `tools/scaffold/templates/packages/ui-entries/`; the scaffold code does not change.
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 2 and 4: a product ships packages, each surface loads its `./<surface>`
 *                     entry); ADR 0439 (decision 2: the mobile app's product modules); ADR 0126.
 */
import type { ScaffoldEntry } from "#node/scaffold/types/scaffold-entry.type";

/** The UI package entries, by name, in exports order. */
export const UI_PACKAGE_ENTRIES: Readonly<Record<string, ScaffoldEntry>> = Object.freeze({
  console: {
    tpl: "packages/ui-entries/console",
    source: "src/console.tsx",
    runtime: "browser",
    folder: "react",
    // The console line hands routes as react-router `RouteObject`s; the line itself provides react-router.
    peerDependencies: { "react-router": "catalog:frontend" },
    devDependencies: { "react-router": "catalog:frontend" },
  },
  landing: {
    tpl: "packages/ui-entries/landing",
    source: "src/landing.tsx",
    runtime: "browser",
    folder: "react",
  },
  native: {
    tpl: "packages/ui-entries/native",
    source: "src/native.tsx",
    runtime: "react-native",
    folder: "native",
    // The mobile line provides React Native; the package states the range it was written against.
    peerDependencies: { "react-native": "catalog:mobile" },
    devDependencies: { "react-native": "catalog:mobile" },
  },
});
