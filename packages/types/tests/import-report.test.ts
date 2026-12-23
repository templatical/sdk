import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The types tests run without a type check, so the shapes are read from the
// committed API report, which `api:check` keeps equal to the built `.d.ts`.
const report = readFileSync(
  new URL("../etc/types.api.md", import.meta.url),
  "utf8",
).replace(/\r\n/g, "\n");

function declaration(name: string): string {
  const start = report.search(
    new RegExp(`^export (interface|type) ${name}\\b`, "m"),
  );
  expect(start).toBeGreaterThanOrEqual(0);
  const end = report.indexOf("\n\n", start);
  expect(end).toBeGreaterThan(start);
  return report.slice(start, end);
}

describe("import report contract", () => {
  it("names sourceType and blockType on an entry", () => {
    expect(declaration("ImportReportEntry")).toBe(
      [
        "export interface ImportReportEntry {",
        "    blockType: string | null;",
        "    note?: string;",
        "    sourceType: string;",
        "    status: ConversionStatus;",
        "}",
      ].join("\n"),
    );
    expect(declaration("ConversionStatus")).toBe(
      'export type ConversionStatus = "converted" | "approximated" | "html-fallback" | "skipped";',
    );
  });

  it("counts every status in the summary", () => {
    expect(declaration("ImportReport")).toBe(
      [
        "export interface ImportReport {",
        "    entries: ImportReportEntry[];",
        "    summary: {",
        "        total: number;",
        "        converted: number;",
        "        approximated: number;",
        "        htmlFallback: number;",
        "        skipped: number;",
        "    };",
        "    warnings: string[];",
        "}",
      ].join("\n"),
    );
  });

  it("requires customFonts on a result", () => {
    expect(declaration("ImportResult")).toBe(
      [
        "export interface ImportResult {",
        "    content: TemplateContent;",
        "    customFonts: CustomFont[];",
        "    report: ImportReport;",
        "}",
      ].join("\n"),
    );
  });

  it("is exported from the main entry and not from internal", () => {
    const index = readFileSync(
      new URL("../src/index.ts", import.meta.url),
      "utf8",
    );
    const internal = readFileSync(
      new URL("../src/internal.ts", import.meta.url),
      "utf8",
    );
    expect(index).toContain('from "./import-report"');
    expect(index).toContain("ImportResult");
    expect(internal).not.toContain("ImportReport");
    expect(internal).not.toContain("import-report");
  });
});
