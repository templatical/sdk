import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "vue/compiler-sfc";

// With `shadowDom: false` the editor mounts in the host's light DOM, often
// inside a `<form>`. A `<button>` without a `type` is a submit button there,
// so clicking Duplicate (or any other chrome) submits the host page's form.
// A shadow mount is immune only because a shadow-tree button has no form
// owner in the light DOM; both modes ship the same templates.
// `@templatical/media-library` carries the same guard.
const SRC = join(import.meta.dirname, "..", "src");

function listVueFiles(): string[] {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".vue"))
    .map((entry) =>
      relative(SRC, join(entry.parentPath ?? SRC, entry.name))
        .split(sep)
        .join("/"),
    )
    .sort();
}

type Node = {
  type: number;
  tag?: string;
  props?: { name: string; arg?: { content?: string } }[];
  children?: Node[];
  loc: { start: { line: number } };
};

function untypedButtonLines(source: string): number[] {
  const { descriptor } = parse(source);
  const lines: number[] = [];
  const visit = (node: Node) => {
    if (node.type === 1 && node.tag === "button") {
      const typed = (node.props ?? []).some(
        (prop) =>
          prop.name === "type" ||
          (prop.name === "bind" && prop.arg?.content === "type"),
      );
      if (!typed) lines.push(node.loc.start.line);
    }
    for (const child of node.children ?? []) visit(child);
  };
  if (descriptor.template) visit(descriptor.template.ast as Node);
  return lines;
}

const FILES = listVueFiles();

describe("every editor button declares its type", () => {
  it("source tree was discovered (sanity check)", () => {
    expect(FILES.length).toBeGreaterThan(50);
  });

  it("flags a button without a type, including one with `>` in an attribute", () => {
    expect(
      untypedButtonLines(
        `<template>\n<button :disabled="a > b">x</button>\n<button type="button">y</button>\n<button :type="t">z</button>\n</template>`,
      ),
    ).toEqual([2]);
  });

  it.each(FILES)("%s", (relPath) => {
    expect(
      untypedButtonLines(readFileSync(join(SRC, relPath), "utf8")),
    ).toEqual([]);
  });
});
