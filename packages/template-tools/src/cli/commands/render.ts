import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { renderToMjml } from "@templatical/renderer";
import type { TemplateContent } from "@templatical/types";
import { flagValue, type ParsedArgs } from "../args";
import { emitResult, note } from "../output";
import {
  currentTemplate,
  EXIT,
  InvalidTemplateError,
  readTemplateFile,
  resolveFrom,
  UsageError,
} from "../io";
import { requireMjml } from "../mjml";
import { validateTemplate } from "../../index";
import { readAtCurrentVersion } from "../../current-version";
import { customBlockRenderOptions, readDefinitions } from "../definitions";

const FORMATS = new Set(["mjml", "html"]);

export async function runRender(args: ParsedArgs): Promise<number> {
  const file = args.positional[0];
  if (!file) throw new UsageError("render needs a template file.");
  const locale = flagValue(args, "locale");
  if (args.flags.locale !== undefined && !locale?.trim()) {
    throw new UsageError("--locale needs a language tag.");
  }

  const format = flagValue(args, "format") ?? "mjml";
  if (!FORMATS.has(format)) {
    throw new UsageError(`Unknown --format "${format}". Use mjml or html.`);
  }

  const cwd = flagValue(args, "cwd") ?? process.cwd();
  const definitions = readDefinitions(args, cwd);
  const { data } = readAtCurrentVersion(readTemplateFile(file, cwd));

  // A structurally invalid template must fail with the error list (exit 1),
  // not surface as a renderer-internals crash (exit 2) — edit.ts validates
  // for the same reason before it writes.
  const structural = validateTemplate(data, { definitions });
  if (!structural.valid) {
    const messages = structural.issues.map((item) => item.message);
    throw new InvalidTemplateError(
      `${file} is not structurally valid (${messages.length} error(s)).`,
      messages,
    );
  }

  const content = currentTemplate(data, file) as TemplateContent;
  const mjml = await renderToMjml(content, {
    locale,
    ...customBlockRenderOptions(definitions),
  });

  let output = mjml;
  if (format === "html") {
    const compile = await requireMjml(cwd, "Rendering HTML");
    output = (await compile(mjml, { validationLevel: "soft" })).html;
  }

  const out = flagValue(args, "out", "o");
  if (out) {
    const path = resolveFrom(out, cwd);
    // render writes raw text, not JSON, so it can't reuse writeTemplateFile —
    // create the parent directory directly instead.
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, output, "utf8");
    note(`Wrote ${path}`);
    emitResult({ format, file: path }, () => undefined);
    return EXIT.ok;
  }

  emitResult({ format, output }, () => output);
  return EXIT.ok;
}
