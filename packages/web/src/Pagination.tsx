import type { PaginationMeta } from "@logbook/shared";

type Props = Pick<PaginationMeta, "page" | "totalPages" | "total"> & {
  onPageChange: (page: number) => void;
  disabled?: boolean;
};

export function Pagination({ page, totalPages, total, onPageChange, disabled }: Props) {
  if (totalPages <= 1 && total <= 10) return null;

  return (
    <div className="pagination">
      <button className="btn btn-outline" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1}>Prev</button>
      <span>Halaman {page} / {totalPages} • {total} data</span>
      <button className="btn btn-outline" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= totalPages}>Next</button>
    </div>
  );
}
