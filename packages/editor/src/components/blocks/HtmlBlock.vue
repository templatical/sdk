<script setup lang="ts">
import { useI18n } from "../../composables/useI18n";
import type {
  HtmlBlock as HtmlBlockType,
  ViewportSize,
} from "@templatical/types";
import { substituteTextMergeTagSamples } from "@templatical/types";
import {
  HTML_BLOCK_PREVIEW_KEY,
  MERGE_TAGS_KEY,
  NO_MERGE_TAGS,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../../keys";
import { Code, Info } from "@lucide/vue";
import { computed, inject, onBeforeUnmount, ref, watch } from "vue";
import { usePreviewSurface } from "../../composables/usePreviewSurface";

// Preview-only. Stored block content and the MJML export are not rewritten.
// `{%- -%}` is Twig/Liquid whitespace control; the dash is optional on either side.

/**
 * Base styles for the preview document. `max-width: 100%` keeps a wide or
 * centered table inside the email column instead of clipping its left edge.
 * An author `min-width` would beat that cap, and the iframe does not scroll,
 * so tables, cells and images get `min-width: 0 !important`; a declared width
 * wider than the column is capped by `max-width`, a narrower one is kept. Author
 * `margin: 0 auto` is left as written — no negative offset. Nothing sets
 * `overflow: hidden`.
 */
const PREVIEW_BASE_CSS = [
  "html,body{margin:0;padding:0}",
  "*{box-sizing:border-box}",
  "body,body *{max-width:100%;overflow-wrap:anywhere}",
  "table{max-width:100%!important;min-width:0!important}",
  "td,th{min-width:0!important}",
  "img{max-width:100%!important;min-width:0!important;height:auto}",
].join("");

function stripTemplateLogic(html: string): string {
  return stripStatements(html.replace(/\{#-?[\s\S]*?-?#\}/g, ""));
}

/**
 * Drop `{% … %}` / `{%- … -%}`. A non-greedy regex stops at the first `%}`,
 * including one inside a quoted value (`{% set x = "%}" %}`). The closer is
 * the `%}` or `-%}` outside quotes; `\` escapes the next character. An
 * unclosed tag is left in place so the rest of the document is not eaten.
 */
function stripStatements(html: string): string {
  const sigil = "%";
  let out = "";
  let cursor = 0;
  for (let i = 0; i < html.length; i += 1) {
    const open = statementOpenEnd(html, i, sigil);
    if (open < 0) continue;
    const close = statementCloseEnd(html, open, sigil);
    if (close < 0) break;
    out += html.slice(cursor, i);
    cursor = close;
    i = close - 1;
  }
  return out + html.slice(cursor);
}

function statementOpenEnd(html: string, i: number, sigil: string): number {
  if (html[i] !== "{") return -1;
  if (html[i + 1] === sigil) return i + 2;
  if (html[i + 1] === "-" && html[i + 2] === sigil) return i + 3;
  return -1;
}

function statementCloseEnd(html: string, i: number, sigil: string): number {
  let quote: '"' | "'" | null = null;
  for (let j = i; j < html.length; j += 1) {
    const c = html[j];
    if (quote) {
      if (c === "\\") {
        j += 1;
        continue;
      }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === "-" && html[j + 1] === sigil && html[j + 2] === "}") return j + 3;
    if (c === sigil && html[j + 1] === "}") return j + 2;
  }
  return -1;
}

/** True when the stripped preview copy still has text or a visible element. */
function hasVisiblePreviewOutput(html: string): boolean {
  const visible = html.replace(
    /<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi,
    "",
  );
  // Empty tables and pictures paint even with no text. `td`/`th` dimensions
  // are not required — the table element itself is enough.
  if (
    /<(?:img|svg|video|audio|iframe|canvas|object|embed|hr|input|textarea|select|button|math|table|picture)\b/i.test(
      visible,
    )
  ) {
    return true;
  }
  const text = visible
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|&#0*160;|&#x0*a0;/gi, " ");
  return text.trim().length > 0;
}

function toPreviewSrcdoc(fragment: string): string {
  const style = `<style>${PREVIEW_BASE_CSS}</style>`;
  if (/<head[\s>]/i.test(fragment)) {
    return fragment.replace(/<head([^>]*)>/i, `<head$1>${style}`);
  }
  if (/<html[\s>]/i.test(fragment)) {
    return fragment.replace(/<html([^>]*)>/i, `<html$1><head>${style}</head>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${style}</head><body>${fragment}</body></html>`;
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
const showPreview = computed(() => previewEnabled && hasContent.value);

// Blank HTML draws nothing in the email, so the "empty" box is edit-only.
const isPreview = usePreviewSurface();

/**
 * An `html` block reaches no label-resolving component, so its tokens are the
 * one place a raw `{{tag}}` really does render verbatim. In Sample mode they get
 * substituted; a tag with no sample stays a visible token, which is what shows
 * an author a sample is still missing.
 */
const mergeTags = inject(MERGE_TAGS_KEY, NO_MERGE_TAGS);
const useSamples = inject(USE_MERGE_TAG_SAMPLES_KEY, null);
// Strip logic from a copy, then substitute `{{ }}` the same way as before.
// Visibility ignores sample substitution, so an output token whose sample is
// empty stays a preview instead of turning into the logic chip.
const strippedContent = computed(() => stripTemplateLogic(content.value));
const logicOnly = computed(
  () => !hasVisiblePreviewOutput(strippedContent.value),
);
const previewBody = computed(() =>
  useSamples?.value
    ? substituteTextMergeTagSamples(strippedContent.value, mergeTags.value)
    : strippedContent.value,
);
const srcdoc = computed(() => toPreviewSrcdoc(previewBody.value));

// --- Sandboxed-iframe live preview ----------------------------------------
// The preview copy renders with scripting disabled
// (`sandbox="allow-same-origin"`, no `allow-scripts`), so nothing in it can
// execute and its styles can't escape the frame. `allow-same-origin` — without
// `allow-scripts` — is what lets the parent read `contentDocument` to size the
// frame to its content; there's no script inside to abuse the same origin.
// The frame is a picture of the HTML and takes no pointer events. The block
// wrapper receives click, hover, and drag so the block can be selected.
const iframeRef = ref<HTMLIFrameElement | null>(null);
const height = ref(60);
let resizeObserver: ResizeObserver | null = null;
let measuring = false;

// `documentElement.scrollHeight` is at least the iframe's current pixel
// height, so a stale height can never shrink. Zero the frame before each
// read, and again when `srcdoc` changes, so the new document lays out short.
function measure(): void {
  if (measuring) return;
  const iframe = iframeRef.value;
  const doc = iframe?.contentDocument;
  if (!iframe || !doc) return;
  measuring = true;
  try {
    iframe.style.height = "0px";
    const next = Math.max(
      doc.body?.scrollHeight ?? 0,
      doc.documentElement?.scrollHeight ?? 0,
    );
    height.value = next;
    iframe.style.height = `${next}px`;
  } finally {
    measuring = false;
  }
}

watch(srcdoc, () => {
  height.value = 0;
  const iframe = iframeRef.value;
  if (iframe) iframe.style.height = "0px";
});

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
watch([showPreview, logicOnly], ([preview, logic]) => {
  if (!preview || logic) {
    resizeObserver?.disconnect();
    resizeObserver = null;
  }
});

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
