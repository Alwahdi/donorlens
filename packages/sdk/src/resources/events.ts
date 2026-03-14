import type { HttpClient } from '../client.js';
import type {
  Event,
  EventAttendee,
  EventListParams,
  EventAttendeeListParams,
  PaginatedResponse,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class EventsResource {
  constructor(private readonly client: HttpClient) {}

  async list(params?: EventListParams, signal?: AbortSignal): Promise<PaginatedResponse<Event>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
      search: params?.search,
      status: params?.status,
      type: params?.type,
      campaignId: params?.campaignId,
    };
    const { data } = await this.client.get<PaginatedResponse<Event>>('/api/events', query, signal);
    return data;
  }

  async get(id: string, signal?: AbortSignal): Promise<Event> {
    const { data } = await this.client.get<SuccessResponse<Event>>(
      `/api/events/${id}`,
      undefined,
      signal
    );
    return data.data;
  }

  async attendees(
    eventId: string,
    params?: EventAttendeeListParams,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<EventAttendee>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
      search: params?.search,
      status: params?.status,
    };
    const { data } = await this.client.get<PaginatedResponse<EventAttendee>>(
      `/api/events/${eventId}/attendees`,
      query,
      signal
    );
    return data;
  }
}
