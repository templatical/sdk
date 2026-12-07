import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MergeTag } from "@templatical/types";
import { createApp, ref } from "vue";
import { createOnRequestMergeTag } from "../src/scenes/author/shared";
// The editor's own request path, run against the playground's chooser.
import { useMergeTag } from "../../../packages/editor/src/composables/useMergeTag";
import {
  MERGE_TAG_REQUESTING_KEY,
  ON_REQUEST_MERGE_TAG_KEY,
} from "../../../packages/editor/src/keys";

/** Just enough DOM for the chooser: elements, listeners and the body. */
class FakeElement {
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  attributes = new Map<string, string>();
  listeners = new Map<string, Array<(event: unknown) => void>>();
  style = { cssText: "" };
  textContent = "";
  type = "";

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  append(...nodes: FakeElement[]): void {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  click(): void {
    for (const listener of this.listeners.get("click") ?? []) {
      listener({ target: this });
    }
  }
  find(text: string): FakeElement | undefined {
    for (const child of this.children) {
      if (child.textContent === text) return child;
      const found = child.find(text);
      if (found) return found;
    }
    return undefined;
  }
}

let body: FakeElement;
let keyListeners: Set<unknown>;

beforeEach(() => {
  body = new FakeElement();
  keyListeners = new Set();
  vi.stubGlobal("document", {
    body,
    createElement: () => new FakeElement(),
    querySelector: (selector: string) =>
      body.children.find((child) =>
        child.attributes.has(selector.replace(/^\[|\]$/g, "")),
      ) ?? null,
  });
  vi.stubGlobal("window", {
    addEventListener: (_type: string, listener: unknown) =>
      keyListeners.add(listener),
    removeEventListener: (_type: string, listener: unknown) =>
      keyListeners.delete(listener),
  });
});

afterEach(() => vi.unstubAllGlobals());

const TAGS: MergeTag[] = [
  { label: "First name", value: "{{first_name}}" },
  { label: "Company", value: "{{company}}" },
];

it("settles a replaced chooser as cancelled once the newer one settles", async () => {
  const settled: string[] = [];
  const first = createOnRequestMergeTag(TAGS)().then((tag) => {
    settled.push("first");
    return tag;
  });
  // A second editor (or a second request) asks while the first is open.
  const second = createOnRequestMergeTag(TAGS)().then((tag) => {
    settled.push("second");
    return tag;
  });

  expect(body.children).toHaveLength(1);
  await Promise.resolve();
  expect(settled).toEqual([]);

  body.find("Company")!.click();

  await expect(second).resolves.toEqual(TAGS[1]);
  await expect(first).resolves.toBe(null);
  expect(settled).toEqual(["second", "first"]);
  expect(body.children).toHaveLength(0);
  expect(keyListeners.size).toBe(0);
});

it("keeps the editor's requesting flag set while the newer chooser is open", async () => {
  const isRequesting = ref(false);
  const app = createApp({});
  app.provide(MERGE_TAG_REQUESTING_KEY, isRequesting);
  app.provide(ON_REQUEST_MERGE_TAG_KEY, createOnRequestMergeTag(TAGS));
  const { requestMergeTag } = app.runWithContext(() => useMergeTag());

  const first = requestMergeTag();
  const second = requestMergeTag();
  // Let the replaced request's `finally` run, if it settled already.
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(isRequesting.value).toBe(true);

  body.find("First name")!.click();

  await expect(second).resolves.toEqual(TAGS[0]);
  await expect(first).resolves.toBe(null);
  expect(isRequesting.value).toBe(false);
});
