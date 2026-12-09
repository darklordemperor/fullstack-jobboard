export function ListingReportPagination({
  page,
  lastPage,
  onPage,
}: {
  page: number;
  lastPage: number;
  onPage: (page: number) => void;
}) {
  if (lastPage < 2 && page < 2) return null;

  const buttonClass = "rounded-md border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50 disabled:opacity-50";

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
      <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onPage(page > lastPage ? lastPage : page - 1)}>Previous</button>
      <span>Page {page} of {lastPage}</span>
      <button type="button" className={buttonClass} disabled={page >= lastPage} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
