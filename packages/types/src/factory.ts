import type {
  Block,
  BlockStyles,
  BlockType,
  ButtonBlock,
  CountdownBlock,
  CustomBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  ParagraphBlock,
  SectionBlock,
  SlotBlock,
  SocialIconsBlock,
  SpacerBlock,
  SpacingValue,
  TableBlock,
  TableCellData,
  TableRowData,
  TitleBlock,
  VideoBlock,
  WrapperBlock,
} from "./blocks";
import { safeClone } from "./clone";
import type { CustomBlockDefinition, CustomBlockField } from "./custom-blocks";
import type { BlockDefaults } from "./defaults";
import { getColumnCount } from "./operations";
import {
  BUTTON_BLOCK_DEFAULTS,
  COUNTDOWN_BLOCK_DEFAULTS,
  deepMergeDefaults,
  DIVIDER_BLOCK_DEFAULTS,
  HTML_BLOCK_DEFAULTS,
  IMAGE_BLOCK_DEFAULTS,
  MENU_BLOCK_DEFAULTS,
  PARAGRAPH_BLOCK_DEFAULTS,
  SECTION_BLOCK_DEFAULTS,
  SOCIAL_ICONS_BLOCK_DEFAULTS,
  SPACER_BLOCK_DEFAULTS,
  TABLE_BLOCK_DEFAULTS,
  TITLE_BLOCK_DEFAULTS,
  VIDEO_BLOCK_DEFAULTS,
} from "./defaults";

/**
 * `base` is copied because it carries the `*_BLOCK_DEFAULTS` constants' own
 * nested objects (e.g. `buttonPadding`): every block made from it would share
 * them, and mutating one block's would change the defaults and every other
 * block. `partial` is the caller's and is merged as given — whatever it passes
 * directly lands in the block by reference.
 */
function applyDefaults<T extends object>(
  base: T,
  partial: Partial<T> | undefined,
): T {
  const ownBase = safeClone(base);
  if (!partial || Object.keys(partial).length === 0) return ownBase;
  return deepMergeDefaults(ownBase, partial);
}

/**
 * A defaults entry copied for one block. Defaults seed every block of their
 * type, so a nested value merged in as-is would be shared by all of them.
 */
function copyDefaults<T>(defaults: T | undefined): T | undefined {
  return defaults === undefined ? undefined : safeClone(defaults);
}

/**
 * Section defaults can carry whole blocks in `children`. The copy above keeps
 * their ids, and operations find a block by id across the template, so each
 * insert gets new ids for those descendants. The caller's defaults are left
 * as given.
 */
function remintCopiedSectionChildren(
  partial: Partial<SectionBlock> | undefined,
): Partial<SectionBlock> | undefined {
  if (!partial?.children) return partial;
  return {
    ...partial,
    children: partial.children.map((column) =>
      column.map((child) => cloneBlock(child)),
    ),
  };
}

export function generateId(): string {
  return crypto.randomUUID();
}

function createDefaultSpacing(value = 0): SpacingValue {
  return { top: value, right: value, bottom: value, left: value };
}

function createDefaultStyles(padding = 10): BlockStyles {
  return {
    padding: createDefaultSpacing(padding),
  };
}

export function createTitleBlock(
  partial: Partial<TitleBlock> = {},
): TitleBlock {
  const base: TitleBlock = {
    id: generateId(),
    type: "title",
    ...TITLE_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as TitleBlock;
  return applyDefaults(base, partial);
}

export function createParagraphBlock(
  partial: Partial<ParagraphBlock> = {},
): ParagraphBlock {
  const base: ParagraphBlock = {
    id: generateId(),
    type: "paragraph",
    ...PARAGRAPH_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as ParagraphBlock;
  return applyDefaults(base, partial);
}

export function createImageBlock(
  partial: Partial<ImageBlock> = {},
): ImageBlock {
  const base: ImageBlock = {
    id: generateId(),
    type: "image",
    ...IMAGE_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as ImageBlock;
  return applyDefaults(base, partial);
}

export function createButtonBlock(
  partial: Partial<ButtonBlock> = {},
): ButtonBlock {
  const base: ButtonBlock = {
    id: generateId(),
    type: "button",
    ...BUTTON_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as ButtonBlock;
  return applyDefaults(base, partial);
}

export function createDividerBlock(
  partial: Partial<DividerBlock> = {},
): DividerBlock {
  const base: DividerBlock = {
    id: generateId(),
    type: "divider",
    ...DIVIDER_BLOCK_DEFAULTS,
    styles: createDefaultStyles(20),
  } as DividerBlock;
  return applyDefaults(base, partial);
}

/** One empty column array per `getColumnCount(layout)`. */
function columnSlots(layout: unknown): Block[][] {
  return Array.from({ length: getColumnCount(layout) }, () => []);
}

export function createSectionBlock(
  partial: Partial<SectionBlock> = {},
): SectionBlock {
  // `children` the caller passes is kept by reference, even when it is
  // shorter than `columns`. Omitted children follow the layout.
  const base: SectionBlock = {
    id: generateId(),
    type: "section",
    ...SECTION_BLOCK_DEFAULTS,
    children:
      partial.children === undefined
        ? columnSlots(partial.columns ?? SECTION_BLOCK_DEFAULTS.columns ?? "1")
        : [[]],
    styles: createDefaultStyles(20),
  } as SectionBlock;
  return applyDefaults(base, partial);
}

export function createVideoBlock(
  partial: Partial<VideoBlock> = {},
): VideoBlock {
  const base: VideoBlock = {
    id: generateId(),
    type: "video",
    ...VIDEO_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as VideoBlock;
  return applyDefaults(base, partial);
}

export function createSocialIconsBlock(
  partial: Partial<SocialIconsBlock> = {},
): SocialIconsBlock {
  const base: SocialIconsBlock = {
    id: generateId(),
    type: "social",
    icons: [],
    ...SOCIAL_ICONS_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as SocialIconsBlock;
  return applyDefaults(base, partial);
}

export function createSpacerBlock(
  partial: Partial<SpacerBlock> = {},
): SpacerBlock {
  const base: SpacerBlock = {
    id: generateId(),
    type: "spacer",
    ...SPACER_BLOCK_DEFAULTS,
    styles: createDefaultStyles(0),
  } as SpacerBlock;
  return applyDefaults(base, partial);
}

export function createHtmlBlock(partial: Partial<HtmlBlock> = {}): HtmlBlock {
  const base: HtmlBlock = {
    id: generateId(),
    type: "html",
    ...HTML_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as HtmlBlock;
  return applyDefaults(base, partial);
}

export function createMenuBlock(partial: Partial<MenuBlock> = {}): MenuBlock {
  const base: MenuBlock = {
    id: generateId(),
    type: "menu",
    items: [],
    ...MENU_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as MenuBlock;
  return applyDefaults(base, partial);
}

function createDefaultTableRows(columns: number, rows: number): TableRowData[] {
  return Array.from({ length: rows }, () => ({
    id: generateId(),
    cells: Array.from({ length: columns }, (): TableCellData => ({
      id: generateId(),
      content: "",
    })),
  }));
}

export function createTableBlock(
  partial: Partial<TableBlock> = {},
): TableBlock {
  const base: TableBlock = {
    id: generateId(),
    type: "table",
    rows: createDefaultTableRows(3, 3),
    ...TABLE_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as TableBlock;
  return applyDefaults(base, partial);
}

export function createCountdownBlock(
  partial: Partial<CountdownBlock> = {},
): CountdownBlock {
  const base: CountdownBlock = {
    id: generateId(),
    type: "countdown",
    ...COUNTDOWN_BLOCK_DEFAULTS,
    styles: createDefaultStyles(),
  } as CountdownBlock;
  return applyDefaults(base, partial);
}

function getFieldDefault(field: CustomBlockField): unknown {
  if (field.type === "repeatable") {
    return field.default ?? [];
  }
  if (field.type === "boolean") {
    return field.default ?? false;
  }
  if (field.type === "number") {
    return field.default ?? 0;
  }

  return field.default ?? "";
}

export function createCustomBlock(
  definition: CustomBlockDefinition,
): CustomBlock {
  const fieldValues: Record<string, unknown> = {};

  for (const field of definition.fields) {
    fieldValues[field.key] = copyDefaults(getFieldDefault(field));
  }

  const styles = applyDefaults(
    createDefaultStyles(),
    copyDefaults(definition.defaultStyles),
  );

  return {
    id: generateId(),
    type: "custom",
    customType: definition.type,
    fieldValues,
    styles,
    ...(definition.dataSource ? { dataSourceFetched: false } : {}),
  };
}

/** Layout-only. Use this to build a layout; createBlock("slot") throws. */
export function createSlotBlock(): SlotBlock {
  return {
    id: generateId(),
    type: "slot",
    styles: createDefaultStyles(0),
  };
}

/** Layout-only. Use this to build a layout; createBlock("wrapper") throws. */
export function createWrapperBlock(
  partial: Partial<WrapperBlock> = {},
): WrapperBlock {
  const base: WrapperBlock = {
    id: generateId(),
    type: "wrapper",
    children: [],
    styles: createDefaultStyles(0),
  };
  return applyDefaults(base, partial);
}

export function createBlock(
  type: BlockType,
  blockDefaults?: BlockDefaults,
): Block {
  switch (type) {
    case "section":
      return createSectionBlock(
        remintCopiedSectionChildren(copyDefaults(blockDefaults?.section)),
      );
    case "title":
      return createTitleBlock(copyDefaults(blockDefaults?.title));
    case "paragraph":
      return createParagraphBlock(copyDefaults(blockDefaults?.paragraph));
    case "image":
      return createImageBlock(copyDefaults(blockDefaults?.image));
    case "button":
      return createButtonBlock(copyDefaults(blockDefaults?.button));
    case "divider":
      return createDividerBlock(copyDefaults(blockDefaults?.divider));
    case "video":
      return createVideoBlock(copyDefaults(blockDefaults?.video));
    case "social":
      return createSocialIconsBlock(copyDefaults(blockDefaults?.social));
    case "spacer":
      return createSpacerBlock(copyDefaults(blockDefaults?.spacer));
    case "html":
      return createHtmlBlock(copyDefaults(blockDefaults?.html));
    case "menu":
      return createMenuBlock(copyDefaults(blockDefaults?.menu));
    case "table":
      return createTableBlock(copyDefaults(blockDefaults?.table));
    case "countdown":
      return createCountdownBlock(copyDefaults(blockDefaults?.countdown));
    case "slot":
      throw new Error(
        "[Templatical] slot cannot be inserted into content. Use createSlotBlock() to build a layout.",
      );
    case "wrapper":
      throw new Error(
        "[Templatical] wrapper cannot be inserted into content. Use createWrapperBlock() to build a layout.",
      );
    default:
      throw new Error(`Unknown block type: ${type}`);
  }
}

function remapL10n(
  block: Record<string, unknown>,
  ids: Map<string, Map<string, string>>,
): void {
  const l10n = block.l10n as
    | Record<
        string,
        { text?: Record<string, unknown>; set?: Record<string, unknown> }
      >
    | undefined;
  if (!l10n || ids.size === 0) return;
  // Scope each id to its original array path; cells in separate rows may
  // reuse an id. Walk the clone's new ids while retaining the old path.
  const rename = (path: string) => {
    let current: unknown = block;
    let parentPath = "";
    return path
      .split(".")
      .map((segment) => {
        const renamed = Array.isArray(current)
          ? (ids.get(parentPath)?.get(segment) ?? segment)
          : segment;
        current = Array.isArray(current)
          ? current.find((item) => (item as { id?: string }).id === renamed)
          : (current as Record<string, unknown> | undefined)?.[segment];
        parentPath = parentPath ? `${parentPath}.${segment}` : segment;
        return renamed;
      })
      .join(".");
  };
  for (const layer of Object.values(l10n)) {
    for (const kind of ["text", "set"] as const) {
      const entries = layer[kind];
      if (entries)
        layer[kind] = Object.fromEntries(
          Object.entries(entries).map(([k, v]) => [rename(k), v]),
        );
    }
  }
}

export function cloneBlock(block: Block): Block {
  const cloned = JSON.parse(JSON.stringify(block)) as Block;
  const remintBlock = (current: Block): void => {
    current.id = generateId();
    const ids = new Map<string, Map<string, string>>();
    const remint = (element: { id: string }, parentPath: string): string => {
      const oldId = element.id;
      element.id = generateId();
      let scoped = ids.get(parentPath);
      if (!scoped) {
        scoped = new Map();
        ids.set(parentPath, scoped);
      }
      scoped.set(oldId, element.id);
      return oldId;
    };

    if (current.type === "table") {
      for (const row of current.rows) {
        const oldRowId = remint(row, "rows");
        for (const cell of row.cells) remint(cell, `rows.${oldRowId}.cells`);
      }
    }

    if (current.type === "menu") {
      for (const item of current.items) remint(item, "items");
    }

    if (current.type === "social") {
      for (const icon of current.icons) remint(icon, "icons");
    }

    if (current.type === "section") {
      for (const column of current.children)
        for (const child of column) remintBlock(child);
    }

    if (current.type === "wrapper") {
      for (const child of current.children) remintBlock(child);
    }

    remapL10n(current as unknown as Record<string, unknown>, ids);
  };
  remintBlock(cloned);
  return cloned;
}
