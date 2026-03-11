import { HttpClient, type DonorLensConfig } from './client.js';
import { ContactsResource } from './resources/contacts.js';
import { DonationsResource } from './resources/donations.js';

export { DonorLensApiError } from './client.js';
export type { DonorLensConfig, ApiResponse, ApiError, RequestOptions } from './client.js';
export * from './types.js';

export class DonorLens {
  private readonly client: HttpClient;

  readonly contacts: ContactsResource;
  readonly donations: DonationsResource;

  constructor(config: DonorLensConfig) {
    this.client = new HttpClient(config);
    this.contacts = new ContactsResource(this.client);
    this.donations = new DonationsResource(this.client);
  }

  /**
   * Create a new instance with a different auth token.
   * Useful for per-request authentication in server contexts.
   */
  withToken(token: string): DonorLens {
    return new DonorLens({ ...this.config, token });
  }

  private get config(): DonorLensConfig {
    return (this.client as any).config;
  }
}

export default DonorLens;
