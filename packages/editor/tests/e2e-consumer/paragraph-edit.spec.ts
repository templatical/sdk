import { expect, test } from "@playwright/test";

const cases: {
  name: string;
  html: string;
  text: string;
  type?: "paragraph" | "title";
}[] = [
  {
    name: "plain paragraph",
    html: "<p>Hello</p>",
    text: "Hello",
  },
  {
    name: "Beefree-style paragraph with logic chips and inline style",
    html: '<p><span data-logic-merge-tag="{% if vip %}" data-keyword="IF">IF</span><span data-mce-style="color: #c00;" style="color: #c00;">Hello</span><span data-logic-merge-tag="{% endif %}" data-keyword="ENDIF">ENDIF</span></p>',
    text: "Hello",
  },
  {
    name: "Title block",
    type: "title",
    html: "<p>Hello title</p>",
    text: "Hello title",
  },
];

for (const { name, html, text, type = "paragraph" } of cases) {
  test(`opens ${name} in the packed Vite 6 production consumer`, async ({
    page,
  }) => {
    const initializationErrors: string[] = [];
    page.on("console", (message) => {
      if (message.text().includes("Failed to initialize TipTap editor")) {
        initializationErrors.push(message.text());
      }
    });

    await page.goto("/");
    await page.waitForFunction(
      () =>
        typeof (window as unknown as { editor?: unknown }).editor === "object",
    );

    await page.evaluate(
      ({ content, blockType }) => {
        const editor = (
          window as unknown as {
            editor: {
              getContent: () => { blocks: unknown[] };
              setContent: (content: unknown) => void;
            };
          }
        ).editor;
        const base = editor.getContent();
        editor.setContent({
          ...base,
          blocks: [
            {
              id: "paragraph-edit-regression",
              type: blockType,
              ...(blockType === "title" ? { level: 1 } : {}),
              content,
              styles: {
                padding: { top: 10, right: 10, bottom: 10, left: 10 },
              },
            },
          ],
        });
      },
      { content: html, blockType: type },
    );

    const block = page.locator(`[data-block-type="${type}"]`);
    const preview = block.locator(".tpl-text-content");
    await expect(preview).toContainText(text);
    await preview.dblclick();

    const editable = block.locator('.ProseMirror[contenteditable="true"]');
    await expect(editable).toBeVisible();
    await expect(editable).toContainText(text);
    expect(initializationErrors).toEqual([]);
  });
}
