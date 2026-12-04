/**
 * Stackra file contract:
 * Purpose: `SHARED_MODULES`, the shared dependencies the console shell gives every bundle through its import map
 *          (ADR 0436 decision 4): React, React DOM, the router, and the Stackra UI, experience, panel, navigation,
 *          clients, i18n and query entries a console bundle imports. `default` marks a CommonJS module whose default
 *          export bundles import too. Navigation and clients are shared because the panel's route pages and a bundle's
 *          `toResource` routes must read one registry, and the resource pages and a bundle's operation refs one
 *          transport; two copies would leave the pages unregistered.
 * Boundary: data only; the build turns each into an entry and an import map key (`shellBuild`). Removing a specifier
 *           or changing its major breaks bundles, so on a released major it is a new line. No HeroUI Pro and no
 *           Stackra Pro package: a Stackra line uses the free set only (ADR 0469; `free-components.test.ts`).
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 4 and 5, amendment of 2026-12-04); ADR 0469; ADR 0481.
 */
import type { SharedModule } from "#src/types/shared-module.type";

/** The console's import map, specifier by specifier. */
export const SHARED_MODULES: readonly SharedModule[] = Object.freeze([
  { specifier: "react", default: true },
  { specifier: "react/jsx-runtime" },
  { specifier: "react-dom", default: true },
  { specifier: "react-dom/client" },
  { specifier: "react-router" },
  { specifier: "@stackra/ui" },
  { specifier: "@stackra/ui/contracts" },
  { specifier: "@stackra/ui/form" },
  { specifier: "@stackra/ui/react" },
  { specifier: "@stackra/experience" },
  { specifier: "@stackra/experience/contracts" },
  { specifier: "@stackra/experience/react" },
  { specifier: "@stackra/panel" },
  { specifier: "@stackra/panel/react" },
  { specifier: "@stackra/navigation" },
  { specifier: "@stackra/navigation/react" },
  { specifier: "@stackra/clients" },
  { specifier: "@stackra/clients/react" },
  { specifier: "@stackra/i18n" },
  { specifier: "@stackra/i18n/contracts" },
  { specifier: "@stackra/i18n/react" },
  { specifier: "@stackra/query" },
  { specifier: "@stackra/query/contracts" },
  { specifier: "@stackra/query/react" },
]);
