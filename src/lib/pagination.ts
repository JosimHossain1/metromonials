export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export interface PaginationResult<T> {
  items: T[];
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateArray<T>(
  allItems: T[],
  searchParams: URLSearchParams,
  defaultPerPage = 10,
): PaginationResult<T> {
  const rawPerPage = Number(searchParams.get('perPage') || defaultPerPage);
  const perPage = PAGE_SIZE_OPTIONS.includes(rawPerPage as (typeof PAGE_SIZE_OPTIONS)[number])
    ? rawPerPage
    : defaultPerPage;

  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  const rawPage = Number(searchParams.get('page') || 1);
  const page = Number.isFinite(rawPage) ? Math.min(totalPages, Math.max(1, Math.floor(rawPage))) : 1;

  const startOffset = (page - 1) * perPage;
  const items = allItems.slice(startOffset, startOffset + perPage);
  const startIndex = totalItems === 0 ? 0 : startOffset + 1;
  const endIndex = Math.min(totalItems, startOffset + items.length);

  return {
    items,
    page,
    perPage,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}
