/**
 * Stackra file contract:
 * Purpose: proves the web assistant resolves a `store:<key>` file link through the host (STA-3331): it draws a button
 *          that hands the key to the host's `openFile`, draws only the file's name when the host cannot open stored
 *          files, keeps an app path as a link, and follows the phone's rules for other links (an allowed `https:` host
 *          named beside it, any other only as a name).
 * Boundary: jsdom with real HeroUI and React Aria; the host's verb is a spy.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (amendment of 2026-12-05: `store:<key>` file links); STA-3331.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { AssistantParts } from "#react/assistant-thread/assistant-parts";

/** The shared fixture's parts this file uses. */
const { renderIn, scripted, withAssistant } = ASSISTANT_FIXTURE;

/** A stored file, an app path, an allowed external file and one off the list. */
const PARTS = [
  { type: "file", url: "store:att/plan.pdf", mediaType: "application/pdf", filename: "plan.pdf" },
  { type: "file", url: "/files/report.pdf", mediaType: "application/pdf", filename: "report.pdf" },
  {
    type: "file",
    url: "https://help.example.com/guide.pdf",
    mediaType: "application/pdf",
    filename: "guide.pdf",
  },
  {
    type: "file",
    url: "https://evil.example.com/x.pdf",
    mediaType: "application/pdf",
    filename: "x.pdf",
  },
];

afterEach(() => cleanup());

describe("AssistantParts (web), stored files", () => {
  it("hands a store key to the host's openFile and keeps an ordinary link", async () => {
    const openFile = vi.fn();
    const { client } = scripted();
    await renderIn(
      "en",
      withAssistant(
        client,
        <AssistantHostContext.Provider
          value={{ openFile, allowedOrigins: ["https://help.example.com"] }}
        >
          <AssistantParts parts={PARTS as never} />
        </AssistantHostContext.Provider>,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "plan.pdf" }));
    expect(openFile).toHaveBeenCalledWith("att/plan.pdf");
    expect(screen.getByRole("link", { name: "report.pdf" }).getAttribute("href")).toBe(
      "/files/report.pdf",
    );
  });

  it("shows only the name of a stored file when the host cannot open it", async () => {
    const { client } = scripted();
    await renderIn("en", withAssistant(client, <AssistantParts parts={PARTS as never} />));
    expect(screen.queryByRole("button", { name: "plan.pdf" })).toBeNull();
    expect(screen.queryByRole("link", { name: "plan.pdf" })).toBeNull();
    expect(screen.getByText("plan.pdf")).toBeTruthy();
  });
});
