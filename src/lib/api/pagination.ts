// ============================================================================
// TIA API PAGINATION UTILITIES
// Standardized offset/limit parsing and metadata envelope for API endpoints.
// ============================================================================

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function parsePaginationParams(
  searchParams: URLSearchParams,
  defaults: { defaultLimit?: number; maxLimit?: number } = {}
): PaginationParams {
  const defaultLimit = defaults.defaultLimit ?? 20;
  const maxLimit = defaults.maxLimit ?? 100;

  const rawPage = Number(searchParams.get('page'));
  const rawLimit = Number(searchParams.get('limit') ?? searchParams.get('take'));
  const rawSkip = Number(searchParams.get('skip'));

  const limit = Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(Math.floor(rawLimit), maxLimit)
    : defaultLimit;

  const page = Number.isFinite(rawPage) && rawPage >= 1
    ? Math.floor(rawPage)
    : Number.isFinite(rawSkip) && rawSkip >= 0
      ? Math.floor(rawSkip / limit) + 1
      : 1;

  const skip = Number.isFinite(rawSkip) && rawSkip >= 0 && !searchParams.has('page')
    ? Math.floor(rawSkip)
    : (page - 1) * limit;

  return { page, limit, skip };
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
