/**
 * Stackra file contract:
 * Purpose: proves the native VoiceInput records through the mock driver by default, marks its button `checked` and
 *          names it for the next press, draws five bars (or the level as a number under reduced motion) while
 *          listening, announces each state, and hands the recording to `onRecord`; that `stopLabel` and
 *          `statusLabels` win over the catalogue in the button name, the status line and the announcement, with no
 *          i18n provider (STA-3591); that under an Arabic `ui` catalogue every word is Arabic; and that all seven
 *          locale catalogues hold every voice-input word.
 * Boundary: React Native, reanimated, the icons and the house children are recording stand-ins rendering plain DOM.
 *           `@stackra/i18n/react`'s `useTranslation` is a stand-in over the real ICU engine and the shipped
 *           `ar/ui.json`, switched on per test; off, it throws as with no provider, and the English catalogue answers.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); ADR 0403 (seven-language catalogues);
 *          STA-1371 (wave D); STA-3591.
 */
// @vitest-environment jsdom
import type { formatMessage } from "@stackra/i18n";
import { act, render } from "@testing-library/react";

import arabic from "../../../../assets/lang/ar/ui.json";
import german from "../../../../assets/lang/de/ui.json";
import english from "../../../../assets/lang/en/ui.json";
import spanish from "../../../../assets/lang/es/ui.json";
import french from "../../../../assets/lang/fr/ui.json";
import italian from "../../../../assets/lang/it/ui.json";
import dutch from "../../../../assets/lang/nl/ui.json";
import { AI_ASSIST_KEYS } from "#core/constants/ai-assist-keys.constant";
import { VoiceInput } from "#native/voice-input/voice-input";

const state = vi.hoisted(() => ({
  isArabic: false,
  reduced: false,
  announced: [] as string[],
  buttons: [] as Record<string, unknown>[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    AccessibilityInfo: { announceForAccessibility: (text: string) => state.announced.push(text) },
    View: (props: Record<string, unknown>) =>
      createElement("div", { "data-view": "true" }, props["children"] as never),
  };
});
vi.mock("@stackra/i18n/react", async () => {
  // The real ICU engine over the shipped Arabic catalogue, as a mounted provider holding the `ui` namespace would.
  const i18n = await vi.importActual<{ formatMessage: typeof formatMessage }>("@stackra/i18n");
  const { default: ar } = await import("../../../../assets/lang/ar/ui.json");
  return {
    useTranslation: () => {
      // No provider: useUiText falls back to the package's English catalogue (the Tanel case, STA-3591).
      if (!state.isArabic) throw new Error("no I18nProvider");
      return {
        t: (key: string, values?: Readonly<Record<string, unknown>>) =>
          i18n.formatMessage({ ui: ar }, key as never, values, "ar"),
      };
    },
  };
});
vi.mock("react-native-reanimated", () => ({ useReducedMotion: () => state.reduced }));
vi.mock("@stackra/icons/native/lucide-icons", () => ({ Mic: () => null, Square: () => null }));
vi.mock("#native/icon-button/icon-button", () => ({
  IconButton: (props: Record<string, unknown>) => {
    state.buttons.push(props);
    return null;
  },
}));
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) => createElement("span", {}, props["children"] as never),
  };
});

/** The button's props as last drawn. */
const button = () => state.buttons.at(-1) ?? {};

/** Presses the button and lets the recorder's promises settle. */
const press = () =>
  act(async () => {
    (button()["onPress"] as () => void)();
  });

describe("VoiceInput (native)", () => {
  beforeEach(() => {
    state.isArabic = false;
    state.announced = [];
    state.buttons = [];
    state.reduced = false;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("records with the mock driver and hands the recording over", async () => {
    const onRecord = vi.fn();
    const { container, getByText } = render(<VoiceInput onRecord={onRecord} />);
    expect(button()).toMatchObject({
      label: "Start recording",
      accessibilityState: { checked: false },
    });
    await press();
    expect(button()).toMatchObject({
      label: "Stop recording",
      accessibilityState: { checked: true },
    });
    act(() => vi.advanceTimersByTime(400));
    expect(container.querySelectorAll("[data-view] [data-view] [data-view]")).toHaveLength(5);
    expect(getByText("Listening…")).toBeTruthy();
    await press();
    expect(onRecord).toHaveBeenCalledWith(expect.objectContaining({ data: null }));
    // The mock answers at once, so "waiting" and "processing" pass within one render and are never drawn.
    expect(state.announced).toEqual(["Listening…"]);
    expect(button()["label"]).toBe("Start recording");
  });

  it("shows the level as a number under reduced motion", async () => {
    state.reduced = true;
    const { container } = render(<VoiceInput />);
    await press();
    act(() => vi.advanceTimersByTime(400));
    expect(container.textContent).toMatch(/\d+%/);
  });

  it("speaks the caller's words over the catalogue, with no i18n provider (STA-3591)", async () => {
    const { getByText } = render(
      <VoiceInput
        label="ابدأ"
        stopLabel="أوقف"
        statusLabels={{ idle: "اضغط لتتحدث", listening: "أسمعك…" }}
      />,
    );
    expect(button()["label"]).toBe("ابدأ");
    expect(getByText("اضغط لتتحدث")).toBeTruthy();
    await press();
    expect(button()["label"]).toBe("أوقف");
    expect(getByText("أسمعك…")).toBeTruthy();
    expect(state.announced).toEqual(["أسمعك…"]);
    await press();
    // Back to idle: the caller's idle word again, and no stray English in the button.
    expect(getByText("اضغط لتتحدث")).toBeTruthy();
    expect(button()["label"]).toBe("ابدأ");
  });

  it("keeps the catalogue's word for a state the caller left out", async () => {
    const { getByText } = render(<VoiceInput statusLabels={{ idle: "Tap to talk" }} />);
    expect(getByText("Tap to talk")).toBeTruthy();
    await press();
    expect(getByText("Listening…")).toBeTruthy();
    expect(button()["label"]).toBe("Stop recording");
  });

  it("is Arabic throughout under an Arabic catalogue", async () => {
    state.isArabic = true;
    const { getByText } = render(<VoiceInput />);
    expect(button()["label"]).toBe(arabic.voice_input.start);
    await press();
    expect(button()["label"]).toBe(arabic.voice_input.stop);
    expect(getByText(arabic.voice_input.listening)).toBeTruthy();
    expect(state.announced).toEqual([arabic.voice_input.listening]);
  });
});

describe("voice-input catalogue", () => {
  it("holds every voice-input word in all seven languages, Arabic in Arabic", () => {
    const names = Object.keys(AI_ASSIST_KEYS.ui.voice_input);
    expect(names).toContain("stop");
    for (const catalogue of [arabic, german, english, spanish, french, italian, dutch]) {
      const words = catalogue.voice_input as Readonly<Record<string, string>>;
      for (const name of names) expect(words[name]?.trim()).toBeTruthy();
    }
    const arabicWords = arabic.voice_input as Readonly<Record<string, string>>;
    for (const name of names) expect(arabicWords[name]).toMatch(/[\u0600-\u06FF]/);
  });
});
