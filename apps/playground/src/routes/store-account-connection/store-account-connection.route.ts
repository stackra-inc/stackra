/**
 * Stackra file contract:
 * Purpose: the store account connection route of @figentra/playground: its path. The page it renders is
 *          `store-account-connection.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3666.
 */
import { Route } from "@stackra/navigation";

/** The Store account connection page, at `/store-account-connection`. */
export class StoreAccountConnectionRoute extends Route({ path: "/store-account-connection" }) {}
