import { useState, type ReactNode } from "react";
import { Button } from "./ui/button";

export function PaginatedList<T>({
  items,
  render,
  label,
}: {
  items: T[];
  render: (item: T) => ReactNode;
  label: string;
}) {
  const [requestedPage, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / 15));
  const page = Math.min(requestedPage, pages);
  return (
    <div className="space-y-3">
      {items.slice((page - 1) * 15, page * 15).map(render)}
      {items.length > 0 && (
        <nav
          aria-label={label}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm"
        >
          <span>
            {(page - 1) * 15 + 1}–{Math.min(page * 15, items.length)} จาก {items.length} รายการ
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              ก่อนหน้า
            </Button>
            <label>
              หน้า{" "}
              <select
                className="min-h-10 rounded-lg border bg-white px-2"
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
              >
                {Array.from({ length: pages }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} / {pages}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              ถัดไป
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
