/**
 * Stackra file contract:
 * Purpose: proves the cloud speech drivers (STA-3329, ADR 0538 decisions 26 and 27, review H2 and M2/M3): every kit
 *          `Speech` connection keeps no audio; ElevenLabs recognises with Scribe on the EU host in zero-retention mode
 *          (key in its header, never in a URL) and speaks with Flash through the managed client; Workers AI recognises
 *          with Whisper through the managed client from a WAV and refuses to speak; a clip past the limit is refused
 *          without a request; and, through `SpeechService`, the one metered path, a minor's session with ElevenLabs
 *          configured is refused before any request and meters nothing, while an adult's EU zero-retention session is
 *          served by ElevenLabs and metered, and a provider that promises no region never serves an EU session. The
 *          speaking actor is the verified call's (a stand-in `RequestContext` inside an adult user's call).
 * Boundary: unit tier; the managed client is `fakeIntegrationApi` and the one direct call (Scribe's multipart upload) a
 *           stubbed `fetch`. No real API call, no real audio (silence of the right length), no secret.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 26 and 27); ADR 0376; STA-3329.
 */
import { CloudSpeechRefusedError, NoProviderError, SpeechService } from "@stackra/integrations";
import { ActorKind, Realm } from "@stackra/contracts";
import type {
  Connection,
  ConnectionFields,
  ConnectionStore,
  VoiceMeter,
} from "@stackra/integrations";
import {
  AudioEncoding,
  RegionMapSource,
  SpeechPolicySource,
} from "@stackra/integrations/contracts";
import type { SpeechRequest } from "@stackra/integrations/contracts";
import { fakeIntegrationApi, makeConnection, testSpeechGrant } from "@stackra/integrations/testing";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ElevenLabsSpeechConnection } from "#core/connections/eleven-labs-speech.connection";
import { WorkersAiSpeechConnection } from "#core/connections/workers-ai-speech.connection";
import { VOICE_SPEECH_CONNECTIONS } from "#core/constants/voice-speech-connections.constant";
import { ElevenLabsSpeechIntegration } from "#core/integrations/eleven-labs-speech.integration";
import { WorkersAiSpeechIntegration } from "#core/integrations/workers-ai-speech.integration";

/** One second of 16 kHz mono 16-bit silence. */
const SILENCE = new Uint8Array(32_000);

/**
 * An audio stream of `seconds` seconds of silence.
 *
 * @yields one second of silence at a time.
 */
async function* audio(seconds = 1) {
  for (let at = 0; at < seconds; at += 1) yield SILENCE;
}

/** A recognition or synthesis request in Egyptian Arabic, as `SpeechService` hands it (with no grant). */
const REQUEST: SpeechRequest = {
  speech: { language: "ar-EG", voice: "voice_1" },
  format: { encoding: AudioEncoding.Linear16, sampleRate: 16_000, channels: 1 },
};

/** The same request with a test grant, for calling a driver directly. */
const GRANTED: SpeechRequest = { ...REQUEST, grant: testSpeechGrant() };

/** Collects a stream. */
async function collect<T>(stream: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of stream) out.push(item);
  return out;
}

/** Stubs `fetch` with one JSON answer and returns the recorded calls. */
function stubFetch(answer: unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Response.json(answer, { status });
    }),
  );
  return calls;
}

/**
 * A connection's stored fields: `retainsAudio` is an accessor the field type lists but no store holds, so the test
 * passes only the stored ones.
 */
const fieldsOf = <C extends Connection>(fields: Partial<ConnectionFields<C>>) =>
  fields as unknown as ConnectionFields<C>;

/** What the fake managed clients were asked. */
const asked: { path: string; body: unknown; query: unknown }[] = [];

/** The ElevenLabs connection, its managed client faked. */
const elevenLabs = () =>
  makeConnection(ElevenLabsSpeechConnection, {
    api: fakeIntegrationApi(ElevenLabsSpeechIntegration, (fake) =>
      fake.post("/v1/text-to-speech/:voice/stream").returns((params, request) => {
        asked.push({ path: params["voice"] ?? "", body: request.body, query: request.query });
        return new Uint8Array([1, 2, 3, 4]);
      }),
    ),
    fields: fieldsOf<ElevenLabsSpeechConnection>({ apiKey: "xi_test" }),
  });

/** The Workers AI connection, its managed client faked. */
const workersAi = () =>
  makeConnection(WorkersAiSpeechConnection, {
    api: fakeIntegrationApi(WorkersAiSpeechIntegration, (fake) =>
      fake
        .post("/accounts/:account/ai/run/@cf/openai/whisper-large-v3-turbo")
        .returns((params, request) => {
          asked.push({ path: params["account"] ?? "", body: request.body, query: request.query });
          return { result: { text: "مرحبا" } };
        }),
    ),
    fields: fieldsOf<WorkersAiSpeechConnection>({ apiKey: "cf_test", accountId: "acct_1" }),
  });

afterEach(() => {
  vi.unstubAllGlobals();
  asked.length = 0;
});

describe("the kit's speech connections", () => {
  it("keep no audio, every one of them", () => {
    expect(VOICE_SPEECH_CONNECTIONS.length).toBeGreaterThan(0);
    for (const Type of VOICE_SPEECH_CONNECTIONS) expect(new Type().retainsAudio).toBe(false);
  });
});

describe("a driver loaded outside SpeechService (re-review R-L2)", () => {
  it("refuses a request with no grant, before any request leaves", async () => {
    const calls = stubFetch({ text: "x" });
    await expect(collect(elevenLabs().listen(audio(), REQUEST))).rejects.toThrow(
      "speech_not_granted",
    );
    await expect(collect(elevenLabs().speak("x", REQUEST))).rejects.toThrow("speech_not_granted");
    await expect(collect(workersAi().listen(audio(), REQUEST))).rejects.toThrow(
      "speech_not_granted",
    );
    expect(calls).toHaveLength(0);
    expect(asked).toHaveLength(0);
  });
});

describe("ElevenLabsSpeechConnection", () => {
  it("recognises with Scribe on the EU host in zero-retention mode, the key in its header", async () => {
    const calls = stubFetch({ text: "عايز أحجز", language_code: "ara" });
    const heard = await collect(elevenLabs().listen(audio(), GRANTED));
    expect(heard).toEqual([{ text: "عايز أحجز", final: true, language: "ar-EG" }]);
    expect(calls[0]?.url).toBe(
      "https://api.eu.residency.elevenlabs.io/v1/speech-to-text?enable_logging=false",
    );
    expect(new Headers(calls[0]?.init.headers).get("xi-api-key")).toBe("xi_test");
    const form = calls[0]?.init.body as FormData;
    expect(form.get("model_id")).toBe("scribe_v1");
    expect(form.get("language_code")).toBe("ar");
  });

  it("speaks with Flash through the managed client, in zero-retention mode", async () => {
    const sound = await collect(elevenLabs().speak("أهلا", GRANTED));
    expect(sound[0]).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(asked[0]).toMatchObject({
      path: "voice_1",
      body: { text: "أهلا", model_id: "eleven_flash_v2_5" },
      query: { output_format: "pcm_16000", enable_logging: false },
    });
  });

  it("refuses a clip past the limit without a request", async () => {
    const calls = stubFetch({ text: "x" });
    await expect(collect(elevenLabs().listen(audio(121), GRANTED))).rejects.toThrow(
      "clip_too_long",
    );
    expect(calls).toHaveLength(0);
  });

  it("fails on a provider error without echoing the audio", async () => {
    stubFetch({ detail: "no" }, 500);
    await expect(collect(elevenLabs().listen(audio(), GRANTED))).rejects.toThrow(
      "elevenlabs_failed: 500",
    );
  });
});

describe("WorkersAiSpeechConnection", () => {
  it("recognises with Whisper through the managed client, from a WAV built from the PCM", async () => {
    const heard = await collect(workersAi().listen(audio(), GRANTED));
    expect(heard).toEqual([{ text: "مرحبا", final: true, language: "ar-EG" }]);
    const body = asked[0]?.body as { audio: string; language: string };
    expect(asked[0]?.path).toBe("acct_1");
    expect(body.language).toBe("ar");
    expect(atob(body.audio).slice(0, 4)).toBe("RIFF");
  });

  it("refuses to speak: no Arabic voice is offered", async () => {
    await expect(collect(workersAi().speak("أهلا", GRANTED))).rejects.toThrow("speak_not_offered");
  });
});

/** The EU region, listing ElevenLabs then Workers AI for speech. */
class EuRegion extends RegionMapSource {
  region(): string | undefined {
    return "eu";
  }

  async providers(capability: string): Promise<unknown> {
    return capability === "speech" ? ["elevenlabs", "workers_ai"] : undefined;
  }

  async platformConnection(): Promise<string | undefined> {
    return undefined;
  }
}

/** A store that holds the tenant's own connections. */
const storeOf = (own: readonly Connection[]): ConnectionStore =>
  ({
    async find(type: new () => Connection) {
      return own.find((connection) => connection instanceof type) ?? null;
    },
    async byId() {
      throw new Error("no platform connection");
    },
  }) as unknown as ConnectionStore;

/** A meter that records each metered stream. */
const meterOf = (metered: number[]) =>
  ({
    async speech(seconds: number) {
      metered.push(seconds);
    },
  }) as unknown as VoiceMeter;

/** A stand-in `RequestContext` inside an adult user's call in the `org_1` tenant. */
const adultCall = (): ConstructorParameters<typeof SpeechService>[4] =>
  ({
    current: () => ({
      actor: { kind: ActorKind.User, id: "usr_00000000000000000000000001", realm: Realm.Customer },
      scopeId: "org_1",
    }),
  }) as unknown as ConstructorParameters<typeof SpeechService>[4];

/** A host policy over identity and the configuration: minors mode off, unknown age a minor, residency `eu`. */
class Policy extends SpeechPolicySource {
  constructor(
    private readonly known: boolean | null,
    private readonly keepsNothing: boolean,
  ) {
    super();
  }

  async minorStatus(): Promise<boolean | undefined> {
    return this.known ?? undefined;
  }

  async minors(): Promise<{ mode: "off"; unknownAgeIsMinor: true }> {
    return { mode: "off", unknownAgeIsMinor: true };
  }

  async residency(): Promise<string | undefined> {
    return "eu";
  }

  async zeroRetention(): Promise<boolean> {
    return this.keepsNothing;
  }
}

describe("the drivers through SpeechService (review H2, re-review R-M1)", () => {
  const drivers = { elevenlabs: ElevenLabsSpeechConnection, workers_ai: WorkersAiSpeechConnection };
  const usage = { reference: "thr_1", scopeId: "org_1" };

  it("refuses a minor, or an unknown age treated as one, before any request, metering nothing", async () => {
    const calls = stubFetch({ text: "x" });
    const metered: number[] = [];
    for (const known of [true, null]) {
      const service = new SpeechService(
        storeOf([elevenLabs()]),
        new EuRegion(),
        meterOf(metered),
        new Policy(known, true),
        adultCall(),
      );
      await expect(
        collect(service.listen(audio(), REQUEST, { drivers, usage })),
      ).rejects.toBeInstanceOf(CloudSpeechRefusedError);
    }
    expect(calls).toHaveLength(0);
    expect(metered).toEqual([]);
  });

  it("serves an adult's EU zero-retention session with ElevenLabs, granted and metered", async () => {
    stubFetch({ text: "تمام" });
    const metered: number[] = [];
    const service = new SpeechService(
      storeOf([elevenLabs()]),
      new EuRegion(),
      meterOf(metered),
      new Policy(false, true),
      adultCall(),
    );
    const heard = await collect(service.listen(audio(), REQUEST, { drivers, usage }));
    expect(heard).toEqual([{ text: "تمام", final: true, language: "ar-EG" }]);
    expect(metered).toEqual([1]);
  });

  it("never serves an EU session from a provider that promises no region", async () => {
    const service = new SpeechService(
      storeOf([workersAi()]),
      new EuRegion(),
      meterOf([]),
      new Policy(false, false),
      adultCall(),
    );
    await expect(
      collect(service.listen(audio(), REQUEST, { drivers, usage })),
    ).rejects.toBeInstanceOf(NoProviderError);
  });
});
