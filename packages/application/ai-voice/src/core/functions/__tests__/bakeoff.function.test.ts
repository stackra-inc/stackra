/**
 * Stackra file contract:
 * Purpose: tests of the Arabic speech bake-off harness (STA-3330): `foldTranscript` folds diacritics, tatweel, alef
 *          and ya forms, Arabic-Indic digits and punctuation so a dialect's spelling does not count as an error;
 *          `wordErrorRate` counts substitutions, deletions and insertions over the reference's words;
 *          `runBakeoff` sends each sample's audio to each driver, keeps the final words, times the first result and
 *          the whole run on the given clock, records a driver's failure without stopping the others, and refuses a
 *          sample with no provenance (a licence for a licensed clip, a consent record for a person's voice);
 *          `summarizeBakeoff` pools the error rate per driver and dialect and picks the lowest overall, latency
 *          breaking a near tie; `renderBakeoffReport` writes the report with the samples' provenance, the tables and
 *          the pick, and never a transcript.
 * Boundary: unit tier; the drivers are fakes that replay scripted words, the audio is empty, the clock is a counter.
 *           No real API call and no real audio.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 5 and 27: the bake-off before the default
 *                     provider; clips kept outside every repository); STA-3330.
 */
import type { Speech } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BAKEOFF_SAMPLES } from "#core/constants/bakeoff-samples.constant";
import { foldTranscript } from "#core/functions/fold-transcript.function";
import { renderBakeoffReport } from "#core/functions/render-bakeoff-report.function";
import { runBakeoff } from "#core/functions/run-bakeoff.function";
import { summarizeBakeoff } from "#core/functions/summarize-bakeoff.function";
import { wordErrorRate } from "#core/functions/word-error-rate.function";
import type { BakeoffSample } from "#core/types/bakeoff-sample.type";

/** A fake driver that hears each sample as `words(sample id)`, or fails. */
const fakeDriver = (words: (reference: string) => string, fails = false): Speech => ({
  retainsAudio: false,
  listen: async function* (_audio, request) {
    if (fails) throw new Error("provider_down");
    yield { text: "…", final: false, language: request.speech.language };
    yield {
      text: words(String(request.hints?.[0] ?? "")),
      final: true,
      language: request.speech.language,
    };
  },
  speak: async function* () {
    // the bake-off never speaks
  },
});

/** Two synthetic samples. */
const SAMPLES: readonly BakeoffSample[] = [
  {
    id: "egy-1",
    dialect: "egyptian",
    reference: "عايز أحجز ترابيزة لاتنين بكره",
    audio: "egy-1.wav",
    source: { kind: "synthetic", note: "TTS, written for the harness" },
  },
  {
    id: "msa-1",
    dialect: "msa",
    reference: "أريد حجز طاولة لشخصين غدا",
    audio: "msa-1.wav",
    source: { kind: "synthetic", note: "TTS, written for the harness" },
  },
];

/** A clock that moves 10 ms each read. */
const counter = () => {
  let at = 0;
  return () => (at += 10);
};

/** The harness's options with empty audio and the reference handed to the fake as a hint. */
const options = (drivers: Readonly<Record<string, Speech>>, samples = SAMPLES) => ({
  drivers,
  samples,
  loadAudio: async function* () {
    // no audio in a unit test
  },
  hintsOf: (sample: BakeoffSample) => [sample.reference],
  now: counter(),
});

describe("foldTranscript", () => {
  it("folds diacritics, tatweel, alef and ya forms, digits and punctuation", () => {
    expect(foldTranscript("أَهْلاً   وسـهلا، إلى مستشفى ٣!")).toBe("اهلا وسهلا الي مستشفي 3");
  });
});

describe("wordErrorRate", () => {
  it("counts substitutions, deletions and insertions over the reference", () => {
    expect(wordErrorRate("a b c d", "a x c")).toEqual({
      rate: 0.5,
      substitutions: 1,
      deletions: 1,
      insertions: 0,
      words: 4,
    });
    expect(wordErrorRate("a b", "a b c").insertions).toBe(1);
    expect(wordErrorRate("أريد حجز", "اريد حجز").rate).toBe(0);
  });
});

describe("runBakeoff, summarizeBakeoff and renderBakeoffReport", () => {
  it("scores each driver on each sample, keeps going past a failure, and picks the best", async () => {
    const results = await runBakeoff(
      options({
        perfect: fakeDriver((reference) => reference),
        sloppy: fakeDriver((reference) => reference.split(" ").slice(1).join(" ")),
        down: fakeDriver((reference) => reference, true),
      }),
    );
    expect(results).toHaveLength(6);
    const perfect = results.filter((result) => result.driver === "perfect");
    expect(perfect.every((result) => result.score?.rate === 0)).toBe(true);
    expect(perfect[0]?.firstResultMs).toBeGreaterThan(0);
    expect(results.find((result) => result.driver === "down")?.error).toBe("provider_down");
    const summary = summarizeBakeoff(results);
    expect(summary.pick).toBe("perfect");
    expect(
      summary.drivers.find((row) => row.driver === "sloppy")?.dialects["egyptian"]?.rate,
    ).toBeCloseTo(0.2);
    const report = renderBakeoffReport(summary, SAMPLES, { date: "2026-12-05" });
    expect(report).toContain("| perfect |");
    expect(report).toContain("Default provider: perfect");
    expect(report).toContain("egy-1");
    expect(report).not.toContain("عايز أحجز");
  });

  it("refuses a licensed clip without a licence and a person's voice without a consent record", async () => {
    const unlicensed = { ...SAMPLES[0], id: "x", source: { kind: "licensed" } } as BakeoffSample;
    const unconsented = { ...SAMPLES[0], id: "y", source: { kind: "consented" } } as BakeoffSample;
    await expect(
      runBakeoff(options({ perfect: fakeDriver((r) => r) }, [unlicensed])),
    ).rejects.toThrow("sample_without_provenance: x");
    await expect(
      runBakeoff(options({ perfect: fakeDriver((r) => r) }, [unconsented])),
    ).rejects.toThrow("sample_without_provenance: y");
  });

  it("ships a fixed set of synthetic samples over the five dialects, with no audio in the repository", () => {
    const dialects = new Set(BAKEOFF_SAMPLES.map((sample) => sample.dialect));
    expect([...dialects].sort()).toEqual(["egyptian", "gulf", "levantine", "mixed", "msa"]);
    expect(BAKEOFF_SAMPLES.every((sample) => sample.source.kind === "synthetic")).toBe(true);
    expect(BAKEOFF_SAMPLES.every((sample) => !sample.audio.includes("/"))).toBe(true);
  });
});
