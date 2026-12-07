/**
 * Stackra file contract:
 * Purpose: `SHARED_MODULES`, the shared dependencies the landing shell gives every bundle through its import map
 *          (ADR 0436 decision 4): React, React DOM, the router, and the Stackra UI, experience and i18n entries a
 *          landing package imports. `default` marks a CommonJS module whose default export bundles import too. The
 *          experience entries are shared so the blocks a package registers and the documents the shell draws read one
 *          block registry; two copies would leave the package's blocks unknown to the renderer.
 * Boundary: data only; the build turns each into an entry and an import map key (`shellBuild`). Removing a specifier
 *           or changing its major breaks bundles, so on a released major it is a new line. No panel, query or clients
 *           (a landing page is public and has no session), and no HeroUI Pro or Stackra Pro package (ADR 0469;
 *           `free-components.test.ts`).
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 4 and 5, amendments of 2026-12-04 and 2026-12-08); ADR 0440 (decision 4);
 *                     ADR 0469; ADR 0481.
 */
import type { SharedModule } from "#src/types/shared-module.type";

/** The landing shell's import map, specifier by specifier. */
export const SHARED_MODULES: readonly SharedModule[] = Object.freeze([
  { specifier: "react", default: true },
  { specifier: "react/jsx-runtime" },
  { specifier: "react-dom", default: true },
  { specifier: "react-dom/client" },
  { specifier: "react-router" },
  { specifier: "@stackra/ui" },
  { specifier: "@stackra/ui/contracts" },
  { specifier: "@stackra/ui/react" },
  { specifier: "@stackra/experience" },
  { specifier: "@stackra/experience/contracts" },
  { specifier: "@stackra/experience/react" },
  { specifier: "@stackra/i18n" },
  { specifier: "@stackra/i18n/contracts" },
  { specifier: "@stackra/i18n/react" },
]);
