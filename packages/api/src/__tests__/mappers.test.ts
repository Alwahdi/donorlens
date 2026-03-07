/**
 * Mapper tests: verify all mappers handle both camelCase (CamelCasePlugin)
 * and snake_case keys correctly, returning proper values instead of undefined/0.
 */
import { describe, it, expect } from 'vitest';
import { mapCampaign } from '../types/campaigns';
import { mapEvent, mapEventTicket, mapEventAttendee } from '../types/events';
import { mapEmailCampaign } from '../types/communications';
import { mapWorkflow, mapWorkflowRun } from '../types/workflows';

// ─── Campaign ───────────────────────────────────────────────────────────────

describe('mapCampaign', () => {
  const base = { id: '1', name: 'Test', slug: 'test', status: 'active' as const };

  it('handles camelCase keys (from CamelCasePlugin)', () => {
    const result = mapCampaign({
      ...base,
      goalAmount: 10000,
      raisedAmount: 5000,
      donorCount: 42,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      imageUrl: 'https://example.com/img.jpg',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.goalAmount).toBe(10000);
    expect(result.raisedAmount).toBe(5000);
    expect(result.donorCount).toBe(42);
    expect(result.startDate).toBe('2026-01-01');
    expect(result.endDate).toBe('2026-12-31');
    expect(result.imageUrl).toBe('https://example.com/img.jpg');
    expect(result.createdAt).toBe('2026-01-01T00:00:00Z');
    expect(result.updatedAt).toBe('2026-01-02T00:00:00Z');
  });

  it('handles snake_case keys (raw DB)', () => {
    const result = mapCampaign({
      ...base,
      goal_amount: 10000,
      raised_amount: 5000,
      donor_count: 42,
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      image_url: 'https://example.com/img.jpg',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.goalAmount).toBe(10000);
    expect(result.raisedAmount).toBe(5000);
    expect(result.donorCount).toBe(42);
  });

  it('defaults numeric fields to 0 when missing', () => {
    const result = mapCampaign(base as any);
    expect(result.goalAmount).toBe(0);
    expect(result.raisedAmount).toBe(0);
    expect(result.donorCount).toBe(0);
  });
});

// ─── Event ──────────────────────────────────────────────────────────────────

describe('mapEvent', () => {
  const base = { id: '1', name: 'Gala', slug: 'gala', status: 'published' as const };

  it('handles camelCase keys (from CamelCasePlugin)', () => {
    const result = mapEvent({
      ...base,
      organizationId: 'org-1',
      description: 'A gala',
      venueName: 'Grand Hall',
      venueAddress: '123 Main St',
      isVirtual: true,
      virtualUrl: 'https://zoom.us/123',
      startDate: '2026-06-01T18:00:00Z',
      endDate: '2026-06-01T22:00:00Z',
      capacity: 200,
      coverImageUrl: 'https://example.com/cover.jpg',
      registrationRequired: true,
      registrationDeadline: '2026-05-25T00:00:00Z',
      campaignId: 'camp-1',
      attendeeCount: 50,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.venueName).toBe('Grand Hall');
    expect(result.venueAddress).toBe('123 Main St');
    expect(result.isVirtual).toBe(true);
    expect(result.virtualUrl).toBe('https://zoom.us/123');
    expect(result.startDate).toBe('2026-06-01T18:00:00Z');
    expect(result.endDate).toBe('2026-06-01T22:00:00Z');
    expect(result.coverImageUrl).toBe('https://example.com/cover.jpg');
    expect(result.registrationRequired).toBe(true);
    expect(result.registrationDeadline).toBe('2026-05-25T00:00:00Z');
    expect(result.campaignId).toBe('camp-1');
    expect(result.attendeeCount).toBe(50);
    expect(result.createdAt).toBe('2026-01-01T00:00:00Z');
    expect(result.updatedAt).toBe('2026-01-02T00:00:00Z');
  });

  it('handles snake_case keys (raw DB)', () => {
    const result = mapEvent({
      ...base,
      venue_name: 'Grand Hall',
      venue_address: '123 Main St',
      is_virtual: false,
      virtual_url: null,
      start_date: '2026-06-01T18:00:00Z',
      end_date: '2026-06-01T22:00:00Z',
      cover_image_url: null,
      registration_required: false,
      registration_deadline: null,
      campaign_id: null,
      attendee_count: 10,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.venueName).toBe('Grand Hall');
    expect(result.isVirtual).toBe(false);
    expect(result.startDate).toBe('2026-06-01T18:00:00Z');
    expect(result.attendeeCount).toBe(10);
  });

  it('defaults boolean fields correctly when missing', () => {
    const result = mapEvent(base as any);
    expect(result.isVirtual).toBe(false);
    expect(result.registrationRequired).toBe(false);
  });
});

describe('mapEventTicket', () => {
  const base = { id: '1', name: 'VIP', price: 100, capacity: 50 };

  it('handles camelCase keys', () => {
    const result = mapEventTicket({
      ...base,
      eventId: 'evt-1',
      description: 'VIP ticket',
      soldCount: 25,
      isActive: true,
      sortOrder: 1,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.eventId).toBe('evt-1');
    expect(result.soldCount).toBe(25);
    expect(result.isActive).toBe(true);
    expect(result.sortOrder).toBe(1);
  });

  it('handles snake_case keys', () => {
    const result = mapEventTicket({
      ...base,
      event_id: 'evt-1',
      sold_count: 10,
      is_active: false,
      sort_order: 2,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.eventId).toBe('evt-1');
    expect(result.soldCount).toBe(10);
    expect(result.isActive).toBe(false);
    expect(result.sortOrder).toBe(2);
  });

  it('defaults numeric/boolean fields when missing', () => {
    const result = mapEventTicket(base as any);
    expect(result.soldCount).toBe(0);
    expect(result.isActive).toBe(true);
    expect(result.sortOrder).toBe(0);
  });
});

describe('mapEventAttendee', () => {
  it('handles camelCase keys', () => {
    const result = mapEventAttendee({
      id: '1',
      eventId: 'evt-1',
      contactId: 'ct-1',
      ticketId: 'tkt-1',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phone: '555-1234',
      status: 'registered',
      registrationDate: '2026-01-01T00:00:00Z',
      checkInDate: null,
      notes: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.eventId).toBe('evt-1');
    expect(result.contactId).toBe('ct-1');
    expect(result.ticketId).toBe('tkt-1');
    expect(result.firstName).toBe('Jane');
    expect(result.lastName).toBe('Doe');
    expect(result.registrationDate).toBe('2026-01-01T00:00:00Z');
  });

  it('handles snake_case keys', () => {
    const result = mapEventAttendee({
      id: '1',
      event_id: 'evt-1',
      contact_id: 'ct-1',
      ticket_id: 'tkt-1',
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@example.com',
      status: 'registered',
      registration_date: '2026-01-01T00:00:00Z',
      check_in_date: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.eventId).toBe('evt-1');
    expect(result.firstName).toBe('Jane');
    expect(result.lastName).toBe('Doe');
    expect(result.registrationDate).toBe('2026-01-01T00:00:00Z');
  });
});

// ─── Email Campaign ─────────────────────────────────────────────────────────

describe('mapEmailCampaign', () => {
  const base = { id: '1', name: 'Newsletter', subject: 'Hello', status: 'draft' as const };

  it('handles camelCase keys', () => {
    const result = mapEmailCampaign({
      ...base,
      organizationId: 'org-1',
      fromName: 'Org',
      previewText: 'Preview',
      htmlContent: '<p>Hi</p>',
      textContent: 'Hi',
      segmentId: 'seg-1',
      recipientCount: 100,
      sentCount: 80,
      openCount: 40,
      clickCount: 10,
      bounceCount: 2,
      unsubscribeCount: 1,
      scheduledAt: '2026-01-01T00:00:00Z',
      sentAt: '2026-01-01T12:00:00Z',
      createdBy: 'user-1',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      failedCount: 3,
      deliveredCount: 77,
      complaintCount: 0,
      isAbTest: true,
      templateId: 'tpl-1',
      clonedFrom: null,
      scheduleTimezone: 'America/New_York',
    } as any);

    expect(result.organizationId).toBe('org-1');
    expect(result.fromName).toBe('Org');
    expect(result.recipientCount).toBe(100);
    expect(result.sentCount).toBe(80);
    expect(result.openCount).toBe(40);
    expect(result.clickCount).toBe(10);
    expect(result.bounceCount).toBe(2);
    expect(result.isAbTest).toBe(true);
    expect(result.templateId).toBe('tpl-1');
    expect(result.scheduleTimezone).toBe('America/New_York');
    expect(result.failedCount).toBe(3);
    expect(result.deliveredCount).toBe(77);
    expect(result.complaintCount).toBe(0);
  });

  it('handles snake_case keys', () => {
    const result = mapEmailCampaign({
      ...base,
      organization_id: 'org-1',
      from_name: 'Org',
      preview_text: 'Preview',
      html_content: '<p>Hi</p>',
      text_content: 'Hi',
      segment_id: null,
      recipient_count: 50,
      sent_count: 40,
      open_count: 20,
      click_count: 5,
      bounce_count: 1,
      unsubscribe_count: 0,
      scheduled_at: null,
      sent_at: null,
      created_by: 'user-1',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.organizationId).toBe('org-1');
    expect(result.fromName).toBe('Org');
    expect(result.recipientCount).toBe(50);
  });
});

// ─── Workflow ───────────────────────────────────────────────────────────────

describe('mapWorkflow', () => {
  const base = { id: '1', name: 'Welcome', status: 'active' as const };

  it('handles camelCase keys', () => {
    const result = mapWorkflow({
      ...base,
      organizationId: 'org-1',
      description: 'Welcome workflow',
      triggerType: 'contact_created',
      triggerConfig: { event: 'created' },
      steps: [{ action: 'send_email' }],
      templateId: 'tpl-1',
      runCount: 42,
      lastRunAt: '2026-03-01T00:00:00Z',
      createdBy: 'user-1',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.organizationId).toBe('org-1');
    expect(result.triggerType).toBe('contact_created');
    expect(result.triggerConfig).toEqual({ event: 'created' });
    expect(result.steps).toEqual([{ action: 'send_email' }]);
    expect(result.runCount).toBe(42);
    expect(result.lastRunAt).toBe('2026-03-01T00:00:00Z');
  });

  it('handles snake_case keys', () => {
    const result = mapWorkflow({
      ...base,
      organization_id: 'org-1',
      trigger_type: 'donation_received',
      trigger_config: '{"event":"received"}',
      steps: '[]',
      template_id: null,
      run_count: 10,
      last_run_at: null,
      created_by: 'user-1',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    } as any);

    expect(result.organizationId).toBe('org-1');
    expect(result.triggerType).toBe('donation_received');
    expect(result.triggerConfig).toEqual({ event: 'received' });
    expect(result.steps).toEqual([]);
    expect(result.runCount).toBe(10);
  });

  it('defaults numeric/array fields when missing', () => {
    const result = mapWorkflow(base as any);
    expect(result.runCount).toBe(0);
    expect(result.steps).toEqual([]);
    expect(result.triggerConfig).toEqual({});
  });
});

describe('mapWorkflowRun', () => {
  it('handles camelCase keys', () => {
    const result = mapWorkflowRun({
      id: '1',
      workflowId: 'wf-1',
      contactId: 'ct-1',
      status: 'running',
      currentStep: 2,
      stepResults: [{ step: 1, ok: true }],
      startedAt: '2026-01-01T00:00:00Z',
      completedAt: null,
      nextStepAt: '2026-01-02T00:00:00Z',
      errorMessage: null,
    } as any);

    expect(result.workflowId).toBe('wf-1');
    expect(result.contactId).toBe('ct-1');
    expect(result.currentStep).toBe(2);
    expect(result.stepResults).toEqual([{ step: 1, ok: true }]);
    expect(result.startedAt).toBe('2026-01-01T00:00:00Z');
    expect(result.nextStepAt).toBe('2026-01-02T00:00:00Z');
  });

  it('handles snake_case keys', () => {
    const result = mapWorkflowRun({
      id: '1',
      workflow_id: 'wf-1',
      contact_id: 'ct-1',
      status: 'completed',
      current_step: 3,
      step_results: '[]',
      started_at: '2026-01-01T00:00:00Z',
      completed_at: '2026-01-02T00:00:00Z',
      next_step_at: null,
      error_message: null,
    } as any);

    expect(result.workflowId).toBe('wf-1');
    expect(result.contactId).toBe('ct-1');
    expect(result.currentStep).toBe(3);
    expect(result.stepResults).toEqual([]);
  });
});
