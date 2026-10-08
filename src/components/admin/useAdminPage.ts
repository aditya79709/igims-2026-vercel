import { useEffect, useState } from "react";
import type { AdminPage } from "@/lib/admin-records";

type Input = { query: string; status: string; method: string; page: number; pageSize: number };

/** Debounced private reads. Discard stale responses after filter changes/unmount. */
export function useAdminPage<T>(options: {
  fetchPage: (input: { data: Input }) => Promise<AdminPage<T>>;
  initialRecords: T[];
  query: string;
  status?: string;
  method?: string;
  previewMode: boolean;
  revision?: string;
}) {
  const {
    fetchPage,
    initialRecords,
    query,
    status = "all",
    method = "all",
    previewMode,
    revision,
  } = options;
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AdminPage<T>>({
    records: initialRecords,
    total: initialRecords.length,
    page: 1,
    pageSize: 25,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => setPage(1), [query, status, method]);
  useEffect(() => {
    if (previewMode) return;
    let current = true;
    let deadline: number | undefined;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      const timeout = new Promise<never>((_, reject) => {
        deadline = window.setTimeout(() => reject(new Error("Read timed out")), 15_000);
      });
      void Promise.race([
        fetchPage({ data: { query, status, method, page, pageSize: 25 } }),
        timeout,
      ])
        .then((next) => {
          if (!current) return;
          const lastPage = Math.max(1, Math.ceil(next.total / 25));
          if (page > lastPage) {
            setPage(lastPage);
            return;
          }
          setResult(next);
        })
        .catch(() => {
          if (current)
            setError(
              "Could not load records. Retry, or sign in again if your session has expired.",
            );
        })
        .finally(() => {
          window.clearTimeout(deadline);
          if (current) setLoading(false);
        });
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
    };
  }, [fetchPage, query, status, method, page, previewMode, revision, retry]);
  const total = previewMode ? initialRecords.length : result.total;
  return {
    records: previewMode
      ? initialRecords.slice((page - 1) * 25, page * 25)
      : loading || error
        ? []
        : result.records,
    total,
    page,
    pageSize: 25,
    pageCount: Math.max(1, Math.ceil(total / 25)),
    setPage,
    loading,
    error,
    reload: () => setRetry((value) => value + 1),
  };
}
