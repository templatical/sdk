import { ref, shallowRef } from "vue";
import type { ImportKind } from "@/scenes/import/shared";
import type { ImportResult } from "@/host/importConvert";

export interface ImportRunnerDeps {
  /** The importer the panel shows now. */
  kind: () => ImportKind | undefined;
  /** The message for an empty box, or undefined when there is no importer. */
  emptyError: () => string | undefined;
  editor: () => { setContent(content: ImportResult["content"]): void } | null;
  convert: (kind: ImportKind, raw: string) => Promise<ImportResult>;
  loadSample: (kind: ImportKind) => Promise<string>;
}

/**
 * The import panel's work: fill the box (paste, sample or file), convert it
 * and put the result in the editor. Every load and conversion belongs to one
 * operation; a scene or editor change invalidates it, so a late sample, file
 * read or conversion never lands in the importer or editor that replaced it.
 */
export function createImportRunner(deps: ImportRunnerDeps) {
  const source = ref("");
  const error = ref("");
  const open = ref(true);
  const converting = ref(false);
  const report = shallowRef<ImportResult["report"] | null>(null);
  const reportOpen = ref(false);
  let operation = 0;

  /**
   * Starts a new operation. The one it replaces stops loading here, since its
   * own completion is guarded and will never clear `converting`.
   */
  function begin(): number {
    operation++;
    converting.value = false;
    return operation;
  }

  function invalidate(): void {
    begin();
  }

  /** A new scene: drop pending work and start over with an empty box. */
  function reset(): void {
    invalidate();
    source.value = "";
    error.value = "";
    open.value = true;
    report.value = null;
    reportOpen.value = false;
  }

  async function convertAs(op: number): Promise<void> {
    const current = deps.kind();
    const emptyError = deps.emptyError();
    if (!current || emptyError === undefined) return;
    const raw = source.value.trim();
    if (!raw) {
      error.value = emptyError;
      return;
    }
    const editor = deps.editor();
    if (!editor) return;
    error.value = "";
    converting.value = true;
    try {
      const result = await deps.convert(current, raw);
      if (op !== operation) return;
      editor.setContent(result.content);
      report.value = result.report;
      reportOpen.value = false;
      open.value = false;
    } catch (err) {
      if (op !== operation) return;
      error.value = err instanceof Error ? err.message : String(err);
    } finally {
      if (op === operation) converting.value = false;
    }
  }

  function runConvert(): Promise<void> {
    return convertAs(begin());
  }

  /** Fill the box from `read`, then convert, unless something replaced it. */
  async function fillAndConvert(read: Promise<string>): Promise<void> {
    const op = begin();
    const text = await read;
    if (op !== operation) return;
    source.value = text;
    await convertAs(op);
  }

  /** One click from an empty box to a converted email: fill it, then import. */
  function trySample(): Promise<void> {
    const current = deps.kind();
    if (!current) return Promise.resolve();
    return fillAndConvert(deps.loadSample(current));
  }

  return {
    source,
    error,
    open,
    converting,
    report,
    reportOpen,
    invalidate,
    reset,
    runConvert,
    trySample,
    fillAndConvert,
  };
}
