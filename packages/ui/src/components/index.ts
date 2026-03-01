/**
 * Shared component exports
 */

export { LoadingSpinner } from './loading-spinner';
export { ErrorBoundary } from './error-boundary';
export { QueryBoundary, type QueryBoundaryProps } from './query-boundary';
export {
  SubFeatureBoundary,
  withSubFeatureBoundary,
  type SubFeatureBoundaryProps,
} from './sub-feature-boundary';
export { EmptyState } from './empty-state';
export { ConfirmDialog } from './confirm-dialog';
// Temporarily disabled - needs type fixes
// export {
//   StatusChip,
//   DonationStatusChip,
//   CampaignStatusChip,
//   DonorStatusChip,
// } from './status-chip';

// DataTable
export {
  DataTable,
  type DataTableProps,
  type BulkAction,
  type PaginationState,
} from './data-table';

// Form components - temporarily disabled
// export {
//   FormField,
//   TextField,
//   SelectField,
//   DateField,
//   CurrencyField,
//   CheckboxField,
//   RadioGroupField,
//   SearchField,
//   FileUploadField,
//   FormSection,
//   FormActions,
//   type FormFieldProps,
//   type FormFieldBaseProps,
//   type TextFieldProps,
//   type SelectFieldProps,
//   type SelectOption,
//   type DateFieldProps,
//   type CurrencyFieldProps,
//   type CheckboxFieldProps,
//   type RadioGroupFieldProps,
//   type RadioOption,
//   type SearchFieldProps,
//   type FileUploadFieldProps,
//   type FormSectionProps,
//   type FormActionsProps,
// } from './form';

// Modal components
export { Modal, FormModal, type ModalProps, type FormModalProps } from './modal';

// Drawer components
export {
  Drawer,
  DetailDrawer,
  type DrawerProps,
  type DetailDrawerProps,
  type DetailField,
} from './drawer';

// Navigation components
export {
  Breadcrumbs,
  PageTabs,
  SidebarNav,
  type BreadcrumbsProps,
  type BreadcrumbItem,
  type PageTabsProps,
  type PageTab,
  type SidebarNavProps,
  type SidebarNavItem,
  type SidebarNavSection,
} from './navigation';

// Feedback components
export {
  ProgressBar,
  InlineAlert,
  Banner,
  type ProgressBarProps,
  type InlineAlertProps,
  type BannerProps,
} from './feedback';

// Page components
export { PageLoading, type PageLoadingProps, type PageLoadingVariant } from './page';

// Notification components
export {
  NotificationCenter,
  NotificationItem,
  type NotificationCenterProps,
  type NotificationItemProps,
  type Notification,
  type NotificationType,
} from './notifications';

// New shadcn/ui components (Tailwind-based)
export * from './ui';

// Feature gating
export { FeatureGate, type FeatureGateProps } from './feature-gate';

// Layout primitives
export * from './layout';

// Auth
export { AuthGuard } from './auth-guard';

// Detail page components
export {
  DetailPageHeader,
  DetailPageShell,
  DetailMetricCard,
  DetailMetricsBar,
  DetailTabs,
  DetailMetadata,
  type DetailPageHeaderProps,
  type DetailPageBreadcrumb,
  type DetailPageBadge,
  type DetailPageAction,
  type DetailPageShellProps,
  type DetailMetricCardProps,
  type DetailMetricsBarProps,
  type DetailTabsProps,
  type DetailTab,
  type DetailMetadataProps,
} from './detail-page';

// Editor components
export {
  RichTextEditor,
  EditorToolbar,
  VariablePicker,
  VARIABLE_CATEGORIES,
  serializeToText,
  parseVariables,
  type RichTextEditorProps,
  type EditorToolbarProps,
  type VariablePickerProps,
} from './editor';

// Payment components
// Temporarily disabled - needs type fixes
// export * from './payments';
