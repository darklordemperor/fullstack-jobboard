# Theme persistence

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Will my color choice survive a reload?

An employer selects a theme for this browser. The preference is independent of the account’s recruiting permissions.

```mermaid
flowchart TD
    A["Select theme"] --> B["Store browser preference"]
    B --> C["Reuse on reload"]
    B --> D["Fall back if missing"]
```

## Follow the implementation

[ThemePicker.tsx · L15–19](../../frontend/src/infrastructure/localization/ThemePicker.tsx#L15-L19)

```tsx
  const thai = useJobSearchLanguage() === "th";
  const context = useContext(ThemeContext);
  const theme = context?.theme ?? "system";
  const labels = thai
    ? { light: "สว่าง", dark: "มืด", system: "ตามระบบ" }
```

The picker obtains a language and theme from React context and falls back to the system setting.

[ThemePicker.tsx · L22–26](../../frontend/src/infrastructure/localization/ThemePicker.tsx#L22-L26)

```tsx
  function choose(value: string) {
    if (value !== "dark" && value !== "light" && value !== "system") return;
    document.cookie = `board-theme=${value}; Path=/; SameSite=Lax; Max-Age=31536000`;
    document.documentElement.dataset.theme = value;
    context?.setTheme(value);
```

Selecting an option records a site-wide cookie for 31,536,000 seconds and updates the current interface.

## Failure and recovery

Clearing site data removes this browser preference. Do not assume another device will inherit the choice.

## What to check

Select a theme and inspect only the board-theme entry under browser storage. Reload and compare the selected option. This checks one browser profile.

Related · [Reusable listing templates](listing-templates.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Language and dates](localization.md) · Next · [Company profiles](company-profiles.md)
