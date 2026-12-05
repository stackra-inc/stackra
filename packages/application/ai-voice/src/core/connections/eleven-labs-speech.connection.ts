/**
 * Stackra file contract:
 * Purpose: `ElevenLabsSpeechConnection`, one scope's ElevenLabs account as a `Speech` driver, in the EU: `listen` sends
 *          the clip to Scribe (`scribe_v1`) and yields its words as one final transcript; `speak` returns Flash
 *          (`eleven_flash_v2_5`) audio in the request's PCM or mu-law format.
 * Boundary: server only, run through `SpeechService`, which reads the session's facts from its policy port, refuses a
 *           minor's session before resolving this driver, keeps a session to its region (`servedRegion` is `eu`) and
 *           meters `speech.seconds`; each call first requires the service's grant (`assertSpeechGrant`), so a driver
 *           loaded straight from the `ConnectionStore` refuses. `check` and `speak` go through the managed client
 *           (`this.api`), so auth, retries, error scrubbing and the egress allowlist apply. Scribe takes the clip as a
 *           multipart file, which the managed client cannot send, so `listen` posts it with `fetch` to the
 *           Integration's own EU origin and nowhere else. Every call runs in zero-retention mode
 *           (`enable_logging=false`), so `retainsAudio` is false. A clip is held in memory for the request only, up to
 *           `VOICE_CLIP_LIMITS`; the key is a `@Secret`, sent in a header, never in a URL or a log. A provider error
 *           fails with its status only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 5, 26 and 27); ADR 0376 (decisions 1, 2 and 7); ADR 0308; STA-3329.
 */
import { Secret } from "@stackra/config";
import { AudioEncoding } from "@stackra/integrations/contracts";
import type {
  AudioFormat,
  Speech,
  SpeechRequest,
  Transcript,
} from "@stackra/integrations/contracts";
import { ConnectedAccount, Connection, assertSpeechGrant } from "@stackra/integrations";

import { clipBytesOf } from "#core/functions/clip-bytes-of.function";
import { collectAudio } from "#core/functions/collect-audio.function";
import { wavOf } from "#core/functions/wav-of.function";
import type { ElevenLabsSpeechIntegration } from "#core/integrations/eleven-labs-speech.integration";

/** The Integration's EU origin, the only host `listen` posts to (the same as its `baseUrl`). */
const EU_ORIGIN = "https://api.eu.residency.elevenlabs.io";

/** ElevenLabs' output format for a request's audio format. */
function outputFormatOf(format: AudioFormat): string {
  if (format.encoding === AudioEncoding.Mulaw && format.sampleRate === 8000) return "ulaw_8000";
  if (format.encoding === AudioEncoding.Linear16 && format.channels === 1)
    return `pcm_${format.sampleRate}`;
  throw new Error("format_not_offered");
}

/** One scope's ElevenLabs account, for speech in the EU. */
export class ElevenLabsSpeechConnection
  extends Connection<ElevenLabsSpeechIntegration>
  implements Speech
{
  /** The account's API key. */
  @Secret("ELEVENLABS_SPEECH_API_KEY")
  apiKey!: string;

  /** ElevenLabs keeps no audio or text in zero-retention mode, which every call uses. */
  get retainsAudio(): false {
    return false;
  }

  /** The region this connection serves from: the EU residency host. */
  servedRegion(): string {
    return "eu";
  }

  /** Proves the key works and names the account. */
  async check(): Promise<ConnectedAccount> {
    const user = await this.api.get<{ readonly user_id?: string }>("/v1/user");
    return ConnectedAccount.create({ id: user.user_id ?? "elevenlabs" });
  }

  /**
   * Recognises the clip with Scribe.
   *
   * @yields one final transcript of the whole clip.
   */
  async *listen(
    audio: AsyncIterable<Uint8Array>,
    request: SpeechRequest,
  ): AsyncIterable<Transcript> {
    // Only a request `SpeechService` checked and meters may run (re-review R-L2).
    assertSpeechGrant(request);
    const clip = wavOf(await collectAudio(audio, clipBytesOf(request.format)), request.format);
    const form = new FormData();
    form.set("model_id", "scribe_v1");
    form.set("language_code", request.speech.language.split("-")[0] ?? request.speech.language);
    form.set("file", new Blob([clip.buffer as ArrayBuffer], { type: "audio/wav" }), "clip.wav");
    const response = await fetch(`${EU_ORIGIN}/v1/speech-to-text?enable_logging=false`, {
      method: "POST",
      headers: { "xi-api-key": this.apiKey },
      body: form,
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    if (!response.ok) throw new Error(`elevenlabs_failed: ${response.status}`);
    const heard = (await response.json()) as { readonly text?: string };
    yield { text: heard.text ?? "", final: true, language: request.speech.language };
  }

  /**
   * Synthesises `text` with Flash.
   *
   * @yields the audio, as one chunk.
   */
  async *speak(text: string, request: SpeechRequest): AsyncIterable<Uint8Array> {
    assertSpeechGrant(request);
    const voice = request.speech.voice;
    if (voice === undefined) throw new Error("voice_missing");
    yield await this.api.post<Uint8Array>(
      `/v1/text-to-speech/${encodeURIComponent(voice)}/stream`,
      { text, model_id: "eleven_flash_v2_5" },
      {
        query: { output_format: outputFormatOf(request.format), enable_logging: false },
        bytes: true,
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      },
    );
  }
}
