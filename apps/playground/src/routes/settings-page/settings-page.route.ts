/**
 * Stackra file contract:
 * Purpose: the settings page route of @figentra/playground: its path. The page it renders is
 *          `settings-page.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3855.
 */
import { Route } from "@stackra/navigation";

/** The SettingsPage page, at `/settings-page`. */
export class SettingsPageRoute extends Route({ path: "/settings-page" }) {}
