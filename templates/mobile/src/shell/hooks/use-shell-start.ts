/**
 * Stackra file contract:
 * Purpose: `useShellStart()`, the shell's start as a React hook: reads the device's languages (`expo-localization`)
 *          and the build's capability flags (`expo.extra.capabilities`, which Runway's mobile job writes), allows
 *          right-to-left layout, registers the product modules once (`collectScreens`) and answers the words, the
 *          direction and, once registration is done, the screens and refusals.
 * Boundary: reads device and build facts and runs registration; draws nothing. A language change on the device
 *           applies on the next start, as React Native's layout direction does.
 * Runtime: react-native
 * Governing contract: ADR 0439 (decisions 2 and 3).
 */
import Constants from "expo-constants";
import { getLocales } from "expo-localization";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { I18nManager } from "react-native";

import { PRODUCT_MODULES } from "#src/products/product-modules";
import { collectScreens } from "#src/shell/functions/collect-screens.function";
import { messagesOf } from "#src/shell/functions/messages-of.function";
import type { RegisteredScreens } from "#src/shell/types/registered-screens.type";
import type { ShellMessages } from "#src/shell/types/shell-messages.type";

/** The capability flags this build kept, from the Expo config Runway wrote. */
function capabilitiesOf(): readonly string[] {
  const value: unknown = Constants.expoConfig?.extra?.["capabilities"];
  return Array.isArray(value)
    ? value.filter((flag): flag is string => typeof flag === "string")
    : [];
}

/**
 * The shell's start.
 *
 * @example
 * const { messages, rtl, registered } = useShellStart();
 */
export function useShellStart(): {
  /** The chosen language (`en`, `ar`). */
  readonly locale: string;
  /** True when that language reads right to left. */
  readonly rtl: boolean;
  /** The shell's words in that language. */
  readonly messages: ShellMessages;
  /** The capability flags this build kept. */
  readonly capabilities: readonly string[];
  /** The screens and refusals, once the product packages have registered; undefined until then. */
  readonly registered: RegisteredScreens<ComponentType> | undefined;
} {
  const start = useMemo(() => {
    const languages = getLocales().map((locale) => locale.languageTag);
    return { ...messagesOf(languages), capabilities: capabilitiesOf() };
  }, []);
  const [registered, setRegistered] = useState<RegisteredScreens<ComponentType> | undefined>();
  useEffect(() => {
    // The layout direction follows the device's language; React Native applies a change on the next start.
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== start.rtl) I18nManager.forceRTL(start.rtl);
    let live = true;
    void collectScreens<ComponentType>(PRODUCT_MODULES, start).then((result) => {
      if (live) setRegistered(result);
    });
    return () => {
      live = false;
    };
  }, [start]);
  return { ...start, registered };
}
