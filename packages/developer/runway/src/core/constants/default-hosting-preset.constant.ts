/**
 * Stackra file contract:
 * Purpose: `DEFAULT_HOSTING_PRESET`, the hosting preset a root runway gets when it names none: `compose`, self-hosting
 *          on one Docker host (owner ruling 2 of 2026-12-04). The engine's cloud is never the default (ruling 1).
 * Boundary: one value; `resolveRootRunway` reads it, and `stackra runway show --resolved` marks it `built-in`.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (recommendation 2: the default deploy target is self-host).
 */
import { HostingPreset } from "#core/enums/hosting-preset.enum";

/** The preset of a root runway with no `hosting` line. */
export const DEFAULT_HOSTING_PRESET: HostingPreset = HostingPreset.Compose;
