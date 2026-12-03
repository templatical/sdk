import { createSectionBlock } from "@templatical/types";
import type {
  Block,
  BlockVisibility,
  SectionBlock,
  SectionWrapper,
} from "@templatical/types";
import {
  parseColor,
  parsePercent,
  parsePx,
  readMjmlBackgroundImage,
  readMjmlHero,
  readPadding,
} from "./attribute-parser";
import { convertLeaf, type Converted, type MapContext } from "./block-mapper";
import { COLUMN_COUNT, columnPixels, matchColumnLayout } from "./column-layout";
import {
  hasLogic,
  hasNodeContent,
  isUnset,
  logicExpression,
  readAttr,
} from "./normalize";
import { noteValue } from "./note-value";
import type {
  ConversionStatus,
  EasyEmailProNode,
  EasyEmailProTextNode,
  ImportReportEntry,
} from "./types";

export function buildTopLevel(
  node: EasyEmailProNode,
  map: MapContext,
): Converted {
  switch (node.type) {
    case "standard-wrapper":
      return buildWrapper(node, map);
    case "standard-hero":
      return buildHero(node, map);
    case "standard-section":
      return buildSection(node, map);
    default:
      return empty();
  }
}

/**
 * A column's `width` as a percentage of the section's inner box, or `null`
 * when it states none. A percentage (or a bare number) is read as written.
 * A px width is that many pixels of `innerWidth`, the section less its side
 * padding, which is the box MJML sizes columns against.
 */
function columnPercent(
  value: unknown,
  innerWidth: number | undefined,
): number | null {
  const percent = parsePercent(value);
  if (percent !== null) return percent;
  const px = parsePx(value);
  if (px === undefined || !innerWidth) return null;
  return (px / innerWidth) * 100;
}

function buildSection(node: EasyEmailProNode, map: MapContext): Converted {
  const plan = collectSlots(node);
  const rawWidths = plan.columns.map((column) =>
    readAttr(column, "width", map.resolve),
  );
  const sectionWidth = insideWidth(map.contentWidth, node, map);
  const matched = matchColumnLayout(
    rawWidths.map((width) => columnPercent(width, sectionWidth)),
  );
  const { layout, columnWidths } = matched;
  // With no inner box a px width has nothing to be a share of, so it is
  // dropped and the row's ratio is lost.
  const pxDropped =
    !sectionWidth &&
    rawWidths.some(
      (width) => parsePercent(width) === null && parsePx(width) !== undefined,
    );
  const exact = matched.exact && !pxDropped;
  const slots = COLUMN_COUNT[layout];
  const slotWidths =
    sectionWidth === undefined
      ? undefined
      : columnPixels(layout, sectionWidth, columnWidths);
  const leftover = convertFlow(
    plan.leftovers,
    withContentWidth(map, slotWidths?.[0]),
  );
  const children: Block[][] = Array.from({ length: slots }, () => []);
  if (leftover.blocks.length > 0) {
    children[0].push(...leftover.blocks);
  }

  const entries = leftover.entries;
  plan.columns.forEach((column, index) => {
    const slot = Math.min(index, slots - 1);
    const inner = convertFlow(
      column.children ?? [],
      withContentWidth(map, insideWidth(slotWidths?.[slot], column, map)),
    );
    children[slot].push(...inner.blocks);
    for (const entry of inner.entries) entries.push(entry);
  });

  const reasons: string[] = [];
  if (plan.mixed) {
    reasons.push(
      "Section mixed columns and groups; flattened into the column flow.",
    );
  }
  if (!exact) {
    if (plan.columns.length > slots) {
      reasons.push(
        `${plan.columns.length}-column layout has no exact Templatical equivalent; folded onto "${layout}". Templatical supports up to four columns.`,
      );
    } else {
      const shown = rawWidths
        .map((width) =>
          typeof width === "string" && !isUnset(width)
            ? noteValue(width)
            : "auto",
        )
        .join(", ");
      reasons.push(
        `Column widths ${shown} have no exact Templatical layout; resolved to "${layout}".`,
      );
    }
  }

  const section = createSectionBlock();
  section.columns = layout;
  if (columnWidths) section.columnWidths = columnWidths;
  section.children = children;
  paintSection(section, node, map, {
    stackOnMobile: plan.grouped ? false : undefined,
  });
  const background = readMjmlBackgroundImage(
    (name) => readAttr(node, name, map.resolve),
    "Section",
    map.contentWidth,
  );
  if (background) {
    section.backgroundImage = background.image;
    reasons.push(...background.notes);
  }
  liftFullWidthSection(section, node, map);
  entries.unshift(
    sectionEntry(
      node,
      reasons.length > 0 ? "approximated" : "converted",
      reasons.length > 0 ? reasons.join(" ") : undefined,
    ),
  );
  return { blocks: [section], entries };
}

/**
 * A `standard-hero` as a one-column section: its children walk into the one
 * column, and its mode, height and background map onto `hero` and
 * `backgroundImage` (`readMjmlHero`). Its fill follows `paintSection`; where
 * that finds none and the source leaves `background-color` out, it is
 * mj-hero's own white.
 */
function buildHero(node: EasyEmailProNode, map: MapContext): Converted {
  const entries: ImportReportEntry[] = [];
  const inner = convertFlow(
    node.children ?? [],
    withContentWidth(map, insideWidth(map.contentWidth, node, map)),
  );
  for (const entry of inner.entries) entries.push(entry);

  const section = createSectionBlock();
  section.columns = "1";
  section.children = [inner.blocks];
  paintSection(section, node, map);
  // An explicit `transparent` stays unset because `isUnset` reads it as no
  // colour, so the hero paints nothing, as its MJML does. Only a source that
  // leaves `background-color` out takes mj-hero's white.
  const ownFill = readAttr(node, "background-color", map.resolve);
  const fillAbsent =
    ownFill === undefined ||
    ownFill === null ||
    (typeof ownFill === "string" && ownFill.trim() === "");
  if (!section.styles.backgroundColor && fillAbsent) {
    section.styles.backgroundColor = "#ffffff";
  }

  const read = readMjmlHero(
    (name) => readAttr(node, name, map.resolve),
    "Hero",
    map.contentWidth,
  );
  if (read.image) section.backgroundImage = read.image;
  if (read.hero) section.hero = read.hero;

  entries.unshift(
    sectionEntry(
      node,
      read.notes.length > 0 ? "approximated" : "converted",
      read.notes.length > 0 ? read.notes.join(" ") : undefined,
    ),
  );
  return { blocks: [section], entries };
}

function buildWrapper(node: EasyEmailProNode, map: MapContext): Converted {
  const blocks: Block[] = [];
  const entries: ImportReportEntry[] = [];
  const childMap = withContentWidth(
    map,
    insideWidth(map.contentWidth, node, map),
  );
  for (const child of elements(node)) {
    if (child.type === "placeholder") continue;
    const inner = buildTopLevel(child, childMap);
    for (const block of inner.blocks) blocks.push(block);
    for (const entry of inner.entries) entries.push(entry);
  }

  if (!blocks.some(isSection)) {
    return {
      blocks: [],
      entries: [
        {
          sourceTag: "standard-wrapper",
          templaticalBlockType: null,
          status: "skipped",
          note: "An empty standard-wrapper produces nothing.",
        },
      ],
    };
  }

  applyWrapper(node, blocks, entries, map);
  return { blocks, entries };
}

/**
 * Paint `node`'s `mj-wrapper` band onto every section in `blocks`. A section
 * holds one band, so a band around several sections is copied onto each and
 * their `converted` entries become `approximated`. A band image value with no
 * exact keyword is noted on every section entry, or on one entry of the
 * band's own when its sections (bare leaves) have none.
 */
export function applyWrapper(
  node: EasyEmailProNode,
  blocks: Block[],
  entries: ImportReportEntry[],
  map: MapContext,
): void {
  const sections = blocks.filter(isSection);
  if (sections.length === 0) return;

  const { wrapper, notes } = readWrapper(node, map);
  const wrapperPaints = Boolean(
    wrapper.backgroundColor || wrapper.backgroundImage,
  );
  for (const section of sections) {
    const lifted =
      section.wrapper?.fullWidth === true ? section.wrapper : undefined;
    // A full-width section inside this wrapper does not bleed past it, unless
    // the wrapper is itself the viewport band and paints nothing of its own.
    if (lifted && wrapper.fullWidth === true && !wrapperPaints) {
      const kept = cloneWrapper(lifted);
      section.wrapper = {
        ...cloneWrapper(wrapper),
        ...(kept.backgroundColor
          ? { backgroundColor: kept.backgroundColor }
          : {}),
        ...(kept.backgroundImage
          ? { backgroundImage: kept.backgroundImage }
          : {}),
        fullWidth: true,
      };
      continue;
    }
    if (lifted) {
      if (lifted.backgroundColor) {
        section.styles.backgroundColor = lifted.backgroundColor;
      }
      if (lifted.backgroundImage) {
        const image = lifted.backgroundImage;
        section.backgroundImage = {
          ...image,
          position: { ...image.position },
        };
      }
    }
    section.wrapper = cloneWrapper(wrapper);
  }
  if (sections.length > 1) {
    const note = `${noteValue(node.type ?? "standard-wrapper")} holding ${sections.length} sections was applied to each of them — Templatical has no multi-section band.`;
    for (const entry of entries) {
      if (entry.templaticalBlockType !== "section") continue;
      if (entry.status !== "converted") continue;
      entry.status = "approximated";
      entry.note = note;
    }
  }
  if (notes.length > 0) {
    const sectionEntries = entries.filter(
      (entry) => entry.templaticalBlockType === "section",
    );
    if (sectionEntries.length === 0) {
      entries.push({
        sourceTag: node.type ?? "standard-wrapper",
        templaticalBlockType: "section",
        status: "approximated",
        note: notes.join(" "),
      });
    }
    for (const entry of sectionEntries) {
      entry.status = "approximated";
      entry.note = [entry.note, ...notes].filter(Boolean).join(" ");
    }
  }
}

/** `width` less `node`'s own left and right padding; unknown stays unknown. */
export function insideWidth(
  width: number | undefined,
  node: EasyEmailProNode,
  map: MapContext,
): number | undefined {
  if (width === undefined) return undefined;
  const padding = readPadding((key) => readAttr(node, key, map.resolve));
  return Math.max(0, width - padding.left - padding.right);
}

export function withContentWidth(
  map: MapContext,
  contentWidth: number | undefined,
): MapContext {
  return { ...map, contentWidth };
}

function isSection(block: Block): block is SectionBlock {
  return block.type === "section";
}

/**
 * Direct columns become slots. A sole `standard-group` of columns becomes
 * those slots with `stackOnMobile: false`. Mixed group + columns flatten
 * into the slot list and are approximated.
 */
function collectSlots(section: EasyEmailProNode): {
  columns: EasyEmailProNode[];
  leftovers: EasyEmailProNode[];
  grouped: boolean;
  mixed: boolean;
} {
  const kids = structuralChildren(section);

  if (kids.every((kid) => kid.type === "standard-column")) {
    return { columns: kids, leftovers: [], grouped: false, mixed: false };
  }

  if (kids.length === 1 && kids[0].type === "standard-group") {
    const groupKids = structuralChildren(kids[0]);
    if (groupKids.every((kid) => kid.type === "standard-column")) {
      return {
        columns: groupKids,
        leftovers: [],
        grouped: true,
        mixed: false,
      };
    }
  }

  const columns: EasyEmailProNode[] = [];
  const leftovers: EasyEmailProNode[] = [];
  let grouped = false;
  for (const kid of kids) {
    if (kid.type === "standard-column") {
      columns.push(kid);
      continue;
    }
    if (kid.type === "standard-group") {
      grouped = true;
      for (const inner of structuralChildren(kid)) {
        if (inner.type === "standard-column") columns.push(inner);
        else leftovers.push(inner);
      }
      continue;
    }
    leftovers.push(kid);
  }
  return { columns, leftovers, grouped, mixed: true };
}

function convertFlow(
  nodes: Array<EasyEmailProNode | EasyEmailProTextNode> | undefined,
  map: MapContext,
): Converted {
  const blocks: Block[] = [];
  const entries: ImportReportEntry[] = [];
  for (const child of nodes ?? []) {
    if (!isElement(child)) continue;
    if (child.type === "placeholder") continue;
    const logic = child.logic;
    const logicOn = hasLogic(logic);
    if (logicOn && !hasNodeContent(child)) {
      entries.push({
        sourceTag: child.type,
        templaticalBlockType: null,
        status: "skipped",
        note: `Skipped empty logic (${noteValue(logicExpression(logic))})`,
      });
      continue;
    }
    const from = entries.length;
    if (child.type === "standard-group") {
      const innerColumns = structuralChildren(child).filter(
        (node) => node.type === "standard-column",
      );
      entries.push({
        sourceTag: "standard-group",
        templaticalBlockType: null,
        status: "approximated",
        note: `nested group flattened (${innerColumns.length} columns)`,
      });
      for (const column of innerColumns) {
        const inner = convertFlow(column.children, map);
        for (const block of inner.blocks) blocks.push(block);
        for (const entry of inner.entries) entries.push(entry);
      }
    } else if (child.type === "standard-column") {
      const inner = convertFlow(child.children, map);
      for (const block of inner.blocks) blocks.push(block);
      for (const entry of inner.entries) entries.push(entry);
    } else {
      const converted = convertLeaf(child, map);
      for (const block of converted.blocks) blocks.push(block);
      for (const entry of converted.entries) entries.push(entry);
    }
    if (logicOn) {
      const note = `logic ${noteValue(logicExpression(logic))}`;
      for (let i = from; i < entries.length; i++) {
        const entry = entries[i];
        if (entry.status === "converted") entry.status = "approximated";
        entry.note = entry.note ? `${entry.note} ${note}` : note;
      }
    }
  }
  return { blocks, entries };
}

/**
 * A full-width section's own background is the viewport band. The page
 * content colour stays on the section when the section states no colour of
 * its own.
 */
function liftFullWidthSection(
  section: SectionBlock,
  node: EasyEmailProNode,
  map: MapContext,
): void {
  if (readAttr(node, "full-width", map.resolve) !== "full-width") return;
  const ownFill = parseColor(readAttr(node, "background-color", map.resolve));
  const image = section.backgroundImage;
  if (!ownFill && !image) return;
  section.wrapper = {
    ...(ownFill ? { backgroundColor: ownFill } : {}),
    ...(image
      ? {
          backgroundImage: {
            ...image,
            position: { ...image.position },
          },
        }
      : {}),
    fullWidth: true,
  };
  if (ownFill) delete section.styles.backgroundColor;
  if (image) delete section.backgroundImage;
}

function cloneWrapper(wrapper: SectionWrapper): SectionWrapper {
  const image = wrapper.backgroundImage;
  return {
    ...wrapper,
    ...(image
      ? {
          backgroundImage: {
            ...image,
            position: { ...image.position },
          },
        }
      : {}),
  };
}

/** `createSectionBlock()` first, then mutate fill — never a partial `styles`. */
function paintSection(
  section: SectionBlock,
  node: EasyEmailProNode,
  map: MapContext,
  extras?: { stackOnMobile?: boolean },
): void {
  section.styles.padding = readPadding((key) =>
    readAttr(node, key, map.resolve),
  );
  const fill = sectionFill(node, map);
  if (fill) section.styles.backgroundColor = fill;
  const radius = parsePx(readAttr(node, "border-radius", map.resolve));
  if (radius !== undefined && radius > 0) section.borderRadius = radius;
  if (extras?.stackOnMobile === false) section.stackOnMobile = false;
  const visibility = readVisibility(node);
  if (visibility) section.visibility = visibility;
}

function sectionFill(
  node: EasyEmailProNode,
  map: MapContext,
): string | undefined {
  const own = parseColor(readAttr(node, "background-color", map.resolve));
  if (own) return own;
  return parseColor(
    readAttr(map.resolve.page, "content-background-color", map.resolve),
  );
}

function readWrapper(
  node: EasyEmailProNode,
  map: MapContext,
): { wrapper: SectionWrapper; notes: string[] } {
  const backgroundColor = parseColor(
    readAttr(node, "background-color", map.resolve),
  );
  const padding = readPadding((key) => readAttr(node, key, map.resolve));
  const radius = parsePx(readAttr(node, "border-radius", map.resolve));
  const background = readMjmlBackgroundImage(
    (name) => readAttr(node, name, map.resolve),
    "Wrapper",
    map.contentWidth,
  );
  const fullWidth = readAttr(node, "full-width", map.resolve) === "full-width";
  return {
    wrapper: {
      ...(backgroundColor ? { backgroundColor } : {}),
      padding,
      ...(radius !== undefined && radius > 0 ? { borderRadius: radius } : {}),
      ...(background ? { backgroundImage: background.image } : {}),
      ...(fullWidth ? { fullWidth: true } : {}),
    },
    notes: background?.notes ?? [],
  };
}

function sectionEntry(
  node: EasyEmailProNode,
  status: ConversionStatus,
  note?: string,
): ImportReportEntry {
  return {
    sourceTag: node.type ?? "standard-section",
    templaticalBlockType: "section",
    status,
    ...(note ? { note } : {}),
  };
}

function readVisibility(node: EasyEmailProNode): BlockVisibility | undefined {
  if (node.visible === "desktop") return { desktop: true, mobile: false };
  if (node.visible === "mobile") return { desktop: false, mobile: true };
  return undefined;
}

function structuralChildren(node: EasyEmailProNode): EasyEmailProNode[] {
  return elements(node).filter((child) => child.type !== "placeholder");
}

function elements(node: EasyEmailProNode): EasyEmailProNode[] {
  const out: EasyEmailProNode[] = [];
  for (const child of node.children ?? []) {
    if (isElement(child)) out.push(child);
  }
  return out;
}

function isElement(
  node: EasyEmailProNode | EasyEmailProTextNode,
): node is EasyEmailProNode & { type: string } {
  return typeof node.type === "string" && node.type !== "";
}

function empty(): Converted {
  return { blocks: [], entries: [] };
}
