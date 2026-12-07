import { ref } from "vue";

/** The part of the editor the Export dialog renders with. */
export interface ExportSource {
  toMjml(options: { locale?: string }): Promise<string>;
  toHtml(options: { locale?: string }): Promise<string>;
  getLocale(): string;
}

/**
 * The Export dialog's MJML render and HTML compile. Each opening starts a new
 * generation, so a render or compile still running from an earlier opening
 * (of an older template) neither blocks this one nor lands in it.
 */
export function createExportOutput(
  getEditor: () => ExportSource | null,
  getWarnings: () => readonly string[],
) {
  const mjml = ref("");
  const html = ref("");
  const loading = ref(false);
  const error = ref("");
  const mjmlErrors = ref<string[]>([]);
  let generation = 0;
  let compiling: number | null = null;

  /** Starts a new opening; returns its generation. */
  function reset(): number {
    generation++;
    compiling = null;
    html.value = "";
    loading.value = false;
    error.value = "";
    mjmlErrors.value = [];
    return generation;
  }

  function isCurrent(opening: number): boolean {
    return opening === generation;
  }

  async function compile(): Promise<void> {
    const editor = getEditor();
    if (!editor || html.value || compiling === generation) return;
    const opening = generation;
    compiling = opening;
    loading.value = true;
    error.value = "";
    mjmlErrors.value = [];
    try {
      const compiled = await editor.toHtml({ locale: editor.getLocale() });
      if (opening !== generation) return;
      html.value = compiled;
      mjmlErrors.value = [...getWarnings()];
    } catch (e) {
      if (opening !== generation) return;
      error.value = e instanceof Error ? e.message : String(e);
    } finally {
      if (opening === generation) {
        loading.value = false;
        compiling = null;
      }
    }
  }

  /** A new opening: render the MJML, then compile the HTML from it. */
  async function open(): Promise<void> {
    const editor = getEditor();
    if (!editor) return;
    const opening = reset();
    const rendered = await editor.toMjml({ locale: editor.getLocale() });
    if (opening !== generation) return;
    mjml.value = rendered;
    void compile();
  }

  return {
    mjml,
    html,
    loading,
    error,
    mjmlErrors,
    reset,
    isCurrent,
    compile,
    open,
  };
}
