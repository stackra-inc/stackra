/**
 * Stackra file contract:
 * Purpose: `APP_SERVICES_MAIL_PATH`, the path of the hosting platform's app-services mail route under its base
 *          address, which the `app_services` `MailTransport` posts one mail to.
 * Boundary: a path only, never a host or a credential: the base address is config (`appServicesUrl`). It is the
 *           platform's published contract (`/api/app-services/email/send`), so it is a constant, not a setting.
 * Runtime: isomorphic
 * Governing contract: STA-3635 (P5, S13: app-services drivers); ADR 0266.
 */

/** The app-services mail route, under `NotificationsConfig.appServicesUrl`. */
export const APP_SERVICES_MAIL_PATH = "/api/app-services/email/send";
