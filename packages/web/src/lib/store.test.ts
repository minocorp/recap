import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DEMO_PROFILES } from "@minocorp/recap-schema";
import { afterEach, describe, expect, it, vi } from "vitest";

const tempDirs: string[] = [];

afterEach(async () => {
  vi.resetModules();
  delete process.env.RECAP_DATA_DIR;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("RecapStore (File adapter)", () => {
  it("supports create, get, visibility patch, token auth, and delete", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "recap-store-"));
    tempDirs.push(tmp);
    process.env.RECAP_DATA_DIR = tmp;

    const { getRecapStore } = await import("./store");
    const store = getRecapStore();

    const { id, manageToken } = await store.create(DEMO_PROFILES.typical);
    expect(id.length).toBeGreaterThanOrEqual(8);
    expect(manageToken.length).toBeGreaterThanOrEqual(16);

    const fetched = await store.get(id);
    expect(fetched?.profile.handle).toBe("mino");
    expect(fetched?.visibility.showCost).toBe(true);

    const denied = await store.updateVisibility(id, "wrong-token", {
      showCost: false,
      showFocusAreas: true,
      showHours: true,
    });
    expect(denied).toBe("unauthorized");

    const updated = await store.updateVisibility(id, manageToken, {
      showCost: false,
      showFocusAreas: false,
      showHours: true,
    });
    expect(typeof updated).toBe("object");
    if (typeof updated === "object") {
      expect(updated.visibility.showCost).toBe(false);
      expect(updated.visibility.showFocusAreas).toBe(false);
    }

    const delDenied = await store.remove(id, "wrong-token");
    expect(delDenied).toBe("unauthorized");

    const delOk = await store.remove(id, manageToken);
    expect(delOk).toBe("deleted");
    expect(await store.get(id)).toBeNull();
  });
});
