/**
 * Stackra file contract:
 * Purpose: `ElevenLabsSpeechConnection`, one scope's ElevenLabs account as a `Speech` driver: `listen` sends the clip
 *          to Scribe (`scribe_v1`) and yields its words as one final transcript; `speak` streams Flash
 *          (`eleven_flash_v2_5`) audio in the request's PCM or mu-law format.
 * Boundary: server only: the key is a `@Secret`, sent in the `xi-api-key` header, never in a URL or a log. Every call
 *           runs in zero-retention mode (`enable_logging=false`), and an EU connection calls the EU residency host, so
 *           `retainsAudio` is false. The clip is held in memory for the request only. Run it through `SpeechService`,
 *           which meters `speech.seconds` (`VoiceMeter`), and bind the server's facts with `withVoiceTerms`. A provider
 *           error fails with its status only, never the audio or the body.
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
import { ConnectedAccount, Connection } from "@stackra/integrations";

import { VOICE_PROVIDER_TERMS } from "#core/constants/voice-provider-terms.constant";
import { collectAudio } from "#core/functions/collect-audio.function";
import { wavOf } from "#core/functions/wav-of.function";
import type { ElevenLabsSpeechIntegration } from "#core/integrations/eleven-labs-speech.integration";
import type { VoiceProviderTerms } from "#core/types/voice-provider-terms.type";

/** The API host for each residency. */
const HOSTS = Object.freeze({
  eu: "https://api.eu.residency.elevenlabs.io",
  us: "https://api.elevenlabs.io",
} as const);

/** Zero-retention mode on every call. */
const NO_LOGGING = "enable_logging=false";

/** ElevenLabs' output format for a request's audio format. */
function outputFormatOf(format: AudioFormat): string {
  if (format.encoding === AudioEncoding.Mulaw && format.sampleRate === 8000) return "ulaw_8000";
  if (format.encoding === AudioEncoding.Linear16 && format.channels === 1)
    return `pcm_${format.sampleRate}`;
  throw new Error("format_not_offered");
}

/** One scope's ElevenLabs account, for speech. */
export class ElevenLabsSpeechConnection
  extends Connection<ElevenLabsSpeechIntegration>
  implements Speech
{
  /** The account's API key. */
  @Secret("ELEVENLABS_SPEECH_API_KEY")
  apiKey!: string;

  /** Where the account's data stays: `eu` calls the EU residency host. */
  residency!: "eu" | "us";

  /** ElevenLabs keeps no audio or text in zero-retention mode, which every call uses. */
  get retainsAudio(): false {
    return false;
  }

  /** ElevenLabs' recorded terms. */
  voiceTerms(): VoiceProviderTerms {
    return VOICE_PROVIDER_TERMS.elevenlabs;
  }

  /** The region this connection serves from. */
  servedRegion(): string {
    return this.residency;
  }

  /** Proves the key works and names the account. */
  async check(): Promise<ConnectedAccount> {
    const response = await fetch(`${HOSTS[this.residency]}/v1/user`, {
      headers: { "xi-api-key": this.apiKey },
    });
    if (!response.ok) throw new Error(`elevenlabs_failed: ${response.status}`);
    const user = (await response.json()) as { readonly user_id?: string };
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
    const clip = wavOf(await collectAudio(audio), request.format);
    const form = new FormData();
    form.set("model_id", "scribe_v1");
    form.set("language_code", request.speech.language.split("-")[0] ?? request.speech.language);
    form.set("file", new Blob([clip.buffer as ArrayBuffer], { type: "audio/wav" }), "clip.wav");
    const response = await fetch(`${HOSTS[this.residency]}/v1/speech-to-text?${NO_LOGGING}`, {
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
   * @yields the audio, chunk by chunk, as it streams.
   */
  async *speak(text: string, request: SpeechRequest): AsyncIterable<Uint8Array> {
    const voice = request.speech.voice;
    if (voice === undefined) throw new Error("voice_missing");
    const query = `output_format=${outputFormatOf(request.format)}&${NO_LOGGING}`;
    const response = await fetch(
      `${HOSTS[this.residency]}/v1/text-to-speech/${encodeURIComponent(voice)}/stream?${query}`,
      {
        method: "POST",
        headers: { "xi-api-key": this.apiKey, "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      },
    );
    if (!response.ok || response.body === null)
      throw new Error(`elevenlabs_failed: ${response.status}`);
    for await (const chunk of response.body) yield chunk;
  }
}
