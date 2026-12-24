import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { runQualityLint, schema, validateTemplate } from "../src/validate";
import {
  createButtonBlock,
  createCountdownBlock,
  createCustomBlock,
  createDefaultTemplateContent,
  createDividerBlock,
  createHtmlBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSectionBlock,
  createSlotBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTableBlock,
  createTitleBlock,
  createVideoBlock,
  createWrapperBlock,
  type Block,
  type BlockType,
} from "@templatical/types";

const padding = { top: 8, right: 8, bottom: 8, left: 8 };

const settings = {
  width: 600,
  backgroundColor: "#ffffff",
  textColor: "#111111",
  fontFamily: "Arial, sans-serif",
  linkUnderline: true,
  locale: "en",
};

function template(blocks: unknown[]) {
  return { blocks, settings };
}

/** A structurally complete title block — `level` and `textAlign` are required. */
function title(id: string, content: string, extra: object = {}) {
  return {
    id,
    type: "title",
    content,
    level: 1,
    textAlign: "left",
    styles: { padding },
    ...extra,
  };
}

describe("validateTemplate — happy path", () => {
  it("accepts fullWidth on a section wrapper and a layout wrapper", () => {
    const section = createSectionBlock({
      wrapper: {
        fullWidth: true,
        backgroundColor: "#112233",
        borderRadius: 12,
      },
    });
    const band = createWrapperBlock({
      fullWidth: true,
      borderRadius: 16,
      styles: { backgroundColor: "#112233", padding },
      children: [createSlotBlock()],
    });
    const doc = { ...createDefaultTemplateContent(), blocks: [section, band] };
    const { valid, issues } = validateTemplate(doc);
    expect(issues).toEqual([]);
    expect(valid).toBe(true);
  });

  it("accepts a minimal valid template", () => {
    const result = validateTemplate(template([title("title_1", "Hi")]));
    expect(result).toEqual({ valid: true, issues: [] });
  });

  it("accepts a section with matching column count", () => {
    const result = validateTemplate(
      template([
        {
          id: "sec_1",
          type: "section",
          columns: "2",
          styles: { padding },
          children: [
            [title("t_1", "Left")],
            [
              {
                id: "p_1",
                type: "paragraph",
                content: "Right",
                styles: { padding },
              },
            ],
          ],
        },
      ]),
    );
    expect(result.valid).toBe(true);
  });
});

describe("validateTemplate — divider width", () => {
  const divider = (width: unknown) =>
    validateTemplate(template([{ ...createDividerBlock(), width }]));

  it("accepts full, a pixel number and a percentage of the column", () => {
    expect(divider("full").valid).toBe(true);
    expect(divider(240).valid).toBe(true);
    expect(divider("50%").valid).toBe(true);
    expect(divider("37.5%").valid).toBe(true);
    expect(divider("100%").valid).toBe(true);
  });

  it("rejects a string that is not a percentage from 0 to 100", () => {
    for (const width of ["abc", "50", "150%", "-5%", "50px"]) {
      expect(divider(width).valid, width).toBe(false);
    }
  });
});

describe("validateTemplate — image fluid on mobile", () => {
  const image = (fluidOnMobile: unknown) =>
    validateTemplate(
      template([
        {
          ...createImageBlock({ src: "https://example.com/a.png" }),
          fluidOnMobile,
        },
      ]),
    );

  it("accepts true, false and an omitted field", () => {
    expect(image(true).issues.map((issue) => issue.message)).toEqual([]);
    expect(image(false).issues.map((issue) => issue.message)).toEqual([]);
    expect(
      validateTemplate(template([createImageBlock()])).issues.map(
        (issue) => issue.message,
      ),
    ).toEqual([]);
  });

  it("rejects a string", () => {
    const result = image("true");
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message).join("\n")).toContain(
      "fluidOnMobile",
    );
  });
});

describe("validateTemplate — button width", () => {
  const button = (width: unknown) =>
    validateTemplate(template([{ ...createButtonBlock(), width }]));

  it("accepts a percentage share of the column", () => {
    expect(button("40%")).toEqual({ valid: true, issues: [] });
  });

  it("rejects a percentage above 100 and a bare number string", () => {
    for (const width of ["150%", "40"]) {
      const result = button(width);
      expect(result.valid, String(width)).toBe(false);
      expect(
        result.issues.map((issue) => issue.message).join("\n"),
        String(width),
      ).toContain("width");
    }
  });
});

describe("validateTemplate — button font weight", () => {
  const button = (fontWeight: unknown) =>
    validateTemplate(template([{ ...createButtonBlock(), fontWeight }]));

  it("accepts regular, medium and bold", () => {
    expect(button("regular").issues.map((issue) => issue.message)).toEqual([]);
    expect(button("medium").issues.map((issue) => issue.message)).toEqual([]);
    expect(button("bold").issues.map((issue) => issue.message)).toEqual([]);
  });

  it("rejects a number or any other word", () => {
    for (const weight of [400, "normal", "semibold", ""]) {
      const result = button(weight);
      expect(result.valid, JSON.stringify(weight)).toBe(false);
      expect(
        result.issues.map((issue) => issue.message).join("\n"),
        JSON.stringify(weight),
      ).toContain("fontWeight");
    }
  });

  it("accepts a button that omits the weight", () => {
    expect(
      validateTemplate(template([createButtonBlock()])).issues.map(
        (issue) => issue.message,
      ),
    ).toEqual([]);
  });
});

describe("validateTemplate — unhappy path", () => {
  it("rejects a non-object root", () => {
    expect(validateTemplate(null).valid).toBe(false);
    expect(validateTemplate(null).issues.map((issue) => issue.message)).toEqual(
      ["(root) must be an object"],
    );
    expect(validateTemplate([]).issues.map((issue) => issue.message)).toEqual([
      "(root) must be an object",
    ]);
    expect(validateTemplate("nope").valid).toBe(false);
  });

  it("reports a null block at its pointer and does not invent a block id", () => {
    const result = validateTemplate({
      blocks: [null],
      settings: createDefaultTemplateContent().settings,
    });
    expect(result.valid).toBe(false);
    const issue = result.issues.find(
      (item) => item.ruleId === "schema.unknown-block-type",
    );
    expect(issue).toMatchObject({
      ruleId: "schema.unknown-block-type",
      severity: "error",
      path: "/blocks/0/type",
    });
    expect(issue).not.toHaveProperty("blockId");
    expect(issue?.message).toBe(
      "blocks[0] has unknown or missing block type undefined (expected one of: section, title, paragraph, image, button, divider, video, social, spacer, html, menu, table, countdown, custom, slot, wrapper)",
    );
  });

  it("reports a missing blocks array and a missing settings object", () => {
    const result = validateTemplate({});
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message)).toContain(
      "blocks must be an array",
    );
    expect(result.issues.map((issue) => issue.message)).toContain(
      "settings must be an object",
    );
  });

  it("reports invalid settings when present but missing a required field", () => {
    // Distinct from the absent-settings case above: `settings` here IS an
    // object, so validateTemplate takes the `settingsValidator` branch rather
    // than the `settings must be an object` shortcut.
    const result = validateTemplate({
      blocks: [],
      settings: { backgroundColor: "#ffffff", textColor: "#111111" },
    });
    expect(result.valid).toBe(false);
    expect(
      result.issues
        .map((issue) => issue.message)
        .some((e) => e.startsWith("settings") && e.includes("width")),
    ).toBe(true);
  });

  it("names the block type in a per-block error", () => {
    const result = validateTemplate(
      template([{ id: "btn_1", type: "button", styles: { padding } }]),
    );
    expect(result.valid).toBe(false);
    expect(
      result.issues
        .map((issue) => issue.message)
        .some(
          (e) =>
            e.startsWith("blocks[0] (button)") &&
            e.includes("must have required property"),
        ),
    ).toBe(true);
  });

  it("lists the known types when a block type is unknown", () => {
    const result = validateTemplate(
      template([{ id: "x", type: "carousel", styles: { padding } }]),
    );
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message)[0]).toContain(
      'blocks[0] has unknown or missing block type "carousel"',
    );
    expect(result.issues.map((issue) => issue.message)[0]).toContain("button");
  });

  it("rejects a block type inherited from Object.prototype", () => {
    const result = validateTemplate(
      template([{ id: "x", type: "toString", styles: { padding } }]),
    );
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message)[0]).toContain(
      'blocks[0] has unknown or missing block type "toString"',
    );
  });

  it("reports a missing block type as unknown rather than crashing", () => {
    const result = validateTemplate(
      template([{ id: "x", styles: { padding } }]),
    );
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message)[0]).toContain(
      "unknown or missing block type",
    );
  });

  it("rejects unknown properties", () => {
    const result = validateTemplate(template([title("t", "Hi", { bogus: 1 })]));
    expect(result.valid).toBe(false);
    // Otherwise-valid block: the only complaint must be the unknown property.
    expect(result.issues.map((issue) => issue.message)).toHaveLength(1);
    expect(result.issues.map((issue) => issue.message)[0]).toContain("(bogus)");
  });
});

describe("validateTemplate — nested blocks", () => {
  it("rejects a null section column", () => {
    const result = validateTemplate(
      template([
        {
          id: "sec_1",
          type: "section",
          columns: "1",
          styles: { padding },
          children: [null],
        },
      ]),
    );
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.message)).toContain(
      "blocks[0] (section)/children/0 must be array",
    );
  });

  it("reports errors inside a section column with a precise path", () => {
    const result = validateTemplate(
      template([
        {
          id: "sec_1",
          type: "section",
          columns: "1",
          styles: { padding },
          children: [[{ id: "btn_1", type: "button", styles: { padding } }]],
        },
      ]),
    );
    expect(result.valid).toBe(false);
    expect(
      result.issues
        .map((issue) => issue.message)
        .some((e) => e.startsWith("blocks[0].children[0][0] (button)")),
    ).toBe(true);
  });

  it("validates the section itself as well as its children", () => {
    const result = validateTemplate(
      template([
        { id: "sec_1", type: "section", styles: { padding }, children: [[]] },
      ]),
    );
    expect(result.valid).toBe(false);
    expect(
      result.issues
        .map((issue) => issue.message)
        .some((e) => e.startsWith("blocks[0] (section)")),
    ).toBe(true);
  });
});

describe("runQualityLint", () => {
  it("returns issues for a template with an accessibility problem", () => {
    const result = runQualityLint(
      template([
        {
          id: "img_1",
          type: "image",
          src: "https://example.com/a.png",
          alt: "",
          styles: { padding },
        },
      ]),
    );
    expect(result.error).toBeUndefined();
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues.every((i) => typeof i.ruleId === "string")).toBe(true);
  });

  it("returns no issues for a clean template", () => {
    const result = runQualityLint(
      template([title("title_1", "Quarterly update")]),
    );
    const blocking = result.issues.filter(
      (i) => i.severity === "error" || i.severity === "warning",
    );
    expect(blocking).toEqual([]);
  });

  it("reports a linter crash as an error instead of throwing", () => {
    const result = runQualityLint(null);
    expect(result.issues).toEqual([]);
    expect(typeof result.error).toBe("string");
  });
});

const REPO_ROOT = resolve(import.meta.dirname, "../../..");
const EXAMPLES_DIR = resolve(
  REPO_ROOT,
  "skills/templatical/reference/examples",
);
const exampleFiles = readdirSync(EXAMPLES_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

describe("validateTemplate — bundled few-shot examples", () => {
  it("bundles a diverse set of example templates for few-shot coverage", () => {
    expect(exampleFiles.length).toBeGreaterThanOrEqual(5);
  });

  // Every committed example must validate — a broken few-shot would teach the
  // model to emit invalid JSON. Enumerated from the directory (rather than
  // listed by name) so a newly added example is covered with no edit here.
  it.each(exampleFiles)("accepts %s with no structural errors", (file) => {
    const content = JSON.parse(
      readFileSync(resolve(EXAMPLES_DIR, file), "utf8"),
    );
    const { valid, issues } = validateTemplate(content);
    expect(issues).toEqual([]);
    expect(valid).toBe(true);
  });
});

// One factory call per member of the BlockType union. @templatical/types has
// no runtime list of block types to enumerate instead — BlockType is a
// type-only union (`Block["type"]`) — so the Record annotation below gives an
// editor's type checker a completeness hint, but it is not a CI-enforced one:
// this package's tsc --noEmit (like every sibling package's) `include`s only
// "src", never "tests", and vitest transpiles test files without type
// checking them. The completeness check that actually runs is the first test
// below, which compares this object's keys against schema.json's own
// discriminator consts at runtime — schema.json is generated from
// @templatical/types and tests/schema-freshness.test.ts keeps it in sync, so
// that comparison is the real derivation.
const BLOCK_FACTORIES: Record<BlockType, () => Block> = {
  section: () => createSectionBlock(),
  title: () => createTitleBlock(),
  paragraph: () => createParagraphBlock(),
  image: () => createImageBlock(),
  button: () => createButtonBlock(),
  divider: () => createDividerBlock(),
  video: () => createVideoBlock(),
  social: () => createSocialIconsBlock(),
  spacer: () => createSpacerBlock(),
  html: () => createHtmlBlock(),
  menu: () => createMenuBlock(),
  table: () => createTableBlock(),
  countdown: () => createCountdownBlock(),
  // Custom blocks are consumer runtime extensions, not prompt-generated — but
  // they remain a valid schema member, so the drift guard covers them too.
  custom: () =>
    createCustomBlock({
      type: "product-card",
      name: "Product card",
      fields: [],
      template: "<div></div>",
    }),
  // Layout-only; still schema members, so the drift guard covers them.
  slot: () => createSlotBlock(),
  wrapper: () => createWrapperBlock(),
};

/** Every block type's discriminator `const`, read from the generated schema. */
function schemaBlockTypes(): string[] {
  return Object.values(schema.definitions)
    .map((def) => def.properties?.type?.const)
    .filter((value): value is string => typeof value === "string")
    .sort();
}

describe("validateTemplate — schema ↔ types drift guard", () => {
  it("covers every block type the generated schema declares", () => {
    // Catches the case the second test below cannot: a block type added to
    // @templatical/types (and regenerated into schema.json) with no matching
    // entry added here yet. Re-run `generate-schema` first if this fails
    // after a types change and schema.json itself looks stale.
    expect(Object.keys(BLOCK_FACTORIES).sort()).toEqual(schemaBlockTypes());
  });

  it("accepts a canonical instance of every block type @templatical/types defines", () => {
    const blocks = Object.values(BLOCK_FACTORIES).map((factory) => factory());
    const doc = { ...createDefaultTemplateContent(), blocks };
    const { valid, issues } = validateTemplate(doc);
    // If this fails after a types change, re-run `generate-schema`.
    expect(issues).toEqual([]);
    expect(valid).toBe(true);
  });
});
