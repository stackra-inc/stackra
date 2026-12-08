/**
 * Stackra file contract:
 * Purpose: the web `toast()`: the imperative call that shows a transient message from anywhere in the app, on HeroUI
 *          v3's toast queue. It takes the message and `ToastContractProps` (tone, icon, description, one action,
 *          timeout, onClose, and the person's `avatar`, drawn in place of the icon), returns the toast's id, and has `success`, `warning`, `danger` and `info` for the tones,
 *          `close(id)` and `clear()`. A toast with an action stays 8000 ms by default, not 4000. `toast.promise(work,
 *          messages)` shows one toast with a spinner that turns into the success or the failure message in place, and
 *          `toast.undo(message, { onUndo })` one with "Undo" and a ring that empties until the change is kept. The
 *          feedback family's two tones (STA-3748): `toast.ai` (an agent's work: HeroUI's neutral toast with the AI icon)
 *          and `toast.loading` (work in progress: neutral with the spinner, staying until it is closed), each icon
 *          saying the tone's word. `toast.failure(error, { onStep })` shows a failure in the one error list's words:
 *          the catalogue's title and description for the kind `failureOf` sorts the error into, in the danger tone,
 *          with its next step as the action, the same words an InlineError and an ErrorState show.
 * Boundary: shows nothing by itself: a `ToastProvider` must be mounted, and a toast called earlier waits in the queue
 *           until it is. Pressing the action runs it and then closes the toast. `info` is the `accent` tone. A promise
 *           toast stays until the work settles, then 4000 ms; a rejection is caught here and only shown. An undo
 *           toast's `onCommit` runs when it closes without an undo. A failure toast's words are read when it renders,
 *           in the reader's language. Not carried over from HeroUI: `toast.update`.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0312 (decisions 1 to 3); STA-3746 (one error
 *          list); WCAG 2.2 SC 4.1.3 and 2.2.1.
 */
import { STANDARD_SHORTCUTS } from "@stackra/shortcuts";
import { toast as heroToast } from "@heroui/react";

import type { FailureToastOptions } from "#contracts/types/failure-toast-options.type";
import type { ToastContractProps } from "#contracts/types/toast-contract-props.type";
import type { ToastPromiseMessages } from "#contracts/types/toast-promise-messages.type";
import type { ToastUndoOptions } from "#contracts/types/toast-undo-options.type";
import { TOAST_ACTION_TIMEOUT } from "#core/constants/toast-action-timeout.constant";
import { TOAST_TIMEOUT } from "#core/constants/toast-timeout.constant";
import { failureOf } from "#core/functions/failure-of.function";
import { failureWordsOf } from "#core/functions/failure-words-of.function";
import { heroToneOf } from "#core/functions/hero-tone-of.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { Avatar } from "#react/avatar/avatar";
import { FeedbackIcon } from "#react/feedback-icon/feedback-icon";
import { FailureText } from "#react/toast/failure-text";
import { UndoCountdown } from "#react/toast/undo-countdown";
import { UndoLabel } from "#react/toast/undo-label";

/** The options of the tone shortcuts: everything but the tone, which the shortcut sets. */
type ToneShortcutOptions = Omit<ToastContractProps, "tone">;

/**
 * Shows a toast.
 * @param message - the message, in the app's language
 * @param options - the tone, icon, description, action, timeout and close callback
 * @returns the id of the toast, for `toast.close`
 */
function show(message: string, options: ToastContractProps = {}): string {
  const { tone = "default", icon, avatar, description, action, onClose } = options;
  // An action needs time to be reached, so it lengthens the default; work in progress stays until it is closed or
  // replaced; the caller's own timeout, 0 included, wins.
  const timeout =
    options.timeout ??
    (action !== undefined ? TOAST_ACTION_TIMEOUT : tone === "loading" ? 0 : undefined);
  // `ai` and `loading` have no colour of their own: HeroUI's neutral toast, with a mark that says which it is.
  const ownMark = tone === "ai" || tone === "loading" ? <FeedbackIcon tone={tone} /> : undefined;
  const id: string = heroToast(
    message,
    omitUndefined({
      variant: heroToneOf(tone),
      description,
      timeout,
      onClose,
      // `null` removes the indicator, `undefined` leaves the tone's own icon to the provider.
      indicator: avatar ? (
        <Avatar name={avatar.name} size="sm" {...omitUndefined({ src: avatar.src })} />
      ) : icon === false ? null : icon === undefined ? (
        ownMark
      ) : (
        <FeedbackIcon tone={tone} icon={icon} />
      ),
      actionProps:
        action === undefined
          ? undefined
          : {
              children: action.label,
              onPress: () => {
                action.onPress();
                heroToast.close(id);
              },
              // Read and removed by ToastItem, which registers the key (ADR 0508).
              ...(action.shortcut === undefined ? {} : { "data-shortcut": action.shortcut }),
            },
    }),
  );
  return id;
}

/** The imperative toast API: call it with a message, or use a tone shortcut, from any module. */
export const toast = Object.assign(show, {
  /** Shows a success toast. */
  success: (message: string, options?: ToneShortcutOptions) =>
    show(message, { ...options, tone: "success" }),
  /** Shows a warning toast, announced at once. */
  warning: (message: string, options?: ToneShortcutOptions) =>
    show(message, { ...options, tone: "warning" }),
  /** Shows a danger toast, announced at once. */
  danger: (message: string, options?: ToneShortcutOptions) =>
    show(message, { ...options, tone: "danger" }),
  /** Shows an informational toast, the `accent` tone. */
  info: (message: string, options?: ToneShortcutOptions) =>
    show(message, { ...options, tone: "accent" }),
  /** Shows a toast about an agent's work: neutral, with the AI icon and its word. */
  ai: (message: string, options?: ToneShortcutOptions) => show(message, { ...options, tone: "ai" }),
  /** Shows a toast for work in progress: neutral, with a spinner, until it is closed or replaced. */
  loading: (message: string, options?: ToneShortcutOptions) =>
    show(message, { ...options, tone: "loading" }),
  /**
   * Shows one toast for some work: a spinner and `loading` while it runs, then `success` or `error` in place.
   * @returns the toast's id
   */
  promise: <T,>(
    work: Promise<T> | (() => Promise<T>),
    messages: ToastPromiseMessages<T>,
  ): string => {
    const id: string = heroToast(messages.loading, { isLoading: true, timeout: 0 });
    const settle = (tone: "success" | "danger", message: string) => {
      heroToast.update(
        id,
        message,
        omitUndefined({
          variant: tone,
          description: messages.description,
          isLoading: false,
          timeout: TOAST_TIMEOUT,
        }),
      );
    };
    // Started inside a promise, so a function that throws at once is shown as a failure too.
    void Promise.resolve()
      .then(() => (typeof work === "function" ? work() : work))
      .then(
        (value) =>
          settle(
            "success",
            typeof messages.success === "function" ? messages.success(value) : messages.success,
          ),
        (error: unknown) =>
          settle(
            "danger",
            typeof messages.error === "function" ? messages.error(error) : messages.error,
          ),
      );
    return id;
  },
  /**
   * Shows a change with "Undo" and a countdown ring; `onCommit` runs if it closes without an undo.
   * @returns the toast's id
   */
  undo: (message: string, options: ToastUndoOptions): string => {
    const { onUndo, onCommit, undoLabel, description, undoShortcut } = options;
    const shortcut = undoShortcut ?? STANDARD_SHORTCUTS["toast.undo"];
    const timeout = options.timeout ?? TOAST_ACTION_TIMEOUT;
    let isUndone = false;
    const id: string = heroToast(
      message,
      omitUndefined({
        description,
        timeout,
        onClose: () => {
          if (!isUndone) onCommit?.();
        },
        indicator: <UndoCountdown duration={timeout} />,
        actionProps: {
          children: undoLabel ?? <UndoLabel />,
          onPress: () => {
            isUndone = true;
            onUndo();
            heroToast.close(id);
          },
          ...(shortcut === false || shortcut === undefined ? {} : { "data-shortcut": shortcut }),
        },
      }),
    );
    return id;
  },
  /**
   * Shows a failure in the error list's words: its kind's title and description in the danger tone, and its next step
   * as the action when `onStep` says what the step does.
   * @returns the toast's id
   */
  failure: (error: unknown, options: FailureToastOptions = {}): string => {
    const { codes, onStep, onClose } = options;
    const failure = failureOf(error, { codes });
    const words = failureWordsOf(failure);
    const step = words.step === undefined || onStep === undefined ? undefined : words.step;
    // A step needs time to be reached, so it lengthens the default, as any action does; the caller's own timeout wins.
    const timeout = options.timeout ?? (step === undefined ? undefined : TOAST_ACTION_TIMEOUT);
    const id: string = heroToast(
      <FailureText word={words.title} />,
      omitUndefined({
        variant: "danger" as const,
        description: <FailureText word={words.description} />,
        timeout,
        onClose,
        actionProps:
          step === undefined
            ? undefined
            : {
                children: <FailureText word={step} />,
                onPress: () => {
                  onStep?.(failure.step);
                  heroToast.close(id);
                },
              },
      }),
    );
    return id;
  },
  /** Closes one toast by the id `toast()` returned. */
  close: (id: string): void => {
    heroToast.close(id);
  },
  /** Closes every toast. */
  clear: (): void => {
    heroToast.clear();
  },
});
