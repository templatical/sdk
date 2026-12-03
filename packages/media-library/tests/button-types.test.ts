import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "vue/compiler-sfc";

// The library mounts into consumer markup and its modals teleport next to it,
// so any of its buttons can sit inside a host `<form>`. A `<button>` without a
// `type` is a submit button there.
const SRC = join(import.meta.dirname, "../src");

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? vueFiles(join(dir, entry.name))
      : entry.name.endsWith(".vue")
        ? [join(dir, entry.name)]
        : [],
  );
}

describe("every button declares its type", () => {
  it.each(vueFiles(SRC).map((file) => [file.slice(SRC.length + 1), file]))(
    "%s",
    (_name, file) => {
      const { descriptor } = parse(readFileSync(file, "utf8"));
      const untyped: number[] = [];
      type Node = {
        type: number;
        tag?: string;
        props?: { name: string; arg?: { content?: string } }[];
        children?: Node[];
        loc: { start: { line: number } };
      };
      const visit = (node: Node) => {
        if (node.type === 1 && node.tag === "button") {
          const typed = (node.props ?? []).some(
            (prop) =>
              prop.name === "type" ||
              (prop.name === "bind" && prop.arg?.content === "type"),
          );
          if (!typed) untyped.push(node.loc.start.line);
        }
        for (const child of node.children ?? []) visit(child);
      };
      if (descriptor.template) visit(descriptor.template.ast as Node);
      expect(untyped).toEqual([]);
    },
  );
});
