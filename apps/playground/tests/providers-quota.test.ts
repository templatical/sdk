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
