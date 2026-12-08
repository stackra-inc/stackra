/**
 * Stackra file contract:
 * Purpose: `GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA`, the zod schema this package ships for `GooglePlayIntegrityConfig`
 *          (exported as `GooglePlayIntegrityConfig$`): the Android package a verdict must name, the Google service
 *          account key (a secret), how old a verdict may be, whether only a Play-recognised app passes, and how long
 *          the driver waits for Google.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults, which equal `GooglePlayIntegrityOptions`' initializers (tested): no package and no key, so
 *           every Android proof is `unverifiable` and a deploy without the owner's Google credential still works in
 *           monitor mode. The key is any string here; the driver answers `unverifiable` for one it cannot read rather
 *           than failing the whole configuration.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decision 26); ADR 0173 (secrets are names).
 */
import { z } from "zod";

/** An Android application id: two or more dot-separated segments, each starting with a letter. */
const ANDROID_PACKAGE = /^([A-Za-z][A-Za-z0-9_]*\.)+[A-Za-z][A-Za-z0-9_]*$/;

// shortcut: authored until gen compiles this package's GooglePlayIntegrityOptions into #stackra/schemas (STA-339).
/** The shipped `GooglePlayIntegrityConfig$`. */
export const GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA = z.object({
  packageName: z.union([z.literal(""), z.string().regex(ANDROID_PACKAGE)]).default(""),
  serviceAccount: z.string().default(""),
  maxAgeSeconds: z.number().int().min(30).max(3600).default(300),
  requirePlayRecognized: z.boolean().default(true),
  timeoutSeconds: z.number().int().min(1).max(30).default(5),
});
