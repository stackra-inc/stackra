/**
 * Stackra file contract:
 * Purpose: `MobileApp`, the part of the mobile line's registry (`stackra/mobile@0`'s `MobileShell`, and Figentra OS's
 *          `os/mobile@3`) this package's `./native` entry uses: `screen`, which adds a screen to the app, listed on
 *          its home list unless `listed` is false.
 * Boundary: type only, structural: the line hands its full registry (which also carries the capability flags, the
 *           locale and the direction), and this package names only what it calls, so it needs no dependency on the
 *           line.
 * Runtime: react-native
 * Governing contract: ADR 0436 (decision 2); ADR 0439 (decision 2).
 */
import type { ComponentType } from "react";

/** What this package registers into the mobile app. */
export type MobileApp = {
  /**
   * Adds a screen. Its `name` is unique in the app and is lower-case letters, digits and hyphens (the line refuses
   * and reports any other); its `title` is one string or one per language with `en` as the fallback.
   */
  readonly screen: (screen: {
    readonly name: string;
    readonly title: string | Readonly<Record<string, string>>;
    readonly component: ComponentType;
    readonly order?: number;
    readonly listed?: boolean;
  }) => void;
};
