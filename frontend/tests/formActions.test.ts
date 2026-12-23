import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import ts from "typescript";

it.each([
  "src/app/(dashboard)/admin/moderation-triage/page.tsx",
  "src/app/(dashboard)/employer/analytics/page.tsx",
  "src/app/(dashboard)/employer/jobs/templates/page.tsx",
  "src/app/(dashboard)/jobseeker/saved-searches/page.tsx",
  "src/features/applications/presentation/components/BulkApplicantStage.tsx",
  "src/features/applications/presentation/components/RecruitingMessageTemplates.tsx",
  "src/features/employer/presentation/components/RecruitingActivity.tsx",
  "src/features/employer/presentation/components/RecruitingRounds.tsx",
  "src/features/interviews/presentation/components/RecruiterAvailabilityEditor.tsx"
])("makes form button behavior explicit in %s", (path) => {
  const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const missing: number[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) && node.tagName.getText(file) === "button" &&
      !node.attributes.properties.some(attr => ts.isJsxAttribute(attr) && attr.name.getText(file) === "type")) {
      missing.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  expect(missing).toEqual([]);
});
