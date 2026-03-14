import { HttpClient, type DonorLensConfig } from './client.js';
import { ContactsResource } from './resources/contacts.js';
import { DonationsResource } from './resources/donations.js';
import { CampaignsResource } from './resources/campaigns.js';
import { EventsResource } from './resources/events.js';
import { WebhooksResource } from './resources/webhooks.js';

export { DonorLensApiError } from './client.js';
export type { DonorLensConfig, ApiResponse, ApiError, RequestOptions } from './client.js';
export * from './types.js';

export class DonorLens {
  private readonly client: HttpClient;

  readonly contacts: ContactsResource;
  readonly donations: DonationsResource;
  readonly campaigns: CampaignsResource;
  readonly events: EventsResource;
  readonly webhooks: WebhooksResource;

  constructor(config: DonorLensConfig) {
    this.client = new HttpClient(config);
    this.contacts = new ContactsResource(this.client);
    this.donations = new DonationsResource(this.client);
    this.campaigns = new CampaignsResource(this.client);
    this.events = new EventsResource(this.client);
    this.webhooks = new WebhooksResource(this.client);
  }

  withApiKey(apiKey: string): DonorLens {
    return new DonorLens({ ...this.client.config, apiKey });
  }
}

export default DonorLens;
