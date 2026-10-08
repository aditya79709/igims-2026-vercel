import { LoadingOrb } from "@/components/ui/loading-orb";

export function AdminPagination({
  page,
  pageCount,
  total,
  loading,
  loadingLabel = "Updating records…",
  error,
  onPage,
  onRetry,
}: {
  page: number;
  pageCount: number;
  total: number;
  loading: boolean;
  loadingLabel?: string;
  error: string;
  onPage: (page: number) => void;
  onRetry: () => void;
}) {
  return (
    <div className="my-4 space-y-3" aria-busy={loading && !error}>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-950/20 p-4 text-sm text-red-200"
        >
          {error}{" "}
          <button type="button" className="ml-2 min-h-11 underline" onClick={onRetry}>
            Retry
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span role="status" className="inline-flex items-center gap-2">
          {loading && !error ? <LoadingOrb /> : null}
          {error
            ? "Records could not be loaded."
            : loading
              ? loadingLabel
              : `${total.toLocaleString("en-IN")} matching ${total === 1 ? "record" : "records"} · Page ${page} of ${pageCount}`}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading || Boolean(error) || page <= 1}
            onClick={() => onPage(page - 1)}
            className="min-h-11 rounded-lg border border-border px-4 text-foreground disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={loading || Boolean(error) || page >= pageCount}
            onClick={() => onPage(page + 1)}
            className="min-h-11 rounded-lg border border-border px-4 text-foreground disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
