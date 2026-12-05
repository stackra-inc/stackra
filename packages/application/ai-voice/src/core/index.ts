/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/ai-voice: the Arabic speech bake-off harness (`runBakeoff`,
 *          `summarizeBakeoff`, `renderBakeoffReport`, `wordErrorRate`, `foldTranscript`, the fixed `BAKEOFF_SAMPLES`
 *          and their dialect tags), and the cloud speech drivers for the `Speech` port (`ElevenLabsSpeechConnection`,
 *          `WorkersAiSpeechConnection`, their integrations, `VOICE_CLIP_LIMITS` and `clipBytesOf`), until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Isomorphic: no audio library; the drivers run on the server
 *           only, through `SpeechService`, which enforces the server's facts (minor, region, retention).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 5); STA-3330.
 */
export { ElevenLabsSpeechConnection } from "#core/connections/eleven-labs-speech.connection";
export { WorkersAiSpeechConnection } from "#core/connections/workers-ai-speech.connection";
export { BAKEOFF_DIALECT_TAGS } from "#core/constants/bakeoff-dialect-tags.constant";
export { BAKEOFF_SAMPLES } from "#core/constants/bakeoff-samples.constant";
export { VOICE_CLIP_LIMITS } from "#core/constants/voice-clip-limits.constant";
export { VOICE_SPEECH_CONNECTIONS } from "#core/constants/voice-speech-connections.constant";
export { clipBytesOf } from "#core/functions/clip-bytes-of.function";
export { readWav } from "#core/functions/read-wav.function";
export { foldTranscript } from "#core/functions/fold-transcript.function";
export { renderBakeoffReport } from "#core/functions/render-bakeoff-report.function";
export { runBakeoff } from "#core/functions/run-bakeoff.function";
export { summarizeBakeoff } from "#core/functions/summarize-bakeoff.function";
export { wordErrorRate } from "#core/functions/word-error-rate.function";
export { ElevenLabsSpeechIntegration } from "#core/integrations/eleven-labs-speech.integration";
export { WorkersAiSpeechIntegration } from "#core/integrations/workers-ai-speech.integration";
export type { BakeoffDialect } from "#core/types/bakeoff-dialect.type";
export type { BakeoffResult } from "#core/types/bakeoff-result.type";
export type { BakeoffSample } from "#core/types/bakeoff-sample.type";
export type { BakeoffSummary } from "#core/types/bakeoff-summary.type";
export type { WordErrorScore } from "#core/types/word-error-score.type";
