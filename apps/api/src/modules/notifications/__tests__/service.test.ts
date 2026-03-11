import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  notificationRepository: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    deleteOne: vi.fn(),
    deleteExpired: vi.fn(),
    deleteOlderThan: vi.fn(),
    getPreferences: vi.fn(),
    upsertPreference: vi.fn(),
    create: vi.fn(),
    getSettings: vi.fn(),
    upsertSettings: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/socket.js', () => ({
  emitToOrg: vi.fn(),
}));

vi.mock('../../../infrastructure/observability/index.js', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../infrastructure/events/handlers/notification-email-handler.js', () => ({
  enqueueNotificationEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../channels.js', () => ({
  fanOutToChannels: vi.fn().mockResolvedValue(undefined),
}));

import { notificationService, createNotification } from '../service.js';
import { notificationRepository } from '../repository.js';
import { emitToOrg } from '../../../infrastructure/socket.js';
import { logger } from '../../../infrastructure/observability/index.js';
import { enqueueNotificationEmail } from '../../../infrastructure/events/handlers/notification-email-handler.js';
import { fanOutToChannels } from '../channels.js';

const mockRepo = notificationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockEmit = emitToOrg as unknown as ReturnType<typeof vi.fn>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const NOTIFICATION_ID = 'notif-1';

const now = new Date('2026-03-10T12:00:00Z');
const makeRow = (overrides: Record<string, unknown> = {}) => ({
  id: NOTIFICATION_ID,
  organization_id: ORG_ID,
  user_id: USER_ID,
  actor_id: 'actor-1',
  type: 'donation_received',
  category: 'donations',
  title: 'New Donation',
  message: '$100 received',
  data: { amount: 100 },
  action_url: '/donations/123',
  read: false,
  created_at: now,
  ...overrides,
});

describe('notificationService', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('list', () => {
    it('maps rows and returns total', async () => {
      mockRepo.list.mockResolvedValue({ data: [makeRow()], total: 1 });
      const result = await notificationService.list(ORG_ID, USER_ID, { page: 1, limit: 10 });
      expect(result.total).toBe(1);
      expect(result.data[0].organizationId).toBe(ORG_ID);
      expect(result.data[0].actionUrl).toBe('/donations/123');
      expect(result.data[0].createdAt).toBe(now.toISOString());
    });

    it('handles camelCase rows', async () => {
      mockRepo.list.mockResolvedValue({
        data: [
          {
            ...makeRow(),
            organizationId: ORG_ID,
            userId: USER_ID,
            actorId: 'a',
            actionUrl: '/x',
            createdAt: now,
          },
        ],
        total: 1,
      });
      const result = await notificationService.list(ORG_ID, USER_ID, { page: 1, limit: 10 });
      expect(result.data[0].organizationId).toBe(ORG_ID);
    });

    it('handles null optional fields', async () => {
      mockRepo.list.mockResolvedValue({
        data: [
          makeRow({
            user_id: null,
            actor_id: null,
            action_url: null,
            data: null,
            category: undefined,
          }),
        ],
        total: 1,
      });
      const result = await notificationService.list(ORG_ID, USER_ID, { page: 1, limit: 10 });
      expect(result.data[0].userId).toBeNull();
      expect(result.data[0].category).toBe('system');
    });

    it('handles createdAt as string', async () => {
      mockRepo.list.mockResolvedValue({
        data: [makeRow({ created_at: '2026-03-10T12:00:00.000Z' })],
        total: 1,
      });
      const result = await notificationService.list(ORG_ID, USER_ID, { page: 1, limit: 10 });
      expect(result.data[0].createdAt).toBe('2026-03-10T12:00:00.000Z');
    });

    it('passes filters through', async () => {
      mockRepo.list.mockResolvedValue({ data: [], total: 0 });
      await notificationService.list(ORG_ID, USER_ID, {
        page: 1,
        limit: 10,
        category: 'system',
        unreadOnly: true,
      });
      expect(mockRepo.list).toHaveBeenCalledWith(ORG_ID, USER_ID, {
        page: 1,
        limit: 10,
        category: 'system',
        unreadOnly: true,
      });
    });
  });

  describe('unreadCount', () => {
    it('delegates to repository', async () => {
      mockRepo.unreadCount.mockResolvedValue(5);
      expect(await notificationService.unreadCount(ORG_ID, USER_ID)).toBe(5);
    });
  });

  describe('markRead', () => {
    it('delegates to repository', async () => {
      mockRepo.markRead.mockResolvedValue(undefined);
      await notificationService.markRead(NOTIFICATION_ID, ORG_ID);
      expect(mockRepo.markRead).toHaveBeenCalledWith(NOTIFICATION_ID, ORG_ID);
    });
  });

  describe('markAllRead', () => {
    it('delegates to repository', async () => {
      mockRepo.markAllRead.mockResolvedValue(undefined);
      await notificationService.markAllRead(ORG_ID, USER_ID);
      expect(mockRepo.markAllRead).toHaveBeenCalledWith(ORG_ID, USER_ID);
    });
  });

  describe('deleteNotification', () => {
    it('delegates to repository', async () => {
      mockRepo.deleteOne.mockResolvedValue(undefined);
      await notificationService.deleteNotification(NOTIFICATION_ID, ORG_ID);
      expect(mockRepo.deleteOne).toHaveBeenCalledWith(NOTIFICATION_ID, ORG_ID);
    });
  });

  describe('getPreferences', () => {
    it('maps snake_case rows', async () => {
      mockRepo.getPreferences.mockResolvedValue([
        { category: 'donations', in_app: true, email: false },
      ]);
      const result = await notificationService.getPreferences(USER_ID, ORG_ID);
      expect(result).toEqual([{ category: 'donations', inApp: true, email: false }]);
    });
  });

  describe('updatePreferences', () => {
    it('upserts each preference', async () => {
      mockRepo.upsertPreference.mockResolvedValueOnce({
        category: 'donations',
        in_app: true,
        email: false,
      });
      const result = await notificationService.updatePreferences(USER_ID, ORG_ID, [
        { category: 'donations', inApp: true, email: false },
      ]);
      expect(mockRepo.upsertPreference).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        'donations',
        true,
        false
      );
      expect(result[0].inApp).toBe(true);
    });
  });

  describe('cleanup', () => {
    it('deletes expired and old notifications', async () => {
      mockRepo.deleteExpired.mockResolvedValue(undefined);
      mockRepo.deleteOlderThan.mockResolvedValue(undefined);
      await notificationService.cleanup();
      expect(mockRepo.deleteExpired).toHaveBeenCalledOnce();
      expect(mockRepo.deleteOlderThan).toHaveBeenCalledWith(90);
    });
  });
});

describe('createNotification', () => {
  beforeEach(() => vi.clearAllMocks());

  const baseInput = {
    organizationId: ORG_ID,
    userId: USER_ID,
    actorId: 'actor-1',
    type: 'donation_received' as const,
    category: 'donations' as const,
    title: 'New',
    message: 'msg',
  };

  it('creates and emits socket event', async () => {
    mockRepo.create.mockResolvedValue(makeRow());
    await createNotification(baseInput);
    expect(mockRepo.create).toHaveBeenCalled();
    expect(mockEmit).toHaveBeenCalledWith(
      ORG_ID,
      'notification',
      expect.objectContaining({ id: NOTIFICATION_ID })
    );
  });

  it('does not emit when repository returns null', async () => {
    mockRepo.create.mockResolvedValue(null);
    await createNotification(baseInput);
    expect(mockEmit).not.toHaveBeenCalled();
  });

  it('catches and logs errors', async () => {
    mockRepo.create.mockRejectedValue(new Error('DB error'));
    await createNotification(baseInput);
    expect((logger as any).error).toHaveBeenCalled();
    expect(mockEmit).not.toHaveBeenCalled();
  });

  it('calls fanOutToChannels on success', async () => {
    mockRepo.create.mockResolvedValue(makeRow());
    await createNotification(baseInput);
    expect(fanOutToChannels).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        title: 'New',
        message: 'msg',
        category: 'donations',
      })
    );
  });

  it('calls enqueueNotificationEmail on success', async () => {
    mockRepo.create.mockResolvedValue(makeRow());
    await createNotification(baseInput);
    expect(enqueueNotificationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        type: 'donation_received',
        category: 'donations',
      })
    );
  });

  it('passes optional fields to repo', async () => {
    mockRepo.create.mockResolvedValue(makeRow());
    await createNotification({
      ...baseInput,
      data: { amount: 500 },
      actionUrl: '/donations/456',
      groupKey: 'grp-1',
      expiresAt: new Date('2026-12-31'),
    });
    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { amount: 500 },
        actionUrl: '/donations/456',
        groupKey: 'grp-1',
        expiresAt: expect.any(Date),
      })
    );
  });
});

describe('notificationService - settings', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('getSettings', () => {
    it('returns defaults when no settings found', async () => {
      mockRepo.getSettings.mockResolvedValue(null);
      const result = await notificationService.getSettings(USER_ID, ORG_ID);
      expect(result).toEqual({
        soundEnabled: true,
        desktopEnabled: false,
        quietHoursEnabled: false,
        quietStart: '21:00',
        quietEnd: '08:00',
        digestFrequency: 'off',
        frequencyCapPerHour: 50,
      });
    });

    it('maps snake_case settings row', async () => {
      mockRepo.getSettings.mockResolvedValue({
        sound_enabled: false,
        desktop_enabled: true,
        quiet_hours_enabled: true,
        quiet_start: '22:00',
        quiet_end: '07:00',
        digest_frequency: 'daily',
        frequency_cap_per_hour: 20,
      });
      const result = await notificationService.getSettings(USER_ID, ORG_ID);
      expect(result.soundEnabled).toBe(false);
      expect(result.desktopEnabled).toBe(true);
      expect(result.quietHoursEnabled).toBe(true);
      expect(result.quietStart).toBe('22:00');
      expect(result.quietEnd).toBe('07:00');
      expect(result.digestFrequency).toBe('daily');
      expect(result.frequencyCapPerHour).toBe(20);
    });

    it('maps camelCase settings row', async () => {
      mockRepo.getSettings.mockResolvedValue({
        soundEnabled: true,
        desktopEnabled: false,
        quietHoursEnabled: false,
        quietStart: '21:00',
        quietEnd: '08:00',
        digestFrequency: 'weekly',
        frequencyCapPerHour: 100,
      });
      const result = await notificationService.getSettings(USER_ID, ORG_ID);
      expect(result.digestFrequency).toBe('weekly');
      expect(result.frequencyCapPerHour).toBe(100);
    });
  });

  describe('updateSettings', () => {
    it('delegates to upsertSettings and maps result', async () => {
      mockRepo.upsertSettings.mockResolvedValue({
        sound_enabled: false,
        desktop_enabled: true,
        quiet_hours_enabled: false,
        quiet_start: '21:00',
        quiet_end: '08:00',
        digest_frequency: 'off',
        frequency_cap_per_hour: 50,
      });
      const result = await notificationService.updateSettings(USER_ID, ORG_ID, {
        soundEnabled: false,
        desktopEnabled: true,
      });
      expect(mockRepo.upsertSettings).toHaveBeenCalledWith(USER_ID, ORG_ID, {
        soundEnabled: false,
        desktopEnabled: true,
      });
      expect(result.soundEnabled).toBe(false);
      expect(result.desktopEnabled).toBe(true);
    });
  });
});

describe('notificationService - isInQuietHours', () => {
  it('returns false when quiet hours disabled', () => {
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: false,
      quietStart: '21:00',
      quietEnd: '08:00',
    });
    expect(result).toBe(false);
  });

  it('detects quiet hours in same-day range', () => {
    const realDate = Date;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T14:30:00'));
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: true,
      quietStart: '13:00',
      quietEnd: '16:00',
    });
    expect(result).toBe(true);
    vi.useRealTimers();
  });

  it('returns false outside same-day quiet range', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T10:00:00'));
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: true,
      quietStart: '13:00',
      quietEnd: '16:00',
    });
    expect(result).toBe(false);
    vi.useRealTimers();
  });

  it('handles midnight-wrapping range (e.g. 21:00-08:00) — during quiet', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T23:00:00'));
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: true,
      quietStart: '21:00',
      quietEnd: '08:00',
    });
    expect(result).toBe(true);
    vi.useRealTimers();
  });

  it('handles midnight-wrapping range — early morning during quiet', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T05:00:00'));
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: true,
      quietStart: '21:00',
      quietEnd: '08:00',
    });
    expect(result).toBe(true);
    vi.useRealTimers();
  });

  it('handles midnight-wrapping range — outside quiet hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T12:00:00'));
    const result = notificationService.isInQuietHours({
      quietHoursEnabled: true,
      quietStart: '21:00',
      quietEnd: '08:00',
    });
    expect(result).toBe(false);
    vi.useRealTimers();
  });
});
