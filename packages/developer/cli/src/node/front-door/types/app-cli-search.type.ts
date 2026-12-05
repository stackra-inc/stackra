/**
 * Stackra file contract:
 * Purpose: `AppCliSearch`, what the launcher found when it looked for the app's own `@stackra/cli`: no app around the
 *          working directory (`none`), the app's installed copy (`found`), an app that pins the CLI but has not
 *          installed it (`missing`), or a copy the launcher refuses to start (`refused`, its `bin` leaves its package).
 * Boundary: type only; `findAppCli` builds it and `delegateToAppCli` acts on it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem a: the global launcher); front-door review of
 *                     2026-12-04 (M2, M3).
 */
import type { AppCli } from "#node/front-door/types/app-cli.type";

/** The outcome of one search for the app's own CLI. */
export type AppCliSearch =
  | { readonly kind: "none" }
  | { readonly kind: "found"; readonly cli: AppCli }
  | {
      readonly kind: "missing";
      /** The version range the app pins (`0.34.0`, `workspace:*`). */
      readonly pin: string;
      /** The `package.json` that pins it. */
      readonly manifest: string;
    }
  | {
      readonly kind: "refused";
      /** One line saying why the copy is not started. */
      readonly reason: string;
    };
