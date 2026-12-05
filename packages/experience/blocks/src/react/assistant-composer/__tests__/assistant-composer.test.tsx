/**
 * Stackra file contract:
 * Purpose: proves `AssistantComposer` sends a message and clears the box, keeps the text and says why in an alert when
 *          the send rule refuses (here: too long), clears that alert as the person edits, is named by the product's
 *          name, shows the product's disclosure, locks once the conversation is closed, and reads in Arabic.
 *          A send whose write fails puts its text back (review L9).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n` and the kit's mock transport; no network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 15, 31 and 32); WCAG 2.2 SC 3.3.1, 4.1.3.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

import { AssistantProvider } from "@stackra/ai/hooks";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { scriptedTranscriber } from "#react/__tests__/scripted-transcriber";
import { AssistantComposer } from "#react/assistant-composer/assistant-composer";

/** The shared fixture's parts this file uses. */
const { renderIn, scripted: scriptedAssistant, withAssistant } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

describe("AssistantComposer", () => {
  it("sends a message and clears the box", async () => {
    const { client, heard } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantComposer />));
    const box = screen.getByRole("textbox", { name: "Message to Sage" });
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    fireEvent.change(box, { target: { value: "Which orders are late?" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(heard[0]).toMatchObject({ type: "send", text: "Which orders are late?" }),
    );
    expect((box as HTMLTextAreaElement).value).toBe("");
    expect(screen.getByText("Sage can be wrong.")).toBeTruthy();
  });

  it("keeps the text and says why when the send rule refuses it", async () => {
    const { client, heard } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantComposer maxLength={5} />));
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Far too long" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(screen.getByRole("alert").textContent).toBe(
      "That message is too long. Shorten it and send again.",
    );
    expect((box as HTMLTextAreaElement).value).toBe("Far too long");
    expect(heard).toEqual([]);
    fireEvent.change(box, { target: { value: "Short" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("locks once the conversation is closed", async () => {
    const { client, transport } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantComposer />));
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    act(() => transport.refuse("forbidden"));
    await waitFor(() => expect(client.getSnapshot().state).toBe("closed"));
    const box = screen.getByRole("textbox");
    expect(box.hasAttribute("disabled") || box.getAttribute("aria-disabled") === "true").toBe(true);
  });

  it("reads in Arabic, with the product's Arabic name", async () => {
    const { client } = scriptedAssistant();
    await renderIn("ar", withAssistant(client, <AssistantComposer />));
    expect(screen.getByRole("textbox", { name: "رسالة إلى حكيم" })).toBeTruthy();
    expect(screen.getByText("قد يخطئ حكيم.")).toBeTruthy();
  });

  it("puts the text back when the write fails before anything streams", async () => {
    const { client } = scriptedAssistant([{ refused: "write_failed" }]);
    await renderIn("en", withAssistant(client, <AssistantComposer />));
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "Where is 1042?" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Where is 1042?"),
    );
  });

  it("offers on-device dictation the server allows and puts the words in the box (STA-3328)", async () => {
    const fake = scriptedTranscriber();
    const device = fake.transcriber;
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      <AssistantProvider client={client} config={withVoice(true)} dictation={[CLOUD, device]}>
        <AssistantComposer />
      </AssistantProvider>,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start recording" })));
    await act(async () => fake.say({ text: "Where is order 1042", final: true }));
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Where is order 1042");
  });

  it("hides the microphone for a minor's rules when only a cloud adapter exists (STA-3328)", async () => {
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      <AssistantProvider client={client} config={withVoice(true)} dictation={[CLOUD]}>
        <AssistantComposer />
      </AssistantProvider>,
    );
    expect(screen.queryByRole("button", { name: "Start recording" })).toBeNull();
    expect(screen.getByText(/needs speech recognition on the device itself/u)).toBeTruthy();
  });
});

/** A cloud dictation adapter that never yields. */
const CLOUD = {
  onDevice: false,
  start: async function* () {
    // yields nothing
  },
};

/** The fixture's configuration with dictation on, device-only as given (a minor's rules from the server). */
const withVoice = (onDeviceOnly: boolean) =>
  ({
    ...ASSISTANT_FIXTURE.config,
    voice: {
      dictation: {
        enabled: true,
        order: onDeviceOnly ? ["device"] : ["device", "cloud"],
        onDeviceOnly,
      },
      readAloud: { enabled: false },
    },
  }) as typeof ASSISTANT_FIXTURE.config;
