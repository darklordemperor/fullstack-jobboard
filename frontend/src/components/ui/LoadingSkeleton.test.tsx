import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoadingSkeleton } from "./LoadingSkeleton";

describe("LoadingSkeleton", () => {
  it.each(["cards", "rows", "form"] as const)("announces %s once and hides the shapes", (shape) => {
    const html = renderToStaticMarkup(<LoadingSkeleton label="Loading reports…" shape={shape} count={2} />);

    expect(html).toMatch(/^<div role="status"[^>]*><span class="sr-only">Loading reports…<\/span><div aria-hidden="true"/);
    expect(html.match(/Loading reports…/g)).toHaveLength(1);
  });

  it("only moves for people who allow motion", () => {
    const html = renderToStaticMarkup(<LoadingSkeleton label="Loading" shape="rows" />);

    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).not.toMatch(/(?<!motion-safe:)animate-pulse/);
  });
});
