import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Prose with every run of whitespace as one space, so a rewrap keeps passing. */
const prose = (text: string) => text.replace(/\s+/g, " ");

const annotations = readFileSync(
  resolve(import.meta.dirname, "../reference/annotations.md"),
  "utf8",
);
const live = readFileSync(
  resolve(import.meta.dirname, "../reference/live.md"),
  "utf8",
);
const edit = readFileSync(
  resolve(import.meta.dirname, "../reference/edit.md"),
  "utf8",
);
const build = readFileSync(
  resolve(import.meta.dirname, "../reference/build.md"),
  "utf8",
);
const failureModes = readFileSync(
  resolve(import.meta.dirname, "../reference/failure-modes.md"),
  "utf8",
);
const validate = readFileSync(
  resolve(import.meta.dirname, "../reference/validate.md"),
  "utf8",
);
const workingFiles = readFileSync(
  resolve(import.meta.dirname, "../reference/working-files.md"),
  "utf8",
);

describe("live annotation instructions", () => {
  it("tells the agent to consume notes only on the apply path", () => {
    expect(annotations).toContain("--consume-annotations");
    expect(annotations).toContain("parentBlockId");
    expect(annotations).toContain("N notes are still waiting in the browser.");
    expect(annotations).not.toContain("live wait");
  });

  it("stops telling the agent that every reload clears notes", () => {
    expect(live).not.toContain("clears `annotations`");
    expect(live).toContain("leaves notes in place");
    expect(live).toContain("--consume-annotations");
  });
});

// The bridge never writes the browser's copy to disk, and `edit` and
// `live reload` both read the working file. Keeping the browser version is
// therefore a write the agent makes, or `live reload` pushes the old file over
// the edits the user chose to keep.
describe("keeping the browser copy writes it to the working file", () => {
  it("writes `content` to the working file on the browser-version path", () => {
    const branch = /\*\*Browser version\*\*[\s\S]*?(?=- \*\*Replace)/.exec(
      live,
    )?.[0];
    expect(branch).toBeDefined();
    expect(branch).toContain("to `.templatical/<name>.json`");
  });

  it("writes `content` to the working file before applying notes", () => {
    const step1 = /^1\. The browser copy is the base[\s\S]*?(?=^2\.)/m.exec(
      annotations,
    )?.[0];
    expect(step1).toBeDefined();
    expect(prose(step1 ?? "")).toContain(
      "to `.templatical/<name>.json` before any edit",
    );
  });

  it("does not promise that an operation alone keeps browser edits", () => {
    expect(prose(edit)).not.toContain("composes on top of it");
    expect(edit).toContain("`edit` reads the working file, never the browser.");
  });
});

// `validate` reads a file. A regenerated document for an existing file is
// validated as a draft, so an invalid one never replaces what the browser shows.
describe("a rebuild is validated before it replaces the working file", () => {
  it("validates the draft path in live mode, not the active file", () => {
    expect(live).toContain("validate .templatical/drafts/<name>.json --json");
    expect(live).not.toContain("validate .templatical/<name>.json --json");
  });

  it("states the draft rule where validate and working files look", () => {
    expect(workingFiles).toContain("`.templatical/drafts/<name>.json`");
    expect(validate).toContain("`.templatical/drafts/`");
    expect(validate).not.toContain("before writing any template to disk");
  });
});

describe("build mode and edit follow the draft rule", () => {
  it("sends a rebuild of an existing template through a draft", () => {
    expect(build).toContain("`.templatical/drafts/<name>.json`");
    // The rebuild validates the draft itself, not the working file.
    expect(build).toContain("validate .templatical/drafts/<name>.json --json");
  });

  it("says edit checks structure only and leaves lint to validate", () => {
    expect(prose(workingFiles)).toContain("It doesn't run the quality lint");
    expect(prose(workingFiles)).not.toContain(
      "because it validates before it writes",
    );
  });
});

// A transformed ancestor is two problems: a stacking context and a containing
// block. Only mounting outside or removing the property fixes the drag ghost.
describe("trapped position: fixed keeps its two fixes apart", () => {
  it("never offers z-index as the drag-ghost fix", () => {
    expect(failureModes).toContain("no z-index fixes that");
    expect(failureModes).toContain(
      "**Containing block** (`transform`, `filter`, `backdrop-filter`,",
    );
    expect(failureModes).toContain(
      "off the container itself and every ancestor",
    );
    expect(failureModes).toContain(
      "raise the stacking context that traps them",
    );
  });
});
