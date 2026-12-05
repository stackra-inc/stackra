/**
 * Stackra file contract:
 * Purpose: proves the cloud speech drivers (STA-3329, ADR 0538 decisions 26 and 27): every kit `Speech` connection
 *          keeps no audio (`retainsAudio: false`); ElevenLabs recognises with Scribe and speaks with Flash on the EU
 *          residency host when the connection is EU, always in zero-retention mode, with the key in its header and
 *          never in a URL; Workers AI recognises with Whisper, sending a WAV built from the PCM, and refuses to speak;
 *          a provider error fails without echoing audio; and `withVoiceTerms` refuses before any request for a minor,
 *          for a call that needs zero retention from a provider that does not offer it, and for a region the
 *          connection does not serve, from facts the server resolved.
 * Boundary: unit tier; `fetch` is a stub that records each request and answers with canned JSON or bytes. No real API
 *           call, no real audio (silence of the right length), no secret.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 26 and 27); ADR 0376; STA-3329.
 */
import { AudioEncoding } from "@stackra/integrations/contracts";
import type { SpeechRequest } from "@stackra/integrations/contracts";
import type { Connection, ConnectionFields } from "@stackra/integrations";
import { makeConnection } from "@stackra/integrations/testing";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ElevenLabsSpeechConnection } from "#core/connections/eleven-labs-speech.connection";
import { WorkersAiSpeechConnection } from "#core/connections/workers-ai-speech.connection";
import { VOICE_SPEECH_CONNECTIONS } from "#core/constants/voice-speech-connections.constant";
import { withVoiceTerms } from "#core/functions/with-voice-terms.function";

/** One second of 16 kHz mono 16-bit silence. */
const SILENCE = new Uint8Array(32_000);

/**
 * The audio stream of one second of silence.
 *
 * @yields the silence, in one chunk.
 */
const audio = async function* () {
  yield SILENCE;
};

/** A recognition or synthesis request in Egyptian Arabic. */
const REQUEST: SpeechRequest = {
  speech: { language: "ar-EG", voice: "voice_1" },
  format: { encoding: AudioEncoding.Linear16, sampleRate: 16_000, channels: 1 },
};

/** Collects a stream. */
async function collect<T>(stream: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of stream) out.push(item);
  return out;
}

/** Stubs `fetch` with one answer and returns the recorded calls. */
function stubFetch(answer: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return answer();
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

/** The ElevenLabs connection with an EU residency. */
const elevenLabs = () =>
  makeConnection(ElevenLabsSpeechConnection, {
    api: {} as never,
    fields: fieldsOf<ElevenLabsSpeechConnection>({ apiKey: "xi_test", residency: "eu" }),
  });

/** The Workers AI connection. */
const workersAi = () =>
  makeConnection(WorkersAiSpeechConnection, {
    api: {} as never,
    fields: fieldsOf<WorkersAiSpeechConnection>({ apiToken: "cf_test", accountId: "acct_1" }),
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the kit's speech connections", () => {
  it("keep no audio, every one of them", () => {
    expect(VOICE_SPEECH_CONNECTIONS.length).toBeGreaterThan(0);
    for (const Type of VOICE_SPEECH_CONNECTIONS) expect(new Type().retainsAudio).toBe(false);
  });
});

describe("ElevenLabsSpeechConnection", () => {
  it("recognises with Scribe on the EU host in zero-retention mode, the key in its header", async () => {
    const calls = stubFetch(() => Response.json({ text: "عايز أحجز", language_code: "ara" }));
    const heard = await collect(elevenLabs().listen(audio(), REQUEST));
    expect(heard).toEqual([{ text: "عايز أحجز", final: true, language: "ar-EG" }]);
    const [call] = calls;
    expect(call?.url).toBe(
      "https://api.eu.residency.elevenlabs.io/v1/speech-to-text?enable_logging=false",
    );
    expect(call?.url).not.toContain("xi_test");
    expect(new Headers(call?.init.headers).get("xi-api-key")).toBe("xi_test");
    const form = call?.init.body as FormData;
    expect(form.get("model_id")).toBe("scribe_v1");
    expect(form.get("language_code")).toBe("ar");
    expect(form.get("file")).toBeInstanceOf(Blob);
  });

  it("speaks with Flash as streamed PCM, in zero-retention mode", async () => {
    const calls = stubFetch(() => new Response(new Uint8Array([1, 2, 3, 4])));
    const sound = await collect(elevenLabs().speak("أهلا", REQUEST));
    expect(sound.reduce((total, chunk) => total + chunk.length, 0)).toBe(4);
    expect(calls[0]?.url).toBe(
      "https://api.eu.residency.elevenlabs.io/v1/text-to-speech/voice_1/stream?output_format=pcm_16000&enable_logging=false",
    );
    expect(JSON.parse(String(calls[0]?.init.body))).toMatchObject({
      text: "أهلا",
      model_id: "eleven_flash_v2_5",
    });
  });

  it("fails on a provider error without echoing the audio", async () => {
    stubFetch(() => new Response("upstream says no", { status: 500 }));
    await expect(collect(elevenLabs().listen(audio(), REQUEST))).rejects.toThrow(
      "elevenlabs_failed: 500",
    );
  });
});

describe("WorkersAiSpeechConnection", () => {
  it("recognises with Whisper from a WAV built from the PCM", async () => {
    const calls = stubFetch(() => Response.json({ success: true, result: { text: "مرحبا" } }));
    const heard = await collect(workersAi().listen(audio(), REQUEST));
    expect(heard).toEqual([{ text: "مرحبا", final: true, language: "ar-EG" }]);
    expect(calls[0]?.url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/acct_1/ai/run/@cf/openai/whisper-large-v3-turbo",
    );
    expect(new Headers(calls[0]?.init.headers).get("authorization")).toBe("Bearer cf_test");
    const body = JSON.parse(String(calls[0]?.init.body)) as { audio: string; language: string };
    expect(body.language).toBe("ar");
    expect(atob(body.audio).slice(0, 4)).toBe("RIFF");
  });

  it("refuses to speak: no Arabic voice is offered", async () => {
    stubFetch(() => Response.json({}));
    await expect(collect(workersAi().speak("أهلا", REQUEST))).rejects.toThrow("speak_not_offered");
  });
});

describe("withVoiceTerms", () => {
  it.each([
    ["minor", { minor: true, zeroRetention: false, region: "eu" }],
    ["region", { minor: false, zeroRetention: false, region: "me" }],
  ] as const)("refuses for %s before any request", async (code, facts) => {
    const calls = stubFetch(() => Response.json({ text: "x" }));
    const speech = withVoiceTerms(elevenLabs(), () => facts);
    await expect(collect(speech.listen(audio(), REQUEST))).rejects.toThrow(
      `voice_terms_refused: ${code}`,
    );
    await expect(collect(speech.speak("x", REQUEST))).rejects.toThrow(
      `voice_terms_refused: ${code}`,
    );
    expect(calls).toHaveLength(0);
  });

  it("refuses a call that needs zero retention from a provider that does not offer it", async () => {
    const calls = stubFetch(() => Response.json({ result: { text: "x" } }));
    const speech = withVoiceTerms(workersAi(), () => ({
      minor: false,
      zeroRetention: true,
      region: undefined,
    }));
    await expect(collect(speech.listen(audio(), REQUEST))).rejects.toThrow(
      "voice_terms_refused: retention",
    );
    expect(calls).toHaveLength(0);
  });

  it("passes an adult's call that fits the terms through, keeping no audio", async () => {
    stubFetch(() => Response.json({ text: "تمام", language_code: "ara" }));
    const speech = withVoiceTerms(elevenLabs(), () => ({
      minor: false,
      zeroRetention: true,
      region: "eu",
    }));
    expect(speech.retainsAudio).toBe(false);
    expect(await collect(speech.listen(audio(), REQUEST))).toEqual([
      { text: "تمام", final: true, language: "ar-EG" },
    ]);
  });
});
