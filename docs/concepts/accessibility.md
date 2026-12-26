# Automated accessibility checks

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## Can a dashboard appear healthy while a dialog is inaccessible?

A reviewer needs to inspect more than the initial page. Playwright navigates signed-out and role-specific pages and opens additional panels for scanning.

```mermaid
flowchart TD
    A["Open role page"] --> B["Scan page and dialogs"]
    B --> C["No detected violations"]
    B --> D["Attach failing findings"]
```

## Follow the implementation

[wcag-accessibility.spec.ts · L28–35](<../../frontend/e2e/wcag-accessibility.spec.ts#L28-L35>)

```ts
/** Pass the name of an open panel to leave out the page it covers, which has its own check. */
async function scan(page: Page, panel?: string): Promise<Violation[]> {
  await page.addScriptTag({ path: AXE });
  const results = await page.evaluate(
    ({ tags, selector }) => (window as unknown as { axe: { run: (root: Element | Document, options: object) => Promise<AxeResults> } }).axe
      .run(selector ? document.querySelector(selector)! : document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] }),
    { tags: WCAG, selector: panel },
  );
```

The test injects axe and selects configured WCAG tags. It collects violations for the rendered document, or for one open panel.

[wcag-accessibility.spec.ts · L61–68](<../../frontend/e2e/wcag-accessibility.spec.ts#L61-L68>)

```ts
    await page.locator("#notification-bell-btn").click();
    await expect(page.getByRole("dialog", { name: "Notification center" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await record(page, `notification center ${colorScheme}`, found, NOTIFICATIONS);
    await page.locator("#notification-bell-btn").click();
    await page.getByRole("button", { name: "Account settings" }).click();
    await expect(page.getByRole("dialog").getByRole("heading").first()).toBeVisible();
    await record(page, `account settings ${colorScheme}`, found);
```

The signed-in path opens the notification center and account settings and records results for each state.

## Failure and recovery

An automated pass covers the exercised states and detectable rules. Verify keyboard focus, language and reading order manually for important workflows.

## What to check

Read the audit loop and its final assertion. Review the attached violations data from an isolated Playwright run. Expect no reported violations in passing cases. This is not a conformance certification.

Related · [CI and staging gates](pipeline.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Browser test boundaries](browser-tests.md) · Next · [Coverage and dependency checks](quality-gates.md)
