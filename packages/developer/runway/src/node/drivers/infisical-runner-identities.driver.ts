/**
 * Stackra file contract:
 * Purpose: `InfisicalRunnerIdentitiesDriver`, the `infisical-universal-auth` driver of the `RunnerIdentities` port
 *          (ADR 0523 amendment of 2026-12-09, STA-3856): reads the runner's Universal Auth credential from its file on
 *          the machine, logs in to the runner's self-hosted vault (Infisical) with it, reads the machine identity the
 *          vault put in the access token it answered, and revokes that token at once.
 * Boundary: the credential file must be a regular file (not a link), owned by this process's user or root, with no
 *           group or other permission bit (0600 or 0400): anything else is refused before it is read, so a copy left
 *           readable on a shared machine proves nothing. The client secret goes only into the login request body; the
 *           access token only into the revocation body. Neither is returned, logged or put in an error: `requestJson`
 *           errors carry the step, the status and the vault's message. The token is trusted because it came straight
 *           from the pinned https vault in answer to this login, as an introspection answer would; its signature is
 *           the vault's own secret and is not checked here. Which machines the credential works from is the vault's
 *           rule (Universal Auth trusted IPs: the box's address only), which the runbook sets up.
 * Runtime: node
 * Governing contract: ADR 0523 (amendment of 2026-12-09); ADR 0173 (no secret is an argument or a log line); ADR 0294
 *                     R3 and ADR 0305 rule 3 (the `Driver(Port)` base); the owner's ruling of 2026-12-05 (self-hosted
 *                     Infisical); STA-3856.
 */
import { lstat, readFile } from "node:fs/promises";

import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { RunnerIdentities } from "#core/ports/runner-identities.port";
import type { RunnerIdentity } from "#core/types/runner-identity.type";
import type { RunwayRunner } from "#core/types/runway-runner.type";
import { RUNWAY_RUNNER_PROOF } from "#node/constants/runway-runner-proof.constant";
import { requestJson } from "#node/functions/request-json.function";

/** What the driver needs to know about the credential file before it reads it. */
type FileFacts = {
  /** A regular file, not a symbolic link, a folder or a device. */
  readonly isFile: boolean;
  /** Whether it is a symbolic link (refused: the link could point anywhere). */
  readonly isSymbolicLink: boolean;
  /** Its permission bits. */
  readonly mode: number;
  /** Its owner's uid. */
  readonly uid: number;
};

/** The payload of a JWT, decoded without checking its signature (the caller trusts where it came from). */
function payloadOf(token: string): Record<string, unknown> | undefined {
  const [, body] = token.split(".");
  if (body === undefined || body === "") return undefined;
  try {
    const value: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The runner's vault (Infisical) vouching for this machine through its Universal Auth machine identity.
 *
 * @example
 * const identities = new InfisicalRunnerIdentitiesDriver();
 * const { identityId } = await identities.vouch(runner); // the id the vault answered, compared by `proveRunner`
 */
export class InfisicalRunnerIdentitiesDriver extends Driver(RunnerIdentities) {
  /** The driver's name. */
  readonly driver: string = "infisical-universal-auth";

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The credential file's facts, without following a link; a test replaces it. */
  stat: (path: string) => Promise<FileFacts> = async (path) => {
    const facts = await lstat(path);
    return {
      isFile: facts.isFile(),
      isSymbolicLink: facts.isSymbolicLink(),
      mode: facts.mode,
      uid: facts.uid,
    };
  };

  /** The credential file's text; a test replaces it. */
  read: (path: string) => Promise<string> = async (path) => readFile(path, "utf8");

  /** This process's uid (`undefined` where the platform has none); a test replaces it. */
  uid: () => number | undefined = () => process.getuid?.();

  /**
   * Logs in with the runner's credential and answers the identity the vault vouched for.
   *
   * @throws RunwayUnresolvedError when the file is missing or unsafe, holds no client id and secret, the vault refuses
   *         the login, or the token it answers names no identity. No message carries the secret or the token.
   */
  override async vouch(runner: RunwayRunner): Promise<RunnerIdentity> {
    const { clientId, clientSecret } = await this.credentialOf(runner);
    const base = runner.vault.replace(/\/$/, "");
    const { body } = await requestJson(this.timed(), {
      what: `runner ${runner.key}: log in to ${new URL(base).host} as its machine identity`,
      method: "POST",
      url: `${base}${RUNWAY_RUNNER_PROOF.loginPath}`,
      headers: {},
      body: { clientId, clientSecret },
    });
    const token = typeof body["accessToken"] === "string" ? body["accessToken"] : "";
    // Read the identity first, then revoke whatever happens: the token only had to exist long enough to be read.
    const identityId = payloadOf(token)?.["identityId"];
    await this.revoke(base, token);
    if (typeof identityId !== "string" || identityId === "")
      throw new RunwayUnresolvedError(
        `runner ${runner.key}: the vault's login answered no machine identity`,
      );
    return { identityId };
  }

  /** The client id and secret in the runner's credential file, after the file's safety checks. */
  private async credentialOf(
    runner: RunwayRunner,
  ): Promise<{ clientId: string; clientSecret: string }> {
    const path = runner.credentials;
    const refuse = (why: string) =>
      new RunwayUnresolvedError(
        `runner ${runner.key}: ${path} ${why} (ADR 0523 amendment of 2026-12-09; see the build-box runner runbook)`,
      );
    let facts: FileFacts;
    try {
      facts = await this.stat(path);
    } catch {
      throw refuse("does not exist or cannot be read here: this is not that runner");
    }
    if (facts.isSymbolicLink || !facts.isFile) throw refuse("is not a regular file");
    if ((facts.mode & RUNWAY_RUNNER_PROOF.forbiddenModeBits) !== 0)
      throw refuse("is readable by others: make it mode 0600 or 0400");
    const uid = this.uid();
    if (uid !== undefined && facts.uid !== uid && facts.uid !== 0)
      throw refuse("is owned by another user: it must be this user's or root's");
    let parsed: unknown;
    try {
      parsed = JSON.parse(await this.read(path));
    } catch {
      // Never echo the parse error: it can quote the file's text.
      throw refuse("is not JSON");
    }
    const { clientId, clientSecret } = (parsed ?? {}) as Record<string, unknown>;
    if (
      typeof clientId !== "string" ||
      clientId === "" ||
      typeof clientSecret !== "string" ||
      clientSecret === ""
    )
      throw refuse('does not hold { "clientId", "clientSecret" }');
    return { clientId, clientSecret };
  }

  /** Revokes `token`, best effort: a revocation that fails leaves a token that expires on its own. */
  private async revoke(base: string, token: string): Promise<void> {
    if (token === "") return;
    try {
      await requestJson(this.timed(), {
        what: "runner: revoke the proof's access token",
        method: "POST",
        url: `${base}${RUNWAY_RUNNER_PROOF.revokePath}`,
        headers: {},
        body: { accessToken: token },
        accept: [400, 401, 403, 404],
      });
    } catch {
      // Best effort by design; the error would name only the step and status, and the proof does not depend on it.
    }
  }

  /** `fetch` with the proof's timeout on every call. */
  private timed(): typeof fetch {
    return (input, init) =>
      this.fetch(input, { ...init, signal: AbortSignal.timeout(RUNWAY_RUNNER_PROOF.timeoutMs) });
  }
}
