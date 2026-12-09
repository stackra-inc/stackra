/**
 * Stackra file contract:
 * Purpose: `readIntegrationOptions`, the check `Integration({ ... })` runs when a class is declared: a written key of
 *          two snake_case parts when given (STA-1739), a provider code,
 *          a known category, known levels, a complete `auth` for its type, an http(s) base URL (or an https one with
 *          placeholders, or one `{field}` that is the whole URL), lowercase extra headers and OAuth token headers, known roles and connector kinds, well-formed
 *          rate limits, retries, timeout, an OAuth `auth.tokenTimeout` (a Duration up to five minutes, ADR 0260
 *          amendment 2026-12-09), circuit breaker, concurrency bulkhead, health schedule and webhooks. It returns the options to record, `multiple` defaulted.
 * Boundary: internal. A mistake here is the author's, so it throws a `TypeError` or `RangeError` on import, never a
 *           refusal. Placeholders are not resolved here: gen fails one that names no field
 *           (`integration_placeholder_unknown`), and the managed client refuses it at call time (https, or http only on an `.internal` host).
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 1, 6, 9, 10, 13 to 15); ADR 0305 (rule 2); STA-793 (headers, token placement);
 *                     owner D10 2026-10-28 (stackra-223): the lengths are `Duration`s; STA-1467 (`timeout`,
 *                     `circuitBreaker`, `concurrency`).
 */
import { backoffDelay, Duration, Enum } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";

import { AuthType } from "#core/enums/auth-type.enum";
import { ConnectionLevel } from "#core/enums/connection-level.enum";
import { ConnectorKind } from "#core/enums/connector-kind.enum";
import { IntegrationCategory } from "#core/enums/integration-category.enum";
import { IntegrationRole } from "#core/enums/integration-role.enum";
import { RateLimitScope } from "#core/enums/rate-limit-scope.enum";
import type { IntegrationOptions } from "#core/types/integration-options.type";

/** A provider code: lowercase words joined by `-` or `_`. */
const PROVIDER = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

/** A written Integration key: two snake_case parts (`connectors.stripe`). */
const KEY = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

/** The JWT algorithms the managed client signs with. */
const JWT_ALGORITHMS: ReadonlySet<string> = new Set(["HS256", "RS256", "ES256"]);

/** The algorithms a JWT bearer assertion is signed with: a private key, never a shared secret. */
const ASSERTION_ALGORITHMS: ReadonlySet<string> = new Set(["RS256", "ES256"]);

/** The HMAC hashes a webhook signature recipe may name. */
const HMAC_HASHES: ReadonlySet<string> = new Set(["SHA-1", "SHA-256", "SHA-512"]);

/** Throws a `TypeError` naming the option unless `ok`. */
function ensure(ok: boolean, option: string, needs: string): void {
  if (!ok) throw new TypeError(`Integration({ ${option} }) ${needs}`);
}

/** Whether `value` is a non-empty string. */
const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Whether `value` is an absolute http or https URL with no `{field}` placeholder (a parser accepts braces in a host). */
function isHttpUrl(value: unknown): boolean {
  if (!isText(value) || /[{}]/.test(value) || !URL.canParse(value)) return false;
  return ["http:", "https:"].includes(new URL(value).protocol);
}

/** Whether `value` is exactly one `{field}` (the whole URL comes from the credential set), or an https URL once each placeholder is filled (a per-region host). */
const isPlaceholderUrl = (value: unknown): boolean =>
  isText(value) &&
  (/^\{[A-Za-z_$][\w$]*\}$/.test(value) ||
    (/\{[A-Za-z_$][\w$]*\}/.test(value) &&
      value.startsWith("https://") &&
      isHttpUrl(value.replaceAll(/\{[A-Za-z_$][\w$]*\}/g, "placeholder"))));

/** Whether `value` is a lowercase HTTP header name. */
const isHeaderName = (value: unknown): boolean =>
  isText(value) && /^[a-z0-9!#$%&'*+.^_`|~-]+$/.test(value);

/** Whether `value` is a whole number from 1. */
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 1;

/** Reads an optional duration, so a malformed one (a raw `"5 minutes"`) throws its `RangeError` here. */
function checkDuration(value: Duration | undefined, positive = false): void {
  if (value === undefined) return;
  const milliseconds = Duration.toMilliseconds(value);
  if (Number.isNaN(milliseconds))
    throw new RangeError(
      `"${value}" is not a Duration: write Duration.seconds(1) or Duration.parse("1s")`,
    );
  if (milliseconds <= 0 && positive) throw new RangeError(`"${value}" must be longer than zero`);
}

/**
 * Checks `options` and returns what the kind registry records.
 *
 * @throws TypeError or RangeError naming the first option that is missing or malformed.
 * @example
 * readIntegrationOptions({ provider: "resend", category: IntegrationCategory.Email, levels: [], auth: { type: AuthType.None } });
 */
export function readIntegrationOptions(
  options: IntegrationOptions,
): Readonly<Record<string, unknown>> {
  const { provider, category, levels, auth } = options ?? ({} as IntegrationOptions);
  ensure(
    options?.key === undefined || (isText(options.key) && KEY.test(options.key)),
    "key",
    "needs two snake_case parts joined by a dot (`connectors.stripe`)",
  );
  ensure(
    isText(provider) && PROVIDER.test(provider),
    "provider",
    'needs a lowercase code such as "resend"',
  );
  ensure(
    Enum.values(IntegrationCategory).includes(category),
    "category",
    "needs an IntegrationCategory",
  );
  ensure(
    Array.isArray(levels) &&
      levels.every((level) => Enum.values(ConnectionLevel).includes(level)) &&
      new Set(levels).size === levels.length,
    "levels",
    "needs distinct ConnectionLevels",
  );
  ensure(Enum.values(AuthType).includes(auth?.type), "auth", "needs a type from AuthType");
  switch (auth.type) {
    case AuthType.ApiKey: {
      ensure(
        isText(auth.header) !== isText(auth.query),
        "auth",
        "of an API key names exactly one of header or query",
      );
      break;
    }
    case AuthType.Basic: {
      // RFC 7617 allows an empty password (an API key as the user name, Medusa and Stripe): only the user name is required.
      ensure(
        isText(auth.username) && typeof auth.password === "string",
        "auth",
        "of Basic needs a username and a password, which may be empty",
      );
      break;
    }
    case AuthType.Jwt: {
      ensure(
        JWT_ALGORITHMS.has(auth.algorithm) && isText(auth.key),
        "auth",
        "of a JWT needs an algorithm and a key",
      );
      checkDuration(auth.expiresIn, true);
      break;
    }
    case AuthType.OAuth2Code: {
      ensure(
        isHttpUrl(auth.authorizeUrl) &&
          isHttpUrl(auth.tokenUrl) &&
          isText(auth.clientId) &&
          Array.isArray(auth.scopes),
        "auth",
        "of an authorization code needs authorizeUrl, tokenUrl, clientId and scopes",
      );
      ensure(
        auth.revokeUrl === undefined || isHttpUrl(auth.revokeUrl),
        "auth",
        "needs revokeUrl to be a URL",
      );
      ensure(
        levels.length > 0,
        "levels",
        "of an authorization code integration needs a level to hold the tokens",
      );
      checkDuration(auth.refresh?.buffer);
      break;
    }
    case AuthType.OAuth2ClientCredentials: {
      ensure(
        isHttpUrl(auth.tokenUrl) && isText(auth.clientId) && isText(auth.clientSecret),
        "auth",
        "of client credentials needs tokenUrl, clientId and clientSecret",
      );
      checkDuration(auth.refresh?.buffer);
      break;
    }
    case AuthType.OAuth2JwtBearer: {
      ensure(
        isHttpUrl(auth.tokenUrl) &&
          isText(auth.key) &&
          isText(auth.issuer) &&
          (auth.algorithm === undefined || ASSERTION_ALGORITHMS.has(auth.algorithm)),
        "auth",
        "of a JWT bearer grant needs tokenUrl, key, issuer and an RS256 or ES256 algorithm",
      );
      checkDuration(auth.expiresIn, true);
      checkDuration(auth.refresh?.buffer);
      break;
    }
    case AuthType.None: {
      break;
    }
  }
  // The token endpoint's wait, when an OAuth integration sets one: above zero and at most five minutes (ADR 0260 O2).
  if ("tokenTimeout" in auth && auth.tokenTimeout !== undefined)
    ensure(
      isOutboundTimeout(auth.tokenTimeout),
      "auth",
      "tokenTimeout needs a Duration above zero and at most 5 minutes",
    );
  if ("token" in auth && auth.token !== undefined)
    ensure(
      (auth.token.header === undefined || isHeaderName(auth.token.header)) &&
        (auth.token.format === undefined ||
          (isText(auth.token.format) && auth.token.format.includes("{accessToken}"))),
      "auth",
      "token needs a lowercase header and a format with {accessToken}",
    );
  ensure(
    options.headers === undefined ||
      (typeof options.headers === "object" &&
        options.headers !== null &&
        Object.entries(options.headers).every(
          ([name, value]) => isHeaderName(name) && isText(value),
        )),
    "headers",
    "need lowercase names and text values",
  );
  ensure(
    options.requestBody === undefined || ["json", "form"].includes(options.requestBody),
    "requestBody",
    'needs "json" or "form"',
  );
  ensure(
    options.baseUrl === undefined ||
      isHttpUrl(options.baseUrl) ||
      isPlaceholderUrl(options.baseUrl),
    "baseUrl",
    "needs an http or https URL, an https URL with {field} placeholders, or one {field} for the whole URL",
  );
  ensure(
    options.roles === undefined ||
      (Array.isArray(options.roles) &&
        options.roles.every((role) => Enum.values(IntegrationRole).includes(role)) &&
        new Set(options.roles).size === options.roles.length),
    "roles",
    "needs distinct IntegrationRoles",
  );
  ensure(
    options.connectors === undefined ||
      (Array.isArray(options.connectors) &&
        options.connectors.length > 0 &&
        options.connectors.every((kind) => Enum.values(ConnectorKind).includes(kind)) &&
        (options.roles ?? []).includes(IntegrationRole.Connector)),
    "connectors",
    "needs ConnectorKinds and the connector role",
  );
  for (const limit of options.rateLimits ?? []) {
    ensure(
      isCount(limit?.requests) && Enum.values(RateLimitScope).includes(limit.by),
      "rateLimits",
      "need whole requests from 1 and a RateLimitScope",
    );
    checkDuration(limit.per, true);
  }
  ensure(
    options.retry?.attempts === undefined || isCount(options.retry.attempts),
    "retry",
    "needs attempts from 1",
  );
  checkDuration(options.retry?.base);
  checkDuration(options.retry?.max);
  // a bad curve, jitter or multiplier throws its RangeError here, not on the first retry
  if (options.retry !== undefined)
    backoffDelay({ base: Duration.seconds(1), max: Duration.seconds(1), ...options.retry }, 1);
  checkDuration(options.timeout, true);
  if (options.circuitBreaker !== undefined && options.circuitBreaker !== false) {
    ensure(
      typeof options.circuitBreaker === "object" &&
        options.circuitBreaker !== null &&
        (options.circuitBreaker.failureThreshold === undefined ||
          isCount(options.circuitBreaker.failureThreshold)) &&
        (options.circuitBreaker.by === undefined ||
          Enum.values(RateLimitScope).includes(options.circuitBreaker.by)),
      "circuitBreaker",
      "needs false, or a failureThreshold from 1, a cooldown and a RateLimitScope",
    );
    checkDuration(options.circuitBreaker.cooldown, true);
  }
  if (options.concurrency !== undefined) {
    ensure(
      typeof options.concurrency === "object" &&
        options.concurrency !== null &&
        isCount(options.concurrency.limit) &&
        (options.concurrency.queue === undefined ||
          (Number.isInteger(options.concurrency.queue) && options.concurrency.queue >= 0)),
      "concurrency",
      "needs a limit from 1 and a queue from 0",
    );
    checkDuration(options.concurrency.maxWait);
  }
  if (options.health !== undefined) {
    checkDuration(options.health.every, true);
    ensure(
      options.health.failAfter === undefined || isCount(options.health.failAfter),
      "health",
      "needs failAfter from 1",
    );
  }
  if (options.webhooks !== undefined) {
    ensure(
      isText(options.webhooks.scheme) &&
        isText(options.webhooks.secret) &&
        isText(options.webhooks.eventType?.path) &&
        (options.webhooks.eventId === undefined ||
          ("path" in options.webhooks.eventId
            ? isText(options.webhooks.eventId.path)
            : options.webhooks.eventId.parts.length > 0 &&
              options.webhooks.eventId.parts.every(
                (part) => isText(part.path) !== isText(part.header),
              ))),
      "webhooks",
      "need a scheme, a secret placeholder, an eventType path, and an eventId of one path or of parts that each name one path or one header",
    );
    const signature = options.webhooks.signature;
    if (signature !== undefined) {
      const timestamped = isText(signature.timestampHeader) || isText(signature.parts?.timestamp);
      ensure(
        isText(signature.header) &&
          HMAC_HASHES.has(signature.algorithm) &&
          ["hex", "base64"].includes(signature.encoding) &&
          (signature.secretEncoding === undefined ||
            ["utf8", "base64"].includes(signature.secretEncoding)) &&
          isText(signature.payload) &&
          signature.payload.includes("{body}") &&
          (!signature.payload.includes("{timestamp}") || timestamped) &&
          (!signature.payload.includes("{id}") || isText(signature.idHeader)) &&
          (signature.parts === undefined ||
            (isText(signature.parts.separator) &&
              isText(signature.parts.assign) &&
              isText(signature.parts.signature))) &&
          (signature.tolerance === undefined || timestamped),
        "webhooks",
        "signature needs a header, an HMAC hash, an encoding, a payload with {body}, and a timestamp for {timestamp} or a tolerance",
      );
      checkDuration(signature.tolerance, true);
    }
  }
  return { ...options, roles: options.roles ?? [], multiple: options.multiple ?? false };
}
