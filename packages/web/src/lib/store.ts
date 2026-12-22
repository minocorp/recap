import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import { access, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  RecapSchema,
  type RecapData,
  type RecapPatch,
  type RecapVisibility,
} from "@minocorp/recap-schema";
import { nanoid } from "nanoid";

export class StorageError extends Error {
  readonly code: "STORAGE_UNAVAILABLE" | "STORAGE_CORRUPT";

  constructor(code: "STORAGE_UNAVAILABLE" | "STORAGE_CORRUPT", message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "StorageError";
    this.code = code;
  }
}

export interface StoredRecapEnvelope {
  id: string;
  createdAt: string;
  updatedAt?: string;
  contentVersion?: string;
  manageTokenHash: string;
  data: RecapData;
}

export interface RecapRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  contentVersion: string;
  data: RecapData;
}

export type MutateResult = { data: RecapData; contentVersion: string } | "not_found" | "unauthorized";

export interface RecapStore {
  create(data: RecapData): Promise<{ id: string; manageToken: string; contentVersion: string }>;
  get(id: string): Promise<RecapData | null>;
  getRecord(id: string): Promise<RecapRecord | null>;
  updateVisibility(id: string, manageToken: string, visibility: RecapVisibility): Promise<RecapData | "not_found" | "unauthorized">;
  patch(id: string, manageToken: string, patch: RecapPatch): Promise<MutateResult>;
  replace(id: string, manageToken: string, data: RecapData): Promise<MutateResult>;
  remove(id: string, manageToken: string, opts?: { isAdmin?: boolean }): Promise<"deleted" | "not_found" | "unauthorized">;
  ping(): Promise<void>;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifySecret(candidate: string, expectedHashOrPlain: string, isHashed = true): boolean {
  const actualBuf = Buffer.from(isHashed ? hashToken(candidate) : candidate, "utf8");
  const expectedBuf = Buffer.from(expectedHashOrPlain, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function computeContentVersion(data: RecapData): string {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 8);
}

export function isSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,32}$/.test(id);
}

function applyPatchToData(prev: RecapData, patch: RecapPatch): RecapData {
  const next: RecapData = {
    ...prev,
    visibility: patch.visibility ?? prev.visibility,
    profile: patch.profile ?? prev.profile,
    breakdown: {
      ...prev.breakdown,
      ...(patch.focusAreas !== undefined ? { focusAreas: patch.focusAreas } : {}),
    },
  };
  if (patch.narrative === null) {
    delete next.narrative;
  } else if (patch.narrative !== undefined) {
    next.narrative = patch.narrative;
  }
  return next;
}

function toRecord(env: StoredRecapEnvelope): RecapRecord {
  return {
    id: env.id,
    createdAt: env.createdAt,
    updatedAt: env.updatedAt ?? env.createdAt,
    contentVersion: env.contentVersion ?? computeContentVersion(env.data),
    data: env.data,
  };
}

class FileRecapStore implements RecapStore {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  private filePath(id: string) {
    return path.join(this.baseDir, `${id}.json`);
  }

  private async atomicWrite(targetPath: string, content: string): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    const tmpPath = `${targetPath}.${randomBytes(6).toString("hex")}.tmp`;
    await writeFile(tmpPath, content, "utf8");
    try {
      await rename(tmpPath, targetPath);
    } catch (err) {
      await unlink(tmpPath).catch(() => {});
      throw err;
    }
  }

  private async readEnvelope(id: string): Promise<StoredRecapEnvelope | null> {
    if (!isSafeId(id)) return null;
    let raw: string;
    try {
      raw = await readFile(this.filePath(id), "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === "ENOENT") return null;
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to read recap ${id}`, err);
    }

    try {
      const parsed = JSON.parse(raw) as StoredRecapEnvelope;
      const valid = RecapSchema.safeParse(parsed.data);
      if (!valid.success) {
        throw new StorageError("STORAGE_CORRUPT", `Stored recap ${id} failed schema validation`);
      }
      return { ...parsed, data: valid.data };
    } catch (err) {
      if (err instanceof StorageError) throw err;
      throw new StorageError("STORAGE_CORRUPT", `Stored recap ${id} is invalid JSON`, err);
    }
  }

  async create(data: RecapData): Promise<{ id: string; manageToken: string; contentVersion: string }> {
    const id = nanoid(10);
    const manageToken = randomBytes(24).toString("base64url");
    const now = new Date().toISOString();
    const contentVersion = computeContentVersion(data);
    const envelope: StoredRecapEnvelope = {
      id,
      createdAt: now,
      updatedAt: now,
      contentVersion,
      manageTokenHash: hashToken(manageToken),
      data,
    };
    try {
      await this.atomicWrite(this.filePath(id), `${JSON.stringify(envelope, null, 2)}\n`);
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", "Failed to persist recap", err);
    }
    return { id, manageToken, contentVersion };
  }

  async get(id: string): Promise<RecapData | null> {
    const env = await this.readEnvelope(id);
    return env ? env.data : null;
  }

  async getRecord(id: string): Promise<RecapRecord | null> {
    const env = await this.readEnvelope(id);
    return env ? toRecord(env) : null;
  }

  async updateVisibility(
    id: string,
    manageToken: string,
    visibility: RecapVisibility,
  ): Promise<RecapData | "not_found" | "unauthorized"> {
    const res = await this.patch(id, manageToken, { visibility });
    if (res === "not_found" || res === "unauthorized") return res;
    return res.data;
  }

  async patch(id: string, manageToken: string, patch: RecapPatch): Promise<MutateResult> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    const nextData = applyPatchToData(env.data, patch);
    const contentVersion = computeContentVersion(nextData);
    const updated: StoredRecapEnvelope = {
      ...env,
      updatedAt: new Date().toISOString(),
      contentVersion,
      data: nextData,
    };
    try {
      await this.atomicWrite(this.filePath(id), `${JSON.stringify(updated, null, 2)}\n`);
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to update recap ${id}`, err);
    }
    return { data: updated.data, contentVersion };
  }

  async replace(id: string, manageToken: string, data: RecapData): Promise<MutateResult> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    const contentVersion = computeContentVersion(data);
    const updated: StoredRecapEnvelope = {
      ...env,
      updatedAt: new Date().toISOString(),
      contentVersion,
      data,
    };
    try {
      await this.atomicWrite(this.filePath(id), `${JSON.stringify(updated, null, 2)}\n`);
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to replace recap ${id}`, err);
    }
    return { data: updated.data, contentVersion };
  }

  async remove(
    id: string,
    manageToken: string,
    opts?: { isAdmin?: boolean },
  ): Promise<"deleted" | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!opts?.isAdmin && !verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    try {
      await unlink(this.filePath(id));
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === "ENOENT") return "not_found";
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to delete recap ${id}`, err);
    }
    return "deleted";
  }

  async ping(): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    await access(this.baseDir, fsConstants.R_OK | fsConstants.W_OK);
  }
}

function isS3NotFound(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e.name === "NoSuchKey" ||
    e.name === "NotFound" ||
    e.Code === "NoSuchKey" ||
    e.$metadata?.httpStatusCode === 404
  );
}

class S3RecapStore implements RecapStore {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly prefix: string;

  constructor(bucket: string, endpoint?: string, region = "auto", prefix = "recaps/") {
    this.bucket = bucket;
    this.prefix = prefix;
    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint } : {}),
      credentials:
        process.env.RECAP_S3_ACCESS_KEY_ID && process.env.RECAP_S3_SECRET_ACCESS_KEY
          ? {
              accessKeyId: process.env.RECAP_S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.RECAP_S3_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }

  private key(id: string) {
    return `${this.prefix}${id}.json`;
  }

  private async readEnvelope(id: string): Promise<StoredRecapEnvelope | null> {
    if (!isSafeId(id)) return null;
    let text: string | undefined;
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.key(id) }));
      text = await res.Body?.transformToString();
    } catch (err) {
      if (isS3NotFound(err)) return null;
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to read recap ${id} from object storage`, err);
    }
    if (!text) return null;

    try {
      const parsed = JSON.parse(text) as StoredRecapEnvelope;
      const valid = RecapSchema.safeParse(parsed.data);
      if (!valid.success) {
        throw new StorageError("STORAGE_CORRUPT", `Stored recap ${id} failed schema validation`);
      }
      return { ...parsed, data: valid.data };
    } catch (err) {
      if (err instanceof StorageError) throw err;
      throw new StorageError("STORAGE_CORRUPT", `Stored recap ${id} is invalid JSON`, err);
    }
  }

  async create(data: RecapData): Promise<{ id: string; manageToken: string; contentVersion: string }> {
    const id = nanoid(10);
    const manageToken = randomBytes(24).toString("base64url");
    const now = new Date().toISOString();
    const contentVersion = computeContentVersion(data);
    const envelope: StoredRecapEnvelope = {
      id,
      createdAt: now,
      updatedAt: now,
      contentVersion,
      manageTokenHash: hashToken(manageToken),
      data,
    };
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.key(id),
          Body: JSON.stringify(envelope),
          ContentType: "application/json",
        }),
      );
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", "Failed to persist recap to object storage", err);
    }
    return { id, manageToken, contentVersion };
  }

  async get(id: string): Promise<RecapData | null> {
    const env = await this.readEnvelope(id);
    return env ? env.data : null;
  }

  async getRecord(id: string): Promise<RecapRecord | null> {
    const env = await this.readEnvelope(id);
    return env ? toRecord(env) : null;
  }

  async updateVisibility(
    id: string,
    manageToken: string,
    visibility: RecapVisibility,
  ): Promise<RecapData | "not_found" | "unauthorized"> {
    const res = await this.patch(id, manageToken, { visibility });
    if (res === "not_found" || res === "unauthorized") return res;
    return res.data;
  }

  async patch(id: string, manageToken: string, patch: RecapPatch): Promise<MutateResult> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    const nextData = applyPatchToData(env.data, patch);
    const contentVersion = computeContentVersion(nextData);
    const updated: StoredRecapEnvelope = {
      ...env,
      updatedAt: new Date().toISOString(),
      contentVersion,
      data: nextData,
    };
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.key(id),
          Body: JSON.stringify(updated),
          ContentType: "application/json",
        }),
      );
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to update recap ${id} in object storage`, err);
    }
    return { data: updated.data, contentVersion };
  }

  async replace(id: string, manageToken: string, data: RecapData): Promise<MutateResult> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    const contentVersion = computeContentVersion(data);
    const updated: StoredRecapEnvelope = {
      ...env,
      updatedAt: new Date().toISOString(),
      contentVersion,
      data,
    };
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.key(id),
          Body: JSON.stringify(updated),
          ContentType: "application/json",
        }),
      );
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to replace recap ${id} in object storage`, err);
    }
    return { data: updated.data, contentVersion };
  }

  async remove(
    id: string,
    manageToken: string,
    opts?: { isAdmin?: boolean },
  ): Promise<"deleted" | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!opts?.isAdmin && !verifySecret(manageToken, env.manageTokenHash)) return "unauthorized";
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.key(id) }));
    } catch (err) {
      throw new StorageError("STORAGE_UNAVAILABLE", `Failed to delete recap ${id} from object storage`, err);
    }
    return "deleted";
  }

  async ping(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }), {
      abortSignal: AbortSignal.timeout(2_500),
    });
  }
}

let cachedStore: RecapStore | null = null;

export function getRecapStore(): RecapStore {
  if (cachedStore) return cachedStore;
  const s3Bucket = process.env.RECAP_S3_BUCKET;
  if (s3Bucket) {
    cachedStore = new S3RecapStore(
      s3Bucket,
      process.env.RECAP_S3_ENDPOINT,
      process.env.RECAP_S3_REGION ?? "auto",
      process.env.RECAP_S3_PREFIX ?? "recaps/",
    );
  } else {
    const dataDir = process.env.RECAP_DATA_DIR || path.resolve(process.cwd(), ".data", "recaps");
    cachedStore = new FileRecapStore(dataDir);
  }
  return cachedStore;
}
