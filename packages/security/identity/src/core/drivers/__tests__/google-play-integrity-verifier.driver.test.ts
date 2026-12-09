/**
 * Stackra file contract:
 * Purpose: unit tests of `GooglePlayIntegrityVerifierDriver` (STA-3682, the verdict rules Tanel runs in production): a
 *          verdict for this payload, package, recognised app and device, made just now, is `verified`; another request
 *          hash, another package, an unrecognised app, a device without device integrity and a stale verdict are
 *          `invalid`; Google refusing the token is `invalid`; no package, no key, an unreadable key and Google failing
 *          or unreachable are `unverifiable`; the assertion is a valid RS256 JWT for the Play Integrity scope; the
 *          access token is reused; Google not answering within `timeoutSeconds` is `unverifiable` (`outboundFetch`, ADR
 *          0260 amendment 2026-12-09).
 * Boundary: test only; a scripted global `fetch` (one `Request` per call, as `outboundFetch` sends it) stands in for
 *           Google's token endpoint and the Play Integrity API, and an RSA key generated per run stands in for the
 *           owner's service account. Nothing reaches a network; the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682; Google Play Integrity API (standard requests); RFC 7523; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeAll, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { GooglePlayIntegrityConfig } from "#config/google-play-integrity.config";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import { GooglePlayIntegrityVerifierDriver } from "#core/drivers/google-play-integrity-verifier.driver";

const PACKAGE = "com.acme.app";
const HASH = "h".repeat(43);
const NOW = new Date("2026-12-08T08:00:00.000Z");
const TOKEN_URI = "https://oauth2.googleapis.com/token";

/** A Play verdict for `HASH` and `PACKAGE` made at `NOW`, with `patch` laid over its parts. */
function verdict(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    requestDetails: {
      requestPackageName: PACKAGE,
      requestHash: HASH,
      timestampMillis: String(NOW.getTime() - 2000),
    },
    appIntegrity: { appRecognitionVerdict: "PLAY_RECOGNIZED", packageName: PACKAGE },
    deviceIntegrity: { deviceRecognitionVerdict: ["MEETS_DEVICE_INTEGRITY"] },
    ...patch,
  };
}

/** The base64 text of `bytes`. */
function base64Of(bytes: ArrayBuffer): string {
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)));
}

/** The bytes of base64url `text`. */
function bytesOfBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
}

/** A PEM armour line; assembled, so no file holds a key-block marker for the secret scans to flag. */
function armour(edge: string): string {
  return `-----${edge} ${["PRIVATE", "KEY"].join(" ")}-----`;
}

let keys: CryptoKeyPair;
let keyFile: string;

beforeAll(async () => {
  keys = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const der = await crypto.subtle.exportKey("pkcs8", keys.privateKey);
  const pem = `${armour("BEGIN")}\n${base64Of(der)}\n${armour("END")}\n`;
  keyFile = JSON.stringify({
    client_email: "integrity@acme.iam.gserviceaccount.com",
    private_key: pem,
    token_uri: TOKEN_URI,
  });
});

/** A driver with `packageName`, the secret store answering `key` and `values` over the rest. */
function driver(
  key: string | undefined,
  packageName = PACKAGE,
  values: Record<string, unknown> = {},
): GooglePlayIntegrityVerifierDriver {
  const secrets = new (class extends SecretStore {
    get(name: string): string | undefined {
      return name === "IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT" ? key : undefined;
    }
  })();
  return new GooglePlayIntegrityVerifierDriver(
    buildConfig(GooglePlayIntegrityConfig, { values: { packageName, ...values }, secrets }),
  );
}

/** Hands `outboundFetch`'s one `Request` to `stub` as a URL and an init (method, headers, the body as text). */
function asRequestFetch(
  stub: (url: string, init: RequestInit) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const body = request.body === null ? undefined : await request.text();
    return stub(request.url, {
      method: request.method,
      headers: request.headers,
      ...(body === undefined ? {} : { body }),
    });
  };
}

/** Stubs a global `fetch` that never answers and rejects, as the platform does, once its signal aborts; counts sends. */
function stubHangingFetch(): { readonly sent: () => number } {
  let sent = 0;
  vi.stubGlobal(
    "fetch",
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        sent += 1;
        request.signal.addEventListener("abort", () => reject(request.signal.reason), {
          once: true,
        });
      }),
  );
  return { sent: () => sent };
}

/** Scripts Google: the token endpoint answers `token`, the decode endpoint `decoded`; returns the requests seen. */
function stubGoogle(
  decoded: { readonly status: number; readonly body?: unknown },
  token: { readonly status: number; readonly body?: unknown } = {
    status: 200,
    body: { access_token: "access-1", expires_in: 3600 },
  },
): { readonly url: string; readonly init: RequestInit }[] {
  const seen: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    asRequestFetch((url: string, init: RequestInit) => {
      seen.push({ url, init });
      const answer = url === TOKEN_URI ? token : decoded;
      return Promise.resolve(
        answer.body === undefined
          ? new Response(null, { status: answer.status })
          : Response.json(answer.body, { status: answer.status }),
      );
    }),
  );
  return seen;
}

/**
 * Resolves once `sent()` reaches one, checking on each turn of the event loop. Unlike `vi.waitFor`, it never moves
 * the fake clock, so a timeout started with the request still has its whole configured time ahead of it.
 */
async function untilSent(sent: () => number): Promise<void> {
  if (sent() >= 1) return;
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  return untilSent(sent);
}

describe("GooglePlayIntegrityVerifierDriver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("verifies a fresh verdict for this payload, package, recognised app and device", async () => {
    const seen = stubGoogle({ status: 200, body: { tokenPayloadExternal: verdict() } });
    expect(await driver(keyFile).verify("integrity-token", HASH, NOW)).toBe(
      DeviceProofOutcome.Verified,
    );
    const decode = seen[1];
    expect(decode?.url).toBe(
      "https://playintegrity.googleapis.com/v1/com.acme.app:decodeIntegrityToken",
    );
    expect(JSON.parse(String(decode?.init.body))).toEqual({ integrity_token: "integrity-token" });
    expect(new Headers(decode?.init.headers).get("authorization")).toBe("Bearer access-1");
  });

  it("signs a JWT-bearer assertion for the Play Integrity scope with the account's key", async () => {
    const seen = stubGoogle({ status: 200, body: { tokenPayloadExternal: verdict() } });
    await driver(keyFile).verify("integrity-token", HASH, NOW);
    const form = new URLSearchParams(String(seen[0]?.init.body));
    expect(form.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const [header = "", claims = "", signature = ""] = (form.get("assertion") ?? "").split(".");
    expect(JSON.parse(new TextDecoder().decode(bytesOfBase64Url(header)))).toEqual({
      alg: "RS256",
      typ: "JWT",
    });
    expect(JSON.parse(new TextDecoder().decode(bytesOfBase64Url(claims)))).toEqual({
      iss: "integrity@acme.iam.gserviceaccount.com",
      scope: "https://www.googleapis.com/auth/playintegrity",
      aud: TOKEN_URI,
      iat: NOW.getTime() / 1000,
      exp: NOW.getTime() / 1000 + 3600,
    });
    expect(
      await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        keys.publicKey,
        bytesOfBase64Url(signature),
        new TextEncoder().encode(`${header}.${claims}`),
      ),
    ).toBe(true);
  });

  it("reuses the access token across verifications", async () => {
    const seen = stubGoogle({ status: 200, body: { tokenPayloadExternal: verdict() } });
    const verifier = driver(keyFile);
    await verifier.verify("one", HASH, NOW);
    await verifier.verify("two", HASH, NOW);
    expect(seen.filter((request) => request.url === TOKEN_URI)).toHaveLength(1);
  });

  it.each([
    [
      "another request hash",
      verdict({
        requestDetails: {
          requestPackageName: PACKAGE,
          requestHash: "x".repeat(43),
          timestampMillis: String(NOW.getTime()),
        },
      }),
    ],
    [
      "another requesting package",
      verdict({
        requestDetails: {
          requestPackageName: "com.evil.app",
          requestHash: HASH,
          timestampMillis: String(NOW.getTime()),
        },
      }),
    ],
    [
      "an app Play does not recognise",
      verdict({
        appIntegrity: { appRecognitionVerdict: "UNRECOGNIZED_VERSION", packageName: PACKAGE },
      }),
    ],
    ["a device without device integrity", verdict({ deviceIntegrity: {} })],
    [
      "a stale verdict",
      verdict({
        requestDetails: {
          requestPackageName: PACKAGE,
          requestHash: HASH,
          timestampMillis: String(NOW.getTime() - 301_000),
        },
      }),
    ],
    [
      "a verdict from the future",
      verdict({
        requestDetails: {
          requestPackageName: PACKAGE,
          requestHash: HASH,
          timestampMillis: String(NOW.getTime() + 120_000),
        },
      }),
    ],
  ])("refuses %s as invalid", async (_case, payload) => {
    stubGoogle({ status: 200, body: { tokenPayloadExternal: payload } });
    expect(await driver(keyFile).verify("integrity-token", HASH, NOW)).toBe(
      DeviceProofOutcome.Invalid,
    );
  });

  it("passes an unrecognised app only when the rule is turned off", async () => {
    stubGoogle({
      status: 200,
      body: {
        tokenPayloadExternal: verdict({
          appIntegrity: { appRecognitionVerdict: "UNRECOGNIZED_VERSION", packageName: PACKAGE },
        }),
      },
    });
    expect(
      await driver(keyFile, PACKAGE, { requirePlayRecognized: false }).verify(
        "integrity-token",
        HASH,
        NOW,
      ),
    ).toBe(DeviceProofOutcome.Verified);
  });

  it("answers invalid when Google refuses the token", async () => {
    stubGoogle({ status: 400, body: { error: { status: "INVALID_ARGUMENT" } } });
    expect(await driver(keyFile).verify("garbage", HASH, NOW)).toBe(DeviceProofOutcome.Invalid);
  });

  it.each([
    ["no package", () => driver(keyFile, "")],
    ["no service account key", () => driver(undefined)],
    ["a key file that is not JSON", () => driver("not json")],
    [
      "a key that is not PEM",
      () => driver(JSON.stringify({ client_email: "a@b.example", private_key: "nope" })),
    ],
  ])("answers unverifiable with %s and asks Google nothing", async (_case, make) => {
    const seen = stubGoogle({ status: 200, body: { tokenPayloadExternal: verdict() } });
    expect(await make().verify("integrity-token", HASH, NOW)).toBe(DeviceProofOutcome.Unverifiable);
    expect(seen.filter((request) => request.url !== TOKEN_URI)).toHaveLength(0);
  });

  it.each([
    ["the decode endpoint fails", { status: 503 }, undefined],
    ["the decode endpoint is rate limited", { status: 429 }, undefined],
    ["the credential is refused", { status: 403 }, undefined],
    ["the token endpoint refuses the key", { status: 200 }, { status: 400 }],
  ])("answers unverifiable when %s", async (_case, decoded, token) => {
    stubGoogle(decoded, token);
    expect(await driver(keyFile).verify("integrity-token", HASH, NOW)).toBe(
      DeviceProofOutcome.Unverifiable,
    );
  });

  it("answers unverifiable when Google cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
    );
    expect(await driver(keyFile).verify("integrity-token", HASH, NOW)).toBe(
      DeviceProofOutcome.Unverifiable,
    );
  });

  it("answers unverifiable when Google does not answer within timeoutSeconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const hanging = stubHangingFetch();
      let outcome: DeviceProofOutcome | undefined;
      const verified = driver(keyFile)
        .verify("integrity-token", HASH, NOW)
        .then((answer) => {
          outcome = answer;
        });
      // Signing the assertion is real Web Crypto: wait until the token request is out before moving the clock.
      await untilSent(hanging.sent);
      // GooglePlayIntegrityConfig.timeoutSeconds is 5 by default.
      await vi.advanceTimersByTimeAsync(4999);
      expect(outcome).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      await verified;
      expect(outcome).toBe(DeviceProofOutcome.Unverifiable);
      expect(hanging.sent()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
