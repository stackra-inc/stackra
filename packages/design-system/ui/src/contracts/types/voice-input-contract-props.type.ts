/**
 * Stackra file contract:
 * Purpose: `VoiceInputContractProps`, the props every runtime's `VoiceInput` takes: the recorder driving it, what to
 *          do with a recording, the button's name and look, and the listening state as a controlled prop with the
 *          words heard so far.
 * Boundary: types only. Listening is controlled the way the kit's open state is (`isOpen` and `onOpenChange`):
 *           `isListening` with `onListeningChange`, or `status` for any state, such as denied. There is no `defaultListening`, since an uncontrolled VoiceInput
 *           listens only after a press asks for the microphone.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-1371 (wave D, owner approval 2026-10-30);
 *          STA-3211 (controlled listening); ADR 0538 (decision 25: the transcript mode, STA-3328).
 */
import type { Size } from "#contracts/enums/size.enum";
import type { VoiceInputState } from "#contracts/enums/voice-input-state.enum";
import type { VoiceRecorderPort } from "#contracts/ports/voice-recorder.port";
import type { VoiceRecording } from "#contracts/types/voice-recording.type";
import type { VoiceTranscriber } from "#contracts/types/voice-transcriber.type";

/** Props shared by the web and native `VoiceInput`. */
export interface VoiceInputContractProps {
  /** The recorder. Defaults to the MediaRecorder driver on web and the mock driver on native. */
  readonly recorder?: VoiceRecorderPort | undefined;
  /**
   * Called with each finished recording. While a returned promise runs the input shows "Processing", for example
   * while the app transcribes; a rejection shows the error state.
   */
  readonly onRecord?: ((recording: VoiceRecording) => void | Promise<void>) | undefined;
  /** Called each time the state changes. */
  readonly onStateChange?: ((state: VoiceInputState) => void) | undefined;
  /** The button's name while idle. Defaults to the catalogue's "Start recording". */
  readonly label?: string | undefined;
  /** False to hide the status line beside the button (it is still announced). Defaults to true. */
  readonly isStatusVisible?: boolean | undefined;
  /** True to show the button but refuse presses. */
  readonly isDisabled?: boolean | undefined;
  /** The button's size. Defaults to `md`. */
  readonly size?: Size | undefined;
  /**
   * Whether it is listening, for a controlled VoiceInput; pair it with `onListeningChange`. While it is set, the
   * drawn state comes from this prop alone (listening, or idle) and the recorder is never started: a press, or Escape
   * on web, only asks through `onListeningChange`, and `onRecord` and `onStateChange` stay quiet. So a page, a review
   * or a test draws the listening state without a microphone, and an app with its own speech service drives it.
   */
  readonly isListening?: boolean | undefined;
  /**
   * The whole drawn state, for a controlled VoiceInput that must show more than listening: `requesting`, `denied`,
   * `error` or `processing` from the app's own speech service, or for a review. It wins over `isListening`, and like
   * it never starts the recorder: a press asks through `onListeningChange` (and does nothing while `processing`).
   */
  readonly status?: VoiceInputState | undefined;
  /**
   * Called with `true` when listening should start and `false` when it should stop. Controlled, it is the press
   * asking; uncontrolled, it reports `true` when a press asks for the microphone and `false` when listening ends:
   * stopped, cancelled, refused, failed or unmounted.
   */
  readonly onListeningChange?: ((isListening: boolean) => void) | undefined;
  /**
   * The words heard so far, such as a live transcript, shown beside the status while listening. Drawn outside the
   * announced status, so a screen reader is not read each new word, and in the reading direction of its own text.
   */
  readonly heard?: string | undefined;
  /**
   * The transcript mode (ADR 0538 decision 25): listen through this source of words instead of recording audio. A
   * press starts and stops it, the interim words show as `heard`, and each final phrase goes to `onTranscript`;
   * `recorder` and `onRecord` are not used. Pass only a source the app may use for this person (an on-device one for
   * a minor); with none, leave the input out.
   */
  readonly transcriber?: VoiceTranscriber | undefined;
  /** In the transcript mode, called with each final phrase heard. */
  readonly onTranscript?: ((text: string) => void) | undefined;
  /** In the transcript mode, the language to recognise (the reader's locale, such as `ar-EG`); defaults to `en`. */
  readonly locale?: string | undefined;
}
