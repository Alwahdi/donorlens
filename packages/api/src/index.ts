/**
 * DonorLens API Package
 *
 * Type-safe API client and React Query hooks.
 * Auto-generated from backend routes.
 */

// Permissions & Roles
export {
  Permission,
  Role,
  ROLE_PERMISSIONS,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  isRoleAtLeast,
} from './permissions';

// Base client
export { apiClient, ApiError } from './client';

// API Clients
export { dashboardApi } from './api/dashboard';
export { dashboardLayoutApi } from './api/dashboard-layout';
export { campaignApi } from './api/campaign';
export { publicCampaignApi } from './api/public-campaigns';
export type { PublicCampaign } from './api/public-campaigns';
export { donorApi } from './api/donor';
export { eventApi } from './api/events';
export { paymentApi } from './api/payments';
export { reportApi } from './api/reports';
export { updatesApi } from './api/updates';
export { interactionApi } from './api/interactions';
export { taskApi } from './api/tasks';
export { segmentApi } from './api/segments';
export { segmentTemplateApi } from './api/segment-templates';
export { insightApi } from './api/insights';
export { workflowApi } from './api/workflows';
export { communicationApi } from './api/communications';
export { ontologyApi } from './api/ontology';
export { importExportApi } from './api/import-export';
export { offlinePaymentApi } from './api/offline-payments';
export { donationApi } from './api/donations';
export { notificationApi } from './api/notifications';
export { activityApi } from './api/activity';
export { invitationApi } from './api/invitations';
export type { ActivityEntry, ActivityFilters } from './api/activity';
export { brandingApi } from './api/branding';
export { recurringDonationApi, donorPortalApi } from './api/recurring-donations';
export { formApi, publicFormApi } from './api/forms';
export { taxReceiptApi } from './api/tax-receipts';
export { pledgeApi, pledgePortalApi } from './api/pledges';
export { matchingGiftApi, publicMatchingGiftApi } from './api/matching-gifts';
export { savedViewApi } from './api/saved-views';
export { uploadApi } from './api/uploads';
export { contentAssistApi } from './api/content-assist';
export { aiAnalyticsApi } from './api/ai-analytics';
export { aiUsageApi } from './api/ai-usage';
export { aiIntelligenceApi } from './api/ai-intelligence';
export { aiConversationApi } from './api/ai-conversations';
export { dataExplorerApi } from './api/data-explorer';
export { goalApi } from './api/goals';
export { tourApi } from './api/tour';
export { searchApi } from './api/search';
export { ssoApi } from './api/sso';
export type { SSOConfig, SSOConfigInput, SSOTestResult } from './api/sso';
export type { SSOProviderType, SSOProvider } from './types/sso';
export { webhookApi } from './api/webhooks';
export { complianceApi } from './api/compliance';
export { emailPreferencesApi, publicEmailPreferencesApi } from './api/email-preferences';
export { apiKeyApi } from './api/api-keys';
export { bulkOperationsApi } from './api/bulk-operations';
export type {
  BulkOperation,
  BulkContactUpdateInput,
  BulkDeleteInput,
  BulkTagInput,
  BulkDonationUpdateInput,
} from './api/bulk-operations';
export { aiScoringApi } from './api/ai-scoring';
export type { DonorScore, DonorScoreListParams } from './api/ai-scoring';
export { sessionApi } from './api/sessions';
export { auditApi } from './api/audit';
export { supportApi, adminSupportApi } from './api/support';

// Query Hooks
export * from './hooks/useDashboardQuery';
export * from './hooks/useDashboardLayoutQuery';
export * from './hooks/useCampaignQuery';
export * from './hooks/usePublicCampaignQuery';
export * from './hooks/useDonorQuery';
export * from './hooks/useEventQuery';
export * from './hooks/usePaymentQuery';
export * from './hooks/useReportQuery';
export * from './hooks/useUpdatesQuery';
export * from './hooks/useInteractionQuery';
export * from './hooks/useTaskQuery';
export * from './hooks/useSegmentQuery';
export * from './hooks/useSegmentTemplateQuery';
export * from './hooks/useInsightQuery';
export * from './hooks/useWorkflowQuery';
export * from './hooks/useCommunicationQuery';
export * from './hooks/useOntologyQuery';
export * from './hooks/useImportExportMutations';
export * from './hooks/useOfflinePaymentQuery';
export * from './hooks/useOfflinePaymentMutations';
export * from './hooks/useDonationQuery';
export * from './hooks/useDonationMutations';
export * from './hooks/useNotificationQuery';
export * from './hooks/useNotificationMutations';
export * from './hooks/useActivityQuery';
export * from './hooks/useBrandingQuery';
export * from './hooks/useInvitationQuery';
export * from './hooks/useRecurringDonationQuery';
export * from './hooks/useFormQuery';
export * from './hooks/useTaxReceiptQuery';
export * from './hooks/usePledgeQuery';
export * from './hooks/useMatchingGiftQuery';
export * from './hooks/useSavedViewQuery';

// Mutation Hooks
export * from './hooks/useCampaignMutations';
export * from './hooks/useDonorMutations';
export * from './hooks/useEventMutations';
export * from './hooks/usePaymentMutations';
export * from './hooks/useReportMutations';
export * from './hooks/useInteractionMutations';
export * from './hooks/useSegmentMutations';
export * from './hooks/useSegmentTemplateMutations';
export * from './hooks/useTaskMutations';
export * from './hooks/useInsightMutations';
export * from './hooks/useWorkflowMutations';
export * from './hooks/useCommunicationMutations';
export * from './hooks/useDashboardLayoutMutations';
export * from './hooks/useBrandingMutations';
export * from './hooks/useInvitationMutations';
export * from './hooks/useRecurringDonationMutations';
export * from './hooks/useFormMutations';
export * from './hooks/useTaxReceiptMutations';
export * from './hooks/usePledgeMutations';
export * from './hooks/useMatchingGiftMutations';
export * from './hooks/useSavedViewMutations';
export * from './hooks/useUploadMutations';
export * from './hooks/useContentAssistQuery';
export * from './hooks/useContentAssistMutations';
export * from './hooks/useAIAnalyticsQuery';
export * from './hooks/useAIUsageQuery';
export * from './hooks/useAIAnalyticsMutations';
export * from './hooks/useAIIntelligenceQuery';
export * from './hooks/useAIIntelligenceMutations';
export * from './hooks/useDataExplorerQuery';
export * from './hooks/useDataExplorerMutations';
export * from './hooks/useGoalQuery';
export * from './hooks/useGoalMutations';
export * from './hooks/useTourQuery';
export * from './hooks/useTourMutations';
export * from './hooks/useSearchQuery';
export * from './hooks/useSSOQuery';
export * from './hooks/useSSOMutations';
export * from './hooks/useWebhookQuery';
export * from './hooks/useWebhookMutations';
export * from './hooks/useComplianceQuery';
export * from './hooks/useComplianceMutations';
export * from './hooks/useEmailPreferencesQuery';
export * from './hooks/useEmailPreferencesMutations';
export * from './hooks/useApiKeyQuery';
export * from './hooks/useApiKeyMutations';
export * from './hooks/useBulkOperationQuery';
export * from './hooks/useBulkOperationMutations';
export * from './hooks/useAIScoringQuery';
export * from './hooks/useSessionQuery';
export * from './hooks/useSessionMutations';
export * from './hooks/useAuditQuery';
export * from './hooks/useConversationQuery';
export * from './hooks/useConversationMutations';
export * from './hooks/useSupportQuery';
export * from './hooks/useSupportMutations';

// Types
export * from './types/dashboard';
export * from './types/dashboard-layout';
export * from './types/campaigns';
export * from './types/donors';
export * from './types/events';
export * from './types/payments';
export * from './types/reports';
export * from './types/interactions';
export * from './types/segments';
export * from './types/segment-templates';
export * from './types/tasks';
export * from './types/insights';
export * from './types/workflows';
export * from './types/communications';
export * from './types/ontology';
export * from './types/import-export';
export * from './types/offline-payments';
export * from './types/donations';
export * from './types/notifications';
export * from './types/branding';
export * from './types/invitations';
export * from './types/recurring-donations';
export * from './types/forms';
export * from './types/tax-receipts';
export * from './types/pledges';
export * from './types/matching-gifts';
export * from './types/saved-views';
export * from './types/uploads';
export * from './types/content-assist';
export * from './types/ai-analytics';
export * from './types/ai-usage';
export * from './types/ai-intelligence';
export * from './types/data-explorer';
export * from './types/goals';
export * from './types/tour';
export * from './types/search';
export * from './types/webhooks';
export * from './types/compliance';
export {
  type EmailSuppression,
  type EmailPreference,
  type UpdateEmailPreferenceInput,
  type PublicEmailPreference,
  type PublicUpdateEmailPreferenceInput,
  type PreferenceFrequency,
  type SuppressionReason as EmailSuppressionReason,
} from './types/email-preferences';
export * from './types/api-keys';
export * from './types/sessions';
export * from './types/audit';
export * from './types/ai-conversations';
export * from './types/support';
