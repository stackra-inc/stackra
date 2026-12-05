/**
 * Stackra file contract:
 * Purpose: `WorkersAiSpeechConnection`, one scope's Cloudflare account as a `Speech` driver: `listen` sends the clip as
 *          a WAV to Workers AI Whisper (`@cf/openai/whisper-large-v3-turbo`) and yields its words as one final
 *          transcript; `speak` is refused, since Workers AI offers no Arabic voice.
 * Boundary: server only, run through `SpeechService`, which reads the session's facts from its policy port, refuses a
 *           minor's session before resolving this driver and meters `speech.seconds`; each call first requires the
 *           service's grant (`assertSpeechGrant`), so a driver loaded straight from the `ConnectionStore` refuses.
 *           Every call goes through the managed client (`this.api`): the bearer token is a `@Secret` the client adds,
 *           the egress allowlist holds the call to the Cloudflare API origin, and errors are scrubbed. The kit asks for
 *           nothing to be kept and holds a clip in memory for the request only, up to `VOICE_CLIP_LIMITS`, so
 *           `retainsAudio` is false. Workers AI promises no region (`servedRegion` is `global`), so a session whose
 *           facts name a region never reaches it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decisions 1, 2 and 7); ADR 0308; STA-3329.
 */
import { Secret } from "@stackra/config";
import type { Speech, SpeechRequest, Transcript } from "@stackra/integrations/contracts";
import { ConnectedAccount, Connection, assertSpeechGrant } from "@stackra/integrations";

import { clipBytesOf } from "#core/functions/clip-bytes-of.function";
import { collectAudio } from "#core/functions/collect-audio.function";
import { wavOf } from "#core/functions/wav-of.function";
import type { WorkersAiSpeechIntegration } from "#core/integrations/workers-ai-speech.integration";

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
  apiKey!: string;

  /** The Cloudflare account id. */
  accountId!: string;

  /** The kit keeps no audio and asks the provider to keep none. */
  get retainsAudio(): false {
    return false;
  }

  /** Workers AI promises no region. */
  servedRegion(): string {
    return "global";
  }

  /** Proves the token works and names it. */
  async check(): Promise<ConnectedAccount> {
    const token = await this.api.get<{ readonly result?: { readonly id?: string } }>(
      "/user/tokens/verify",
    );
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
    // Only a request `SpeechService` checked and meters may run (re-review R-L2).
    assertSpeechGrant(request);
    const clip = wavOf(await collectAudio(audio, clipBytesOf(request.format)), request.format);
    const heard = await this.api.post<{ readonly result?: { readonly text?: string } }>(
      `/accounts/${encodeURIComponent(this.accountId)}/ai/run/${WHISPER}`,
      {
        audio: base64Of(clip),
        language: request.speech.language.split("-")[0] ?? request.speech.language,
      },
      request.signal === undefined ? {} : { signal: request.signal },
    );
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
