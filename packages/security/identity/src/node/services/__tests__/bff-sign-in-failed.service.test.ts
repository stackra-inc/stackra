/**
 * Stackra file contract:
 * Purpose: unit tests of `BffService`'s failed sign-in record (STA-3966): every `SignInFailureReason` the callback can
 *          reach writes one `identity.sign_in.failed@1` audit entry (`refused`, code `sign_in_<reason>`) holding the
 *          reason and no code, state, nonce or token, one warn log `identity_sign_in_failed` with the reason, and adds
 *          one to the counter `identity.sign_in.failed` labelled `reason` only; a provider outage and a failed
 *          handover also answer `sign_in_retry=1`; the answer is unchanged when no port is bound, when no container is
 *          given and when the audit store fails.
 * Boundary: test only; `fetch` is stubbed as the provider, `IdpAdmin` is the memory driver and the container is a
 *           stand-in that binds a recording logger, metrics and audit trail, so nothing reaches a network or a store.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3966; ADR 0212 (audit); OpenID Connect Core 3.1.3.7.
 */
import { AuditTrail } from "@stackra/actions/contracts";
import type { AuditEntry } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { Logger, Metrics } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BffConfig } from "#config/bff.config";
import { IdentityConfig } from "#config/identity.config";
import { IDENTITY_CLAIMS } from "#core/constants/identity-claims.constant";
import { SIGN_IN_FAILED } from "#core/constants/sign-in-failed.constant";
import { SIGN_IN_FAILED_AUDIT_KEY } from "#core/constants/sign-in-failed-audit-key.constant";
import { SIGN_IN_FAILED_METRIC } from "#core/constants/sign-in-failed-metric.constant";
import { MemoryIdpAdminDriver } from "#core/drivers/memory-idp-admin.driver";
import { SignInFailureReason } from "#core/enums/sign-in-failure-reason.enum";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { BffService } from "#node/services/bff.service";
import type { BffFlow } from "#node/types/bff-flow.type";
import type { BffSession } from "#node/types/bff-session.type";

const ISSUER = "https://id.acme.example";

const CLIENT_ID = "312909075212468632";

const API = "https://api.acme.example/api/auth";

const APP = "https://console.acme.example";

/** The code every callback here carries; it must never reach a record. */
const CODE = "code-sekret-42";

/** The provider's discovery document. */
const DISCOVERY = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/oauth/v2/authorize`,
  token_endpoint: `${ISSUER}/oauth/v2/token`,
};

/** The base64url JSON of one JWT part. */
function part(value: unknown): string {
  return base64UrlOf(new TextEncoder().encode(JSON.stringify(value)));
}

/** An unsigned JWT with `payload`. */
function jwt(payload: unknown): string {
  return `${part({ alg: "RS256" })}.${part(payload)}.signature`;
}

/** Valid ID token claims for `nonce`, with `claims` over them. */
function idToken(nonce: string, claims: Record<string, unknown> = {}): string {
  return jwt({
    iss: ISSUER,
    aud: [CLIENT_ID],
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce,
    sid: "ses_1",
    [IDENTITY_CLAIMS.userId]: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3",
    email: "rana@acme.example",
    ...claims,
  });
}

/** Stubs `fetch` as the provider; `token` answers the token endpoint (or throws, as a network failure). */
function stubProvider(token: () => Response): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      if (request.url === `${ISSUER}/.well-known/openid-configuration`)
        return Response.json(DISCOVERY);
      if (request.url === DISCOVERY.token_endpoint) return token();
      return new Response(null, { status: 404 });
    }),
  );
}

/** The secret store holding the BFF's client secret and cookie key. */
const SECRETS = new (class extends SecretStore {
  get(name: string): string | undefined {
    if (name === "IDENTITY_BFF_CLIENT_SECRET") return "client-secret";
    if (name === "IDENTITY_BFF_COOKIE_KEY") return "k".repeat(40);
    return undefined;
  }
})();

/** A logger that keeps every warn and error line. */
class LinesLoggerDriver extends Driver(Logger) {
  readonly lines: { level: string; event: string; fields: Record<string, unknown> }[] = [];

  debug(): void {}

  info(): void {}

  warn(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "warn", event, fields });
  }

  error(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "error", event, fields });
  }
}

/** Metrics that keep every counter add. */
class ListMetricsDriver extends Driver(Metrics) {
  readonly counters: { name: string; delta: number; attributes: unknown }[] = [];

  counter(name: string, delta: number, attributes?: unknown): void {
    this.counters.push({ name, delta, attributes });
  }

  histogram(): void {}

  gauge(): void {}
}

/** An audit trail that keeps its entries. */
class ListAuditTrailDriver extends Driver(AuditTrail) {
  readonly entries: AuditEntry[] = [];

  async record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

/** A container that binds `bound` (by port) and nothing else. */
function containerOf(bound: Map<AnyClass, object>): Container {
  return {
    has: (port: AnyClass) => bound.has(port),
    get: (port: AnyClass) => {
      const value = bound.get(port);
      if (value === undefined) throw new Error("unbound");
      return value;
    },
  } as unknown as Container;
}

/** A base service whose hooks a test may override. */
class HookedBffService extends BffService {
  takes = true;

  hands: (() => Promise<Response>) | undefined;

  protected override admitClaims(claims: Readonly<Record<string, unknown>>): boolean {
    return this.takes && super.admitClaims(claims);
  }

  protected override completed(
    flow: BffFlow,
    session: BffSession,
    clearFlow: string,
  ): Promise<Response> {
    return this.hands === undefined ? super.completed(flow, session, clearFlow) : this.hands();
  }
}

/** A service with the recording ports bound (or none, or no container at all). */
function setup(binding: "all" | "none" | "absent" = "all") {
  const logger = new LinesLoggerDriver();
  const metrics = new ListMetricsDriver();
  const audit = new ListAuditTrailDriver();
  const bound = new Map<AnyClass, object>(
    binding === "all"
      ? [
          [Logger, logger],
          [Metrics, metrics],
          [AuditTrail, audit],
        ]
      : [],
  );
  const service = new HookedBffService(
    buildConfig(IdentityConfig, { values: { issuer: ISSUER, clientId: CLIENT_ID } }),
    buildConfig(BffConfig, {
      values: { redirectUri: `${API}/callback`, returnOrigins: [APP] },
      secrets: SECRETS,
    }),
    new MemoryIdpAdminDriver(),
    binding === "absent" ? undefined : containerOf(bound),
  );
  return { service, logger, metrics, audit };
}

/** What one sign-in sent to the provider and answered back. */
interface Attempt {
  readonly response: Response;
  readonly state: string;
  readonly nonce: string;
}

/**
 * Runs login, then the callback with the query `answer(state)` and the sign-in cookie (dropped when `withFlow` is
 * false); `nonce` receives the nonce the provider was sent, before the token endpoint is called.
 */
async function signIn(
  service: BffService,
  answer: (state: string) => string,
  withFlow = true,
  nonce: { value: string } = { value: "" },
): Promise<Attempt> {
  const login = await service.handle(new Request(`${API}/login?returnTo=%2Fsettings`));
  const authorize = new URL(login.headers.get("location") ?? "");
  const state = authorize.searchParams.get("state") ?? "";
  nonce.value = authorize.searchParams.get("nonce") ?? "";
  const flow = (login.headers.getSetCookie()[0] ?? "").split(";")[0] ?? "";
  const response = await service.handle(
    new Request(`${API}/callback?${answer(state)}`, withFlow ? { headers: { cookie: flow } } : {}),
  );
  return { response, state, nonce: nonce.value };
}

/** The ordinary callback query: the code and this browser's state. */
const ANSWERED = (state: string) => `code=${CODE}&state=${state}`;

/** Runs one sign-in whose token endpoint answers an ID token with `claims` over the valid ones. */
async function signInWithClaims(service: BffService, claims: Record<string, unknown>) {
  const nonce = { value: "" };
  let token = "";
  stubProvider(() => {
    token = idToken(nonce.value, claims);
    return Response.json({ id_token: token });
  });
  const attempt = await signIn(service, ANSWERED, true, nonce);
  return { ...attempt, token };
}

/** Asserts the one audit entry, warn line and counter of `reason`, and that none holds `secrets`. */
function expectRecorded(
  context: ReturnType<typeof setup>,
  reason: SignInFailureReason,
  secrets: readonly string[],
): void {
  const retryable =
    reason === SignInFailureReason.ProviderUnavailable ||
    reason === SignInFailureReason.CompletionFailed;
  expect(context.audit.entries).toHaveLength(1);
  const [entry] = context.audit.entries;
  expect(entry).toMatchObject({
    call: { key: SIGN_IN_FAILED_AUDIT_KEY, kind: "action", actor: { id: "anon_sign_in" } },
    outcome: "refused",
    code: `sign_in_${reason}`,
    fields: { reason, retryable },
  });
  expect(context.metrics.counters).toEqual([
    { name: SIGN_IN_FAILED_METRIC, delta: 1, attributes: { reason } },
  ]);
  const warns = context.logger.lines.filter((line) => line.level === "warn");
  expect(warns).toHaveLength(1);
  expect(warns[0]).toMatchObject({ event: SIGN_IN_FAILED, fields: { reason, retryable } });
  const written = JSON.stringify({
    entry: { ...entry, call: { ...entry?.call, type: undefined } },
    lines: context.logger.lines,
    counters: context.metrics.counters,
  });
  for (const secret of secrets.filter((value) => value !== ""))
    expect(written).not.toContain(secret);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BffService failed sign-in record", () => {
  it("records a callback without the sign-in cookie as flow_missing", async () => {
    stubProvider(() => Response.json({}));
    const context = setup();
    const { response, state } = await signIn(context.service, ANSWERED, false);
    expect(response.headers.get("location")).toBe(`${APP}/?sign_in_error=1`);
    expectRecorded(context, SignInFailureReason.FlowMissing, [CODE, state]);
  });

  it("records another state as state_mismatch, before any provider error", async () => {
    stubProvider(() => Response.json({}));
    const context = setup();
    const { response, state, nonce } = await signIn(
      context.service,
      () => `error=access_denied&state=forged-state`,
    );
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
    expectRecorded(context, SignInFailureReason.StateMismatch, [state, nonce, "forged-state"]);
  });

  it("records a provider error as provider_denied", async () => {
    stubProvider(() => Response.json({}));
    const context = setup();
    const { response, state } = await signIn(
      context.service,
      (value) => `error=access_denied&state=${value}`,
    );
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
    expectRecorded(context, SignInFailureReason.ProviderDenied, [state]);
  });

  it("records a callback without a code as code_missing", async () => {
    stubProvider(() => Response.json({}));
    const context = setup();
    const { state } = await signIn(context.service, (value) => `state=${value}`);
    expectRecorded(context, SignInFailureReason.CodeMissing, [state]);
  });

  it("records a refused code as code_refused", async () => {
    stubProvider(() => Response.json({ error: "invalid_grant" }, { status: 400 }));
    const context = setup();
    const { response, state, nonce } = await signIn(context.service, ANSWERED);
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
    expectRecorded(context, SignInFailureReason.CodeRefused, [CODE, state, nonce]);
    expect(context.logger.lines[0]?.fields).toMatchObject({ status: 400 });
  });

  it("records an answer without an ID token as code_refused", async () => {
    stubProvider(() => Response.json({ access_token: "access-sekret" }));
    const context = setup();
    const { state } = await signIn(context.service, ANSWERED);
    expectRecorded(context, SignInFailureReason.CodeRefused, [CODE, state, "access-sekret"]);
  });

  it.each([
    ["a server error", () => new Response(null, { status: 503 })],
    ["a throttle", () => new Response(null, { status: 429 })],
    [
      "a network failure",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("records %s as a retryable provider_unavailable", async (_case, token) => {
    stubProvider(token);
    const context = setup();
    const { response, state, nonce } = await signIn(context.service, ANSWERED);
    expect(response.headers.get("location")).toBe(
      `${APP}/settings?sign_in_error=1&sign_in_retry=1`,
    );
    expect(
      response.headers.getSetCookie().some((c) => c.startsWith("__Host-stackra_session=")),
    ).toBe(false);
    expectRecorded(context, SignInFailureReason.ProviderUnavailable, [CODE, state, nonce]);
  });

  it("records an unreadable ID token as token_unreadable", async () => {
    stubProvider(() => Response.json({ id_token: "not-a-jwt-sekret" }));
    const context = setup();
    const { state } = await signIn(context.service, ANSWERED);
    expectRecorded(context, SignInFailureReason.TokenUnreadable, [CODE, state, "not-a-jwt-sekret"]);
  });

  it.each([
    [SignInFailureReason.IssuerMismatch, { iss: "https://evil.example" }],
    [SignInFailureReason.AudienceMismatch, { aud: "other-client" }],
    [SignInFailureReason.Expired, { exp: 1 }],
    [SignInFailureReason.NonceMismatch, { nonce: "other-nonce" }],
    [SignInFailureReason.SessionIdMissing, { sid: undefined }],
  ])("records an ID token refused as %s", async (reason, claims) => {
    const context = setup();
    const { response, state, nonce, token } = await signInWithClaims(context.service, claims);
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
    expectRecorded(context, reason, [CODE, state, nonce, token]);
  });

  it("records a token the surface does not take as surface_refused", async () => {
    const context = setup();
    context.service.takes = false;
    const { state, nonce, token } = await signInWithClaims(context.service, {});
    expectRecorded(context, SignInFailureReason.SurfaceRefused, [CODE, state, nonce, token]);
  });

  it("records a failed handover as a retryable completion_failed", async () => {
    const context = setup();
    context.service.hands = () => Promise.reject(new Error("code store down"));
    const { response, state, nonce, token } = await signInWithClaims(context.service, {});
    expect(response.headers.get("location")).toBe(
      `${APP}/settings?sign_in_error=1&sign_in_retry=1`,
    );
    expectRecorded(context, SignInFailureReason.CompletionFailed, [CODE, state, nonce, token]);
    expect(context.logger.lines[0]?.fields).toMatchObject({ error: "Error" });
  });

  it("records nothing for a successful sign-in", async () => {
    const context = setup();
    const { response } = await signInWithClaims(context.service, {});
    expect(response.headers.get("location")).toBe(`${APP}/settings`);
    expect(context.audit.entries).toHaveLength(0);
    expect(context.metrics.counters).toHaveLength(0);
    expect(context.logger.lines).toHaveLength(0);
  });

  it.each(["none", "absent"] as const)("answers the same with %s ports bound", async (binding) => {
    stubProvider(() => Response.json({}));
    const { service } = setup(binding);
    const { response } = await signIn(service, () => "code=x&state=forged");
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
  });

  it("answers the same and logs an error when the audit store fails", async () => {
    stubProvider(() => Response.json({}));
    const context = setup();
    vi.spyOn(context.audit, "record").mockRejectedValue(new Error("audit down"));
    const { response } = await signIn(context.service, () => "code=x&state=forged");
    expect(response.headers.get("location")).toBe(`${APP}/settings?sign_in_error=1`);
    expect(context.metrics.counters).toHaveLength(1);
    expect(context.logger.lines.map((line) => line.level)).toEqual(["warn", "error"]);
    expect(context.logger.lines[1]).toMatchObject({
      event: SIGN_IN_FAILED,
      fields: { reason: SignInFailureReason.StateMismatch, audit: "failed" },
    });
  });
});
