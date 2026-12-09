/**
 * Stackra file contract:
 * Purpose: unit tests of `InfisicalRunnerIdentitiesDriver`: it reads a safe credential file, logs in to the runner's
 *          vault with Universal Auth, answers the identity in the token the vault answered and revokes that token; it
 *          refuses a link, a group- or world-readable file, another user's file, a file that is not the credential,
 *          a refused login and a token naming no identity, and no refusal carries the client secret or the token.
 * Boundary: test only; the file system and the vault are fakes on the driver, so nothing is read from disk and no
 *           network call is made.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0523 (amendment of 2026-12-09); ADR 0173; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import type { RunwayRunner } from "#core/types/runway-runner.type";
import { InfisicalRunnerIdentitiesDriver } from "#node/drivers/infisical-runner-identities.driver";

/** The pinned id of the box's vault identity. */
const IDENTITY = "4f6c2a52-8a1e-4f43-9a55-0e6b7e1c2d3f";

/** A client secret no message may ever carry. */
const SECRET = "secret-value-never-printed";

/** The build box as runway.yaml lists it. */
const RUNNER: RunwayRunner = {
  key: "build-box",
  vault: "https://vault.figentra.com/",
  identityId: IDENTITY,
  identityName: "tanel-build-runway",
  credentials: "/etc/stackra/runner/universal-auth.json",
  environments: ["staging"],
};

/** An unsigned JWT whose payload is `claims`: the driver reads it, never checks it. */
const token = (claims: Record<string, unknown>) =>
  `e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;

/** A driver over a fake file and a fake vault; records each request's URL and body. */
function driver(options: {
  readonly mode?: number;
  readonly uid?: number;
  readonly link?: boolean;
  readonly text?: string;
  readonly login?: { status: number; body: Record<string, unknown> };
}) {
  const requests: { url: string; body: unknown }[] = [];
  const reads: string[] = [];
  const identities = new InfisicalRunnerIdentitiesDriver();
  identities.uid = () => 1000;
  identities.stat = async () => ({
    isFile: options.link !== true,
    isSymbolicLink: options.link === true,
    mode: options.mode ?? 0o600,
    uid: options.uid ?? 1000,
  });
  identities.read = async (path) => {
    reads.push(path);
    return options.text ?? JSON.stringify({ clientId: "client-id", clientSecret: SECRET });
  };
  identities.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const body: unknown = init?.body === undefined ? undefined : JSON.parse(String(init.body));
    requests.push({ url: String(url), body });
    const answer = String(url).endsWith("/login")
      ? (options.login ?? {
          status: 200,
          body: { accessToken: token({ identityId: IDENTITY }), tokenType: "Bearer" },
        })
      : { status: 200, body: { message: "revoked" } };
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  }) as typeof fetch;
  return { identities, requests, reads };
}

/** The message `vouch` refuses with, after checking it carries no secret. */
async function refusal(identities: InfisicalRunnerIdentitiesDriver): Promise<string> {
  const failure = await identities.vouch(RUNNER).then(
    () => undefined,
    (error: unknown) => error as Error,
  );
  expect(failure).toBeInstanceOf(Error);
  expect(failure?.message).not.toContain(SECRET);
  expect(failure?.message).not.toContain("e30.");
  return failure?.message ?? "";
}

describe("InfisicalRunnerIdentitiesDriver", () => {
  it("logs in with the file's credential, answers the vouched identity and revokes the token", async () => {
    const { identities, requests } = driver({});
    await expect(identities.vouch(RUNNER)).resolves.toEqual({ identityId: IDENTITY });
    expect(requests.map((request) => request.url)).toEqual([
      "https://vault.figentra.com/api/v1/auth/universal-auth/login",
      "https://vault.figentra.com/api/v1/auth/token/revoke",
    ]);
    expect(requests[0]?.body).toEqual({ clientId: "client-id", clientSecret: SECRET });
    expect(requests[1]?.body).toEqual({ accessToken: token({ identityId: IDENTITY }) });
  });

  it("accepts a root-owned 0400 file", async () => {
    const { identities } = driver({ mode: 0o400, uid: 0 });
    await expect(identities.vouch(RUNNER)).resolves.toEqual({ identityId: IDENTITY });
  });

  it("refuses an unsafe file before reading it or calling the vault", async () => {
    for (const unsafe of [{ mode: 0o640 }, { mode: 0o604 }, { link: true }, { uid: 1001 }]) {
      const { identities, requests, reads } = driver(unsafe);
      expect(await refusal(identities)).toMatch(
        /universal-auth\.json (is readable by others|is not a regular file|is owned by another user)/,
      );
      expect(reads).toEqual([]);
      expect(requests).toEqual([]);
    }
  });

  it("refuses a missing file as another machine", async () => {
    const { identities, requests } = driver({});
    identities.stat = async () => {
      throw new Error("ENOENT");
    };
    expect(await refusal(identities)).toContain("this is not that runner");
    expect(requests).toEqual([]);
  });

  it("refuses a file that is not the credential, without quoting it", async () => {
    const { identities } = driver({ text: `{ "clientSecret": "${SECRET}"` });
    expect(await refusal(identities)).toContain("is not JSON");
    const missing = driver({ text: JSON.stringify({ clientSecret: SECRET }) });
    expect(await refusal(missing.identities)).toContain(
      'does not hold { "clientId", "clientSecret" }',
    );
  });

  it("refuses a login the vault refuses, naming the status and never the secret", async () => {
    const { identities, requests } = driver({
      login: { status: 401, body: { message: "Invalid credentials" } },
    });
    expect(await refusal(identities)).toContain("HTTP 401 (Invalid credentials)");
    expect(requests).toHaveLength(1);
  });

  it("refuses a token that names no identity, after revoking it", async () => {
    const { identities, requests } = driver({
      login: {
        status: 200,
        body: { accessToken: token({ authTokenType: "identityAccessToken" }) },
      },
    });
    expect(await refusal(identities)).toContain("answered no machine identity");
    expect(requests.map((request) => request.url.split("/").at(-1))).toEqual(["login", "revoke"]);
  });
});
