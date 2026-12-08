/**
 * Stackra file contract:
 * Purpose: `CUTOVER_CONSOLES`, where each known provider keeps the URLs a host move changes, in the words the
 *          after-cutover checklist prints (STA-3688): the sign-in providers' callback and origin settings and the
 *          webhook senders' endpoint settings. A provider not listed gets a generic line naming it.
 * Boundary: a constant only; the text is operator guidance, never a secret. Stripe's line says to edit the existing
 *           endpoint in place: a new endpoint gets a new signing secret, and the deployed secret then refuses every
 *           event (Tanel launch, 8 Dec 2026).
 * Runtime: isomorphic
 * Governing contract: STA-3688.
 */

/** Where a provider's URLs are changed, by provider key (lower case). */
export const CUTOVER_CONSOLES: Readonly<Record<string, string>> = Object.freeze({
  google:
    "Google Cloud console, APIs & Services, Credentials, the OAuth client: Authorized redirect URIs, and Authorized JavaScript origins for the new host",
  github:
    "GitHub, Settings, Developer settings, the OAuth App or GitHub App: Callback URL (a GitHub App also has its Webhook URL and Setup URL on the same page)",
  "github-app":
    "GitHub, Settings, Developer settings, GitHub Apps, the app: Webhook URL, Setup URL and Callback URL",
  apple:
    "Apple Developer, Certificates, Identifiers & Profiles, the Services ID: Sign in with Apple, Domains and Return URLs",
  microsoft:
    "Microsoft Entra admin center, App registrations, the app: Authentication, Redirect URIs",
  linear: "Linear, Settings, API: the OAuth application's callback URL, or the webhook's URL",
  stripe:
    "Stripe Dashboard, Developers, Webhooks: edit the EXISTING endpoint's URL in place; never add a new endpoint (it gets a new signing secret and every event is refused)",
  resend: "Resend, Webhooks: edit the endpoint's URL",
  zitadel:
    "the ZITADEL app's redirect URIs: change them in .stackra/zitadel/seed.yaml and run the identity step, or in the ZITADEL console",
});
