import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DEMO_PROFILES } from "@minocorp/recap-schema";
import { afterEach, describe, expect, it, vi } from "vitest";

const tempDirs: string[] = [];

afterEach(async () => {
  vi.resetModules();
  delete process.env.RECAP_DATA_DIR;
  delete process.env.RECAP_ADMIN_TOKEN;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("RecapStore (File adapter)", () => {
  it("supports create, getRecord, patch, replace, token auth, admin delete, and ping", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "recap-store-"));
    tempDirs.push(tmp);
    process.env.RECAP_DATA_DIR = tmp;

    const { getRecapStore } = await import("./store");
    const store = getRecapStore();

    await expect(store.ping()).resolves.toBeUndefined();

    const { id, manageToken, contentVersion } = await store.create(DEMO_PROFILES.typical);
    expect(id.length).toBeGreaterThanOrEqual(8);
    expect(manageToken.length).toBeGreaterThanOrEqual(16);
    expect(contentVersion.length).toBe(8);

    const record = await store.getRecord(id);
    expect(record?.data.profile.handle).toBe("mino");
    expect(record?.contentVersion).toBe(contentVersion);

    const denied = await store.patch(id, "wrong-token", {
      visibility: { showCost: false, showFocusAreas: true, showHours: true },
    });
    expect(denied).toBe("unauthorized");

    const patched = await store.patch(id, manageToken, {
      visibility: { showCost: false, showFocusAreas: false, showHours: true },
      profile: { handle: "mino_new" },
    });
    expect(typeof patched).toBe("object");
    if (typeof patched === "object") {
      expect(patched.data.visibility.showCost).toBe(false);
      expect(patched.data.profile.handle).toBe("mino_new");
      expect(patched.contentVersion).not.toBe(contentVersion);
    }

    const replaced = await store.replace(id, manageToken, DEMO_PROFILES.sparse);
    expect(typeof replaced).toBe("object");
    if (typeof replaced === "object") {
      expect(replaced.data.profile.handle).toBe("jiwon");
    }

    const delDenied = await store.remove(id, "wrong-token");
    expect(delDenied).toBe("unauthorized");

    const delOk = await store.remove(id, manageToken);
    expect(delOk).toBe("deleted");
    expect(await store.get(id)).toBeNull();

    // Admin delete bypasses manageToken
    const second = await store.create(DEMO_PROFILES.sparse);
    const adminDel = await store.remove(second.id, "", { isAdmin: true });
    expect(adminDel).toBe("deleted");
  });

  it("enforces in-memory rate limits accurately", async () => {
    const { checkRateLimit, resetRateLimitsForTest } = await import("./rate-limit");
    resetRateLimitsForTest();

    expect(checkRateLimit("test", "1.2.3.4", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test", "1.2.3.4", 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit("test", "1.2.3.4", 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // Different IP is unaffected
    expect(checkRateLimit("test", "5.6.7.8", 2, 60_000).allowed).toBe(true);
  });
});
