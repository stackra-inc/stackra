/**
 * Stackra file contract:
 * Purpose: `WorkersAiSpeechConnection`, one scope's Cloudflare account as a `Speech` driver: `listen` sends the clip as
 *          a WAV to Workers AI Whisper (`@cf/openai/whisper-large-v3-turbo`) and yields its words as one final
 *          transcript; `speak` is refused, since Workers AI offers no Arabic voice.
 * Boundary: server only: the token is a `@Secret`, sent as a bearer header, never in a URL or a log. The kit asks for
 *           nothing to be kept and holds the clip in memory for the request only, so `retainsAudio` is false; the
 *           provider is not recorded as zero retention (`VOICE_PROVIDER_TERMS`), so `withVoiceTerms` keeps calls that
 *           need it away. Run it through `SpeechService`, which meters `speech.seconds`. A provider error fails with
 *           its status only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decisions 1, 2 and 7); ADR 0308; STA-3329.
 */
import { Secret } from "@stackra/config";
import type { Speech, SpeechRequest, Transcript } from "@stackra/integrations/contracts";
import { ConnectedAccount, Connection } from "@stackra/integrations";

import { VOICE_PROVIDER_TERMS } from "#core/constants/voice-provider-terms.constant";
import { collectAudio } from "#core/functions/collect-audio.function";
import { wavOf } from "#core/functions/wav-of.function";
import type { WorkersAiSpeechIntegration } from "#core/integrations/workers-ai-speech.integration";
import type { VoiceProviderTerms } from "#core/types/voice-provider-terms.type";

/** The Cloudflare API. */
const API = "https://api.cloudflare.com/client/v4";

/** The Whisper model the kit calls. */
const WHISPER = "@cf/openai/whisper-large-v3-turbo";

/** How many bytes go into one `fromCodePoint` call. */
const CHUNK = 32_768;

/** The bytes as base64, in chunks so a long clip does not overflow the argument list. */
function base64Of(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += CHUNK)
    binary += String.fromCodePoint(...bytes.subarray(at, at + CHUNK));
  return btoa(binary);
}

/** One scope's Cloudflare account, for speech. */
export class WorkersAiSpeechConnection
  extends Connection<WorkersAiSpeechIntegration>
  implements Speech
{
  /** The account's API token. */
  @Secret("WORKERS_AI_SPEECH_API_TOKEN")
  apiToken!: string;

  /** The Cloudflare account id. */
  accountId!: string;

  /** The kit keeps no audio and asks the provider to keep none. */
  get retainsAudio(): false {
    return false;
  }

  /** Workers AI's recorded terms. */
  voiceTerms(): VoiceProviderTerms {
    return VOICE_PROVIDER_TERMS.workers_ai;
  }

  /** Workers AI promises no region. */
  servedRegion(): string {
    return "global";
  }

  /** Proves the token works and names it. */
  async check(): Promise<ConnectedAccount> {
    const response = await fetch(`${API}/user/tokens/verify`, {
      headers: { authorization: `Bearer ${this.apiToken}` },
    });
    if (!response.ok) throw new Error(`workers_ai_failed: ${response.status}`);
    const token = (await response.json()) as { readonly result?: { readonly id?: string } };
    return ConnectedAccount.create({ id: token.result?.id ?? this.accountId });
  }

  /**
   * Recognises the clip with Whisper.
   *
   * @yields one final transcript of the whole clip.
   */
  async *listen(
    audio: AsyncIterable<Uint8Array>,
    request: SpeechRequest,
  ): AsyncIterable<Transcript> {
    const clip = wavOf(await collectAudio(audio), request.format);
    const response = await fetch(
      `${API}/accounts/${encodeURIComponent(this.accountId)}/ai/run/${WHISPER}`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiToken}`, "content-type": "application/json" },
        body: JSON.stringify({
          audio: base64Of(clip),
          language: request.speech.language.split("-")[0] ?? request.speech.language,
        }),
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      },
    );
    if (!response.ok) throw new Error(`workers_ai_failed: ${response.status}`);
    const heard = (await response.json()) as { readonly result?: { readonly text?: string } };
    yield { text: heard.result?.text ?? "", final: true, language: request.speech.language };
  }

  /** Workers AI offers no Arabic voice, so synthesis is refused on the first read. */
  speak(_text: string, _request: SpeechRequest): AsyncIterable<Uint8Array> {
    return {
      [Symbol.asyncIterator]: () => ({
        next: () => Promise.reject(new Error("speak_not_offered")),
      }),
    };
  }
}
