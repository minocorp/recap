import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { RecapSchema, type RecapData, type RecapVisibility } from "@minocorp/recap-schema";
import { nanoid } from "nanoid";

export interface StoredRecapEnvelope {
  id: string;
  createdAt: string;
  manageTokenHash: string;
  data: RecapData;
}

export interface RecapStore {
  create(data: RecapData): Promise<{ id: string; manageToken: string }>;
  get(id: string): Promise<RecapData | null>;
  updateVisibility(id: string, manageToken: string, visibility: RecapVisibility): Promise<RecapData | "not_found" | "unauthorized">;
  remove(id: string, manageToken: string): Promise<"deleted" | "not_found" | "unauthorized">;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function verifyToken(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashToken(token), "utf8");
  const expected = Buffer.from(expectedHash, "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function isSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,32}$/.test(id);
}

class FileRecapStore implements RecapStore {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  private filePath(id: string) {
    return path.join(this.baseDir, `${id}.json`);
  }

  private async readEnvelope(id: string): Promise<StoredRecapEnvelope | null> {
    if (!isSafeId(id)) return null;
    try {
      const raw = await readFile(this.filePath(id), "utf8");
      const parsed = JSON.parse(raw) as StoredRecapEnvelope;
      const valid = RecapSchema.safeParse(parsed.data);
      if (!valid.success) return null;
      return { ...parsed, data: valid.data };
    } catch {
      return null;
    }
  }

  async create(data: RecapData): Promise<{ id: string; manageToken: string }> {
    const id = nanoid(10);
    const manageToken = randomBytes(24).toString("base64url");
    const envelope: StoredRecapEnvelope = {
      id,
      createdAt: new Date().toISOString(),
      manageTokenHash: hashToken(manageToken),
      data,
    };
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(this.filePath(id), `${JSON.stringify(envelope, null, 2)}\n`, "utf8");
    return { id, manageToken };
  }

  async get(id: string): Promise<RecapData | null> {
    const env = await this.readEnvelope(id);
    return env ? env.data : null;
  }

  async updateVisibility(
    id: string,
    manageToken: string,
    visibility: RecapVisibility,
  ): Promise<RecapData | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifyToken(manageToken, env.manageTokenHash)) return "unauthorized";
    const updated: StoredRecapEnvelope = {
      ...env,
      data: { ...env.data, visibility },
    };
    await writeFile(this.filePath(id), `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    return updated.data;
  }

  async remove(id: string, manageToken: string): Promise<"deleted" | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifyToken(manageToken, env.manageTokenHash)) return "unauthorized";
    await unlink(this.filePath(id));
    return "deleted";
  }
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
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.key(id) }));
      const text = await res.Body?.transformToString();
      if (!text) return null;
      const parsed = JSON.parse(text) as StoredRecapEnvelope;
      const valid = RecapSchema.safeParse(parsed.data);
      if (!valid.success) return null;
      return { ...parsed, data: valid.data };
    } catch {
      return null;
    }
  }

  async create(data: RecapData): Promise<{ id: string; manageToken: string }> {
    const id = nanoid(10);
    const manageToken = randomBytes(24).toString("base64url");
    const envelope: StoredRecapEnvelope = {
      id,
      createdAt: new Date().toISOString(),
      manageTokenHash: hashToken(manageToken),
      data,
    };
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.key(id),
        Body: JSON.stringify(envelope),
        ContentType: "application/json",
      }),
    );
    return { id, manageToken };
  }

  async get(id: string): Promise<RecapData | null> {
    const env = await this.readEnvelope(id);
    return env ? env.data : null;
  }

  async updateVisibility(
    id: string,
    manageToken: string,
    visibility: RecapVisibility,
  ): Promise<RecapData | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifyToken(manageToken, env.manageTokenHash)) return "unauthorized";
    const updated: StoredRecapEnvelope = {
      ...env,
      data: { ...env.data, visibility },
    };
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.key(id),
        Body: JSON.stringify(updated),
        ContentType: "application/json",
      }),
    );
    return updated.data;
  }

  async remove(id: string, manageToken: string): Promise<"deleted" | "not_found" | "unauthorized"> {
    const env = await this.readEnvelope(id);
    if (!env) return "not_found";
    if (!verifyToken(manageToken, env.manageTokenHash)) return "unauthorized";
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.key(id) }));
    return "deleted";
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
