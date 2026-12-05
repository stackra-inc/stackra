/**
 * Stackra file contract:
 * Purpose: `SpeechService`, the one way to run speech: it picks the speech Connection for the tenant's data region (the
 *          tenant's own Connection of a provider the region map lists, else the region's platform Connection), streams
 *          recognition (`listen`) or synthesis (`speak`) through it, and meters the stream's audio seconds on
 *          `speech.seconds`; `listenOn` and `sayOn` run the same over a local `AudioDevice` (drive-through lane, till,
 *          kiosk).
 * Boundary: a service over the `ConnectionStore`, `RegionMapSource`, `VoiceMeter`, `SpeechPolicySource` and
 *           `RequestContext`. It builds its own `ProviderResolver` over `RegionMapProviderDefaultsDriver` and
 *           `NoMarketContextDriver`, so the provider comes from `region-map:<region>.providers.speech`, never the
 *           market pack, and no region or provider is named here. Language and voice are the request's (from
 *           `VoicePack#voice`). Seconds are counted from the raw bytes (`audioSeconds`) and metered once, when the
 *           stream ends, is stopped or fails. Audio and text are passed through and never stored or logged. The
 *           session's facts are read here from the host's `SpeechPolicySource` for the subject of the verified call
 *           (`RequestContext`: the person at the origin of its delegation chain, `judgedPersonOf`; a chain that ends
 *           in a non-user, or a stream run outside every action or query call, is an unknown age; `VoiceUsage.actor` only bills and never
 *           decides) and enforced in the one metered path: a minor's session, or one with no residency region, is
 *           refused before any provider is resolved (nothing is sent or metered); zero retention keeps only providers
 *           with `retainsAudio` false, and the region only providers that declare it (`servedRegion`). The format is
 *           checked first (`checkSpeechFormat`), and each request a driver gets carries a minted grant
 *           (`assertSpeechGrant`), so a driver run outside this service refuses. The connection itself is private.
 * Runtime: isomorphic
 * Governing contract: ADR 0376 (decisions 1, 2 and 7); R3-SO-11; R3-SO-10 (kiosk audio); RES-240; PUT-216; ADR 0538
 *                     (decisions 26 and 27).
 */
import type { ExtensionContext, RequestContext } from "@stackra/actions";
import { Service } from "@stackra/container";

import type { AudioDevice } from "#contracts/voice/audio-device.port";
import type { RegionMapSource } from "#contracts/voice/region-map-source.port";
import type { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import type { Speech } from "#contracts/voice/speech.type";
import type { SpeechRequest } from "#contracts/voice/speech-request.type";
import type { Transcript } from "#contracts/voice/transcript.type";
import type { Connection } from "#core/bases/connection.base";
import { CloudSpeechRefusedError } from "#core/errors/cloud-speech-refused.error";
import type { ConnectionStore } from "#core/ports/connection-store.port";
import { ProviderResolver } from "#core/services/provider-resolver.service";
import { audioSeconds } from "#core/voice/audio-seconds.function";
import { checkSpeechFormat } from "#core/voice/check-speech-format.function";
import { NoMarketContextDriver } from "#core/voice/no-market-context.driver";
import { RegionMapProviderDefaultsDriver } from "#core/voice/region-map-provider-defaults.driver";
import { speechFactsOf } from "#core/voice/speech-facts-of.function";
import { mintSpeechGrant } from "#core/voice/mint-speech-grant.function";
import type { SpeechSession } from "#core/voice/speech-session.type";
import type { VoiceMeter } from "#core/voice/voice-meter.service";

/** The capability key of the region map's speech providers. */
const SPEECH = "speech";

/**
 * Streams speech through the region's provider.
 *
 * @example
 * const request = { speech: await voicePack.voice("sa", tenantVoice), format: LANE_FORMAT };
 * for await (const heard of speech.listenOn(laneDevice, request, session)) if (heard.final) take(heard.text);
 */
export class SpeechService extends Service {
  /** The resolver over the region map. */
  private readonly resolver: ProviderResolver;

  /** The running call's data region. */
  private readonly regions: RegionMapSource;

  /** Where seconds are metered. */
  private readonly meter: VoiceMeter;

  /** The host's speech policy: identity's minor answer, the minors mode, residency and retention. */
  private readonly policy: SpeechPolicySource;

  /** Answers which action or query call is running, and so who is verified to be speaking. */
  private readonly request: RequestContext;

  /**
   * @param store - the connection store bound in the host.
   * @param regions - the host's region-map source.
   * @param meter - the voice meter.
   * @param policy - the host's speech policy.
   * @param request - the running call's verified context, the only source of the speaking actor.
   */
  constructor(
    store: ConnectionStore,
    regions: RegionMapSource,
    meter: VoiceMeter,
    policy: SpeechPolicySource,
    request: RequestContext,
  ) {
    super();
    this.resolver = new ProviderResolver(
      store,
      new RegionMapProviderDefaultsDriver(regions),
      new NoMarketContextDriver(),
    );
    this.regions = regions;
    this.meter = meter;
    this.policy = policy;
    this.request = request;
  }

  /**
   * Recognises `audio` and yields its transcripts; meters the seconds sent.
   *
   * @yields Each interim and final transcript, as the provider reports it.
   */
  async *listen(
    audio: AsyncIterable<Uint8Array>,
    request: SpeechRequest,
    session: SpeechSession,
  ): AsyncGenerator<Transcript> {
    checkSpeechFormat(request.format);
    const speech = await this.connection(session);
    const counter = { bytes: 0 };
    try {
      yield* speech.listen(counted(audio, counter), { ...request, grant: mintSpeechGrant() });
    } finally {
      await this.meter.speech(audioSeconds(counter.bytes, request.format), session.usage);
    }
  }

  /**
   * Synthesises `text` and yields its audio; meters the seconds produced.
   *
   * @yields Each raw audio chunk in `request.format`.
   */
  async *speak(
    text: string,
    request: SpeechRequest,
    session: SpeechSession,
  ): AsyncGenerator<Uint8Array> {
    checkSpeechFormat(request.format);
    const speech = await this.connection(session);
    const counter = { bytes: 0 };
    try {
      yield* counted(speech.speak(text, { ...request, grant: mintSpeechGrant() }), counter);
    } finally {
      await this.meter.speech(audioSeconds(counter.bytes, request.format), session.usage);
    }
  }

  /**
   * Recognises what `device`'s microphone hears until `request.signal` aborts.
   *
   * @yields Each interim and final transcript.
   */
  listenOn(
    device: AudioDevice,
    request: SpeechRequest,
    session: SpeechSession,
  ): AsyncGenerator<Transcript> {
    return this.listen(device.capture(request.format, request.signal), request, session);
  }

  /** Says `text` on `device`'s speaker; resolves when it has played. */
  async sayOn(
    device: AudioDevice,
    text: string,
    request: SpeechRequest,
    session: SpeechSession,
  ): Promise<void> {
    await device.play(this.speak(text, request, session), request.format);
  }

  /**
   * The speech Connection for the session, after its facts: private, so no caller holds a connection outside the
   * metered streams below.
   *
   * @throws CloudSpeechRefusedError when the person is handled as a minor, or no residency region is set.
   * @throws NoProviderError when the region lists no provider the caller drives, none keeps nothing when zero retention
   *         is asked for, or none declares the residency region.
   */
  private async connection(session: SpeechSession): Promise<Connection & Speech> {
    // The facts come from the host's policy for the verified call's subject, never from the caller: outside every call
    // there is no actor (an unknown age), and only then does the billed scope name whose settings apply.
    const call = this.call();
    const scopeId = call === undefined ? session.usage.scopeId : call.scopeId;
    const facts = await speechFactsOf(this.policy, call?.actor, scopeId);
    // A minor's audio never reaches a cloud provider: refused here, in the one metered path, before resolving.
    if (facts.minor) throw CloudSpeechRefusedError.create({ reason: "minor" });
    // With no residency region nothing says where the audio may go, so no cloud provider serves.
    const region = facts.region;
    if (region === undefined) throw CloudSpeechRefusedError.create({ reason: "no_region" });
    const keepsNothing = session.zeroRetention === true || facts.zeroRetention;
    return this.resolver.resolve<Speech>(
      SPEECH,
      session.drivers,
      (speech) => (!keepsNothing || !speech.retainsAudio) && speech.servedRegion?.() === region,
      // With no region, only the tenant's own Connections are tried (the resolver's no-Market rule).
      this.regions.region(),
    );
  }

  /** The running call's verified context, or undefined outside every action or query call. */
  private call(): ExtensionContext | undefined {
    try {
      return this.request.current();
    } catch {
      // `current()` throws only outside every call; for speech that is a session with no verified actor.
      return undefined;
    }
  }
}

/**
 * Passes `audio` through, adding each chunk's bytes to `counter`.
 *
 * @yields Each chunk unchanged.
 */
async function* counted(
  audio: AsyncIterable<Uint8Array>,
  counter: { bytes: number },
): AsyncGenerator<Uint8Array> {
  for await (const chunk of audio) {
    counter.bytes += chunk.byteLength;
    yield chunk;
  }
}
