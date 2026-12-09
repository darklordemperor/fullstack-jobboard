export type JobBoardIconName =
  | "application" | "bell" | "bookmark" | "briefcase" | "building"
  | "calendar" | "dashboard" | "download" | "filter" | "flag"
  | "jobboard" | "logout" | "mail" | "operations" | "pipeline"
  | "profile" | "resume" | "search" | "settings" | "team";

export function JobBoardIcon({ name, className = "size-4" }: { name: JobBoardIconName; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ mask: `url("/icons/jobboard/${name}.svg") center / contain no-repeat` }}
    />
  );
}
