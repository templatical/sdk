import { describe, expect, it } from "vitest";
import type { Block, Operation, TemplateContent } from "../src";
import {
  applyOperations,
  invertOperations,
  migrateTemplate,
  OperationError,
} from "../src";

const leaf = (id: string, extra: Record<string, unknown> = {}): Block =>
  ({
    id,
    type: "paragraph",
    content: `<p>${id}</p>`,
    ...extra,
  }) as unknown as Block;
const section = (id: string, columns: string, children: Block[][]): Block =>
  ({ id, type: "section", columns, children }) as unknown as Block;
const content = (
  blocks: Block[],
  settings: Record<string, unknown> = { width: 600 },
): TemplateContent =>
  ({ schemaVersion: 1, blocks, settings }) as unknown as TemplateContent;

function refusal(run: () => unknown): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof OperationError ? error.code : String(error);
  }
}

describe("invertOperations", () => {
  const oldTable = {
    schemaVersion: 0,
    blocks: [
      {
        id: "table-1",
        type: "table",
        rows: [{ id: "row-1", cells: [{ id: "cell-1", content: "A < B" }] }],
      },
    ],
    settings: {},
  } as TemplateContent;
  const migratedTable = {
    schemaVersion: 1,
    blocks: [
      {
        id: "table-1",
        type: "table",
        rows: [{ id: "row-1", cells: [{ id: "cell-1", content: "A &lt; B" }] }],
      },
    ],
    settings: {},
  } as TemplateContent;

  it("undoes a deletion from a version 0 table in the migrated shape", () => {
    const ops: Operation[] = [{ op: "deleteBlock", blockId: "table-1" }];
    const inverse = invertOperations(oldTable, ops);
    expect(inverse).toEqual([
      {
        op: "addBlock",
        block: migratedTable.blocks[0],
        parent: null,
        after: null,
      },
    ]);
    const restored = applyOperations(applyOperations(oldTable, ops), inverse);
    expect(restored).toEqual(migratedTable);
    expect(migrateTemplate(restored).content).toEqual(migratedTable);
    expect(migrateTemplate(migrateTemplate(restored).content).content).toEqual(
      migratedTable,
    );
  });

  it("undoes a versionless setContent from a version 0 table in the migrated shape", () => {
    const ops: Operation[] = [
      { op: "setContent", content: { blocks: [], settings: {} } },
    ];
    const inverse = invertOperations(oldTable, ops);
    expect(inverse).toEqual([
      {
        op: "setContent",
        content: {
          blocks: migratedTable.blocks,
          settings: {},
        },
      },
    ]);
    const restored = applyOperations(applyOperations(oldTable, ops), inverse);
    expect(restored).toEqual(migratedTable);
    expect(migrateTemplate(restored).content).toEqual(migratedTable);
    expect(migrateTemplate(migrateTemplate(restored).content).content).toEqual(
      migratedTable,
    );
  });

  it.each([
    { name: "version 0", schemaVersion: 0, localeOverride: false },
    { name: "no version", schemaVersion: undefined, localeOverride: false },
    {
      name: "version 0 with locale override",
      schemaVersion: 0,
      localeOverride: true,
    },
    {
      name: "no version with locale override",
      schemaVersion: undefined,
      localeOverride: true,
    },
  ])(
    "undoes an explicit snapshot from $name with a current stamp",
    ({ schemaVersion, localeOverride }) => {
      const oldBlock = {
        ...oldTable.blocks[0],
        ...(localeOverride
          ? {
              l10n: {
                de: {
                  set: { "rows.row-1.cells.cell-1.content": "D < E" },
                },
              },
            }
          : {}),
      } as Block;
      const before = {
        ...(schemaVersion === undefined ? {} : { schemaVersion }),
        blocks: [oldBlock],
        settings: {},
      } as TemplateContent;
      const migratedBlock = {
        ...migratedTable.blocks[0],
        ...(localeOverride
          ? {
              l10n: {
                de: {
                  set: { "rows.row-1.cells.cell-1.content": "D &lt; E" },
                },
              },
            }
          : {}),
      } as Block;
      const expected = {
        schemaVersion: 1,
        blocks: [migratedBlock],
        settings: {},
      } as TemplateContent;
      const ops: Operation[] = [
        {
          op: "setContent",
          content: { schemaVersion: 1, blocks: [], settings: {} },
        },
      ];
      const inverse = invertOperations(before, ops);
      expect(inverse).toEqual([
        {
          op: "setContent",
          content: expected,
        },
      ]);
      const restored = applyOperations(applyOperations(before, ops), inverse);
      expect(restored).toEqual(expected);
      expect(migrateTemplate(restored).content).toEqual(expected);
      expect(
        migrateTemplate(migrateTemplate(restored).content).content,
      ).toEqual(expected);
    },
  );

  const wrapper = (id: string, children: Block[]): Block =>
    ({ id, type: "wrapper", children }) as unknown as Block;

  it("restores a deleted wrapper child after its original sibling", () => {
    const before = content([wrapper("A", [leaf("X"), leaf("Y")])]);
    const ops: Operation[] = [{ op: "deleteBlock", blockId: "Y" }];
    expect(invertOperations(before, ops)).toEqual([
      {
        op: "addBlock",
        block: leaf("Y"),
        parent: { wrapperId: "A" },
        after: "X",
      },
    ]);
    expect(
      applyOperations(
        applyOperations(before, ops),
        invertOperations(before, ops),
      ),
    ).toEqual(before);
  });

  it("restores a moved child to its wrapper and guards its destination", () => {
    const before = content([wrapper("A", [leaf("X")]), wrapper("B", [])]);
    const ops: Operation[] = [
      {
        op: "moveBlock",
        blockId: "X",
        parent: { wrapperId: "B" },
        after: null,
      },
    ];
    expect(invertOperations(before, ops)).toEqual([
      {
        op: "moveBlock",
        blockId: "X",
        parent: { wrapperId: "A" },
        after: null,
        expect: { parent: { wrapperId: "B" }, after: null },
      },
    ]);
  });

  it("finds nested section children for inverse updates", () => {
    const before = content([wrapper("A", [section("S", "1", [[leaf("X")]])])]);
    const ops: Operation[] = [
      { op: "updateBlock", blockId: "X", set: { content: "new" } },
    ];
    expect(invertOperations(before, ops)).toEqual([
      {
        op: "updateBlock",
        blockId: "X",
        set: { content: "<p>X</p>" },
        expect: { content: "new" },
        expectNoPrune: true,
      },
    ]);
  });

  it("refuses undo of a wrapper child move while another session holds it", () => {
    const before = content([wrapper("A", [leaf("X")]), wrapper("B", [])]);
    const ops: Operation[] = [
      {
        op: "moveBlock",
        blockId: "X",
        parent: { wrapperId: "B" },
        after: null,
      },
    ];
    const after = applyOperations(before, ops);
    expect(
      refusal(() =>
        applyOperations(after, invertOperations(before, ops), {
          locks: [{ blockId: "X", sessionId: "other" }],
          session: "self",
        }),
      ),
    ).toBe("block_locked");
  });

  const base = content([
    leaf("a"),
    section("s", "2", [[leaf("b")], []]),
    leaf("c"),
  ]);

  it("inverts addBlock into a deleteBlock that expects the added block", () => {
    const ops: Operation[] = [
      { op: "addBlock", block: leaf("n"), parent: null, after: "a" },
    ];

    expect(invertOperations(base, ops)).toEqual([
      { op: "deleteBlock", blockId: "n", expect: { block: leaf("n") } },
    ]);
  });

  it("inverts deleteBlock into addBlock at the original parent and sibling", () => {
    const ops: Operation[] = [{ op: "deleteBlock", blockId: "b" }];

    expect(invertOperations(base, ops)).toEqual([
      {
        op: "addBlock",
        block: leaf("b"),
        parent: { sectionId: "s", column: 0 },
        after: null,
      },
    ]);
  });

  it("inverts moveBlock into a move back that expects the moved position", () => {
    const ops: Operation[] = [
      {
        op: "moveBlock",
        blockId: "c",
        parent: { sectionId: "s", column: 1 },
        after: null,
      },
    ];

    expect(invertOperations(base, ops)).toEqual([
      {
        op: "moveBlock",
        blockId: "c",
        parent: null,
        after: "s",
        expect: { parent: { sectionId: "s", column: 1 }, after: null },
      },
    ]);
  });

  it("inverts updateBlock by restoring old values and unsetting new keys, expecting the new values", () => {
    const before = content([leaf("a", { color: "#000" })]);
    const ops: Operation[] = [
      {
        op: "updateBlock",
        blockId: "a",
        set: { content: "<p>x</p>", align: "left" },
        unset: ["color"],
      },
    ];

    expect(invertOperations(before, ops)).toEqual([
      {
        op: "updateBlock",
        blockId: "a",
        set: { content: "<p>a</p>", color: "#000" },
        unset: ["align"],
        expect: { content: "<p>x</p>", align: "left", color: null },
        expectNoPrune: true,
      },
    ]);
  });

  it("ignores undefined set values when guarding an inverse", () => {
    const before = content([leaf("a", { styles: { color: "red" } })]);
    const ops: Operation[] = [
      {
        op: "updateBlock",
        blockId: "a",
        set: { content: "New", styles: undefined },
      },
    ];
    const inverse = invertOperations(before, ops);
    expect(inverse).toEqual([
      {
        op: "updateBlock",
        blockId: "a",
        set: { content: "<p>a</p>" },
        expect: { content: "New" },
        expectNoPrune: true,
      },
    ]);
    expect(applyOperations(applyOperations(before, ops), inverse)).toEqual(
      before,
    );
  });

  it("inverts updateSettings the same way", () => {
    const before = content([], { width: 600 });
    const ops: Operation[] = [
      { op: "updateSettings", set: { width: 640, linkColor: "#00f" } },
    ];

    expect(invertOperations(before, ops)).toEqual([
      {
        op: "updateSettings",
        set: { width: 600 },
        unset: ["linkColor"],
        expect: { width: 640, linkColor: "#00f" },
        expectNoPrune: true,
      },
    ]);
  });

  it("inverts setContent into setContent with the previous content", () => {
    const ops: Operation[] = [{ op: "setContent", content: content([]) }];

    expect(invertOperations(base, ops)).toEqual([
      { op: "setContent", content: JSON.parse(JSON.stringify(base)) },
    ]);
  });

  it("returns the inverses in reverse order, each against the content before its operation", () => {
    const ops: Operation[] = [
      { op: "addBlock", block: leaf("n"), parent: null, after: null },
      { op: "moveBlock", blockId: "n", parent: null, after: "c" },
    ];

    const inverse = invertOperations(base, ops);

    expect(inverse.map((op) => op.op)).toEqual(["moveBlock", "deleteBlock"]);
    expect(applyOperations(applyOperations(base, ops), inverse)).toEqual(base);
  });

  it("is refused once someone else has changed what the inverse expects", () => {
    const ops: Operation[] = [
      { op: "updateBlock", blockId: "a", set: { content: "<p>mine</p>" } },
    ];
    const mine = applyOperations(base, ops);
    const theirs = applyOperations(mine, [
      { op: "updateBlock", blockId: "a", set: { content: "<p>theirs</p>" } },
    ]);

    expect(
      refusal(() => applyOperations(theirs, invertOperations(base, ops))),
    ).toBe("precondition_failed");
  });

  describe("an added item translated by someone else", () => {
    const shop = { id: "shop", text: "Shop", url: "/shop" };
    const blog = { id: "blog", text: "Blog", url: "/blog" };
    const before = content(
      [{ id: "menu", type: "menu", items: [shop] } as Block],
      { width: 600, locale: "en", locales: ["de"] },
    );
    const ops: Operation[] = [
      { op: "updateBlock", blockId: "menu", set: { items: [shop, blog] } },
    ];
    const translate = (path: string, value: string): Operation => ({
      op: "updateBlockLocale",
      blockId: "menu",
      locale: "de",
      text: { [path]: { value, sourceHash: "12345678" } },
    });

    it("refuses the undo instead of pruning their translation", () => {
      const theirs = applyOperations(applyOperations(before, ops), [
        translate("items.blog.text", "Blog DE"),
      ]);

      expect(
        refusal(() => applyOperations(theirs, invertOperations(before, ops))),
      ).toBe("precondition_failed");
    });

    it("refuses the undo instead of pruning their language override", () => {
      const theirs = applyOperations(applyOperations(before, ops), [
        {
          op: "updateBlockLocale",
          blockId: "menu",
          locale: "de",
          set: { "items.blog.url": "/de/blog" },
        },
      ]);

      expect(
        refusal(() => applyOperations(theirs, invertOperations(before, ops))),
      ).toBe("precondition_failed");
    });

    it("still undoes when they translated only items the undo keeps", () => {
      const theirs = applyOperations(applyOperations(before, ops), [
        translate("items.shop.text", "Laden"),
      ]);

      expect(
        applyOperations(theirs, invertOperations(before, ops)).blocks[0],
      ).toEqual({
        id: "menu",
        type: "menu",
        items: [shop],
        l10n: {
          de: {
            text: {
              "items.shop.text": { value: "Laden", sourceHash: "12345678" },
            },
          },
        },
      });
    });
  });

  it("restores a deleted block exactly, so a dotted element id refuses the undo", () => {
    const before = content([
      {
        id: "menu",
        type: "menu",
        items: [{ id: "main.link", text: "Main", url: "/" }],
      } as unknown as Block,
    ]);
    const ops: Operation[] = [{ op: "deleteBlock", blockId: "menu" }];

    expect(invertOperations(before, ops)).toEqual([
      { op: "addBlock", block: before.blocks[0], parent: null, after: null },
    ]);
    expect(
      refusal(() =>
        applyOperations(
          applyOperations(before, ops),
          invertOperations(before, ops),
        ),
      ),
    ).toBe("invalid_operation");
  });

  it("ignores an inert set key in an inverse while keeping a translation", () => {
    const alpha = { id: "alpha", text: "Alpha", url: "/alpha" };
    const before = content(
      [{ id: "menu", type: "menu", items: [alpha] } as Block],
      { width: 600, locale: "en", locales: ["fr"] },
    );
    const ops: Operation[] = [
      {
        op: "updateBlock",
        blockId: "menu",
        set: { linkColor: "#ffffff", items: undefined },
      },
    ];
    const translated = applyOperations(applyOperations(before, ops), [
      {
        op: "updateBlockLocale",
        blockId: "menu",
        locale: "fr",
        text: {
          "items.alpha.text": { value: "Alphà", sourceHash: "12345678" },
        },
      },
    ]);
    const undone = applyOperations(translated, invertOperations(before, ops));
    expect(undone.blocks[0]).toEqual({
      id: "menu",
      type: "menu",
      items: [alpha],
      l10n: {
        fr: {
          text: {
            "items.alpha.text": { value: "Alphà", sourceHash: "12345678" },
          },
        },
      },
    });
  });

  it("is refused when the sibling a deletion's inverse anchors to is gone", () => {
    const ops: Operation[] = [{ op: "deleteBlock", blockId: "c" }];
    const later = applyOperations(applyOperations(base, ops), [
      { op: "deleteBlock", blockId: "s" },
    ]);

    expect(
      refusal(() => applyOperations(later, invertOperations(base, ops))),
    ).toBe("anchor_missing");
  });

  it("throws the engine's error, with the operation's index, for operations that don't apply", () => {
    const missing = (() => {
      try {
        invertOperations(base, [
          { op: "updateBlock", blockId: "a", set: { content: "x" } },
          { op: "deleteBlock", blockId: "zz" },
        ]);
      } catch (error) {
        return error;
      }
    })() as OperationError;
    const anchor = (() => {
      try {
        invertOperations(base, [
          { op: "updateBlock", blockId: "a", set: { content: "x" } },
          { op: "addBlock", block: leaf("n"), parent: null, after: "zz" },
        ]);
      } catch (error) {
        return error;
      }
    })() as OperationError;

    expect(missing).toBeInstanceOf(OperationError);
    expect([missing.code, missing.opIndex]).toEqual(["block_missing", 1]);
    expect(anchor).toBeInstanceOf(OperationError);
    expect([anchor.code, anchor.opIndex]).toEqual(["anchor_missing", 1]);
  });
});

describe("locale operation inverses", () => {
  const translated = { value: "Hallo", sourceHash: "67eb44ba" };
  const base = content(
    [
      { id: "t1", type: "title", content: "Hi" } as Block,
      section("s1", "1", [
        [
          {
            id: "m1",
            type: "menu",
            items: [
              { id: "i1", text: "Shop", url: "https://example.com/shop" },
            ],
          } as Block,
        ],
      ]),
    ],
    {
      width: 600,
      backgroundColor: "#ffffff",
      locale: "en",
      preheaderText: "Hello there",
      direction: "ltr",
      locales: ["de", "fr"],
    },
  );
  const withLayers = (): TemplateContent => {
    const before = structuredClone(base);
    before.blocks[0].l10n = {
      de: {
        text: { content: translated },
        set: { color: "red" },
        hidden: true,
      },
    };
    const nested = (before.blocks[1] as { children: Block[][] }).children[0][0];
    nested.l10n = {
      de: {
        text: { "items.i1.text": { value: "Laden", sourceHash: "28742cc9" } },
      },
    };
    before.settings.l10n = {
      de: {
        text: { preheaderText: { value: "Hallo", sourceHash: "e5f57c59" } },
        set: { direction: "rtl" },
      },
    };
    return before;
  };

  it("undoes addLocale only while the new language has no layers", () => {
    const before = structuredClone(base);
    before.settings.locales = ["de"];
    const ops: Operation[] = [{ op: "addLocale", locale: "fr" }];
    const inverse = invertOperations(before, ops);
    expect(inverse).toEqual([
      { op: "removeLocale", locale: "fr", expect: { blocks: {} } },
    ]);
    const after = applyOperations(before, ops);
    expect(applyOperations(after, inverse)).toEqual(before);
    const changed = applyOperations(after, [
      {
        op: "updateBlockLocale",
        blockId: "t1",
        locale: "fr",
        text: { content: translated },
      },
    ]);
    expect(refusal(() => applyOperations(changed, inverse))).toBe(
      "precondition_failed",
    );
    const settingsChanged = applyOperations(after, [
      { op: "updateSettingsLocale", locale: "fr", set: { width: 640 } },
    ]);
    expect(refusal(() => applyOperations(settingsChanged, inverse))).toBe(
      "precondition_failed",
    );
  });

  it("undoes removeLocale with layers in order and guards restored paths", () => {
    const before = withLayers();
    const ops: Operation[] = [{ op: "removeLocale", locale: "de" }];
    const inverse = invertOperations(before, ops);
    expect(inverse.map((op) => op.op)).toEqual([
      "addLocale",
      "updateBlockLocale",
      "updateBlockLocale",
      "updateSettingsLocale",
    ]);
    expect(inverse[0]).toEqual({ op: "addLocale", locale: "de", position: 0 });
    const after = applyOperations(before, ops);
    expect(applyOperations(after, inverse)).toEqual(before);
    const changed = applyOperations(after, [
      inverse[0],
      { op: "updateBlockLocale", blockId: "t1", locale: "de", hidden: true },
    ]);
    expect(refusal(() => applyOperations(changed, inverse.slice(1)))).toBe(
      "precondition_failed",
    );
    const settingsChanged = applyOperations(after, [
      inverse[0],
      { op: "updateSettingsLocale", locale: "de", set: { direction: "ltr" } },
    ]);
    expect(
      refusal(() => applyOperations(settingsChanged, inverse.slice(1))),
    ).toBe("precondition_failed");
  });

  it("undoes mixed block text, set, unset and hidden with guards on both kinds", () => {
    const before = withLayers();
    const ops: Operation[] = [
      {
        op: "updateBlockLocale",
        blockId: "t1",
        locale: "de",
        text: { content: { value: "Neu", sourceHash: "67eb44ba" } },
        set: { align: "right" },
        unset: ["color"],
        hidden: false,
      },
    ];
    const inverse = invertOperations(before, ops);
    expect(inverse).toEqual([
      {
        op: "updateBlockLocale",
        blockId: "t1",
        locale: "de",
        unset: ["content", "align", "color"],
        text: { content: translated },
        set: { color: "red" },
        hidden: true,
        expect: {
          text: {
            content: { value: "Neu", sourceHash: "67eb44ba" },
            align: null,
            color: null,
          },
          set: { content: null, align: "right", color: null },
          hidden: false,
        },
      },
    ]);
    const after = applyOperations(before, ops);
    expect(applyOperations(after, inverse)).toEqual(before);
    for (const edit of [
      { set: { content: "Later" } },
      { hidden: true },
      { set: { color: "blue" } },
    ]) {
      const changed = applyOperations(after, [
        { op: "updateBlockLocale", blockId: "t1", locale: "de", ...edit },
      ]);
      expect(refusal(() => applyOperations(changed, inverse))).toBe(
        "precondition_failed",
      );
    }
  });

  it("undoes settings text, set and unset and refuses later settings changes", () => {
    const before = withLayers();
    const ops: Operation[] = [
      {
        op: "updateSettingsLocale",
        locale: "de",
        text: { preheaderText: { value: "Neu", sourceHash: "e5f57c59" } },
        unset: ["direction"],
        set: { width: 640 },
      },
    ];
    const inverse = invertOperations(before, ops);
    const after = applyOperations(before, ops);
    expect(applyOperations(after, inverse)).toEqual(before);
    const changed = applyOperations(after, [
      { op: "updateSettingsLocale", locale: "de", set: { direction: "ltr" } },
    ]);
    expect(refusal(() => applyOperations(changed, inverse))).toBe(
      "precondition_failed",
    );
  });

  it("undoes addLocale followed by a text edit in reverse batch order", () => {
    const before = structuredClone(base);
    before.settings.locales = ["de"];
    const ops: Operation[] = [
      { op: "addLocale", locale: "fr" },
      {
        op: "updateBlockLocale",
        blockId: "t1",
        locale: "fr",
        text: { content: translated },
      },
    ];
    const inverse = invertOperations(before, ops);
    expect(inverse.map((op) => op.op)).toEqual([
      "updateBlockLocale",
      "removeLocale",
    ]);
    const after = applyOperations(before, ops);
    expect(applyOperations(after, inverse)).toEqual(before);
    const changed = applyOperations(after, [
      { op: "updateBlockLocale", blockId: "t1", locale: "fr", hidden: true },
    ]);
    expect(refusal(() => applyOperations(changed, inverse))).toBe(
      "precondition_failed",
    );
  });
});
