/**
 * Stackra file contract:
 * Purpose: the native `VoiceInput`: a microphone button that records through a `VoiceRecorderPort` (the mock driver
 *          unless one is passed: no native audio driver is chosen yet), five level bars while listening, and a status
 *          line: idle, waiting for the microphone, listening, processing, denied or failed. Press to start and to stop.
 *          With `isListening` it is controlled: the listening state is drawn from the prop and a press asks the app
 *          through `onListeningChange` (`status` draws any state, such as denied); `heard` shows the words heard so far
 *          while listening.
 * Boundary: the behaviour is `useVoiceInput`, and in the transcript mode (`transcriber`, ADR 0538 decision 25)
 *           `useVoiceTranscript` drives it as a controlled input: words, never audio, and each final phrase goes to
 *           `onTranscript`. This draws it. The button reports `checked` while listening and is named
 *           for what a press does; each state change is announced (`announceForAccessibility`, and a polite live
 *           region on Android). The bars are hidden from assistive technology and change height without animating;
 *           under reduced motion they give way to the level as a still number. The words heard are plain text with
 *           no live region (a transcript read word by word would drown the screen reader); React Native lays each
 *           line out in its own text's direction, so Arabic words read right to left.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); WCAG 2.2 SC 2.3.3, 4.1.2, 4.1.3; STA-1371 (wave D, owner approval
 *          2026-10-30); STA-3211 (controlled listening).
 */
import { Mic, Square } from "@stackra/icons/native/lucide-icons";
import { useEffect, useMemo, type ReactElement } from "react";
import { AccessibilityInfo, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { AI_ASSIST_KEYS } from "#core/constants/ai-assist-keys.constant";
import { VOICE_INPUT_STATUS_KEYS } from "#core/constants/voice-input-status-keys.constant";
import { createMockVoiceRecorder } from "#core/functions/create-mock-voice-recorder.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { useVoiceInput } from "#react/hooks/use-voice-input";
import { useVoiceTranscript } from "#react/hooks/use-voice-transcript";
import { IconButton } from "#native/icon-button/icon-button";
import { Text } from "#native/text/text";
import type { VoiceInputProps } from "#native/voice-input/voice-input.props";

const K = AI_ASSIST_KEYS.ui.voice_input;

/** The level bars and each one's share of the level, loudest in the middle. */
const BARS = [
  { id: "outer-start", weight: 0.55 },
  { id: "inner-start", weight: 0.8 },
  { id: "middle", weight: 1 },
  { id: "inner-end", weight: 0.8 },
  { id: "outer-end", weight: 0.55 },
] as const;

/** The bars' full height in points. */
const BAR_HEIGHT = 24;

/** A microphone button with a live level and a status line. */
export function VoiceInput({
  recorder,
  onRecord,
  onStateChange,
  label,
  isStatusVisible = true,
  isDisabled = false,
  size = "md",
  isListening: listening,
  status: controlledStatus,
  onListeningChange,
  heard,
  transcriber,
  onTranscript,
  locale = "en",
  className,
}: VoiceInputProps): ReactElement {
  const t = useUiText();
  const driver = useMemo(() => recorder ?? createMockVoiceRecorder(), [recorder]);
  // The transcript mode drives the input as a controlled one: the transcriber's state is the status, a press asks it.
  const transcript = useVoiceTranscript(transcriber, locale, onTranscript);
  const control =
    transcript.status === undefined
      ? { isListening: listening, status: controlledStatus, onListeningChange }
      : { status: transcript.status, onListeningChange: transcript.setListening };
  const shownHeard = transcript.status === undefined ? heard : transcript.heard;
  const { state, level, isCancelled, press } = useVoiceInput(
    driver,
    onRecord,
    onStateChange,
    control,
  );
  const isReduced = useReducedMotion();
  const isListening = state === "listening";
  const isTrouble = state === "denied" || state === "error";
  const status =
    state === "idle" && isCancelled ? t(K.cancelled) : t(VOICE_INPUT_STATUS_KEYS[state]);

  // Every change but the first idle is said; a screen reader on iOS has no live region.
  useEffect(() => {
    if (state !== "idle" || isCancelled) AccessibilityInfo.announceForAccessibility(status);
  }, [state, isCancelled, status]);

  return (
    <View className={["flex-row items-center gap-3", className].filter(Boolean).join(" ")}>
      <IconButton
        icon={isListening ? <Square /> : <Mic />}
        label={isListening ? t(K.stop) : (label ?? t(K.start))}
        variant={isListening ? "danger" : "secondary"}
        size={size}
        isDisabled={isDisabled}
        isLoading={state === "processing"}
        accessibilityState={{ checked: isListening }}
        onPress={press}
      />
      {isListening ? (
        isReduced ? (
          <Text type="small" tone="muted" importantForAccessibility="no-hide-descendants">
            {`${Math.round(level * 100)}%`}
          </Text>
        ) : (
          <View
            className="flex-row items-center gap-0.5"
            style={{ height: BAR_HEIGHT }}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {BARS.map((bar) => (
              <View
                key={bar.id}
                className="w-1 bg-accent"
                style={{ height: Math.max(4, Math.round(level * bar.weight * BAR_HEIGHT)) }}
              />
            ))}
          </View>
        )
      ) : null}
      {isStatusVisible ? (
        <Text
          type="small"
          tone={isTrouble ? "danger" : "muted"}
          className="min-w-0 flex-1"
          accessibilityLiveRegion="polite"
        >
          {status}
        </Text>
      ) : null}
      {isListening && shownHeard ? (
        <Text type="small" className="min-w-0 flex-1">
          {shownHeard}
        </Text>
      ) : null}
    </View>
  );
}
