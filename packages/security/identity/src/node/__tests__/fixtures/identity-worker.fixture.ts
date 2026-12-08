/**
 * Stackra file contract:
 * Purpose: the fixture Worker of identity's `worker` tier test (`identity-drivers.worker.test.ts`): a module Worker that
 *          imports `@stackra/identity/node` by name, as a generated Workers wiring does once a driver there lists
 *          `worker` in `runtimes` (ADR 0542 decision 5), and answers a few routes through the two drivers that opt in:
 *          `IdentityStepUpCheckDriver` (`StepUpCheck`) and `ServiceApiKeyStoreDriver` (`ApiKeyStore`, under the real
 *          `ApiKeyVerifierService`). The test calls it over HTTP on real workerd, so the bundle, the module graph of the
 *          `./node` entry under `nodejs_compat`, Web Crypto (the key hash) and the drivers' behaviour are all workerd's.
 * Boundary: test only, never shipped (the package's tsdown entries do not reach `__tests__`). The identity service is a
 *           `ClientTransport` written here that answers `principals.api_key.verify@1` from the keys this fixture minted
 *           and decodes the answer with the request's own `output` schema, as the `http` driver does; the clock is one
 *           the test moves with `/clock`. State lives in the module, so it is one isolate's, which Miniflare keeps for
 *           the whole test. Routes:
 *           - `POST /step-up` `{ level, ageMinutes }`: `{ passed: true }` or `{ refused: <code> }` (`ageMinutes: null`
 *             sends no assurance at all);
 *           - `POST /keys/mint`: mints a test-mode secret key identity knows and answers `{ key }`;
 *           - `POST /keys/verify` `{ key }`: `{ principal, mode }` or `{ refused: <code> }`;
 *           - `POST /keys/revoke` `{ evict }`: identity forgets every key; with `evict`, the driver is told at once;
 *           - `GET /keys/lookups`: how many times the driver asked identity;
 *           - `POST /clock` `{ seconds }`: moves the clock forward.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 5, 10 and 11); ADR 0406 (step-up); ADR 0278 (amendments of 2026-11-09: the
 *                     gateway's API-key path and its cache ceiling).
 */
import { ClientTransport } from "@stackra/clients/contracts";
import type { ClientRequest } from "@stackra/clients/contracts";
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { AssuranceLevel, Clock } from "@stackra/contracts";
import { isRefusal, NotFoundError } from "@stackra/errors";
import {
  ApiKeyKind,
  ApiKeyVerifierService,
  hashApiKey,
  IdentityConfig,
  mintApiKey,
} from "@stackra/identity";
import { ApiKeyMode } from "@stackra/identity/contracts";
import { IdentityStepUpCheckDriver, ServiceApiKeyStoreDriver } from "@stackra/identity/node";

/** The principal and scope every minted key belongs to. */
const PRINCIPAL = "prn_01J9Z3K4M5N6P7Q8R9S0T1V2W3";
const SCOPE_ID = "scp_01J9Z3K4M5N6P7Q8R9S0T1V2W4";

/** A clock the test moves forward through `/clock`. */
class MovableClock extends Driver(Clock) {
  /** The current instant. */
  at = new Date("2026-12-08T10:00:00.000Z");

  /** The current instant, as a copy. */
  now(): Date {
    return new Date(this.at);
  }
}

/**
 * The identity service, answering `principals.api_key.verify@1` for the hashes it was told about, and refusing every
 * other call: what the `http` transport would return after decoding identity's answer with `request.output`.
 */
class IdentityTransport extends Driver(ClientTransport) {
  /** The hashes identity knows. */
  readonly known = new Set<string>();

  /** How many times a key was looked up. */
  lookups = 0;

  /** Answers a key lookup, decoded with the call's own schema; any other call is not this fixture's. */
  async send(request: ClientRequest): Promise<unknown> {
    if (request.key !== "principals.api_key.verify@1")
      throw new Error(`unexpected call ${request.key}`);
    this.lookups += 1;
    const { keyHash } = request.input as unknown as { keyHash: string };
    if (!this.known.has(keyHash)) throw NotFoundError.create();
    return request.output.parse({
      keyId: "aki_01J9Z3K4M5N6P7Q8R9S0T1V2W5",
      principalId: PRINCIPAL,
      scopeId: SCOPE_ID,
      keyKind: "secret",
      origins: [],
      scopes: ["notes.note.read"],
      mode: ApiKeyMode.Test,
    });
  }

  /** Queued calls are not part of the key path. */
  async queue(request: ClientRequest): Promise<void> {
    throw new Error(`unexpected queued call ${request.key}`);
  }
}

const config = buildConfig(IdentityConfig);
const clock = new MovableClock();
const identity = new IdentityTransport();
const stepUp = new IdentityStepUpCheckDriver(config, clock);
const store = new ServiceApiKeyStoreDriver(identity, config, clock);
const verifier = new ApiKeyVerifierService(store, config, clock);

/** A JSON answer. */
const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** `{ refused: <code> }` for a refusal; anything else is rethrown, so a crash stays a 500. */
function refused(error: unknown): Response {
  if (isRefusal(error)) return json({ refused: error.code });
  throw error;
}

/** The step-up route: the driver's answer for an assurance `ageMinutes` old at `level` (none when `null`). */
async function checkStepUp(body: { level: AssuranceLevel; ageMinutes: number | null }) {
  const assurance =
    body.ageMinutes === null
      ? undefined
      : {
          amr: ["hwk"],
          level: body.level,
          authTime: new Date(clock.now().getTime() - body.ageMinutes * 60_000),
        };
  try {
    await stepUp.require({} as never, assurance, AssuranceLevel.Aal2);
    return json({ passed: true });
  } catch (error) {
    return refused(error);
  }
}

/** The key verification route: the verifier's answer over the `service` store. */
async function verify(body: { key: string }) {
  try {
    const verified = await verifier.verify(body.key);
    return json({ principal: verified.record.principal, mode: verified.mode });
  } catch (error) {
    return refused(error);
  }
}

export default {
  /** Routes one test request. */
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    // a POST body, read once; each route narrows it to its own shape
    const body: unknown = request.method === "POST" ? await request.json() : undefined;
    switch (`${request.method} ${pathname}`) {
      case "POST /step-up":
        return checkStepUp(body as never);
      case "POST /keys/mint": {
        const key = mintApiKey(ApiKeyKind.Secret, config, ApiKeyMode.Test);
        identity.known.add(await hashApiKey(key));
        return json({ key });
      }
      case "POST /keys/verify":
        return verify(body as never);
      case "POST /keys/revoke": {
        identity.known.clear();
        if ((body as { evict?: boolean } | undefined)?.evict === true)
          store.evictPrincipal(PRINCIPAL);
        return json({ revoked: true });
      }
      case "GET /keys/lookups":
        return json({ lookups: identity.lookups });
      case "POST /clock": {
        clock.at = new Date(clock.at.getTime() + (body as { seconds: number }).seconds * 1000);
        return json({ at: clock.at.toISOString() });
      }
      default:
        return new Response("not found", { status: 404 });
    }
  },
};
