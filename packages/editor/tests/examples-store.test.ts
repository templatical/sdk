// @vitest-environment node
import { copyFile, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The full-stack examples share one store and one outbox (byte-identical,
// guarded by examples-shared-core.test.ts), so testing the Next.js copy covers
// all four. The examples sit outside the workspace, so the files are copied
// under this package, where @templatical/types resolves.
const SOURCE = fileURLToPath(
  new URL("../../../examples/nextjs/lib/templatical/server/", import.meta.url),
);
const COPY = fileURLToPath(
  new URL("../node_modules/.cache/examples-store/", import.meta.url),
);

let dataDir: string;
let store: typeof import("../../../examples/nextjs/lib/templatical/server/store");
let outbox: typeof import("../../../examples/nextjs/lib/templatical/server/outbox");

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "templatical-store-"));
  vi.stubEnv("TEMPLATICAL_DATA_DIR", dataDir);
  await mkdir(COPY, { recursive: true });
  for (const file of ["store.ts", "outbox.ts"])
    await copyFile(join(SOURCE, file), join(COPY, file));
  store = await import(/* @vite-ignore */ join(COPY, "store.ts"));
  outbox = await import(/* @vite-ignore */ join(COPY, "outbox.ts"));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  await rm(dataDir, { recursive: true, force: true });
  await rm(COPY, { recursive: true, force: true });
});

describe("example store", () => {
  it("keeps both of two concurrent patches to one template", async () => {
    const created = await store.createTemplate({
      name: "Before",
      content: { blocks: [], settings: {} } as never,
    });
    const content = {
      blocks: [{ id: "b1", type: "spacer", height: 10 }],
      settings: {},
    } as never;
    await Promise.all([
      store.updateTemplate(created.id, { name: "After" }),
      store.updateTemplate(created.id, { content }),
    ]);
    const saved = await store.getTemplate(created.id);
    expect(saved?.name).toBe("After");
    expect(saved?.content).toEqual(content);
  });

  it("doesn't bring back a saved block deleted while an update was pending", async () => {
    const block = await store.createSavedBlock({ name: "Hero", content: [] });
    const [updated, deleted] = await Promise.all([
      store.updateSavedBlock(block.id, { name: "Renamed" }),
      store.deleteSavedBlock(block.id),
    ]);
    expect(updated?.name).toBe("Renamed");
    expect(deleted).toBe(true);
    expect(await store.listSavedBlocks()).toEqual([]);
  });

  it("gives every save a later updatedAt, even within one millisecond", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const t = Date.parse("2026-12-06T12:00:00.000Z");
      vi.setSystemTime(t);
      const created = await store.createTemplate({
        name: "Clock",
        content: { blocks: [], settings: {} } as never,
      });
      const first = await store.updateTemplate(created.id, { name: "One" });
      const second = await store.updateTemplate(created.id, { name: "Two" });
      expect([created.updatedAt, first?.updatedAt, second?.updatedAt]).toEqual([
        new Date(t).toISOString(),
        new Date(t + 1).toISOString(),
        new Date(t + 2).toISOString(),
      ]);
      expect(
        (await store.listTemplates()).find(({ id }) => id === created.id),
      ).toEqual({
        id: created.id,
        name: "Two",
        updatedAt: new Date(t + 2).toISOString(),
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("example outbox", () => {
  it("keeps two messages to one address sent in the same millisecond", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-06T12:00:00.000Z"));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await outbox.deliver({
      to: "a@example.com",
      subject: "One",
      html: "<p>1</p>",
    });
    await outbox.deliver({
      to: "a@example.com",
      subject: "Two",
      html: "<p>2</p>",
    });
    log.mockRestore();
    vi.useRealTimers();
    const files = (await readdir(join(dataDir, "outbox"))).filter((f) =>
      f.endsWith(".html"),
    );
    expect(files).toHaveLength(2);
  });
});
