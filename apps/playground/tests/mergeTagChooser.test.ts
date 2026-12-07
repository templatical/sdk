import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MergeTag } from "@templatical/types";
import { createOnRequestMergeTag } from "../src/scenes/author/shared";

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

it("settles the open chooser as cancelled when a second request replaces it", async () => {
  const first = createOnRequestMergeTag(TAGS)();
  // A second editor (or a second request) asks while the first is open.
  const second = createOnRequestMergeTag(TAGS)();

  expect(body.children).toHaveLength(1);
  await expect(first).resolves.toBe(null);

  body.find("Company")!.click();

  await expect(second).resolves.toEqual(TAGS[1]);
  expect(body.children).toHaveLength(0);
  expect(keyListeners.size).toBe(0);
});
