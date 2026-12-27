import type { Ref } from "vue";
import type {
  Block,
  MergeTag,
  LocalizedText,
  MergeTagsConfig,
  Operation,
  SectionBlock,
  SyntaxPreset,
  TableBlock,
  TableCell,
  TableRow,
  TemplateContent,
  TemplatesProvider,
  WrapperBlock,
} from "@templatical/types";
import {
  builtInPresetOf,
  deepEqual,
  resolveSyntax,
  scanSyntaxMatches,
} from "@templatical/types/internal";
import {
  sourceHash,
  readPath,
  applyOperations,
  containsMergeTag,
  getLogicMergeTagKeyword,
  getMergeTagLabel,
  OperationError,
  migrateTemplate,
  TemplateSchemaVersionError,
  CURRENT_SCHEMA_VERSION,
  safeClone,
} from "@templatical/types";

/**
 * Convert bare merge-tag tokens in rich-text HTML into the `<span
 * data-merge-tag>` nodes the editor understands.
 *
 * A tag reaches stored content in one of two physical shapes. Anything a user
 * types or pastes is already a node, because `MergeTagNode`'s input and paste
 * rules convert it on the spot. What stays a bare token is content that never
 * passed through that pipeline — `init({ content })`, `setContent()`, a
 * template loaded from a store, or one produced by the `@templatical/import-*`
 * converters. A bare token renders as literal text: no label, no highlight, no
 * `sample` substitution, and it cannot be selected or deleted as a unit.
 *
 * Three properties of this implementation are load-bearing:
 *
 * 1. **It walks text nodes, never markup.** A token in attribute position —
 *    `<a href="{{unsubscribe_url}}">` is the common one — must be left exactly
 *    as it is; wrapping it injects an element into an attribute value and
 *    corrupts the document. A `TreeWalker` over text nodes cannot reach an
 *    attribute at all, so this holds by construction rather than by guard.
 *    A regex cannot do this job. Guarding with a `(?<!data-merge-tag=")`
 *    lookbehind protects the attribute of an already-converted span and
 *    nothing else, so `<a href="{{unsubscribe_url}}">` becomes an anchor whose
 *    href contains a `<span>`. Telling text position from attribute position
 *    needs parsing; no amount of lookbehind substitutes for it.
 *
 * 2. **It is idempotent structurally.** The walk rejects the whole subtree of
 *    any element already carrying `data-merge-tag` / `data-logic-merge-tag`,
 *    so an existing span's inner text is unreachable no matter what it says.
 *    That covers the case where a tag's label *is* its value.
 *
 * 3. **It never builds markup by concatenation.** A consumer may configure a
 *    syntax whose delimiters contain `<` / `>` — Smarty-style `<% $email %>` —
 *    so a template string would emit an attribute no scanner could re-read.
 *    Spans are created as elements and filled via `setAttribute` /
 *    `textContent`, which leaves escaping to the serializer.
 *
 * Matching is driven by `syntax`, not by the declared tag list, so a template
 * migrated from another ESP has all of its tags made atomic rather than only
 * the handful the consumer has declared so far. An undeclared token falls back
 * to showing its raw value as the label, which `getMergeTagLabel` already does.
 * This mirrors typing: the input and paste rules are registered unconditionally
 * and match on syntax alone.
 */

interface TagHit {
  start: number;
  end: number;
  attr: string;
  value: string;
  label: string;
}

function globalRegex(pattern: RegExp): RegExp {
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : `${pattern.flags}g`;
  return new RegExp(pattern.source, flags);
}

export function collectHits(
  text: string,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
): TagHit[] {
  const hits: TagHit[] = [];
  const builtin = builtInPresetOf(syntax) !== undefined;
  const logicHits: TagHit[] = [];
  let logicIndex = 0;

  const scan = (
    pattern: RegExp,
    kind: "logic" | "value",
    attr: string,
    label: (match: string) => string,
  ): void => {
    if (kind === "value") logicIndex = 0;
    const regex = builtin ? null : globalRegex(pattern);
    const matches = builtin ? scanSyntaxMatches(text, syntax, kind) : null;
    let match = regex?.exec(text) ?? null;
    let index = 0;
    while (builtin ? index < matches!.length : match !== null) {
      const start = builtin ? matches![index].index : match!.index;
      const value = builtin ? matches![index].value : match![0];
      const end = start + value.length;
      if (value.length === 0) {
        regex!.lastIndex++;
      } else {
        if (kind === "value") {
          while (logicHits[logicIndex]?.end <= start) logicIndex++;
        }
        const other =
          kind === "value" ? logicHits[logicIndex] : hits[hits.length - 1];
        if (!other || start >= other.end || end <= other.start) {
          const hit = {
            start,
            end,
            attr,
            value,
            label: label(value),
          };
          hits.push(hit);
          if (kind === "logic") logicHits.push(hit);
        }
      }
      if (builtin) index++;
      else match = regex!.exec(text);
    }
  };

  // Logic first, so it wins any overlap. Some syntaxes' value regex is liberal
  // enough to also match a logic tag — handlebars' `{{.+?}}` swallows
  // `{{#each items}}` — and `isMergeTagValue` resolves that same way.
  scan(syntax.logic, "logic", "data-logic-merge-tag", (value) =>
    getLogicMergeTagKeyword(value, syntax),
  );
  scan(syntax.value, "value", "data-merge-tag", (value) =>
    getMergeTagLabel(value, mergeTags),
  );

  return hits.sort((a, b) => a.start - b.start);
}

/** Text nodes not already inside a merge-tag span, in document order. */
function collectNormalizableTextNodes(doc: Document): Text[] {
  const walker = doc.createTreeWalker(
    doc.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node: Node): number {
        if (node.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
        const el = node as Element;
        // REJECT (not SKIP) prunes the subtree, which is what makes a second
        // pass unable to see an existing span's inner text.
        return el.hasAttribute("data-merge-tag") ||
          el.hasAttribute("data-logic-merge-tag")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_SKIP;
      },
    },
  );

  // Collected up front: replacing a node mid-walk invalidates the walker.
  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current !== null) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

export function normalizeMergeTagsInHtml(
  html: string,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
): string {
  if (!html) return html;
  // Cheap reject before paying for a parse. A token that exists only in an
  // attribute still gets past this, and is then caught by the zero-replacement
  // short-circuit below.
  if (!containsMergeTag(html, syntax)) return html;
  if (typeof DOMParser === "undefined") return html;

  const doc = new DOMParser().parseFromString(
    `<!doctype html><body>${html}</body>`,
    "text/html",
  );

  let replacements = 0;
  for (const node of collectNormalizableTextNodes(doc)) {
    const text = node.data;
    const hits = collectHits(text, mergeTags, syntax);
    if (hits.length === 0) continue;

    const fragment = doc.createDocumentFragment();
    let cursor = 0;
    for (const hit of hits) {
      if (hit.start > cursor) {
        fragment.appendChild(
          doc.createTextNode(text.substring(cursor, hit.start)),
        );
      }
      const span = doc.createElement("span");
      span.setAttribute(hit.attr, hit.value);
      span.textContent = hit.label;
      fragment.appendChild(span);
      cursor = hit.end;
    }
    if (cursor < text.length) {
      fragment.appendChild(doc.createTextNode(text.substring(cursor)));
    }

    node.parentNode?.replaceChild(fragment, node);
    replacements += hits.length;
  }

  // Nothing matched in text position, so return the input verbatim rather than
  // a re-serialization of it — otherwise content with no tags at all would be
  // rewritten (`<br/>` → `<br>`, attribute quoting, entity encoding) for no
  // reason. Where a replacement does happen some churn is unavoidable, and the
  // renderer accepts both shapes.
  if (replacements === 0) return html;

  return doc.body.innerHTML;
}

/** A table cell's translatable path: `rows.<rowId>.cells.<cellId>.content`. */
const TABLE_CELL_PATH = /^rows\.[^.]+\.cells\.[^.]+\.content$/;

/** Normalize localized rich content without changing source hashes or caller-owned objects. */
function normalizeLocaleText<T extends LocalizedText | null>(
  blockType: string | undefined,
  text: Record<string, T> | undefined,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
): Record<string, T> | undefined {
  if (blockType === "table") {
    if (!text) return text;
    let result = text;
    for (const [path, entry] of Object.entries(text)) {
      if (!TABLE_CELL_PATH.test(path) || typeof entry?.value !== "string") {
        continue;
      }
      const value = normalizeMergeTagsInHtml(entry.value, mergeTags, syntax);
      if (value !== entry.value) {
        result = { ...result, [path]: { ...entry, value } };
      }
    }
    return result;
  }
  if (
    (blockType !== "title" &&
      blockType !== "paragraph" &&
      blockType !== "html") ||
    typeof text?.content?.value !== "string"
  )
    return text;
  const entry = text.content;
  const value = normalizeMergeTagsInHtml(entry.value, mergeTags, syntax);
  return value === entry.value
    ? text
    : { ...text, content: { ...entry, value } };
}

/**
 * Localized layers normalize content on titles, paragraphs and HTML blocks, and
 * cell content on tables. Among base fields, title and paragraph rich text and
 * table cells are normalized. Every other merge-tag-bearing field —
 * `ButtonBlock.text`/`url`, `ImageBlock.alt`, `HtmlBlock.content`, custom-block
 * `fieldValues`, `settings.preheaderText` — is a plain string rendered as text,
 * so a span written into one would be displayed literally on the canvas and
 * emitted into a `url=` attribute by the renderer.
 *
 * Table cells hold inline HTML, like a paragraph, so each cell's content is
 * normalized too, in the base rows and in translated cell text.
 */
function normalizeBlock(
  block: Block,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
  tableCells = true,
): Block {
  const l10n = block.l10n;
  if (l10n && (block.type !== "table" || tableCells)) {
    let changed = false;
    const next = Object.fromEntries(
      Object.entries(l10n).map(([locale, layer]) => {
        const text = normalizeLocaleText(
          block.type,
          layer.text,
          mergeTags,
          syntax,
        );
        if (text === layer.text) return [locale, layer];
        changed = true;
        return [locale, { ...layer, text }];
      }),
    );
    if (changed) block = { ...block, l10n: next };
  }
  if (block.type === "section") {
    if (!Array.isArray(block.children)) return block;
    let changed = false;
    const children = block.children.map((column) => {
      if (!Array.isArray(column)) return column;
      let columnChanged = false;
      const next = column.map((child) => {
        const normalized = normalizeBlock(child, mergeTags, syntax, tableCells);
        if (normalized !== child) columnChanged = true;
        return normalized;
      });
      if (!columnChanged) return column;
      changed = true;
      return next;
    });
    return changed ? ({ ...block, children } as SectionBlock) : block;
  }

  if (block.type === "wrapper") {
    if (!Array.isArray(block.children)) return block;
    let changed = false;
    const children = block.children.map((child) => {
      const normalized = normalizeBlock(child, mergeTags, syntax, tableCells);
      if (normalized !== child) changed = true;
      return normalized;
    });
    return changed ? ({ ...block, children } as WrapperBlock) : block;
  }

  if (block.type === "table") {
    return tableCells ? normalizeTable(block, mergeTags, syntax) : block;
  }

  if (block.type !== "title" && block.type !== "paragraph") return block;
  if (typeof block.content !== "string") return block;

  const content = normalizeMergeTagsInHtml(block.content, mergeTags, syntax);
  if (content === block.content) return block;
  const before = sourceHash(block.content);
  const after = sourceHash(content);
  const restamped =
    block.l10n &&
    Object.fromEntries(
      Object.entries(block.l10n).map(([locale, layer]) => {
        const entry = layer.text?.content;
        return [
          locale,
          entry?.sourceHash === before
            ? {
                ...layer,
                text: {
                  ...layer.text,
                  content: { ...entry, sourceHash: after },
                },
              }
            : layer,
        ];
      }),
    );
  return { ...block, content, ...(restamped ? { l10n: restamped } : {}) };
}

/** Every cell's inline HTML, as in a paragraph. */
function normalizeRows(
  rows: unknown,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
  hashes?: Map<string, [string, string]>,
): unknown {
  if (!Array.isArray(rows)) return rows;
  let changed = false;
  const next = rows.map((row) => {
    if (!row || typeof row !== "object" || !Array.isArray(row.cells)) {
      return row;
    }
    let rowChanged = false;
    const cells = (row.cells as unknown[]).map((cell) => {
      if (
        !cell ||
        typeof cell !== "object" ||
        typeof (cell as TableCell).content !== "string"
      ) {
        return cell;
      }
      const before = (cell as TableCell).content;
      const content = normalizeMergeTagsInHtml(before, mergeTags, syntax);
      if (content === before) return cell;
      hashes?.set(`rows.${row.id}.cells.${(cell as TableCell).id}.content`, [
        sourceHash(before),
        sourceHash(content),
      ]);
      rowChanged = true;
      return { ...cell, content };
    });
    if (!rowChanged) return row;
    changed = true;
    return { ...row, cells };
  });
  return changed ? next : rows;
}

function normalizeTable(
  block: TableBlock,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
): Block {
  const hashes = new Map<string, [string, string]>();
  const rows = normalizeRows(block.rows, mergeTags, syntax, hashes);
  if (rows === block.rows) return block;
  // A translation that matched its cell's text keeps matching it.
  const l10n =
    block.l10n &&
    Object.fromEntries(
      Object.entries(block.l10n).map(([locale, layer]) => {
        if (!layer?.text) return [locale, layer];
        let text = layer.text;
        for (const [path, [before, after]] of hashes) {
          const entry = text[path];
          if (entry?.sourceHash === before) {
            text = { ...text, [path]: { ...entry, sourceHash: after } };
          }
        }
        return [locale, text === layer.text ? layer : { ...layer, text }];
      }),
    );
  return {
    ...block,
    rows: rows as TableRow[],
    ...(l10n ? { l10n } : {}),
  };
}

/**
 * Normalize every rich-text field in a template. Returns the input reference
 * unchanged when nothing matched, so a template with no bare tokens costs no
 * allocation and keeps its object identity; otherwise returns a copy, leaving
 * the caller's content untouched.
 *
 * Shape is checked rather than trusted at every level. `TemplateContent` types
 * `blocks` as required and `SectionBlock.children` as a `Block[][]`, but this
 * runs at the SDK's entry points on an object the consumer hands us — a partial
 * or hand-rolled template must come back untouched, not turn a working `init()`
 * into a `TypeError`.
 */
export function normalizeMergeTagMarkup(
  content: TemplateContent,
  mergeTags: MergeTag[],
  syntax: SyntaxPreset,
  options: { tableCells?: boolean } = {},
): TemplateContent {
  if (!content || !Array.isArray(content.blocks)) return content;

  let changed = false;
  const blocks = content.blocks.map((block) => {
    const normalized = normalizeBlock(
      block,
      mergeTags,
      syntax,
      options.tableCells ?? true,
    );
    if (normalized !== block) changed = true;
    return normalized;
  });

  return changed ? { ...content, blocks } : content;
}

/**
 * `normalizeMergeTagMarkup` bound to the editor's own config shape, so the hook
 * sites don't each resolve tags and syntax themselves.
 *
 * An absent `mergeTags` still normalizes, under the liquid default. That is not
 * an oversight: `MergeTagNode`'s input and paste rules are registered
 * unconditionally with the same default, so a consumer who configured nothing
 * already gets a node the instant a user types `{{x}}`. Loading the same text
 * and leaving it inert would be the inconsistency.
 *
 * It always returns a copy. Every content-in path runs through here, and the
 * editor edits the object it holds in place, so holding the caller's own one
 * leaks each edit into it, and one that another Vue made reactive or that a
 * store froze hides edits from the editor's bundled Vue or throws on the first.
 */
export function normalizeContentForConfig(
  content: TemplateContent,
  mergeTags: MergeTagsConfig | undefined,
): TemplateContent {
  return normalizeMergeTagMarkup(
    copyIncomingContent(content),
    mergeTags?.tags ?? [],
    resolveSyntax(mergeTags?.syntax),
  );
}

/** {@link normalizeContentForConfig} for a single block. */
export function normalizeBlockForConfig(
  block: Block,
  mergeTags: MergeTagsConfig | undefined,
): Block {
  return normalizeBlock(
    block,
    mergeTags?.tags ?? [],
    resolveSyntax(mergeTags?.syntax),
  );
}

/**
 * A block normalizer bound to a merge-tag config object, read on every call so
 * a later `setMergeTags` reaches it.
 */
export function blockNormalizerFor(
  mergeTags: MergeTagsConfig | undefined,
): (block: Block) => Block {
  return (block) => normalizeBlockForConfig(block, mergeTags);
}

/**
 * Content with a `blocks` array is brought to the current `schemaVersion`
 * (`migrateTemplate`, which throws for content a newer SDK wrote). Anything
 * else passes through: `normalizeMergeTagMarkup` already hands back whatever
 * is not shaped like content, and `safeClone(undefined)` would throw.
 */
function copyIncomingContent(
  content: TemplateContent,
  migrate = true,
): TemplateContent {
  if (typeof content !== "object" || content === null) return content;
  if (!migrate || !Array.isArray(content.blocks)) return safeClone(content);
  const { content: current, migrated } = migrateTemplate(content);
  return migrated ? current : safeClone(current);
}

/**
 * Wrap a `TemplatesProvider` so content arriving from the store is normalized
 * before the editor ever sees it.
 *
 * Only `load` is wrapped. `save` sends content *out*, and what it sends is
 * already-normalized editor state; rewriting it here would change what the
 * store keeps for no benefit. `create` likewise carries content outward, and
 * the template it returns supplies identity and timestamps rather than the
 * content the editor goes on to edit.
 *
 * Wrapping the provider — rather than normalizing after `load()` resolves —
 * is what keeps Q4 true: core assigns already-normalized content to its state
 * and observes no mutation, so there is no dirty flag to suppress and no
 * autosave tick to swallow.
 */
/**
 * The slice of the editor a content-restoring feature consumes. Structural on
 * purpose: it matches `useVersionHistoryFeature`'s own `VersionHistoryEditor`
 * without importing it, so this util keeps no dependency on a composable.
 */
interface ContentWritingEditor {
  state: {
    readonly template?: { id: string } | null;
    readonly isDirty: boolean;
  };
  content: Ref<TemplateContent>;
  setContent: (
    content: TemplateContent,
    options?: { markDirty?: boolean },
  ) => void;
}

/**
 * Wrap an editor so content written through `setContent` is normalized first.
 *
 * This is how version history is covered. Its content reaches the canvas by
 * three routes — `version.content` off a hydrated list, a `fetched` cache, and
 * `provider.getContent()` — so wrapping the *provider*, the way the `templates` path
 * does, would miss two of them. `setContent` is the one chokepoint they share.
 *
 * A version is not guaranteed to hold normalized content just because a save
 * produced it: a store carries whatever was written to it, and a backend may
 * version a template it imported rather than one the editor round-tripped.
 * Previewing such a version without this would put bare tokens back on a canvas
 * where every other tag is a chip.
 *
 * `markDirty` is forwarded untouched: every version-history write passes
 * `false`, and swallowing that would turn opening a preview into an unsaved
 * change. `setContent` is resolved per call rather than captured, so a
 * wrapper installed on the editor later still sees every write.
 */
export function withNormalizedContentWrites<T extends ContentWritingEditor>(
  editor: T,
  mergeTags: MergeTagsConfig | undefined,
): ContentWritingEditor {
  return {
    get state() {
      return editor.state;
    },
    get content() {
      return editor.content;
    },
    setContent: (content: TemplateContent, options?: { markDirty?: boolean }) =>
      editor.setContent(normalizeContentForConfig(content, mergeTags), options),
  };
}

/** Whether stored content's table cells are already inline HTML. */
function storesCurrentCells(content: unknown): boolean {
  if (!content || typeof content !== "object") return false;
  const version = (content as { schemaVersion?: unknown }).schemaVersion;
  return (
    typeof version === "number" &&
    Number.isInteger(version) &&
    version >= 1 &&
    version <= CURRENT_SCHEMA_VERSION
  );
}

export function withNormalizedTemplateLoads(
  provider: TemplatesProvider,
  mergeTags: MergeTagsConfig | undefined,
): TemplatesProvider {
  return {
    ...provider,
    async load(id: string) {
      const template = await provider.load(id);
      // Merge tags only: the stored `schemaVersion` reaches core's `load()`
      // and the collaboration controller as stored, so they can tell that the
      // template was migrated and send the current shape back. Cells stored
      // before 1.0 are plain text that migration escapes after this, so they
      // are left alone here: parsing them as HTML first would re-encode their
      // `&` and `<`, which migration would then escape a second time.
      return {
        ...template,
        content: normalizeMergeTagMarkup(
          copyIncomingContent(template.content, false),
          mergeTags?.tags ?? [],
          resolveSyntax(mergeTags?.syntax),
          { tableCells: storesCurrentCells(template.content) },
        ),
      };
    },
  };
}

/**
 * The type of the block `id` names — at the top level, in a section's columns
 * or inside a wrapper — or `undefined` when no block has that id.
 */
function blockTypeOf(blocks: unknown, id: string): string | undefined {
  if (!Array.isArray(blocks)) return undefined;
  for (const block of blocks as Block[]) {
    if (!block || typeof block !== "object") continue;
    if (block.id === id) return block.type;
    const children = (block as { children?: unknown }).children;
    if (block.type === "section" && Array.isArray(children)) {
      for (const column of children) {
        const found = blockTypeOf(column, id);
        if (found) return found;
      }
    } else if (block.type === "wrapper") {
      const found = blockTypeOf(children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/** Every block id in `block`, a section's or a wrapper's children included, with its type. */
function collectBlockTypes(block: Block, into: Map<string, string>): void {
  if (typeof block.id === "string") into.set(block.id, block.type);
  const children = (block as { children?: unknown }).children;
  if (!Array.isArray(children)) return;
  const nested =
    block.type === "section" ? (children as unknown[]).flat() : children;
  for (const child of nested) {
    if (child && typeof child === "object") {
      collectBlockTypes(child as Block, into);
    }
  }
}

/**
 * Normalize the merge tags in a batch another session made, before the editor
 * applies it — the collaboration counterpart of {@link withNormalizedTemplateLoads}.
 * An agent writes `{{first_name}}` as text and a headless write stores it bare;
 * both arrive as operations, and normalizing them on arrival turns each token
 * into a tag at once. Nothing is sent back for it: the canvas and the
 * controller's copy of the backend's content change together.
 *
 * The rich-text fields only, as for loads: an `addBlock`'s block (a section's
 * children included), an `updateBlock`'s `set.content` when the block it names
 * is a title or a paragraph, its `expect.content`, and a deletion’s `expect.block` — found in `content`, or among the blocks the batch
 * itself added — and a `setContent`'s content. Returns `ops` itself when
 * nothing matched, and never changes it.
 */
export function normalizeRemoteOperations(
  ops: readonly Operation[],
  content: TemplateContent,
  mergeTags: MergeTagsConfig | undefined,
  schemaVersion = CURRENT_SCHEMA_VERSION,
): Operation[] {
  const tags = mergeTags?.tags ?? [];
  const syntax = resolveSyntax(mergeTags?.syntax);
  const added = new Map<string, string>();
  // Markup-only normalization also supports partial input and layout wrappers.
  // Locale hashes require engine-valid, evolving simulation states.
  const needsLocaleState = ops.some((op) => op.op === "updateBlockLocale");
  let original = safeClone(content);
  let normalizedState = safeClone(content);
  const advance = (
    state: TemplateContent,
    op: Operation,
    index: number,
  ): TemplateContent => {
    try {
      if (!("expect" in op))
        return applyOperations(state, [op], { schemaVersion });
      // The backend already checked guards against its raw representation.
      const { expect: _expect, ...unguarded } = op;
      return applyOperations(state, [unguarded as Operation], {
        schemaVersion,
      });
    } catch (error) {
      if (!(error instanceof OperationError)) throw error;
      throw new OperationError(error.code, index, error.message, error.blockId);
    }
  };
  const blockIn = (state: TemplateContent, id: string): Block | undefined => {
    const find = (blocks: unknown): Block | undefined => {
      if (!Array.isArray(blocks)) return undefined;
      for (const block of blocks) {
        if (!block || typeof block !== "object") continue;
        if (block.id === id) return block;
        const children = block.children;
        const found = find(
          block.type === "section" && Array.isArray(children)
            ? children.flat()
            : children,
        );
        if (found) return found;
      }
    };
    return find(state?.blocks);
  };
  const restamp = <T extends LocalizedText | null>(
    entries: Record<string, T> | undefined,
    before: Block | undefined,
    after: Block | undefined,
    locale?: string,
  ): Record<string, T> | undefined => {
    if (!entries) return entries;
    let result = entries;
    for (const [path, entry] of Object.entries(entries)) {
      if (!entry) continue;
      const oldEntry = locale
        ? before?.l10n?.[locale]?.text?.[path]
        : undefined;
      const newEntry = locale ? after?.l10n?.[locale]?.text?.[path] : undefined;
      const oldBase = readPath(before, path);
      const newBase = readPath(after, path);
      const hash =
        oldEntry && newEntry && deepEqual(entry, oldEntry)
          ? newEntry.sourceHash
          : typeof oldBase === "string" &&
              typeof newBase === "string" &&
              entry.sourceHash === sourceHash(oldBase)
            ? sourceHash(newBase)
            : entry.sourceHash;
      if (hash !== entry.sourceHash)
        result = { ...result, [path]: { ...entry, sourceHash: hash } };
    }
    return result;
  };
  let changed = false;

  const normalizeOne = (op: Operation): Operation => {
    if (op.op === "addBlock") {
      if (!op.block || typeof op.block !== "object") return op;
      collectBlockTypes(op.block, added);
      const block = normalizeBlock(
        op.block,
        tags,
        syntax,
        schemaVersion >= CURRENT_SCHEMA_VERSION,
      );
      if (block === op.block) return op;
      changed = true;
      return { ...op, block };
    }
    if (op.op === "deleteBlock" && op.expect?.block) {
      const block = normalizeBlock(op.expect.block, tags, syntax);
      if (block === op.expect.block) return op;
      changed = true;
      return { ...op, expect: { ...op.expect, block } };
    }
    if (op.op === "updateBlockLocale") {
      const type =
        added.get(op.blockId) ?? blockTypeOf(original?.blocks, op.blockId);
      const before = blockIn(original, op.blockId);
      const after = blockIn(normalizedState, op.blockId);
      const text = normalizeLocaleText(
        type,
        restamp(op.text, before, after),
        tags,
        syntax,
      );
      const expectText = normalizeLocaleText(
        type,
        restamp(op.expect?.text, before, after, op.locale),
        tags,
        syntax,
      );
      const expect =
        op.expect && expectText !== op.expect.text
          ? { ...op.expect, text: expectText }
          : op.expect;
      if (text === op.text && expect === op.expect) return op;
      changed = true;
      return {
        ...op,
        ...(text ? { text } : {}),
        ...(expect ? { expect } : {}),
      };
    }
    if (op.op === "updateBlock") {
      const type =
        added.get(op.blockId) ?? blockTypeOf(original?.blocks, op.blockId);
      if (type === "table") {
        const normalizeRowsField = (
          fields: Record<string, unknown> | undefined,
        ) => {
          if (!fields || !("rows" in fields)) return fields;
          const rows = normalizeRows(fields.rows, tags, syntax);
          return rows === fields.rows ? fields : { ...fields, rows };
        };
        const set = normalizeRowsField(op.set);
        const expect = normalizeRowsField(op.expect);
        if (set === op.set && expect === op.expect) return op;
        changed = true;
        return {
          ...op,
          ...(set ? { set } : {}),
          ...(expect ? { expect } : {}),
        };
      }
      if (type !== "title" && type !== "paragraph") return op;
      const normalizeField = (fields: Record<string, unknown> | undefined) => {
        if (typeof fields?.content !== "string") return fields;
        const normalized = normalizeMergeTagsInHtml(
          fields.content,
          tags,
          syntax,
        );
        return normalized === fields.content
          ? fields
          : { ...fields, content: normalized };
      };
      const set = normalizeField(op.set);
      const expect = normalizeField(op.expect);
      if (set === op.set && expect === op.expect) return op;
      changed = true;
      return { ...op, ...(set ? { set } : {}), ...(expect ? { expect } : {}) };
    }
    if (op.op === "setContent") {
      added.clear();
      // A snapshot without a schemaVersion keeps the document's, which is
      // current here; one that names an older version is migrated like a load.
      // A malformed snapshot, or a version this SDK can't read, is left for
      // the engine to refuse: its refusal is what an AI or remote caller gets.
      if (
        typeof op.content !== "object" ||
        op.content === null ||
        !Array.isArray(op.content.blocks)
      )
        return op;
      let current: TemplateContent;
      try {
        current =
          op.content.schemaVersion === undefined
            ? (op.content as TemplateContent)
            : migrateTemplate(op.content).content;
      } catch (error) {
        if (error instanceof TemplateSchemaVersionError) return op;
        throw error;
      }
      const normalized = normalizeMergeTagMarkup(current, tags, syntax, {
        tableCells:
          op.content.schemaVersion !== undefined ||
          schemaVersion >= CURRENT_SCHEMA_VERSION,
      });
      if (normalized === op.content) return op;
      changed = true;
      return { ...op, content: normalized };
    }
    return op;
  };
  const next = ops.map((op, index) => {
    const normalized = normalizeOne(op);
    if (needsLocaleState) {
      // Fail before returning any batch if either state cannot advance. The
      // collaboration caller reports the error and applies its existing fallback.
      const nextOriginal = advance(original, op, index);
      const nextNormalized = advance(normalizedState, normalized, index);
      original = nextOriginal;
      normalizedState = nextNormalized;
    } else if (op.op === "setContent") {
      // Keep type lookup current without imposing engine validation on the
      // existing markup-only path. Added blocks are tracked in `added`.
      original = op.content as TemplateContent;
    }
    return normalized;
  });

  return changed ? next : (ops as Operation[]);
}
