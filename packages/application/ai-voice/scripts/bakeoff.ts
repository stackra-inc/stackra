/**
 * Stackra file contract:
 * Purpose: `STACKRA_SPEECH_BAKEOFF=1 node scripts/bakeoff.ts --audio <dir> --drivers <module> --out <file> [--setup
 *          <text>]`: the owner's scripted run of the Arabic speech bake-off. It reads the fixed clips from an audio
 *          folder outside every repository (16 kHz mono 16-bit WAV, the header checked), runs each `Speech` driver the
 *          given module exports (`export const drivers = { … }`), and writes the Markdown report.
 * Boundary: a manual tool, never run by tests or CI. It refuses an audio folder or a report path inside a git
 *           repository, so no clip and no report lands in one by mistake. It reads each clip once into memory, keeps no
 *           copy, logs no audio and no transcript, and prints only the report's path. The drivers module builds the
 *           real drivers with the owner's own credentials; this script names no provider and reads no secret. The
 *           `STACKRA_SPEECH_BAKEOFF=1` opt-in is what lets `testSpeechGrant` mint outside a test runner.
 * Runtime: node
 * Governing contract: ADR 0538 (decisions 5 and 27: the bake-off on clips kept outside every repository); STA-3330.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import type { Speech } from "@stackra/integrations/contracts";
import { testSpeechGrant } from "@stackra/integrations/testing";

import { AudioEncoding } from "@stackra/integrations/contracts";

import { BAKEOFF_SAMPLES } from "#core/constants/bakeoff-samples.constant";
import { readWav } from "#core/functions/read-wav.function";
import { renderBakeoffReport } from "#core/functions/render-bakeoff-report.function";
import { runBakeoff } from "#core/functions/run-bakeoff.function";
import { summarizeBakeoff } from "#core/functions/summarize-bakeoff.function";

/** The clips' format: 16 kHz mono 16-bit PCM WAV. */
const PCM_16K = { encoding: AudioEncoding.Linear16, sampleRate: 16_000, channels: 1 } as const;

/** True when `path` sits inside a git repository (a `.git` in it or any folder above it). */
function insideRepository(path: string): boolean {
  let folder = resolve(path);
  while (true) {
    if (existsSync(join(folder, ".git"))) return true;
    const parent = dirname(folder);
    if (parent === folder) return false;
    folder = parent;
  }
}

const { values } = parseArgs({
  options: {
    audio: { type: "string" },
    drivers: { type: "string" },
    out: { type: "string" },
    setup: { type: "string" },
  },
});
const { audio, drivers: driversModule, out, setup } = values;
if (audio === undefined || driversModule === undefined || out === undefined) {
  process.stderr.write(
    "usage: STACKRA_SPEECH_BAKEOFF=1 node scripts/bakeoff.ts --audio <dir> --drivers <module> --out <file>\n",
  );
  process.exit(2);
}
if (insideRepository(audio) || insideRepository(dirname(resolve(out)))) {
  process.stderr.write(
    "bakeoff: the audio folder and the report must sit outside every git repository\n",
  );
  process.exit(2);
}
const loaded = (await import(pathToFileURL(resolve(driversModule)).href)) as {
  readonly drivers?: Readonly<Record<string, Speech>>;
};
if (loaded.drivers === undefined) {
  process.stderr.write("bakeoff: the drivers module must export `drivers`\n");
  process.exit(2);
}
const results = await runBakeoff({
  drivers: loaded.drivers,
  samples: BAKEOFF_SAMPLES,
  loadAudio: async function* (sample) {
    // the WAV header is read and checked, so a clip in another format is refused, never scored as noise
    yield readWav(new Uint8Array(await readFile(join(audio, sample.audio))), PCM_16K);
  },
  format: PCM_16K,
  now: () => performance.now(),
  // test-only: the bake-off calls drivers directly, outside SpeechService, on synthetic or consented adult clips
  grant: testSpeechGrant(),
});
const report = renderBakeoffReport(summarizeBakeoff(results), BAKEOFF_SAMPLES, {
  date: new Date().toISOString().slice(0, 10),
  ...(setup === undefined ? {} : { setup }),
});
await writeFile(out, report);
process.stdout.write(`bakeoff: report written to ${out}\n`);
