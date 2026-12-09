/**
 * Stackra file contract:
 * Purpose: unit tests of `S3FileSystemDriver`: the commands it sends for each call, the bucket, region, endpoint and
 *          path style it builds its client with, not-found mapping, paged listing, a real SigV4 presigned URL, and the
 *          streamed write: one PUT under a part, equal 8 MiB parts then the rest and a completion above, an abort when
 *          the stream fails; a move by server-side copy and delete, above 5 GiB a multipart copy of ranges that keeps
 *          the headers and the source's ETag and is aborted on failure with the source kept, and a presigned upload
 *          `PUT` that signs the content type and carries no checksum (moved from the old `S3MediaDiskDriver` tests); and
 *          both clients bounded by `awsClientOptions` (the configured request timeout, a 3 s connection timeout, two
 *          attempts).
 * Boundary: test only; `S3Client.prototype.send` is replaced, so no request leaves the process. Presigning is local
 *           computation, run with fake credentials set through the environment for the test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0222 (decision 1);
 *                     ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
  UploadPartCopyCommand,
} from "@aws-sdk/client-s3";
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { FilesystemConfig } from "#config/filesystem.config";
import { FileSystem } from "#contracts/ports/file-system.port";
import { FileNotFoundError } from "#core/errors/file-not-found.error";
import { S3FileSystemDriver } from "#node/drivers/s3-file-system.driver";

/** One mebibyte and one gibibyte, in bytes. */
const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

/** A store error as the SDK throws it for a missing object. */
function missing(name: "NoSuchKey" | "NotFound"): Error {
  return Object.assign(new Error(name), { name, $metadata: { httpStatusCode: 404 } });
}

/**
 * The options a client's request handler was built with: the SDK keeps them as a promise on the handler it builds from
 * `awsClientOptions`.
 */
const handlerOptions = async (client: S3Client) =>
  (
    client.config.requestHandler as unknown as {
      configProvider: Promise<{ requestTimeout: number; connectionTimeout: number }>;
    }
  ).configProvider;

/** Replaces `send` with `answer` and returns the spy. */
function answer(reply: (command: unknown) => unknown) {
  return vi
    .spyOn(S3Client.prototype, "send")
    .mockImplementation((async (command: unknown) => reply(command)) as never);
}

/** An s3 disk over `acme-files`. */
function disk(s3: Partial<FilesystemConfig["s3"]> = {}): S3FileSystemDriver {
  return new S3FileSystemDriver(
    buildConfig(FilesystemConfig, {
      values: {
        disk: "s3",
        url: "https://cdn.acme.test",
        s3: {
          bucket: "acme-files",
          region: "us-east-1",
          endpoint: null,
          forcePathStyle: false,
          ...s3,
          timeout: s3.timeout ?? Duration.seconds(60),
        },
      },
    }),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("S3FileSystemDriver", () => {
  it("is a driver of FileSystem", () => {
    expect(disk()).toBeInstanceOf(FileSystem);
    expect(kindOf(S3FileSystemDriver)).toEqual({ kind: "driver", options: { port: FileSystem } });
  });

  it("refuses a config without a bucket", () => {
    expect(() => new S3FileSystemDriver(buildConfig(FilesystemConfig))).toThrow(/s3\.bucket/);
  });

  it("builds its client from the region, endpoint and path style", async () => {
    const files = disk({ region: "auto", endpoint: "https://acct.r2.test", forcePathStyle: true });
    expect(await files.client.config.region()).toBe("auto");
    expect(files.client.config.forcePathStyle).toBe(true);
    const endpoint = await files.client.config.endpoint?.();
    expect(endpoint?.hostname).toBe("acct.r2.test");
  });

  it("bounds both clients with the configured request timeout, a 3 s connection timeout and two attempts", async () => {
    const files = disk({ timeout: Duration.seconds(7) });
    for (const client of [files.client, (files as unknown as { signer: S3Client }).signer]) {
      // oxlint-disable-next-line no-await-in-loop -- two clients, read one after the other
      expect(await handlerOptions(client)).toMatchObject({
        requestTimeout: 7000,
        connectionTimeout: 3000,
      });
      // oxlint-disable-next-line no-await-in-loop -- as above
      expect(await client.config.maxAttempts()).toBe(2);
    }
  });

  it("gives an unset timeout the 60 s default", async () => {
    const handler = disk().client.config.requestHandler as unknown as {
      configProvider: Promise<{ requestTimeout: number }>;
    };
    expect((await handler.configProvider).requestTimeout).toBe(60_000);
  });

  it("puts a file with its key, body and content type", async () => {
    const send = answer(() => ({}));
    await disk().write("/exports//orders.csv", "a,b", { contentType: "text/csv" });
    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "exports/orders.csv",
      Body: "a,b",
      ContentType: "text/csv",
    });
  });

  it("puts a retained file under Object Lock in COMPLIANCE mode until its retainUntil", async () => {
    const send = answer(() => ({}));
    const until = new Date("2033-01-01T00:00:00.000Z");
    await disk().write("archive/inv.pdf", "pdf", {
      contentType: "application/pdf",
      retainUntil: until,
    });
    const command = send.mock.calls[0]?.[0] as PutObjectCommand;
    expect(command.input).toEqual({
      Bucket: "acme-files",
      Key: "archive/inv.pdf",
      Body: "pdf",
      ContentType: "application/pdf",
      ObjectLockMode: "COMPLIANCE",
      ObjectLockRetainUntilDate: until,
    });
  });

  it("starts a retained multipart upload under Object Lock too", async () => {
    const send = answer((command) => {
      if (command instanceof CreateMultipartUploadCommand) return { UploadId: "up-1" };
      if (command instanceof UploadPartCommand) return { ETag: `"e${command.input.PartNumber}"` };
      return {};
    });
    const until = new Date("2033-01-01T00:00:00.000Z");
    const mib = 1024 * 1024;
    async function* chunks() {
      for (let i = 0; i < 2; i += 1) yield new Uint8Array(6 * mib);
    }
    await disk().writeStream("archive/big.pdf", chunks(), { retainUntil: until });
    const create = send.mock.calls
      .map(([command]) => command)
      .find((command) => command instanceof CreateMultipartUploadCommand);
    expect((create as CreateMultipartUploadCommand).input).toMatchObject({
      ObjectLockMode: "COMPLIANCE",
      ObjectLockRetainUntilDate: until,
    });
  });

  it("reads the bytes of an object and maps NoSuchKey to FileNotFoundError", async () => {
    answer((command) => {
      if ((command as GetObjectCommand).input.Key === "missing.txt") throw missing("NoSuchKey");
      return { Body: { transformToByteArray: async () => new Uint8Array([104, 105]) } };
    });
    const files = disk();
    expect(new TextDecoder().decode(await files.read("hi.txt"))).toBe("hi");
    await expect(files.read("missing.txt")).rejects.toThrow(FileNotFoundError);
  });

  it("rethrows any other store error as it is", async () => {
    const denied = Object.assign(new Error("AccessDenied"), {
      name: "AccessDenied",
      $metadata: { httpStatusCode: 403 },
    });
    answer(() => {
      throw denied;
    });
    await expect(disk().read("a.txt")).rejects.toBe(denied);
    await expect(disk().exists("a.txt")).rejects.toBe(denied);
  });

  it("checks existence and stats with HEAD", async () => {
    const modified = new Date("2026-10-24T09:00:00.000Z");
    const send = answer((command) => {
      if ((command as HeadObjectCommand).input.Key === "gone.txt") throw missing("NotFound");
      return { ContentLength: 7, LastModified: modified, ContentType: "text/plain" };
    });
    const files = disk();
    expect(await files.exists("a.txt")).toBe(true);
    expect(await files.exists("gone.txt")).toBe(false);
    expect(await files.stat("a.txt")).toEqual({
      path: "a.txt",
      size: 7,
      lastModified: modified,
      contentType: "text/plain",
    });
    await expect(files.stat("gone.txt")).rejects.toThrow(FileNotFoundError);
    expect(send.mock.calls.every(([command]) => command instanceof HeadObjectCommand)).toBe(true);
  });

  it("deletes only what exists and says which", async () => {
    const send = answer((command) => {
      if (command instanceof HeadObjectCommand && command.input.Key === "gone.txt")
        throw missing("NotFound");
      return {};
    });
    const files = disk();
    expect(await files.delete("a.txt")).toBe(true);
    expect(await files.delete("gone.txt")).toBe(false);
    const deletes = send.mock.calls
      .map(([command]) => command)
      .filter((command) => command instanceof DeleteObjectCommand)
      .map((command) => command.input);
    expect(deletes).toEqual([{ Bucket: "acme-files", Key: "a.txt" }]);
  });

  it("follows every page of a listing and sorts the keys", async () => {
    const send = answer((command) => {
      const { ContinuationToken } = (command as ListObjectsV2Command).input;
      return ContinuationToken === undefined
        ? { Contents: [{ Key: "img/b.png" }], IsTruncated: true, NextContinuationToken: "page-2" }
        : { Contents: [{ Key: "img/a.png" }, {}], IsTruncated: false };
    });
    expect(await disk().list("/img/")).toEqual(["img/a.png", "img/b.png"]);
    expect(send.mock.calls.map(([command]) => (command as ListObjectsV2Command).input)).toEqual([
      { Bucket: "acme-files", Prefix: "img/" },
      { Bucket: "acme-files", Prefix: "img/", ContinuationToken: "page-2" },
    ]);
  });

  it("serves public URLs from filesystem.url", () => {
    expect(disk().url("a b.png")).toBe("https://cdn.acme.test/a%20b.png");
  });

  it("presigns a GET for the duration, in whole seconds", async () => {
    vi.stubEnv("AWS_ACCESS_KEY_ID", "TEST_ONLY_ACCESS_KEY_ID");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test-only-not-a-secret");
    const link = new URL(await disk().temporaryUrl("exports/orders.csv", Duration.minutes(10)));
    expect(link.hostname).toBe("acme-files.s3.us-east-1.amazonaws.com");
    expect(link.pathname).toBe("/exports/orders.csv");
    expect(link.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(link.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses a key outside the bucket", async () => {
    answer(() => ({}));
    await expect(disk().write("../x", "y")).rejects.toThrow(RangeError);
  });

  it("writes a stream shorter than one part as one PUT", async () => {
    const send = answer(() => ({}));
    await disk().writeStream("exports/x.csv", rows(), { contentType: "text/csv" });
    const [command] = send.mock.calls.map(([sent]) => sent);
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toMatchObject({
      Key: "exports/x.csv",
      Body: new TextEncoder().encode("id\n1\n"),
      ContentType: "text/csv",
    });
  });

  it("uploads a large stream in equal 8 MiB parts, then the rest, and completes", async () => {
    const send = answer((command) => {
      if (command instanceof CreateMultipartUploadCommand) return { UploadId: "up-1" };
      if (command instanceof UploadPartCommand) return { ETag: `"e${command.input.PartNumber}"` };
      return {};
    });
    const mib = 1024 * 1024;
    async function* chunks() {
      for (let i = 0; i < 3; i += 1) yield new Uint8Array(6 * mib);
    }
    await disk().writeStream("exports/big.bin", chunks());
    const sent = send.mock.calls.map(([command]) => command);
    expect(sent[0]).toBeInstanceOf(CreateMultipartUploadCommand);
    const parts = sent.filter((command) => command instanceof UploadPartCommand);
    expect(parts.map((part) => (part.input.Body as Uint8Array).byteLength)).toEqual([
      8 * mib,
      8 * mib,
      2 * mib,
    ]);
    const complete = sent.at(-1) as CompleteMultipartUploadCommand;
    expect(complete).toBeInstanceOf(CompleteMultipartUploadCommand);
    expect(complete.input).toMatchObject({
      UploadId: "up-1",
      MultipartUpload: {
        Parts: [
          { ETag: '"e1"', PartNumber: 1 },
          { ETag: '"e2"', PartNumber: 2 },
          { ETag: '"e3"', PartNumber: 3 },
        ],
      },
    });
  });

  it("aborts the upload and rethrows when the stream fails", async () => {
    const send = answer((command) =>
      command instanceof CreateMultipartUploadCommand ? { UploadId: "up-2" } : { ETag: '"e"' },
    );
    await expect(disk().writeStream("exports/big.bin", broken())).rejects.toThrow("source failed");
    const last = send.mock.calls.at(-1)?.[0];
    expect(last).toBeInstanceOf(AbortMultipartUploadCommand);
    expect((last as AbortMultipartUploadCommand).input.UploadId).toBe("up-2");
  });

  it("streams the GET body and maps NoSuchKey to FileNotFoundError before the stream", async () => {
    answer((command) => {
      if ((command as GetObjectCommand).input.Key === "missing.txt") throw missing("NoSuchKey");
      return { Body: { transformToWebStream: () => new Response("hi").body } };
    });
    const files = disk();
    expect(await new Response(await files.readStream("hi.txt")).text()).toBe("hi");
    await expect(files.readStream("missing.txt")).rejects.toThrow(FileNotFoundError);
    await expect(files.readStream("../x")).rejects.toThrow(RangeError);
  });

  it("moves by a server-side copy and a delete", async () => {
    const send = answer(() => ({}));
    await disk().move("uploads/upl 1", "public/products/upl_1.png");
    const [head, copy, remove, ...rest] = send.mock.calls.map(([command]) => command);
    expect(head).toBeInstanceOf(HeadObjectCommand);
    expect((head as HeadObjectCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "uploads/upl 1",
    });
    expect(rest).toEqual([]);
    expect(copy).toBeInstanceOf(CopyObjectCommand);
    expect((copy as CopyObjectCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "public/products/upl_1.png",
      CopySource: "acme-files/uploads/upl%201",
    });
    expect(remove).toBeInstanceOf(DeleteObjectCommand);
    expect((remove as DeleteObjectCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "uploads/upl 1",
    });
  });

  it("copies an object of exactly 5 GiB in one CopyObject", async () => {
    const send = answer((command) =>
      command instanceof HeadObjectCommand ? { ContentLength: GIB * 5 } : {},
    );
    await disk().move("uploads/upl_1", "public/videos/upl_1.mp4");
    expect(send.mock.calls.map(([command]) => (command as object).constructor)).toEqual([
      HeadObjectCommand,
      CopyObjectCommand,
      DeleteObjectCommand,
    ]);
  });

  it("moves an object above 5 GiB by a multipart copy of ranges, keeping its headers, then deletes it", async () => {
    const size = GIB * 5 + 1;
    const send = answer((command) => {
      if (command instanceof HeadObjectCommand)
        return {
          ContentLength: size,
          ContentType: "video/mp4",
          CacheControl: "private",
          Metadata: { upload: "upl_1" },
          ETag: '"source-etag"',
        };
      if (command instanceof CreateMultipartUploadCommand) return { UploadId: "copy-1" };
      if (command instanceof UploadPartCopyCommand)
        return { CopyPartResult: { ETag: `"part-${command.input.PartNumber}"` } };
      return {};
    });
    await disk().move("uploads/upl 1", "public/videos/upl_1.mp4");
    const sent = send.mock.calls.map(([command]) => command);
    expect(sent.some((command) => command instanceof CopyObjectCommand)).toBe(false);
    expect((sent[1] as CreateMultipartUploadCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "public/videos/upl_1.mp4",
      ContentType: "video/mp4",
      CacheControl: "private",
      Metadata: { upload: "upl_1" },
    });
    const copies = sent.filter(
      (command) => command instanceof UploadPartCopyCommand,
    ) as UploadPartCopyCommand[];
    // ten parts of 512 MiB make 5 GiB; the eleventh carries the last byte
    expect(copies).toHaveLength(11);
    expect(copies[0]?.input).toEqual({
      Bucket: "acme-files",
      Key: "public/videos/upl_1.mp4",
      UploadId: "copy-1",
      PartNumber: 1,
      CopySource: "acme-files/uploads/upl%201",
      CopySourceRange: `bytes=0-${MIB * 512 - 1}`,
      CopySourceIfMatch: '"source-etag"',
    });
    expect(copies[10]?.input.CopySourceRange).toBe(`bytes=${GIB * 5}-${GIB * 5}`);
    const complete = sent.at(-2) as CompleteMultipartUploadCommand;
    expect(complete).toBeInstanceOf(CompleteMultipartUploadCommand);
    expect(complete.input.UploadId).toBe("copy-1");
    expect(complete.input.MultipartUpload?.Parts).toEqual(
      Array.from({ length: 11 }, (_, index) => ({
        ETag: `"part-${index + 1}"`,
        PartNumber: index + 1,
      })),
    );
    expect(sent.at(-1)).toBeInstanceOf(DeleteObjectCommand);
    expect((sent.at(-1) as DeleteObjectCommand).input).toEqual({
      Bucket: "acme-files",
      Key: "uploads/upl 1",
    });
  });

  it("grows the copied part when 10,000 parts of 512 MiB would not reach the end", async () => {
    const size = MIB * 512 * 10_000 + 1;
    const send = answer((command) =>
      command instanceof HeadObjectCommand
        ? { ContentLength: size }
        : command instanceof CreateMultipartUploadCommand
          ? { UploadId: "copy-2" }
          : command instanceof UploadPartCopyCommand
            ? { CopyPartResult: { ETag: "e" } }
            : {},
    );
    await disk().move("uploads/upl_1", "public/videos/upl_1.mp4");
    const copies = send.mock.calls
      .map(([command]) => command)
      .filter((command) => command instanceof UploadPartCopyCommand) as UploadPartCopyCommand[];
    expect(copies).toHaveLength(10_000);
    expect(copies.at(-1)?.input.CopySourceRange).toMatch(new RegExp(`-${size - 1}$`));
  });

  it("aborts a multipart copy that fails and keeps the source", async () => {
    const send = answer((command) => {
      if (command instanceof HeadObjectCommand) return { ContentLength: GIB * 6 };
      if (command instanceof CreateMultipartUploadCommand) return { UploadId: "copy-3" };
      if (command instanceof UploadPartCopyCommand && command.input.PartNumber === 2)
        throw Object.assign(new Error("PreconditionFailed"), {
          name: "PreconditionFailed",
          $metadata: { httpStatusCode: 412 },
        });
      if (command instanceof AbortMultipartUploadCommand) throw new Error("abort failed too");
      return { CopyPartResult: { ETag: "e" } };
    });
    await expect(disk().move("uploads/upl_1", "public/videos/upl_1.mp4")).rejects.toThrow(
      "PreconditionFailed",
    );
    const sent = send.mock.calls.map(([command]) => command);
    const abort = sent.at(-1) as AbortMultipartUploadCommand;
    expect(abort).toBeInstanceOf(AbortMultipartUploadCommand);
    expect(abort.input).toEqual({
      Bucket: "acme-files",
      Key: "public/videos/upl_1.mp4",
      UploadId: "copy-3",
    });
    expect(sent.some((command) => command instanceof DeleteObjectCommand)).toBe(false);
    expect(sent.some((command) => command instanceof CompleteMultipartUploadCommand)).toBe(false);
  });

  it("refuses to move nothing and deletes nothing", async () => {
    const send = answer(() => {
      throw missing("NoSuchKey");
    });
    await expect(disk().move("uploads/upl_1", "public/x.png")).rejects.toThrow(FileNotFoundError);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("presigns an upload PUT that signs the content type and carries no checksum", async () => {
    vi.stubEnv("AWS_ACCESS_KEY_ID", "TEST_ONLY_ACCESS_KEY_ID");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test-only-not-a-secret");
    const target = await disk().signUpload("uploads/upl_1", {
      contentType: "image/png",
      expiresIn: Duration.minutes(10),
    });
    const link = new URL(target.url);
    expect(link.hostname).toBe("acme-files.s3.us-east-1.amazonaws.com");
    expect(link.pathname).toBe("/uploads/upl_1");
    expect(link.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(link.searchParams.get("X-Amz-SignedHeaders")?.split(";")).toEqual(
      expect.arrayContaining(["content-type", "host"]),
    );
    expect([...link.searchParams.keys()].some((name) => /checksum/i.test(name))).toBe(false);
    expect(target).toMatchObject({ method: "PUT", headers: { "content-type": "image/png" } });
    await expect(
      disk().signUpload("../x", { contentType: "image/png", expiresIn: Duration.minutes(1) }),
    ).rejects.toThrow(RangeError);
  });
});

/**
 * A CSV stream shorter than one part.
 *
 * @yields each chunk in turn.
 */
async function* rows() {
  yield "id\n";
  yield "1\n";
}

/**
 * A stream that fails after one part's worth of bytes.
 *
 * @yields each chunk in turn.
 */
async function* broken(): AsyncGenerator<Uint8Array> {
  yield new Uint8Array(9 * 1024 * 1024);
  throw new Error("source failed");
}
