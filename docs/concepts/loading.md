# Accessible loading states

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why show placeholder rows instead of zero applicants?

An employer on a phone needs to distinguish waiting from an empty result. A skeleton reserves space while data loads.

```mermaid
flowchart TD
    A["Pending data"] --> B["Render status label"]
    B --> C["Replace on response"]
    B --> D["Caller handles error"]
```

## Follow the implementation

[LoadingSkeleton.tsx · L33–37](../../frontend/src/components/ui/LoadingSkeleton.tsx#L33-L37)

```tsx
export function LoadingSkeleton({ label, shape, count = 3, className = "" }: LoadingSkeletonProps) {
  return (
    // "relative" keeps the hidden label inside scrolling containers, so it cannot widen the page.
    <div role="status" className={`relative ${className}`}>
      <span className="sr-only">{label}</span>
```

The status region carries a text label. Relative positioning keeps the hidden label within the scrolling container.

[LoadingSkeleton.tsx · L38–40](../../frontend/src/components/ui/LoadingSkeleton.tsx#L38-L40)

```tsx
      <div aria-hidden="true" className={`motion-safe:animate-pulse ${shape === "rows" ? "space-y-3" : "space-y-4"}`}>
        {Array.from({ length: count }, (_, index) => <Shape key={index} shape={shape} />)}
      </div>
```

Decorative blocks stay out of the accessibility tree. Motion is conditional and the fixed placeholders can use positions as keys.

## Failure and recovery

A placeholder cannot explain a failed fetch. The caller must replace it with an error, data or a confirmed empty state.

## What to check

Inspect LoadingSkeleton in the browser accessibility tree during a throttled page load. Expect one status label, no announced decorative rows and no extra horizontal scroll from that label.

Related · [Theme persistence](appearance.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Dashboard access](route-guards.md) · Next · [Language and dates](localization.md)
