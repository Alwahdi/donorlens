import type { DataTableViewState } from '../types';

// ---------------------------------------------------------------------------
// Encode view state to URL search params
// ---------------------------------------------------------------------------

export function encodeViewStateToParams(
  state: Partial<DataTableViewState>,
  prefix = 'dt'
): URLSearchParams {
  const params = new URLSearchParams();
  const p = prefix ? `${prefix}_` : '';

  if (state.sorting && state.sorting.length > 0) {
    params.set(
      `${p}sort`,
      state.sorting.map((s) => `${s.id}.${s.desc ? 'desc' : 'asc'}`).join(',')
    );
  }

  if (state.globalFilter) {
    params.set(`${p}q`, state.globalFilter);
  }

  if (state.columnFilters && state.columnFilters.length > 0) {
    for (const cf of state.columnFilters) {
      const val = cf.value;
      if (val === undefined || val === null || val === '') continue;
      if (Array.isArray(val)) {
        params.set(`${p}f_${cf.id}`, val.join(','));
      } else if (typeof val === 'object' && val !== null && ('min' in val || 'max' in val)) {
        const range = val as { min?: number; max?: number };
        params.set(`${p}f_${cf.id}`, `${range.min ?? ''}-${range.max ?? ''}`);
      } else {
        params.set(`${p}f_${cf.id}`, String(val));
      }
    }
  }

  if (state.pagination) {
    if (state.pagination.pageIndex > 0) {
      // 1-indexed in URL for readability
      params.set(`${p}page`, String(state.pagination.pageIndex + 1));
    }
    if (state.pagination.pageSize !== 10) {
      params.set(`${p}size`, String(state.pagination.pageSize));
    }
  }

  if (state.columnVisibility) {
    const hidden = Object.entries(state.columnVisibility)
      .filter(([, visible]) => !visible)
      .map(([id]) => id);
    if (hidden.length > 0) {
      params.set(`${p}hidden`, hidden.join(','));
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
  const p = prefix ? `${prefix}_` : '';

  const sortParam = params.get(`${p}sort`);
  if (sortParam) {
    state.sorting = sortParam.split(',').map((s) => {
      // Support both "name.desc" and legacy "-name" formats
      if (s.includes('.')) {
        const [id, dir] = s.split('.');
        return { id: id!, desc: dir === 'desc' };
      }
      const desc = s.startsWith('-');
      const id = desc ? s.slice(1) : s;
      return { id, desc };
    });
  }

  const qParam = params.get(`${p}q`);
  if (qParam) {
    state.globalFilter = qParam;
  }

  // Parse f_* column filters
  const columnFilters: { id: string; value: unknown }[] = [];
  params.forEach((value, key) => {
    const filterPrefix = `${p}f_`;
    if (!key.startsWith(filterPrefix)) return;
    const columnId = key.slice(filterPrefix.length);
    if (!columnId) return;

    // Detect range (e.g., "100-500")
    const rangeMatch = value.match(/^(\d*\.?\d*)-(\d*\.?\d*)$/);
    if (rangeMatch && (rangeMatch[1] || rangeMatch[2])) {
      columnFilters.push({
        id: columnId,
        value: {
          min: rangeMatch[1] ? Number(rangeMatch[1]) : undefined,
          max: rangeMatch[2] ? Number(rangeMatch[2]) : undefined,
        },
      });
    } else if (value.includes(',')) {
      // Multi-select
      columnFilters.push({ id: columnId, value: value.split(',') });
    } else {
      columnFilters.push({ id: columnId, value });
    }
  });
  if (columnFilters.length > 0) {
    state.columnFilters = columnFilters;
  }

  // Legacy JSON filters fallback
  if (!state.columnFilters) {
    const filtersParam = params.get(`${p}filters`);
    if (filtersParam) {
      try {
        state.columnFilters = JSON.parse(filtersParam);
      } catch {
        // ignore
      }
    }
  }

  const pageParam = params.get(`${p}page`);
  const sizeParam = params.get(`${p}size`);
  if (pageParam || sizeParam) {
    const page = pageParam ? parseInt(pageParam, 10) : 1;
    state.pagination = {
      // Convert 1-indexed URL page back to 0-indexed
      pageIndex: Math.max(0, page - 1),
      pageSize: sizeParam ? parseInt(sizeParam, 10) : 10,
    };
  }

  const hiddenParam = params.get(`${p}hidden`);
  if (hiddenParam) {
    state.columnVisibility = {};
    for (const id of hiddenParam.split(',')) {
      state.columnVisibility[id] = false;
    }
  }

  return state;
}
