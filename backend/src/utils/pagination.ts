export interface PaginationParams { page: number; limit: number; skip: number; }

export function parsePagination(query: any): PaginationParams {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function paginatedResponse(data: any[], total: number, params: PaginationParams) {
  return { data, total, page: params.page, limit: params.limit };
}
