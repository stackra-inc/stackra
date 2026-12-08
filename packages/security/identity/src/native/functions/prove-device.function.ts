/**
 * Stackra file contract:
 * Purpose: `proveDevice`, the Expo half of device attestation (STA-3682, lifted from tanel-hq/agentic #172): the
 *          `x-device-proof` header value for one request bound to `subject` (the address a code goes to): on iOS an
 *          App Attest assertion by a key attested once (made, attested and registered on first use, its id kept by
 *          the app), on Android a Play Integrity standard token whose request hash binds the challenge and the subject.
 * Boundary: never throws and never blocks for long: on a simulator, a phone without the service, an Android
 *           deployment without a Cloud project, any failure or after `timeoutMs` (6 seconds) it answers `null`, and the
 *           request goes without a proof (the server then counts it `absent`; in enforce mode it gets the strict
 *           limits). A key the phone no longer has (a reinstall) is forgotten and replaced once. Logs nothing. The
 *           device calls come in as `DeviceIntegrity`, so this package takes no dependency on `@expo/app-integrity`.
 * Runtime: react-native
 * Governing contract: STA-3682.
 */
import type { DeviceProof } from "#contracts/types/device-proof.type";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { deviceProofPayload } from "#core/functions/device-proof-payload.function";
import type { DeviceIntegrity } from "#native/types/device-integrity.type";
import type { DeviceProofServer } from "#native/types/device-proof-server.type";

/** The kept key id, or a new key made, attested and registered now. */
async function attestedKeyId(
  integrity: DeviceIntegrity,
  server: DeviceProofServer,
  fresh: boolean,
): Promise<string> {
  const kept = fresh ? null : await integrity.readKeyId();
  if (kept !== null) return kept;
  const keyId = await integrity.generateKey();
  const { challenge } = await server.challenge();
  const attestation = await integrity.attestKey(keyId, challenge);
  if (!(await server.registerKey({ keyId, attestation, challenge })))
    throw new Error("The server did not keep the key");
  await integrity.writeKeyId(keyId);
  return keyId;
}

/** An iPhone's proof; one new key when the kept one no longer works. */
async function proveIos(
  integrity: DeviceIntegrity,
  server: DeviceProofServer,
  prefix: string,
  subject: string,
): Promise<DeviceProof> {
  for (const fresh of [false, true]) {
    const keyId = await attestedKeyId(integrity, server, fresh);
    const { challenge } = await server.challenge();
    try {
      const payload = deviceProofPayload(prefix, challenge, subject);
      const assertion = await integrity.generateAssertion(keyId, payload);
      return { platform: "ios", challenge, keyId, assertion };
    } catch (error) {
      // The key is gone (a reinstall keeps the store but not the key): forget it once.
      await integrity.clearKeyId();
      if (fresh) throw error;
    }
  }
  throw new Error("unreachable");
}

/** An Android phone's proof, or `null` while the deployment has no Cloud project. */
async function proveAndroid(
  integrity: DeviceIntegrity,
  server: DeviceProofServer,
  prefix: string,
  subject: string,
): Promise<DeviceProof | null> {
  const { challenge, playIntegrityProject } = await server.challenge();
  if (playIntegrityProject === null) return null;
  await integrity.prepareIntegrity(playIntegrityProject);
  const payload = deviceProofPayload(prefix, challenge, subject);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  const token = await integrity.requestIntegrityToken(base64UrlOf(new Uint8Array(digest)));
  return { platform: "android", challenge, token };
}

/**
 * The `x-device-proof` header value for a request bound to `subject`, or `null` to send it without one.
 *
 * @example
 * const proof = await proveDevice({ integrity, server, subject: email });
 * await api.post("/auth/email-code", { email }, proof === null ? {} : { headers: { [DEVICE_PROOF_HEADER]: proof } });
 */
export async function proveDevice(options: {
  readonly integrity: DeviceIntegrity;
  readonly server: DeviceProofServer;
  readonly subject: string;
  readonly prefix?: string | undefined;
  readonly timeoutMs?: number | undefined;
}): Promise<string | null> {
  const { integrity, server } = options;
  const prefix = options.prefix ?? "stackra-device-proof";
  const subject = options.subject.trim();
  const work = async (): Promise<DeviceProof | null> => {
    if (!integrity.isDevice) return null;
    if (integrity.platform === "ios")
      return integrity.isAppAttestSupported ? proveIos(integrity, server, prefix, subject) : null;
    return integrity.platform === "android"
      ? proveAndroid(integrity, server, prefix, subject)
      : null;
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), options.timeoutMs ?? 6000);
  });
  try {
    const made = await Promise.race([work(), timeout]);
    return made === null ? null : JSON.stringify(made);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
