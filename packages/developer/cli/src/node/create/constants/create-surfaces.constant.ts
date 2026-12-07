/**
 * Stackra file contract:
 * Purpose: `CREATE_SURFACES`, the surfaces `stackra create --surfaces` offers and the root runway entry each one
 *          writes: `console` (the web console on Stackra's own line, `stackra/console@0`, delivered as a static site:
 *          ADR 0515 decision 2), `admin` (a second console surface on the same line with the `admin` preset: a
 *          portal is a console preset, ADR 0436 decision 10) and `mobile` (one mobile app, `mobile.app`, on Stackra's
 *          mobile template line `stackra/mobile@0` with its icon folder and per-locale store listing under `assets/`,
 *          ADR 0441 decision 1 and ADR 0439).
 * Boundary: data only. Changing a default here (a line, a preset, a delivery) changes what every new app gets; the app
 *           edits its own runway afterwards. The order is the order of the question and of `--help`.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 2); ADR 0436 (decision 10; amendment of 2026-12-04: Stackra's own lines);
 *                     ADR 0441 (decisions 1 and 3); ADR 0439; STA-3662 (create picks the surfaces), STA-3661 (the
 *                     `stackra/mobile` line).
 */
import type { CreateSurface } from "#node/create/types/create-surface.type";

/** The Stackra console line's package, installed so `stackra dev` serves the console from the app's own install. */
const CONSOLE_LINE_PACKAGE = "@stackra/stackra-console";

/** Every surface `stackra create` can turn on, in question order. */
export const CREATE_SURFACES: readonly CreateSurface[] = Object.freeze([
  {
    name: "console",
    hint: "the web console on stackra/console@0: the services' resources, no app code",
    block: "surfaces",
    key: "console",
    entry: { shell: "stackra/console@0", delivery: "static" },
    linePackage: CONSOLE_LINE_PACKAGE,
  },
  {
    name: "admin",
    hint: "an admin console: the same line with the admin preset, on its own host",
    block: "surfaces",
    key: "admin",
    entry: { shell: "stackra/console@0", preset: "admin", delivery: "static" },
    linePackage: CONSOLE_LINE_PACKAGE,
  },
  {
    name: "mobile",
    hint: "an iOS and Android app on stackra/mobile@0, with its store listing per locale",
    block: "mobile",
    key: "app",
    // The icon and splash sources and the store listing live under assets/ (ADR 0441 decision 1); the identity is
    // added from the app's name and key when the entry is written.
    entry: { template: "stackra/mobile@0", assets: "assets/mobile/app", store: "assets/store/app" },
    include: ["assets/mobile/app/**", "assets/store/app/**"],
  },
]);
