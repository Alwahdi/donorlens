/**
 * DonorLens API Package
 *
 * Type-safe API client and React Query hooks.
 * Auto-generated from backend routes.
 */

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
export { insightApi } from './api/insights';
export { workflowApi } from './api/workflows';
export { communicationApi } from './api/communications';
export { ontologyApi } from './api/ontology';
export { importExportApi } from './api/import-export';
export { offlinePaymentApi } from './api/offline-payments';
export { notificationApi } from './api/notifications';
export { activityApi } from './api/activity';
export type { ActivityEntry, ActivityFilters } from './api/activity';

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
export * from './hooks/useInsightQuery';
export * from './hooks/useWorkflowQuery';
export * from './hooks/useCommunicationQuery';
export * from './hooks/useOntologyQuery';
export * from './hooks/useImportExportMutations';
export * from './hooks/useOfflinePaymentQuery';
export * from './hooks/useOfflinePaymentMutations';
export * from './hooks/useNotificationQuery';
export * from './hooks/useNotificationMutations';
export * from './hooks/useActivityQuery';

// Mutation Hooks
export * from './hooks/useCampaignMutations';
export * from './hooks/useDonorMutations';
export * from './hooks/useEventMutations';
export * from './hooks/usePaymentMutations';
export * from './hooks/useReportMutations';
export * from './hooks/useInteractionMutations';
export * from './hooks/useSegmentMutations';
export * from './hooks/useTaskMutations';
export * from './hooks/useInsightMutations';
export * from './hooks/useWorkflowMutations';
export * from './hooks/useCommunicationMutations';
export * from './hooks/useDashboardLayoutMutations';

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
export * from './types/tasks';
export * from './types/insights';
export * from './types/workflows';
export * from './types/communications';
export * from './types/ontology';
export * from './types/import-export';
export * from './types/offline-payments';
export * from './types/notifications';
