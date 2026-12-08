/**
 * Stackra file contract:
 * Purpose: `APP_SERVICES_AI_PATH`, the path of the hosting platform's app-services AI route under its base address,
 *          which the `app_services` model driver posts one model call to.
 * Boundary: a path only, never a host or a credential: the base address is config (`AiConfig.appServicesUrl`). It is
 *           the platform's published contract (`/api/app-services/ai/generate`), so it is a constant, not a setting.
 * Runtime: isomorphic
 * Governing contract: STA-3635 (P5, S13: app-services drivers); ADR 0266.
 */

/** The app-services AI route, under `AiConfig.appServicesUrl`. */
export const APP_SERVICES_AI_PATH = "/api/app-services/ai/generate";
