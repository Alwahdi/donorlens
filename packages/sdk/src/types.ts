/**
 * Re-export shared API types for SDK consumers.
 *
 * These types match the shapes returned by the DonorLens API.
 */

export type {
  Donor,
  DonorStatus,
  CreateDonorInput,
  UpdateDonorInput,
  DonorListFilters,
  DonorListResponse,
  Donation,
  DonationStatus,
  PaymentMethod,
  CreateDonationInput,
  UpdateDonationInput,
  DonationListFilters,
} from '@dl/api';
