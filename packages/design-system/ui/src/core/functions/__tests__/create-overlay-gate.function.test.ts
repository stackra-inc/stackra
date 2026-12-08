/**
 * Stackra file contract:
 * Purpose: proves the transition gate: it is idle with nothing held; `whenIdle` waits while any overlay is held and
 *          resolves once the last is released; a release runs the hold's callback once; a hold ends by itself at the
 *          ceiling, so an overlay that never reports its animation's end does not block the page; holding the same
 *          overlay again replaces its callback (an open interrupts an exit); and a drop ends a hold without its
 *          callback (the overlay went away mid-animation).
 * Boundary: pure store with fake timers, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (a transition gate stops an overlay from opening while another is still animating);
 *          ADR 0022.
 */
import { createOverlayGate } from "#core/functions/create-overlay-gate.function";

describe("createOverlayGate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is idle with nothing held and resolves at once", async () => {
    const gate = createOverlayGate(900);
    expect(gate.isIdle()).toBe(true);
    await expect(gate.whenIdle()).resolves.toBeUndefined();
  });

  it("waits while any overlay is held and opens once the last is released", async () => {
    const gate = createOverlayGate(900);
    const opened = vi.fn();
    gate.hold("invoice");
    gate.hold("customer");
    void gate.whenIdle().then(opened);
    expect(gate.isIdle()).toBe(false);
    gate.release("invoice");
    await Promise.resolve();
    expect(opened).not.toHaveBeenCalled();
    gate.release("customer");
    await Promise.resolve();
    expect(opened).toHaveBeenCalledTimes(1);
    expect(gate.isIdle()).toBe(true);
  });

  it("runs a hold's callback once, on release", () => {
    const gate = createOverlayGate(900);
    const exited = vi.fn();
    gate.hold("invoice", exited);
    gate.release("invoice");
    gate.release("invoice");
    vi.advanceTimersByTime(2000);
    expect(exited).toHaveBeenCalledTimes(1);
  });

  it("ends a hold by itself at the ceiling", async () => {
    const gate = createOverlayGate(900);
    const exited = vi.fn();
    const opened = vi.fn();
    gate.hold("invoice", exited);
    void gate.whenIdle().then(opened);
    vi.advanceTimersByTime(899);
    await Promise.resolve();
    expect(exited).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await Promise.resolve();
    expect(exited).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("replaces the callback when the same overlay is held again", () => {
    const gate = createOverlayGate(900);
    const exited = vi.fn();
    gate.hold("invoice", exited);
    gate.hold("invoice");
    gate.release("invoice");
    vi.advanceTimersByTime(2000);
    expect(exited).not.toHaveBeenCalled();
  });

  it("drops a hold without its callback", async () => {
    const gate = createOverlayGate(900);
    const exited = vi.fn();
    const opened = vi.fn();
    gate.hold("invoice", exited);
    void gate.whenIdle().then(opened);
    gate.drop("invoice");
    await Promise.resolve();
    vi.advanceTimersByTime(2000);
    expect(exited).not.toHaveBeenCalled();
    expect(opened).toHaveBeenCalledTimes(1);
    expect(gate.isIdle()).toBe(true);
  });
});
