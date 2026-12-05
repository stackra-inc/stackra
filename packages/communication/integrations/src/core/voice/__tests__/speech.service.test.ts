/**
 * Stackra file contract:
 * Purpose: unit tests of `SpeechService`: the provider comes from the tenant's data region (the platform Connection of
 *          the region map's first provider, the tenant's own one first), `zeroRetention` skips a provider that keeps
 *          audio, no provider refuses; `listen` and `speak` stream through and meter the stream's seconds once, also
 *          when the consumer stops early; `listenOn` and `sayOn` run over an `AudioDevice`; a minor's session is refused
 *          before any provider is resolved and meters nothing, and a region keeps only providers that declare it
 *          (review H2 of STA-3329); the facts come only from the host's `SpeechPolicySource` for the verified actor, so a
 *          caller cannot state them; no residency region refuses; each request carries a minted grant; a declared
 *          format outside speech's is refused (re-review R-M1, R-L2, R-L5, R-L7).
 * Boundary: test only; the store, the region map and the meter are in-test stand-ins, the Connections are
 *           constructed as `hydrateConnection` does, so their field initialisers (`retainsAudio`) run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0376 (decisions 2 and 7); R3-SO-11; ADR 0538 (decisions 26 and 27).
 */
import { describe, expect, it } from "@stackra/testing";

import { AudioEncoding } from "#contracts/voice/audio-encoding.enum";
import { RegionMapSource } from "#contracts/voice/region-map-source.port";
import type { Speech } from "#contracts/voice/speech.type";
import type { SpeechRequest } from "#contracts/voice/speech-request.type";
import type { Transcript } from "#contracts/voice/transcript.type";
import { Connection } from "#core/bases/connection.base";
import { NoProviderError } from "#core/errors/no-provider.error";
import type { ConnectionStore } from "#core/ports/connection-store.port";
import type { ConnectionClass } from "#core/types/connection-class.type";
import { ConnectedAccount } from "#core/values/connected-account.value";
import { MemoryAudioDeviceDriver } from "#core/voice/memory-audio-device.driver";
import { SpeechService } from "#core/voice/speech.service";
import type { VoiceMeter } from "#core/voice/voice-meter.service";
import { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import { assertSpeechGrant } from "#core/voice/assert-speech-grant.function";
import { checkSpeechFormat } from "#core/voice/check-speech-format.function";
import type { VoiceUsage } from "#core/voice/voice-usage.type";
import { CloudSpeechRefusedError } from "#core/errors/cloud-speech-refused.error";

/** A speech Connection that echoes byte counts and synthesises one 2-byte chunk per character. */
abstract class EchoSpeech extends Connection implements Speech {
  abstract readonly label: string;

  abstract readonly retainsAudio: boolean;

  /** The requests this connection was handed, to see their grant. */
  readonly requests: SpeechRequest[] = [];

  /** Every echo provider serves the test residency `xx`. */
  servedRegion = (): string => "xx";

  async check(): Promise<ConnectedAccount> {
    return ConnectedAccount.create({ id: this.label });
  }

  async disconnect(): Promise<void> {}

  async *listen(
    audio: AsyncIterable<Uint8Array>,
    request: SpeechRequest,
  ): AsyncGenerator<Transcript> {
    this.requests.push(request);
    for await (const chunk of audio)
      yield {
        text: `${this.label}:${chunk.byteLength}`,
        final: false,
        language: request.speech.language,
      };
    yield { text: this.label, final: true, language: request.speech.language };
  }

  async *speak(text: string): AsyncGenerator<Uint8Array> {
    for (const _ of text) yield new Uint8Array(4000);
  }
}
class AlphaSpeech extends EchoSpeech {
  label = "alpha";

  retainsAudio = true;
}
class BetaSpeech extends EchoSpeech {
  label = "beta";

  retainsAudio = false;
}

const make = <C extends EchoSpeech>(Type: new () => C, label: string): C =>
  Object.assign(new Type(), { label });

const DRIVERS = { alpha: AlphaSpeech, beta: BetaSpeech } as const;

/** One region `xx-1` listing alpha then beta, each with a platform Connection. */
class Regions extends RegionMapSource {
  private readonly code: string | undefined;

  /**
   * @param code - the region; `null` for none (an `undefined` argument would take the default).
   */
  constructor(code: string | null = "xx-1") {
    super();
    this.code = code ?? undefined;
  }

  region(): string | undefined {
    return this.code;
  }

  async providers(capability: string, region: string): Promise<unknown> {
    return capability === "speech" && region === "xx-1" ? ["alpha", "beta"] : undefined;
  }

  async platformConnection(
    _capability: string,
    _region: string,
    provider: string,
  ): Promise<string | undefined> {
    return `conn_${provider}`;
  }
}

function storeWith(own: [ConnectionClass, Connection][] = []): ConnectionStore {
  const platform = new Map<string, Connection>([
    ["conn_alpha", make(AlphaSpeech, "alpha-platform")],
    ["conn_beta", make(BetaSpeech, "beta-platform")],
  ]);
  const mine = new Map(own);
  return {
    async find(type: ConnectionClass) {
      return mine.get(type) ?? null;
    },
    async byId(_type: ConnectionClass, id: string) {
      const found = platform.get(id);
      if (found === undefined) throw new Error(`no ${id}`);
      return found;
    },
  } as unknown as ConnectionStore;
}

function recordingMeter(): { meter: VoiceMeter; metered: [number, VoiceUsage][] } {
  const metered: [number, VoiceUsage][] = [];
  const meter = {
    async speech(seconds: number, usage: VoiceUsage) {
      metered.push([seconds, usage]);
    },
  } as unknown as VoiceMeter;
  return { meter, metered };
}

const request: SpeechRequest = {
  speech: { language: "ar-SA" },
  format: { encoding: AudioEncoding.Linear16, sampleRate: 8000, channels: 1 },
};
const usage: VoiceUsage = { reference: "lane_1", scopeId: "org_1" };

/** A host policy: identity's answer, the minors mode, the residency and the retention rule (`null` for none). */
class Policy extends SpeechPolicySource {
  constructor(
    private readonly known: boolean | null = false,
    private readonly region: string | null = "xx",
    private readonly unknownAgeIsMinor = true,
    private readonly keepsNothing = false,
  ) {
    super();
  }

  async minorStatus(): Promise<boolean | undefined> {
    return this.known ?? undefined;
  }

  async minors(): Promise<{ mode: "off"; unknownAgeIsMinor: boolean }> {
    return { mode: "off", unknownAgeIsMinor: this.unknownAgeIsMinor };
  }

  async residency(): Promise<string | undefined> {
    return this.region ?? undefined;
  }

  async zeroRetention(): Promise<boolean> {
    return this.keepsNothing;
  }
}

async function* chunks(...sizes: number[]): AsyncGenerator<Uint8Array> {
  for (const size of sizes) yield new Uint8Array(size);
}

/** The final transcript's text: the label of the connection that served. */
async function servedBy(service: SpeechService, session: Parameters<SpeechService["listen"]>[2]) {
  let last = "";
  for await (const heard of service.listen(chunks(2), request, session)) last = heard.text;
  return last;
}

describe("SpeechService", () => {
  it("serves from the region's platform Connection, the tenant's own first", async () => {
    const { meter } = recordingMeter();
    const platform = new SpeechService(storeWith(), new Regions(), meter, new Policy());
    expect(await servedBy(platform, { drivers: DRIVERS, usage })).toBe("alpha-platform");
    const own = new SpeechService(
      storeWith([[BetaSpeech, make(BetaSpeech, "beta-own")]]),
      new Regions(),
      meter,
      new Policy(),
    );
    expect(await servedBy(own, { drivers: DRIVERS, usage })).toBe("beta-own");
  });

  it("skips a provider that keeps audio when zero retention is asked, and refuses when none fits", async () => {
    const { meter } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, new Policy());
    expect(await servedBy(service, { drivers: DRIVERS, usage, zeroRetention: true })).toBe(
      "beta-platform",
    );
    const strict = new SpeechService(
      storeWith(),
      new Regions(),
      meter,
      new Policy(false, "xx", true, true),
    );
    expect(await servedBy(strict, { drivers: DRIVERS, usage })).toBe("beta-platform");
    await expect(
      servedBy(service, { drivers: { alpha: AlphaSpeech }, usage, zeroRetention: true }),
    ).rejects.toBeInstanceOf(NoProviderError);
    await expect(
      servedBy(new SpeechService(storeWith(), new Regions(null), meter, new Policy()), {
        drivers: DRIVERS,
        usage,
      }),
    ).rejects.toBeInstanceOf(NoProviderError);
  });

  it("streams recognition with a minted grant and meters the seconds sent", async () => {
    const { meter, metered } = recordingMeter();
    const own = make(AlphaSpeech, "alpha-own");
    const service = new SpeechService(
      storeWith([[AlphaSpeech, own]]),
      new Regions(),
      meter,
      new Policy(),
    );
    const heard: string[] = [];
    for await (const t of service.listen(chunks(16_000, 8000), request, {
      drivers: DRIVERS,
      usage,
    }))
      heard.push(t.text);
    expect(heard).toEqual(["alpha-own:16000", "alpha-own:8000", "alpha-own"]);
    // 24,000 bytes of 16-bit mono at 8,000 samples a second.
    expect(metered).toEqual([[1.5, usage]]);
    expect(() => assertSpeechGrant(own.requests[0] ?? {})).not.toThrow();
  });

  it("meters once when the consumer stops early", async () => {
    const { meter, metered } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, new Policy());
    // oxlint-disable-next-line no-unreachable-loop -- reason: the consumer stops after the first transcript on purpose
    for await (const _ of service.listen(chunks(16_000, 16_000, 16_000), request, {
      drivers: DRIVERS,
      usage,
    }))
      break;
    expect(metered).toEqual([[1, usage]]);
  });

  it("synthesises on a device's speaker and meters the seconds produced", async () => {
    const { meter, metered } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, new Policy());
    const device = MemoryAudioDeviceDriver.with([new Uint8Array(32_000)]);
    await service.sayOn(device, "abcd", request, { drivers: DRIVERS, usage });
    expect(device.played).toHaveLength(4);
    const heard: Transcript[] = [];
    for await (const t of service.listenOn(device, request, { drivers: DRIVERS, usage }))
      heard.push(t);
    expect(heard.at(-1)).toEqual({ text: "alpha-platform", final: true, language: "ar-SA" });
    expect(metered).toEqual([
      [1, usage],
      [2, usage],
    ]);
  });

  it.each([
    ["a known minor", new Policy(true)],
    ["an unknown age treated as a minor", new Policy(null)],
  ])("refuses %s before any provider is resolved, and meters nothing", async (_name, policy) => {
    const { meter, metered } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, policy);
    await expect(
      service.listen(chunks(8), request, { drivers: DRIVERS, usage }).next(),
    ).rejects.toBeInstanceOf(CloudSpeechRefusedError);
    expect(metered).toEqual([]);
  });

  it("ignores any facts a caller writes into the session (re-review R-M1)", async () => {
    const { meter } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, new Policy(true));
    const session: Parameters<SpeechService["listen"]>[2] = {
      drivers: DRIVERS,
      usage,
      // @ts-expect-error -- a session has no facts: a caller cannot state that a child is an adult
      facts: { minor: false, region: "xx", zeroRetention: false },
    };
    await expect(service.listen(chunks(8), request, session).next()).rejects.toBeInstanceOf(
      CloudSpeechRefusedError,
    );
  });

  it("refuses when no residency region is set, and serves only a provider that declares it (R-L7)", async () => {
    const { meter } = recordingMeter();
    const none = new SpeechService(storeWith(), new Regions(), meter, new Policy(false, null));
    await expect(servedBy(none, { drivers: DRIVERS, usage })).rejects.toBeInstanceOf(
      CloudSpeechRefusedError,
    );
    const eu = new SpeechService(storeWith(), new Regions(), meter, new Policy(false, "eu"));
    await expect(servedBy(eu, { drivers: DRIVERS, usage })).rejects.toBeInstanceOf(NoProviderError);
  });

  it("refuses a declared format outside speech's before metering anything (R-L5)", async () => {
    const { meter, metered } = recordingMeter();
    const service = new SpeechService(storeWith(), new Regions(), meter, new Policy());
    const inflated = {
      ...request,
      format: { ...request.format, sampleRate: 192_000, channels: 8 },
    };
    await expect(
      service.listen(chunks(8), inflated, { drivers: DRIVERS, usage }).next(),
    ).rejects.toThrow("format_not_offered");
    expect(metered).toEqual([]);
    expect(() => checkSpeechFormat({ ...request.format, sampleRate: 16_000 })).not.toThrow();
  });
});

describe("assertSpeechGrant", () => {
  it("refuses a request with no grant or a hand-made one (re-review R-L2)", () => {
    expect(() => assertSpeechGrant({})).toThrow("speech_not_granted");
    expect(() => assertSpeechGrant({ grant: {} as never })).toThrow("speech_not_granted");
  });
});
