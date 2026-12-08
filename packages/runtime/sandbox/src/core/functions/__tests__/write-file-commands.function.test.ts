/**
 * Stackra file contract:
 * Purpose: unit tests of `writeFileCommands`, `bytesBase64` and `base64Bytes`: the commands, run by a real `sh`, write
 *          a binary file of several slices byte for byte, creating its folder; base64 round-trips any bytes.
 * Boundary: test only; the commands run in a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 2: files).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { base64Bytes } from "#core/functions/base64-bytes.function";
import { bytesBase64 } from "#core/functions/bytes-base64.function";
import { writeFileCommands } from "#core/functions/write-file-commands.function";

/** `length` bytes of every value. */
const bytesOf = (length: number): Uint8Array =>
  Uint8Array.from({ length }, (_, index) => (index * 7) % 256);

describe(writeFileCommands, () => {
  it("writes a file of several slices byte for byte through sh", () => {
    const path = join(mkdtempSync(join(tmpdir(), "write-")), "deep/folder/file.bin");
    const bytes = bytesOf(120_000);
    const lines = writeFileCommands(path, bytes);
    expect(lines).toHaveLength(4);
    for (const line of lines) execFileSync("sh", ["-c", line]);
    expect(new Uint8Array(readFileSync(path))).toEqual(bytes);
  });

  it("writes an empty file", () => {
    const path = join(mkdtempSync(join(tmpdir(), "write-")), "empty.txt");
    for (const line of writeFileCommands(path, new Uint8Array())) execFileSync("sh", ["-c", line]);
    expect(readFileSync(path).byteLength).toBe(0);
  });
});

describe("base64", () => {
  it("round-trips any bytes, ignoring whitespace on the way back", () => {
    const bytes = bytesOf(70_000);
    const text = bytesBase64(bytes);
    expect(text).toBe(Buffer.from(bytes).toString("base64"));
    expect(base64Bytes(`${text.slice(0, 10)}\n${text.slice(10)}\n`)).toEqual(bytes);
  });
});
