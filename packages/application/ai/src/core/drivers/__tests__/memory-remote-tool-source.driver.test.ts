/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryRemoteToolSourceDriver`: it lists only the granted tools of a held server with their
 *          defaults, calls a granted tool, refuses an ungranted call before looking at the server, answers an unknown
 *          server as unreachable and an unknown granted tool as a JSON-RPC invalid-params error.
 * Boundary: test only; no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); wave-3 plan Q14; STA-3540.
 */
import { describe, expect, it } from "@stackra/testing";

import { RemoteToolSource } from "#contracts/ports/remote-tool-source.port";
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";
import { MemoryRemoteToolSourceDriver } from "#core/drivers/memory-remote-tool-source.driver";

const SERVER: RemoteToolServer = {
  key: "conn_1",
  url: "https://mcp.example.com/mcp",
  allowTools: ["search", "ghost"],
};

const remote = MemoryRemoteToolSourceDriver.of({
  conn_1: [
    {
      name: "search",
      title: "Search",
      description: "Finds pages.",
      readOnly: true,
      run: ({ q }) => ({
        content: [{ type: "text", text: `hits for ${String(q)}` }],
        isError: false,
      }),
    },
    { name: "delete_repo", run: () => ({ content: [], isError: false }) },
  ],
});

describe(MemoryRemoteToolSourceDriver, () => {
  it("lists only the granted tools", async () => {
    expect(remote).toBeInstanceOf(RemoteToolSource);
    expect(await remote.tools(SERVER)).toEqual({
      ok: true,
      tools: [
        {
          server: "conn_1",
          name: "search",
          title: "Search",
          description: "Finds pages.",
          inputSchema: { type: "object" },
          readOnly: true,
        },
      ],
    });
  });

  it("calls a granted tool", async () => {
    expect(await remote.call(SERVER, "search", { q: "abaya" })).toEqual({
      ok: true,
      content: [{ type: "text", text: "hits for abaya" }],
      isError: false,
    });
  });

  it("refuses an ungranted call, an unknown server and an unknown tool", async () => {
    expect(await remote.call(SERVER, "delete_repo", {})).toEqual({
      ok: false,
      refusal: "not_allowed",
    });
    expect(await remote.call({ ...SERVER, key: "conn_2" }, "search", {})).toEqual({
      ok: false,
      refusal: "unreachable",
    });
    expect(await remote.tools({ ...SERVER, key: "conn_2" })).toEqual({
      ok: false,
      refusal: "unreachable",
    });
    expect(await remote.call(SERVER, "ghost", {})).toEqual({
      ok: false,
      refusal: "server_error",
      code: -32_602,
    });
  });

  it("holds nothing when the container builds it", async () => {
    expect(await new MemoryRemoteToolSourceDriver().tools(SERVER)).toEqual({
      ok: false,
      refusal: "unreachable",
    });
  });
});
