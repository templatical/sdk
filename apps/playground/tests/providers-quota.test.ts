import { beforeEach, describe, expect, it } from "vitest";
import type { TemplateContent } from "@templatical/types";
import {
  MAX_STORED_VERSIONS,
  templatesProviderFor,
} from "../src/host/providers";

/**
 * localStorage with a capacity, so a full store throws on `setItem` the way
 * browsers do once the origin's quota is used.
 */
const memory = new Map<string, string>();
let capacity = Infinity;

function used(except?: string): number {
  let total = 0;
  for (const [key, value] of memory) {
    if (key !== except) total += key.length + value.length;
  }
  return total;
}

Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (used(key) + key.length + value.length > capacity) {
        throw new Error("QuotaExceededError");
      }
      memory.set(key, value);
    },
    removeItem: (key: string) => void memory.delete(key),
  },
  configurable: true,
});

beforeEach(() => {
  memory.clear();
  capacity = Infinity;
});

function contentOf(text: string): TemplateContent {
  return {
    blocks: [{ id: "p1", type: "paragraph", content: `<p>${text}</p>` }],
    settings: { width: 600 },
  } as unknown as TemplateContent;
}

function versionsOf(name: string): Array<{ content: TemplateContent }> {
  return JSON.parse(memory.get(`templatical:versions:${name}`) ?? "[]");
}

describe("version history storage", () => {
  it("keeps at most MAX_STORED_VERSIONS snapshots, newest first", async () => {
    const provider = templatesProviderFor("unit-quota-cap");
    const created = await (
      provider.create as Exclude<typeof provider.create, false>
    )({ name: "Cap", content: contentOf("v0") });
    const save = provider.save as Exclude<typeof provider.save, false>;

    for (let i = 1; i <= MAX_STORED_VERSIONS + 5; i++) {
      await save(created.id, { content: contentOf(`v${i}`) });
    }

    const versions = versionsOf("unit-quota-cap");
    expect(versions).toHaveLength(MAX_STORED_VERSIONS);
    expect(JSON.stringify(versions[0].content)).toContain(
      `v${MAX_STORED_VERSIONS + 5}`,
    );
  });

  it("saves the template and keeps saving once history fills the quota", async () => {
    const provider = templatesProviderFor("unit-quota-full");
    const created = await (
      provider.create as Exclude<typeof provider.create, false>
    )({ name: "Full", content: contentOf("start") });
    const save = provider.save as Exclude<typeof provider.save, false>;

    // Room for the template plus a handful of snapshots, not fifty.
    capacity = used() + 2_000;

    for (let i = 1; i <= 30; i++) {
      const text = `edit ${i} ${"x".repeat(100)}`;
      const saved = await save(created.id, { content: contentOf(text) });
      expect(JSON.stringify(saved.content)).toContain(`edit ${i} `);
      const stored = JSON.parse(
        memory.get("templatical:template:unit-quota-full")!,
      );
      expect(JSON.stringify(stored.content)).toContain(`edit ${i} `);
    }

    const versions = versionsOf("unit-quota-full");
    expect(versions.length).toBeGreaterThan(0);
    expect(versions.length).toBeLessThan(30);
    expect(JSON.stringify(versions[0].content)).toContain("edit 30 ");
  });
});

describe("version history at the quota edge", () => {
  it("saves the template when not even one snapshot fits", async () => {
    const provider = templatesProviderFor("unit-quota-no-snapshot");
    const created = await (
      provider.create as Exclude<typeof provider.create, false>
    )({ name: "Tight", content: contentOf("start") });
    const save = provider.save as Exclude<typeof provider.save, false>;

    // The next template fits in place of the old one; a snapshot never does.
    capacity = used() + 50;

    const saved = await save(created.id, { content: contentOf("next") });

    expect(JSON.stringify(saved.content)).toContain("next");
    const stored = JSON.parse(
      memory.get("templatical:template:unit-quota-no-snapshot")!,
    );
    expect(JSON.stringify(stored.content)).toContain("next");
    expect(versionsOf("unit-quota-no-snapshot")).toEqual([]);
  });

  it("puts the history back when the template still doesn't fit without it", async () => {
    const provider = templatesProviderFor("unit-quota-too-big");
    const created = await (
      provider.create as Exclude<typeof provider.create, false>
    )({ name: "Big", content: contentOf("start") });
    const save = provider.save as Exclude<typeof provider.save, false>;
    await save(created.id, { content: contentOf("one") });
    await save(created.id, { content: contentOf("two") });
    const history = memory.get("templatical:versions:unit-quota-too-big");
    expect(versionsOf("unit-quota-too-big")).toHaveLength(2);

    capacity = used();

    await expect(
      save(created.id, { content: contentOf("x".repeat(10_000)) }),
    ).rejects.toThrow("QuotaExceededError");
    expect(memory.get("templatical:versions:unit-quota-too-big")).toBe(history);
    const stored = JSON.parse(
      memory.get("templatical:template:unit-quota-too-big")!,
    );
    expect(JSON.stringify(stored.content)).toContain("two");
  });
});
