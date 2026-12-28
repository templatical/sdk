import {
  CURRENT_SCHEMA_VERSION,
  migrateTemplate,
  TemplateSchemaVersionError,
} from "@templatical/types";

// JSON your store wrote before 1.0: no schemaVersion.
const stored: unknown = JSON.parse(
  '{"blocks":[{"id":"p1","type":"paragraph","content":"<p>Hi</p>"}],"settings":{"width":600,"locale":"en"}}',
);

const { content, from, migrated } = migrateTemplate(stored);
// Write `content` back when your backend validates stored JSON.
console.log(from, migrated, content.schemaVersion); // 0 true 1

let refused = "";
try {
  migrateTemplate({ ...content, schemaVersion: CURRENT_SCHEMA_VERSION + 1 });
} catch (error) {
  if (!(error instanceof TemplateSchemaVersionError)) throw error;
  refused = error.code;
}
console.log(refused); // "schema_version_unsupported": a newer SDK wrote it.
