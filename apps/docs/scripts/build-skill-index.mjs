// Publishes the Agent Skill at /.well-known/agent-skills/ per Agent Skills
// Discovery v0.2.0 (https://github.com/cloudflare/agent-skills-discovery-rfc),
// so `npx skills add docs.templatical.com` installs the same files as
// `npx skills add templatical/sdk`.
//
// The skill has supporting files, so it ships as one `archive` entry: a
// .tar.gz with SKILL.md at its root. The archive is written here rather than by
// a `tar` binary, because macOS bsdtar and the build image's GNU tar disagree
// on headers and metadata files, and the digest in the index has to describe
// the exact bytes served.

import { createHash } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SKILL_DIR = join(HERE, "..", "..", "..", "skills", "templatical");

export const SCHEMA =
  "https://schemas.agentskills.io/discovery/0.2.0/schema.json";
export const INDEX_PATH = ".well-known/agent-skills/index.json";

/** What a user installs: the skill and its references, not its own tests. */
const INCLUDED = ["SKILL.md", "README.md", "reference"];

/**
 * `name` and `description` from SKILL.md's frontmatter: plain values, and `>` /
 * `>-` folded blocks without more-indented lines. Not a YAML parser, so it
 * refuses any other scalar form instead of guessing at it.
 */
export function readFrontmatter(source) {
  const block = /^---\n([\s\S]*?)\n---/.exec(
    source.replace(/\r\n?/g, "\n"),
  )?.[1];
  if (block === undefined) throw new Error("SKILL.md has no frontmatter");
  const lines = block.split("\n");
  const read = (key) => {
    const start = lines.findIndex((line) => line.startsWith(`${key}:`));
    if (start === -1) throw new Error(`SKILL.md frontmatter has no ${key}`);
    const inline = lines[start].slice(key.length + 1).trim();
    // Quotes, literal (|) and other block headers, anchors, tags, flow
    // collections and ` #` comments all change what the value means, and this
    // reader doesn't decode YAML. Refusing them beats publishing the syntax as
    // the value. A `#` with no space before it is content (`foo#bar`).
    if (
      inline === "" ||
      /\s#/.test(inline) ||
      (/^["'|>&*!%@`[{]/.test(inline) && !/^>-?$/.test(inline))
    ) {
      throw new Error(
        `SKILL.md frontmatter ${key} isn't a plain or folded (>-) value`,
      );
    }
    if (!/^>-?$/.test(inline)) return inline;
    // Folded: lines join with a space; each blank line between them is a line break.
    let value = "";
    let breaks = 0;
    let indent = null;
    for (const line of lines.slice(start + 1)) {
      if (line.trim() === "") {
        breaks += 1;
        continue;
      }
      if (!/^\s/.test(line)) break;
      // YAML keeps a more-indented line's indentation and line breaks; this
      // reader only folds evenly indented lines, so it refuses the rest.
      const lineIndent = /^\s*/.exec(line)[0];
      indent ??= lineIndent;
      if (lineIndent !== indent) {
        throw new Error(
          `SKILL.md frontmatter ${key} has unevenly indented lines; indent every line of the folded value the same`,
        );
      }
      const text = line.trim();
      if (value === "") value = text;
      else value += breaks > 0 ? "\n".repeat(breaks) + text : ` ${text}`;
      breaks = 0;
    }
    return value;
  };
  return { name: read("name"), description: read("description") };
}

/** Every file to pack, as archive paths in a stable order. */
export function skillFiles(skillDir = SKILL_DIR) {
  const files = [];
  const walk = (abs) => {
    if (statSync(abs).isDirectory()) {
      for (const entry of readdirSync(abs).sort()) walk(join(abs, entry));
      return;
    }
    files.push(relative(skillDir, abs).split(sep).join("/"));
  };
  for (const entry of INCLUDED) walk(join(skillDir, entry));
  return files;
}

function octal(value, width) {
  return `${value.toString(8).padStart(width - 1, "0")}\0`;
}

/** One ustar header block for a regular file. mtime is 0 so builds are reproducible. */
function tarHeader(path, size) {
  if (Buffer.byteLength(path) > 100)
    throw new Error(`archive path over 100 bytes: ${path}`);
  const header = Buffer.alloc(512);
  header.write(path, 0, "utf8");
  header.write(octal(0o644, 8), 100);
  header.write(octal(0, 8), 108);
  header.write(octal(0, 8), 116);
  header.write(octal(size, 12), 124);
  header.write(octal(0, 12), 136);
  header.fill(" ", 148, 156);
  header.write("0", 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
  return header;
}

/** A gzipped ustar archive of `files`, read from `skillDir`. */
export function packSkill(files, skillDir = SKILL_DIR) {
  const blocks = [];
  for (const path of files) {
    const body = readFileSync(join(skillDir, path));
    blocks.push(tarHeader(path, body.length), body);
    const pad = (512 - (body.length % 512)) % 512;
    if (pad) blocks.push(Buffer.alloc(pad));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks), { level: 9 });
}

export function digestOf(bytes) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

/** The discovery index for one archived skill, its archive at `<name>.tar.gz` beside it. */
export function renderIndex({ name, description }, archive) {
  return {
    $schema: SCHEMA,
    skills: [
      {
        name,
        type: "archive",
        description,
        url: `${name}.tar.gz`,
        digest: digestOf(archive),
      },
    ],
  };
}

/** Writes the index and the archive into the build output. Called from buildEnd. */
export function writeSkillIndex(outDir, skillDir = SKILL_DIR) {
  const frontmatter = readFrontmatter(
    readFileSync(join(skillDir, "SKILL.md"), "utf8"),
  );
  // Discovery v0.2.0's limits on the two fields the index publishes.
  if (
    !/^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(frontmatter.name)
  ) {
    throw new Error(
      `SKILL.md name "${frontmatter.name}" is not a valid skill name`,
    );
  }
  if ([...frontmatter.description].length > 1024) {
    throw new Error("SKILL.md description is over 1024 characters");
  }
  const archive = packSkill(skillFiles(skillDir), skillDir);
  const index = renderIndex(frontmatter, archive);
  const dir = join(outDir, dirname(INDEX_PATH));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${frontmatter.name}.tar.gz`), archive);
  writeFileSync(
    join(outDir, INDEX_PATH),
    `${JSON.stringify(index, null, 2)}\n`,
  );
  return index;
}
