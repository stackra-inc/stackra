/**
 * Stackra file contract:
 * Purpose: `ConsoleBffService`, the BFF of an operator or staff console (STA-3699): sign-in is the emailed code only,
 *          with no social or other external provider shown or accepted. A start that selects an external provider
 *          (an `IdentityConfig.externalProviderScope` scope or `idp_hint`) or asks for a native handoff is refused
 *          (400); a callback whose ID token's `amr` does not include one of `CONSOLE_SIGN_IN_METHODS` (the emailed
 *          one-time code, RFC 8176 `otp`) goes back with `sign_in_error=1` and no session, so a social sign-in is
 *          refused on the server even if the provider's login page offered one.
 * Boundary: extends `BffService` through its hooks; nothing here is a setting, so no stray configuration value can turn
 *           a provider on: the console host chooses this class in code. Pair it with the console organisation's
 *           login policy at the provider (`allowExternalIdp: false`, `externalProviderIds: []`) and with Cloudflare
 *           Access in front of the console's host, which the console README and the identity README describe. The
 *           email-code limits (`CodeSendLimitsService`, STA-3683) apply as on every surface.
 * Runtime: node
 * Governing contract: STA-3699; STA-3380 (the social dead end it removes); RFC 8176 (`amr` values).
 */
import { CONSOLE_SIGN_IN_METHODS } from "#core/constants/console-sign-in-methods.constant";
import { BffService } from "#node/services/bff.service";
import type { BffLoginAdmission } from "#node/types/bff-login-admission.type";

/**
 * The console's BFF routes: emailed code only.
 *
 * @example
 * export class ConsoleAuthController extends Controller({
 *   path: "/api/auth/*",
 *   public: { reason: "the sign-in flow; state, nonce, PKCE and the sealed cookie are its credential" },
 * }) {
 *   constructor(private readonly bff: ConsoleBffService) { super(); }
 *   handle(request: Request): Promise<Response> { return this.bff.handle(request); }
 * }
 */
export class ConsoleBffService extends BffService {
  /** Refuses a start that selects an external provider or a native handoff. */
  protected override admitLogin(query: URLSearchParams): BffLoginAdmission {
    const provider = this.identity.externalProviderScope.split("{id}")[0] ?? "";
    const scopes = (query.get("scope") ?? "").split(" ").filter((scope) => scope !== "");
    const selectsProvider =
      (provider !== "" && scopes.some((scope) => scope.startsWith(provider))) ||
      query.has("idp_hint") ||
      query.has("client");
    return selectsProvider ? "refused" : super.admitLogin(query);
  }

  /** Takes only a token signed in with an emailed one-time code. */
  protected override admitClaims(claims: Readonly<Record<string, unknown>>): boolean {
    const methods: readonly unknown[] = Array.isArray(claims.amr) ? claims.amr : [];
    return methods.some(
      (method) => typeof method === "string" && CONSOLE_SIGN_IN_METHODS.includes(method),
    );
  }
}
