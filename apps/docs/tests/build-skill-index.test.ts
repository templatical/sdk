import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import {
  INDEX_PATH,
  SCHEMA,
  SKILL_DIR,
  archiveNameOf,
  digestOf,
  packSkill,
  readFrontmatter,
  skillFiles,
  writeSkillIndex,
} from "../scripts/build-skill-index.mjs";

const out = mkdtempSync(join(tmpdir(), "skill-index-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

const index = writeSkillIndex(out);
const archiveFile = join(out, ".well-known/agent-skills", index.skills[0].url);
const archive = readFileSync(archiveFile);

/** Paths and contents from a ustar stream, read independently of the writer. */
function untar(gz: Buffer): Map<string, string> {
  const tar = gunzipSync(gz);
  const files = new Map<string, string>();
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const name = header.subarray(0, 100).toString("utf8").replace(/\0.*$/s, "");
    const size = Number.parseInt(
      header.subarray(124, 136).toString("utf8").replace(/\0.*$/s, ""),
      8,
    );
    files.set(
      name,
      tar.subarray(offset + 512, offset + 512 + size).toString("utf8"),
    );
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

describe("the Agent Skills discovery index", () => {
  it("is the v0.2.0 shape with one archive entry", () => {
    const written = JSON.parse(readFileSync(join(out, INDEX_PATH), "utf8"));
    expect(written).toEqual(index);
    expect(written.$schema).toBe(SCHEMA);
    expect(written.skills).toHaveLength(1);
    const [skill] = written.skills;
    expect(Object.keys(skill).sort()).toEqual([
      "description",
      "digest",
      "name",
      "type",
      "url",
    ]);
    expect(skill.type).toBe("archive");
    // Named after its own digest, so a cached archive is never a stale one.
    expect(skill.url).toMatch(/^templatical-[0-9a-f]{12}\.tar\.gz$/);
    expect(skill.url).toBe(`templatical-${skill.digest.slice(7, 19)}.tar.gz`);
  });

  it("names and describes the skill exactly as SKILL.md does", () => {
    const frontmatter = readFrontmatter(
      readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8"),
    );
    expect(index.skills[0].name).toBe("templatical");
    expect(index.skills[0].name).toBe(frontmatter.name);
    expect(index.skills[0].description).toBe(frontmatter.description);
    expect(index.skills[0].description).toMatch(
      /^Author Templatical email templates/,
    );
    // The spec's limits on these two fields.
    expect(index.skills[0].name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect([...index.skills[0].description].length).toBeLessThanOrEqual(1024);
  });

  it("carries the digest of the archive bytes it serves", () => {
    expect(index.skills[0].digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(index.skills[0].digest).toBe(digestOf(archive));
  });

  it("writes only the archive the index names", () => {
    expect(readdirSync(join(out, ".well-known/agent-skills")).sort()).toEqual(
      [index.skills[0].url, "index.json"].sort(),
    );
  });

  it("gives a changed archive a new name", () => {
    expect(archiveNameOf("templatical", Buffer.from("a"))).not.toBe(
      archiveNameOf("templatical", Buffer.from("b")),
    );
  });

  it("packs the same bytes on every build", () => {
    // Compared by digest: a Buffer mismatch makes Vitest diff every byte, which takes minutes.
    expect(digestOf(packSkill(skillFiles()))).toBe(digestOf(archive));
  });
});

describe("the skill archive", () => {
  const files = untar(archive);

  it("has SKILL.md at its root, byte for byte", () => {
    expect(files.get("SKILL.md")).toBe(
      readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8"),
    );
  });

  it("holds the skill and its references, and none of its own tooling", () => {
    const paths = [...files.keys()];
    expect(paths).toEqual(skillFiles());
    expect(paths).toContain("README.md");
    expect(paths).toContain("reference/cli.md");
    expect(paths).toContain("reference/schema.json");
    expect(
      paths.every((path) => /^(SKILL\.md|README\.md|reference\/)/.test(path)),
    ).toBe(true);
    expect(
      paths.some((path) =>
        /(^|\/)(tests|evals|coverage|node_modules)\//.test(path),
      ),
    ).toBe(false);
    expect(paths).not.toContain("package.json");
  });

  it("matches every reference file on disk", () => {
    for (const path of skillFiles().filter((p) => p.startsWith("reference/"))) {
      expect(files.get(path)).toBe(readFileSync(join(SKILL_DIR, path), "utf8"));
    }
  });

  it("is readable by the system tar", () => {
    const listed = execFileSync("tar", ["-tzf", archiveFile], {
      encoding: "utf8",
    })
      .trim()
      .split("\n");
    expect(listed).toEqual(skillFiles());
  });
});

describe("readFrontmatter", () => {
  // Parsed with the yaml package; these pin the YAML forms SKILL.md could use.
  it.each([
    ["a folded block", "description: >-\n  one two\n  three", "one two three"],
    [
      "a folded block with a blank line",
      "description: >-\n  one\n\n  two",
      "one\ntwo",
    ],
    [
      "a folded block with a more-indented line",
      "description: >-\n  one\n    code\n  two",
      "one\n  code\ntwo",
    ],
    ["a literal block", "description: |-\n  one\n  two", "one\ntwo"],
    ["a quoted value", 'description: "d: quoted"', "d: quoted"],
    ["a plain value with a comment", "description: foo # note", "foo"],
    ["a # that is content", "description: foo#bar", "foo#bar"],
  ])("reads %s", (_, line, expected) => {
    expect(
      readFrontmatter(`---\nname: x\n${line}\nlicense: MIT\n---\n`).description,
    ).toBe(expected);
  });

  it("reads CRLF frontmatter", () => {
    expect(
      readFrontmatter(
        "---\r\nname: x\r\ndescription: >-\r\n  one\r\n  two\r\n---\r\n",
      ),
    ).toEqual({
      name: "x",
      description: "one two",
    });
  });

  it("refuses a file without frontmatter or a field", () => {
    expect(() => readFrontmatter("# no frontmatter")).toThrow(
      "SKILL.md has no frontmatter",
    );
    expect(() => readFrontmatter("---\nname: x\n---\n")).toThrow(
      "SKILL.md frontmatter has no description",
    );
    expect(() => readFrontmatter("---\n- a list\n---\n")).toThrow(
      "SKILL.md frontmatter has no name",
    );
  });

  it.each([
    ["description: 42"],
    ["description: [a, b]"],
    ["description:"],
    ['description: "  "'],
  ])("refuses %s, which isn't a non-empty string", (line) => {
    expect(() => readFrontmatter(`---\nname: x\n${line}\n---\n`)).toThrow(
      "SKILL.md frontmatter description isn't a non-empty string",
    );
  });

  it("refuses frontmatter that isn't valid YAML", () => {
    expect(() =>
      readFrontmatter("---\nname: x\ndescription: [unclosed\n---\n"),
    ).toThrow();
  });
});

describe("frontmatter the index can't publish", () => {
  function skillWith(frontmatter: string): string {
    const dir = mkdtempSync(join(tmpdir(), "skill-src-"));
    writeFileSync(join(dir, "SKILL.md"), `---\n${frontmatter}\n---\n# x\n`);
    writeFileSync(join(dir, "README.md"), "# x\n");
    mkdirSync(join(dir, "reference"));
    writeFileSync(join(dir, "reference/a.md"), "a\n");
    return dir;
  }

  it("refuses an archive path ustar can't hold", () => {
    const dir = skillWith("name: x\ndescription: d");
    const long = `reference/${"a".repeat(95)}.md`;
    writeFileSync(join(dir, long), "a\n");
    expect(() => packSkill(skillFiles(dir), dir)).toThrow(
      `archive path over 100 bytes: ${long}`,
    );
  });

  it.each(["Templatical", "-x", "x-", "a--b", "a_b", "a".repeat(65)])(
    "refuses the name %s",
    (name) => {
      expect(() =>
        writeSkillIndex(out, skillWith(`name: ${name}\ndescription: d`)),
      ).toThrow(`SKILL.md name "${name}" is not a valid skill name`);
    },
  );

  it("refuses a description over 1024 characters", () => {
    expect(() =>
      writeSkillIndex(
        out,
        skillWith(`name: x\ndescription: ${"d".repeat(1025)}`),
      ),
    ).toThrow("SKILL.md description is over 1024 characters");
  });

  it("accepts the shortest and longest valid names", () => {
    for (const name of ["x", "a-b", "a".repeat(64)]) {
      const target = mkdtempSync(join(tmpdir(), "skill-out-"));
      expect(
        writeSkillIndex(target, skillWith(`name: ${name}\ndescription: d`))
          .skills[0].name,
      ).toBe(name);
    }
  });
});

describe("wiring", () => {
  it("runs from the docs build", () => {
    const config = readFileSync(
      join(import.meta.dirname, "../.vitepress/config.ts"),
      "utf8",
    );
    expect(config).toMatch(
      /buildEnd: \(\{ outDir \}\) => \{[\s\S]*?writeSkillIndex\(outDir\);/,
    );
  });
});
