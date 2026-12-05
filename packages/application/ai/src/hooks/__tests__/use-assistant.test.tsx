/**
 * Stackra file contract:
 * Purpose: hook tests of the `./hooks` entry over the mock transport: `useAssistant` streams an answer into
 *          `useChat`'s messages, follows the client's state and decisions, brings the result streamed after `decide`
 *          into the messages (H5), shares one thread between callers (M9), rebuilds the conversation from the
 *          thread's history after `replay_gone` (R3), refuses an empty send without adding a
 *          message, and passes decide and reply on; `usePageContext` publishes a page's context once and sends it with
 *          the next `hello`; `useAttachments` holds to the configuration's limits and is off without one;
 *          `useDictation` hides a cloud port when dictation must stay on the device; a hook outside the provider
 *          throws.
 * Boundary: unit tier, jsdom, `@testing-library/react`; no network, no model.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 14 to 17, 23, 25 and 27).
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";

import { createAssistantClient } from "#client/functions/create-assistant-client.function";
import { createMockTransport } from "#client/functions/create-mock-transport.function";
import type { MockOutput } from "#client/types/mock-output.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";
import { AssistantProvider } from "#hooks/assistant-provider/assistant-provider";
import { useAssistant } from "#hooks/use-assistant";
import { useAttachments } from "#hooks/use-attachments";
import { useDecisions } from "#hooks/use-decisions";
import { usePageContext } from "#hooks/use-page-context";
import { useDictation } from "#hooks/use-dictation";

/** A decision the scripted run waits on. */
const DECISION = {
  kind: "approval",
  token: "apr_1",
  expiresAt: "2999-01-01T00:00:00Z",
  undoable: false,
} as const;

/** The scripted answer: text, then a parked approval. */
const ANSWER: readonly MockOutput[] = [
  { chunk: { type: "start" } },
  { chunk: { type: "text-start", id: "t" } },
  { chunk: { type: "text-delta", id: "t", delta: "Refund ready." } },
  { chunk: { type: "text-end", id: "t" } },
  { chunk: { type: "finish" } },
  { state: { status: "waiting_approval", decisions: [DECISION] } },
];

/** What the server streams after the approval: the result, outside any useChat request. */
const CONTINUATION: readonly MockOutput[] = [
  { state: { status: "running", decisions: [] } },
  { chunk: { type: "text-start", id: "t2" } },
  { chunk: { type: "text-delta", id: "t2", delta: "Refunded." } },
  { chunk: { type: "text-end", id: "t2" } },
  { chunk: { type: "finish" } },
  { state: { status: "completed", decisions: [] } },
];

/** A part of the public configuration for the limits under test. */
const CONFIG = {
  attachments: {
    enabled: true,
    kinds: ["image"],
    maxFiles: 1,
    maxImages: 1,
    maxBytesPerFile: 100,
    resizeLongEdge: 1568,
  },
  voice: {
    dictation: { enabled: true, order: ["device"], onDeviceOnly: true },
    readAloud: { enabled: false },
  },
} as unknown as AssistantPublicConfig;

/** A connected client, the messages its server heard, and a provider wrapper. */
function setup(
  options: {
    config?: AssistantPublicConfig;
    dictation?: DictationPort | readonly DictationPort[];
  } = {},
) {
  const heard: unknown[] = [];
  const transport = createMockTransport({
    respond: (message) => {
      heard.push(message);
      return message.type === "send" ? ANSWER : message.type === "decide" ? CONTINUATION : [];
    },
  });
  const connect = vi.spyOn(transport, "connect");
  const hellos = connect.mock.calls;
  const client = createAssistantClient({ transport });
  client.open("thr_1");
  const wrapper = ({ children }: { children?: ReactNode }) => (
    <AssistantProvider client={client} config={options.config} dictation={options.dictation}>
      {children}
    </AssistantProvider>
  );
  return { client, heard, hellos, wrapper, transport };
}

/** An attachment reference. */
const file = (id: string, bytes = 10) => ({ id, name: `${id}.png`, mediaType: "image/png", bytes });

/** A dictation port's start that yields nothing. */
const start = () => ({ async *[Symbol.asyncIterator]() {} });

afterEach(() => {
  cleanup();
});

describe("useAssistant", () => {
  it("streams an answer into useChat's messages and shows the waiting decision", async () => {
    const { wrapper, heard } = setup();
    const { result } = renderHook(() => useAssistant(), { wrapper });
    await waitFor(() => expect(result.current.state).toBe("idle"));
    act(() => void result.current.send({ text: "Refund order 1042", mode: "act" }));
    await waitFor(() => expect(result.current.decisions).toEqual([DECISION]));
    const assistant = result.current.messages.find((message) => message.role === "assistant");
    expect(
      assistant?.parts.some((part) => part.type === "text" && part.text === "Refund ready."),
    ).toBe(true);
    expect(result.current.state).toBe("waiting_decision");
    expect(heard[0]).toMatchObject({ type: "send", text: "Refund order 1042", mode: "act" });
    act(() => void result.current.reply({ askId: "ask_1", skip: true }));
    act(() => void result.current.decide({ token: "apr_1", decision: "approve" }));
    await waitFor(() => expect(heard).toHaveLength(3));
    await waitFor(() =>
      expect(
        result.current.messages.some((message) =>
          message.parts.some((part) => part.type === "text" && part.text === "Refunded."),
        ),
      ).toBe(true),
    );
    expect(result.current.state).toBe("idle");
  });

  it("shares one thread between every useAssistant under the provider (M9)", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => ({ panel: useAssistant(), launcher: useAssistant() }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.panel.state).toBe("idle"));
    act(() => void result.current.panel.send({ text: "Refund order 1042" }));
    await waitFor(() => expect(result.current.launcher.messages.length).toBeGreaterThan(1));
    expect(result.current.launcher.messages).toEqual(result.current.panel.messages);
  });

  it("rebuilds the real conversation from the thread's history after replay_gone (R3)", async () => {
    const { wrapper, transport } = setup();
    const { result } = renderHook(() => useAssistant(), { wrapper });
    await waitFor(() => expect(result.current.state).toBe("idle"));
    act(() => void result.current.send({ text: "Refund order 1042" }));
    await waitFor(() => expect(result.current.decisions).toEqual([DECISION]));
    act(() => transport.replayGone());
    await waitFor(() =>
      expect(
        result.current.messages.map((message) => [
          message.role,
          message.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join(""),
        ]),
      ).toEqual([
        ["user", "Refund order 1042"],
        ["assistant", "Refund ready."],
      ]),
    );
  });

  it("refuses an empty send without adding a message", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useAssistant(), { wrapper });
    await waitFor(() => expect(result.current.state).toBe("idle"));
    let check: unknown;
    act(() => void (check = result.current.send({ text: "  " })));
    expect(check).toEqual({ ok: false, reason: "empty" });
    expect(result.current.messages).toEqual([]);
  });

  it("throws outside the provider", () => {
    expect(() => renderHook(() => useDecisions())).toThrow(/AssistantProvider/);
  });
});

describe("usePageContext", () => {
  it("publishes the page's context once and sends it with the next hello", async () => {
    const { wrapper, client, hellos } = setup();
    const context = {
      v: 1,
      locale: "en",
      app: "console",
      route: "order_detail",
      params: { orderId: "1042" },
    } as const;
    const { result, rerender } = renderHook(() => usePageContext({ ...context }), { wrapper });
    rerender();
    await waitFor(() => expect(result.current).toEqual(context));
    client.open("thr_2");
    expect(hellos.at(-1)?.[0]).toEqual({ threadId: "thr_2", pageContext: context });
  });
});

describe("useAttachments and useDictation", () => {
  it("holds attachments to the configuration, and is off without one", () => {
    const configured = renderHook(() => useAttachments(), {
      wrapper: setup({ config: CONFIG }).wrapper,
    });
    act(() => void expect(configured.result.current.add(file("a"))).toBe(true));
    act(() => void expect(configured.result.current.add(file("b"))).toBe(false));
    act(() => void expect(configured.result.current.add(file("c", 500))).toBe(false));
    act(() => configured.result.current.remove("a"));
    expect(configured.result.current.attachments).toEqual([]);
    const bare = renderHook(() => useAttachments(), { wrapper: setup().wrapper });
    act(() => void expect(bare.result.current.add(file("a"))).toBe(false));
  });

  it("hides a cloud port when dictation must stay on the device (decision 27)", () => {
    const cloud = renderHook(() => useDictation(), {
      wrapper: setup({ config: CONFIG, dictation: { onDevice: false, start } }).wrapper,
    });
    expect(cloud.result.current).toEqual({
      port: undefined,
      isAvailable: false,
      refusal: "device_only",
    });
    const device = renderHook(() => useDictation(), {
      wrapper: setup({ config: CONFIG, dictation: { onDevice: true, start } }).wrapper,
    });
    expect(device.result.current.isAvailable).toBe(true);
  });

  it("picks from the host's adapters by the server's rules, never a cloud one for a minor (STA-3328)", () => {
    const cloudPort = { onDevice: false, start };
    const devicePort = { onDevice: true, start };
    const adult = {
      ...CONFIG,
      voice: {
        ...CONFIG.voice,
        dictation: { enabled: true, order: ["cloud", "device"], onDeviceOnly: false },
      },
    } as AssistantPublicConfig;
    const forAdult = renderHook(() => useDictation(), {
      wrapper: setup({ config: adult, dictation: [devicePort, cloudPort] }).wrapper,
    });
    expect(forAdult.result.current.port).toBe(cloudPort);
    const forMinor = renderHook(() => useDictation(), {
      wrapper: setup({ config: CONFIG, dictation: [cloudPort] }).wrapper,
    });
    expect(forMinor.result.current).toEqual({
      port: undefined,
      isAvailable: false,
      refusal: "device_only",
    });
  });

  it("says why when a device-only person's device has no on-device engine, never falling back (review H1)", () => {
    const off = {
      ...CONFIG,
      voice: { ...CONFIG.voice, dictation: { enabled: false, order: [], onDeviceOnly: true } },
    };
    const none = renderHook(() => useDictation(), { wrapper: setup({ config: CONFIG }).wrapper });
    expect(none.result.current).toEqual({
      port: undefined,
      isAvailable: false,
      refusal: "device_only",
    });
    const disabled = renderHook(() => useDictation(), {
      wrapper: setup({ config: off as AssistantPublicConfig }).wrapper,
    });
    expect(disabled.result.current).toEqual({ port: undefined, isAvailable: false });
  });
});
