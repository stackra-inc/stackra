/**
 * Stackra file contract:
 * Purpose: `CutoverSources`, everything a repository declares that holds a URL on the app's host and lives outside
 *          the repository, so a host or domain move must update it by hand: the external sign-in providers (root
 *          runway `providers.oauth`), the OIDC redirect and post-logout URIs of each app (the identity seed), the Sign
 *          in with Apple services id, and every inbound webhook path (each member manifest's `integrations`).
 * Boundary: type only; names, paths and URLs, never a secret.
 * Runtime: isomorphic
 * Governing contract: STA-3688; ADR 0308 (rules 16 and 19: the webhook path); ADR 0206 (the identity seed).
 */

/** What `cutoverChecklist` builds its lines from. */
export type CutoverSources = {
  /** External sign-in providers whose console holds a callback URL on the app's host (`google`, `github`). */
  readonly oauth: readonly {
    /** The provider (`google`); its console is named by `CUTOVER_CONSOLES`. */
    readonly provider: string;
    /** The callback path on the app's host (`/auth/callback/google`). */
    readonly callbackPath: string;
  }[];
  /** Each OIDC redirect or post-logout URI the identity seed declares for the environment. */
  readonly redirectUris: readonly {
    /** The app member key (`console`). */
    readonly app: string;
    /** Which list it sits in. */
    readonly kind: "redirect" | "post-logout";
    /** The full URI (`https://app.example.com/auth/callback`). */
    readonly uri: string;
  }[];
  /** The Sign in with Apple services id, when the seed turns it on. */
  readonly appleServiceId?: string | undefined;
  /** Each inbound webhook: the Integration key (`billing.stripe`) and its route (`/webhooks/billing/stripe`). */
  readonly webhooks: readonly { readonly key: string; readonly path: string }[];
};
