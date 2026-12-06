/**
 * Stackra file contract:
 * Purpose: the R2 binding driver of the `FileSystem` port (`filesystem.disk: "r2"`), for a Workers service: reads and
 *          writes the R2 bucket bound as `filesystem.r2.binding` (`get`, `put`, `head`, `delete`, `list`), streams large
 *          files both ways without buffering them whole, and answers `url` from `filesystem.url` (a public bucket or
 *          custom domain).
 * Boundary: a binding cannot presign, so `temporaryUrl` and `signUpload` sign with the S3-compatible API only when
 *           `filesystem.r2.presign` is `s3` (the `s3` disk's bucket, region and endpoint config, and its credential
 *           secrets, which the engine target's `s3` disk already names); with `none` they throw a clear error naming the
 *           setting. Keys are refused when they hold a `..` segment, as every disk does. A missing binding fails the
 *           boot with a `TypeError` naming it. The engine target keeps `s3` (which already reaches R2 by endpoint).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0222 (files and disks).
 */
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";

import type { FilesystemConfig } from "#config/filesystem.config";
import { FileSystem } from "#contracts/ports/file-system.port";
import type { FileStat } from "#contracts/types/file-stat.type";
import type { WriteOptions } from "#contracts/types/write-options.type";

/** The message of a stub method that lane `data` fills. */
const NOT_YET = "not implemented in contract: R2FileSystemDriver (STA-3397, lane data)";

/**
 * Keeps files in an R2 bucket through its Worker binding.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { filesystem: { disk: r2, r2: { binding: FILES } } }
 */
export class R2FileSystemDriver extends Driver(FileSystem) {
  /** The binding name, the presign mode and the public URL (`filesystem.r2`, `filesystem.url`). */
  protected readonly config: FilesystemConfig;

  /**
   * @param config - `filesystem.r2` names the binding and the presign mode.
   */
  constructor(config: FilesystemConfig) {
    super();
    this.config = config;
  }

  /**
   * `exists` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  exists(_path: string): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `read` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  read(_path: string): Promise<Uint8Array> {
    throw new Error(NOT_YET);
  }

  /**
   * `write` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  write(_path: string, _contents: Uint8Array | string, _options?: WriteOptions): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `delete` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  delete(_path: string): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `list` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  list(_prefix?: string): Promise<string[]> {
    throw new Error(NOT_YET);
  }

  /**
   * `stat` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  stat(_path: string): Promise<FileStat> {
    throw new Error(NOT_YET);
  }

  /**
   * `url` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  url(_path: string): string {
    throw new Error(NOT_YET);
  }

  /**
   * `temporaryUrl` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  temporaryUrl(_path: string, _expiresIn: Duration): Promise<string> {
    throw new Error(NOT_YET);
  }
}
