type SkeletonShape = "cards" | "rows" | "form";

interface LoadingSkeletonProps {
  /** Read by screen readers; the grey shapes are hidden from them. */
  label: string;
  shape: SkeletonShape;
  count?: number;
  className?: string;
}

const block = "rounded bg-slate-200";

function Shape({ shape }: { shape: SkeletonShape }) {
  if (shape === "rows") return <div className={`h-12 ${block}`} />;
  if (shape === "form") return (
    <div className="space-y-2">
      <div className={`h-4 w-1/4 ${block}`} />
      <div className={`h-11 ${block}`} />
    </div>
  );
  return (
    <div className="flex gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`size-14 shrink-0 ${block}`} />
      <div className="flex-1 space-y-3">
        <div className={`h-5 w-2/3 ${block}`} />
        <div className={`h-4 w-1/3 ${block}`} />
        <div className={`h-10 ${block}`} />
      </div>
    </div>
  );
}

export function LoadingSkeleton({ label, shape, count = 3, className = "" }: LoadingSkeletonProps) {
  return (
    // "relative" keeps the hidden label inside scrolling containers, so it cannot widen the page.
    <div role="status" className={`relative ${className}`}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={`motion-safe:animate-pulse ${shape === "rows" ? "space-y-3" : "space-y-4"}`}>
        {Array.from({ length: count }, (_, index) => <Shape key={index} shape={shape} />)}
      </div>
    </div>
  );
}
