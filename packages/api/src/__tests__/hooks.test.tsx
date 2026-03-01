import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

import { donorApi } from '../api/donor';
import { campaignApi } from '../api/campaign';
import { eventApi } from '../api/events';

vi.mock('../api/donor', () => ({
  donorApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../api/campaign', () => ({
  campaignApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../api/events', () => ({
  eventApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    getStats: vi.fn(),
    getTickets: vi.fn(),
    createTicket: vi.fn(),
    getAttendees: vi.fn(),
    registerAttendee: vi.fn(),
    checkInAttendee: vi.fn(),
    cancelAttendee: vi.fn(),
  },
}));

import { useDonorListQuery, useDonorQuery } from '../hooks/useDonorQuery';
import { useDonorMutations } from '../hooks/useDonorMutations';
import { useCampaignListQuery } from '../hooks/useCampaignQuery';
import { useEventListQuery } from '../hooks/useEventQuery';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  return {
    queryClient,
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  };
}

describe('React Query hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── useDonorListQuery ─────────────────────────────────────────────────────

  describe('useDonorListQuery', () => {
    it('calls donorApi.list with filters', async () => {
      const donors = [{ id: '1', firstName: 'John' }];
      vi.mocked(donorApi.list).mockResolvedValue(donors as any);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorListQuery({ search: 'john' }), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(donorApi.list).toHaveBeenCalledWith({ search: 'john' });
      expect(result.current.data).toEqual(donors);
    });

    it('has 60s staleTime', async () => {
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorListQuery(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.isStale).toBe(false);
    });

    it('returns empty array by default', async () => {
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorListQuery(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([]);
    });
  });

  // ── useDonorQuery ─────────────────────────────────────────────────────────

  describe('useDonorQuery', () => {
    it('is disabled when id is empty string', () => {
      const { wrapper } = createWrapper();
      const { result } = renderHook(() => useDonorQuery(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
      expect(donorApi.getById).not.toHaveBeenCalled();
    });

    it('calls donorApi.getById when id is provided', async () => {
      const donor = { id: 'd1', firstName: 'Jane' };
      vi.mocked(donorApi.getById).mockResolvedValue(donor as any);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorQuery('d1'), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(donorApi.getById).toHaveBeenCalledWith('d1');
      expect(result.current.data).toEqual(donor);
    });
  });

  // ── useCampaignListQuery ──────────────────────────────────────────────────

  describe('useCampaignListQuery', () => {
    it('calls campaignApi.list with filters', async () => {
      vi.mocked(campaignApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useCampaignListQuery({ status: 'active' }), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(campaignApi.list).toHaveBeenCalledWith({ status: 'active' });
    });

    it('returns campaign data on success', async () => {
      const campaigns = [{ id: 'c1', name: 'Spring Drive' }];
      vi.mocked(campaignApi.list).mockResolvedValue(campaigns as any);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useCampaignListQuery(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(campaigns);
    });
  });

  // ── useEventListQuery ─────────────────────────────────────────────────────

  describe('useEventListQuery', () => {
    it('calls eventApi.list with filters', async () => {
      vi.mocked(eventApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useEventListQuery({ status: 'published' }), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(eventApi.list).toHaveBeenCalledWith({ status: 'published' });
    });

    it('returns event data on success', async () => {
      const events = [{ id: 'e1', name: 'Gala' }];
      vi.mocked(eventApi.list).mockResolvedValue(events as any);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useEventListQuery(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(events);
    });
  });

  // ── useDonorMutations ─────────────────────────────────────────────────────

  describe('useDonorMutations', () => {
    it('create calls donorApi.create', async () => {
      const newDonor = { id: '1', firstName: 'New' };
      vi.mocked(donorApi.create).mockResolvedValue(newDonor as any);
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorMutations(), { wrapper });

      await act(async () => {
        await result.current.create.mutateAsync({
          firstName: 'New',
          lastName: 'Donor',
          email: 'n@test.com',
        } as any);
      });

      expect(donorApi.create).toHaveBeenCalledWith({
        firstName: 'New',
        lastName: 'Donor',
        email: 'n@test.com',
      });
    });

    it('create invalidates donor list queries on success', async () => {
      vi.mocked(donorApi.create).mockResolvedValue({ id: '1' } as any);
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper, queryClient } = createWrapper();

      // Seed the list cache
      queryClient.setQueryData(['donors', 'list', {}], [{ id: 'existing' }]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useDonorMutations(), { wrapper });

      await act(async () => {
        await result.current.create.mutateAsync({
          firstName: 'A',
          lastName: 'B',
          email: 'a@b.com',
        } as any);
      });

      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['donors', 'list'] })
      );
    });

    it('update calls donorApi.update with id and data', async () => {
      vi.mocked(donorApi.update).mockResolvedValue({ id: 'd1' } as any);
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper } = createWrapper();

      const { result } = renderHook(() => useDonorMutations(), { wrapper });

      await act(async () => {
        await result.current.update.mutateAsync({
          id: 'd1',
          data: { firstName: 'Updated' } as any,
        });
      });

      expect(donorApi.update).toHaveBeenCalledWith('d1', { firstName: 'Updated' });
    });

    it('update invalidates both detail and list queries on success', async () => {
      vi.mocked(donorApi.update).mockResolvedValue({ id: 'd1' } as any);
      vi.mocked(donorApi.list).mockResolvedValue([]);
      const { wrapper, queryClient } = createWrapper();

      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useDonorMutations(), { wrapper });

      await act(async () => {
        await result.current.update.mutateAsync({ id: 'd1', data: { firstName: 'X' } as any });
      });

      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['donors', 'list'] })
      );
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['donors', 'detail', 'd1'] })
      );
    });
  });
});
