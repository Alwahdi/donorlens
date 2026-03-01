import type { DataTableViewState } from '../types';

// ---------------------------------------------------------------------------
// Encode view state to URL search params
// ---------------------------------------------------------------------------

export function encodeViewStateToParams(
  state: Partial<DataTableViewState>,
  prefix = 'dt'
): URLSearchParams {
  const params = new URLSearchParams();

  if (state.sorting && state.sorting.length > 0) {
    params.set(`${prefix}_sort`, state.sorting.map((s) => `${s.desc ? '-' : ''}${s.id}`).join(','));
  }

  if (state.globalFilter) {
    params.set(`${prefix}_q`, state.globalFilter);
  }

  if (state.columnFilters && state.columnFilters.length > 0) {
    params.set(`${prefix}_filters`, JSON.stringify(state.columnFilters));
  }

  if (state.pagination) {
    if (state.pagination.pageIndex > 0) {
      params.set(`${prefix}_page`, String(state.pagination.pageIndex));
    }
    if (state.pagination.pageSize !== 10) {
      params.set(`${prefix}_size`, String(state.pagination.pageSize));
    }
  }

  if (state.columnVisibility) {
    const hidden = Object.entries(state.columnVisibility)
      .filter(([, visible]) => !visible)
      .map(([id]) => id);
    if (hidden.length > 0) {
      params.set(`${prefix}_hidden`, hidden.join(','));
    }
  }

  return params;
}

// ---------------------------------------------------------------------------
// Decode URL search params to view state
// ---------------------------------------------------------------------------

export function decodeParamsToViewState(
  params: URLSearchParams,
  prefix = 'dt'
): Partial<DataTableViewState> {
  const state: Partial<DataTableViewState> = {};

  const sortParam = params.get(`${prefix}_sort`);
  if (sortParam) {
    state.sorting = sortParam.split(',').map((s) => {
      const desc = s.startsWith('-');
      const id = desc ? s.slice(1) : s;
      return { id, desc };
    });
  }

  const qParam = params.get(`${prefix}_q`);
  if (qParam) {
    state.globalFilter = qParam;
  }

  const filtersParam = params.get(`${prefix}_filters`);
  if (filtersParam) {
    try {
      state.columnFilters = JSON.parse(filtersParam);
    } catch (err) {
      console.warn('Failed to parse column filters from URL:', err);
    }
  }

  const pageParam = params.get(`${prefix}_page`);
  const sizeParam = params.get(`${prefix}_size`);
  if (pageParam || sizeParam) {
    state.pagination = {
      pageIndex: pageParam ? parseInt(pageParam, 10) : 0,
      pageSize: sizeParam ? parseInt(sizeParam, 10) : 10,
    };
  }

  const hiddenParam = params.get(`${prefix}_hidden`);
  if (hiddenParam) {
    state.columnVisibility = {};
    for (const id of hiddenParam.split(',')) {
      state.columnVisibility[id] = false;
    }
  }

  return state;
}
