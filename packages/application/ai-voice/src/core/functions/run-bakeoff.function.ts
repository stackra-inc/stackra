/**
 * Stackra file contract:
 * Purpose: `runBakeoff(options)`, the speech bake-off run: each clip's audio goes to each `Speech` driver in turn, the
 *          final words are scored against the reference (`wordErrorRate`), and the time to the first result and to the
 *          end are measured on the given clock; a driver's failure is recorded and the run goes on.
 * Boundary: it refuses to start when a clip has no provenance: a licensed clip needs its licence, a person's voice its
 *           consent record (ADR 0538 decision 27). The audio comes from the caller's `loadAudio`, which reads it from
 *           outside the repository; the harness keeps no audio and returns no transcript, only counts and timings.
 *           Drivers run one at a time, so latencies do not compete. The bake-off calls drivers directly, outside
 *           `SpeechService`: a test-only path, so the owner's script passes a grant from `@stackra/integrations/testing`. It calls whatever drivers it is given: the tests
 *           give fakes, and only the owner's run gives real ones.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 5, 26 and 27); STA-3330.
 */
import { AudioEncoding } from "@stackra/integrations/contracts";
import type { AudioFormat, Speech, SpeechGrant } from "@stackra/integrations/contracts";

import { BAKEOFF_DIALECT_TAGS } from "#core/constants/bakeoff-dialect-tags.constant";
import { wordErrorRate } from "#core/functions/word-error-rate.function";
import type { BakeoffResult } from "#core/types/bakeoff-result.type";
import type { BakeoffSample } from "#core/types/bakeoff-sample.type";

/** The clips' format unless the caller says otherwise: 16 kHz mono 16-bit PCM, as a device microphone records. */
const PCM_16K: AudioFormat = Object.freeze({
  encoding: AudioEncoding.Linear16,
  sampleRate: 16_000,
  channels: 1,
});

/** True when the clip says where it comes from well enough to be used. */
const hasProvenance = (sample: BakeoffSample): boolean =>
  sample.source.kind === "synthetic" ||
  (sample.source.kind === "licensed" && (sample.source.licence ?? "") !== "") ||
  (sample.source.kind === "consented" && (sample.source.consentRecord ?? "") !== "");

/** One driver on one clip. */
async function runOne(
  name: string,
  driver: Speech,
  sample: BakeoffSample,
  options: {
    readonly loadAudio: (sample: BakeoffSample) => AsyncIterable<Uint8Array>;
    readonly format: AudioFormat;
    readonly hintsOf: ((sample: BakeoffSample) => readonly string[]) | undefined;
    readonly now: () => number;
    readonly grant: SpeechGrant | undefined;
  },
): Promise<BakeoffResult> {
  const base = { driver: name, sample: sample.id, dialect: sample.dialect };
  const started = options.now();
  let first: number | undefined;
  const finals: string[] = [];
  try {
    const hints = options.hintsOf?.(sample);
    for await (const transcript of driver.listen(options.loadAudio(sample), {
      speech: { language: BAKEOFF_DIALECT_TAGS[sample.dialect] },
      format: options.format,
      ...(hints === undefined ? {} : { hints }),
      ...(options.grant === undefined ? {} : { grant: options.grant }),
    })) {
      first ??= options.now() - started;
      if (transcript.final) finals.push(transcript.text);
    }
    return {
      ...base,
      score: wordErrorRate(sample.reference, finals.join(" ")),
      ...(first === undefined ? {} : { firstResultMs: first }),
      totalMs: options.now() - started,
    };
  } catch (error) {
    return { ...base, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Runs every driver on every clip.
 *
 * @param options - the drivers by name, the clips, how to read a clip's audio, its format, optional recogniser hints,
 *   and the clock in milliseconds.
 * @returns one result per driver and clip, in driver then clip order.
 * @example
 * const drivers = { elevenlabs, whisper };
 * const results = await runBakeoff({ drivers, samples: BAKEOFF_SAMPLES, loadAudio, now: Date.now });
 */
export async function runBakeoff(options: {
  readonly drivers: Readonly<Record<string, Speech>>;
  readonly samples: readonly BakeoffSample[];
  readonly loadAudio: (sample: BakeoffSample) => AsyncIterable<Uint8Array>;
  readonly format?: AudioFormat;
  readonly hintsOf?: (sample: BakeoffSample) => readonly string[];
  readonly now: () => number;
  readonly grant?: SpeechGrant;
}): Promise<readonly BakeoffResult[]> {
  const missing = options.samples.find((sample) => !hasProvenance(sample));
  if (missing !== undefined) throw new Error(`sample_without_provenance: ${missing.id}`);
  const results: BakeoffResult[] = [];
  for (const [name, driver] of Object.entries(options.drivers))
    for (const sample of options.samples)
      results.push(
        // one at a time on purpose, so each provider's latency is measured alone
        // oxlint-disable-next-line no-await-in-loop -- reason: sequential runs keep latencies independent
        await runOne(name, driver, sample, {
          loadAudio: options.loadAudio,
          format: options.format ?? PCM_16K,
          hintsOf: options.hintsOf,
          now: options.now,
          grant: options.grant,
        }),
      );
  return results;
}
