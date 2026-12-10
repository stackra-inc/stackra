/**
 * Stackra file contract:
 * Purpose: `NativeErrorGlobals`, the two React Native globals `installNativeErrorHandlers` reads, typed structurally so
 *          this package imports nothing from `react-native`: `ErrorUtils` (the global handler every uncaught JS error
 *          reaches, fatal or not) and `HermesInternal` (whose promise rejection tracker reports unhandled
 *          rejections).
 * Boundary: a type only. Either global may be missing (a test, another engine); the installer skips what is absent.
 * Runtime: react-native
 * Governing contract: ADR 0232 (decision 5).
 */

/** The React Native globals the native handlers use. */
export interface NativeErrorGlobals {
  /** React Native's error hook; its handler takes the error and whether it is fatal. */
  readonly ErrorUtils?: {
    getGlobalHandler: () => ((error: unknown, isFatal?: boolean) => void) | undefined;
    setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
  };

  /** Hermes's internals; its rejection tracker reports promises rejected with no handler. */
  readonly HermesInternal?: {
    enablePromiseRejectionTracker?: (options: {
      readonly allRejections: boolean;
      readonly onUnhandled: (id: number, rejection: unknown) => void;
      readonly onHandled?: (id: number) => void;
    }) => void;
  };
}
