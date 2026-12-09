/**
 * Stackra file contract:
 * Purpose: `CONSUMER_FILES`, the app the `stackra upgrade` tests write with `fixtureWorkspace`: a `stackra` catalog on
 *          0.36.1 with a `@stackra-pro/*` entry, a service that pins identity at `^0.35.0` itself, a console app, source
 *          files and gen's `.stackra/` copy that the upgrade never edits, and the 0.37 upgrade note (`NOTE_0_37`) in the
 *          app's own notes folder (`UPGRADE_NOTES_PATHS.repository`), so the notes the tests print are these.
 * Boundary: test fixture only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-145.
 */
import { NOTE_0_37 } from "#node/upgrade/functions/__tests__/note-0-37";

/** An app on 0.36.1, with one service pin on 0.35.0. */
export const CONSUMER_FILES: Readonly<Record<string, string>> = {
  "pnpm-workspace.yaml": `packages:
  - apps/*
  - services/*
catalogs:
  stackra:
    "@stackra/actions": 0.36.1
    "@stackra/cli": 0.36.1
    "@stackra/ui": 0.36.1
    "@stackra-pro/ui": 0.36.1
`,
  "package.json": `{
  "name": "acme",
  "private": true,
  "devDependencies": { "@stackra/cli": "catalog:stackra" }
}
`,
  "services/orders/package.json": `{
  "name": "@acme/orders",
  "dependencies": {
    "@stackra/actions": "catalog:stackra",
    "@stackra/identity": "^0.35.0"
  }
}
`,
  "services/orders/src/security.ts": `import type { DeviceSession } from "@stackra/identity/contracts";

export const sessions: DeviceSession[] = [];
`,
  "apps/console/package.json": `{ "name": "@acme/console", "dependencies": { "@stackra/ui": "catalog:stackra" } }
`,
  "apps/console/src/editor.tsx": `import { RichTextEditor } from "@stackra/ui/react";

export const Editor = () => <RichTextEditor />;
`,
  "apps/console/.stackra/gen/clients.ts": `import type { DeviceSession } from "@stackra/identity/contracts";
`,
  "apps/docs/src/docs/customers/upgrading/0-37.mdx": NOTE_0_37,
};
