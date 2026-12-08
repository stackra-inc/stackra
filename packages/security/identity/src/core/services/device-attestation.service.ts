/**
 * Stackra file contract:
 * Purpose: `DeviceAttestationService`, native device attestation instead of a web view bot check (STA-3682, lifted
 *          from tanel-hq/agentic #172): `challenge` issues a single-use server challenge; `registerAppAttestKey` checks
 *          an iOS key's attestation made for one; `judge` turns a request's `x-device-proof` header into an outcome
 *          (the challenge spent once, then App Attest's assertion or Play Integrity's verdict over
 *          `deviceProofPayload`) and whether the strict limits apply; `assertVerified` refuses an unverified request
 *          when the host hard-blocks it.
 * Boundary: over `DeviceChallenges`, `AppAttestVerifier`, `PlayIntegrityVerifier`, the contracts' `Logger` and `Clock`,
 *           under `DeviceAttestationConfig`. `judge` never throws and never blocks: in `monitor` mode (the default)
 *           it records the outcome and `strict` is false; in `enforce` mode every outcome but `verified` is strict
 *           (the host gives it `CodeSendTier.NativeUnattested`, STA-3683), and `assertVerified` throws the one
 *           `DeviceAttestationRefusedError`. A store or verifier failure is `unverifiable`. Logs carry the platform,
 *           the outcome and the mode only: never a key id, a token, a proof or the subject.
 * Runtime: isomorphic
 * Governing contract: STA-3682; STA-3683 (the strict tier); ADR 0184.
 */
import { Service } from "@stackra/container";
import type { Clock, Logger } from "@stackra/contracts";

import type { DeviceAttestationConfig } from "#config/device-attestation.config";
import { DeviceAttestationMode } from "#contracts/enums/device-attestation-mode.enum";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import type { AppAttestVerifier } from "#contracts/ports/app-attest-verifier.port";
import type { DeviceChallenges } from "#contracts/ports/device-challenges.port";
import type { PlayIntegrityVerifier } from "#contracts/ports/play-integrity-verifier.port";
import type { DeviceProof } from "#contracts/types/device-proof.type";
import type { DeviceProofJudgement } from "#contracts/types/device-proof-judgement.type";
import { DEVICE_PROOF_CHECKED } from "#core/constants/device-proof-checked.constant";
import { DEVICE_PROOF_SCHEMA } from "#core/constants/device-proof-schema.constant";
import { DeviceAttestationRefusedError } from "#core/errors/device-attestation-refused.error";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { deviceProofPayload } from "#core/functions/device-proof-payload.function";
import { randomToken } from "#core/functions/random-token.function";

/** The base64url SHA-256 of `text`. */
async function sha256Of(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return base64UrlOf(new Uint8Array(digest));
}

/** The proof in `header`, or `null` when it is not one. */
function proofOf(header: string): DeviceProof | null {
  try {
    const parsed = DEVICE_PROOF_SCHEMA.safeParse(JSON.parse(header));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Issues challenges and judges native device proofs.
 *
 * @example
 * // GET /api/device/challenge
 * return Response.json(await attestation.challenge());
 * // the email-code send handler, for a native request:
 * const { strict } = await attestation.judge(request.headers.get(DEVICE_PROOF_HEADER), body.email);
 * await limits.check({ address: body.email, network, tier: strict ? CodeSendTier.NativeUnattested : CodeSendTier.Native });
 */
export class DeviceAttestationService extends Service {
  /** The mode, the challenge lifetime and the payload prefix. */
  private readonly config: DeviceAttestationConfig;

  /** The single-use challenges. */
  private readonly challenges: DeviceChallenges;

  /** Apple App Attest. */
  private readonly appAttest: AppAttestVerifier;

  /** Google Play Integrity. */
  private readonly playIntegrity: PlayIntegrityVerifier;

  /** Where each judgement is counted. */
  private readonly logger: Logger;

  /** The current time. */
  private readonly clock: Clock;

  /**
   * @param config - the mode, the challenge lifetime and the payload prefix.
   * @param challenges - the single-use challenges.
   * @param appAttest - the App Attest verifier.
   * @param playIntegrity - the Play Integrity verifier.
   * @param logger - where each judgement is counted.
   * @param clock - the current time.
   */
  constructor(
    config: DeviceAttestationConfig,
    challenges: DeviceChallenges,
    appAttest: AppAttestVerifier,
    playIntegrity: PlayIntegrityVerifier,
    logger: Logger,
    clock: Clock,
  ) {
    super();
    this.config = config;
    this.challenges = challenges;
    this.appAttest = appAttest;
    this.playIntegrity = playIntegrity;
    this.logger = logger;
    this.clock = clock;
  }

  /** A new single-use challenge and when it lapses; only its hash is kept. */
  async challenge(): Promise<{ readonly challenge: string; readonly expiresAt: Date }> {
    const challenge = randomToken();
    const expiresAt = new Date(this.clock.now().getTime() + this.config.challengeSeconds * 1000);
    await this.challenges.issue(await sha256Of(challenge), expiresAt);
    return { challenge, expiresAt };
  }

  /** Checks an iOS key's attestation made for a fresh `challenge`; `true` once the verifier keeps the key. */
  async registerAppAttestKey(input: {
    readonly keyId: string;
    readonly attestation: string;
    readonly challenge: string;
  }): Promise<boolean> {
    try {
      if (!(await this.challenges.consume(await sha256Of(input.challenge), this.clock.now())))
        return false;
      return await this.appAttest.attest(input);
    } catch {
      return false;
    }
  }

  /**
   * Judges a native request's proof header for `subject` (the address a code goes to). Never throws.
   *
   * @param header - the `x-device-proof` header, or `null` when the request has none.
   * @param subject - what the proof is bound to: the email address of a sign-in code request.
   */
  async judge(header: string | null | undefined, subject: string): Promise<DeviceProofJudgement> {
    const mode = this.config.mode;
    if (mode === DeviceAttestationMode.Off)
      return { outcome: DeviceProofOutcome.Absent, strict: false };
    const proof = header === null || header === undefined || header === "" ? null : proofOf(header);
    const outcome =
      header === null || header === undefined || header === ""
        ? DeviceProofOutcome.Absent
        : proof === null
          ? DeviceProofOutcome.Invalid
          : await this.check(proof, subject);
    const strict =
      mode === DeviceAttestationMode.Enforce && outcome !== DeviceProofOutcome.Verified;
    this.logger.info(DEVICE_PROOF_CHECKED, {
      platform: proof?.platform ?? "none",
      outcome,
      mode,
      strict,
    });
    return { outcome, strict };
  }

  /**
   * Refuses `judgement` when attestation is enforced and the proof is not verified; a host calls it on the requests it
   * hard-blocks.
   *
   * @throws DeviceAttestationRefusedError - in enforce mode, for every outcome but `verified`.
   */
  assertVerified(judgement: DeviceProofJudgement): void {
    if (
      this.config.mode === DeviceAttestationMode.Enforce &&
      judgement.outcome !== DeviceProofOutcome.Verified
    )
      throw DeviceAttestationRefusedError.create();
  }

  /** The challenge spent once, then the platform's check over the payload. */
  private async check(proof: DeviceProof, subject: string): Promise<DeviceProofOutcome> {
    try {
      const at = this.clock.now();
      if (!(await this.challenges.consume(await sha256Of(proof.challenge), at)))
        return DeviceProofOutcome.Invalid;
      const payload = deviceProofPayload(this.config.payloadPrefix, proof.challenge, subject);
      if (proof.platform === "ios") return await this.appAttest.assert(proof, payload, at);
      return await this.playIntegrity.verify(proof.token, await sha256Of(payload), at);
    } catch {
      return DeviceProofOutcome.Unverifiable;
    }
  }
}
