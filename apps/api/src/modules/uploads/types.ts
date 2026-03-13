export interface Upload {
  id: string;
  organizationId: string;
  originalFilename: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  purpose: string | null;
  entityId: string | null;
  createdAt: string;
}

export type UploadPurpose =
  | 'branding_logo'
  | 'branding_favicon'
  | 'branding_cover'
  | 'campaign_cover'
  | 'event_cover'
  | 'support_attachment';
