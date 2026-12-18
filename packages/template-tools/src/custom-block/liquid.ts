// Static analysis of a custom block's Liquid template against its field
// model. Block output uses the shared @templatical/types Liquid factory,
// so checks, CLI rendering, the editor and headless callers share one engine.
// Recipes use their separate, unescaped factory below.

import * as liquidjs from "liquidjs";
import {
  createCustomBlockLiquid,
  CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT,
  CUSTOM_BLOCK_LIQUID_RENDER_LIMIT,
} from "@templatical/types";
import type { CustomBlockIssue, CustomBlockWorkingFile } from "./types";

export function createLiquid(): liquidjs.Liquid {
  return createCustomBlockLiquid(liquidjs);
}

/** Request URLs and JSON bodies need their original, non-HTML escaping. */
export function createRecipeLiquid(): liquidjs.Liquid {
  return new liquidjs.Liquid({
    strictVariables: false,
    strictFilters: false,
    memoryLimit: CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT,
    renderLimit: CUSTOM_BLOCK_LIQUID_RENDER_LIMIT,
    // Resolve file tags against an empty map, never the disk: a recipe
    // body must not be able to carry a local file to the API host.
    templates: {},
  });
}

// `forloop` is Liquid's own loop object, never a field.
const LIQUID_GLOBALS = new Set(["forloop"]);

// Tags that load another template file. A custom block's template and a
// recipe are each one string, so nothing exists for them to load.
const FILE_TAGS = new Set(["include", "render", "layout"]);

// Static analysis follows include/render into the partial by default, which
// the engine refuses to load, so every analysis call skips partials. The
// file-tag rule reports those tags instead.
export const NO_PARTIALS = { partials: false } as const;

/** A tag's child templates, from liquidjs's static-analysis generator. */
function childTemplates(template: liquidjs.Template): liquidjs.Template[] {
  if (!template.children) return [];
  const gen = template.children(false, true);
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value ?? [];
}

/** Every template in the tree, depth-first, nested tags included. */
function allTemplates(templates: liquidjs.Template[]): liquidjs.Template[] {
  return templates.flatMap((t) => [t, ...allTemplates(childTemplates(t))]);
}

/** Every `for` tag in the tree, nested ones included. */
function forTags(templates: liquidjs.Template[]): liquidjs.ForTag[] {
  return allTemplates(templates).filter(
    (t): t is liquidjs.ForTag => t instanceof liquidjs.ForTag,
  );
}

/** Keep nested tag arguments and else branches when a loop rebinds this local. */
function templatesForLocal(
  templates: liquidjs.Template[],
  local: string,
): liquidjs.Template[] {
  return templates.map((template) => {
    if (!template.children) return template;
    const scoped = Object.create(template) as liquidjs.Template;
    scoped.children = function* () {
      return template instanceof liquidjs.ForTag && template.variable === local
        ? templatesForLocal(template.elseTemplates, local)
        : templatesForLocal(childTemplates(template), local);
    };
    return scoped;
  });
}

/** Names of the file-loading tags in the tree, each once, in source order. */
export function fileTags(templates: liquidjs.Template[]): string[] {
  const names = allTemplates(templates)
    .filter(
      (t): t is liquidjs.Tag =>
        t instanceof liquidjs.Tag && FILE_TAGS.has(t.name),
    )
    .map((t) => t.name);
  return [...new Set(names)];
}

/** How many `{{ }}` outputs in the tree reach the text without a `json` filter. */
export function outputsWithoutJson(templates: liquidjs.Template[]): number {
  return allTemplates(templates).filter(
    (t) =>
      t instanceof liquidjs.Output &&
      !t.value.filters.some((f) => f.name === "json"),
  ).length;
}

/** The message for a template or recipe that uses a file-loading tag. */
export function fileTagMessage(name: string, where: string): string {
  return `\`{% ${name} %}\` loads another template file, and ${where} has none to load. Write its content inline instead.`;
}

/**
 * The field a loop iterates, when its collection is a bare identifier.
 * `for x in a.b` iterates a property of `a`, not `a`, so it has none.
 */
function bareCollection(tag: liquidjs.ForTag): string | null {
  const c = tag.collection as {
    variable?: unknown;
    props?: Array<{ content?: unknown }>;
  };
  if (c.variable !== undefined || c.props?.length !== 1) return null;
  const name = c.props[0].content;
  return typeof name === "string" ? name : null;
}

function checkLiquidSource(
  def: CustomBlockWorkingFile,
  engine: liquidjs.Liquid,
  source: string,
  path: "/template" | "/placeholderTemplate",
): { issues: CustomBlockIssue[]; globals: Set<string> } {
  let parsed: liquidjs.Template[];
  try {
    parsed = engine.parse(source);
  } catch (err) {
    return {
      globals: new Set(),
      issues: [
        {
          ruleId: "liquid.parse",
          severity: "error",
          path,
          message: `The template does not parse: ${(err as Error).message}`,
        },
      ],
    };
  }

  const issues: CustomBlockIssue[] = fileTags(parsed).map((name) => ({
    ruleId: "liquid.file-tag",
    severity: "error",
    path,
    message: fileTagMessage(name, "a custom block"),
  }));
  const fields = new Map(def.fields.map((field) => [field.key, field]));

  const globals = new Set(
    engine
      .globalVariableSegmentsSync(source, NO_PARTIALS)
      .map((segments) => String(segments[0]))
      .filter((name) => !LIQUID_GLOBALS.has(name)),
  );
  for (const name of globals) {
    if (!fields.has(name)) {
      issues.push({
        ruleId: "liquid.undefined-variable",
        severity: "error",
        path,
        message: `The template reads \`${name}\`, which no field defines.`,
      });
    }
  }
  // Each loop's body is checked against that loop's own collection, so two
  // loops may reuse one local name over different repeatables.
  for (const loop of forTags(parsed)) {
    const local = loop.variable;
    const collection = bareCollection(loop);
    if (collection === null) continue;
    const target = fields.get(collection);
    if (!target) continue;
    if (target.type !== "repeatable") {
      issues.push({
        ruleId: "liquid.loop-not-repeatable",
        severity: "error",
        path,
        message: `\`{% for ${local} in ${collection} %}\` iterates \`${collection}\`, which is a ${target.type} field, not a repeatable.`,
      });
      continue;
    }
    for (const [head, sub] of engine.variableSegmentsSync(
      templatesForLocal(loop.templates, local),
      NO_PARTIALS,
    )) {
      if (String(head) !== local || typeof sub !== "string") continue;
      if (!target.fields.some((f) => f.key === sub)) {
        issues.push({
          ruleId: "liquid.unknown-item-key",
          severity: "error",
          path,
          message: `\`${local}.${sub}\` reads \`${sub}\`, which \`${collection}\`'s items don't define.`,
        });
      }
    }
  }
  return { issues, globals };
}

export function checkLiquid(def: CustomBlockWorkingFile): CustomBlockIssue[] {
  const engine = createLiquid();
  const sources = [
    { source: def.template, path: "/template" as const },
    ...(def.placeholderTemplate !== undefined
      ? [
          {
            source: def.placeholderTemplate,
            path: "/placeholderTemplate" as const,
          },
        ]
      : []),
  ];
  const checked = sources.map(({ source, path }) =>
    checkLiquidSource(def, engine, source, path),
  );
  const issues = checked.flatMap(({ issues }) => issues);
  if (issues.some((issue) => issue.ruleId === "liquid.parse")) return issues;

  const reads = new Set(checked.flatMap(({ globals }) => [...globals]));
  // A field read only by the data-source recipe is in use; recipe parse
  // errors are reported by checkRecipe.
  const request = def.dataSourcePreview?.request;
  for (const source of [request?.url, request?.body]) {
    if (source === undefined) continue;
    try {
      for (const [name] of engine.globalVariableSegmentsSync(
        source,
        NO_PARTIALS,
      )) {
        reads.add(String(name));
      }
    } catch {
      /* reported by checkRecipe */
    }
  }
  def.fields.forEach((field, index) => {
    if (!reads.has(field.key)) {
      issues.push({
        ruleId: "liquid.unused-field",
        severity: "warning",
        path: `/fields/${index}`,
        message: `Field \`${field.key}\` is never read by the template or the data-source recipe.`,
      });
    }
  });
  return issues;
}
