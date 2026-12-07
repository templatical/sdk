import { type Page } from "@playwright/test";
import { SELECTORS } from "../helpers/selectors";
import { skipNotes } from "./scene.page";

/**
 * The catalog (home page). Scenes open through `ScenePage`, and imports run
 * on each importer's own scene (`template-import.spec.ts`), so this object
 * only lands on the catalog.
 */
export class ChooserPage {
  constructor(
    private page: Page,
    private options: { shadowDom?: boolean } = {},
  ) {}

  /**
   * Navigate to the playground. Always pins the mount mode explicitly via
   * `?shadowDom=1` (shadow) or `?shadowDom=0` (light) so the e2e split
   * doesn't drift with the SDK's default. The dual-mode Playwright
   * project sets `metadata.shadowDom` and the editor fixture forwards
   * that here.
   */
  async goto() {
    await skipNotes(this.page);
    const url = this.options.shadowDom ? "/?shadowDom=1" : "/?shadowDom=0";
    await this.page.goto(url);
    await this.page.waitForSelector(SELECTORS.catalogScreen);
  }
}
