<script setup lang="ts">
import { useI18n } from "../../composables/useI18n";
import type {
  HtmlBlock as HtmlBlockType,
  SyntaxPreset,
  ViewportSize,
} from "@templatical/types";
import {
  builtInPresetOf,
  scanSyntaxMatches,
  substituteTextMergeTagSamples,
  SYNTAX_PRESETS,
} from "@templatical/types";
import {
  HTML_BLOCK_PREVIEW_KEY,
  MERGE_TAGS_KEY,
  MERGE_TAG_SYNTAX_KEY,
  NO_MERGE_TAGS,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../../keys";
import { Code, Info } from "@lucide/vue";
import { computed, inject, onBeforeUnmount, ref, watch } from "vue";
import { usePreviewSurface } from "../../composables/usePreviewSurface";

// Preview-only. Stored block content and the MJML export are not rewritten.

/**
 * Base styles for the preview document. `max-width: 100%` keeps a wide or
 * centered table inside the email column instead of clipping its left edge.
 * An author `min-width` would beat that cap, and the iframe does not scroll,
 * so tables, cells and images get `min-width: 0 !important`; a declared width
 * wider than the column is capped by `max-width`, a narrower one is kept. Author
 * `margin: 0 auto` is left as written — no negative offset. Nothing sets
 * `overflow: hidden`. A body formatting context keeps paragraph margins in
 * its measured height.
 */
const PREVIEW_BASE_CSS = [
  "html,body{margin:0;padding:0}",
  "body{display:flow-root}",
  "*{box-sizing:border-box}",
  "body,body *{max-width:100%;overflow-wrap:anywhere}",
  "table{max-width:100%!important;min-width:0!important}",
  "td,th{min-width:0!important}",
  "img{max-width:100%!important;min-width:0!important;height:auto}",
].join("");

const HTML_PREVIEW_MAX_CHARS = 100_000;

type PreviewToken = { index: number; value: string; kind: "value" | "logic" };

function nextSyntaxMatch(
  html: string,
  syntax: SyntaxPreset,
  kind: "value" | "logic",
  from: number,
): { index: number; value: string } | null {
  if (builtInPresetOf(syntax))
    return scanSyntaxMatches(html, syntax, kind, from, 1)[0] ?? null;
  const configured = syntax[kind];
  const pattern = new RegExp(
    configured.source,
    `${configured.flags.replace(/[gy]/g, "")}g`,
  );
  pattern.lastIndex = from;
  const match = pattern.exec(html);
  return match ? { index: match.index, value: match[0] } : null;
}

/** Liquid's closer may occur in a quoted argument; other syntaxes use their configured regex. */
function nextLogic(
  html: string,
  syntax: SyntaxPreset,
  from: number,
  failedLiquidEnds: Uint8Array,
): PreviewToken | null {
  if (builtInPresetOf(syntax) !== "liquid") {
    const match = nextSyntaxMatch(html, syntax, "logic", from);
    return match ? { ...match, kind: "logic" } : null;
  }
  let index = html.indexOf("{%", from);
  while (index >= 0) {
    const end = liquidLogicEnd(html, index + 2, failedLiquidEnds);
    if (end < 0) return null;
    const value = html.slice(index, end);
    if (/^\{%-?\s*\w/.test(value)) return { index, value, kind: "logic" };
    index = html.indexOf("{%", end);
  }
  return null;
}

function liquidLogicEnd(
  html: string,
  from: number,
  failed: Uint8Array,
): number {
  let quote: '"' | "'" | null = null;
  const visited: number[] = [];
  for (let i = from; i < html.length; i += 1) {
    // A later opener can reach this position with a different quote state.
    const state = quote === null ? 0 : quote === "'" ? 1 : 2;
    if (failed[i] & (1 << state)) break;
    visited.push(i * 3 + state);
    const char = html[i];
    if (quote) {
      if (char === "\\") {
        i += 1;
      } else if (char === quote) {
        quote = null;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (html.startsWith("%}", i)) {
      return i + 2;
    }
  }
  // Every failed state is now reusable by later opener scans in this block.
  for (const encoded of visited)
    failed[Math.floor(encoded / 3)] |= 1 << (encoded % 3);
  return -1;
}

function stripTemplateLogic(html: string, syntax: SyntaxPreset): string {
  let out = "";
  let cursor = 0;
  const liquid = builtInPresetOf(syntax) === "liquid";
  const mailchimp = builtInPresetOf(syntax) === "mailchimp";
  const failedLiquidEnds = new Uint8Array(html.length);
  let pendingValue: { index: number; value: string } | null | undefined;
  let pendingLogic: PreviewToken | null | undefined;
  while (cursor < html.length) {
    if (pendingValue === undefined)
      pendingValue = nextSyntaxMatch(html, syntax, "value", cursor);
    const value = pendingValue;
    if (pendingLogic === undefined)
      pendingLogic = nextLogic(html, syntax, cursor, failedLiquidEnds);
    // Handlebars logic wins a tie; Mailchimp value tokens must win their tie.
    const token =
      pendingLogic &&
      (!value ||
        pendingLogic.index < value.index ||
        (pendingLogic.index === value.index && !mailchimp))
        ? pendingLogic
        : value
          ? { ...value, kind: "value" as const }
          : null;
    if (!token) break;
    if (token.value.length === 0) {
      const unicode =
        syntax[token.kind].flags.includes("u") ||
        syntax[token.kind].flags.includes("v");
      const codePointLength =
        unicode && (html.codePointAt(token.index) ?? 0) > 0xffff ? 2 : 1;
      const nextCursor = Math.max(cursor + 1, token.index + codePointLength);
      out += html.slice(cursor, nextCursor);
      cursor = nextCursor;
      if (pendingValue && pendingValue.index < cursor) pendingValue = undefined;
      if (pendingLogic && pendingLogic.index < cursor) pendingLogic = undefined;
      continue;
    }
    if (token.kind === "value") {
      out += html.slice(cursor, token.index + token.value.length);
      cursor = token.index + token.value.length;
      if (pendingValue && pendingValue.index < cursor) pendingValue = undefined;
      if (pendingLogic && pendingLogic.index < cursor) pendingLogic = undefined;
      if (pendingLogic === null && liquid && token.value.includes("{%"))
        pendingLogic = undefined;
      continue;
    }
    pendingLogic = undefined;
    out += html.slice(cursor, token.index);
    cursor = token.index + token.value.length;
    if (pendingValue && pendingValue.index < cursor) pendingValue = undefined;
    if (liquid && /^\{%-?\s*comment\s*-?%\}$/.test(token.value)) {
      let depth = 1;
      let index = html.indexOf("{%", cursor);
      while (depth > 0) {
        if (index < 0) break;
        const end = liquidLogicEnd(html, index + 2, failedLiquidEnds);
        if (end < 0) {
          index = html.indexOf("{%", index + 2);
          continue;
        }
        const tag = html.slice(index, end);
        if (/^\{%-?\s*comment\s*-?%\}$/.test(tag)) depth += 1;
        if (/^\{%-?\s*endcomment\s*-?%\}$/.test(tag)) depth -= 1;
        cursor = end;
        index = html.indexOf("{%", end);
      }
      if (depth > 0) cursor = html.length;
      if (pendingValue && pendingValue.index < cursor) pendingValue = undefined;
    } else if (liquid && /^\{%-?\s*raw\s*-?%\}$/.test(token.value)) {
      const end = /\{%-?\s*endraw\s*-?%\}/g;
      end.lastIndex = cursor;
      const closing = end.exec(html);
      out += html.slice(cursor, closing?.index ?? html.length);
      cursor = closing ? closing.index + closing[0].length : html.length;
      if (pendingValue && pendingValue.index < cursor) pendingValue = undefined;
    }
  }
  return out + html.slice(cursor);
}

function parsePreview(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

/** True when the parsed body still has text or an element that can paint. */
function hasVisiblePreviewOutput(doc: Document): boolean {
  const body = doc.body.cloneNode(true) as HTMLElement;
  body
    .querySelectorAll("script,style,template,title")
    .forEach((node) => node.remove());
  if (body.textContent?.trim()) return true;
  if (
    body.querySelector(
      "img,table,svg,hr,video,picture,canvas,iframe,input,button,audio,object,embed,textarea,select,math",
    )
  )
    return true;
  return [body, ...body.querySelectorAll<HTMLElement>("[style]")].some(
    (element) => {
      const style = element.style;
      let background = false;
      let hasSize = false;
      for (let i = 0; i < style.length; i += 1) {
        const property = style.item(i);
        const value = style.getPropertyValue(property).trim();
        if (!value || value === "none" || value === "transparent") continue;
        if (property.startsWith("background")) background = true;
        if (
          ["height", "width", "min-height", "min-width"].includes(property) ||
          property.startsWith("padding")
        )
          hasSize = true;
      }
      const visibleBorder = ["top", "right", "bottom", "left"].some((side) => {
        const width = style.getPropertyValue(`border-${side}-width`);
        const kind = style.getPropertyValue(`border-${side}-style`);
        const color = style.getPropertyValue(`border-${side}-color`);
        return (
          width !== "" &&
          !/^(?:0(?:px)?|none)$/.test(width) &&
          kind !== "none" &&
          kind !== "hidden" &&
          color !== "transparent"
        );
      });
      return visibleBorder || (background && hasSize);
    },
  );
}

function toPreviewSrcdoc(doc: Document): string {
  for (const element of doc.querySelectorAll<HTMLElement>("table,td,th,img")) {
    if (element.style.getPropertyPriority("min-width") === "important")
      element.style.setProperty("min-width", "0px", "important");
    if (
      element.matches("table,img") &&
      element.style.getPropertyPriority("max-width") === "important"
    ) {
      const maximum = element.style.getPropertyValue("max-width").trim();
      element.style.setProperty(
        "max-width",
        maximum === "none" ? "100%" : `min(100%, ${maximum})`,
        "important",
      );
    }
  }
  const style = doc.createElement("style");
  style.textContent = PREVIEW_BASE_CSS;
  doc.head.prepend(style);
  return `<!DOCTYPE html>${doc.documentElement.outerHTML}`;
}

const props = defineProps<{
  block: HtmlBlockType;
  viewport: ViewportSize;
}>();

const { t } = useI18n();

// Opt-in via `config.htmlBlockPreview` (default off → static placeholder).
const previewEnabled = inject(HTML_BLOCK_PREVIEW_KEY, false);

// Stored content can omit content or hold a non-string. Both are empty.
const content = computed(() =>
  typeof props.block.content === "string" ? props.block.content : "",
);
const hasContent = computed(() => content.value.trim().length > 0);
const showPreview = computed(
  () =>
    previewEnabled &&
    hasContent.value &&
    content.value.length <= HTML_PREVIEW_MAX_CHARS,
);

// Blank HTML draws nothing in the email, so the "empty" box is edit-only.
const isPreview = usePreviewSurface();

/**
 * An `html` block reaches no label-resolving component, so its tokens are the
 * one place a raw `{{tag}}` really does render verbatim. In Sample mode they get
 * substituted; a tag with no sample stays a visible token, which is what shows
 * an author a sample is still missing.
 */
const mergeTags = inject(MERGE_TAGS_KEY, NO_MERGE_TAGS);
const configuredSyntax = inject(MERGE_TAG_SYNTAX_KEY, null);
const syntax = configuredSyntax ?? SYNTAX_PRESETS.liquid;
const useSamples = inject(USE_MERGE_TAG_SAMPLES_KEY, null);
// Strip logic from a copy, then substitute `{{ }}` the same way as before.
// Visibility ignores sample substitution, so an output token whose sample is
// empty stays a preview instead of turning into the logic chip.
const strippedContent = computed(() =>
  stripTemplateLogic(content.value, syntax),
);
const strippedDocument = computed(() => parsePreview(strippedContent.value));
const logicOnly = computed(
  () => !hasVisiblePreviewOutput(strippedDocument.value),
);
const previewBody = computed(() =>
  useSamples?.value
    ? substituteTextMergeTagSamples(strippedContent.value, mergeTags.value)
    : strippedContent.value,
);
const srcdoc = computed(() => toPreviewSrcdoc(parsePreview(previewBody.value)));

// --- Sandboxed-iframe live preview ----------------------------------------
// The preview copy renders with scripting disabled
// (`sandbox="allow-same-origin"`, no `allow-scripts`), so nothing in it can
// execute and its styles can't escape the frame. `allow-same-origin` — without
// `allow-scripts` — is what lets the parent read `contentDocument` to size the
// frame to its content; there's no script inside to abuse the same origin.
// The frame is a picture of the HTML and takes no pointer events. The block
// wrapper receives click, hover, and drag so the block can be selected.
const iframeRef = ref<HTMLIFrameElement | null>(null);
const START_HEIGHT = 60;
const height = ref(START_HEIGHT);
let resizeObserver: ResizeObserver | null = null;
let measuring = false;

// The root scroll height has a viewport-height floor. Use body height when
// that floor is reached, so short content can shrink without collapsing the
// viewport and hiding content behind height-dependent media queries.
function measure(): void {
  if (measuring) return;
  const iframe = iframeRef.value;
  const doc = iframe?.contentDocument;
  if (!iframe || !doc) return;
  measuring = true;
  try {
    const viewportHeight =
      iframe.clientHeight || parseFloat(iframe.style.height) || height.value;
    const bodyHeight = doc.body?.scrollHeight ?? 0;
    const rootHeight = doc.documentElement?.scrollHeight ?? 0;
    const next =
      rootHeight > viewportHeight
        ? Math.max(bodyHeight, rootHeight)
        : bodyHeight;
    height.value = next;
    iframe.style.height = `${next}px`;
  } finally {
    measuring = false;
  }
}

watch(
  () => (showPreview.value ? srcdoc.value : ""),
  () => {
    height.value = START_HEIGHT;
    const iframe = iframeRef.value;
    if (iframe) iframe.style.height = `${START_HEIGHT}px`;
  },
);

function onIframeLoad(): void {
  // Each `srcdoc` change loads a fresh document, so re-attach the observer to
  // the new document's root to catch late reflow (e.g. images loading in).
  resizeObserver?.disconnect();
  resizeObserver = null;
  measure();
  const root = iframeRef.value?.contentDocument?.documentElement;
  if (root && typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(root);
  }
}

// Tear the observer down when the iframe goes away (preview off, or a
// logic-only block replacing it) so a later re-enable doesn't keep measuring
// a detached document.
watch(
  () => [showPreview.value, showPreview.value && logicOnly.value],
  ([preview, logic]) => {
    if (!preview || logic) {
      resizeObserver?.disconnect();
      resizeObserver = null;
    }
  },
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div v-if="hasContent || !isPreview" class="tpl:w-full">
    <iframe
      v-if="showPreview && !logicOnly"
      ref="iframeRef"
      :srcdoc="srcdoc"
      sandbox="allow-same-origin"
      :title="t.html.preview"
      class="tpl:block tpl:w-full tpl:border-0 tpl:pointer-events-none"
      :style="{ height: `${height}px` }"
      @load="onIframeLoad"
    />
    <div
      v-else-if="showPreview && logicOnly"
      data-testid="html-logic-placeholder"
      class="tpl:flex tpl:w-full tpl:justify-center"
    >
      <span
        class="tpl:inline-flex tpl:max-w-full tpl:items-center tpl:gap-1 tpl:rounded-full tpl:border tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-hover)] tpl:px-2 tpl:py-0.5 tpl:text-xs tpl:leading-5 tpl:text-[var(--tpl-text-muted)]"
      >
        <Info :size="12" class="tpl:shrink-0" aria-hidden="true" />
        {{ t.html.logicOnly }}
      </span>
    </div>
    <div
      v-else
      class="tpl:flex tpl:box-border tpl:min-h-[80px] tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border tpl:border-dashed tpl:py-4 tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-hover)]"
    >
      <Code :size="24" class="tpl:text-[var(--tpl-text-dim)]" />
      <span
        v-if="hasContent"
        class="tpl:text-sm tpl:text-[var(--tpl-text-muted)]"
      >
        {{ t.html.preview }}
      </span>
      <span v-else class="tpl:text-sm tpl:text-[var(--tpl-text-dim)]">
        {{ t.html.empty }}
      </span>
    </div>
  </div>
</template>
