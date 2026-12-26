# Language and dates

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why can a deadline look different from an appointment?

Mali switches to Thai. A calendar date should retain its day, while a timestamp should describe an instant in the local time zone.

```mermaid
flowchart TD
    A["Read language"] --> B["Choose date semantics"]
    B --> C["Bangkok instant"]
    B --> D["UTC calendar date"]
```

## Follow the implementation

[jobSearchLanguage.ts · L3–7](../../frontend/src/infrastructure/localization/jobSearchLanguage.ts#L3-L7)

```ts
export const jobSearchLanguageCookie = "jobboard-language";

export function readJobSearchLanguage(value: unknown): JobSearchLanguage {
  return value === "th" ? "th" : "en";
}
```

Only th selects Thai in this helper. An absent or unknown cookie value falls back to English.

[jobSearchLanguage.ts · L9–14](../../frontend/src/infrastructure/localization/jobSearchLanguage.ts#L9-L14)

```ts
export function formatJobDate(value: string, language: JobSearchLanguage, dateOnly = false): string {
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    dateStyle: "medium",
    timeZone: dateOnly ? "UTC" : "Asia/Bangkok",
  }).format(new Date(value));
}
```

Intl uses th-TH or en-GB. Date-only formatting uses UTC and timestamps use Asia/Bangkok.

## Failure and recovery

Rendering a midnight date as an instant can change the displayed day. This helper does not decide whether the API accepts late applications.

## What to check

Read formatJobDate with an input at 20:00 UTC. Expect the next Bangkok day in timestamp mode and the original UTC day in date-only mode.

Related · [Company profiles](company-profiles.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Accessible loading states](loading.md) · Next · [Theme persistence](appearance.md)
