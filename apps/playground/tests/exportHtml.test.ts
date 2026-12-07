import { describe, expect, it } from "vitest";
import { createExportHtml } from "../src/host/exportHtml";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** An editor whose every `toHtml()` waits for the test to answer it. */
function pendingEditor() {
  const requests: Array<ReturnType<typeof deferred<string>>> = [];
  const options: Array<{ locale?: string }> = [];
  return {
    requests,
    options,
    editor: {
      getLocale: () => "de",
      toHtml: (passed: { locale?: string }) => {
        options.push(passed);
        const request = deferred<string>();
        requests.push(request);
        return request.promise;
      },
    },
  };
}

describe("Export dialog HTML compile", () => {
  it("compiles again for a new opening and drops the earlier opening's result", async () => {
    const { editor, requests } = pendingEditor();
    const state = createExportHtml(
      () => editor,
      () => [],
    );

    state.reset();
    const first = state.compile();
    // Closed, template edited, reopened while the first compile still runs.
    state.reset();
    const second = state.compile();
    expect(requests).toHaveLength(2);

    requests[0].resolve("<html>A</html>");
    await first;
    expect(state.html.value).toBe("");
    expect(state.loading.value).toBe(true);

    requests[1].resolve("<html>B</html>");
    await second;
    expect(state.html.value).toBe("<html>B</html>");
    expect(state.loading.value).toBe(false);
  });

  it("drops an earlier opening's failure", async () => {
    const { editor, requests } = pendingEditor();
    const state = createExportHtml(
      () => editor,
      () => ["old warning"],
    );

    state.reset();
    const first = state.compile();
    state.reset();
    const second = state.compile();

    requests[0].reject(new Error("A failed"));
    await first;
    expect(state.error.value).toBe("");

    requests[1].resolve("<html>B</html>");
    await second;
    expect(state.error.value).toBe("");
    expect(state.mjmlErrors.value).toEqual(["old warning"]);
  });

  it("compiles once per opening and reports the current opening's failure", async () => {
    const { editor, requests, options } = pendingEditor();
    const state = createExportHtml(
      () => editor,
      () => [],
    );

    const opening = state.reset();
    const first = state.compile();
    void state.compile();
    expect(requests).toHaveLength(1);
    expect(options).toEqual([{ locale: "de" }]);
    expect(state.isCurrent(opening)).toBe(true);

    requests[0].reject(new Error("MJML broke"));
    await first;
    expect(state.error.value).toBe("MJML broke");
    expect(state.loading.value).toBe(false);
  });
});
