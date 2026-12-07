/**
 * Stackra file contract:
 * Purpose: `SCAFFOLD_KINDS`, every member kind the scaffold renders from `tools/scaffold/templates`, kind to its
 *          template, destination, flags, starting runtimes and the `pnpm-workspace.yaml` glob that covers the
 *          destination (moved from `tools/scripts/scaffold.mjs`; the globs since STA-3470).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0294; ADR 0453 (decision 11).
 */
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
  },
  "app:docs": {
    tpl: "apps/docs",
    dest: (n) => `apps/${n}`,
    ports: [3334, 3399],
    runtimes: ["browser"],
    workspace: "apps/*",
  },
};
