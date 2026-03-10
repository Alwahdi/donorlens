/**
 * AI Attribution Event Handlers
 *
 * Listens for domain events (donation.created, contact.created, etc.)
 * and creates attribution records when AI was recently involved.
 */

import { eventBus } from '../bus.js';
import { logger } from '../../observability/logger.js';
import * as telemetryRepo from '../../../modules/ai-analytics/repositories/telemetry.repository.js';
import * as attributionRepo from '../../../modules/ai-analytics/repositories/attribution.repository.js';

const ATTRIBUTION_WINDOW_HOURS = 72;
const SESSION_WINDOW_MS = 30 * 60 * 1000; // 30 minutes for "assisted"

// =============================================================================
// donation.created → check for AI attribution
// =============================================================================

eventBus.subscribe('donation.created', async (event) => {
  try {
    const { donationId, organizationId, userId, data } = event;
    if (!userId) return;

    const recentCalls = await telemetryRepo.getRecentByUser(
      organizationId,
      userId,
      ATTRIBUTION_WINDOW_HOURS
    );
    if (recentCalls.length === 0) return;

    const amount = Number(data?.amount ?? 0);

    // Direct: AI tool directly created this donation
    const directCall = recentCalls.find((tc) => tc.toolName === 'create_donation' && tc.success);
    if (directCall) {
      await attributionRepo.insertAttribution({
        organizationId,
        conversationId: directCall.conversationId,
        messageId: directCall.messageId,
        toolTelemetryId: directCall.id,
        userId,
        aiAction: 'create_donation',
        aiActionInput: directCall.toolInput,
        outcomeEvent: 'donation.created',
        outcomeEntityType: 'donation',
        outcomeEntityId: donationId,
        outcomeValue: amount,
        outcomeMetadata: { contactId: data?.contactId },
        attributionType: 'direct',
        attributionWindowHours: ATTRIBUTION_WINDOW_HOURS,
      });
      return;
    }

    // Assisted: AI discussed donor/donations within session window
    const now = Date.now();
    const assistedCall = recentCalls.find(
      (tc) =>
        [
          'get_donor_insights',
          'search_contacts',
          'get_contact_details',
          'get_donation_stats',
        ].includes(tc.toolName) &&
        tc.success &&
        now - new Date(tc.createdAt).getTime() < SESSION_WINDOW_MS
    );
    if (assistedCall) {
      await attributionRepo.insertAttribution({
        organizationId,
        conversationId: assistedCall.conversationId,
        messageId: assistedCall.messageId,
        toolTelemetryId: assistedCall.id,
        userId,
        aiAction: assistedCall.toolName,
        aiActionInput: assistedCall.toolInput,
        outcomeEvent: 'donation.created',
        outcomeEntityType: 'donation',
        outcomeEntityId: donationId,
        outcomeValue: amount,
        attributionType: 'assisted',
        attributionWindowHours: ATTRIBUTION_WINDOW_HOURS,
      });
      return;
    }

    // Influenced: any AI conversation in the attribution window
    const influencedCall = recentCalls.find((tc) => tc.success);
    if (influencedCall) {
      await attributionRepo.insertAttribution({
        organizationId,
        conversationId: influencedCall.conversationId,
        messageId: influencedCall.messageId,
        toolTelemetryId: influencedCall.id,
        userId,
        aiAction: influencedCall.toolName,
        aiActionInput: influencedCall.toolInput,
        outcomeEvent: 'donation.created',
        outcomeEntityType: 'donation',
        outcomeEntityId: donationId,
        outcomeValue: amount,
        attributionType: 'influenced',
        attributionWindowHours: ATTRIBUTION_WINDOW_HOURS,
      });
    }
  } catch (err) {
    logger.warn({ err }, 'AI attribution failed for donation.created');
  }
});

// =============================================================================
// contact.created → check for AI attribution
// =============================================================================

eventBus.subscribe('contact.created', async (event) => {
  try {
    const { contactId, organizationId, userId } = event;
    if (!userId) return;

    const recentCalls = await telemetryRepo.getRecentByUser(
      organizationId,
      userId,
      ATTRIBUTION_WINDOW_HOURS
    );
    if (recentCalls.length === 0) return;

    const directCall = recentCalls.find((tc) => tc.toolName === 'create_contact' && tc.success);
    if (directCall) {
      await attributionRepo.insertAttribution({
        organizationId,
        conversationId: directCall.conversationId,
        messageId: directCall.messageId,
        toolTelemetryId: directCall.id,
        userId,
        aiAction: 'create_contact',
        aiActionInput: directCall.toolInput,
        outcomeEvent: 'contact.created',
        outcomeEntityType: 'contact',
        outcomeEntityId: contactId,
        attributionType: 'direct',
        attributionWindowHours: ATTRIBUTION_WINDOW_HOURS,
      });
    }
  } catch (err) {
    logger.warn({ err }, 'AI attribution failed for contact.created');
  }
});

// =============================================================================
// campaign.created → check for AI attribution
// =============================================================================

eventBus.subscribe('campaign.created', async (event) => {
  try {
    const { campaignId, organizationId, userId } = event;
    if (!userId) return;

    const recentCalls = await telemetryRepo.getRecentByUser(
      organizationId,
      userId,
      ATTRIBUTION_WINDOW_HOURS
    );
    if (recentCalls.length === 0) return;

    const directCall = recentCalls.find((tc) => tc.toolName === 'create_campaign' && tc.success);
    if (directCall) {
      await attributionRepo.insertAttribution({
        organizationId,
        conversationId: directCall.conversationId,
        messageId: directCall.messageId,
        toolTelemetryId: directCall.id,
        userId,
        aiAction: 'create_campaign',
        aiActionInput: directCall.toolInput,
        outcomeEvent: 'campaign.created',
        outcomeEntityType: 'campaign',
        outcomeEntityId: campaignId,
        attributionType: 'direct',
        attributionWindowHours: ATTRIBUTION_WINDOW_HOURS,
      });
    }
  } catch (err) {
    logger.warn({ err }, 'AI attribution failed for campaign.created');
  }
});
