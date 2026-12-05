/**
 * Stackra file contract:
 * Purpose: `renderBakeoffReport(summary, samples, meta)`, the bake-off report in Markdown: the date and setup, every
 *          clip's id, dialect and provenance, a table of each driver's pooled error rate overall and per dialect with
 *          its median latencies and failures, the numbers' pick, and the decision left for the owner to write.
 * Boundary: pure. It writes counts, rates and timings only, never a reference sentence, a transcript or audio, so the
 *           report can be shared without anyone's words in it. Rates are percentages with one decimal.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the default comes from our own numbers; decision 27); STA-3330.
 */
import type { BakeoffSample } from "#core/types/bakeoff-sample.type";
import type { BakeoffSummary } from "#core/types/bakeoff-summary.type";

/** The dialects in the report's column order. */
const DIALECTS = Object.freeze(["gulf", "egyptian", "levantine", "msa", "mixed"] as const);

/** A rate as a percentage with one decimal, or a dash. */
const percent = (rate: number | undefined): string =>
  rate === undefined ? "—" : `${(rate * 100).toFixed(1)}%`;

/** Milliseconds rounded, or a dash. */
const ms = (value: number | undefined): string =>
  value === undefined ? "—" : `${Math.round(value)} ms`;

/** A clip's provenance in words. */
const provenance = (sample: BakeoffSample): string => {
  if (sample.source.kind === "synthetic") return `synthetic (${sample.source.note})`;
  if (sample.source.kind === "licensed")
    return `licensed (${sample.source.licence ?? ""}${sample.source.citation ? `, ${sample.source.citation}` : ""})`;
  return `consented (record ${sample.source.consentRecord ?? ""})`;
};

/**
 * Writes the bake-off report as Markdown from the summary and the clips that were run.
 *
 * @param summary - the bake-off's numbers and pick.
 * @param samples - the clips that were run.
 * @param meta - the run's date and, optionally, a line on the setup (network, region, models).
 * @returns the report as Markdown.
 * @example
 * renderBakeoffReport(summarizeBakeoff(results), BAKEOFF_SAMPLES, { date: "2026-12-05" });
 */
export function renderBakeoffReport(
  summary: BakeoffSummary,
  samples: readonly BakeoffSample[],
  meta: { readonly date: string; readonly setup?: string },
): string {
  const header = `| Driver | Overall | ${DIALECTS.join(" | ")} | First result | Total | Failures |`;
  const rule = `| ${["---", "---", ...DIALECTS.map(() => "---"), "---", "---", "---"].join(" | ")} |`;
  const rows = summary.drivers.map(
    (row) =>
      `| ${row.driver} | ${percent(row.overall.words > 0 ? row.overall.rate : undefined)} | ${DIALECTS.map(
        (dialect) => percent(row.dialects[dialect]?.rate),
      ).join(
        " | ",
      )} | ${ms(row.medianFirstResultMs)} | ${ms(row.medianTotalMs)} | ${row.failures} |`,
  );
  return [
    "# Arabic speech bake-off",
    "",
    `Run on ${meta.date}.${meta.setup === undefined ? "" : ` ${meta.setup}`}`,
    "",
    "Word error rate after Arabic folding (diacritics, alef and ya forms, digits, punctuation), pooled over the",
    "clips; latency is the median time to the first result and to the end of the stream.",
    "",
    "## Clips",
    "",
    "| Clip | Dialect | Provenance |",
    "| --- | --- | --- |",
    ...samples.map((sample) => `| ${sample.id} | ${sample.dialect} | ${provenance(sample)} |`),
    "",
    "## Results",
    "",
    header,
    rule,
    ...rows,
    "",
    "## Pick",
    "",
    `Default provider: ${summary.pick ?? "none (every driver failed)"}`,
    "",
    "## Decision",
    "",
    "The owner's decision and its reasons go here; the pick above is the numbers' answer only.",
    "",
  ].join("\n");
}
