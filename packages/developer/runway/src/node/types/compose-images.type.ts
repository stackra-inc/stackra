/**
 * Stackra file contract:
 * Purpose: `ComposeImages`, the images one Compose deploy runs (R4-H2, STA-3273): one image for an app of one member,
 *          or one image per member, by member key, for an app of several (each member in its own process).
 * Boundary: a type only; `composeImagesOf` answers it from a given image, the pin, or the last build.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins its image); STA-3273.
 */

/** The images one deploy runs. */
export type ComposeImages = {
  /** The image: the one image, or the first member's (the migrate one-off runs it). */
  readonly image: string;
  /** One image per member, by member key, when the app has several members. */
  readonly members?: Readonly<Record<string, string>>;
};
