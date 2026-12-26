import {
  createCountdownBlock,
  createSectionBlock,
  createTableBlock,
} from "@templatical/types";

// 0.x content that only the 0 → 1 step makes valid: a countdown with
// `backgroundColor` and a hero aligned `"middle"`.
export function v0Blocks() {
  const { digitBackgroundColor, ...countdown } = createCountdownBlock({
    id: "countdown_1",
    targetDate: "2027-01-01T00:00",
  });
  const section = createSectionBlock({
    id: "section_1",
    columns: "1",
    backgroundImage: {
      url: "https://example.com/hero.jpg",
      size: "cover",
      position: { x: "center", y: "center" },
      repeat: false,
    },
    hero: { height: 300, verticalAlign: "center" },
    children: [[]],
  });
  return [
    { ...countdown, backgroundColor: digitBackgroundColor },
    { ...section, hero: { height: 300, verticalAlign: "middle" } },
  ];
}

// A 0.x table whose cell id migration step 1 can't turn into a string:
// `String()` throws on an object whose `toString` isn't a function.
export function v0TableWithBadCellId() {
  const table = createTableBlock({ id: "table_1" });
  const cell = table.rows[0].cells[0] as unknown as Record<string, unknown>;
  cell.id = { toString: 1 };
  return table;
}
