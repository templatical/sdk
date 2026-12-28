import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args";
import { UsageError } from "../src/cli/io";

describe("parseArgs", () => {
  it("reads the command and positionals", () => {
    const a = parseArgs(["validate", ".templatical/x.json"]);
    expect(a.command).toBe("validate");
    expect(a.positional).toEqual([".templatical/x.json"]);
    expect(a.json).toBe(false);
  });

  it("treats --json as a mode, not a positional", () => {
    const a = parseArgs(["validate", "x.json", "--json"]);
    expect(a.json).toBe(true);
    expect(a.positional).toEqual(["x.json"]);
  });

  it("reads value flags and their values", () => {
    const a = parseArgs([
      "render",
      "x.json",
      "--format",
      "html",
      "-o",
      "out.html",
    ]);
    expect(a.flags.format).toBe("html");
    expect(a.flags.o).toBe("out.html");
  });

  it("reads boolean flags as true", () => {
    const a = parseArgs(["live", "--no-open"]);
    expect(a.flags["no-open"]).toBe(true);
  });

  it("keeps a subcommand as a positional so `live reload` dispatches", () => {
    const a = parseArgs(["live", "reload"]);
    expect(a.command).toBe("live");
    expect(a.positional).toEqual(["reload"]);
  });

  it("supports --flag=value", () => {
    expect(parseArgs(["render", "x.json", "--format=mjml"]).flags.format).toBe(
      "mjml",
    );
  });

  it("returns no command for an empty argv", () => {
    expect(parseArgs([]).command).toBeUndefined();
  });

  it("rejects a value flag that has no operand", () => {
    expect(() =>
      parseArgs(["edit", "template.json", "--ops", "operations.json", "--cwd"]),
    ).toThrow(new UsageError("--cwd needs a value."));
    expect(() =>
      parseArgs(["edit", "template.json", "--ops", "operations.json", "--op"]),
    ).toThrow(new UsageError("--op needs a value."));
    expect(() =>
      parseArgs(["edit", "template.json", "--op", "{}", "--ops"]),
    ).toThrow(new UsageError("--ops needs a value."));
  });

  it("keeps the default when a value flag is absent", () => {
    const args = parseArgs([
      "edit",
      "template.json",
      "--ops",
      "operations.json",
    ]);
    expect(args.flags.cwd).toBeUndefined();
    expect(args.flags.op).toBeUndefined();
    expect(args.flags.ops).toBe("operations.json");
  });

  it("rejects an empty value for every flag that takes one", () => {
    expect(() => parseArgs(["schema", "--out="])).toThrow(
      new UsageError("--out needs a value."),
    );
    expect(() => parseArgs(["schema", "--out", ""])).toThrow(
      new UsageError("--out needs a value."),
    );
    expect(() => parseArgs(["render", "x.json", "-o="])).toThrow(
      new UsageError("-o needs a value."),
    );
    expect(() => parseArgs(["edit", "t.json", "--cwd="])).toThrow(
      new UsageError("--cwd needs a value."),
    );
    expect(() => parseArgs(["render", "x.json", "--format="])).toThrow(
      new UsageError("--format needs a value."),
    );
    expect(() => parseArgs(["live", "--port="])).toThrow(
      new UsageError("--port needs a value."),
    );
    expect(() => parseArgs(["validate", "t.json", "--locale="])).toThrow(
      new UsageError("--locale needs a value."),
    );
    expect(() => parseArgs(["edit", "t.json", "--op="])).toThrow(
      new UsageError("--op needs a value."),
    );
    expect(() => parseArgs(["edit", "t.json", "--op", ""])).toThrow(
      new UsageError("--op needs a value."),
    );
    // Not a value flag: the suffix is recorded, including when it is empty.
    expect(parseArgs(["live", "--no-open="]).flags["no-open"]).toBe("");
  });

  it("records a trailing localization flag as present without a value", () => {
    // validate/render reject this with "--locale needs a language tag."
    const trailing = parseArgs(["validate", "t.json", "--locale"]);
    expect(trailing.flags.locale).toBe(true);
    const followed = parseArgs(["validate", "t.json", "--locale", "--json"]);
    expect(followed.flags.locale).toBe(true);
    expect(followed.json).toBe(true);
    const fallback = parseArgs([
      "import",
      "design.html",
      "--default-locale",
      "--json",
    ]);
    expect(fallback.flags["default-locale"]).toBe(true);
    expect(fallback.json).toBe(true);
  });

  it("rejects a following option as a missing operand and keeps --flag=value", () => {
    expect(() =>
      parseArgs(["render", "welcome.json", "--format", "--json"]),
    ).toThrow(new UsageError("--format needs a value."));
    expect(() =>
      parseArgs(["edit", "template.json", "--cwd", "--json"]),
    ).toThrow(new UsageError("--cwd needs a value."));
    expect(() => parseArgs(["schema", "--out", "--json"])).toThrow(
      new UsageError("--out needs a value."),
    );
    expect(parseArgs(["schema", "--out=-x.json"]).flags.out).toBe("-x.json");
  });
});
