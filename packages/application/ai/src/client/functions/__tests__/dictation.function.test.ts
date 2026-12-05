/**
 * Stackra file contract:
 * Purpose: tests of the client dictation pieces (STA-3328, ADR 0538 decisions 25 and 27): `pickDictation` follows the
 *          server's order, loads only an on-device adapter when the rules say device-only (a minor's client), and
 *          loads none when dictation is off or nothing fits, so the microphone is hidden; `createWebSpeechDictation`
 *          runs Web Speech only with `processLocally` and only where the language is installed on the device, yields
 *          interim and final words, and stops when the signal aborts; `createDeviceSpeechDictation` asks the iOS or
 *          Android recogniser for on-device recognition only and refuses a device that cannot do it.
 * Boundary: unit tier; the Web Speech engine and the phone recogniser are fakes that record what they were asked and
 *           replay scripted results. No microphone, no audio, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 25 to 27); STA-3328.
 */
import { describe, expect, it } from "@stackra/testing";

import { createDeviceSpeechDictation } from "#client/functions/create-device-speech-dictation.function";
import { createWebSpeechDictation } from "#client/functions/create-web-speech-dictation.function";
import { pickDictation } from "#client/functions/pick-dictation.function";
import type { DeviceSpeechModule } from "#client/types/device-speech-module.type";
import type { WebSpeechEngine } from "#client/types/web-speech-engine.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/** A port that never yields, marked device or cloud. */
const port = (onDevice: boolean): DictationPort => ({
  onDevice,
  start: async function* () {
    // yields nothing
  },
});

/** Collects what a dictation yields. */
async function collect(
  source:
    | AsyncIterable<{ text: string; final: boolean }>
    | Iterable<{ text: string; final: boolean }>,
) {
  const seen: { text: string; final: boolean }[] = [];
  for await (const result of source) seen.push(result);
  return seen;
}

describe("pickDictation", () => {
  const device = port(true);
  const cloud = port(false);

  it("follows the server's order", () => {
    expect(
      pickDictation([device, cloud], {
        enabled: true,
        order: ["cloud", "device"],
        onDeviceOnly: false,
      }),
    ).toBe(cloud);
    expect(
      pickDictation([cloud, device], {
        enabled: true,
        order: ["device", "cloud"],
        onDeviceOnly: false,
      }),
    ).toBe(device);
  });

  it("never loads a cloud adapter when the rules say device-only", () => {
    expect(
      pickDictation([cloud], { enabled: true, order: ["device", "cloud"], onDeviceOnly: true }),
    ).toBeUndefined();
    expect(
      pickDictation([cloud, device], {
        enabled: true,
        order: ["cloud", "device"],
        onDeviceOnly: true,
      }),
    ).toBe(device);
  });

  it("loads nothing while dictation is off, without rules, or with no fitting adapter", () => {
    expect(
      pickDictation([device], { enabled: false, order: ["device"], onDeviceOnly: false }),
    ).toBeUndefined();
    expect(pickDictation([device], undefined)).toBeUndefined();
    expect(
      pickDictation([device], { enabled: true, order: ["cloud"], onDeviceOnly: false }),
    ).toBeUndefined();
  });
});

/** A fake Web Speech engine: records the options and replays the scripted results on `start`. */
function fakeWebSpeech(
  installed: string,
  script: { transcript: string; isFinal: boolean }[],
  honoursLocal = true,
) {
  const made: Record<string, unknown>[] = [];
  const engine = function Recognition(this: Record<string, unknown>) {
    const listeners = new Map<string, (event: unknown) => void>();
    Object.assign(this, {
      lang: "",
      interimResults: false,
      continuous: false,
      addEventListener: (type: string, listener: (event: unknown) => void) =>
        listeners.set(type, listener),
      start: () => {
        made.push({
          lang: this["lang"],
          processLocally: this["processLocally"],
          interim: this["interimResults"],
        });
        queueMicrotask(() => {
          for (const index of script.keys())
            listeners.get("result")?.({
              resultIndex: index,
              results: script
                .slice(0, index + 1)
                .map((entry) =>
                  Object.assign([{ transcript: entry.transcript }], { isFinal: entry.isFinal }),
                ),
            });
        });
      },
      abort: () => listeners.get("end")?.({}),
    });
  };
  // A browser that knows `processLocally` defines it on the prototype; one that does not, would only grow an expando.
  if (honoursLocal)
    Object.defineProperty(engine.prototype, "processLocally", { value: false, writable: true });
  Object.assign(engine, {
    available: async (options: { langs: readonly string[]; processLocally: boolean }) =>
      options.processLocally && options.langs[0] === installed ? "available" : "unavailable",
  });
  return { Recognition: engine as unknown as WebSpeechEngine, made };
}

describe("createWebSpeechDictation", () => {
  it("runs only on the device, yields interim and final words, and stops on abort", async () => {
    const { Recognition, made } = fakeWebSpeech("ar-EG", [
      { transcript: "مرحبا", isFinal: false },
      { transcript: "مرحبا بكم", isFinal: true },
    ]);
    const dictation = await createWebSpeechDictation(Recognition, "ar-EG");
    expect(dictation?.onDevice).toBe(true);
    const abort = new AbortController();
    const results: { text: string; final: boolean }[] = [];
    for await (const result of dictation?.start({ locale: "ar-EG", signal: abort.signal }) ?? []) {
      results.push(result);
      if (result.final) abort.abort();
    }
    expect(results).toEqual([
      { text: "مرحبا", final: false },
      { text: "مرحبا بكم", final: true },
    ]);
    expect(made).toEqual([{ lang: "ar-EG", processLocally: true, interim: true }]);
  });

  it("refuses a session in another language than the one checked, or a browser that ignores processLocally", async () => {
    const { Recognition, made } = fakeWebSpeech("ar-EG", []);
    const dictation = await createWebSpeechDictation(Recognition, "ar-EG");
    const signal = new AbortController().signal;
    await expect(collect(dictation?.start({ locale: "en-US", signal }) ?? [])).rejects.toThrow(
      "locale_not_on_device",
    );
    // a browser whose recogniser does not know `processLocally` gives no adapter (re-review R-L4)
    const ignoring = fakeWebSpeech("ar-EG", [], false);
    expect(await createWebSpeechDictation(ignoring.Recognition, "ar-EG")).toBeUndefined();
    expect([...made, ...ignoring.made]).toEqual([]);
  });

  it("never opens the microphone for a signal already aborted", async () => {
    const { Recognition, made } = fakeWebSpeech("ar-EG", [{ transcript: "x", isFinal: true }]);
    const dictation = await createWebSpeechDictation(Recognition, "ar-EG");
    const abort = new AbortController();
    abort.abort();
    expect(
      await collect(dictation?.start({ locale: "ar-EG", signal: abort.signal }) ?? []),
    ).toEqual([]);
    expect(made).toEqual([]);
  });

  it("gives no adapter where the language is not on the device or the engine is missing", async () => {
    const { Recognition } = fakeWebSpeech("en-US", []);
    expect(await createWebSpeechDictation(Recognition, "ar-SA")).toBeUndefined();
    expect(await createWebSpeechDictation(undefined, "en-US")).toBeUndefined();
  });
});

/** A fake phone recogniser in the shape of the common Expo speech modules. */
function fakeRecogniser(
  onDevice: boolean,
  script: { transcript: string; isFinal: boolean }[],
  installed: readonly string[] = ["en-GB"],
) {
  const asked: Record<string, unknown>[] = [];
  const listeners = new Map<string, (event: unknown) => void>();
  return {
    asked,
    module: asModule({
      supportsOnDeviceRecognition: () => onDevice,
      getSupportedLocales: async () => ({
        locales: ["en-GB", "ar-EG"],
        installedLocales: installed,
      }),
      start: (options: Record<string, unknown>) => {
        asked.push(options);
        queueMicrotask(() => {
          for (const item of script)
            listeners.get("result")?.({
              isFinal: item.isFinal,
              results: [{ transcript: item.transcript }],
            });
          listeners.get("end")?.({});
        });
      },
      stop: () => listeners.get("end")?.({}),
      abort: () => listeners.get("end")?.({}),
      addListener: (name: string, listener: (event: unknown) => void) => {
        listeners.set(name, listener);
        return { remove: () => listeners.delete(name) };
      },
    }),
  };
}

/** The fake as the module type the adapter takes. */
const asModule = (fake: object): DeviceSpeechModule => fake as DeviceSpeechModule;

describe("createDeviceSpeechDictation", () => {
  it("asks for on-device recognition only and yields the words", async () => {
    const { module, asked } = fakeRecogniser(true, [{ transcript: "hello", isFinal: true }]);
    const dictation = await createDeviceSpeechDictation(module, "en-GB");
    expect(dictation?.onDevice).toBe(true);
    const signal = new AbortController().signal;
    expect(await collect(dictation?.start({ locale: "en-GB", signal }) ?? [])).toEqual([
      { text: "hello", final: true },
    ]);
    expect(asked[0]).toMatchObject({
      lang: "en-GB",
      requiresOnDeviceRecognition: true,
      interimResults: true,
    });
  });

  it("refuses a device that cannot recognise on the device, or lacks the language installed (review M1)", async () => {
    expect(
      await createDeviceSpeechDictation(fakeRecogniser(false, []).module, "en-GB"),
    ).toBeUndefined();
    expect(
      await createDeviceSpeechDictation(fakeRecogniser(true, [], ["en-GB"]).module, "ar-EG"),
    ).toBeUndefined();
    expect(await createDeviceSpeechDictation(undefined, "en-GB")).toBeUndefined();
  });

  it("refuses another language at start and never opens for an aborted signal", async () => {
    const { module, asked } = fakeRecogniser(true, [{ transcript: "x", isFinal: true }]);
    const dictation = await createDeviceSpeechDictation(module, "en-GB");
    await expect(
      collect(dictation?.start({ locale: "ar-EG", signal: new AbortController().signal }) ?? []),
    ).rejects.toThrow("locale_not_on_device");
    const abort = new AbortController();
    abort.abort();
    expect(
      await collect(dictation?.start({ locale: "en-GB", signal: abort.signal }) ?? []),
    ).toEqual([]);
    expect(asked).toEqual([]);
  });
});
