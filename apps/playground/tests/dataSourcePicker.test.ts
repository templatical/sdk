import { expect, it } from "vitest";
import {
  featuredArticleBlock,
  productShowcaseBlock,
  registerDataSourcePicker,
  resolveDataSourcePicker,
  type DataSourcePickerRequest,
} from "../src/templates";

type OnFetch = (ctx: {
  fieldValues: Record<string, unknown>;
  blockId: string;
}) => Promise<Record<string, unknown> | null>;

function onFetchOf(definition: { dataSource?: unknown }): OnFetch {
  return (definition.dataSource as { onFetch: OnFetch }).onFetch;
}

it("settles an earlier picker request as cancelled when a newer one takes the dialog", async () => {
  const shown: DataSourcePickerRequest[] = [];
  registerDataSourcePicker((request) => shown.push(request));

  const article = onFetchOf(featuredArticleBlock)({
    fieldValues: {},
    blockId: "a",
  });
  const collection = onFetchOf(productShowcaseBlock)({
    fieldValues: {},
    blockId: "b",
  });
  expect(shown.map((request) => request.title)).toEqual([
    "Select Featured Article",
    "Select Product Collection",
  ]);

  resolveDataSourcePicker(shown[1].items[0]);

  await expect(article).resolves.toBe(null);
  await expect(collection).resolves.toEqual(shown[1].items[0].data);
});
