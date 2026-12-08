import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { resolveLocale } from "@templatical/types";
import { languages } from "../src/scenes/author/languages";

it("gives the Languages scene a German layout footer", () => {
  const config = languages.config!({ search: new URLSearchParams() } as any);
  expect(config.layout).toBeDefined();
  expect(JSON.stringify(resolveLocale(config.layout!, "de"))).toContain(
    "Abmelden",
  );
});

it("passes the active language to both Export dialog render methods", () => {
  const source = readFileSync(
    new URL("../src/host/ExportModal.vue", import.meta.url),
    "utf8",
  );
  // The MJML render and HTML compile live in exportOutput.ts.
  const compile = readFileSync(
    new URL("../src/host/exportOutput.ts", import.meta.url),
    "utf8",
  );
  expect(source).toContain("createExportOutput(() => props.editor,");
  expect(compile).toMatch(
    /toHtml\(\{\s*locale: editor\.getLocale\(\),?\s*\}\)/,
  );
  expect(compile).toMatch(
    /toMjml\(\{\s*locale: editor\.getLocale\(\),?\s*\}\)/,
  );
});
