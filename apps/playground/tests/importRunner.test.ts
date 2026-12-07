import { describe, expect, it, vi } from "vitest";
import type { TemplateContent } from "@templatical/types";
import type { ImportResult } from "../src/host/importConvert";
import { createImportRunner } from "../src/host/importRunner";
import type { ImportKind } from "../src/scenes/import/shared";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function resultOf(label: string): ImportResult {
  return {
    content: { label } as unknown as TemplateContent,
    report: { entries: [], summary: { total: 1 } },
  } as unknown as ImportResult;
}

/** A panel whose importer and editor the test switches, like a scene change. */
function panel() {
  const scene = {
    kind: "unlayer" as ImportKind,
    editor: { setContent: vi.fn() },
  };
  const conversions: Array<{
    kind: ImportKind;
    raw: string;
    answer: ReturnType<typeof deferred<ImportResult>>;
  }> = [];
  const samples: Array<{
    kind: ImportKind;
    answer: ReturnType<typeof deferred<string>>;
  }> = [];
  const runner = createImportRunner({
    kind: () => scene.kind,
    emptyError: () => "Paste something",
    editor: () => scene.editor,
    convert: (kind, raw) => {
      const answer = deferred<ImportResult>();
      conversions.push({ kind, raw, answer });
      return answer.promise;
    },
    loadSample: (kind) => {
      const answer = deferred<string>();
      samples.push({ kind, answer });
      return answer.promise;
    },
  });
  /** What `SceneHost` does when the visitor opens another importer. */
  function switchTo(kind: ImportKind) {
    scene.kind = kind;
    scene.editor = { setContent: vi.fn() };
    runner.reset();
    runner.invalidate();
  }
  return { scene, runner, conversions, samples, switchTo };
}

describe("import panel runner", () => {
  it("converts the box and puts the result in the editor", async () => {
    const { scene, runner, conversions } = panel();
    runner.source.value = '{"body":{}}';

    const done = runner.runConvert();
    conversions[0].answer.resolve(resultOf("unlayer"));
    await done;

    expect(conversions[0].kind).toBe("unlayer");
    expect(scene.editor.setContent).toHaveBeenCalledWith({ label: "unlayer" });
    expect(runner.open.value).toBe(false);
    expect(runner.converting.value).toBe(false);
  });

  it("drops a conversion that finishes after the scene changed", async () => {
    const { scene, runner, conversions, switchTo } = panel();
    const oldEditor = scene.editor;
    runner.source.value = '{"body":{}}';

    const done = runner.runConvert();
    switchTo("html");
    const newEditor = scene.editor;
    conversions[0].answer.resolve(resultOf("unlayer"));
    await done;

    expect(oldEditor.setContent).not.toHaveBeenCalled();
    expect(newEditor.setContent).not.toHaveBeenCalled();
    expect(runner.report.value).toBe(null);
    expect(runner.open.value).toBe(true);
    expect(runner.converting.value).toBe(false);
  });

  it("drops a sample that loads after the scene changed, so it never reaches the new importer", async () => {
    const { runner, samples, conversions, switchTo } = panel();

    const done = runner.trySample();
    switchTo("html");
    samples[0].answer.resolve('{"body":{"rows":[]}}');
    await done;

    expect(samples[0].kind).toBe("unlayer");
    expect(runner.source.value).toBe("");
    expect(conversions).toHaveLength(0);
  });

  it("drops a file read that finishes after the scene changed", async () => {
    const { runner, conversions, switchTo } = panel();
    const read = deferred<string>();

    const done = runner.fillAndConvert(read.promise);
    switchTo("html");
    read.resolve('{"body":{}}');
    await done;

    expect(runner.source.value).toBe("");
    expect(conversions).toHaveLength(0);
  });

  it("reports an empty box and a failed conversion", async () => {
    const editor = { setContent: vi.fn() };
    const runner = createImportRunner({
      kind: () => "unlayer",
      emptyError: () => "Paste something",
      editor: () => editor,
      convert: async () => {
        throw new Error("Not Unlayer JSON");
      },
      loadSample: async () => "",
    });

    await runner.runConvert();
    expect(runner.error.value).toBe("Paste something");

    runner.source.value = "not json";
    await runner.runConvert();
    expect(runner.error.value).toBe("Not Unlayer JSON");
    expect(runner.converting.value).toBe(false);
    expect(editor.setContent).not.toHaveBeenCalled();
  });
});

describe("import panel loading state", () => {
  it("stops loading when only the editor changes mid-conversion, and drops the result", async () => {
    const { scene, runner, conversions } = panel();
    const oldEditor = scene.editor;
    runner.source.value = '{"body":{}}';

    const done = runner.runConvert();
    expect(runner.converting.value).toBe(true);
    // The editor remounts on the same scene.
    scene.editor = { setContent: vi.fn() };
    runner.invalidate();
    expect(runner.converting.value).toBe(false);

    conversions[0].answer.resolve(resultOf("unlayer"));
    await done;
    expect(oldEditor.setContent).not.toHaveBeenCalled();
    expect(scene.editor.setContent).not.toHaveBeenCalled();
    expect(runner.converting.value).toBe(false);
  });

  it("stops loading when an empty file replaces a running conversion", async () => {
    const { runner, conversions } = panel();
    runner.source.value = '{"body":{}}';

    const done = runner.runConvert();
    await runner.fillAndConvert(Promise.resolve("   "));

    expect(runner.converting.value).toBe(false);
    expect(runner.error.value).toBe("Paste something");

    conversions[0].answer.resolve(resultOf("unlayer"));
    await done;
    expect(runner.converting.value).toBe(false);
    expect(runner.error.value).toBe("Paste something");
  });
});
