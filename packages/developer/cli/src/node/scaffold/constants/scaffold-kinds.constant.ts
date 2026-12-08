/**
 * Stackra file contract:
 * Purpose: `SCAFFOLD_KINDS`, every member kind the scaffold renders from `tools/scaffold/templates`, kind to its
 *          template, destination, flags, starting runtimes, the `pnpm-workspace.yaml` glob that covers the
 *          destination (moved from `tools/scripts/scaffold.mjs`; the globs since STA-3470), the build targets
 *          `--targets` may choose (`app:console` and `app:desktop`, STA-3664), and `ui-package`, a product UI package
 *          with `./console`, `./landing` and `./native` entries (STA-3669).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0294; ADR 0453 (decision 11); ADR 0249
 *                     (decision 1: one app, web, PWA and desktop targets); ADR 0295 (decision 2); ADR 0436
 *                     (decision 2: a product ships packages, which the shell lines load).
 */
import { Target } from "@stackra/contracts";

import { UI_PACKAGE_ENTRIES } from "#node/scaffold/constants/ui-package-entries.constant";
import type { ScaffoldKind } from "#node/scaffold/types/scaffold-kind.type";

/** Kind to its template dir and destination (relative to the target repo root). */
export const SCAFFOLD_KINDS: Readonly<Record<string, ScaffoldKind>> = {
  package: {
    tpl: "packages/package",
    dest: (n, c) => `packages/${c}/${n}`,
    category: true,
    data: true,
    // `.` and `./node` always come; `entryRuntimes` adds the picked optional entries.
    runtimes: ["isomorphic", "node"],
    workspace: "packages/*/*",
  },
  // A product UI package: one package whose `./console`, `./landing` and `./native` entries the Stackra shell lines
  // load (ADR 0436 decision 2). `experience` is the category of UI packages; `--category` moves it.
  "ui-package": {
    tpl: "packages/ui-package",
    dest: (n, c) => `packages/${c}/${n}`,
    category: true,
    defaultCategory: "experience",
    // `.` holds no export (the entries are the package); each picked entry adds its own runtime.
    runtimes: ["isomorphic"],
    entries: UI_PACKAGE_ENTRIES,
    workspace: "packages/*/*",
  },
  tooling: {
    tpl: "packages/tooling",
    dest: (n) => `packages/tooling/${n}`,
    runtimes: ["node"],
    workspace: "packages/*/*",
  },
  "app:console": {
    tpl: "apps/console",
    dest: (n) => `apps/${n}`,
    ports: [3710, 3799],
    runtimes: ["browser"],
    workspace: "apps/*",
    // One member, several targets (ADR 0249 decision 1): `--targets web,pwa,desktop`.
    targets: { allowed: [Target.Web, Target.Pwa, Target.Desktop], default: [Target.Web] },
  },
  "app:mobile": {
    tpl: "apps/mobile",
    dest: (n) => `apps/${n}`,
    noHyphen: true,
    runtimes: ["react-native"],
    workspace: "apps/*",
  },
  "app:desktop": {
    tpl: "apps/desktop",
    dest: (n) => `apps/${n}`,
    runtimes: ["node", "browser"],
    workspace: "apps/*",
    // The desktop preset of the same command (ADR 0249 decision 1): its Electron main process needs `desktop`, and
    // the renderer may also ship as the website and the installable web app.
    targets: {
      allowed: [Target.Web, Target.Pwa, Target.Desktop],
      default: [Target.Desktop],
      required: [Target.Desktop],
    },
  },
  "app:docs": {
    tpl: "apps/docs",
    dest: (n) => `apps/${n}`,
    ports: [3334, 3399],
    runtimes: ["browser"],
    workspace: "apps/*",
  },
};
