/**
 * Stackra file contract:
 * Purpose: `VoiceInputContractProps`, the props every runtime's `VoiceInput` takes: the recorder driving it, what to
 *          do with a recording, the button's names, the status words (what a screen reader announces) and the look.
 * Boundary: types only. Every word prop wins over the `ui::voice_input.*` catalogue, so an app without a Stackra
 *           i18n provider (where the catalogue answers in English) can still speak its own language (STA-3591).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-1371 (wave D, owner approval 2026-10-30);
 *          STA-3591.
 */
import type { Size } from "#contracts/enums/size.enum";
import type { VoiceInputState } from "#contracts/enums/voice-input-state.enum";
import type { VoiceRecorderPort } from "#contracts/ports/voice-recorder.port";
import type { VoiceRecording } from "#contracts/types/voice-recording.type";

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
  /** The button's name while listening. Defaults to the catalogue's "Stop recording". */
  readonly stopLabel?: string | undefined;
  /**
   * The status words by state, and `cancelled` for an idle input whose recording was cancelled. Each is shown in the
   * status line and announced to screen readers when the state changes (`listening` is the "recording" announcement).
   * A state left out uses the catalogue's word.
   */
  readonly statusLabels?:
    | Readonly<Partial<Record<VoiceInputState | "cancelled", string>>>
    | undefined;
  /**
   * The hint beside a working status on web. Defaults to the catalogue's "Esc to cancel". Native has no Escape key and
   * shows no hint.
   */
  readonly cancelHintLabel?: string | undefined;
  /** False to hide the status line beside the button (it is still announced). Defaults to true. */
  readonly isStatusVisible?: boolean | undefined;
  /** True to show the button but refuse presses. */
  readonly isDisabled?: boolean | undefined;
  /** The button's size. Defaults to `md`. */
  readonly size?: Size | undefined;
}
