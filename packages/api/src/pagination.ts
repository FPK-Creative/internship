const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

export type PaginationQuery = {
  page?: string | number | null;
  pageSize?: string | number | null;
  q?: string | null;
};

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function positiveInt(value: string | number | null | undefined, fallback: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function paginateArray<T>(
  rows: T[],
  query: PaginationQuery,
  searchable?: (item: T) => Array<string | number | boolean | null | undefined>,
): PaginationMeta & { items: T[] } {
  const pageSize = Math.min(positiveInt(query.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const requestedPage = positiveInt(query.page, 1);
  const term = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  const filtered = term && searchable
    ? rows.filter((item) => searchable(item).some((value) => String(value ?? "").toLowerCase().includes(term)))
    : rows;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages,
  };
}
